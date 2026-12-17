import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { join } from 'node:path';
import { RequestLogMiddleware } from './request-log.middleware.js';
import { LOG_DIRECTORY, RequestLogWriter } from './request-log.writer.js';

@Module({
  providers: [
    {
      provide: LOG_DIRECTORY,
      useFactory: () =>
        process.env.REQUEST_LOG_DIR || join(process.cwd(), 'logs'),
    },
    RequestLogWriter,
  ],
})
export class LoggingModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLogMiddleware).forRoutes('{*splat}');
  }
}
