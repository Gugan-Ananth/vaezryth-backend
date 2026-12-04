import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { flushRequestLogs } from './../src/logging/request-log.writer.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let logDir: string;

  beforeEach(async () => {
    logDir = await mkdtemp(join(tmpdir(), 'vaezryth-e2e-logs-'));
    process.env.REQUEST_LOG_DIR = logDir;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
    await flushRequestLogs();
    delete process.env.REQUEST_LOG_DIR;
    await rm(logDir, { recursive: true, force: true });
  });
});
