import { Injectable } from '@nestjs/common';
import { StudyStore } from './study.store.js';
import {
  cardView,
  sounds,
  type Session,
  type Preferences,
  type Page,
} from '../domain/models.js';
import { checkVersion, fail } from '../domain/error.js';
import { evaluateAwards } from './awards.js';

@Injectable()
export class AccountService {
  constructor(private readonly store: StudyStore) {}
  sounds() {
    return { items: sounds };
  }
  preferences(user: Session) {
    return this.store.transaction(user, (r) => r.preferences());
  }
  update(
    user: Session,
    input: Partial<Omit<Preferences, 'version'>> & {
      mutationId: string;
      expectedVersion: number;
    },
  ) {
    const { mutationId, expectedVersion, ...patch } = input;
    return this.store.mutate(
      user,
      'preferences',
      mutationId,
      input,
      async (repo) => {
        const current = await repo.preferences();
        checkVersion(current.version, expectedVersion);
        if (
          patch.zenSoundKey &&
          !sounds.some((s) => s.key === patch.zenSoundKey)
        )
          fail('INVALID_INPUT');
        const next = { ...current, ...patch, version: current.version + 1 };
        await repo.update(next);
        if (current.compliments === 'off') await evaluateAwards(repo);
        return next;
      },
    );
  }
  cards(user: Session, query: Page) {
    return this.store.transaction(user, async (r) => {
      const page = await r.cards(
        query,
        (await r.preferences()).compliments !== 'off',
      );
      return { ...page, items: page.items.map(cardView) };
    });
  }
  seen(user: Session, id: string, mutationId: string) {
    return this.store.mutate(user, 'seen/' + id, mutationId, {}, async (repo) =>
      cardView(await repo.seen(id)),
    );
  }
}
