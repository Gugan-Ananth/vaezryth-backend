import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { flushRequestLogs } from '../src/logging/request-log.writer.js';

import { createHttpFixture } from './http-fixture.js';

describe('AppController (e2e)', () => {
  let fixture: Awaited<ReturnType<typeof createHttpFixture>>;
  beforeAll(async () => {
    fixture = await createHttpFixture();
  });
  afterAll(async () => {
    await fixture?.close();
  });

  it.each(['/', '/?task=ignored'])(
    'GET %s returns the plain text greeting',
    async (path) => {
      await fixture.http.get(path).expect(200).expect('Hello World!');
    },
  );

  it('HEAD / returns headers without a body', async () => {
    const response = await fixture.http.head('/').expect(200);
    expect(response.text).toBeUndefined();
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)(
    'rejects %s on the read-only root',
    async (method) => {
      await fixture.http[method]('/').expect(404);
    },
  );

  it('rejects malformed JSON', async () => {
    await fixture.http.post('/').type('json').send('{').expect(400);
  });

  it('does not answer an unknown API route with the greeting', async () => {
    await fixture.http.get('/api/v1/unknown-endpoint').expect(404);
  });
  it('keeps private payload fields and credentials out of both request logs', async () => {
    await fixture.http
      .post('/api/v1/tasks/start')
      .set('Authorization', 'Bearer private-session-marker')
      .send({ title: 'private-title-marker', note: 'private-note-marker' });
    await flushRequestLogs();
    for (const file of ['requests.log', 'errors.log']) {
      const log = await readFile(join(fixture.logDir, file), 'utf8');
      expect(log).toContain('/tasks/start');
      expect(log).not.toMatch(/private-(session|title|note)-marker/);
    }
  });
});
