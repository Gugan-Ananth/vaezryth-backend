import { z } from 'zod';

// The client sends the reviewed text directly. Keep input modality and all
// intermediate speech data outside the synced request shapes.
function textField(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => !value.includes('\0') && Array.from(value).length <= max,
    );
}

const zone = z.string().refine((value) => {
  if (!value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

const event = {
  eventId: z.guid(),
  occurredAt: z.iso.datetime({ precision: 3 }),
};

export const continueTask = z.strictObject({
  ...event,
  sequence: z.literal(1),
  sittingId: z.guid(),
  timezone: zone,
});

export const startTask = continueTask.extend({
  taskId: z.guid(),
  title: textField(200),
});

export const stopSitting = z.strictObject({
  ...event,
  sequence: z.int().min(2),
});

const mutation = {
  mutationId: z.guid(),
  expectedVersion: z.int().nonnegative(),
};

export const saveNote = z.strictObject({
  ...mutation,
  note: textField(2000).nullable(),
});

const settings = z.strictObject({
  encouragement: z.boolean(),
  notePreviews: z.boolean(),
  insights: z.boolean(),
  compliments: z.enum(['show', 'silent', 'off']),
  zenSoundKey: z.string().trim().min(1).nullable(),
});

export const syncedPreferences = settings.extend({
  version: z.int().nonnegative(),
});
export const updatePreferences = settings
  .partial()
  .extend(mutation)
  .refine((value) =>
    Object.keys(settings.shape).some((key) => Object.hasOwn(value, key)),
  );
