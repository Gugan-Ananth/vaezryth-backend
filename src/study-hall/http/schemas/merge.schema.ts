import { z } from 'zod';
import { event, textField, version, zone } from './fields.js';
import { syncedPreferences } from './preferences.schema.js';
import { uuid } from './query.schema.js';
const time = event.occurredAt;
const task = z.strictObject({
  id: uuid,
  title: textField(200),
  createdAt: time,
});
const sitting = z.strictObject({
  id: uuid,
  taskId: uuid,
  timezone: zone,
  clockVersion: version.min(1),
  noteVersion: version,
  note: textField(2000).nullable(),
  startedAt: time.optional(),
  endedAt: time.nullable().optional(),
  lastSeenAt: time.optional(),
  pausedAt: time.nullable().optional(),
  breakMs: z.int().nonnegative().optional(),
  recordedMs: z.int().nonnegative().nullable().optional(),
  endReason: z.enum(['closed', 'stopped']).nullable().optional(),
  localDate: z.iso.date().optional(),
});
const command = z.strictObject({
  ...event,
  sittingId: uuid,
  sequence: version.min(1),
  action: z.enum([
    'start',
    'pause',
    'resume',
    'stop',
    'takeover',
    'reconcile',
    'checkpoint',
  ]),
});
const correction = command.extend({
  action: z.literal('correct'),
  startedAt: time,
  endedAt: time,
  breakMs: z.int(),
});
const award = z.strictObject({
  id: uuid,
  thresholdHours: z.union([z.literal(50), z.literal(100)]),
  awardedAt: time,
  seenAt: time.nullable(),
});
export const snapshot = z.strictObject({
  sourceId: uuid,
  tasks: z.array(task),
  sittings: z.array(sitting),
  events: z.array(z.discriminatedUnion('action', [command, correction])),
  preferences: syncedPreferences,
  compliments: z.array(award).max(2),
});
export const confirmation = snapshot.extend({
  mutationId: uuid,
  resolutions: z.array(
    z.strictObject({
      conflictId: z.string(),
      choice: z.enum(['guest', 'destination']),
    }),
  ),
});
export type Snapshot = z.infer<typeof snapshot>;
export type Confirmation = z.infer<typeof confirmation>;
