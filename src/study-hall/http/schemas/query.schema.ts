import { z } from 'zod';
export const uuid = z.guid().toLowerCase();
const limit = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.int().min(1).max(100))
  .default(20);
export const page = z.strictObject({
  limit,
  cursor: z.string().max(512).optional(),
});
const dates = {
  from: z.iso
    .date()
    .refine((value) => !value.startsWith('0000-'))
    .optional(),
  to: z.iso
    .date()
    .refine((value) => !value.startsWith('0000-'))
    .optional(),
};
function ordered(q: { from?: string; to?: string }) {
  return !q.from || !q.to || q.from <= q.to;
}
export const range = z.strictObject(dates).refine(ordered);
export const logs = page
  .extend({ ...dates, taskId: uuid.optional() })
  .refine(ordered);
export const sync = z.strictObject({
  limit,
  after: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.int().nonnegative())
    .default(0),
});
export const seen = z.strictObject({ mutationId: uuid });
