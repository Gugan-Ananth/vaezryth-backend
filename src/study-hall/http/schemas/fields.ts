import { z } from 'zod';
// The client sends the reviewed text directly. Keep input modality and all
// intermediate speech data outside the synced request shapes.
export function textField(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => !value.includes('\0') && Array.from(value).length <= max,
    );
}

export const zone = z.string().refine((value) => {
  if (!value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

export const event = {
  eventId: z.guid(),
  occurredAt: z.iso.datetime({ precision: 3 }),
};

// PostgreSQL integer columns hold both versions and event sequences.
export const version = z.int().nonnegative().max(2147483647);
export const mutation = { mutationId: z.guid(), expectedVersion: version };
