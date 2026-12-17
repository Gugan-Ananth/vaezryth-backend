import {
  Catch,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { StudyError } from '../domain/error.js';
@Catch(StudyError)
export class StudyErrorFilter implements ExceptionFilter {
  catch({ code, details }: StudyError, host: ArgumentsHost) {
    const status =
      code === 'UNAUTHENTICATED'
        ? 401
        : code === 'NOT_FOUND'
          ? 404
          : code === 'UNAVAILABLE'
            ? 503
            : ['INVALID_INPUT', 'INVALID_TIME', 'INVALID_CURSOR'].includes(code)
              ? 400
              : 409;
    const res = host.switchToHttp().getResponse<Response>();
    if (status === 401) res.setHeader('WWW-Authenticate', 'Bearer');
    res
      .status(status)
      .json({
        error: {
          code,
          message: code.replaceAll('_', ' ').toLowerCase() + '.',
          ...details,
        },
      });
  }
}
