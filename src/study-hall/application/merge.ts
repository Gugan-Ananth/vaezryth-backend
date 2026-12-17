import { begin, advance, type Sitting } from '../domain/clock.js';
import { fail } from '../domain/error.js';
import { sounds } from '../domain/models.js';
import type { Snapshot, Confirmation } from '../domain/snapshot.js';
import type { StudyRepository } from './study.store.js';
import { evaluateAwards } from './awards.js';

function unique(keys: (string | number)[]) {
  if (new Set(keys).size !== keys.length) fail('INVALID_INPUT');
}
function rebuild(guest: Snapshot, device: string) {
  unique(guest.tasks.map((t) => t.id));
  unique(guest.sittings.map((s) => s.id));
  unique(guest.events.map((e) => e.eventId));
  unique(guest.compliments.map((c) => c.thresholdHours));
  unique(guest.compliments.map((c) => c.id));
  if (guest.compliments.some((c) => c.seenAt && c.seenAt < c.awardedAt))
    fail('INVALID_TIME');
  if (
    guest.preferences.zenSoundKey &&
    !sounds.some((s) => s.key === guest.preferences.zenSoundKey)
  )
    fail('INVALID_INPUT');
  const groups = new Map<string, Snapshot['events']>();
  for (const event of guest.events) {
    const group = groups.get(event.sittingId) ?? [];
    group.push(event);
    groups.set(event.sittingId, group);
  }
  const tasks = new Map(guest.tasks.map((t) => [t.id, t]));
  const result = guest.sittings.map((row) => {
    const events = groups.get(row.id);
    const task = tasks.get(row.taskId);
    if (
      !task ||
      !events ||
      events.length !== row.clockVersion ||
      events[0].action !== 'start' ||
      events[0].sequence !== 1
    )
      fail('INVALID_INPUT');
    groups.delete(row.id);
    let s = begin(
      {
        ...events[0],
        taskId: row.taskId,
        title: task.title,
        timezone: row.timezone,
      },
      device,
    );
    for (const event of events.slice(1)) {
      if (event.action === 'start') fail('INVALID_INPUT');
      s = advance(s, event.action, event, device);
    }
    if (
      (!s.endedAt && row.noteVersion !== 0) ||
      (row.note !== null && !row.noteVersion)
    )
      fail('INVALID_INPUT');
    return {
      s: { ...s, note: row.note, noteVersion: row.noteVersion },
      events,
    };
  });
  if (groups.size) fail('INVALID_INPUT');
  return result;
}
type Conflict = {
  conflictId: string;
  kind: string;
  ids: string[];
  choices: string[];
};
export async function inspect(repo: StudyRepository, guest: Snapshot) {
  const conflicts: Conflict[] = [];
  function conflict(kind: string, ...ids: string[]) {
    conflicts.push({
      kind,
      ids,
      conflictId: [kind, ...ids].join('/'),
      choices: ['preferences', 'note'].includes(kind)
        ? ['guest', 'destination']
        : [],
    });
  }
  const incoming = rebuild(guest, repo.session.deviceId);
  const preferences = await repo.preferences();
  const settings = (p: typeof preferences) => [
    p.encouragement,
    p.notePreviews,
    p.insights,
    p.compliments,
    p.zenSoundKey,
  ];
  if (
    JSON.stringify(settings(preferences)) !==
    JSON.stringify(settings(guest.preferences))
  )
    conflict('preferences');
  const tasks = [];
  for (const t of guest.tasks) {
    const old = await repo.task(t.id);
    if (!old) tasks.push(t);
    else if (old.title !== t.title || old.createdAt !== t.createdAt)
      conflict('task', t.id);
  }
  const existing = new Map<string, Sitting>();
  let previous: Sitting | undefined;
  for (const { s, events } of incoming.sort((a, b) =>
    a.s.startedAt.localeCompare(b.s.startedAt),
  )) {
    if (previous && (!previous.endedAt || previous.endedAt > s.startedAt))
      conflict('overlap', previous.sittingId, s.sittingId);
    previous = s;
    const old = await repo.find(s.sittingId);
    if (old) {
      existing.set(s.sittingId, old);
      const history = await repo.events(s.sittingId);
      if (
        old.taskId !== s.taskId ||
        old.timezone !== s.timezone ||
        history.length !== events.length ||
        history.some((e, i) =>
          Object.entries(events[i]).some(
            ([key, value]) => Reflect.get(e, key) !== value,
          ),
        )
      )
        conflict('clock', s.sittingId);
      if (old.note !== s.note) conflict('note', s.sittingId);
    } else {
      const overlap = await repo.overlap(s);
      if (overlap)
        conflict(
          overlap.open && !s.endedAt ? 'open' : 'overlap',
          s.sittingId,
          overlap.id,
        );
    }
  }
  return { conflicts, preferences, tasks, existing, incoming };
}
export async function apply(
  repo: StudyRepository,
  guest: Snapshot,
  resolutions: Confirmation['resolutions'],
) {
  const { conflicts, preferences, tasks, existing, incoming } = await inspect(
    repo,
    guest,
  );
  const choices = new Map(resolutions.map((r) => [r.conflictId, r.choice]));
  if (
    resolutions.length !== conflicts.length ||
    conflicts.some((c) => !c.choices.includes(choices.get(c.conflictId) ?? ''))
  )
    fail('MERGE_CONFLICT');
  if (choices.get('preferences') === 'guest')
    await repo.update({
      ...guest.preferences,
      version: preferences.version + 1,
    });
  for (const t of tasks) await repo.addTask(t);
  for (const { s, events } of incoming) {
    const old = existing.get(s.sittingId);
    if (old) {
      if (choices.get('note/' + s.sittingId) === 'guest')
        await repo.note(s.sittingId, s.note, old.noteVersion);
    } else {
      await repo.save(s, true);
      for (const event of events) await repo.event(s, event.action, event);
    }
  }
  await evaluateAwards(repo, guest.compliments);
}
