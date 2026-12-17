import { Body, Controller, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { startTask } from '../../src/study-hall/http/schemas/tasks.schema.js';
import {
  stopSitting,
  saveNote,
} from '../../src/study-hall/http/schemas/sittings.schema.js';
import { updatePreferences } from '../../src/study-hall/http/schemas/preferences.schema.js';

// Exercise the real application pipe and middleware without registering any
// sample endpoints in production or pretending to persist a sitting.
@Controller('api/v1/validation-probe')
export class ValidationProbe {
  @Post('start')
  start(@Body({ schema: startTask }) value: unknown) {
    return value;
  }

  @Post('stop')
  @HttpCode(200)
  stop(@Body({ schema: stopSitting }) value: unknown) {
    return value;
  }

  @Put('note')
  note(@Body({ schema: saveNote }) value: unknown) {
    return value;
  }

  @Patch('preferences')
  patch(@Body({ schema: updatePreferences }) value: unknown) {
    return value;
  }
}
