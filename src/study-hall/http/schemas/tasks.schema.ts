import { z } from 'zod';
import { event, zone, textField } from './fields.js';
export const continueTask = z.strictObject({
  ...event,
  sequence: z.literal(1),
  sittingId: z.guid().toLowerCase(),
  timezone: zone,
});

export const startTask = continueTask.extend({
  taskId: z.guid().toLowerCase(),
  title: textField(200),
});
