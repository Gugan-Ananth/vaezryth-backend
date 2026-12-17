import {
  Body,
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Put,
  UseGuards,
  UseFilters,
} from '@nestjs/common';
import { Caller, SessionGuard } from './session.js';
import { StudyErrorFilter } from './study-error.filter.js';
import type { Session } from '../domain/models.js';
import type { z } from 'zod';

import { AccountService } from '../application/account.service.js';
import { updatePreferences } from './schemas/preferences.schema.js';
import { uuid, page, seen } from './schemas/query.schema.js';
@Controller('api/v1')
@UseGuards(SessionGuard)
@UseFilters(StudyErrorFilter)
export class AccountController {
  constructor(private readonly service: AccountService) {}
  @Get('me') me(@Caller() user: Session) {
    return user;
  }
  @Get('preferences') preferences(@Caller() user: Session) {
    return this.service.preferences(user);
  }
  @Patch('preferences') update(
    @Caller() user: Session,
    @Body({ schema: updatePreferences })
    input: z.infer<typeof updatePreferences>,
  ) {
    return this.service.update(user, input);
  }
  @Get('zen/sounds') sounds() {
    return this.service.sounds();
  }
  @Get('compliments') cards(
    @Caller() user: Session,
    @Query({ schema: page }) query: z.infer<typeof page>,
  ) {
    return this.service.cards(user, query);
  }
  @Put('compliments/:id/seen') seen(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: seen }) input: z.infer<typeof seen>,
  ) {
    return this.service.seen(user, id, input.mutationId);
  }
}
