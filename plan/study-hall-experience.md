# Study Hall | Pick up where you left off

**The most useful thing on the home screen is a message from your past self.** Someone can come back after a month and know exactly which page to open. They never have to explain the gap.

This is the current product direction. The [build plan](study-hall-idea.md) sets the release order. The [research](study-hall-validation.md) informed the proposal. The effect on real users still needs testing.

## One person, two visits

### First visit

The first screen has a large tap icon labelled **Start**. The drawer holds Log, Compliments, Account and Settings. No account prompt, graph or goal setup.

In Quiet mode, tap Start. The app asks **What are you working on?** Type “Probability” and press **Start working**. Enter submits on the web. Start recording time only when the person submits.

One short line appears briefly without blocking the controls. Rotate the wording and avoid repeating the last line. For example,

- “You’re ready. Good luck with Probability!”
- “One question at a time. You’ve got this.”
- “Take your time. A small start counts.”

Use the second line only when the task actually involves questions. Generic encouragement works for any task. Allow people to turn these messages off.

During work, show the task, **Stop** and a quiet **Zen** control. No elapsed time, countdown, progress ring or milestone teaser. Switching apps never counts as evidence of distraction.

### Talking to the mascot

With **Companion** on, the mascot sits at a desk beside the usual controls. It gives a short text greeting and puts on headphones when work starts. Turning encouragement off also silences the greeting. It stays quiet until the person acts.

In **Conversational**, tap **Talk** and say “I’m working on login today. I want to test expired tokens.” Tap **Done speaking**. The editable title might read “Login — test expired tokens”. Choose **Start working** to confirm. The microphone closes before work begins.

Tap **Stop** to finish immediately. Choose **Leave a note** and tap **Talk** if there’s something to remember.

> “Login works now. I still need to test what happens when a token expires.”

The mascot offers one editable note.

> Login works. Next, test an expired token.
>
> **Save & finish** · **Edit** · **Discard**

Only after saving does it say “Saved for next time.” Spoken replies are optional. Never announce private notes automatically. On return, the same saved note appears beside **Continue** and **New task** if previews are enabled. Nothing needs to be repeated aloud.

**When speech fails**, keep the typed draft intact and offer typing or another attempt. A partial transcription never submits itself. Ignore results that arrive after cancellation or belong to a different sitting. Respect the [prototype privacy rules](study-hall-idea.md#companion-and-voice-prototype).

### Stopping

Tap **Stop**. End the sitting immediately, save it locally and stop Zen. Speaking or typing a note takes no recorded work time. The person can leave immediately. **Leave a note** opens one optional field.

> **Where did you leave off?**
>
> Finished Q2. Next, draw the tree for Q3 on page 42.
>
> **Save & finish** · **Skip**

Finish ends this visit. The task remains available. If the bus arrives and the person closes the app before writing anything, the sitting is already safe. Keep an unfinished typed draft locally for editing from the log. Discard unconfirmed voice input on dismissal. Show only saved notes on Home.

### A month later

> **Probability**
>
> Finished Q2. Next, draw the tree for Q3 on page 42.
>
> **Continue** · **New task**

The familiar tap icon now means Continue. One tap starts a new sitting for Probability. New task opens the naming field. Neither choice requires clearing the old task. No absence message, overdue reminder or catch-up target.

Show the latest sitting's note for that task. When someone skips the note, show the task title alone so old instructions do not appear current. Older notes stay in the log. Let people dismiss the card or hide note previews on shared devices.

## Log and insights

The log works like a phone's call history. Group by local day, newest first. One row per sitting, including repeat visits to the same task. Tap a row to read or edit its note, correct its time or start that task again.

| Day | Task | Recorded time | Note |
| --- | --- | --- | --- |
| Today | Probability | 10:20–10:38 · 18 min | Try Q4 without looking at the solution. |
| 14 Nov | Probability | 16:05–16:30 · 25 min | Finished Q2. Next, draw the tree for Q3 on page 42. |

**Insights** toggles graphs inside the log. Default off. Start with recorded time by task and sessions by day for the selected period. A person can inspect the rows behind each total. A blank day means there is no entry. The app cannot tell whether someone studied elsewhere.

## Compliments worth keeping

Start with two private, collectible cards at **50 and 100 cumulative recorded hours** across all tasks. No deadline, streak, locked silhouettes or progress countdown. A card appears after the note is saved or skipped, never during work. It waits in Compliments if the person leaves immediately.

Use a real detail from the log to make each card feel earned. These examples assume the stated facts are present.

**50 hours · A place to return to**

> You’ve made 50 hours for your work. You came back to Probability 12 times. Each time, you gave yourself another chance to understand it. That’s worth celebrating.

**100 hours · The small sittings counted**

> You’ve recorded 100 hours. Twenty-three of your sessions were under 15 minutes. You found room for this work in little pieces of your day, and they added up.

If those details do not fit, use another verified fact or a simple “You made 50 hours for your work, at your own pace. Well done.” Never infer mastery, sacrifice or mood. Keep private notes out of compliments. Allow collecting silently or disabling the feature.

Proposed counting rules:

- Use the same total as the log, excluding breaks, duplicates and unresolved gaps. A deliberate stop counts. A crash contributes only saved time until corrected.
- Award once per person per threshold, even after offline replay, linking or switching devices. A correction can change the total. Keep a card already given and never issue it twice. Regenerate details if a referenced task is removed.
- Keep these separate from user-created goal milestones. The cards require no goal setup.

## Zen and accounts

**Zen** is off by default. Tap to play music or ambient sound, switch tracks or turn it off without stopping work. Remember the selection. Never autoplay on another device. Keep the existing app useful for someone who already plays music elsewhere. The [original audio plan](study-hall-idea.md#zen) covers sources and playlists.

**Account** lives in the drawer. Offer **Link this device** to keep guest history and **Sign in** for an existing account. Explain what is recoverable before linking. Linking preserves tasks, notes, history, preferences and cards. If both devices have history, preview the merge and get confirmation before combining it. Never silently replace guest records.

On the web, a linked user sees the same last saved note as on the phone after sync. If a sitting is still open, show it with Stop and an option to take over. Opening the website alone never ends a phone sitting. If the last checkpoint is stale, offer **Saved through 19:20** with a way to correct it. Do not guess that the person worked for the entire gap.

## Implications for the backend drafts

The [API](api-stubs.md) and [schema](database-schema.md) now cover these contracts. The [diagram](archive/database-diagram.pdf) still shows the earlier design.

| Area | Contract to agree on |
| --- | --- |
| Stop and note | Return the saved sitting ID from stop. Save, edit or clear its optional note separately, including offline retries. Keep note content out of telemetry. |
| Home | Return an open sitting first, otherwise the latest ended sitting with task ID, title and its own note. Continue uses task start. The existing resume route ends a break. |
| Log | Support history across days, time corrections and derived graph totals. Keep corrections replayable. Label elapsed time as recorded time. |
| Cards | Store an award once per account and threshold. Reconcile guest awards on linking. Separate collection from whether a card has been shown. |
| Account | Resolve email code versus password in the earlier drafts. Define explicit guest linking, merge conflicts and active sitting takeover before promising cross-device continuity. |
| Encouragement | Rotate a small local set of lines. Starting work should never wait on the daily quote endpoint. |

## First usability test

Use the [fieldwork guide](study-hall-fieldwork.md) with the proposed flow. Ask someone to start a task, put their phone away, stop in a hurry, then return on another day. Observe whether they know recording began without a clock, whether Stop feels final without a note, and whether the note helps them do the next real action. Test a second task too, so someone can leave yesterday's work behind.

Show sample milestone cards separately. Ask “What would you do after seeing this?” Listen for pride, indifference, pressure to leave the clock running and discomfort with personal details. Treat these reactions as prototype feedback. Only a longer trial can tell us how an earned card feels.
