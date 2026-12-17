# Study Hall | Original design archive

> Historical reference. Use the [current build plan](../study-hall-idea.md) for scope and implementation order.

**Verdict: this is a good product once the extras are gone.** Someone sits down, names the work, starts, and leaves with an honest record that moves a goal. That loop is clear, repeatable, and worth building.

The cuts make it better. The app does not watch which other apps were opened. It has no characters and no voice agent. It also does not host email, punish rest, or invent progress. What remains is a quiet hall: a two-step account, a real clock, a goal with a real unit, a daily log, a few facts, a quote, and an optional music mix.

| Lens | Score | Why |
| --- | --- | --- |
| Core loop (sit, work, finish, see it count) | 9 / 10 | One action, one clock, one visible result |
| Fit for people who cannot start | 9 / 10 | The door is a task and a start button |
| Tone | 8 / 10 | Facts and proof, with no mascot to disappoint |
| Chance of shipping this scope well | 8 / 10 | One system, a small event log, views on top |

A plain timer will not stand out. This can, if the log is true and the end of a sitting shows the goal actually move.

## The loop

1. Open the app. A guest seat already exists, or they claim it with an email in two steps.
2. Type a task or pick one they have done before.
3. Start. The clock is the wall time from that moment.
4. Work. Break if they want. Stop if they want. Zen audio if they want it.
5. Mark the task complete.
6. See the proof: how long they sat, how far the goal moved, and the line written into today.
7. Sit again, take a break, or leave. All three are normal.

Goals, the week, the month, and insights live on the dashboard. They are why someone comes back tomorrow. They are not required before the first sitting.

## Out of the product

These are decisions, not a backlog.

- **No app-switch tracking.** The app does not detect, name, time, or nudge other apps. It does not ask for usage access, an accessibility service, or an overlay. Leaving for another app is the user's business.
- **No app lock.** The phone's own Focus or Do Not Disturb settings are enough for people who want one.
- **No characters, companions, or voice agents.** The end of a task is the numbers and a line in the log. A quote can sit on that screen. Nothing talks.
- **No inbox.** The app does not create or host email accounts.
- **No profile.** No name, birthday, photo, or goal questionnaire at signup.
- **No streak that breaks, no coins, no random progress.** Rest is a logged state. The percent moves only when focused time or finished tasks land on a goal.

## Account

Two steps is the maximum, and the common path is shorter.

**Start working.** One tap creates a guest account tied to an opaque id. No form. They can sit immediately.

**Keep this seat.** Only when they want another device: enter an email, enter the code. That is the two-step path. A throwaway address is fine. A password is unnecessary. A recovery code is shown once so a guest can reclaim the seat without email.

The account exists so the log survives a reinstall. Signup never asks what they want to become.

## The clock

A sitting is a start and an end. The on-screen timer is `now - started_at - breaks`. It is arithmetic. It does not need a wakelock, a poll loop, GPS, or an open socket.

Battery promise: while someone works with zen off, the app adds almost nothing. The screen uses whatever the phone was already going to use. "Keep the screen on" is a separate switch, off by default.

Zen is the one ongoing cost, and only while a mix is playing.

Writes are few:

- `start` when they sit
- a checkpoint every several minutes while the process is actually alive, so a kill has a last honest moment
- `break_start` and `break_end`
- `complete` or `stop`
- `reconcile` when the app next opens and finds a sitting that never ended

Checkpoints are durability. They are not a behavior report. The user never sees "you left the app at 14:02 for another app." They may see "this sitting ended at 14:02, when the app closed."

### When the app closes

Closing, crashing, and a dead battery are normal. Switching apps is not something we record.

- If they leave and the process is still there when they return, the sitting is still open. Wall time kept running, breaks excluded. We store no "away" interval and no other-app name.
- If the process dies, the next open closes the sitting at the last checkpoint. Overnight gaps are not focus. A sitting still open after a long gap, or past a hard cap (a few hours, never into the next day), ends at that last saved moment with reason `closed`.
- One quiet repair line is enough: "Ended at 14:02, when the app closed." No guilt, no question about what they did instead. If the checkpoint is only a minute or two old, also offer "Still working."
- The phone keeps the events until the network is back. The server merges by session id. It does not invent minutes.
- One open sitting per account. Starting on another device closes the previous one at its last checkpoint.
- A complete under a few seconds stays in the log and does not move the goal.
- A client clock that jumps far backward or forward is repaired with server receipt time. Store both.

End reasons: `completed`, `stopped`, `closed`. A break is inside a sitting, not an end.

Worked example. They start algorithms at 19:00. A checkpoint lands at 19:20. The phone dies at 19:24. Next morning the sitting is `closed` at 19:20. The goal receives 20 minutes. The missing four minutes are dropped on purpose.

## Goals and the percent

The percent needs a unit the user chose.

- **Minutes.** "20 hours on algorithms this month." A 40-minute sitting moves it by 40 minutes.
- **Tasks.** "12 chapters." Completing the task counts as one, whatever the duration was.
- **Milestones.** A short list they wrote. Checking one moves the bar by one.

"Become better at math" cannot honestly become 21%. If they want that aim, they attach a target to it: hours, chapters, or milestones. Until a target exists, sittings still log. They just do not pretend to move a percent.

The percent is a query over finished sittings. The client does not increment a stored score. Same log, same number, on every device.

```text
focused minutes = sum of completed and closed sittings
                  on this goal, inside the window,
                  minus breaks, ignoring sub-minimum completes

percent = min(100, focused / target)
```

A task can belong to a goal. Its focused minutes roll up to that goal. A task with no goal is still a valid sitting. The hall works before any goal exists.

Day, week, and month are windows on the same records.

- A **goal** is the aim, one unit, one target, and the window that target covers.
- A **daily task** is a piece small enough to start today. It points at a goal when they have one.
- A **weekly target** and a **monthly target** are the same goal measured Monday–Sunday and across the calendar month.

They are not three planners. Creating "read chapter 3" today and finishing it is enough to move "algorithms, 20 hours in March."

## Dashboard

The dashboard reads the log. It has four blocks.

**Today.** Each sitting as one line: task, start, end, focused time, breaks, reason. This is the source the user can check a fact against.

**Goals.** Current targets with the percent and the raw fraction beside it (`6h 10m of 20h`, not a naked 31%).

**Plan.** Today's tasks, this week's target, this month's target. Adding them is optional. An empty plan still shows the log and a way to start.

**Facts.** Observations from the log, once there is enough of it. Before that, this block is the log itself: "Two sittings today."

Nothing on the dashboard is a grade.

## Facts

Wait for a real sample: several finished sittings across several different days. Then generate facts from start time, duration, breaks, task, and goal. There is no app-usage signal to use, and there should not be.

Worth saying:

- When longer sittings tend to start
- How weekends compare with weekdays
- Typical length, and where breaks tend to fall
- Tasks they return to
- How soon they sit again after a finish
- Which goal is actually receiving the time

How they should sound:

- "Most of your long sittings start after 8pm."
- "Sundays are when you stay. Tuesdays are when you sit briefly."
- "Four sittings this week, three of them on the same task."
- "Breaks tend to land around the 25-minute mark."

Leave these out:

- "You failed your week."
- "You were less productive."
- "You should study in the morning."
- Anything about a broken streak.

Each fact stores the window it came from and can be opened onto the sittings underneath. If the sittings do not support the sentence, the sentence does not ship.

## Zen

Zen is optional audio for a sitting. It is off until they turn it on. It plays during a sitting, and during a break only if they leave it on. It stops when the sitting ends. With Zen off, the hall is useful with the speakers off.

They can play three kinds of sound, alone or in a playlist:

- Built-in nature layers: rain, room tone, night noise, a soft pad. Each one loops and has its own volume. The files ship with the app.
- Songs they upload, as MP3 or M4A. The file is stored for the account, so another device and a reinstall still have it.
- A direct `https` link to an audio file. The account stores the URL. The phone plays it. The server does not download the file.

A playlist is an ordered list of those, saved on the account. The saved choice is off, a nature bed, or a playlist. A nature bed with the volume up can keep looping under a playlist.

A playable link is a direct audio file. Spotify and YouTube pages stay out. Those are a catalog and a player we do not control. Uploads are private to the account. Nature files do not count against the upload quota.

Zen is not written onto the sitting. It does not change focused time or a goal.

This is the battery tradeoff we accept, because they turned it on.

## Quotes

One short line on the end screen, under the numbers, easy to ignore. A second line can appear when a sitting starts. There is no quote feed, no daily digest to scroll, and no agent writing one to fit the mood. Scrolling quotes would become a way to avoid the work.

The line is atmosphere. The proof is the clock and the goal.

## The end beat

Completing a task should feel finished, and it should make the next start obvious. Four beats, a few seconds:

1. **The work.** Task name, focused time, breaks.
2. **The goal.** Only the change: `6h 10m → 6h 50m`, or `18% → 21%`, with the fraction still visible. If the task had no goal, skip this beat rather than invent one.
3. **The day.** The line is already in today's log.
4. **Three doors, same weight.** Sit again. Take a break. Done for today.

Then stop. The next sitting is attractive because the last one closed cleanly and the target is closer. That is the cycle: sit, see proof, watch the goal move, recognize the day, sit again with less effort.

What keeps the cycle going:

- The hundredth start is still one tap on a recent task.
- A break does not reset anything.
- Early days show the log, not a fabricated insight.
- The percent never moves unless the log did.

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

## What to build

**First, the hall**

- Guest start in one tap. Email claim in two steps. Recovery code. No profile.
- Type a task or pick a recent one. Start, break, stop, complete.
- Timestamped sitting with sparse checkpoints. Survive kill, reboot, and offline.
- Closed-app repair at the last checkpoint. No switch tracking.
- One goal in minutes or tasks. Percent computed from the log.
- Today view.
- End beat with the delta and three doors.
- Screen-on switch, off by default.

**Next, the pattern**

- Week and month windows on the same goals.
- Daily tasks that roll into a goal.
- Facts with a minimum sample and a link to the sittings.
- One quote on start, one on the end screen.

**Then, the room**

- Built-in nature layers, each with its own volume, saved on the account.
- Upload an MP3 or M4A. The file is stored for the account.
- Save a direct audio link. The account stores the URL.
- Playlists of nature sounds, uploads, and links.
- Audio plays only while they have asked it to, and stops at the end of the sitting.

## Backend

This repo keeps the story reconstructable after the phone dies.

**Account.** Opaque user id, guest flag, optional verified email, recovery code. Nothing else required.

**Sitting events, append-only.** `start`, `checkpoint`, `break_start`, `break_end`, `complete`, `stop`, `reconcile`. No background event, no foreground event, no other-app field.

**Sitting row, folded from events.** `started_at`, `last_seen_at`, `ended_at`, `end_reason`, focused time, break time. No away time.

**Tasks and goals.** Small records. A task may point at a goal. Progress is a query, not a counter the client sends.

**Log and facts.** Derived. Replaying the events produces the same lines and the same sentences.

**Clocks.** Keep client time and server receipt time. Repair impossible jumps.

**Rule.** One open sitting per user.

Zen is the nature catalog, the account's uploads and links, the playlists, and the saved choice. Quote shown is a content id on the end event if we need to avoid repeating the same line twice in a row. Neither belongs in the progress math.

## Bottom line

The idea is good because the hall is easy to enter, the clock tells the truth, and a finished sitting moves a goal the user can verify. Dropping app-switch tracking, characters, and voice leaves that idea intact and makes it shippable.

Build the hall. Keep the log dull and correct. Let the dashboard, the facts, and the mix read from it.
