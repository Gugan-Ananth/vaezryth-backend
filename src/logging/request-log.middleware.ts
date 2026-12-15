import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { join } from 'node:path';
import { formatRequestLog } from './request-log.format.js';
import { enqueueLogWrite, requestLogPaths } from './request-log.writer.js';

export function resolveLogDirectory(): string {
  const configured = process.env.REQUEST_LOG_DIR;
  if (configured && configured.length > 0) return configured;
  return join(process.cwd(), 'logs');
}

@Injectable()
export class RequestLogMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    // Study Hall payloads can contain private notes, titles and credentials.
    const url = req.originalUrl || req.url;
    const path = url.split('?')[0];
    const privateApi = /^\/api\/v1(?:\/|$)/i.test(path);
    let responseBody: unknown;
    let captured = false;
    const capture = (body: unknown) => {
      if (!privateApi && !captured) {
        responseBody = body;
        captured = true;
      }
    };

    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    res.json = function json(this: Response, body?: unknown) {
      capture(body);
      return originalJson(body);
    } as Response['json'];

    res.send = function send(this: Response, body?: unknown) {
      capture(body);
      return originalSend(body);
    } as Response['send'];

    res.on('finish', () => {
      const text = formatRequestLog({
        at: new Date(),
        method: req.method,
        url: privateApi ? path : url,
        payload: privateApi ? '[redacted]' : req.body,
        statusCode: res.statusCode,
        response: privateApi ? '[redacted]' : responseBody,
      });
      const paths = requestLogPaths(resolveLogDirectory());
      enqueueLogWrite(paths.requests, text);
      if (res.statusCode >= 400) enqueueLogWrite(paths.errors, text);
    });

    next();
  }
}
