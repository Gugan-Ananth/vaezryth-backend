import {
  clock,
  errorCode,
  id,
  instant,
  mutation,
  start,
  useApi,
} from './fixture.js';

const { owner, other, second } = useApi();
async function active(minutes = 0) {
  const task = start(minutes);
  const { body } = await owner.post('/tasks/start', task).expect(201);
  expect(body).toMatchObject({
    taskId: task.taskId,
    sittingId: task.sittingId,
    state: 'running',
    clockVersion: 1,
    startedAt: task.occurredAt,
  });
  return { ...task, path: '/sittings/' + task.sittingId };
}
async function stopped(minutes = 0) {
  const task = await active(minutes);
  await owner.post(task.path + '/stop', clock(2, minutes + 20)).expect(200);
  return task;
}

it('starts with empty Home and empty history', async () => {
  await owner.get('/home').expect(200, { state: 'empty' });
  for (const path of ['/tasks', '/logs'])
    await owner.get(path).expect(200, { items: [], nextCursor: null });
});

it('handles duplicate start, body reuse and a competing start atomically', async () => {
  const task = start();
  await owner.post('/tasks/start', task).expect(201);
  await owner.post('/tasks/start', task).expect(201);
  await owner
    .post('/tasks/start', { ...task, title: 'changed' })
    .expect(409)
    .expect(errorCode('ID_REUSED'));
  await owner
    .post('/tasks/start', start())
    .expect(409)
    .expect(errorCode('OPEN_SITTING'));
  for (let i = 0; i < 2; i++) {
    const { body } = await owner.get('/home').expect(200);
    expect(body).toMatchObject({
      state: 'active',
      sitting: { sittingId: task.sittingId, clockVersion: 1 },
    });
  }
  const { body } = await owner.get('/tasks').expect(200);
  expect(body.items).toHaveLength(1);
});

it('allows exactly one winner for simultaneous starts from two devices', async () => {
  const results = await Promise.all(
    [owner, second].map((client) => client.post('/tasks/start', start())),
  );
  expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
    201, 409,
  ]);
  expect((await owner.get('/tasks').expect(200)).body.items).toHaveLength(1);
});

it.each([
  ['blank title', { title: '   ' }],
  ['null title', { title: null }],
  ['missing title', { title: undefined }],
  ['long title', { title: 'a'.repeat(201) }],
  ['injected owner', { userId: id() }],
  ['bad zone', { timezone: 'Mars/Base' }],
  ['invalid UUID', { eventId: 'oops' }],
  ['invalid sitting', { sittingId: null }],
  ['fractional sequence', { sequence: 1.5 }],
  ['date only', { occurredAt: '2026-01-01' }],
  ['impossible date', { occurredAt: '2026-02-30T00:00:00.000Z' }],
] as const)('rejects %s without creating work', async (_, values) => {
  await owner.post('/tasks/start', { ...start(), ...values }).expect(400);
  await owner.get('/home').expect(200, { state: 'empty' });
});
it('trims a title and accepts the maximum length', async () => {
  const title = 'a'.repeat(200);
  const { body } = await owner
    .post('/tasks/start', { ...start(), title: ' ' + title + ' ' })
    .expect(201);
  expect(body.title).toBe(title);
});

it('deducts a pause, rejects invalid transitions and retries Stop once', async () => {
  const { path, sittingId } = await active();
  await owner
    .post(path + '/resume', clock(2, 1))
    .expect(409)
    .expect(errorCode('INVALID_STATE'));
  await owner.post(path + '/pause', clock(2, 5)).expect(200);
  await owner.post(path + '/pause', clock(3, 6)).expect(409);
  await owner.post(path + '/resume', clock(3, 10)).expect(200);
  const stop = clock(4, 20);
  const { body } = await owner.post(path + '/stop', stop).expect(200);
  expect(body).toMatchObject({
    sittingId,
    recordedMs: 900000,
    breakMs: 300000,
    note: null,
    noteVersion: 0,
    endReason: 'stopped',
  });
  await owner.post(path + '/stop', stop).expect(200);
  for (const action of ['stop', 'resume', 'checkpoint', 'reconcile']) {
    await owner.post(path + '/' + action, clock(5, 30)).expect(409);
  }
  expect((await owner.get('/logs').expect(200)).body.items).toHaveLength(1);
});

it('recovers at the checkpoint while paused and excludes overnight time', async () => {
  const { path } = await active();
  await owner.post(path + '/pause', clock(2, 5)).expect(200);
  await owner.post(path + '/checkpoint', clock(3, 15)).expect(200);
  await owner
    .post(path + '/reconcile', clock(3, 1440))
    .expect(409)
    .expect(errorCode('SEQUENCE_CONFLICT'));
  const { body } = await owner
    .post(path + '/reconcile', clock(4, 1440))
    .expect(200);
  expect(body).toMatchObject({
    endedAt: instant(15),
    endReason: 'closed',
    recordedMs: 300000,
    breakMs: 600000,
  });
});

it('recovers zero minutes without a checkpoint', async () => {
  const { path } = await active();
  const { body } = await owner
    .post(path + '/reconcile', clock(2, 1440))
    .expect(200);
  expect(body).toMatchObject({ endedAt: instant(0), recordedMs: 0 });
});

it('rejects a gap in clock events and backwards timestamps', async () => {
  const { path } = await active();
  await owner
    .post(path + '/checkpoint', clock(3, 2))
    .expect(409)
    .expect(errorCode('SEQUENCE_CONFLICT'));
  await owner
    .post(path + '/checkpoint', clock(2, -1))
    .expect(400)
    .expect(errorCode('INVALID_TIME'));
  await owner.post(path + '/checkpoint', clock(2, 0)).expect(200);
});

it('keeps notes and clock versions independent through delayed replay, correction and clear', async () => {
  const { path, taskId } = await stopped();
  const first = { ...mutation(0), note: ' draft ' };
  const note = path + '/note';
  const { body } = await owner.put(note, first).expect(200);
  expect(body).toMatchObject({ note: 'draft', noteVersion: 1 });
  await owner.put(note, { ...mutation(1), note: 'final' }).expect(200);
  await owner.put(note, first).expect(200);
  await owner
    .put(note, { ...first, note: 'changed' })
    .expect(409)
    .expect(errorCode('ID_REUSED'));
  await owner
    .put(note, { ...mutation(0), note: 'late' })
    .expect(409)
    .expect(errorCode('VERSION_CONFLICT'));
  const correction = {
    ...clock(3, 30),
    startedAt: instant(0),
    endedAt: instant(18),
    breakMs: 0,
  };
  for (let i = 0; i < 2; i++)
    await owner.post(path + '/corrections', correction).expect(200);
  expect((await owner.get(path).expect(200)).body).toMatchObject({
    taskId,
    clockVersion: 3,
    note: 'final',
    noteVersion: 2,
    recordedMs: 1080000,
  });
  await owner.put(note, { ...mutation(2), note: null }).expect(200);
  expect((await owner.get(path).expect(200)).body).toMatchObject({
    note: null,
    noteVersion: 3,
  });
});

it('rejects work-in-progress notes and enforces note boundaries after Stop', async () => {
  const { path } = await active();
  await owner
    .put(path + '/note', { ...mutation(0), note: 'early' })
    .expect(409);
  await owner.post(path + '/stop', clock(2, 20)).expect(200);
  for (const note of ['', '   ', 'x'.repeat(2001), 10, undefined]) {
    await owner.put(path + '/note', { ...mutation(0), note }).expect(400);
  }
  await owner
    .put(path + '/note', { ...mutation(0), note: 'x'.repeat(2000) })
    .expect(200);
});

it('continues a task without reviving an older note or changing the task count', async () => {
  const { path, taskId } = await stopped();
  await owner.put(path + '/note', { ...mutation(0), note: 'Q3' }).expect(200);
  expect((await owner.get('/home').expect(200)).body).toMatchObject({
    state: 'returning',
    sitting: { taskId, note: 'Q3' },
  });
  const sittingId = id();
  await owner
    .post('/tasks/' + taskId + '/start', {
      sittingId,
      timezone: 'Asia/Kolkata',
      ...clock(1, 30),
    })
    .expect(201);
  await owner
    .post('/sittings/' + sittingId + '/stop', clock(2, 40))
    .expect(200);
  await owner.put(path + '/note', { ...mutation(1), note: 'old' }).expect(200);
  expect((await owner.get('/home').expect(200)).body.sitting).toMatchObject({
    sittingId,
    note: null,
  });
  expect((await owner.get('/tasks').expect(200)).body.items).toHaveLength(1);
  const page = (await owner.get('/logs?limit=1').expect(200)).body;
  expect(page.items[0].sittingId).toBe(sittingId);
  expect(page.nextCursor).toBeTruthy();
  const next = (
    await owner
      .get('/logs')
      .query({ limit: 1, cursor: page.nextCursor })
      .expect(200)
  ).body;
  expect(next.items[0].note).toBe('old');
  expect(next.nextCursor).toBeNull();
  await other
    .get('/logs')
    .query({ limit: 1, cursor: page.nextCursor })
    .expect(400)
    .expect(errorCode('INVALID_CURSOR'));
});

it('assigns midnight crossings to the original local day and recomputes after correction', async () => {
  const { path } = await stopped(25);
  const day = '/logs?from=2026-01-01&to=2026-01-01';
  expect((await owner.get(day).expect(200)).body.items).toHaveLength(1);
  await owner
    .post(path + '/corrections', {
      ...clock(3, 50),
      startedAt: instant(30),
      endedAt: instant(45),
      breakMs: 0,
    })
    .expect(200);
  expect((await owner.get(day).expect(200)).body.items).toHaveLength(0);
  expect((await owner.get(path).expect(200)).body.localDate).toBe('2026-01-02');
});

it('rejects impossible corrections, allows adjacency and prevents double counting', async () => {
  const { path } = await stopped();
  await stopped(25);
  const correct = (a: number, b: number, breakMs = 0) =>
    owner.post(path + '/corrections', {
      ...clock(3, 60),
      startedAt: instant(a),
      endedAt: instant(b),
      breakMs,
    });
  for (const req of [
    correct(10, 5),
    correct(0, 61),
    correct(0, 1, 60001),
    correct(0, 1, -1),
  ]) {
    await req.expect(400).expect(errorCode('INVALID_TIME'));
  }
  await correct(0, 26).expect(409).expect(errorCode('OVERLAP'));
  await correct(0, 25).expect(200);
});

it.each(['/tasks', '/logs', '/compliments'])(
  'validates pagination on %s',
  async (path) => {
    for (const limit of [0, -1, 101, 1.5])
      await owner.get(path).query({ limit }).expect(400);
    await owner
      .get(path + '?cursor=invalid')
      .expect(400)
      .expect(errorCode('INVALID_CURSOR'));
    await owner.get(path + '?limit=100').expect(200);
  },
);

it('conceals other owners’ work for both reads and mutations', async () => {
  const { path, taskId } = await stopped();
  await other.get(path).expect(404).expect(errorCode('NOT_FOUND'));
  await other
    .put(path + '/note', { ...mutation(0), note: 'changed' })
    .expect(404)
    .expect(errorCode('NOT_FOUND'));
  await other
    .post('/tasks/' + taskId + '/start', {
      ...clock(1, 30),
      timezone: 'UTC',
      sittingId: id(),
    })
    .expect(404)
    .expect(errorCode('NOT_FOUND'));
  expect((await owner.get(path).expect(200)).body.note).toBeNull();
});

it('transfers control explicitly and rejects delayed checkpoints without changing start', async () => {
  const { path } = await active();
  await second
    .post(path + '/checkpoint', clock(2, 1))
    .expect(409)
    .expect(errorCode('NOT_CONTROLLER'));
  const { body } = await second
    .post(path + '/takeover', clock(2, 5))
    .expect(200);
  expect(body.startedAt).toBe(instant(0));
  await owner
    .post(path + '/checkpoint', clock(3, 6))
    .expect(409)
    .expect(errorCode('NOT_CONTROLLER'));
  await second.post(path + '/checkpoint', clock(3, 7)).expect(200);
  await owner.post(path + '/stop', clock(4, 8)).expect(200);
});
