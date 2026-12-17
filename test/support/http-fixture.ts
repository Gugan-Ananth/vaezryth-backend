import { DataSource } from 'typeorm';
import {
  Global,
  Module,
  type Type,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { observe } from '../../src/infrastructure/observe.js';
import { AppModule } from '../../src/app.module.js';
import { DatabaseModule } from '../../src/infrastructure/database/database.module.js';
import {
  LOG_DIRECTORY,
  RequestLogWriter,
} from '../../src/infrastructure/logging/request-log.writer.js';

export async function createHttpFixture(
  controllers: Type[] = [],
  source?: DataSource,
) {
  @Global()
  @Module({
    providers: [{ provide: DataSource, useValue: source ?? {} }],
    exports: [DataSource],
  })
  class TestDatabaseModule {}
  const logDir = await mkdtemp(join(tmpdir(), 'vaezryth-http-'));
  let app: INestApplication | undefined;
  async function close() {
    try {
      await app?.close();
    } finally {
      await rm(logDir, { recursive: true, force: true });
    }
  }
  try {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers,
    })
      .overrideModule(observe)
      .useModule(class NoTelemetryModule {})
      .overrideModule(DatabaseModule)
      .useModule(TestDatabaseModule)
      .overrideProvider(LOG_DIRECTORY)
      .useValue(logDir)
      .compile();
    app = module.createNestApplication();
    await app.init();
    const writer = app.get(RequestLogWriter);
    return {
      http: request(app.getHttpServer() as App),
      close,
      async readLog(file = 'requests.log') {
        await writer.flush();
        return readFile(join(logDir, file), 'utf8');
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
