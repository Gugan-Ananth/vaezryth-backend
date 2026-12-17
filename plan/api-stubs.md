# Study Hall API stubs

[Build plan](study-hall-idea.md) · [Data model](database-schema.md) · [Previous contracts](archive/api-stubs.md)

**Route design.** The first release runs on one device. Use the commands and results below against durable local storage with no mandatory API call, registration or token. The HTTP paths under `/api/v1` describe the corresponding operations for linked devices later. The [request schemas](../src/study-hall/http/schemas/) and Nest validation pipe are implemented. All 24 linked routes are implemented. See [session provisioning](../README.md#session-provisioning).

## Common contract

- Create a guest UUID silently on first use. Persist the IANA zone and default preferences. Keep drafts, Home dismissal and the last encouragement line on this device. Warn that clearing local data loses unlinked history.
- For HTTP, use JSON and `Authorization: Bearer <accessToken>` on linked operations. Resolve owner and device from the verified session. Never accept an owner ID in a normal write. Hide other owners' resources behind `404`. Redact credentials, task titles, notes and raw request or response bodies from telemetry.
- IDs are UUIDs generated once before local writes. Timestamps are ISO 8601 UTC with millisecond precision. Durations are nonnegative integer milliseconds. Display dates in the sitting's original IANA zone. Trim titles to 1–200 characters and notes to 1–2,000 characters. Reject invalid or unknown fields. Only explicitly nullable fields accept null.
- Clock commands use `eventId`, `sequence` and `occurredAt`. Sequence starts at 1 per sitting and must equal `clockVersion + 1` thereafter. Other writes use `mutationId` and, for mutable resources, `expectedVersion`. Check the operation ID before checking the version. Same ID and payload acknowledge the original applied version without changing state. Different payload under the same ID returns `409 ID_REUSED`. Ignore older response versions on the client.
- Save offline operations and their local effects atomically. On linked devices replay the original requests in order, including IDs and device timestamps. Keep unsent changes until acknowledged. Never treat receipt time as work time or replace an offline edit silently.

### Companion and voice

Quiet, Companion and Conversational use identical requests. The [voice prototype](study-hall-idea.md#companion-and-voice-prototype) processes speech on the device. There is no backend speech or chat operation. The server cannot infer consent or distinguish dictated text from typed text. The client must show the editable result and wait for explicit confirmation before creating or queuing a write.

| Client action | Contract |
| --- | --- |
| Tap Talk, dictate or edit | Local only. Keep typed drafts separate from speech. No session or mutation ID is consumed by transcription. |
| Confirm Start working | Send only the normal Start fields. For “I’m working on login today”, the reviewed `title` could be “Verify login”. Set `occurredAt` at confirmation. |
| Stop | Record Stop immediately, before asking for speech. Send only `eventId`, `sequence` and `occurredAt`. A 19:20 stop stays 19:20 even if review takes until 19:23. |
| Save & finish | Use the original ended sitting ID and reviewed `note`. For example, “Login works. Expired tokens still need testing.” Keep the original mutation ID and version on retry. Do not mark work complete based on speech. |
| Skip, cancel, background, deny microphone access or fail recognition | Discard unconfirmed speech and ignore late callbacks. Keep the existing typed draft, saved record and timer state. Do not send a note write. Only an explicit clear sends `note: null`. |
| Change mode or toggle spoken replies | Keep these settings and microphone permission on this device. Use `encouragement` and `notePreviews` as before. Never speak private notes automatically. |

Strict JSON objects reject extra fields such as `audio`, `transcript`, `summary`, `inputMode` and `spokenReplies` with `400 INVALID_INPUT` after authentication. Do not echo rejected data or store it in logs. Only approved text follows normal offline replay and sync. Apply the same rules to nested merge data. Use `syncedPreferences` for snapshot settings. No voice fields appear in Home, Log, sync or compliments.

For Nest handlers bind `startTask`, `continueTask`, `stopSitting`, `saveNote` and `updatePreferences` via `@Body({ schema })`. These schemas validate request shape. Ownership, clock order, version conflicts and idempotency still require service checks. Length limits count Unicode code points after trimming.

## First release

| Operation | HTTP equivalent | Success |
| --- | --- | --- |
| Open Home | `GET /home` | 200 |
| Recent tasks | `GET /tasks` | 200 |
| Create and start | `POST /tasks/start` | 201 |
| Continue a previous task | `POST /tasks/:taskId/start` | 201 |
| Save checkpoint | `POST /sittings/:id/checkpoint` | 200 |
| Stop immediately | `POST /sittings/:id/stop` | 200 |
| Recover an interrupted sitting | `POST /sittings/:id/reconcile` | 200 |
| Read one sitting | `GET /sittings/:id` | 200 |
| Save, replace or clear note | `PUT /sittings/:id/note` | 200 |
| Correct time | `POST /sittings/:id/corrections` | 200 |
| Read history | `GET /logs` | 200 |
| Read or edit preferences | `GET /preferences`, `PATCH /preferences` | 200 |

### Start and Continue

`POST /tasks/start` creates both records in one transaction. Roll back the new task on conflict. The clock starts on submitting the task, never while typing.

```json
{
  "taskId": "22222222-2222-4222-8222-222222222222",
  "title": "Study Hall backend",
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "timezone": "Asia/Kolkata",
  "eventId": "10000000-0000-4000-8000-000000000001",
  "sequence": 1,
  "occurredAt": "2026-12-14T13:30:00.000Z"
}
```

Both start routes return this active shape. The work screen shows the task and Stop. Keep the recording timestamps out of the UI. Choose optional rotating encouragement locally.

```json
{
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "taskId": "22222222-2222-4222-8222-222222222222",
  "title": "Study Hall backend",
  "state": "running",
  "startedAt": "2026-12-14T13:30:00.000Z",
  "lastSeenAt": "2026-12-14T13:30:00.000Z",
  "timezone": "Asia/Kolkata",
  "clockVersion": 1
}
```

`POST /tasks/:taskId/start` accepts the same request without `taskId` and `title`. Use a fresh sitting ID, event ID and sequence 1. Continue never reopens a stopped sitting. A second distinct start returns `409 OPEN_SITTING` with the existing sitting ID. Do not silently close it.

`GET /tasks?limit=20` returns distinct tasks by latest start then task ID descending. Tapping an older log entry uses its original task ID.

```json
{
  "items": [
    {
      "taskId": "22222222-2222-4222-8222-222222222222",
      "title": "Study Hall backend",
      "lastStartedAt": "2026-12-14T13:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

### Checkpoint, Stop and interrupted work

A checkpoint persists only the last saved instant. No tracking other apps. Use this body on `POST /sittings/:id/checkpoint`.

```json
{
  "eventId": "10000000-0000-4000-8000-000000000002",
  "sequence": 2,
  "occurredAt": "2026-12-14T13:45:00.000Z"
}
```

Return the active shape with `clockVersion: 2` and `lastSeenAt` advanced to 13:45 UTC. Optional break support uses the same body with new IDs and the next sequence on `POST /sittings/:id/pause` and `POST /sittings/:id/resume`. Pause returns state `paused` and resume returns `running`. Only resume an open break. Neither control is required on the first work screen.

`POST /sittings/:id/stop` takes no note or completion flag. Stop saves locally before the prompt opens and ends any Zen playback. Skip performs no further write.

```json
{
  "eventId": "10000000-0000-4000-8000-000000000003",
  "sequence": 3,
  "occurredAt": "2026-12-14T13:50:00.000Z"
}
```

Return the ended sitting. `GET /sittings/:id` returns this shape or the active shape. At 19:20 local time the recorded duration is already final, even if typing continues until 19:23.

```json
{
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "taskId": "22222222-2222-4222-8222-222222222222",
  "title": "Study Hall backend",
  "state": "ended",
  "startedAt": "2026-12-14T13:30:00.000Z",
  "endedAt": "2026-12-14T13:50:00.000Z",
  "timezone": "Asia/Kolkata",
  "localDate": "2026-12-14",
  "breakMs": 0,
  "recordedMs": 1200000,
  "endReason": "stopped",
  "clockVersion": 3,
  "note": null,
  "noteVersion": 0
}
```

**Recovery alternative.** If the device died instead of sending Stop, restore the open record first. Offer “Saved through 19:15” and let the person confirm the saved end or correct it. A backgrounded phone alone never implies a crash. A read never closes a sitting.

`POST /sittings/:id/reconcile` uses the same event fields as Stop. For this alternate history use sequence 3, a fresh ID and the actual recovery instant. Set the end to the stored last checkpoint (start if none), close any break there and return the ended shape with `endReason` set to `closed`, 13:45 UTC and 900000 ms. An unresolved open record contributes nothing to totals. Never add the overnight gap. Reject stale recovery after a later checkpoint or Stop.

### Notes

`PUT /sittings/:id/note` works only on an ended sitting. It can be called from the Stop prompt or the log. A save after Stop uses the sitting ID even when another task has started.

```json
{
  "mutationId": "20000000-0000-4000-8000-000000000001",
  "expectedVersion": 0,
  "note": "Next, test what happens if Stop is tapped twice."
}
```

```json
{
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "note": "Next, test what happens if Stop is tapped twice.",
  "noteVersion": 1
}
```

Replace with the latest `noteVersion` as `expectedVersion` and a new mutation ID. To clear, send `note: null`. Return null and increment the version even on clear. Never fall back to a previous sitting's text. On conflict, retain the local draft, fetch the current sitting and offer a choice before resubmitting. Notes never advance the clock version.

### Home

`GET /home` returns a single state. An empty history returns `{"state":"empty"}`. An open sitting takes priority and returns `{"state":"active","sitting":…}` with the active shape. Otherwise use the latest ended sitting by `endedAt` then ID descending.

```json
{
  "state": "returning",
  "sitting": {
    "sittingId": "44444444-4444-4444-8444-444444444444",
    "taskId": "22222222-2222-4222-8222-222222222222",
    "title": "Study Hall backend",
    "note": "Next, test what happens if Stop is tapped twice."
  }
}
```

Show Continue and New task. Hide the note when previews are disabled by returning null on Home only. A local dismissal hides this card until a different sitting ends. Neither dismissal nor editing older notes changes history.

### Time corrections

`POST /sittings/:id/corrections` appends a clock event to an ended sitting. Supply all three replacement values. Use the current clock version plus one. This example removes the last two minutes from the stopped sitting.

```json
{
  "eventId": "10000000-0000-4000-8000-000000000004",
  "sequence": 4,
  "occurredAt": "2026-12-14T14:00:00.000Z",
  "startedAt": "2026-12-14T13:30:00.000Z",
  "endedAt": "2026-12-14T13:48:00.000Z",
  "breakMs": 0
}
```

Return the ended shape with clock version 4 and 1080000 recorded ms. Preserve note version 1, task ID and end reason. Recompute day grouping and downstream totals. Reject an end before start, future end relative to the correction, breaks longer than the interval or overlap with another sitting. Never add the replacement duration to the old duration.

### Log

`GET /logs?from=2026-12-01&to=2026-12-31&limit=20` returns ended sittings, newest start first, with ID descending for ties. Both dates are optional, inclusive local start dates. A sitting crossing midnight belongs to its start day. Group rows by `localDate` in the UI.

```json
{
  "items": [
    {
      "sittingId": "44444444-4444-4444-8444-444444444444",
      "taskId": "22222222-2222-4222-8222-222222222222",
      "title": "Study Hall backend",
      "state": "ended",
      "startedAt": "2026-12-14T13:30:00.000Z",
      "endedAt": "2026-12-14T13:48:00.000Z",
      "timezone": "Asia/Kolkata",
      "localDate": "2026-12-14",
      "breakMs": 0,
      "recordedMs": 1080000,
      "endReason": "stopped",
      "clockVersion": 4,
      "note": "Next, test what happens if Stop is tapped twice.",
      "noteVersion": 1
    }
  ],
  "nextCursor": null
}
```

List routes accept `limit` 1–100 (default 20) and opaque `cursor` bound to the owner, sort key and filters. Null ends pagination. Refresh affected lists after correcting times.

### Preferences

`GET /preferences` returns the current settings. `PATCH /preferences` accepts `mutationId`, `expectedVersion` and one or more changed settings. Return the full record with version incremented. Device-only guests start with these defaults.

```json
{
  "version": 0,
  "encouragement": true,
  "notePreviews": true,
  "insights": false,
  "compliments": "show",
  "zenSoundKey": null
}
```

Only expose the first two toggles until later features ship. Set `compliments` to `show`, `silent` or `off`. A null sound key clears the selection. Playback itself is always local and off on startup.

## Later releases

### Linking and syncing

These routes accept verified device sessions. Email-code versus password verification remains undecided. Require a verified destination session before upload. Linking an empty device can simply pull history. A device with guest work must preview the merge before importing. Sign-in alone never destroys local data.

| Route | Request and result |
| --- | --- |
| `GET /me` | 200 with `userId`, `deviceId`, verified `email` and `timezone`. |
| `POST /merges/preview` | Supply guest snapshot. Return 200 with `previewId`, `expiresAt`, `destinationRevision`, counts of incoming tasks and sittings, and conflicts. Do not import yet. |
| `POST /merges/:previewId/confirm` | After explicit user confirmation resend the same snapshot with `mutationId` and resolutions. Return 200 with `userId` and committed `revision`. Recheck owner, expiry, snapshot digest and destination revision. Retry the same confirmation safely. |
| `GET /sync?after=0&limit=20` | Return 200 with `changes` ordered by increasing revision, `nextRevision` and `hasMore`. Use the last acknowledged revision on the next pull. |
| `POST /sittings/:id/takeover` | Explicit user action with the next clock event. Transfer control to the calling device and return 200 with the active shape. Keep start, current break and task unchanged. |

Snapshot fields are `sourceId`, `tasks` (ID, title and creation time), `sittings` (including saved notes and versions), `events` (ordered clock commands with sitting ID and action), `preferences` and `compliments`. Exclude drafts and credentials. Rebuild durations from events. Validate all references within the source snapshot before mapping records to the verified destination. Never match tasks by title alone.

The [merge schema](../src/study-hall/http/schemas/merge.schema.ts) defines the accepted JSON. Each sitting requires `id`, `taskId`, `timezone`, `clockVersion`, `note` and `noteVersion`. Events use `eventId`, `sittingId`, `sequence`, `occurredAt` and `action`. Use `correct` with all three replacement values for corrections. Server projections come from ordered events. Previews expire after 30 minutes.

Preview example for the corrected log entry on a destination with no work:

```json
{
  "previewId": "33333333-3333-4333-8333-333333333333",
  "expiresAt": "2026-12-14T14:30:00.000Z",
  "destinationRevision": 0,
  "incoming": { "tasks": 1, "sittings": 1 },
  "conflicts": []
}
```

Each conflict supplies a `conflictId`, `kind`, affected IDs and allowed choices. Send one `{conflictId, choice}` per conflict in `resolutions`. Choose guest or destination values for competing notes and preferences. For overlap or two open sittings, correct or stop the relevant sitting and request a fresh preview. Reject unresolved conflicts atomically. Keep local records until the import succeeds.

Push by replaying the normal write routes. Each pull change includes `revision`, `resourceType`, `resourceId` and a current `record` for the task, sitting, preferences or compliment. Include clock events with a synced sitting. Apply by ID without overwriting pending local work. Repeated snapshots are safe. When another device controls an open sitting, show it with **Stop** and **Take over**. Only the controller sends checkpoints or break events. Either authenticated device may explicitly stop at the current version. Reject delayed updates from the previous controller.

### Zen, insights and compliments

- `GET /zen/sounds` → 200 with `items` containing `key` and `name` for bundled audio. The catalog can ship locally. Remember selection via preferences. Stop playback at Stop, never start it on a second device. No upload, link or playlist endpoints yet.
- `GET /insights?from=2026-12-01&to=2026-12-31` → 200 with the totals below. Use the same corrected rows as Log across all pages. Filter `GET /logs` by optional `taskId` or a one-day range to inspect contributions. Fetch only when the user opens Insights.
- `GET /compliments` → 200 with `items` ordered by award time descending and `nextCursor`. Each card contains `id`, `thresholdHours` (50 or 100), `awardedAt`, nullable `seenAt` and `message`. Render from verified log facts only. Never use notes. An empty collection has no locked cards.
- `PUT /compliments/:id/seen` accepts `mutationId` and returns 200 with the card. Preserve the first seen time. Show a new card only after the note is saved or skipped. Silent mode collects without prompting. Off suppresses new awards and display. When enabled again evaluate current totals without duplicating previous awards.

```json
{
  "recordedMs": 1080000,
  "byTask": [
    { "taskId": "22222222-2222-4222-8222-222222222222", "recordedMs": 1080000 }
  ],
  "byDay": [
    { "localDate": "2026-12-14", "sessions": 1 }
  ]
}
```

## Errors and retries

```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "This note changed on another device.",
    "currentVersion": 2
  }
}
```

| Status | Codes | Handling |
| --- | --- | --- |
| 400 | `INVALID_INPUT`, `INVALID_TIME`, `INVALID_CURSOR` | Correct the fields or restart pagination. |
| 401 | `UNAUTHENTICATED` | Reauthenticate before sync. Keep local work. |
| 404 | `NOT_FOUND` | Missing or outside the verified account. |
| 409 | `OPEN_SITTING`, `INVALID_STATE`, `NOT_CONTROLLER` | Refresh Home. Never auto-stop or take over. |
| 409 | `VERSION_CONFLICT`, `SEQUENCE_CONFLICT`, `ID_REUSED` | Read the current version. Retain conflicting input. Never replay stale content as a fresh edit without a decision. |
| 409 | `OVERLAP`, `MERGE_CONFLICT`, `PREVIEW_STALE` | Resolve competing records and preview again if linking. |
| 503 | `UNAVAILABLE` | Retry unchanged IDs and bodies after connectivity returns. |

## Contract checks

1. Replaying the first Start twice leaves one task and one active sitting. A competing start gets 409. Opening Home never changes either record.
2. Stop offline, kill the app before entering a note and reopen. The log already contains 20 minutes. A later note edit preserves the original end time.
3. Save note version 1, edit to 2, then retry the first request. Version 2 survives. A different mutation based on version 0 conflicts. Clear to version 3 and verify Home shows no previous text.
4. Correct 20 minutes to 18. Replay the clock events twice from scratch. Both results give 18 minutes, one row, unchanged task identity and the independently saved note.
5. Pause for five minutes within a 20-minute sitting. Stop credits 15 minutes. Recovering at a checkpoint while paused excludes the pending break through that checkpoint.
6. Reconnect after takeover and deliver an old checkpoint. The active controller remains unchanged. Retry a confirmed merge and cross 50 hours twice through corrections. The collection contains one 50-hour card.
