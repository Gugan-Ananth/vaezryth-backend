import type {
  Session,
  Page,
  Range,
  Card,
  Task,
  Preferences,
} from '../domain/models.js';
import type {
  Sitting,
  ClockEvent,
  Correction,
  Action,
} from '../domain/clock.js';

export interface Results<T> {
  items: T[];
  nextCursor: string | null;
}
export interface Change {
  revision: number;
  resourceId: string;
  resourceType: 'task' | 'sitting' | 'preferences' | 'compliment';
}
export interface Insights {
  recordedMs: number;
  byTask: { taskId: string; recordedMs: number }[];
  byDay: { localDate: string; sessions: number }[];
}

// Every operation here is scoped to the verified owner and the current transaction.
export interface StudyRepository {
  readonly session: Session;
  readonly revision: number;
  digest(value: unknown): string;
  task(id: string): Promise<Task | undefined>;
  tasks(
    query: Page,
  ): Promise<Results<{ taskId: string; title: string; lastStartedAt: string }>>;
  addTask(task: Task): Promise<void>;
  latest(): Promise<Sitting | undefined>;
  find(id: string): Promise<Sitting | undefined>;
  sitting(id: string): Promise<Sitting>;
  overlap(s: Sitting): Promise<{ id: string; open: boolean } | undefined>;
  save(s: Sitting, insert?: boolean): Promise<void>;
  event(
    s: Sitting,
    action: Action | 'start',
    event: ClockEvent | Correction,
  ): Promise<void>;
  events(id: string): Promise<(ClockEvent & { action: string })[]>;
  note(
    id: string,
    note: string | null,
    expected: number,
  ): Promise<{ sittingId: string; note: string | null; noteVersion: number }>;
  logs(query: Page & Range): Promise<Results<Sitting>>;
  insights(query: Range): Promise<Insights>;
  preferences(): Promise<Preferences>;
  update(p: Preferences): Promise<void>;
  total(): Promise<number>;
  award(hours: number, guest?: Card): Promise<void>;
  cards(q: Page, enabled: boolean): Promise<Results<Card>>;
  card(id: string): Promise<Card>;
  seen(id: string): Promise<Card>;
  preview(
    source: string,
    digest: string,
  ): Promise<{ previewId: string; expiresAt: string }>;
  confirm(id: string, digest: string): Promise<void>;
  changes(after: number, limit: number): Promise<Change[]>;
}
export abstract class StudyStore {
  abstract authenticate(token: string): Promise<Session>;
  abstract transaction<T>(
    session: Session,
    work: (repo: StudyRepository) => Promise<T>,
    write?: boolean,
  ): Promise<T>;
  abstract mutate(
    session: Session,
    operation: string,
    id: string,
    body: object,
    work: (repo: StudyRepository) => Promise<object>,
  ): Promise<object>;
}
