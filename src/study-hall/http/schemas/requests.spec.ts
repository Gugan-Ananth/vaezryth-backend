import { randomUUID } from 'node:crypto';
import { continueTask, startTask } from './tasks.schema.js';
import { stopSitting, saveNote } from './sittings.schema.js';
import { updatePreferences, syncedPreferences } from './preferences.schema.js';

const event = {
  eventId: randomUUID(),
  sequence: 1,
  occurredAt: '2026-12-14T13:30:00.000Z',
};
const resume = { ...event, sittingId: randomUUID(), timezone: 'Asia/Kolkata' };
const task = { ...resume, taskId: randomUUID(), title: '   Login  ' };
const change = { mutationId: randomUUID(), expectedVersion: 0 };
const note = {
  ...change,
  note: '  Login works. I haven’t tested expired tokens.  ',
};
const prefs = {
  encouragement: true,
  notePreviews: true,
  insights: false,
  compliments: 'show',
  zenSoundKey: null,
  version: 0,
};

it('preserves reviewed text including negation and trims only surrounding space', () => {
  expect(startTask.parse(task)).toEqual({ ...task, title: 'Login' });
  expect(saveNote.parse(note)).toEqual({ ...change, note: note.note.trim() });
  expect(saveNote.parse({ ...change, note: null }).note).toBeNull();
  expect(saveNote.safeParse(change).success).toBe(false);
});

it('accepts only an event on Stop and never submits a note with it', () => {
  const stop = { ...event, sequence: 2 };
  expect(stopSitting.parse(stop)).toEqual(stop);
  expect(stopSitting.safeParse({ ...stop, note: note.note }).success).toBe(
    false,
  );
  expect(stopSitting.safeParse(event).success).toBe(false);
});

it.each([
  'audio',
  'audioBase64',
  'audioUrl',
  'transcript',
  'draft',
  'summary',
  'voiceSessionId',
  'inputMode',
  'confirmed',
  'completed',
])('rejects %s instead of silently dropping it', (key) => {
  const extra = { [key]: 'private' };
  expect(startTask.safeParse({ ...task, ...extra }).success).toBe(false);
  expect(continueTask.safeParse({ ...resume, ...extra }).success).toBe(false);
  expect(
    stopSitting.safeParse({ ...event, sequence: 2, ...extra }).success,
  ).toBe(false);
  expect(saveNote.safeParse({ ...note, ...extra }).success).toBe(false);
});

it.each([
  'companionMode',
  'spokenReplies',
  'microphonePermission',
  'reducedMotion',
  'voiceId',
])('keeps %s out of preference writes and merge snapshots', (key) => {
  const extra = { [key]: true };
  expect(
    updatePreferences.safeParse({ ...change, encouragement: false, ...extra })
      .success,
  ).toBe(false);
  expect(syncedPreferences.safeParse({ ...prefs, ...extra }).success).toBe(
    false,
  );
});

it('accepts normal synced settings and requires at least one changed field', () => {
  expect(syncedPreferences.parse(prefs)).toEqual(prefs);
  expect(updatePreferences.safeParse(change).success).toBe(false);
  expect(updatePreferences.parse({ ...change, encouragement: false })).toEqual({
    ...change,
    encouragement: false,
  });
});

it.each([
  '',
  '  ',
  'a\0b',
  '\ud800',
  false,
  42,
  { transcript: 'text' },
  ['voice'],
])('rejects invalid title or note %#', (value) => {
  expect(startTask.safeParse({ ...task, title: value }).success).toBe(false);
  expect(saveNote.safeParse({ ...note, note: value }).success).toBe(false);
});

it('uses PostgreSQL character boundaries for multilingual text', () => {
  for (const length of [200, 201, 2000, 2001]) {
    const value = '🎧'.repeat(length);
    expect(startTask.safeParse({ ...task, title: value }).success).toBe(
      length <= 200,
    );
    expect(saveNote.safeParse({ ...note, note: value }).success).toBe(
      length <= 2000,
    );
  }
});

it('rejects values outside PostgreSQL integer and text limits', () => {
  const overflow = 2147483648;
  expect(stopSitting.safeParse({ ...event, sequence: overflow }).success).toBe(
    false,
  );
  expect(
    saveNote.safeParse({ ...note, expectedVersion: overflow }).success,
  ).toBe(false);
  expect(
    syncedPreferences.safeParse({ ...prefs, version: overflow }).success,
  ).toBe(false);
  expect(
    updatePreferences.safeParse({ ...change, zenSoundKey: 'bad\0key' }).success,
  ).toBe(false);
});
