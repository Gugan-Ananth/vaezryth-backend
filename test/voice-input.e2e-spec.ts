import { Body, Controller, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  startTask,
  stopSitting,
  saveNote,
  updatePreferences,
} from '../src/study-hall/requests.js';
import { flushRequestLogs } from '../src/logging/request-log.writer.js';
import { createHttpFixture } from './http-fixture.js';
import { clock, mutation, start } from './contracts/fixture.js';

// Exercise the real application pipe and middleware without registering any
// sample endpoints in production or pretending to persist a sitting.
@Controller('api/v1/validation-probe')
class ValidationProbe {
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

describe('HTTP validation of reviewed voice input', () => {
  const path = '/api/v1/validation-probe/';
  let fixture: Awaited<ReturnType<typeof createHttpFixture>>;
  beforeAll(async () => {
    fixture = await createHttpFixture([ValidationProbe]);
  });
  afterAll(async () => {
    await fixture?.close();
  });

  it('accepts the same text and independent clock fields as typing', async () => {
    const task = { ...start(), title: '  Verify login  ' };
    await fixture.http
      .post(path + 'start')
      .send(task)
      .expect(201, { ...task, title: 'Verify login' });
    const stop = clock(2, 20);
    await fixture.http
      .post(path + 'stop')
      .send(stop)
      .expect(200, stop);
    const note = {
      ...mutation(0),
      note: 'Login works. Expired tokens still need testing.',
    };
    await fixture.http
      .put(path + 'note')
      .send(note)
      .expect(200, note);
  });

  it('returns a private validation error for speech payloads and local settings', async () => {
    const invalid = {
      error: { code: 'INVALID_INPUT', message: 'Invalid request fields.' },
    };
    const marker = 'private-voice-marker';
    await fixture.http
      .post(path + 'start')
      .send({ ...start(), transcript: marker })
      .expect(400, invalid);
    await fixture.http
      .post(path + 'stop')
      .send({ ...clock(2, 20), audio: marker })
      .expect(400, invalid);
    await fixture.http
      .put(path + 'note')
      .send({ ...mutation(0), note: { draft: marker } })
      .expect(400, invalid);
    await fixture.http
      .patch(path + 'preferences')
      .send({ ...mutation(0), encouragement: true, spokenReplies: true })
      .expect(400, invalid);
    await flushRequestLogs();
    for (const name of ['requests.log', 'errors.log']) {
      const text = await readFile(join(fixture.logDir, name), 'utf8');
      expect(text).toContain(path + 'note');
      expect(text).not.toContain(marker);
      expect(text).not.toContain('Expired tokens');
    }
  });
});
