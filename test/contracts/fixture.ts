import { createHttpFixture } from '../support/http-fixture.js';
export * from '../support/commands.js';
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
