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

Enum zen_track_source {
  upload
  link
}

Enum zen_track_status {
  pending
  ready
  failed
}

Enum zen_playback_mode {
  off
  nature
  playlist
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

Table zen_sounds {
  id uuid [pk]
  slug text [not null, unique]
  name text [not null]
  loops boolean [not null, default: true]
  created_at timestamptz [not null]

  Note: 'Built-in nature catalog. The files ship with the app. They do not count against the upload quota.'
}

Table zen_tracks {
  id uuid [pk]
  user_id uuid [not null]
  source zen_track_source [not null]
  status zen_track_status [not null]
  title text [not null]
  content_type text [note: 'audio/mpeg or audio/mp4. Null until an upload is completed']
  byte_size bigint [note: 'Upload size in bytes. Null for a link. Pending uploads count toward the quota']
  object_key text [note: 'Private object-storage key. Set for an upload. Null for a link']
  source_url text [note: 'Direct https audio URL. Set for a link. Null for an upload']
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  indexes {
    (user_id, created_at)
  }

  Note: 'A song on the account. source upload stores the file. source link stores a direct audio URL and does not copy the file. Spotify and YouTube page URLs are rejected.'
}

Table zen_playlists {
  id uuid [pk]
  user_id uuid [not null]
  name text [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  indexes {
    (user_id, updated_at)
  }

  Note: 'Ordered list of nature sounds and account tracks. At most 20 per user.'
}

Table zen_playlist_items {
  id uuid [pk]
  playlist_id uuid [not null]
  user_id uuid [not null]
  position integer [not null, note: 'Starts at 0. At most 50 items per playlist']
  sound_id uuid [note: 'Built-in nature sound']
  track_id uuid [note: 'Upload or link on this account']
  created_at timestamptz [not null]

  indexes {
    (playlist_id, position) [unique]
  }

  Note: 'Exactly one of sound_id or track_id is set.'
}

Table zen_settings {
  user_id uuid [pk]
  mode zen_playback_mode [not null, default: 'off']
  playlist_id uuid [note: 'Required while mode is playlist. Null otherwise']
  play_during_pause boolean [not null, default: false]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]

  Note: 'One row per account. Zen is off until they turn it on. Playback is not written onto a sitting.'
}

Table zen_setting_sounds {
  id uuid [pk]
  user_id uuid [not null]
  sound_id uuid [not null]
  volume integer [not null, note: '0 to 100. The nature bed. Volumes above 0 play under a playlist too']

  indexes {
    (user_id, sound_id) [unique]
  }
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
Ref: zen_tracks.user_id > users.id [delete: cascade]
Ref: zen_playlists.user_id > users.id [delete: cascade]
Ref: zen_playlist_items.playlist_id > zen_playlists.id [delete: cascade]
Ref: zen_playlist_items.user_id > users.id [delete: cascade]
Ref: zen_playlist_items.sound_id > zen_sounds.id [delete: restrict]
Ref: zen_playlist_items.track_id > zen_tracks.id [delete: cascade]
Ref: zen_settings.user_id > users.id [delete: cascade]
Ref: zen_settings.playlist_id > zen_playlists.id [delete: set null]
Ref: zen_setting_sounds.user_id > users.id [delete: cascade]
Ref: zen_setting_sounds.sound_id > zen_sounds.id [delete: restrict]
```
