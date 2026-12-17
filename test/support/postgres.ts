import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { DataSource } from 'typeorm';
import { databaseOptions } from '../../src/infrastructure/database/options.js';

declare module 'vitest' {
  interface ProvidedContext {
    cluster: { port: number; password: string };
  }
}

export default async function setup(project: TestProject) {
  const bin =
    process.env.PG_BIN ??
    (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '');
  const server = createServer();
  await new Promise<void>((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', resolve),
  );
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test port');
  const port = address.port;
  server.close();
  const password = randomBytes(32).toString('hex');
  const root = mkdtempSync(join(tmpdir(), 'study-pg-'));
  const data = join(root, 'data');
  const pw = join(root, 'password');
  let started = false;
  function run(name: string, ...args: string[]) {
    execFileSync(join(bin, name), args, {
      windowsHide: true,
      stdio: name === 'pg_ctl' ? 'inherit' : 'pipe',
      timeout: 60000,
    });
  }
  function cleanup() {
    if (started) run('pg_ctl', '-D', data, '-m', 'fast', '-w', 'stop');
    rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
  try {
    writeFileSync(pw, password, { mode: 0o600 });
    run(
      'initdb',
      '-D',
      data,
      '-U',
      'postgres',
      '--pwfile=' + pw,
      '-A',
      'scram-sha-256',
      '-E',
      'UTF8',
      '--locale=C',
    );
    run(
      'pg_ctl',
      '-D',
      data,
      '-l',
      join(root, 'server.log'),
      '-o',
      '-h 127.0.0.1 -p ' + port,
      '-w',
      'start',
    );
    started = true;
    const db = new DataSource(
      databaseOptions({
        DB_HOST: '127.0.0.1',
        DB_PORT: String(port),
        DB_USER: 'postgres',
        DB_NAME: 'postgres',
        DB_PASSWORD: password,
      }),
    );
    await db.initialize();
    try {
      await db.runMigrations();
    } finally {
      await db.destroy();
    }
    project.provide('cluster', { port, password });
    return cleanup;
  } catch (error) {
    try {
      cleanup();
    } catch (cleanupError) {
      console.error(cleanupError);
    }
    throw error;
  }
}
