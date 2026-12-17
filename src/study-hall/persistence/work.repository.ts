import { OwnerRepository } from './owner.repository.js';
import type { Page, Range, Task } from '../domain/models.js';
import {
  localDate,
  recorded,
  type Sitting,
  type Correction,
  type ClockEvent,
} from '../domain/clock.js';
import { fail } from '../domain/error.js';
const projection = `SELECT s.id "sittingId",s.task_id "taskId",t.title,s.timezone,s.started_at "startedAt",s.last_seen_at "lastSeenAt",s.paused_at "pausedAt",s.ended_at "endedAt",s.end_reason "endReason",s.break_ms::float8 "breakMs",s.clock_version "clockVersion",s.controller_id "controllerId",s.note,s.note_version "noteVersion"
 FROM sittings s JOIN tasks t ON (s.user_id,s.task_id)=(t.user_id,t.id) WHERE s.user_id=$1 `;
const range =
  ' AND s.ended_at IS NOT NULL AND ($2::date IS NULL OR s.local_date >= $2) AND ($3::date IS NULL OR s.local_date <= $3) AND ($4::uuid IS NULL OR s.task_id=$4)';
export class WorkRepository extends OwnerRepository {
  async task(id: string) {
    return (
      await this.rows<Task>(
        'SELECT id,title,created_at "createdAt" FROM tasks WHERE user_id=$1 AND id=$2',
        id,
      )
    )[0];
  }
  async addTask(t: Task) {
    await this.rows(
      'INSERT INTO tasks(user_id,id,title,created_at) VALUES($1,$2,$3,$4)',
      t.id,
      t.title,
      t.createdAt,
    );
    this.changed('task', t.id);
  }
  async tasks(query: Page) {
    const p = this.paging(query, 'tasks');
    const items = await this.rows<{
      taskId: string;
      title: string;
      lastStartedAt: string;
    }>(
      `
 WITH recent AS (SELECT t.id,t.title,coalesce(max(s.started_at),t.created_at) AS latest FROM tasks t
 LEFT JOIN sittings s ON s.task_id=t.id AND s.user_id=t.user_id WHERE t.user_id=$1 GROUP BY t.id)
 SELECT id "taskId",title,latest "lastStartedAt" FROM recent WHERE $2::timestamptz IS NULL OR (latest,id)<($2,$3::uuid) ORDER BY latest DESC,id DESC LIMIT $4`,
      p.at,
      p.id,
      p.limit,
    );
    return p.finish(items, (r) => [r.lastStartedAt, r.taskId]);
  }
  async find(id: string) {
    return (await this.rows<Sitting>(projection + ' AND s.id=$2', id))[0];
  }
  async sitting(id: string) {
    return (await this.find(id)) ?? fail('NOT_FOUND');
  }
  async latest() {
    return (
      await this.rows<Sitting>(
        projection + ' ORDER BY s.ended_at DESC NULLS FIRST,s.id DESC LIMIT 1',
      )
    )[0];
  }
  async overlap(s: Sitting) {
    return (
      await this.rows<{ id: string; open: boolean }>(
        `SELECT id,ended_at IS NULL AS open FROM sittings WHERE user_id=$1 AND id<>$2
 AND (tstzrange(started_at,ended_at,'[)') && tstzrange($3,$4,'[)') OR (ended_at IS NULL AND $4::timestamptz IS NULL)) LIMIT 1`,
        s.sittingId,
        s.startedAt,
        s.endedAt,
      )
    )[0];
  }
  async save(s: Sitting, insert = false) {
    const values = [
      s.sittingId,
      s.taskId,
      s.timezone,
      localDate(s),
      s.startedAt,
      s.lastSeenAt,
      s.pausedAt,
      s.endedAt,
      s.endReason,
      s.breakMs,
      recorded(s),
      s.clockVersion,
      s.controllerId,
      s.note,
      s.noteVersion,
    ];
    if (insert)
      await this.rows(
        `INSERT INTO sittings(user_id,id,task_id,timezone,local_date,started_at,last_seen_at,paused_at,ended_at,end_reason,break_ms,recorded_ms,clock_version,controller_id,note,note_version)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        ...values,
      );
    else
      await this.rows(
        `UPDATE sittings SET local_date=$5,started_at=$6,last_seen_at=$7,paused_at=$8,ended_at=$9,end_reason=$10,break_ms=$11,recorded_ms=$12,clock_version=$13,controller_id=$14,updated_at=now()
 WHERE user_id=$1 AND id=$2 AND task_id=$3 AND timezone=$4`,
        ...values.slice(0, 13),
      );
    this.changed('sitting', s.sittingId, s.clockVersion);
  }
  async note(id: string, note: string | null, expected: number) {
    const [row] = await this.rows<{
      sittingId: string;
      note: string | null;
      noteVersion: number;
    }>(
      `WITH updated AS (UPDATE sittings SET note=$3,note_version=note_version+1,updated_at=now() WHERE user_id=$1 AND id=$2 AND ended_at IS NOT NULL AND note_version=$4 RETURNING *)
 SELECT id "sittingId",note,note_version "noteVersion" FROM updated`,
      id,
      note,
      expected,
    );
    if (!row) fail('VERSION_CONFLICT');
    this.changed('sitting', id, row.noteVersion);
    return row;
  }
  async event(s: Sitting, action: string, e: ClockEvent | Correction) {
    const correction = 'breakMs' in e ? e : null;
    await this.rows(
      `INSERT INTO sitting_events(id,sitting_id,sequence,action,occurred_at,effective_end,effective_start,corrected_break_ms,device_id)
 SELECT $3,id,$4,$5,$6,$7,$8,$9,$10 FROM sittings WHERE user_id=$1 AND id=$2`,
      s.sittingId,
      e.eventId,
      e.sequence,
      action,
      e.occurredAt,
      correction?.endedAt ?? (action === 'reconcile' ? s.endedAt : null),
      correction?.startedAt,
      correction?.breakMs,
      this.session.deviceId,
    );
  }
  events(id: string) {
    return this.rows<ClockEvent & { action: string }>(
      `SELECT e.id "eventId",e.sitting_id "sittingId",e.sequence,e.action,e.occurred_at "occurredAt",e.effective_start "startedAt",e.effective_end "endedAt",e.corrected_break_ms::float8 "breakMs",e.device_id "deviceId" FROM sitting_events e JOIN sittings s ON e.sitting_id=s.id WHERE s.user_id=$1 AND s.id=$2 ORDER BY e.sequence`,
      id,
    );
  }
  async logs(query: Page & Range) {
    const p = this.paging(query, 'logs');
    const rows = await this.rows<Sitting>(
      projection +
        range +
        ' AND ($5::timestamptz IS NULL OR (s.started_at,s.id)<($5,$6::uuid)) ORDER BY s.started_at DESC,s.id DESC LIMIT $7',
      query.from,
      query.to,
      query.taskId,
      p.at,
      p.id,
      p.limit,
    );
    return p.finish(rows, (r) => [r.startedAt, r.sittingId]);
  }
  async insights(q: Range) {
    const values = [q.from, q.to, q.taskId];
    const byTask = await this.rows<{ taskId: string; recordedMs: number }>(
      'SELECT task_id "taskId",sum(recorded_ms)::float8 "recordedMs" FROM sittings s WHERE user_id=$1' +
        range +
        ' GROUP BY task_id ORDER BY task_id',
      ...values,
    );
    const byDay = await this.rows<{ localDate: string; sessions: number }>(
      'SELECT local_date::text "localDate",count(*)::int sessions FROM sittings s WHERE user_id=$1' +
        range +
        ' GROUP BY local_date ORDER BY local_date',
      ...values,
    );
    return {
      recordedMs: byTask.reduce((total, row) => total + row.recordedMs, 0),
      byTask,
      byDay,
    };
  }
}
