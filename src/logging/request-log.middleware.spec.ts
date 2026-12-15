import {
  BadRequestException,
  Body,
  type CanActivate,
  Controller,
  type ExecutionContext,
  Get,
  type INestApplication,
  Injectable,
  MiddlewareConsumer,
  Module,
  type NestModule,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { AppModule } from '../app.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { RequestLogMiddleware } from './request-log.middleware.js';
import { flushRequestLogs, requestLogPaths } from './request-log.writer.js';

@Injectable()
class RejectPrivateGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ originalUrl?: string; url: string }>();
    const path = (req.originalUrl ?? req.url).split('?')[0];
    if (path === '/private') throw new UnauthorizedException('Sign in to keep this seat');
    return true;
  }
}

@Controller()
class ProbeController {
  @Get('ok')
  ok(): { hello: string } {
    return { hello: 'world' };
  }

  @Post(['echo', 'api/v1/echo'])
  echo(@Body() body: Record<string, unknown>): { received: Record<string, unknown> } {
    return { received: body };
  }

  @Get('bad')
  bad(): void {
    throw new BadRequestException('title is required');
  }

  @Get('private')
  privateRoute(): { secret: boolean } {
    return { secret: true };
  }

  @Get('boom')
  boom(): void {
    throw new Error('disk failed');
  }
}

@Module({
  controllers: [ProbeController],
  providers: [{ provide: APP_GUARD, useClass: RejectPrivateGuard }],
})
class ProbeModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLogMiddleware).forRoutes('{*splat}');
  }
}

describe('RequestLogMiddleware', () => {
  let app: INestApplication | undefined;
  let logDir: string | undefined;

  beforeEach(async () => {
    logDir = await mkdtemp(join(tmpdir(), 'vaezryth-request-log-'));
    process.env.REQUEST_LOG_DIR = logDir;
  });

  afterEach(async () => {
    await flushRequestLogs();
    if (app) {
      await app.close();
    }
    await flushRequestLogs();
    delete process.env.REQUEST_LOG_DIR;
    if (logDir) {
      await rm(logDir, { recursive: true, force: true });
    }
    app = undefined;
    logDir = undefined;
  });

  async function boot(root: typeof ProbeModule | typeof AppModule): Promise<void> {
    const moduleRef = await Test.createTestingModule({
      imports: [root],
    })
      .overrideModule(DatabaseModule)
      .useModule(class NoDatabaseModule {})
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  }

  it('writes each API call to requests.log, with a blank line between them', async () => {
    await boot(ProbeModule);
    const server = app!.getHttpServer();

    await request(server).get('/ok?day=2026-12-04').expect(200);
    await request(server)
      .post('/echo')
      .send({ title: 'algorithms', password: 'correct horse' })
      .expect(201);

    await flushRequestLogs();
    const text = await readFile(requestLogPaths(logDir!).requests, 'utf8');

    expect(text).toContain('Method: GET');
    expect(text).toContain('URL: /ok?day=2026-12-04');
    expect(text).toContain('Request payload: (none)');
    expect(text).toContain('Status: 200');
    expect(text).toContain('"hello": "world"');
    expect(text).toContain('Method: POST');
    expect(text).toContain('URL: /echo');
    expect(text).toContain('"title": "algorithms"');
    expect(text).toContain('"password": "[redacted]"');
    expect(text).not.toContain('correct horse');
    expect(text).toContain('Status: 201');
    expect(text).toContain('\n\n--------------------------------------------------------------------------------\n');
    expect(text.match(/URL: \/echo/g)).toHaveLength(1);
  });

  it('copies 400, 401, 404, and 500 responses into errors.log', async () => {
    await boot(ProbeModule);
    const server = app!.getHttpServer();

    await request(server).get('/ok').expect(200);
    await request(server).get('/bad').expect(400);
    await request(server).get('/private').expect(401);
    await request(server).get('/missing').expect(404);
    await request(server).get('/boom').expect(500);

    await flushRequestLogs();
    const errors = await readFile(requestLogPaths(logDir!).errors, 'utf8');
    const requestsLog = await readFile(requestLogPaths(logDir!).requests, 'utf8');

    expect(errors).toContain('URL: /bad');
    expect(errors).toContain('Status: 400');
    expect(errors).toContain('title is required');
    expect(errors).toContain('URL: /private');
    expect(errors).toContain('Status: 401');
    expect(errors).toContain('Sign in to keep this seat');
    expect(errors).not.toContain('"secret": true');
    expect(errors).toContain('URL: /missing');
    expect(errors).toContain('Status: 404');
    expect(errors).toContain('URL: /boom');
    expect(errors).toContain('Status: 500');
    expect(errors).not.toContain('Status: 200');
    expect(errors).toContain('\n\n--------------------------------------------------------------------------------\n');
    expect(requestsLog).toContain('Status: 200');
    expect(requestsLog).toContain('Status: 400');
    expect(requestsLog).toContain('Status: 500');
  });

  it('keeps Study Hall request and response bodies out of logs', async () => {
    await boot(ProbeModule);
    const body = { note: 'private-note-marker', title: 'private-title-marker' };
    await request(app!.getHttpServer())
      .post('/api/v1/echo?search=private-query-marker')
      .send(body)
      .expect(201, { received: body });
    await flushRequestLogs();
    const log = await readFile(requestLogPaths(logDir!).requests, 'utf8');
    expect(log).toContain('URL: /api/v1/echo');
    expect(log).toContain('Status: 201');
    expect(log).not.toContain('private-');
  });

  it('logs the running app through AppModule', async () => {
    await boot(AppModule);

    await request(app!.getHttpServer()).get('/').expect(200).expect('Hello World!');
    await flushRequestLogs();

    const text = await readFile(requestLogPaths(logDir!).requests, 'utf8');
    expect(text).toContain('URL: /');
    expect(text).toContain('Status: 200');
    expect(text).toContain('Hello World!');
  });
});
