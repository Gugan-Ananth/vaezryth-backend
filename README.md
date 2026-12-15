# Vaezryth

Vaezryth is the NestJS backend for Study Hall. Study Hall is a quiet place to sit down, name the work, start a clock, and leave with an honest record of the day. The phone holds the timer. Vaezryth holds the story, so the log still exists after the app is killed, the battery dies, or the person opens another device.

Someone opens the hall, types a task or picks a recent one, and starts. The clock is wall time from that moment, with breaks taken out. They work, pause if they want, and mark the task complete or stop. The end of the sitting shows how long they sat, how far a goal moved, and the line written into today. They can sit again, take a break, or leave. Goals, the week, the month, and later facts live on the dashboard. They are optional before the first sitting.

The hall stays small on purpose. There is no profile, no inbox, no characters, and no voice. The app does not watch other apps, lock the phone, or invent progress. Rest is a logged state. A percent moves only when focused time or a finished task lands on a goal the person chose.

## What this service owns

The client sends a small set of sitting events. Vaezryth appends them, folds them into a sitting, and answers every later view from that log. Replaying the events produces the same lines and the same goal numbers on every device.

| Record | What it stores |
| --- | --- |
| Account | An opaque user id, a guest flag, an optional verified email, and a recovery code shown once |
| Sitting events | An append-only log: `start`, `checkpoint`, `break_start`, `break_end`, `complete`, `stop`, `reconcile` |
| Sitting | The fold of those events: `started_at`, `last_seen_at`, `ended_at`, `end_reason`, focused time, and break time |
| Task | A piece of work small enough to start today. It may point at a goal |
| Goal | One aim, one unit, one target, and the window that target covers |
| Daily log, week, month, facts | Queries over the same sittings. The client does not send a score |
| Zen | Nature layers, account uploads, direct audio links, and playlists. Playback is not part of the sitting |
| Quote | A content id on the end event, so the same line is not shown twice in a row |

A sitting ends as `completed`, `stopped`, or `closed`. A break sits inside a sitting. It is not an end.

## Accounts

A guest seat is one tap. The server creates an account tied to an opaque id, with no form and no profile. The person can sit immediately.

When they want the same seat on another device, they claim it in two steps: an email, then a code. A throwaway address is enough. There is no password. A recovery code, shown once, lets a guest reclaim the seat without email. The account exists so the log survives a reinstall.

## The clock and the daily log

A sitting is a start and an end. Focused time is `ended_at - started_at - breaks` for a finished sitting, and `now - started_at - breaks` while one is open. Checkpoints every several minutes, while the process is alive, give a kill a last honest moment. They are durability, not a behavior report.

The phone keeps events until the network returns. Vaezryth merges them by sitting id. It does not fill in minutes that were never saved.

- One open sitting per account. Starting on another device closes the previous sitting at its last checkpoint.
- If the process dies, the next open reconciles the sitting. It ends at the last checkpoint, with reason `closed`. Overnight gaps are not focus. A sitting still open after a long gap, or past a hard cap of a few hours and never into the next day, ends at that last saved moment.
- A complete under a few seconds stays in the log and does not move the goal.
- Client time and server receipt time are both stored. A client clock that jumps far backward or forward is repaired with the server receipt time.

Worked example. They start algorithms at 19:00. A checkpoint lands at 19:20. The phone dies at 19:24. Next morning the sitting is `closed` at 19:20. The goal receives 20 minutes. The missing four minutes are dropped on purpose.

Today's log is one line per sitting: task, start, end, focused time, breaks, and reason. That line is the source a person can check a fact against.

## Goals

A goal has a unit the person chose.

- **Minutes.** "20 hours on algorithms this month." A 40-minute sitting moves it by 40 minutes.
- **Tasks.** "12 chapters." Completing the task counts as one, whatever the duration was.
- **Milestones.** A short list they wrote. Checking one moves the bar by one.

An aim with no target, such as "become better at math," stays an aim. Sittings still log. They do not pretend to move a percent until a target exists: hours, chapters, or milestones.

The percent is a query over finished sittings. The client does not increment a stored score.

```text
focused minutes = sum of completed and closed sittings
                  on this goal, inside the window,
                  minus breaks, ignoring sub-minimum completes

percent = min(100, focused / target)
```

A task can belong to a goal, and its focused minutes roll up to that goal. A task with no goal is still a valid sitting. Day, week, and month are windows on the same records. A weekly target and a monthly target are the same goal measured Mondayâ€“Sunday and across the calendar month. Finishing "read chapter 3" today is enough to move "algorithms, 20 hours in March."

## What the hall reads back

The dashboard is four reads of the log.

- **Today.** Each sitting as one line.
- **Goals.** Current targets with the percent and the raw fraction beside it (`6h 10m of 20h`).
- **Plan.** Today's tasks, this week's target, and this month's target. An empty plan still returns the log and a way to start.
- **Facts.** Observations once there are several finished sittings across several different days. Before that, the block is the log itself.

Facts come from start time, duration, breaks, task, and goal. Each fact stores the window it came from and can be opened onto the sittings underneath. If the sittings do not support the sentence, the sentence is not returned. Facts describe the log: when longer sittings tend to start, how weekends compare with weekdays, typical length, where breaks fall, tasks they return to, how soon they sit again, and which goal is receiving the time. They do not grade the week.

The end of a sitting returns four beats for the client to show: the work (task, focused time, breaks), the goal delta when the task had a goal (`6h 10m â†’ 6h 50m`), the line already in today's log, and three equal doors (sit again, take a break, done for today). Zen and the quote attach to the sitting. They do not change the numbers.

## How the pieces connect

```text
guest account (optional email claim)
        |
        v
task  ----optional---->  goal (one unit, one target, one window)
  |                         ^
  v                         |
sitting (start, checkpoints, breaks, end)
  |
  +--> today, this week, this month
  +--> daily log
  +--> facts, once the sample is large enough
  +--> end beat: proof, delta, three doors

zen mix and a quote attach to the sitting.
They do not change the numbers.
```

## Run the API

Use Node.js 22.13+ or a recent Node.js 24/26 release, Yarn Classic and PostgreSQL. From the project root run `yarn install`. Copy `.env.example` to `.env` once and set `DB_PASSWORD`. Keep the quotes around passwords containing spaces or `#`. Existing environment variables take precedence.

The template uses `127.0.0.1:5432`, database `vaezryth` and login role `vaezryth`. Create an empty database owned by that role in pgAdmin, or run the following in psql as a PostgreSQL administrator. Enter the same password at the prompt.

```sql
CREATE ROLE vaezryth LOGIN;
\password vaezryth
CREATE DATABASE vaezryth OWNER vaezryth;
```

For an existing role or a different database name, adjust `DB_USER` and `DB_NAME` to match. The role needs permission to create objects in the database's public schema. Use a dedicated development database.

```bash
yarn db:migrate
yarn db:status
yarn start:dev
```

The API listens on `PORT` (default 3000). Nest and the migration CLI share the same connection settings. Startup checks the connection and leaves schema changes to the migration commands. The initial migration creates users, preferences, tasks, sittings and sitting events. Accounts and sync are deferred. Migration commands compile the project first. Run them before starting watch mode.

| Script | What it does |
| --- | --- |
| `yarn db:migrate` | Apply pending migrations |
| `yarn db:status` | List migrations and their applied status |
| `yarn db:revert` | Undo the last migration. Reverting the initial migration drops all five tables and their data. |
| `yarn start` | Compile and run |
| `yarn start:dev` | Run with reload |
| `yarn start:prod` | Run the built app from `dist/` |
| `yarn test` | Unit tests (Vitest) |
| `yarn test:e2e` | End-to-end tests |
| `yarn test:cov` | Coverage |
| `yarn lint` | Lint `src/` and `test/` |

Production traces, errors, logs, and metrics go to [NestJS Observe](https://observe.nestjs.com) once the app is linked. Until then it sends nothing. Link it with:

```bash
npx @nestjs/observe link
```

Approve the code in the browser. The command writes `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` into `.env`. In production, set those two variables in the environment instead.
