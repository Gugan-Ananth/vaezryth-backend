import { randomUUID } from 'node:crypto';
import { createHttpFixture } from '../http-fixture.js';

export const id = () => randomUUID();
export const instant = (minutes: number) =>
  new Date(Date.UTC(2026, 0, 1, 18, minutes)).toISOString();
export const clock = (sequence: number, minutes: number) => ({
  eventId: id(),
  sequence,
  occurredAt: instant(minutes),
});
export const start = (minutes = 0) => ({
  ...clock(1, minutes),
  taskId: id(),
  sittingId: id(),
  title: 'Probability',
  timezone: 'Asia/Kolkata',
});
export const mutation = (expectedVersion: number) => ({
  mutationId: id(),
  expectedVersion,
});
export const base = '/api/v1';

type Fixture = Awaited<ReturnType<typeof createHttpFixture>>;

// Synthetic session labels. Wire these to isolated authenticated fixtures when
// linked accounts land. No credentials are read from .env or sent off-process.
export function useApi() {
  let fixture: Fixture;
  beforeEach(async () => {
    fixture = await createHttpFixture();
  });
  afterEach(async () => {
    await fixture?.close();
  });
  function client(token: string) {
    const headers = { Authorization: 'Bearer ' + token };
    return {
      get: (path: string) => fixture.http.get(base + path).set(headers),
      post: (path: string, body: object) =>
        fixture.http
          .post(base + path)
          .set(headers)
          .send(body),
      put: (path: string, body: object) =>
        fixture.http
          .put(base + path)
          .set(headers)
          .send(body),
      patch: (path: string, body: object) =>
        fixture.http
          .patch(base + path)
          .set(headers)
          .send(body),
    };
  }
  return {
    owner: client('owner-phone'),
    second: client('owner-web'),
    other: client('other-phone'),
    raw: () => fixture.http,
  };
}

export function errorCode(code: string) {
  return ({ body }: { body: unknown }) => {
    expect(body).toMatchObject({
      error: { code, message: expect.any(String) },
    });
  };
}
