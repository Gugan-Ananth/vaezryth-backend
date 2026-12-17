import type { Response } from 'express';
import {
  Injectable,
  createParamDecorator,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { StudyStore } from '../application/study.store.js';
import { fail } from '../domain/error.js';
import type { Session } from '../domain/models.js';
export const Caller = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<{ session: Session }>().session,
);
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly store: StudyStore) {}
  async canActivate(ctx: ExecutionContext) {
    ctx
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Cache-Control', 'no-store');
    const request = ctx
      .switchToHttp()
      .getRequest<{ headers: { authorization?: string }; session: Session }>();
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(
      request.headers.authorization ?? '',
    )?.[1];
    if (!token) fail('UNAUTHENTICATED');
    request.session = await this.store.authenticate(token);
    return true;
  }
}
