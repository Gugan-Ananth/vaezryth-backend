import { inject } from 'vitest';
import { DataSource } from 'typeorm';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { createHttpFixture } from '../support/http-fixture.js';
export * from '../support/commands.js';
export const base = '/api/v1';

type Fixture = Awaited<ReturnType<typeof createHttpFixture>>;

export function useApi() {
  let fixture: Fixture;
  const { port, password } = inject('cluster');
  const db = new DataSource({
    type: 'postgres',
    host: '127.0.0.1',
    port,
    password,
    username: 'postgres',
    database: 'postgres',
  });
  beforeAll(async () => {
    await db.initialize();
  });
  afterAll(async () => {
    await db.destroy();
  });
  const tokens = ['', '', ''];
  beforeEach(async () => {
    const users = [randomUUID(), randomUUID()];
    for (const user of users) {
      await db.query('INSERT INTO users(id) VALUES($1)', [user]);
      await db.query('INSERT INTO accounts(user_id,email) VALUES($1,$2)', [
        user,
        user + '@example.test',
      ]);
      await db.query('INSERT INTO preferences(user_id) VALUES($1)', [user]);
    }
    for (const [i, user] of [users[0], users[0], users[1]].entries()) {
      const device = randomUUID();
      tokens[i] = randomBytes(32).toString('base64url');
      await db.query('INSERT INTO devices(id,user_id) VALUES($1,$2)', [
        device,
        user,
      ]);
      await db.query(
        "INSERT INTO sessions(token_hash,device_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
        [createHash('sha256').update(tokens[i]).digest('hex'), device],
      );
    }
    fixture = await createHttpFixture([], db);
  });
  afterEach(async () => {
    await fixture?.close();
  });
  function client(index: number) {
    const headers = () => ({ Authorization: 'Bearer ' + tokens[index] });
    return {
      get: (path: string) => fixture.http.get(base + path).set(headers()),
      post: (path: string, body: object) =>
        fixture.http
          .post(base + path)
          .set(headers())
          .send(body),
      put: (path: string, body: object) =>
        fixture.http
          .put(base + path)
          .set(headers())
          .send(body),
      patch: (path: string, body: object) =>
        fixture.http
          .patch(base + path)
          .set(headers())
          .send(body),
    };
  }
  return {
    owner: client(0),
    second: client(1),
    other: client(2),
    raw: () => fixture.http,
    database: db,
  };
}

export function errorCode(code: string) {
  return ({ body }: { body: unknown }) => {
    expect(body).toMatchObject({
      error: { code, message: expect.any(String) },
    });
  };
}
