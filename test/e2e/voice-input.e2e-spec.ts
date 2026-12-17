import { ValidationProbe } from '../support/validation-probe.controller.js';
import { createHttpFixture } from '../support/http-fixture.js';
import { clock, mutation, start } from '../support/commands.js';

describe('HTTP validation of reviewed voice input', () => {
  const path = '/api/v1/validation-probe/';
  let fixture: Awaited<ReturnType<typeof createHttpFixture>>;
  beforeAll(async () => {
    fixture = await createHttpFixture([ValidationProbe]);
  });
  afterAll(async () => {
    await fixture?.close();
  });

  it('accepts the same text and independent clock fields as typing', async () => {
    const task = { ...start(), title: '  Verify login  ' };
    await fixture.http
      .post(path + 'start')
      .send(task)
      .expect(201, { ...task, title: 'Verify login' });
    const stop = clock(2, 20);
    await fixture.http
      .post(path + 'stop')
      .send(stop)
      .expect(200, stop);
    const note = {
      ...mutation(0),
      note: 'Login works. Expired tokens still need testing.',
    };
    await fixture.http
      .put(path + 'note')
      .send(note)
      .expect(200, note);
  });

  it('returns a private validation error for speech payloads and local settings', async () => {
    const invalid = {
      error: { code: 'INVALID_INPUT', message: 'Invalid request fields.' },
    };
    const marker = 'private-voice-marker';
    await fixture.http
      .post(path + 'start')
      .send({ ...start(), transcript: marker })
      .expect(400, invalid);
    await fixture.http
      .post(path + 'stop')
      .send({ ...clock(2, 20), audio: marker })
      .expect(400, invalid);
    await fixture.http
      .put(path + 'note')
      .send({ ...mutation(0), note: { draft: marker } })
      .expect(400, invalid);
    await fixture.http
      .patch(path + 'preferences')
      .send({ ...mutation(0), encouragement: true, spokenReplies: true })
      .expect(400, invalid);

    for (const name of ['requests.log', 'errors.log']) {
      const text = await fixture.readLog(name);
      expect(text).toContain(path + 'note');
      expect(text).not.toContain(marker);
      expect(text).not.toContain('Expired tokens');
    }
  });
});
