# Study Hall database schema

Companion to the [build plan](study-hall-idea.md) and [API stubs](api-stubs.md). This diagram describes the logical model. The [migrations](../src/infrastructure/database/migrations/) define the deployed tables, including hashed bearer sessions and separate mutation acknowledgments. The [old PDF](archive/database-diagram.pdf) illustrates the [archived schema](archive/database-schema.md).

**First release** uses durable device storage. Create a local owner without a network request. Store tasks, sittings, clock events and preferences locally. Keep unsubmitted note drafts keyed by sitting ID on that device only. A new install cannot recover an unlinked guest. The PostgreSQL types below describe the same records when sync is available. Use equivalent local types and constraints.

**Later releases** add authenticated devices, merge previews, sync and collectible cards. The backend adds these tables in its second migration. Goals, daily plans, remote quotes and music uploads are outside this schema.

## DrawDB import

Copy the DBML block. Apply the additional PostgreSQL constraints below separately.

```dbml
Enum sitting_end_reason {
  stopped
  closed
}

Enum clock_action {
  start
  checkpoint
  pause
  resume
  stop
  reconcile
  correct
  takeover
}

Enum compliment_mode {
  show
  silent
  off
}

Table users {
  id uuid [pk]
  timezone text [not null, default: 'UTC', note: 'IANA time zone']
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table preferences {
  user_id uuid [pk]
  encouragement boolean [not null, default: true]
  note_previews boolean [not null, default: true]
  insights boolean [not null, default: false]
  compliments compliment_mode [not null, default: 'show']
  zen_sound_key text [note: 'Last selection only. Playback always starts off']
  version integer [not null, default: 0]
}

Table tasks {
  id uuid [pk]
  user_id uuid [not null]
  title varchar(200) [not null]
  created_at timestamptz [not null]

  indexes {
    (user_id, id) [unique]
  }
}

Table sittings {
  id uuid [pk]
  user_id uuid [not null]
  task_id uuid [not null]
  timezone text [not null, note: 'Zone at start, retained across travel']
  local_date date [not null]
  started_at timestamptz [not null]
  last_seen_at timestamptz [not null]
  paused_at timestamptz
  ended_at timestamptz
  end_reason sitting_end_reason
  break_ms bigint [not null, default: 0]
  recorded_ms bigint [note: 'Null until ended']
  clock_version integer [not null]
  note varchar(2000)
  note_version integer [not null, default: 0]
  controller_id uuid [note: 'Later sync only, active device']
  updated_at timestamptz [not null]

  indexes {
    (user_id, id) [unique]
    (user_id, local_date, started_at, id)
    (user_id, ended_at, id)
    (user_id, task_id, started_at)
  }
}

Table sitting_events {
  id uuid [pk, note: 'Client eventId retained on retries']
  sitting_id uuid [not null]
  sequence integer [not null, note: 'Resulting clock version']
  action clock_action [not null]
  occurred_at timestamptz [not null, note: 'Time of action on device']
  received_at timestamptz [note: 'Server receipt, null locally']
  effective_end timestamptz [note: 'Reconcile or correction']
  effective_start timestamptz [note: 'Correction only']
  corrected_break_ms bigint [note: 'Correction only']
  device_id uuid [note: 'Later sync, actor or new controller on takeover']

  indexes {
    (sitting_id, sequence) [unique]
  }
}

TableGroup first_release {
  users
  preferences
  tasks
  sittings
  sitting_events
}

// Later releases
Table accounts {
  user_id uuid [pk]
  email text [unique, not null, note: 'Normalized, verified email']
  linked_at timestamptz [not null]
}

Table devices {
  id uuid [pk]
  user_id uuid [not null]
  revoked_at timestamptz
  created_at timestamptz [not null]

  indexes {
    (user_id, id) [unique]
  }
}

Table merge_previews {
  id uuid [pk]
  user_id uuid [not null, note: 'Verified destination']
  source_id uuid [not null, note: 'Local guest, may exist only on device']
  source_digest text [not null]
  destination_revision bigint [not null]
  expires_at timestamptz [not null]
  confirmed_at timestamptz
}

Table sync_changes {
  user_id uuid [not null]
  revision bigint [not null]
  resource_type text [not null]
  resource_id uuid [not null]
  mutation_id uuid [not null]
  request_digest text [not null]
  result_version integer
  committed_at timestamptz [not null]

  indexes {
    (user_id, revision) [pk]
    (user_id, mutation_id) [unique]
  }
}

Table compliments {
  id uuid [pk]
  user_id uuid [not null]
  threshold_hours integer [not null]
  awarded_at timestamptz [not null]
  seen_at timestamptz

  indexes {
    (user_id, threshold_hours) [unique]
  }
}

TableGroup later_releases {
  accounts
  devices
  merge_previews
  sync_changes
  compliments
}

Ref: users.id - preferences.user_id [delete: cascade]
Ref: tasks.user_id > users.id [delete: cascade]
Ref: sittings.(user_id, task_id) > tasks.(user_id, id) [delete: cascade]
Ref: sitting_events.sitting_id > sittings.id [delete: cascade]
Ref: users.id - accounts.user_id [delete: cascade]
Ref: devices.user_id > users.id [delete: cascade]
Ref: sittings.(user_id, controller_id) > devices.(user_id, id)
Ref: merge_previews.user_id > users.id [delete: cascade]
Ref: sync_changes.user_id > users.id [delete: cascade]
Ref: compliments.user_id > users.id [delete: cascade]
```

## Constraints beyond the diagram

```sql
CREATE UNIQUE INDEX one_open_sitting ON sittings (user_id)
  WHERE ended_at IS NULL;

ALTER TABLE tasks ADD CHECK (length(trim(title)) > 0);
ALTER TABLE sitting_events ADD CHECK (sequence > 0);
ALTER TABLE sittings
  ADD CHECK (clock_version >= 1 AND note_version >= 0 AND break_ms >= 0),
  ADD CHECK (note IS NULL OR length(trim(note)) > 0),
  ADD CHECK (last_seen_at >= started_at),
  ADD CHECK (
    (ended_at IS NULL AND end_reason IS NULL AND recorded_ms IS NULL
      AND note IS NULL AND note_version = 0)
    OR
    (ended_at IS NOT NULL AND end_reason IS NOT NULL AND paused_at IS NULL
      AND ended_at >= last_seen_at AND recorded_ms IS NOT NULL
      AND recorded_ms >= 0
      AND recorded_ms + break_ms = extract(epoch FROM ended_at - started_at) * 1000)
  );

-- Later release
ALTER TABLE compliments ADD CHECK (threshold_hours IN (50, 100));
```

## Write rules

- Generate stable UUIDs on the client. Persist each clock event, its sitting projection and any new task in one transaction. Serialize writes per owner, including overlap checks. One open sitting includes a paused one. A conflicting start never closes it.
- Replay by sequence from 1. Start sets both start and last seen. Checkpoint, pause, resume and takeover advance last seen. Resume adds the elapsed pause to breaks. Stop closes any pending break and sets last seen and end to the stop instant. Reconcile uses the last saved instant as the end. The action itself can occur much later.
- A correction replaces start, end and total breaks together, retaining task, timezone, end reason and original events. Set projected last seen to the corrected end. Recompute local date from the effective start. Use millisecond precision. Reject negative durations, impossible event order and overlapping intervals for the same owner. Adjacent intervals are allowed. Never substitute upload time for offline work.
- Keep note writes separate from the clock. Update only the ended sitting matching owner, ID and expected note version. Increment even on clear. A null note with a positive version is a deliberate clear. Skipping requires no write. Preserve no previous note text in events, diagnostics or sync receipts.
- On the device, keep a durable receipt map keyed by operation UUID alongside local storage. Atomically save the keyed request digest, affected ID and applied version with each write. A retry returns that acknowledgment even if a later edit has replaced the original text. Device receipts stay local. The server uses its own sync changes for this purpose.
- Home reads the open row first, then the greatest ended time and ID. Editing a note cannot reorder history. Keep dismissal keyed to that sitting locally. The log groups whole sessions by start day. Never delete a task just to hide it from Home.

## Later sync and derived views

An account row distinguishes linked owners. Credential storage depends on the sign-in decision. Device identity alone never authenticates a caller. Scope every access by verified owner, including events via their sitting.

Queue unacknowledged operations durably on the device with their original IDs, expected versions and payloads. Serialize replay in dependency order. Keep conflicts locally until resolved. A server transaction locks the owner, checks the mutation receipt before versions, applies changes and assigns increasing revisions. One change per affected resource, using a stable derived mutation ID for secondary writes. Store a keyed request digest and result version, never a copy of a note. Pull current resource snapshots by revision. Keep receipts for the lifetime of the records.

Confirm a preview only once against the same guest snapshot and destination revision. Import tasks before sittings and events, preserving IDs. Coalesce identical records. Resolve divergent notes, overlapping times, competing open sittings and preference differences explicitly before committing. Never discard the local copy before acknowledgment.

Insights aggregate ended rows only. Recalculate the lifetime sum after Stop, recovery, correction and merge. Insert eligible cards once per threshold in the same transaction, retaining earlier awards after a downward correction. Merge duplicate awards by earliest award and preserve seen status. Generate optional facts from current rows without using private notes. Playback state, encouragement text, draft notes and graph totals need no server tables.
