import { z } from 'zod';
import { event, version, mutation, textField } from './fields.js';
export const stopSitting = z.strictObject({
  ...event,
  sequence: version.min(2),
});

export const saveNote = z.strictObject({
  ...mutation,
  note: textField(2000).nullable(),
});

export const correct = stopSitting.extend({
  startedAt: event.occurredAt,
  endedAt: event.occurredAt,
  breakMs: z.int(),
});
