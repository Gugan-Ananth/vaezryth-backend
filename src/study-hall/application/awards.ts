import type { StudyRepository } from './study.store.js';
import type { Card } from '../domain/models.js';
export async function evaluateAwards(
  repo: StudyRepository,
  guest: Card[] = [],
) {
  if ((await repo.preferences()).compliments === 'off') return;
  const total = await repo.total();
  for (const hours of [50, 100])
    if (total >= hours * 3600000)
      await repo.award(
        hours,
        guest.find((c) => c.thresholdHours === hours),
      );
}
