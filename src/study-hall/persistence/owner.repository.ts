import type { EntityManager } from 'typeorm';
import { createHmac } from 'node:crypto';
import type { Session, Page } from '../domain/models.js';
import { fail } from '../domain/error.js';

export class OwnerRepository {
  private readonly pending = new Map<
    string,
    { kind: string; id: string; version?: number }
  >();
  constructor(
    private readonly manager: EntityManager,
    readonly session: Session,
    private readonly key: string,
    public revision: number,
  ) {}
  protected rows<T>(sql: string, ...values: unknown[]): Promise<T[]> {
    // Normalize pg timestamptz Date objects to the same UTC wire values used by offline events.
    return this.manager
      .query<T[]>(sql, [this.session.userId, ...values])
      .then((rows) =>
        rows.map((row) => {
          if (row && typeof row === 'object')
            for (const [key, value] of Object.entries(row))
              if (value instanceof Date)
                Reflect.set(row, key, value.toISOString());
          return row;
        }),
      );
  }
  digest(value: unknown) {
    return createHmac('sha256', this.key)
      .update(JSON.stringify(value))
      .digest('hex');
  }
  async receipt(id: string) {
    return (
      await this.rows<{ digest: string; ack: object }>(
        'SELECT digest,ack FROM mutation_receipts WHERE user_id=$1 AND mutation_id=$2',
        id,
      )
    )[0];
  }
  protected changed(kind: string, id: string, version?: number) {
    this.pending.set(kind + id, { kind, id, version });
  }
  async commit(id: string, digest: string, result: object) {
    let primary = true;
    for (const change of this.pending.values()) {
      const mutation = primary
        ? id
        : this.digest([id, change.kind, change.id]).slice(0, 32);
      primary = false;
      await this.rows(
        'INSERT INTO sync_changes(user_id,revision,resource_type,resource_id,mutation_id,request_digest,result_version) VALUES($1,$2,$3,$4,$5,$6,$7)',
        ++this.revision,
        change.kind,
        change.id,
        mutation,
        digest,
        change.version,
      );
    }
    await this.rows(
      'UPDATE accounts SET revision=$2 WHERE user_id=$1',
      this.revision,
    );
    if ('revision' in result) result.revision = this.revision;
    // A delayed retry acknowledges the applied version without retaining old private text.
    const ack = { ...result };
    Reflect.deleteProperty(ack, 'note');
    Reflect.deleteProperty(ack, 'title');
    await this.rows(
      'INSERT INTO mutation_receipts(user_id,mutation_id,digest,ack) VALUES($1,$2,$3,$4)',
      id,
      digest,
      ack,
    );
  }
  protected paging(query: Page, scope: string) {
    const { cursor, limit, ...filters } = query;
    const sign = (at: string, id: string) =>
      this.digest([scope, filters, at, id]);
    let at: string | null = null,
      id: string | null = null;
    if (cursor !== undefined) {
      const [time, key, mac, ...extra] = Buffer.from(cursor, 'base64url')
        .toString()
        .split('|');
      if (
        extra.length ||
        !key ||
        mac !== sign(time, key) ||
        !/^[\w-]+$/.test(cursor)
      )
        fail('INVALID_CURSOR');
      at = time;
      id = key;
    }
    return {
      at,
      id,
      limit: limit + 1,
      finish<T>(items: T[], position: (row: T) => [string, string]) {
        let nextCursor = null;
        if (items.length > limit) {
          items.pop();
          const [time, key] = position(items[limit - 1]);
          nextCursor = Buffer.from(
            [time, key, sign(time, key)].join('|'),
          ).toString('base64url');
        }
        return { items, nextCursor };
      },
    };
  }
}
