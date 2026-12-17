import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RequestLogWriter } from './request-log.writer.js';

@Injectable()
export class RequestLogMiddleware implements NestMiddleware {
  constructor(private readonly writer: RequestLogWriter) {}
  use(req: Request, res: Response, next: NextFunction): void {
    res.once('finish', () => {
      // Only a registered route template is safe. Raw URLs can include user data.
      const route = (req.route as { path?: unknown } | undefined)?.path;
      this.writer.write({
        at: new Date(),
        method: req.method,
        route: typeof route === 'string' ? route : '[unmatched]',
        statusCode: res.statusCode,
      });
    });
    next();
  }
}
