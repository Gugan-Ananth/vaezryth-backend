import { z } from 'zod';
import { mutation, version } from './fields.js';
const settings = z.strictObject({
  encouragement: z.boolean(),
  notePreviews: z.boolean(),
  insights: z.boolean(),
  compliments: z.enum(['show', 'silent', 'off']),
  zenSoundKey: z
    .string()
    .trim()
    .min(1)
    .refine((value) => !value.includes('\0'))
    .nullable(),
});

export const syncedPreferences = settings.extend({
  version,
});
export const updatePreferences = settings
  .partial()
  .extend(mutation)
  .refine((value) =>
    Object.keys(settings.shape).some((key) => Object.hasOwn(value, key)),
  );
