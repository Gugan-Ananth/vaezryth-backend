import type { Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { DatabaseModule } from '../src/database/database.module.js';
import { flushRequestLogs } from '../src/logging/request-log.writer.js';

// Use the actual Nest router and middleware. Never connect to a developer's DB.
export async function createHttpFixture(controllers: Type[] = []) {
  const logDir = await mkdtemp(join(tmpdir(), 'vaezryth-http-'));
  const previous = process.env.REQUEST_LOG_DIR;
  process.env.REQUEST_LOG_DIR = logDir;
  async function cleanup() {
    if (previous === undefined) delete process.env.REQUEST_LOG_DIR;
    else process.env.REQUEST_LOG_DIR = previous;
    await flushRequestLogs();
    await rm(logDir, { recursive: true, force: true });
  }
  try {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers,
    })
      .overrideModule(DatabaseModule)
      .useModule(class NoDatabaseModule {})
      .compile();
    const app = module.createNestApplication();
    await app.init();
    return {
      http: request(app.getHttpServer() as App),
      logDir,
      async close() {
        try {
          await app.close();
        } finally {
          await cleanup();
        }
      },
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
