# API stubs

Base path: `/api/v1`

Historical draft for the [original plan](../study-hall-original.md) and [archived schema](database-schema.md). See the [current contracts](../api-stubs.md).

A **task** is a piece of work the person can start again later. A **sitting** is one run of the clock on that task. Pause and resume are breaks inside the open sitting. The day log is the sittings. A goal reads those sittings and moves by quantity only. Zen is the nature bed, the songs on the account, and playlists. It can play during a sitting. It does not change the log or a goal.

All bodies are JSON. Timestamps are UTC in ISO-8601. A log **date** is a calendar day in the account timezone (`YYYY-MM-DD`). Durations in responses are milliseconds. Ids are UUIDs. The server lowercases email.

Protected routes expect:

```http
Authorization: Bearer atk_live_7f3c9a
Content-Type: application/json
```

The samples below share one account, one goal, and one sitting so the payloads connect.

| Id | What it is |
| --- | --- |
| `11111111-1111-4111-8111-111111111111` | User |
| `22222222-2222-4222-8222-222222222222` | Task "Read chapter 3" |
| `33333333-3333-4333-8333-333333333333` | Goal "Algorithms", 20 hours |
| `44444444-4444-4444-8444-444444444444` | Sitting on 2026-12-04, 19:00–19:40 UTC |
| `55555555-5555-4555-8555-555555555555` | Milestone "Finish sorting" |
| `12121212-1212-4121-8121-121212121212` | Built-in sound "Rain" |
| `13131313-1313-4131-8131-131313131313` | Built-in sound "Room tone" |
| `16161616-1616-4161-8161-161616161616` | Uploaded track "Night piano" |
| `17171717-1717-4171-8171-171717171717` | Linked track "Creek" |
| `18181818-1818-4181-8181-181818181818` | Playlist "Evening" |

## Coverage

| # | Need | Route |
| --- | --- | --- |
| 1 | Create an account with email | `POST /api/v1/accounts` |
| 2 | Create a guest account | `POST /api/v1/accounts/guest` |
| 3 | Profile, including email validation and a resend option | `GET /api/v1/me` |
| 4 | Send the validation email | `POST /api/v1/email/verification` |
| 5 | Forgot password | `POST /api/v1/password/forgot` |
| 6 | Access token from login | `POST /api/v1/login` |
| 7 | New access token when the current one expires | `POST /api/v1/tokens/refresh` |
| 8 | Logout | `POST /api/v1/logout` |
| 9 | Start a task | `POST /api/v1/tasks/:taskId/start` |
| 10 | Pause a task | `POST /api/v1/tasks/:taskId/pause` |
| 11 | Resume a task | `POST /api/v1/tasks/:taskId/resume` |
| 12 | Finish a task | `POST /api/v1/tasks/:taskId/finish` |
| 13 | Stop a task | `POST /api/v1/tasks/:taskId/stop` |
| 14 | Create a task and start it | `POST /api/v1/tasks/start` |
| 15 | Previous tasks to start again | `GET /api/v1/tasks` |
| 16 | Day log: start, end, time spent | `GET /api/v1/logs` |
| 17 | Create a goal with milestones and subtasks | `POST /api/v1/goals` |
| 18 | Edit a goal | `PATCH /api/v1/goals/:goalId` |
| 19 | Delete a goal and keep the day log | `DELETE /api/v1/goals/:goalId` |
| 20 | Goal progress updates from the sitting | Finish, stop, and `GET /api/v1/goals/:goalId` |
| 21 | Quantity only: time spent, never a quality score | [How a goal moves](#how-a-goal-moves) |
| 22 | Quote for the day | `GET /api/v1/quotes/today` |
| 23 | Built-in nature sounds | `GET /api/v1/zen/sounds` |
| 24 | Songs on the account: upload an MP3 or M4A, or save a direct audio link | `POST /api/v1/zen/tracks/uploads`, `POST /api/v1/zen/tracks` |
| 25 | Play one of those songs | `GET /api/v1/zen/tracks/:trackId/playback` |
| 26 | Playlists | `GET /api/v1/zen/playlists`, `POST /api/v1/zen/playlists`, `PATCH /api/v1/zen/playlists/:playlistId` |
| 27 | What plays during a sitting | `GET /api/v1/zen/settings`, `PUT /api/v1/zen/settings` |

Also required, called out in [Also required](#also-required): confirm the email, reset the password, let a guest add an email, recover a guest seat, read the open sitting, and send checkpoints. Zen routes are in [Zen](#zen).

## Shared response shapes

### Session

Login, guest create, email signup, refresh, and recovery all return a session. The phone stores the raw tokens. The server stores only their hashes (`authentications`).

Access tokens last 15 minutes. Refresh tokens last 30 days. Refresh rotates both tokens and retires the previous pair.

```json
{
  "tokenType": "Bearer",
  "accessToken": "atk_live_7f3c9a",
  "accessTokenExpiresAt": "2026-12-04T19:15:00.000Z",
  "refreshToken": "rtk_live_91ab20",
  "refreshTokenExpiresAt": "2027-01-03T19:00:00.000Z"
}
```

### Error

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The request body is invalid.",
    "fields": {
      "email": "Enter an email address."
    }
  }
}
```

`fields` is present for `VALIDATION_FAILED` only.

| Status | Code | When |
| --- | --- | --- |
| 400 | `VALIDATION_FAILED` | A field is missing or the wrong shape |
| 401 | `INVALID_CREDENTIALS` | Email and password do not match an account |
| 401 | `INVALID_TOKEN` | Access token, refresh token, reset token, or email token is missing, expired, or revoked |
| 404 | `NOT_FOUND` | The task, goal, sitting, track, playlist, or sound is not on this account |
| 409 | `EMAIL_TAKEN` | The email is already registered |
| 409 | `STORAGE_QUOTA` | The upload is over 25 MB, or the account's uploads would pass 200 MB |
| 409 | `TRACK_NOT_READY` | Playback was asked for an upload that is still pending or failed |
| 409 | `PLAYLIST_LIMIT` | The account already has 20 playlists, or the playlist already has 50 items |
| 409 | `ALREADY_RUNNING` | This task is already the open sitting |
| 409 | `NOT_RUNNING` | Pause, resume, finish, stop, or checkpoint found no open sitting for this task |
| 409 | `NOT_PAUSED` | Resume found a sitting that is running |
| 409 | `ALREADY_VERIFIED` | Confirm was called for an email that is already verified |

### Clock event fields

Start, pause, resume, finish, stop, and checkpoint accept the same client clock fields. A retry with the same `eventId` returns the original result and does not apply the event twice. `sequence` starts at 1 for `start` and increases by 1 for each later event on that sitting.

```json
{
  "eventId": "66666666-6666-4666-8666-666666666666",
  "sequence": 1,
  "clientOccurredAt": "2026-12-04T19:00:00.000Z"
}
```

The response echoes `occurredAt` (the time the sitting uses after clock repair) and `clockRepaired`. A client clock that jumps far from server receipt time is repaired to the receipt time, and `clockRepaired` is `true`.

### Goal progress

```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "title": "Algorithms",
  "unit": "minutes",
  "targetValue": 1200,
  "progress": 365,
  "percent": 30,
  "fractionLabel": "6h 5m of 20h"
}
```

`targetValue` and `progress` are integers in the goal's unit. For `minutes`, both are whole minutes. `percent` is `min(100, floor(progress / targetValue * 100))`. `fractionLabel` is the raw fraction the screen shows beside the percent. The client never sends `progress`, `percent`, or `fractionLabel`.

There is no quality, rating, or score field on a task, a sitting, or a goal. A body that includes `quality` fails with `400 VALIDATION_FAILED`.

## How a goal moves

Progress is a quantity the server recomputes from the log when a sitting ends. The samples use a **minutes** goal, so the quantity is time spent.

Time spent on a sitting is focused time: `endedAt - startedAt - pauses`. The day log stores that as `focusedMs`. A minutes goal adds `floor(focusedMs / 60000)` minutes.

These sittings add their focused minutes to a minutes goal:

- `completed` (finish)
- `stopped` (stop)
- `closed` (the app died, or another device started a new sitting; the end is the last checkpoint)

A sitting whose focused time is under 5 seconds stays in the day log and adds 0 to the goal.

Pauses are excluded from time spent. Finishing or stopping while paused closes the pause at the same moment, then ends the sitting.

The schema also allows two other units. They still have no quality score. The day log still records time spent for every unit.

| `unit` | `targetValue` | What `progress` counts |
| --- | --- | --- |
| `minutes` | Target length in minutes. 20 hours is `1200`. | Focused minutes, as above |
| `tasks` | How many finished pieces, such as `12` chapters | `1` for each sitting that ends `completed` and lasts at least 5 seconds. `stopped` and `closed` stay in the log and add 0 |
| `milestones` | Omitted. The server sets it to the number of milestones | `1` for each milestone checked. Completing a task linked to a milestone checks that milestone once |

A task with no goal is a valid sitting. The log line is written and `goal` on the end response is `null`.

One account has one open sitting. Starting a task while another sitting is open closes the previous one at its last checkpoint with reason `closed`, then opens the new one.

## Account and session

A registered account has an email and a password (`users.email`, `users.password_hash`). A guest has neither (`is_guest`). Both receive the same session shape and call the same task, goal, log, and quote routes.

### 1. Create an account with email

`POST /api/v1/accounts` → `201`

Public. Creates a registered account, sends the validation email, and returns a session so they can sit before they open the email. `emailVerified` is `false` until they confirm.

Password is at least 8 characters. `name` is optional. `timezone` is an IANA name and defaults to `UTC`.

Request:

```json
{
  "email": "ada@example.com",
  "password": "correct-horse",
  "name": "Ada",
  "timezone": "UTC"
}
```

Response `201`:

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "isGuest": false,
    "name": "Ada",
    "email": "ada@example.com",
    "emailVerified": false,
    "timezone": "UTC"
  },
  "session": {
    "tokenType": "Bearer",
    "accessToken": "atk_live_7f3c9a",
    "accessTokenExpiresAt": "2026-12-04T19:15:00.000Z",
    "refreshToken": "rtk_live_91ab20",
    "refreshTokenExpiresAt": "2027-01-03T19:00:00.000Z"
  },
  "emailVerificationSent": true
}
```

Errors: `400 VALIDATION_FAILED`, `409 EMAIL_TAKEN`.

### 2. Create a guest account

`POST /api/v1/accounts/guest` → `201`

Public. No form. The body may be empty. Returns a session and a recovery code. The recovery code is returned on this response only.

Request:

```json
{
  "timezone": "UTC"
}
```

Response `201`:

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "isGuest": true,
    "name": null,
    "email": null,
    "emailVerified": false,
    "timezone": "UTC"
  },
  "session": {
    "tokenType": "Bearer",
    "accessToken": "atk_live_guest_aa01",
    "accessTokenExpiresAt": "2026-12-04T19:15:00.000Z",
    "refreshToken": "rtk_live_guest_bb02",
    "refreshTokenExpiresAt": "2027-01-03T19:00:00.000Z"
  },
  "recoveryCode": "rc_7H2K-9QWM-4LXP"
}
```

A guest calls the protected routes with this access token. Login is for an email and password. A guest whose access token expires uses refresh, or the recovery code in [Recover a guest seat](#recover-a-guest-seat).

### 3. User profile

`GET /api/v1/me` → `200`

Protected. This is the account the session belongs to. It reports whether the email is validated. When it is not, `emailVerification.canResend` is `true` and the client calls [Send the validation email](#4-send-the-validation-email).

Response `200` when the email is waiting:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "isGuest": false,
  "name": "Ada",
  "email": "ada@example.com",
  "emailVerified": false,
  "timezone": "UTC",
  "emailVerification": {
    "verified": false,
    "canResend": true
  }
}
```

Response `200` when the email is validated:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "isGuest": false,
  "name": "Ada",
  "email": "ada@example.com",
  "emailVerified": true,
  "timezone": "UTC",
  "emailVerification": {
    "verified": true,
    "canResend": false
  }
}
```

Response `200` for a guest. There is no email to validate yet. Adding one is [Add an email to a guest](#add-an-email-to-a-guest).

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "isGuest": true,
  "name": null,
  "email": null,
  "emailVerified": false,
  "timezone": "UTC",
  "emailVerification": null
}
```

`PATCH /api/v1/me` updates `name` and `timezone` only. Email changes go through the verification routes.

Request:

```json
{
  "timezone": "America/New_York"
}
```

Response `200`: the same profile shape, with the new timezone. The day log then groups sittings by that timezone.

### 4. Send the validation email

`POST /api/v1/email/verification` → `200`

Protected. Sends a one-time link to the account email. Signup already sends the first one. This route is the resend the profile offers when `canResend` is `true`. The token expires in 24 hours. The body is empty.

Response `200`:

```json
{
  "sent": true,
  "email": "ada@example.com",
  "emailVerified": false
}
```

Response `200` when the address is already validated. Nothing is sent.

```json
{
  "sent": false,
  "email": "ada@example.com",
  "emailVerified": true
}
```

A guest with no email receives `400 VALIDATION_FAILED` on `email`.

### 5. Forgot password

`POST /api/v1/password/forgot` → `200`

Public. Always returns the same body, including when the email is unknown or belongs to a guest, so the route does not reveal which addresses exist. When the account has a password, the email carries a one-time reset token that expires in 1 hour (`password_resets`).

Request:

```json
{
  "email": "ada@example.com"
}
```

Response `200`:

```json
{
  "accepted": true
}
```

The matching consume route is [Reset password](#reset-password).

### 6. Login

`POST /api/v1/login` → `200`

Public. Checks the email and password and returns the access token and the refresh token. An unverified email can still log in. The profile then shows `emailVerified: false` and the resend option.

Request:

```json
{
  "email": "ada@example.com",
  "password": "correct-horse"
}
```

Response `200`:

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "isGuest": false,
    "name": "Ada",
    "email": "ada@example.com",
    "emailVerified": false,
    "timezone": "UTC"
  },
  "session": {
    "tokenType": "Bearer",
    "accessToken": "atk_live_7f3c9a",
    "accessTokenExpiresAt": "2026-12-04T19:15:00.000Z",
    "refreshToken": "rtk_live_91ab20",
    "refreshTokenExpiresAt": "2027-01-03T19:00:00.000Z"
  }
}
```

A wrong email or a wrong password is the same error. The route does not say which one failed.

Response `401`:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "The email or password is wrong."
  }
}
```

### 7. Refresh the access token

`POST /api/v1/tokens/refresh` → `200`

Public. Called when the access token is expired. The refresh token in the body is consumed. The response carries a new access token and a new refresh token.

Request:

```json
{
  "refreshToken": "rtk_live_91ab20"
}
```

Response `200`:

```json
{
  "tokenType": "Bearer",
  "accessToken": "atk_live_c4d8e1",
  "accessTokenExpiresAt": "2026-12-04T19:30:00.000Z",
  "refreshToken": "rtk_live_7781aa",
  "refreshTokenExpiresAt": "2027-01-03T19:15:00.000Z"
}
```

An expired, revoked, or already-rotated refresh token returns `401 INVALID_TOKEN`.

### 8. Logout

`POST /api/v1/logout` → `200`

Protected. Revokes the session that presented the access token. The body is empty. That device's refresh token stops working. Other devices keep their own sessions.

Response `200`:

```json
{
  "loggedOut": true
}
```

## Tasks and the clock

The story in the samples: they start "Read chapter 3" at 19:00, a checkpoint lands at 19:20, they pause at 19:20, resume at 19:25, and finish at 19:40. Focused time is 35 minutes. The goal moves from 5h 30m to 6h 5m.

### 14. Create a task and start it

`POST /api/v1/tasks/start` → `201`

Protected. Creates the task and opens a sitting in one call. `goalId` and `milestoneId` are optional. A `milestoneId` requires a `goalId`, and the milestone must belong to that goal.

Request:

```json
{
  "title": "Read chapter 3",
  "goalId": "33333333-3333-4333-8333-333333333333",
  "milestoneId": "55555555-5555-4555-8555-555555555555",
  "eventId": "66666666-6666-4666-8666-666666666666",
  "sequence": 1,
  "clientOccurredAt": "2026-12-04T19:00:00.000Z"
}
```

Response `201`:

```json
{
  "task": {
    "id": "22222222-2222-4222-8222-222222222222",
    "title": "Read chapter 3",
    "goalId": "33333333-3333-4333-8333-333333333333",
    "milestoneId": "55555555-5555-4555-8555-555555555555"
  },
  "sitting": {
    "id": "44444444-4444-4444-8444-444444444444",
    "taskId": "22222222-2222-4222-8222-222222222222",
    "taskTitle": "Read chapter 3",
    "goalId": "33333333-3333-4333-8333-333333333333",
    "goalTitle": "Algorithms",
    "startedAt": "2026-12-04T19:00:00.000Z",
    "endedAt": null,
    "endReason": null,
    "paused": false,
    "pauseStartedAt": null,
    "focusedMs": null,
    "breakMs": 0,
    "occurredAt": "2026-12-04T19:00:00.000Z",
    "clockRepaired": false
  },
  "closedSitting": null
}
```

`taskTitle` and `goalTitle` are copies taken at start. The day log keeps those copies. `focusedMs` is `null` while the sitting is open. The screen computes the live clock as `now - startedAt - breakMs`, and also subtracts the current pause when `paused` is `true`.

If another sitting was open, `closedSitting` is that sitting, already ended with `endReason` `closed` and a `goal` delta when it had a goal. The shape of `closedSitting` matches the finish response's `sitting` plus `goal`.

### 9. Start a previous task

`POST /api/v1/tasks/:taskId/start` → `201`

Protected. Opens a sitting on a task they already have. The title, goal, and milestone come from the task.

Request:

```json
{
  "eventId": "66666666-6666-4666-8666-666666666666",
  "sequence": 1,
  "clientOccurredAt": "2026-12-04T19:00:00.000Z"
}
```

Response `201`: the same `sitting` and `closedSitting` shape as create-and-start. The body also includes `task`.

Errors: `404 NOT_FOUND`, `409 ALREADY_RUNNING`.

### Checkpoint

`POST /api/v1/tasks/:taskId/checkpoint` → `200`

Protected. Sent every few minutes while the process is alive. This is the last honest moment if the app is killed. The user never sees a checkpoint as its own log line.

Request:

```json
{
  "eventId": "77777777-7777-4777-8777-777777777777",
  "sequence": 2,
  "clientOccurredAt": "2026-12-04T19:20:00.000Z"
}
```

Response `200`:

```json
{
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "lastSeenAt": "2026-12-04T19:20:00.000Z",
  "occurredAt": "2026-12-04T19:20:00.000Z",
  "clockRepaired": false
}
```

### 10. Pause a task

`POST /api/v1/tasks/:taskId/pause` → `200`

Protected. Starts a break on the open sitting. Focused time stops increasing until resume.

Request:

```json
{
  "eventId": "88888888-8888-4888-8888-888888888888",
  "sequence": 3,
  "clientOccurredAt": "2026-12-04T19:20:00.000Z"
}
```

Response `200`:

```json
{
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "paused": true,
  "pauseStartedAt": "2026-12-04T19:20:00.000Z",
  "breakMs": 0,
  "occurredAt": "2026-12-04T19:20:00.000Z",
  "clockRepaired": false
}
```

Errors: `409 NOT_RUNNING`. Pausing an already paused sitting returns the current pause again and does not start a second one.

### 11. Resume a task

`POST /api/v1/tasks/:taskId/resume` → `200`

Protected. Ends the current pause and adds its length to `breakMs`.

Request:

```json
{
  "eventId": "99999999-9999-4999-8999-999999999999",
  "sequence": 4,
  "clientOccurredAt": "2026-12-04T19:25:00.000Z"
}
```

Response `200`:

```json
{
  "sittingId": "44444444-4444-4444-8444-444444444444",
  "paused": false,
  "pauseStartedAt": null,
  "breakMs": 300000,
  "occurredAt": "2026-12-04T19:25:00.000Z",
  "clockRepaired": false
}
```

Errors: `409 NOT_RUNNING`, `409 NOT_PAUSED`.

### 12. Finish a task

`POST /api/v1/tasks/:taskId/finish` → `200`

Protected. Ends the sitting with reason `completed`. Writes the day-log line. Recomputes the goal. If the task is linked to a milestone, that milestone is checked once.

Request:

```json
{
  "eventId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "sequence": 5,
  "clientOccurredAt": "2026-12-04T19:40:00.000Z"
}
```

Response `200`:

```json
{
  "sitting": {
    "id": "44444444-4444-4444-8444-444444444444",
    "taskId": "22222222-2222-4222-8222-222222222222",
    "taskTitle": "Read chapter 3",
    "goalId": "33333333-3333-4333-8333-333333333333",
    "goalTitle": "Algorithms",
    "localDate": "2026-12-04",
    "startedAt": "2026-12-04T19:00:00.000Z",
    "endedAt": "2026-12-04T19:40:00.000Z",
    "endReason": "completed",
    "focusedMs": 2100000,
    "breakMs": 300000,
    "countsTowardGoal": true
  },
  "goal": {
    "before": {
      "progress": 330,
      "percent": 27,
      "fractionLabel": "5h 30m of 20h"
    },
    "after": {
      "id": "33333333-3333-4333-8333-333333333333",
      "title": "Algorithms",
      "unit": "minutes",
      "targetValue": 1200,
      "progress": 365,
      "percent": 30,
      "fractionLabel": "6h 5m of 20h"
    }
  },
  "milestoneChecked": {
    "id": "55555555-5555-4555-8555-555555555555",
    "title": "Finish sorting",
    "checked": true
  }
}
```

`focusedMs` of `2100000` is 35 minutes. The goal's `progress` moves by 35. `milestoneChecked` is `null` when the task has no milestone. `goal` is `null` when the task has no goal.

A finish under 5 seconds still returns the sitting (`countsTowardGoal` is `false`) and the goal's `before` and `after` are equal.

### 13. Stop a task

`POST /api/v1/tasks/:taskId/stop` → `200`

Protected. Ends the sitting with reason `stopped`. The day log keeps the line. A minutes goal still gains the focused minutes, because the quantity is time spent. A `tasks` goal does not increment. A milestone is not checked.

Request:

```json
{
  "eventId": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "sequence": 3,
  "clientOccurredAt": "2026-12-04T18:10:00.000Z"
}
```

Response `200`:

```json
{
  "sitting": {
    "id": "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    "taskId": "22222222-2222-4222-8222-222222222222",
    "taskTitle": "Read chapter 3",
    "goalId": "33333333-3333-4333-8333-333333333333",
    "goalTitle": "Algorithms",
    "localDate": "2026-12-04",
    "startedAt": "2026-12-04T18:00:00.000Z",
    "endedAt": "2026-12-04T18:10:00.000Z",
    "endReason": "stopped",
    "focusedMs": 600000,
    "breakMs": 0,
    "countsTowardGoal": true
  },
  "goal": {
    "before": {
      "progress": 320,
      "percent": 26,
      "fractionLabel": "5h 20m of 20h"
    },
    "after": {
      "id": "33333333-3333-4333-8333-333333333333",
      "title": "Algorithms",
      "unit": "minutes",
      "targetValue": 1200,
      "progress": 330,
      "percent": 27,
      "fractionLabel": "5h 30m of 20h"
    }
  },
  "milestoneChecked": null
}
```

On a `tasks` or `milestones` goal, this response has `countsTowardGoal` `false` and equal `before` and `after` progress. The sitting is still in the day log with its start, end, and time spent.

### The open sitting

`GET /api/v1/sittings/current` → `200`

Protected. What the phone reads on launch. When the open sitting's last checkpoint is older than 4 hours, or the gap crosses local midnight, the server closes it first with reason `closed` at `lastSeenAt` and returns it in `closedSitting`. The repair line the client can show is `repairMessage`.

Response `200` while they are sitting:

```json
{
  "sitting": {
    "id": "44444444-4444-4444-8444-444444444444",
    "taskId": "22222222-2222-4222-8222-222222222222",
    "taskTitle": "Read chapter 3",
    "goalId": "33333333-3333-4333-8333-333333333333",
    "goalTitle": "Algorithms",
    "startedAt": "2026-12-04T19:00:00.000Z",
    "lastSeenAt": "2026-12-04T19:20:00.000Z",
    "paused": true,
    "pauseStartedAt": "2026-12-04T19:20:00.000Z",
    "breakMs": 0
  },
  "closedSitting": null,
  "repairMessage": null
}
```

Response `200` when the server had to close a dead sitting:

```json
{
  "sitting": null,
  "closedSitting": {
    "id": "44444444-4444-4444-8444-444444444444",
    "taskTitle": "Read chapter 3",
    "goalTitle": "Algorithms",
    "startedAt": "2026-12-04T19:00:00.000Z",
    "endedAt": "2026-12-04T19:20:00.000Z",
    "endReason": "closed",
    "focusedMs": 1200000,
    "breakMs": 0,
    "countsTowardGoal": true
  },
  "repairMessage": "Ended at 19:20, when the app closed."
}
```

Response `200` when nothing is open: `{ "sitting": null, "closedSitting": null, "repairMessage": null }`.

### 15. Previous tasks

`GET /api/v1/tasks` → `200`

Protected. Tasks they can tap to start again. Order is most recently sat first. Tasks that have never been started follow, newest first. This list is the catalog. It is not the day log.

Response `200`:

```json
{
  "tasks": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "title": "Read chapter 3",
      "goalId": "33333333-3333-4333-8333-333333333333",
      "goalTitle": "Algorithms",
      "milestoneId": "55555555-5555-4555-8555-555555555555",
      "lastSatAt": "2026-12-04T19:40:00.000Z",
      "lastEndReason": "completed",
      "sittingCount": 3
    }
  ]
}
```

A task left behind by a deleted goal has `goalId` and `goalTitle` set to `null` and remains in this list.

## 16. Day log

`GET /api/v1/logs?date=2026-12-04` → `200`

Protected. One line per sitting for that local day: task, when it started, when it ended, and the time spent. Time spent is `focusedMs`. `breakMs` is the time paused. An open sitting is included with `endedAt` `null` and `focusedMs` `null`.

Omit `date` to get today in the account timezone. `from` and `to` (`YYYY-MM-DD`, inclusive) return several days, oldest first, in the same `days` array. A day with no sittings is an empty `sittings` array, so the screen can still show the date.

Response `200`:

```json
{
  "timezone": "UTC",
  "days": [
    {
      "date": "2026-12-04",
      "focusedMs": 2700000,
      "breakMs": 300000,
      "sittingCount": 2,
      "sittings": [
        {
          "id": "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          "taskId": "22222222-2222-4222-8222-222222222222",
          "taskTitle": "Read chapter 3",
          "goalId": "33333333-3333-4333-8333-333333333333",
          "goalTitle": "Algorithms",
          "startedAt": "2026-12-04T18:00:00.000Z",
          "endedAt": "2026-12-04T18:10:00.000Z",
          "endReason": "stopped",
          "focusedMs": 600000,
          "breakMs": 0
        },
        {
          "id": "44444444-4444-4444-8444-444444444444",
          "taskId": "22222222-2222-4222-8222-222222222222",
          "taskTitle": "Read chapter 3",
          "goalId": "33333333-3333-4333-8333-333333333333",
          "goalTitle": "Algorithms",
          "startedAt": "2026-12-04T19:00:00.000Z",
          "endedAt": "2026-12-04T19:40:00.000Z",
          "endReason": "completed",
          "focusedMs": 2100000,
          "breakMs": 300000
        }
      ]
    }
  ]
}
```

The totals above are 10 minutes stopped plus 35 minutes finished: 45 minutes of focused time (`2700000`). Deleting the goal does not remove these lines. `taskTitle` and `goalTitle` stay on the line.

## Goals

A goal needs a title and a unit. Milestones and subtasks are part of the goal. Subtasks are tasks. They can hang on the goal, or on one of its milestones.

`GET /api/v1/goals` returns the active goals, each in the single-goal shape below, with milestones and tasks. A deleted goal is absent from this list.

`GET /api/v1/goals/:goalId` returns one active goal. `404 NOT_FOUND` after it has been deleted.

### 17. Create a goal

`POST /api/v1/goals` → `201`

Protected.

| Field | Rule |
| --- | --- |
| `title` | Required |
| `unit` | Required. `minutes`, `tasks`, or `milestones` |
| `targetValue` | Required for `minutes` and `tasks`. Whole minutes, or a count. Omitted for `milestones`; the server uses the milestone count |
| `milestones` | Required for `milestones` (at least one). Optional for the other units. Each item has `title` and `position` starting at 0 |
| `tasks` | Optional subtasks. Each item has `title` and either `milestoneId` or `milestonePosition` when it belongs under a milestone created in this same request |

`progress` starts at 0. Sittings already in the log are not rewritten onto a new goal.

Request:

```json
{
  "title": "Algorithms",
  "unit": "minutes",
  "targetValue": 1200,
  "milestones": [
    {
      "title": "Finish sorting",
      "position": 0
    },
    {
      "title": "Finish graphs",
      "position": 1
    }
  ],
  "tasks": [
    {
      "title": "Read chapter 3",
      "milestonePosition": 0
    },
    {
      "title": "Solve the practice set",
      "milestonePosition": 0
    }
  ]
}
```

Response `201`:

```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "title": "Algorithms",
  "unit": "minutes",
  "targetValue": 1200,
  "progress": 0,
  "percent": 0,
  "fractionLabel": "0m of 20h",
  "milestones": [
    {
      "id": "55555555-5555-4555-8555-555555555555",
      "title": "Finish sorting",
      "position": 0,
      "checked": false,
      "checkedAt": null
    },
    {
      "id": "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      "title": "Finish graphs",
      "position": 1,
      "checked": false,
      "checkedAt": null
    }
  ],
  "tasks": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "title": "Read chapter 3",
      "milestoneId": "55555555-5555-4555-8555-555555555555"
    },
    {
      "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      "title": "Solve the practice set",
      "milestoneId": "55555555-5555-4555-8555-555555555555"
    }
  ]
}
```

### 18. Edit a goal

`PATCH /api/v1/goals/:goalId` → `200`

Protected. Changes the title, the target, the milestones, and the subtasks. `unit` is fixed at creation. Sending `unit` back as a different value returns `400 VALIDATION_FAILED`.

The server recomputes `percent` from the log when `targetValue` changes. It does not change `progress` because of an edit. Past sittings stay as they were.

`milestones.upsert` updates an item that has an `id` and creates an item that does not. `milestones.deleteIds` removes those milestones from the goal. `tasks` works the same way. A subtask removed from the goal remains a task with `goalId` `null`, and its sittings stay in the day log. Removing a milestone unlinks its subtasks from that milestone and leaves the tasks on the goal.

Request:

```json
{
  "title": "Algorithms",
  "targetValue": 1500,
  "milestones": {
    "upsert": [
      {
        "id": "55555555-5555-4555-8555-555555555555",
        "title": "Finish sorting",
        "position": 0
      },
      {
        "title": "Finish graphs",
        "position": 1
      }
    ],
    "deleteIds": []
  },
  "tasks": {
    "upsert": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "title": "Read chapter 3",
        "milestoneId": "55555555-5555-4555-8555-555555555555"
      },
      {
        "title": "Read chapter 4",
        "milestoneId": "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
      }
    ],
    "deleteIds": []
  }
}
```

Response `200`: the full goal, same shape as create. With the sittings in the samples, `targetValue` is `1500` (25 hours), `progress` is still `365`, `percent` is `24`, and `fractionLabel` is `6h 5m of 25h`.

### 19. Delete a goal

`DELETE /api/v1/goals/:goalId` → `200`

Protected. The goal leaves `GET /api/v1/goals`. The day log is a separate record and is left as it is, including `taskTitle`, `goalTitle`, start, end, and time spent.

The server does this in one transaction:

- The goal is marked deleted and hidden. The row stays so existing sittings can still point at it (`sittings.goal_id` is `ON DELETE RESTRICT`).
- Tasks are kept. Their `goal_id` is cleared, so a later sitting on that task does not add time to the deleted goal.
- Milestones are removed with the goal. Sittings do not depend on them.
- No sitting row is deleted or rewritten.

Request: no body.

Response `200`:

```json
{
  "deletedGoalId": "33333333-3333-4333-8333-333333333333",
  "tasksKept": 2,
  "sittingsKept": 4
}
```

`GET /api/v1/logs?date=2026-12-04` still returns the lines from [Day log](#16-day-log), with `goalTitle` still `"Algorithms"`. Those tasks now appear in `GET /api/v1/tasks` with `goalId` `null`.

### 20. Read the updated progress

`GET /api/v1/goals/:goalId` → `200`

Protected. The same shape as create. After the 35-minute finish in the samples:

```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "title": "Algorithms",
  "unit": "minutes",
  "targetValue": 1200,
  "progress": 365,
  "percent": 30,
  "fractionLabel": "6h 5m of 20h",
  "milestones": [
    {
      "id": "55555555-5555-4555-8555-555555555555",
      "title": "Finish sorting",
      "position": 0,
      "checked": true,
      "checkedAt": "2026-12-04T19:40:00.000Z"
    }
  ],
  "tasks": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "title": "Read chapter 3",
      "milestoneId": "55555555-5555-4555-8555-555555555555"
    }
  ]
}
```

Finish and stop already return `goal.before` and `goal.after` so the end screen can show the move without a second read. This route is the number on the goals list the next time they open it. Both come from the sittings. The client does not post a new progress value.

## 22. Quote for the day

`GET /api/v1/quotes/today` → `200`

Protected. One line for this account for today's local date. A second call the same day returns the same quote (`daily_quotes` is unique per user and date). The quote is atmosphere. It does not change focused time or goal progress.

The start screen and the end screen both use this line.

Response `200`:

```json
{
  "date": "2026-12-04",
  "quote": {
    "id": "ffffffff-ffff-4fff-8fff-ffffffffffff",
    "body": "The clock only counts the time you sat."
  }
}
```

## Zen

Zen is off until they turn it on. The phone plays the audio. The server stores the catalog, the account's tracks, the playlists, and the saved choice. A sitting row never records what played.

Three sources can sit in a playlist:

- A **built-in nature sound** from `zen_sounds`. The file is in the app. It loops. It does not use the upload quota.
- An **upload** on `zen_tracks` (`source: "upload"`). MP3 (`audio/mpeg`) or M4A (`audio/mp4`). The file goes to private object storage. The account owns it, so another device and a reinstall still have it.
- A **link** on `zen_tracks` (`source: "link"`). A direct `https` URL whose path ends in `.mp3`, `.m4a`, `.aac`, or `.mp4`. The server stores the URL and does not fetch it. A Spotify, YouTube, or other page URL fails with `400 VALIDATION_FAILED`.

Limits: 25 MB per upload, 200 MB of uploads per account (pending uploads count), 20 playlists per account, 50 items per playlist. Nature sounds and links do not count toward the 200 MB.

A guest uses the same routes. The recovery code that reclaims the seat reclaims the songs too.

### Nature sounds

`GET /api/v1/zen/sounds` → `200`

Protected. The built-in catalog.

Response `200`:

```json
{
  "sounds": [
    {
      "id": "12121212-1212-4121-8121-121212121212",
      "slug": "rain",
      "name": "Rain",
      "loops": true
    },
    {
      "id": "13131313-1313-4131-8131-131313131313",
      "slug": "room-tone",
      "name": "Room tone",
      "loops": true
    },
    {
      "id": "14141414-1414-4141-8141-141414141414",
      "slug": "night-noise",
      "name": "Night noise",
      "loops": true
    },
    {
      "id": "15151515-1515-4151-8151-151515151515",
      "slug": "soft-pad",
      "name": "Soft pad",
      "loops": true
    }
  ]
}
```

### The account library

`GET /api/v1/zen/tracks` → `200`

Protected. Uploads and links on this account, newest first. Pending uploads are included so the phone can finish them. Nature sounds are not in this list. They come from `GET /api/v1/zen/sounds`.

Response `200`:

```json
{
  "tracks": [
    {
      "id": "16161616-1616-4161-8161-161616161616",
      "source": "upload",
      "status": "ready",
      "title": "Night piano",
      "contentType": "audio/mpeg",
      "byteSize": 4801120,
      "createdAt": "2026-12-04T18:00:00.000Z"
    },
    {
      "id": "17171717-1717-4171-8171-171717171717",
      "source": "link",
      "status": "ready",
      "title": "Creek",
      "contentType": "audio/mpeg",
      "byteSize": null,
      "createdAt": "2026-12-04T18:05:00.000Z"
    }
  ],
  "uploadBytesUsed": 4801120,
  "uploadBytesLimit": 209715200
}
```

### Save a direct audio link

`POST /api/v1/zen/tracks` → `201`

Protected. Stores the URL on the account. The server does not download the file. Status is `ready` immediately.

Request:

```json
{
  "title": "Creek",
  "url": "https://cdn.example.com/audio/creek.mp3"
}
```

Response `201`:

```json
{
  "id": "17171717-1717-4171-8171-171717171717",
  "source": "link",
  "status": "ready",
  "title": "Creek",
  "contentType": "audio/mpeg",
  "byteSize": null,
  "createdAt": "2026-12-04T18:05:00.000Z"
}
```

A page URL, a non-https URL, or a path that does not end in an allowed audio extension returns `400 VALIDATION_FAILED` on `url`.

### Upload an MP3 or M4A

The bytes go to object storage. They do not pass through the API process.

`POST /api/v1/zen/tracks/uploads` → `201`

Protected. Checks the quota and opens a pending track.

Request:

```json
{
  "title": "Night piano",
  "fileName": "night-piano.mp3",
  "contentType": "audio/mpeg",
  "byteSize": 4801120
}
```

Response `201`:

```json
{
  "track": {
    "id": "16161616-1616-4161-8161-161616161616",
    "source": "upload",
    "status": "pending",
    "title": "Night piano",
    "contentType": "audio/mpeg",
    "byteSize": 4801120
  },
  "upload": {
    "method": "PUT",
    "url": "https://storage.example.com/zen/16161616-1616-4161-8161-161616161616?signature=short-lived",
    "headers": {
      "Content-Type": "audio/mpeg"
    },
    "expiresAt": "2026-12-04T18:15:00.000Z"
  }
}
```

The phone `PUT`s the file to `upload.url` with those headers. `contentType` must be `audio/mpeg` or `audio/mp4`. Anything else, or a `byteSize` over 25 MB, or an account total that would pass 200 MB, returns `409 STORAGE_QUOTA` for size and `400 VALIDATION_FAILED` for the content type.

`POST /api/v1/zen/tracks/uploads/:trackId/complete` → `200`

Protected. The body is empty. The server checks that the object exists, the size matches, and the bytes are audio. The track becomes `ready`. A mismatch marks it `failed` and returns `400 VALIDATION_FAILED`. The failed object is deleted and its bytes leave the quota.

Response `200`:

```json
{
  "id": "16161616-1616-4161-8161-161616161616",
  "source": "upload",
  "status": "ready",
  "title": "Night piano",
  "contentType": "audio/mpeg",
  "byteSize": 4801120,
  "createdAt": "2026-12-04T18:00:00.000Z"
}
```

### Play a track

`GET /api/v1/zen/tracks/:trackId/playback` → `200`

Protected. An upload returns a signed URL that expires in 5 minutes. A link returns the stored URL. The phone plays that URL. It can cache an upload after the first fetch. A link is not stored as our file.

Response `200` for the upload:

```json
{
  "trackId": "16161616-1616-4161-8161-161616161616",
  "source": "upload",
  "url": "https://storage.example.com/zen/16161616-1616-4161-8161-161616161616?signature=play",
  "expiresAt": "2026-12-04T19:05:00.000Z",
  "contentType": "audio/mpeg"
}
```

Response `200` for the link:

```json
{
  "trackId": "17171717-1717-4171-8171-171717171717",
  "source": "link",
  "url": "https://cdn.example.com/audio/creek.mp3",
  "expiresAt": null,
  "contentType": "audio/mpeg"
}
```

A pending or failed upload returns `409 TRACK_NOT_READY`. If the phone cannot play a link, it skips that item. The server leaves the track as `ready`.

### Delete a track

`DELETE /api/v1/zen/tracks/:trackId` → `200`

Protected. Deletes the track, the stored file when there is one, and every playlist row that pointed at it. Nature sounds cannot be deleted.

Response `200`:

```json
{
  "deletedTrackId": "16161616-1616-4161-8161-161616161616",
  "removedFromPlaylists": 1
}
```

### Playlists

`GET /api/v1/zen/playlists` → `200`

Protected. Each playlist includes its items in `position` order. An item is either a sound or a track.

Response `200`:

```json
{
  "playlists": [
    {
      "id": "18181818-1818-4181-8181-181818181818",
      "name": "Evening",
      "items": [
        {
          "id": "19191919-1919-4191-8191-191919191919",
          "position": 0,
          "kind": "sound",
          "soundId": "12121212-1212-4121-8121-121212121212",
          "trackId": null,
          "title": "Rain"
        },
        {
          "id": "1a1a1a1a-1a1a-41a1-81a1-1a1a1a1a1a1a",
          "position": 1,
          "kind": "track",
          "soundId": null,
          "trackId": "16161616-1616-4161-8161-161616161616",
          "title": "Night piano"
        }
      ]
    }
  ]
}
```

`POST /api/v1/zen/playlists` → `201`

Protected. Creates a playlist. `items` may be empty. Each item sets exactly one of `soundId` or `trackId`. The track must be `ready` and belong to this account.

Request:

```json
{
  "name": "Evening",
  "items": [
    {
      "soundId": "12121212-1212-4121-8121-121212121212"
    },
    {
      "trackId": "16161616-1616-4161-8161-161616161616"
    }
  ]
}
```

Response `201`: the same playlist object as in the list above.

The 21st playlist, or a 51st item, returns `409 PLAYLIST_LIMIT`. A missing sound or track returns `404 NOT_FOUND`. A pending upload returns `409 TRACK_NOT_READY`.

`PATCH /api/v1/zen/playlists/:playlistId` → `200`

Protected. Replaces the name when `name` is sent. `items`, when sent, is the full new order. Omitted `items` leaves the order as it is.

Request:

```json
{
  "name": "Evening",
  "items": [
    {
      "trackId": "16161616-1616-4161-8161-161616161616"
    },
    {
      "trackId": "17171717-1717-4171-8171-171717171717"
    },
    {
      "soundId": "12121212-1212-4121-8121-121212121212"
    }
  ]
}
```

Response `200`: the full playlist, positions `0`, `1`, and `2` in that order.

`DELETE /api/v1/zen/playlists/:playlistId` → `200`

Protected. Deletes the playlist and its items. Tracks stay in the library. When this playlist was the active one, settings `mode` becomes `off` and `playlistId` becomes `null`. The nature bed is left as it was.

Response `200`:

```json
{
  "deletedPlaylistId": "18181818-1818-4181-8181-181818181818",
  "settingsMode": "off"
}
```

### What plays during a sitting

`GET /api/v1/zen/settings` → `200`

Protected. The saved choice. A new account is `off`, with an empty nature bed and `playDuringPause` false.

`mode` chooses the main source:

- `off` plays nothing.
- `nature` loops the nature bed. Each layer with a volume above 0 plays together.
- `playlist` plays that playlist one item at a time, then the next, and loops the list. Layers in the nature bed with a volume above 0 keep looping under it.

Audio continues through a pause only when `playDuringPause` is true. Finish, stop, and a sitting closed because the app died all stop the audio. The phone enforces that. These routes do not take a sitting id.

Response `200` while Evening is selected and rain sits under it:

```json
{
  "mode": "playlist",
  "playDuringPause": false,
  "playlistId": "18181818-1818-4181-8181-181818181818",
  "natureBed": [
    {
      "soundId": "12121212-1212-4121-8121-121212121212",
      "name": "Rain",
      "volume": 35
    },
    {
      "soundId": "13131313-1313-4131-8131-131313131313",
      "name": "Room tone",
      "volume": 0
    }
  ]
}
```

`PUT /api/v1/zen/settings` → `200`

Protected. Replaces the choice. `playlistId` is required when `mode` is `playlist`, and must be null otherwise. `natureBed` lists every built-in sound the client wants stored. Volume is an integer from 0 to 100. A sound left out is stored at volume 0.

Request:

```json
{
  "mode": "playlist",
  "playDuringPause": false,
  "playlistId": "18181818-1818-4181-8181-181818181818",
  "natureBed": [
    {
      "soundId": "12121212-1212-4121-8121-121212121212",
      "volume": 35
    }
  ]
}
```

Response `200`: the same shape as `GET /api/v1/zen/settings`, including the sounds that were left out at volume 0.

## Also required

These are the pieces the list above calls and does not itself define.

### Confirm the validation email

`POST /api/v1/email/verification/confirm` → `200`

Public. The link in the validation email opens with this token. On success the profile's `emailVerified` becomes `true` and `canResend` becomes `false`.

Request:

```json
{
  "token": "evt_8c1d0a"
}
```

Response `200`:

```json
{
  "email": "ada@example.com",
  "emailVerified": true
}
```

Errors: `401 INVALID_TOKEN`, `409 ALREADY_VERIFIED`.

### Reset password

`POST /api/v1/password/reset` → `200`

Public. Consumes the token from the forgot-password email and sets the new password. Every session for that account is revoked. They log in again.

Request:

```json
{
  "token": "prt_22aa90",
  "password": "new-correct-horse"
}
```

Response `200`:

```json
{
  "reset": true
}
```

Errors: `400 VALIDATION_FAILED`, `401 INVALID_TOKEN`.

### Add an email to a guest

`POST /api/v1/me/email` → `200`

Protected, guest session. Sets the email and password, sends the validation email, and flips `isGuest` to `false`. The current session stays valid. The profile then matches a registered account whose email is not validated yet, so the resend option is available.

Request:

```json
{
  "email": "ada@example.com",
  "password": "correct-horse",
  "name": "Ada"
}
```

Response `200`:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "isGuest": false,
  "name": "Ada",
  "email": "ada@example.com",
  "emailVerified": false,
  "timezone": "UTC",
  "emailVerification": {
    "verified": false,
    "canResend": true
  },
  "emailVerificationSent": true
}
```

Errors: `409 EMAIL_TAKEN`. Calling this on an account that already has an email returns `400 VALIDATION_FAILED`.

### Recover a guest seat

`POST /api/v1/accounts/recover` → `200`

Public. A guest who lost the device presents the recovery code from guest creation and receives a new session. The code can be used again until they replace the seat with an email.

Request:

```json
{
  "recoveryCode": "rc_7H2K-9QWM-4LXP"
}
```

Response `200`:

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "isGuest": true,
    "email": null,
    "emailVerified": false,
    "timezone": "UTC"
  },
  "session": {
    "tokenType": "Bearer",
    "accessToken": "atk_live_recovered_01",
    "accessTokenExpiresAt": "2026-12-04T20:15:00.000Z",
    "refreshToken": "rtk_live_recovered_01",
    "refreshTokenExpiresAt": "2027-01-03T20:00:00.000Z"
  }
}
```

An unknown code returns `401 INVALID_TOKEN`.

## Schema notes for whoever implements this

The stub needs a few fields the current schema does not have. The routes above are written as if these exist.

| Gap | Why the stub needs it |
| --- | --- |
| `users.email_verified_at` | Profile `emailVerified`, and the resend option |
| `users.recovery_code_hash` | The guest recovery code is shown once and checked later. Store a hash, the same way passwords and reset tokens are stored |
| `sittings.goal_title` | The day log still names the goal after the goal is hidden |
| `goals.deleted_at` | Hide a deleted goal while sittings keep their foreign key |

`goals.progress` can cache the recomputed quantity. The source of the number is the sittings. A replay of the sittings produces the same `progress`.

Zen tables are already in [database-schema.md](database-schema.md): `zen_sounds`, `zen_tracks`, `zen_playlists`, `zen_playlist_items`, `zen_settings`, and `zen_setting_sounds`. Upload bytes live in object storage under `zen_tracks.object_key`. The database stores the key, not the file.
