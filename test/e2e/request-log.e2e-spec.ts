import { createHttpFixture } from '../support/http-fixture.js';
import { LogProbeController } from '../support/log-probe.controller.js';

describe('Request logging', () => {
  let fixture: Awaited<ReturnType<typeof createHttpFixture>>;
  beforeEach(async () => {
    fixture = await createHttpFixture([LogProbeController]);
  });
  afterEach(async () => {
    await fixture?.close();
  });

  it('logs each request once and copies only failures into errors.log', async () => {
    await fixture.http.get('/').expect(200, 'Hello World!');
    await fixture.http.get('/bad').expect(400);
    await fixture.http.get('/private').expect(401);
    await fixture.http.get('/private-missing').expect(404);
    await fixture.http.get('/boom').expect(500);
    for (const file of ['requests.log', 'errors.log']) {
      const text = await fixture.readLog(file);
      expect(text).not.toContain('private-');
      const rows = text
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as { status: number });
      expect(rows.map((row) => row.status)).toEqual(
        file === 'errors.log'
          ? [400, 401, 404, 500]
          : [200, 400, 401, 404, 500],
      );
    }
  });
  it.each(['/echo', '/api/v1/echo'])(
    'logs only the template for %s',
    async (path) => {
      const body = { note: 'private-note', password: 'private-password' };
      await fixture.http
        .post(path + '/private-id?token=private-token')
        .send(body)
        .expect(201, { received: body });
      const text = await fixture.readLog();
      expect(text).not.toContain('private-');
      expect(JSON.parse(text)).toMatchObject({
        method: 'POST',
        route: path + '/:id',
        status: 201,
      });
    },
  );
  it('keeps simultaneous apps isolated', async () => {
    const other = await createHttpFixture();
    try {
      await fixture.http.get('/bad').expect(400);
      await other.http.get('/').expect(200);
      expect(JSON.parse(await fixture.readLog())).toMatchObject({
        route: '/bad',
        status: 400,
      });
      expect(JSON.parse(await other.readLog())).toMatchObject({
        route: '/',
        status: 200,
      });
    } finally {
      await other.close();
    }
  });
});
