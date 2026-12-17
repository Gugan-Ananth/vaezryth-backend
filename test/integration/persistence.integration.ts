import {
  useApi,
  start,
  id,
  clock,
  instant,
  errorCode,
  mutation,
} from '../contracts/fixture.js';
const { owner, second, database } = useApi();

it('rejects a revoked session without revoking a second device', async () => {
  const { body } = await owner.get('/me').expect(200);
  await database.query(
    'UPDATE sessions SET revoked_at=now() WHERE device_id=$1',
    [body.deviceId],
  );
  await owner.get('/me').expect(401).expect(errorCode('UNAUTHENTICATED'));
  await second.get('/me').expect(200);
});

it('rolls back task creation when a database write fails and accepts the same retry', async () => {
  const task = start();
  // A temporary check rejects just this sitting in the disposable cluster.
  await database.query(
    "ALTER TABLE sittings ADD CONSTRAINT test_failure CHECK(id <> '" +
      task.sittingId +
      "')",
  );
  try {
    await owner
      .post('/tasks/start', task)
      .expect(503)
      .expect(errorCode('UNAVAILABLE'));
    await owner.get('/tasks').expect(200, { items: [], nextCursor: null });
    expect((await owner.get('/sync').expect(200)).body.changes).toEqual([]);
  } finally {
    await database.query('ALTER TABLE sittings DROP CONSTRAINT test_failure');
  }
  await owner.post('/tasks/start', task).expect(201);
  await owner.post('/tasks/start', task).expect(201);
  expect((await owner.get('/tasks').expect(200)).body.items).toHaveLength(1);
});

async function snapshot() {
  const t = start();
  const event = (sequence: number, minutes: number, action: string) => ({
    ...clock(sequence, minutes),
    sittingId: t.sittingId,
    action,
  });
  return {
    sourceId: id(),
    tasks: [{ id: t.taskId, title: t.title, createdAt: t.occurredAt }],
    sittings: [
      {
        id: t.sittingId,
        taskId: t.taskId,
        timezone: t.timezone,
        note: 'reviewed',
        noteVersion: 1,
        clockVersion: 3,
        recordedMs: 999999,
      },
    ],
    events: [
      event(1, 0, 'start'),
      event(2, 10, 'stop'),
      {
        ...event(3, 20, 'correct'),
        startedAt: instant(0),
        endedAt: instant(9),
        breakMs: 60000,
      },
    ],
    preferences: (await owner.get('/preferences').expect(200)).body,
    compliments: [],
  };
}
it('replays guest corrections, ignores client totals and coalesces identical records', async () => {
  const guest = await snapshot();
  for (let i = 0; i < 2; i++) {
    const { body } = await owner.post('/merges/preview', guest).expect(200);
    expect(body.conflicts).toEqual([]);
    await owner
      .post('/merges/' + body.previewId + '/confirm', {
        ...guest,
        mutationId: id(),
        resolutions: [],
      })
      .expect(200);
  }
  const { body } = await owner.get('/logs').expect(200);
  expect(body.items).toHaveLength(1);
  expect(body.items[0]).toMatchObject({
    recordedMs: 480000,
    note: 'reviewed',
    clockVersion: 3,
  });
  const sync = await second.get('/sync').expect(200);
  expect(sync.body.changes).toHaveLength(2);
  expect(sync.body.changes[1].record.events).toHaveLength(3);
});
it('rejects an expired merge without importing tasks', async () => {
  const guest = await snapshot();
  const { body } = await owner.post('/merges/preview', guest).expect(200);
  await database.query(
    'UPDATE merge_previews SET expires_at=now() WHERE id=$1',
    [body.previewId],
  );
  await owner
    .post('/merges/' + body.previewId + '/confirm', {
      ...guest,
      mutationId: id(),
      resolutions: [],
    })
    .expect(409)
    .expect(errorCode('PREVIEW_STALE'));
  await owner.get('/tasks').expect(200, { items: [], nextCursor: null });
});
it('retains the applied note version without retaining a previous note in receipts', async () => {
  const task = start();
  await owner.post('/tasks/start', task).expect(201);
  const path = '/sittings/' + task.sittingId;
  await owner.post(path + '/stop', clock(2, 10)).expect(200);
  const first = { ...mutation(0), note: 'private-superseded' };
  await owner.put(path + '/note', first).expect(200);
  await owner.put(path + '/note', { ...mutation(1), note: null }).expect(200);
  const retry = await second.put(path + '/note', first).expect(200);
  expect(retry.body.noteVersion).toBe(1);
  const rows = await database.query(
    'SELECT * FROM mutation_receipts WHERE mutation_id=$1',
    [first.mutationId],
  );
  expect(JSON.stringify(rows)).not.toContain(first.note);
  expect((await owner.get(path).expect(200)).body.note).toBeNull();
});
