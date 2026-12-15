import { clock, errorCode, mutation, start, useApi } from './fixture.js';

const { owner } = useApi();

it('saves reviewed text after Stop without charging for speech or overwriting newer work', async () => {
  const task = { ...start(), title: 'Verify login' };
  const path = '/sittings/' + task.sittingId;
  await owner.post('/tasks/start', task).expect(201);
  await owner.post(path + '/stop', clock(2, 20)).expect(200);
  const next = start(23);
  await owner.post('/tasks/start', next).expect(201);
  const reviewed = {
    ...mutation(0),
    note: 'Login works. Expired tokens still need testing.',
  };
  await owner.put(path + '/note', reviewed).expect(200);
  await owner
    .put(path + '/note', { ...mutation(1), note: 'Test refresh next.' })
    .expect(200);
  await owner.put(path + '/note', reviewed).expect(200);
  expect((await owner.get(path).expect(200)).body).toMatchObject({
    title: task.title,
    recordedMs: 1200000,
    clockVersion: 2,
    noteVersion: 2,
    note: 'Test refresh next.',
  });
  expect((await owner.get('/home').expect(200)).body).toMatchObject({
    state: 'active',
    sitting: { sittingId: next.sittingId },
  });
});

it('rejects extra speech data before writing tasks, clock events or notes', async () => {
  const task = start();
  const path = '/sittings/' + task.sittingId;
  await owner
    .post('/tasks/start', { ...task, transcript: 'draft' })
    .expect(400)
    .expect(errorCode('INVALID_INPUT'));
  await owner.get('/home').expect(200, { state: 'empty' });
  await owner.post('/tasks/start', task).expect(201);
  const stop = clock(2, 20);
  await owner
    .post(path + '/stop', { ...stop, audioBase64: 'draft' })
    .expect(400)
    .expect(errorCode('INVALID_INPUT'));
  await owner.post(path + '/stop', stop).expect(200);
  await owner
    .put(path + '/note', {
      ...mutation(0),
      note: 'Edited',
      transcript: 'draft',
    })
    .expect(400)
    .expect(errorCode('INVALID_INPUT'));
  expect((await owner.get(path).expect(200)).body).toMatchObject({
    note: null,
    noteVersion: 0,
  });
});

it('does not sync local companion settings even alongside valid preferences', async () => {
  const previous = (await owner.get('/preferences').expect(200)).body;
  for (const local of [
    { companionMode: 'conversational' },
    { spokenReplies: true },
    { microphonePermission: true },
  ]) {
    await owner
      .patch('/preferences', {
        ...mutation(previous.version),
        encouragement: false,
        ...local,
      })
      .expect(400)
      .expect(errorCode('INVALID_INPUT'));
  }
  await owner.get('/preferences').expect(200, previous);
});
