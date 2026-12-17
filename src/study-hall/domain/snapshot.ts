import type { Action, ClockEvent, Correction } from './clock.js';
import type { Card, Preferences, Task } from './models.js';

export interface Snapshot {
  sourceId: string;
  tasks: Task[];
  sittings: {
    id: string;
    taskId: string;
    timezone: string;
    clockVersion: number;
    noteVersion: number;
    note: string | null;
  }[];
  events: ({ sittingId: string } & (
    | (ClockEvent & { action: Exclude<Action, 'correct'> | 'start' })
    | (Correction & { action: 'correct' })
  ))[];
  preferences: Preferences;
  compliments: Card[];
}
export interface Confirmation extends Snapshot {
  mutationId: string;
  resolutions: { conflictId: string; choice: 'guest' | 'destination' }[];
}
