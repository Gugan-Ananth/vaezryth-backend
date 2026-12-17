import { Injectable } from '@nestjs/common';
import { StudyStore } from './study.store.js';
import type { Session, Page, Range } from '../domain/models.js';
import {
  advance,
  begin,
  view,
  type ClockEvent,
  type Correction,
  type Action,
} from '../domain/clock.js';
import { checkVersion, fail } from '../domain/error.js';

import { evaluateAwards } from './awards.js';
@Injectable()
export class WorkService {
  constructor(private readonly store: StudyStore) {}
  start(
    user: Session,
    taskId: string,
    event: ClockEvent & { sittingId: string; timezone: string; title?: string },
  ) {
    return this.store.mutate(
      user,
      'start/' + taskId,
      event.eventId,
      event,
      async (repo) => {
        const title =
          event.title ?? (await repo.task(taskId))?.title ?? fail('NOT_FOUND');
        const s = begin({ ...event, title, taskId }, user.deviceId);
        const active = await repo.latest();
        if (active && !active.endedAt)
          fail('OPEN_SITTING', { sittingId: active.sittingId });
        if (await repo.overlap(s)) fail('OVERLAP');
        if (event.title)
          await repo.addTask({
            id: taskId,
            title,
            createdAt: event.occurredAt,
          });
        await repo.save(s, true);
        await repo.event(s, 'start', event);
        return view(s);
      },
    );
  }
  clock(
    user: Session,
    id: string,
    action: Action,
    event: ClockEvent | Correction,
  ) {
    return this.store.mutate(
      user,
      action + '/' + id,
      event.eventId,
      event,
      async (repo) => {
        const s = advance(await repo.sitting(id), action, event, user.deviceId);
        if (s.endedAt && (await repo.overlap(s))) fail('OVERLAP');
        await repo.save(s);
        await repo.event(s, action, event);
        if (s.endedAt) await evaluateAwards(repo);
        return view(s);
      },
    );
  }
  note(
    user: Session,
    id: string,
    input: { mutationId: string; expectedVersion: number; note: string | null },
  ) {
    return this.store.mutate(
      user,
      'note/' + id,
      input.mutationId,
      input,
      async (repo) => {
        const s = await repo.sitting(id);
        if (!s.endedAt) fail('INVALID_STATE');
        checkVersion(s.noteVersion, input.expectedVersion);
        return repo.note(id, input.note, input.expectedVersion);
      },
    );
  }
  home(user: Session) {
    return this.store.transaction(user, async (repo) => {
      const s = await repo.latest();
      if (!s) return { state: 'empty' };
      if (!s.endedAt) return { state: 'active', sitting: view(s) };
      const { sittingId, taskId, title, note } = s;
      return {
        state: 'returning',
        sitting: {
          sittingId,
          taskId,
          title,
          note: (await repo.preferences()).notePreviews ? note : null,
        },
      };
    });
  }
  tasks(user: Session, q: Page) {
    return this.store.transaction(user, (r) => r.tasks(q));
  }
  sitting(user: Session, id: string) {
    return this.store.transaction(user, async (r) => view(await r.sitting(id)));
  }
  logs(user: Session, q: Page & Range) {
    return this.store.transaction(user, async (r) => {
      const page = await r.logs(q);
      return { ...page, items: page.items.map(view) };
    });
  }
  insights(user: Session, q: Range) {
    return this.store.transaction(user, (r) => r.insights(q));
  }
}
