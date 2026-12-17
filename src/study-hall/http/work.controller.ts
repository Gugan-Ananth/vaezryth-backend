import {
  Body,
  Controller,
  Get,
  Post,
  HttpCode,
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

import { WorkService } from '../application/work.service.js';
import { startTask, continueTask } from './schemas/tasks.schema.js';
import { stopSitting, correct, saveNote } from './schemas/sittings.schema.js';
import { uuid, logs, page, range } from './schemas/query.schema.js';
@Controller('api/v1')
@UseGuards(SessionGuard)
@UseFilters(StudyErrorFilter)
export class WorkController {
  constructor(private readonly service: WorkService) {}
  @Get('home') home(@Caller() user: Session) {
    return this.service.home(user);
  }
  @Get('tasks') tasks(
    @Caller() user: Session,
    @Query({ schema: page }) query: z.infer<typeof page>,
  ) {
    return this.service.tasks(user, query);
  }
  @Get('logs') logs(
    @Caller() user: Session,
    @Query({ schema: logs }) query: z.infer<typeof logs>,
  ) {
    return this.service.logs(user, query);
  }
  @Get('insights') insights(
    @Caller() user: Session,
    @Query({ schema: range }) query: z.infer<typeof range>,
  ) {
    return this.service.insights(user, query);
  }
  @Get('sittings/:id') sitting(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.service.sitting(user, id);
  }
  @Post('tasks/start') start(
    @Caller() user: Session,
    @Body({ schema: startTask }) input: z.infer<typeof startTask>,
  ) {
    return this.service.start(user, input.taskId, input);
  }
  @Post('tasks/:taskId/start') resumeTask(
    @Caller() user: Session,
    @Param('taskId', { schema: uuid }) taskId: string,
    @Body({ schema: continueTask }) input: z.infer<typeof continueTask>,
  ) {
    return this.service.start(user, taskId, input);
  }
  @Put('sittings/:id/note') note(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: saveNote }) input: z.infer<typeof saveNote>,
  ) {
    return this.service.note(user, id, input);
  }
  @Post('sittings/:id/stop') @HttpCode(200) stop(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: stopSitting }) input: z.infer<typeof stopSitting>,
  ) {
    return this.service.clock(user, id, 'stop', input);
  }
  @Post('sittings/:id/checkpoint') @HttpCode(200) checkpoint(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: stopSitting }) input: z.infer<typeof stopSitting>,
  ) {
    return this.service.clock(user, id, 'checkpoint', input);
  }
  @Post('sittings/:id/pause') @HttpCode(200) pause(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: stopSitting }) input: z.infer<typeof stopSitting>,
  ) {
    return this.service.clock(user, id, 'pause', input);
  }
  @Post('sittings/:id/resume') @HttpCode(200) resume(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: stopSitting }) input: z.infer<typeof stopSitting>,
  ) {
    return this.service.clock(user, id, 'resume', input);
  }
  @Post('sittings/:id/takeover') @HttpCode(200) takeover(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: stopSitting }) input: z.infer<typeof stopSitting>,
  ) {
    return this.service.clock(user, id, 'takeover', input);
  }
  @Post('sittings/:id/reconcile') @HttpCode(200) reconcile(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: stopSitting }) input: z.infer<typeof stopSitting>,
  ) {
    return this.service.clock(user, id, 'reconcile', input);
  }
  @Post('sittings/:id/corrections') @HttpCode(200) correct(
    @Caller() user: Session,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: correct }) input: z.infer<typeof correct>,
  ) {
    return this.service.clock(user, id, 'correct', input);
  }
}
