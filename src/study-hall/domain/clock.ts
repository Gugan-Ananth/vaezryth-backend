import { fail } from './error.js';
export type Action =
  | 'pause'
  | 'resume'
  | 'stop'
  | 'checkpoint'
  | 'takeover'
  | 'reconcile'
  | 'correct';
export interface ClockEvent {
  eventId: string;
  sequence: number;
  occurredAt: string;
}
export interface Correction extends ClockEvent {
  startedAt: string;
  endedAt: string;
  breakMs: number;
}
export interface Sitting {
  sittingId: string;
  taskId: string;
  title: string;
  timezone: string;
  startedAt: string;
  lastSeenAt: string;
  pausedAt: string | null;
  endedAt: string | null;
  endReason: 'stopped' | 'closed' | null;
  breakMs: number;
  clockVersion: number;
  controllerId: string | null;
  note: string | null;
  noteVersion: number;
}
export function begin(
  event: ClockEvent & {
    taskId: string;
    title: string;
    sittingId: string;
    timezone: string;
  },
  device: string,
): Sitting {
  const { taskId, title, sittingId, timezone, occurredAt } = event;
  return {
    taskId,
    title,
    sittingId,
    timezone,
    startedAt: occurredAt,
    lastSeenAt: occurredAt,
    pausedAt: null,
    endedAt: null,
    endReason: null,
    breakMs: 0,
    clockVersion: 1,
    controllerId: device,
    note: null,
    noteVersion: 0,
  };
}
export function advance(
  previous: Sitting,
  action: Action,
  event: ClockEvent | Correction,
  device: string,
): Sitting {
  if (event.sequence !== previous.clockVersion + 1)
    fail('SEQUENCE_CONFLICT', { currentVersion: previous.clockVersion });
  const s = { ...previous, clockVersion: event.sequence };
  if (action === 'correct') {
    if (!s.endedAt || !('breakMs' in event)) fail('INVALID_STATE');
    const { startedAt, endedAt, breakMs } = event;
    if (
      endedAt > event.occurredAt ||
      breakMs < 0 ||
      Date.parse(endedAt) - Date.parse(startedAt) < breakMs
    )
      fail('INVALID_TIME');
    return { ...s, startedAt, endedAt, lastSeenAt: endedAt, breakMs };
  }
  if (s.endedAt) fail('INVALID_STATE');
  if (action !== 'stop' && action !== 'takeover' && s.controllerId !== device)
    fail('NOT_CONTROLLER');
  if (event.occurredAt < s.lastSeenAt) fail('INVALID_TIME');
  if (action !== 'reconcile') s.lastSeenAt = event.occurredAt;
  if (action === 'takeover') s.controllerId = device;
  if (action === 'pause') {
    if (s.pausedAt) fail('INVALID_STATE');
    s.pausedAt = s.lastSeenAt;
  }
  if (action === 'resume' && !s.pausedAt) fail('INVALID_STATE');
  if (action === 'stop' || action === 'reconcile') {
    s.endedAt = s.lastSeenAt;
    s.endReason = action === 'stop' ? 'stopped' : 'closed';
    s.controllerId = null;
  }
  if ((action === 'resume' || s.endedAt) && s.pausedAt) {
    s.breakMs += Date.parse(s.lastSeenAt) - Date.parse(s.pausedAt);
    s.pausedAt = null;
  }
  return s;
}
export function localDate(s: Sitting) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: s.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(s.startedAt));
  return ['year', 'month', 'day']
    .map((k) =>
      parts
        .find((p) => p.type === k)!
        .value.padStart(k === 'year' ? 4 : 2, '0'),
    )
    .join('-');
}
export function recorded(s: Sitting) {
  return s.endedAt
    ? Date.parse(s.endedAt) - Date.parse(s.startedAt) - s.breakMs
    : null;
}
export function view(s: Sitting) {
  const {
    taskId,
    sittingId,
    title,
    timezone,
    startedAt,
    clockVersion,
    lastSeenAt,
    endedAt,
    endReason,
    breakMs,
    note,
    noteVersion,
  } = s;
  const base = { taskId, sittingId, title, timezone, startedAt, clockVersion };
  return endedAt
    ? {
        ...base,
        state: 'ended',
        endedAt,
        endReason,
        breakMs,
        recordedMs: recorded(s),
        localDate: localDate(s),
        note,
        noteVersion,
      }
    : { ...base, state: s.pausedAt ? 'paused' : 'running', lastSeenAt };
}
