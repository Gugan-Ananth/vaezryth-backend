import { randomUUID } from 'node:crypto';
export const id = () => randomUUID();
export const instant = (minutes: number) =>
  new Date(Date.UTC(2026, 0, 1, 18, minutes)).toISOString();
export const clock = (sequence: number, minutes: number) => ({
  eventId: id(),
  sequence,
  occurredAt: instant(minutes),
});
export const start = (minutes = 0) => ({
  ...clock(1, minutes),
  taskId: id(),
  sittingId: id(),
  title: 'Probability',
  timezone: 'Asia/Kolkata',
});
export const mutation = (expectedVersion: number) => ({
  mutationId: id(),
  expectedVersion,
});
