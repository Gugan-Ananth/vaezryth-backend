# Study Hall | Build plan

**Build the smallest version we can use every day.** Start a real task, put the phone away, and leave a short note that makes the next visit easier. The first test is whether we choose to open it again when we have work to do.

This plan sets the build order. See the [walkthrough](study-hall-experience.md) for screen copy and examples. The [original plan](archive/study-hall-original.md) preserves earlier decisions and alternatives.

## First release · One person, one device

Start with a guest on one device. Make the whole loop usable without an account, a target or a network connection. Keep the first release small enough to try on this project while we build it.

| Moment | What the person sees | What the app saves |
| --- | --- | --- |
| First open | One large tap icon labelled **Start**. Log and settings live in the drawer. | No profile or onboarding answers. |
| Start | “What are you working on?” Type a task, dictate it or pick a recent one. **Start working** begins the session. | A stable task ID and a new sitting ID with its start time. |
| Work | Brief, varied encouragement, then the task name and **Stop**. No clock, countdown, progress bar or forced break. | Sparse checkpoints while the app can run. No app-switch or screen activity history. |
| Stop | Optional **Leave a note** by text or voice. Close immediately or choose **Skip**. Both let the person leave immediately. | Stop and save the sitting before asking for a note. Time spent speaking, reviewing or typing never counts. |
| Return | The latest task and its saved note, with **Continue** and **New task**. The same screen works after a day or six months. | Continue creates a fresh sitting on the same task. New task leaves all earlier entries intact. |
| Look back | A call-style **Log**, newest first, grouped by local day. Tap a row to see details, edit a note, correct the time or start that task again. | One row per sitting with task, start, end, recorded duration and optional note. |

Encouragement can be turned off. Avoid a repeated line on consecutive starts. Never delay work for a message. No streaks, leaderboards, guilt prompts, app blocking or compulsory check-ins.

### What to build first

1. **Start and stop locally.** Create a guest identity silently. Persist the start before showing the active screen. A double tap or retry must leave one sitting. Stop works offline and ends the sitting without marking the whole task complete.
2. **Save the next step.** Attach a note to the ended sitting. Keep unfinished drafts local. Only a saved note appears on Home. A skipped or cleared note shows the task title alone. Earlier notes remain in the log.
3. **Make returning reliable.** Restore an open sitting before offering Continue. Otherwise show the most recently ended sitting. Editing an old note must never move it to the top. Let people dismiss the card or hide note previews.
4. **Make the log trustworthy.** Show recorded time, allow corrections and handle interrupted sessions. Keep task titles and notes out of telemetry. Explain that a device-only guest can lose history after clearing storage.
5. **Prototype the companion and voice controls.** Once the quiet flow works, try the same task and note fields with a small animated study partner and optional dictation. Include this in the first personal trial. Keep the existing controls available throughout.

### Companion and voice prototype

The [Reddit discussion](https://www.reddit.com/r/ProductivityApps/comments/1ykr41s/comment/19u5dboc7yrb7/) raised a problem with asking for a note just when someone wants to leave. Speaking might reduce the effort of typing. It still asks someone to remember to capture their place. Let them leave without a response.

| Mode | Interaction |
| --- | --- |
| **Quiet** (default) | The existing Start icon, text fields and recent tasks. No mascot, microphone prompt or spoken replies. |
| **Companion** | An optional mascot greets the person, settles down to work alongside them and acknowledges a saved note in text. No microphone required. |
| **Conversational** | Tap the mascot’s labelled microphone to describe the task or leave a spoken update. Review the suggested text before starting or saving. Spoken replies have a separate switch, off by default. |

Choose a mode in Settings without an onboarding decision. Store the choice on this device. Changing modes preserves the current sitting, saved history and typed text. Keep the mascot still when reduced motion is enabled. It never demands attention, reacts negatively to absence or interrupts work.

**Scope.** Try two short exchanges first, at Start and after Stop. Use on-device speech recognition where available. Turn speech into an editable title or a brief note containing only what the person said about progress and the next step. If summarization is unavailable or uncertain, offer the transcription for editing. Leave an unstated next step blank. Keep the microphone off outside explicit recording. Defer open-ended conversation and cloud speech processing.

**Privacy.** Ask for microphone permission only on an explicit tap. Show when listening, with **Done speaking** and **Cancel**. End capture on cancel, dismissal, backgrounding or a switch away from voice. Discard audio after processing and clear unconfirmed speech on dismissal. Never send audio or transcripts to analytics or the backend. Only confirmed field values follow normal storage and sync rules. If local recognition is unavailable, keep typing, recent tasks and Skip usable without a network request.

### Acceptance checks

- [ ] Start “Study Hall backend” without signing in. Lock the phone, use another app and return. There is still only one active sitting, with no visible timer.
- [ ] Start at 19:00, stop at 19:20 and finish typing at 19:23. The log records 20 minutes. Closing the app at the note prompt also preserves those 20 minutes.
- [ ] Save “Next, test what happens if Stop is tapped twice.” Reopen after a simulated month. Continue takes one tap and creates a second sitting under the same task.
- [ ] Skip the second note. Home shows the task alone. The original instruction remains on the first log row. Starting another task never overwrites either row.
- [ ] Simulate a dead battery after a 19:20 checkpoint. On reopening the next morning, show “Saved through 19:20” with an option to correct it. Never add the overnight gap automatically.
- [ ] Save a note offline, reopen, edit it and reconnect. The latest saved text survives and the sitting appears once.
- [ ] Complete the entire flow in Quiet and Companion without microphone access. Denying permission in Conversational leaves the current text and Stop control usable.
- [ ] Dictate a task, correct a misheard word and tap Start once. Only the reviewed title is saved. Cancelling before Start creates no sitting.
- [ ] Stop at 19:20, speak until 19:23 and save. The end remains 19:20. A cancelled, interrupted or failed recording cannot erase completed work or overwrite a typed draft.
- [ ] Say “Login works, but I haven’t tested expired tokens.” The summary keeps that distinction. A late transcription after Skip or a task change cannot update any note.
- [ ] Reopen with previews hidden. Neither the greeting nor spoken replies reveal note text. Confirm that no audio, discarded transcripts or private field values reach logs.

## First personal trial

Use Study Hall on the backend itself for two weeks. Keep listening to music as usual. Try a second activity, such as studying a chapter, to see whether switching tasks is easy. Include ordinary interruptions and days when the app gets forgotten.

Compare the [three modes](study-hall-fieldwork.md#companion-and-voice-trial) during ordinary work. At the end of the trial, review a few real examples. Which note changed what you did first? When did you skip writing one? Did you ever avoid opening the app because recording felt like work? Compare with leaving a sticky note or using your usual editor.

**The useful outcome is getting back to the work more easily.** Treat a forgotten timer during a productive day as evidence about the tool. Hours recorded, daily opens and badges earned cannot establish that it helped.

## Next releases

### Account linking and sync

Keep **Link this device** and **Sign in** inside the drawer. Preserve guest history when linking. Preview any merge with an existing account and ask before combining records. Sync tasks, notes, corrected history, preferences and earned cards between the web and mobile app.

Opening a second device must never silently close the first sitting. Show the active task and allow explicit takeover or Stop. Test offline conflicts, repeated requests and recovery before promising reinstall protection. Decide between the original email-code flow and the password-based API draft before implementing sign-in.

### Zen

Add optional music and ambient sound during work. Default off. Play, change or stop audio without changing the sitting. Stop playback when the sitting ends. Remember the selection without autoplaying on another device. Leave other music apps alone when Zen is off. Start with simple playback and defer uploads, direct links and playlists until needed.

### Insights and compliments

Keep **Insights** off by default inside Log. Start with time by task and sessions by day. Make each total traceable to its entries. A blank day only means nothing was recorded.

At **50 and 100 cumulative recorded hours** across tasks, offer a private collectible compliment using a true detail from the log. Show it after the note or save it quietly in **Compliments**. Never use note text, imply mastery or show a countdown to the next card. Let people disable cards. Award each threshold once across retries, corrections and account merges. See the [examples](study-hall-experience.md#compliments-worth-keeping).

Keep goals, weekly targets, advanced pattern analysis and quote feeds outside the current build. Revisit a feature when someone can describe the decision it would help them make.

## Backend decisions before implementation

The [API](api-stubs.md) and [schema](database-schema.md) describe the current contracts. Implement the first four locally before adding sync. The [diagram](archive/database-diagram.pdf) shows the archived model.

| Contract | Required behavior |
| --- | --- |
| Start and stop | Preserve client-generated IDs across offline retries. Stop returns the sitting ID. Continue starts a new sitting. Resume only ends a break inside an existing one. |
| Notes | Save, update or clear a sitting's note independently of Stop. A delayed retry must not overwrite a newer edit. |
| Home and log | Return the active sitting or latest ended sitting with its own note. Support history across dates and corrections without changing the original task identity. |
| Time and recovery | Derive durations from timestamps, excluding recorded breaks. Include deliberately stopped time. Keep corrections replayable and count each interval once. A checkpoint establishes the last save, never proof of attention. |
| Later sync | Keep one active sitting per linked account. Resolve conflicting offline records explicitly. Reuse the corrected log for insights and awards. |

**Voice stays on the client for this prototype.** Submit the reviewed task title through Start and the reviewed summary through the existing sitting note operation. Apply the same title and note limits, version checks and offline retries. No audio endpoint, conversation table, separate completion flag or new microphone-related server permission is needed.

## Learning from other people

Personal usefulness is enough reason to start. Broader usefulness is still an open question. The [research](study-hall-validation.md) covers experiences with existing tools. Two public discussions ask different questions.

- [r/ProductivityApps](https://www.reddit.com/r/ProductivityApps/comments/1ykr41s/when_you_come_back_to_a_halffinished_project/) asks how people currently find their place.
- [r/Lightbulb](https://www.reddit.com/r/Lightbulb/comments/1ykr7h8/would_a_study_timer_that_hides_the_clock_and/) asks whether a hidden clock and return note would be worth a separate app.

Use replies to find concrete examples and objections. Follow the [fieldwork guide](study-hall-fieldwork.md) to compare the person's usual routine, a task title alone and a title with a note. If a title alone works just as well, simplify. If a note helps but opening the app gets in the way, test a quicker way to reach it before adding more features.
