import {
  Body,
  Controller,
  Get,
  Post,
  HttpCode,
  Param,
  Query,
  UseGuards,
  UseFilters,
} from '@nestjs/common';
import { Caller, SessionGuard } from './session.js';
import { StudyErrorFilter } from './study-error.filter.js';
import type { Session } from '../domain/models.js';
import type { z } from 'zod';

import { SyncService } from '../application/sync.service.js';
import { snapshot, confirmation } from './schemas/merge.schema.js';
import { uuid, sync } from './schemas/query.schema.js';
@Controller('api/v1')
@UseGuards(SessionGuard)
@UseFilters(StudyErrorFilter)
export class SyncController {
  constructor(private readonly service: SyncService) {}
  @Get('sync') pull(
    @Caller() user: Session,
    @Query({ schema: sync }) query: z.infer<typeof sync>,
  ) {
    return this.service.pull(user, query);
  }
  @Post('merges/preview') @HttpCode(200) preview(
    @Caller() user: Session,
    @Body({ schema: snapshot }) input: z.infer<typeof snapshot>,
  ) {
    return this.service.preview(user, input);
  }
  @Post('merges/:previewId/confirm') @HttpCode(200) confirm(
    @Caller() user: Session,
    @Param('previewId', { schema: uuid }) id: string,
    @Body({ schema: confirmation }) input: z.infer<typeof confirmation>,
  ) {
    return this.service.confirm(user, id, input);
  }
}
