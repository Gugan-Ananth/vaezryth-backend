import {
  clock,
  errorCode,
  id,
  instant,
  mutation,
  start,
  useApi,
} from './fixture.js';

const { owner, second, other } = useApi();
const defaults = {
  version: 0,
  encouragement: true,
  notePreviews: true,
  insights: false,
  compliments: 'show',
  zenSoundKey: null,
};

it('returns the verified owner and distinct devices', async () => {
  const { body } = await owner.get('/me').expect(200);
  expect(body).toMatchObject({
    userId: expect.any(String),
    deviceId: expect.any(String),
    email: expect.stringContaining('@'),
    timezone: expect.any(String),
  });
  const web = (await second.get('/me').expect(200)).body;
  expect(web.userId).toBe(body.userId);
  expect(web.deviceId).not.toBe(body.deviceId);
  expect((await other.get('/me').expect(200)).body.userId).not.toBe(
    body.userId,
  );
});

it('patches only requested preferences and rejects stale or reused writes', async () => {
  await owner.get('/preferences').expect(200, defaults);
  const change = {
    ...mutation(0),
    encouragement: false,
    compliments: 'silent',
  };
  const result = {
    ...defaults,
    encouragement: false,
    compliments: 'silent',
    version: 1,
  };
  await owner.patch('/preferences', change).expect(200, result);
  await owner.patch('/preferences', change).expect(200);
  await owner
    .patch('/preferences', { ...change, insights: true })
    .expect(409)
    .expect(errorCode('ID_REUSED'));
  await second
    .patch('/preferences', { ...mutation(0), notePreviews: false })
    .expect(409)
    .expect(errorCode('VERSION_CONFLICT'));
  await owner.get('/preferences').expect(200, result);
  await other.get('/preferences').expect(200, defaults);
});

it.each([
  {},
  { notePreviews: null },
  { insights: 1 },
  { compliments: 'daily' },
  { unknown: true },
  { encouragement: 'false' },
])('rejects invalid preference patch %j', async (fields) => {
  await owner
    .patch('/preferences', { ...mutation(0), ...fields })
    .expect(400)
    .expect(errorCode('INVALID_INPUT'));
});

it('returns distinct sounds and remembers only the selection across devices', async () => {
  const {
    body: { items },
  } = await owner.get('/zen/sounds').expect(200);
  expect(items.length).toBeGreaterThan(0);
  expect(new Set(items.map((s: { key: string }) => s.key)).size).toBe(
    items.length,
  );
  expect(items[0]).toMatchObject({
    key: expect.any(String),
    name: expect.any(String),
  });
  await owner
    .patch('/preferences', { ...mutation(0), zenSoundKey: items[0].key })
    .expect(200);
  const prefs = (await second.get('/preferences').expect(200)).body;
  expect(prefs.zenSoundKey).toBe(items[0].key);
  expect(prefs).not.toHaveProperty('playing');
  await owner
    .patch('/preferences', { ...mutation(1), zenSoundKey: null })
    .expect(200);
});

async function record(minutes: number, length: number) {
  const task = start(minutes);
  await owner.post('/tasks/start', task).expect(201);
  const path = '/sittings/' + task.sittingId;
  await owner.post(path + '/stop', clock(2, minutes + length)).expect(200);
  return { ...task, path };
}

it('hides Home previews without destroying saved notes or log access', async () => {
  const task = await record(0, 10);
  await owner
    .put(task.path + '/note', { ...mutation(0), note: 'private text' })
    .expect(200);
  await owner
    .patch('/preferences', { ...mutation(0), notePreviews: false })
    .expect(200);
  expect((await owner.get('/home').expect(200)).body.sitting.note).toBeNull();
  expect((await owner.get(task.path).expect(200)).body.note).toBe(
    'private text',
  );
});

it('aggregates corrected times by task ID across equal titles and excludes active work', async () => {
  const first = await record(0, 10);
  const last = await record(15, 10);
  await owner
    .post(first.path + '/corrections', {
      ...clock(3, 28),
      startedAt: instant(0),
      endedAt: instant(8),
      breakMs: 0,
    })
    .expect(200);
  await owner.post('/tasks/start', start(29)).expect(201);
  const { body } = await owner
    .get('/insights?from=2026-01-01&to=2026-01-01')
    .expect(200);
  expect(body.recordedMs).toBe(1080000);
  expect(body.byTask).toHaveLength(2);
  expect(body.byTask).toEqual(
    expect.arrayContaining([
      { taskId: first.taskId, recordedMs: 480000 },
      { taskId: last.taskId, recordedMs: 600000 },
    ]),
  );
  expect(body.byDay).toEqual([{ localDate: '2026-01-01', sessions: 2 }]);
  expect(
    (await owner.get('/logs?taskId=' + first.taskId).expect(200)).body.items,
  ).toHaveLength(1);
});

it.each(['/logs', '/insights'])(
  'rejects reversed or invalid calendar windows on %s',
  async (path) => {
    await owner.get(path + '?from=2026-02-01&to=2026-01-01').expect(400);
    await owner.get(path + '?from=2026-02-29&to=2026-03-01').expect(400);
  },
);

it('awards only at thresholds, retains earned cards through corrections and preserves first seen time', async () => {
  const cards = async () =>
    (await owner.get('/compliments').expect(200)).body.items;
  const task = await record(0, 2999);
  await owner
    .put(task.path + '/note', { ...mutation(0), note: 'never print this note' })
    .expect(200);
  expect(await cards()).toEqual([]);
  const adjust = (sequence: number, end: number) =>
    owner
      .post(task.path + '/corrections', {
        ...clock(sequence, 6200 + sequence),
        startedAt: instant(0),
        endedAt: instant(end),
        breakMs: 0,
      })
      .expect(200);
  await adjust(3, 3000);
  const [card] = await cards();
  expect(card).toMatchObject({ thresholdHours: 50, seenAt: null });
  expect(card.message).not.toContain('never print this note');
  await adjust(4, 2999);
  expect(await cards()).toHaveLength(1);
  await adjust(5, 3000);
  expect(await cards()).toHaveLength(1);
  const path = '/compliments/' + card.id + '/seen';
  const { body } = await owner.put(path, { mutationId: id() }).expect(200);
  expect(body.seenAt).toBeTruthy();
  expect(
    (await second.put(path, { mutationId: id() }).expect(200)).body.seenAt,
  ).toBe(body.seenAt);
  await other
    .put(path, { mutationId: id() })
    .expect(404)
    .expect(errorCode('NOT_FOUND'));
  await adjust(6, 6000);
  expect(
    (await cards()).map((c: { thresholdHours: number }) => c.thresholdHours),
  ).toEqual([100, 50]);
});

it('suppresses awards while off and collects silently when re-enabled', async () => {
  await owner
    .patch('/preferences', { ...mutation(0), compliments: 'off' })
    .expect(200);
  await record(0, 3000);
  expect((await owner.get('/compliments').expect(200)).body.items).toEqual([]);
  await owner
    .patch('/preferences', { ...mutation(1), compliments: 'silent' })
    .expect(200);
  expect((await owner.get('/compliments').expect(200)).body.items).toHaveLength(
    1,
  );
});

function snapshot() {
  return {
    sourceId: id(),
    tasks: [{ id: id(), title: 'From phone', createdAt: instant(0) }],
    sittings: [],
    events: [],
    preferences: defaults,
    compliments: [],
  };
}
it('previews without importing and confirms exactly once for the verified owner', async () => {
  const guest = snapshot();
  const { body } = await owner.post('/merges/preview', guest).expect(200);
  expect(body).toMatchObject({
    incoming: { tasks: 1, sittings: 0 },
    conflicts: [],
  });
  expect((await owner.get('/tasks').expect(200)).body.items).toHaveLength(0);
  const path = '/merges/' + body.previewId + '/confirm';
  const confirm = { ...guest, mutationId: id(), resolutions: [] };
  await other.post(path, confirm).expect(404).expect(errorCode('NOT_FOUND'));
  const result = await owner.post(path, confirm).expect(200);
  await owner.post(path, confirm).expect(200, result.body);
  expect((await owner.get('/tasks').expect(200)).body.items).toHaveLength(1);
});

it.each(['source', 'destination'])(
  'rejects a stale merge after the %s changes',
  async (side) => {
    const guest = snapshot();
    const { body } = await owner.post('/merges/preview', guest).expect(200);
    if (side === 'source') guest.tasks[0].title = 'changed';
    else
      await second
        .patch('/preferences', { ...mutation(0), insights: true })
        .expect(200);
    await owner
      .post('/merges/' + body.previewId + '/confirm', {
        ...guest,
        mutationId: id(),
        resolutions: [],
      })
      .expect(409)
      .expect(errorCode('PREVIEW_STALE'));
    expect((await owner.get('/tasks').expect(200)).body.items).toHaveLength(0);
  },
);

it('requires explicit preference conflict resolution', async () => {
  const guest = snapshot();
  guest.preferences = { ...defaults, insights: true };
  const { body } = await owner.post('/merges/preview', guest).expect(200);
  expect(body.conflicts.length).toBeGreaterThan(0);
  await owner
    .post('/merges/' + body.previewId + '/confirm', {
      ...guest,
      mutationId: id(),
      resolutions: [],
    })
    .expect(409)
    .expect(errorCode('MERGE_CONFLICT'));
  await owner.get('/preferences').expect(200, defaults);
});

it('paginates sync changes without duplicating replayed operations or leaking another owner', async () => {
  const task = start();
  await owner.post('/tasks/start', task).expect(201);
  await owner.post('/tasks/start', task).expect(201);
  const first = (await second.get('/sync?after=0&limit=1').expect(200)).body;
  expect(first.changes).toHaveLength(1);
  expect(first.hasMore).toBe(true);
  expect(first.nextRevision).toBe(first.changes[0].revision);
  const next = (
    await second.get('/sync?after=' + first.nextRevision).expect(200)
  ).body;
  expect(next.changes).toHaveLength(1);
  expect(next.changes[0].revision).toBeGreaterThan(first.nextRevision);
  expect(next.hasMore).toBe(false);
  expect(
    [first.changes[0].resourceId, next.changes[0].resourceId].sort(
      (a: string, b: string) => a.localeCompare(b),
    ),
  ).toEqual(
    [task.taskId, task.sittingId].sort((a: string, b: string) =>
      a.localeCompare(b),
    ),
  );
  expect((await other.get('/sync?after=0').expect(200)).body.changes).toEqual(
    [],
  );
  await owner.get('/sync?after=-1').expect(400);
});
it('rejects voice drafts and device settings nested in a guest merge', async () => {
  const guest = snapshot();
  for (const payload of [
    { ...guest, tasks: [{ ...guest.tasks[0], transcript: 'private draft' }] },
    { ...guest, preferences: { ...guest.preferences, spokenReplies: true } },
  ]) {
    await owner
      .post('/merges/preview', payload)
      .expect(400)
      .expect(errorCode('INVALID_INPUT'));
  }
  await owner.get('/tasks').expect(200, { items: [], nextCursor: null });
});
