import {
  StudyStore,
  type StudyRepository as Repository,
} from '../application/study.store.js';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { createHash } from 'node:crypto';
import { StudyError, fail } from '../domain/error.js';
import type { Session } from '../domain/models.js';
import { StudyRepository } from './study.repository.js';

@Injectable()
export class PostgresStudyStore extends StudyStore {
  private readonly logger = new Logger(StudyStore.name);
  constructor(private readonly db: DataSource) {
    super();
  }
  private async protect<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof StudyError) throw error;
      const code =
        error instanceof QueryFailedError
          ? (error.driverError as { code?: string }).code
          : undefined;
      if (code === '23505') fail('ID_REUSED');
      this.logger.error('Study Hall operation failed: ' + (code ?? 'internal'));
      fail('UNAVAILABLE');
    }
  }
  authenticate(token: string): Promise<Session> {
    return this.protect(async () => {
      const rows = await this.db.query<Session[]>(
        `SELECT a.user_id "userId",d.id "deviceId",a.email,u.timezone FROM sessions s JOIN devices d ON d.id=s.device_id JOIN accounts a ON a.user_id=d.user_id JOIN users u ON u.id=a.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND d.revoked_at IS NULL`,
        [createHash('sha256').update(token).digest('hex')],
      );
      return rows[0] ?? fail('UNAUTHENTICATED');
    });
  }
  transaction<T>(
    session: Session,
    work: (repo: Repository) => Promise<T>,
    write = false,
  ) {
    return this.execute(session, work, write);
  }
  private execute<T>(
    session: Session,
    work: (repo: StudyRepository) => Promise<T>,
    write: boolean,
  ) {
    return this.protect(() =>
      this.db.transaction(
        write ? 'READ COMMITTED' : 'REPEATABLE READ',
        async (manager) => {
          const [owner] = await manager.query<
            { key: string; revision: string }[]
          >(
            'SELECT digest_key AS key,revision FROM accounts WHERE user_id=$1' +
              (write ? ' FOR UPDATE' : ''),
            [session.userId],
          );
          if (!owner) fail('UNAUTHENTICATED');
          return work(
            new StudyRepository(
              manager,
              session,
              owner.key,
              Number(owner.revision),
            ),
          );
        },
      ),
    );
  }
  mutate(
    session: Session,
    operation: string,
    id: string,
    body: object,
    work: (repo: Repository) => Promise<object>,
  ) {
    return this.execute(
      session,
      async (repo) => {
        const digest = repo.digest([operation, body]);
        const receipt = await repo.receipt(id);
        if (receipt) {
          if (receipt.digest !== digest) fail('ID_REUSED');
          // Task titles are immutable and can be restored from the current task.
          if (
            'taskId' in receipt.ack &&
            typeof receipt.ack.taskId === 'string'
          ) {
            const task = await repo.task(receipt.ack.taskId);
            return { ...receipt.ack, title: task?.title };
          }
          return receipt.ack;
        }
        const result = await work(repo);
        await repo.commit(id, digest, result);
        return result;
      },
      true,
    );
  }
}
