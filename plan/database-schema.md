## DrawDB import

```dbml
Enum goal_unit {
  minutes
  tasks
  milestones
}

Enum sitting_end_reason {
  completed
  stopped
  closed
}

Enum sitting_event_type {
  start
  checkpoint
  break_start
  break_end
  complete
  stop
  reconcile
}

Table users {
  id uuid [pk]
  name text [note: 'Null for a guest']
  email text [unique, note: 'Lowercased. Null for a guest']
  timezone text [not null, default: 'UTC', note: 'IANA name']
  is_guest boolean [not null, default: true]
  password_hash text [note: 'Slow hash. Null for a guest']
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  Note: 'Guest: is_guest, no name, no email, no password. Registered: email, name, and password_hash set, is_guest false.'
}

Table password_resets {
  id uuid [pk]
  user_id uuid [not null]
  token_hash text [not null, unique, note: 'Hash of the token in the email link']
  expires_at timestamptz [not null]
  consumed_at timestamptz
  created_at timestamptz [not null]

  Note: 'One-time reset link. The email carries the raw token.'
}

Table authentications {
  id uuid [pk]
  user_id uuid [not null]
  access_token_hash text [not null, unique, note: 'Hash of the auth token']
  refresh_token_hash text [not null, unique, note: 'Hash of the refresh token']
  access_expires_at timestamptz [not null]
  refresh_expires_at timestamptz [not null]
  revoked_at timestamptz
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  Note: 'One row per signed-in device. The phone stores the raw tokens.'
}

Table goals {
  id uuid [pk, note: 'Client-generated']
  user_id uuid [not null]
  title text [not null]
  unit goal_unit [not null, note: 'Chosen when the goal is created']
  target_value integer [note: 'Minutes or a count. Null until they set a target']
  progress integer [not null, default: 0, note: 'Running total in the goal unit']
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  indexes {
    (id, user_id) [unique]
    user_id
  }
}

Table milestones {
  id uuid [pk, note: 'Client-generated']
  goal_id uuid [not null]
  user_id uuid [not null]
  title text [not null]
  position integer [not null]
  created_at timestamptz [not null]

  indexes {
    (id, goal_id) [unique]
    (goal_id, position)
  }
}

Table milestone_checks {
  id uuid [pk, note: 'Client-generated']
  milestone_id uuid [not null]
  user_id uuid [not null]
  sitting_id uuid
  checked_at timestamptz [not null]
  undone_at timestamptz

  indexes {
    milestone_id [note: 'Partial unique where undone_at is null']
    (user_id, checked_at)
  }
}

Table tasks {
  id uuid [pk, note: 'Client-generated']
  user_id uuid [not null]
  goal_id uuid [note: 'Optional']
  milestone_id uuid [note: 'Optional. Requires goal_id, and the milestone must share that goal']
  title text [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  indexes {
    (id, user_id) [unique]
    (user_id, updated_at)
  }
}

Table daily_plan_tasks {
  id uuid [pk, note: 'Client-generated']
  user_id uuid [not null]
  task_id uuid [not null]
  plan_date date [not null, note: 'A day in the user timezone']
  position integer [not null]
  created_at timestamptz [not null]

  indexes {
    (task_id, plan_date) [unique]
    (user_id, plan_date, position)
  }
}

Table quotes {
  id uuid [pk]
  body text [not null]
  created_at timestamptz [not null]

  Note: 'Catalog. One line is picked per user per day.'
}

Table daily_quotes {
  id uuid [pk]
  user_id uuid [not null]
  quote_id uuid [not null]
  quote_date date [not null, note: 'Local date']
  created_at timestamptz [not null]

  indexes {
    (user_id, quote_date) [unique]
  }
}

Table sittings {
  id uuid [pk, note: 'Client-generated. Offline merge key']
  user_id uuid [not null]
  task_id uuid [not null]
  goal_id uuid [note: 'Snapshot of the task goal at start']
  task_title text [not null, note: 'Snapshot of the title at start. This is what the day log shows']
  local_date date [not null, note: 'Calendar date of started_at in the user timezone']
  started_at timestamptz [not null]
  last_seen_at timestamptz [not null]
  ended_at timestamptz
  end_reason sitting_end_reason
  focused_ms bigint [note: 'Null while open. Set when the sitting ends']
  break_ms bigint [not null, default: 0]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  indexes {
    (id, user_id) [unique]
    user_id [note: 'Partial unique where ended_at is null. One open sitting']
    (user_id, local_date, started_at)
    (goal_id, local_date)
  }

  Note: 'One study sitting. The day log is these rows for one user and one local_date.'
}

Table sitting_events {
  id uuid [pk, note: 'Client-generated. A retry inserts nothing']
  sitting_id uuid [not null]
  user_id uuid [not null]
  event_type sitting_event_type [not null]
  sequence integer [not null]
  client_occurred_at timestamptz [not null]
  received_at timestamptz [not null]
  occurred_at timestamptz [not null, note: 'Clock the sitting uses after repair']
  clock_repaired boolean [not null]
  created_at timestamptz [not null]

  indexes {
    (sitting_id, sequence) [unique]
  }

  Note: 'Append-only log of what happened inside the sitting.'
}

Ref: password_resets.user_id > users.id [delete: cascade]
Ref: authentications.user_id > users.id [delete: cascade]
Ref: goals.user_id > users.id [delete: cascade]
Ref: milestones.goal_id > goals.id [delete: cascade]
Ref: milestone_checks.milestone_id > milestones.id [delete: cascade]
Ref: milestone_checks.sitting_id > sittings.id [delete: set null]
Ref: tasks.user_id > users.id [delete: cascade]
Ref: tasks.goal_id > goals.id [delete: restrict]
Ref: tasks.milestone_id > milestones.id [delete: restrict]
Ref: daily_plan_tasks.user_id > users.id [delete: cascade]
Ref: daily_plan_tasks.task_id > tasks.id [delete: cascade]
Ref: daily_quotes.user_id > users.id [delete: cascade]
Ref: daily_quotes.quote_id > quotes.id [delete: restrict]
Ref: sittings.user_id > users.id [delete: cascade]
Ref: sittings.task_id > tasks.id [delete: restrict]
Ref: sittings.goal_id > goals.id [delete: restrict]
Ref: sitting_events.sitting_id > sittings.id [delete: cascade]
```
