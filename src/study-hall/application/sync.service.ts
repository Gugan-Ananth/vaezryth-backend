import { Injectable } from '@nestjs/common';
import { StudyStore } from './study.store.js';
import { view } from '../domain/clock.js';
import { cardView, type Session } from '../domain/models.js';
import type { Snapshot, Confirmation } from '../domain/snapshot.js';
import { inspect, apply } from './merge.js';

@Injectable()
export class SyncService {
  constructor(private readonly store: StudyStore) {}
  preview(user: Session, guest: Snapshot) {
    return this.store.transaction(
      user,
      async (repo) => {
        const { conflicts } = await inspect(repo, guest);
        return {
          ...(await repo.preview(guest.sourceId, repo.digest(guest))),
          destinationRevision: repo.revision,
          incoming: {
            tasks: guest.tasks.length,
            sittings: guest.sittings.length,
          },
          conflicts,
        };
      },
      true,
    );
  }
  confirm(user: Session, id: string, input: Confirmation) {
    const { mutationId, resolutions, ...guest } = input;
    return this.store.mutate(
      user,
      'confirm/' + id,
      mutationId,
      input,
      async (repo) => {
        await repo.confirm(id, repo.digest(guest));
        await apply(repo, guest, resolutions);
        return { userId: user.userId, revision: repo.revision };
      },
    );
  }
  pull(user: Session, q: { after: number; limit: number }) {
    return this.store.transaction(user, async (repo) => {
      const rows = await repo.changes(q.after, q.limit);
      const changes = [];
      const records = new Map<string, unknown>();
      for (const change of rows.slice(0, q.limit)) {
        const { resourceType, resourceId } = change;
        const key = resourceType + resourceId;
        let record = records.get(key);
        if (!record) {
          switch (resourceType) {
            case 'task':
              record = await repo.task(resourceId);
              break;
            case 'sitting': {
              const s = await repo.sitting(resourceId);
              record = {
                ...view(s),
                controllerId: s.controllerId,
                events: await repo.events(resourceId),
              };
              break;
            }
            case 'preferences':
              record = await repo.preferences();
              break;
            case 'compliment':
              record = cardView(await repo.card(resourceId));
              break;
          }
          records.set(key, record);
        }
        changes.push({ ...change, record });
      }
      return {
        changes,
        nextRevision: changes.at(-1)?.revision ?? q.after,
        hasMore: rows.length > q.limit,
      };
    });
  }
}
