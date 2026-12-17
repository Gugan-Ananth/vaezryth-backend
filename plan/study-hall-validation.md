# Study Hall | What would make tomorrow easier?

14 December 2026 · Public research and proposed experiment · No interviews yet

**Decision. Test a small change before committing to the dashboard.** When someone leaves a hard task unfinished, let them save the exact place to begin next time. Put that line above their hours when they return. Test whether it helps more than a recent task title or a sticky note.

The [idea](archive/study-hall-original.md) assumes that seeing progress brings someone back. That works for some people. Others describe the record itself as a reason to stay away. The 9/10 rating for helping people start is an internal prediction. The public accounts below support the problem, but they cannot establish product demand or that Study Hall helps.

## What people actually described

Each row separates a reported experience from a design inference. Read across a row for a decision, down the table for disagreements.

| Situation | What happened | What to protect or test |
| --- | --- | --- |
| Choosing paper | People describe the pleasure of crossing something off, seeing it without remembering to open anything, and avoiding the distractions on their phone. Others value carrying a list everywhere. [Paper vs digital](https://www.reddit.com/r/productivity/comments/1jkxc1r/) | A notebook can already solve this. Test whether moving between desk, library and commute makes a saved cue worth opening a phone for. |
| Trying to start | One learner described worrying about duration and whether they were doing the right thing. A finite action like solving three problems helped. [Learner account](https://www.reddit.com/r/ADHD/comments/1qa1xfp/studying_with_adhd_got_easier_when_i_stopped/) | A blank task field can still be hard. Try a concrete example in the existing field. Let someone who already knows what to do skip it. |
| Quitting after three months | A student grew to resent keeping the phone nearby to pause and resume. A respondent forgot the timer when deeply engaged. Another found tracking motivating but assigning durations stressful. [Same discussion, different experiences](https://www.reddit.com/r/GetStudying/comments/1hrqrcg/) | Separate recording from watching a clock. Try a hidden display and an untimed option. Neither should require a target. |
| Preparing for an exam | A learner with a weekly hours target enjoyed statistics but caught themselves looking for the perfect tracker. [Forest and YPT user](https://www.reddit.com/r/GetStudying/comments/1nk32w1/) | Ask what decision the last chart changed. Keep setup out of the first sitting. |
| Hitting a scheduled break | Some students liked short blocks. One lost momentum at the alarm. A creator described spending breaks scrolling. [The Student Room](https://www.thestudentroom.co.uk/showthread.php?t=7313846) · [Hibiki's own account](https://www.youtube.com/watch?v=LMC7w-X4Shw) | Keep breaks voluntary. Let people leave the phone face down. Avoid a feed or required interaction during rest. |
| Liking the app but missing time | A regular YPT user sometimes started studying without starting the clock. A Forest user described manually annotating time discrepancies while the statistics stayed wrong. [Apple reviews](https://apps.apple.com/us/app/ypt-study-timer-tracker/id1441909643?see-all=reviews) · [Forest discussion](https://www.reddit.com/r/forestapp/comments/1e12q3h/newbie_question_how_do_you_edit_time_entries/) | Make it possible to save what happened without guessing minutes. Let users correct a record and see the corrected total. |
| Wanting a commitment | Forest reviewers valued seeing trees accumulate and having a reason to resist scrolling. Another reported losing trees to system notifications and losing progress after a device change. [Google Play reviews](https://play.google.com/store/apps/details?id=cc.forestapp&hl=en-US) | People who actively want enforcement may prefer Forest. Preserve the plan's privacy boundary. Make recovery understandable before someone trusts a long history to a guest account. |
| Studying around others | An Indian exam aspirant described guilt while comparing YPT hours and relief with a physical timer. Another student missed working quietly beside friends even when each did separate work. [JEE/NEET discussion](https://www.reddit.com/r/JEENEETards/comments/1uvecn2/ypt_rant/) · [Studying alone](https://www.reddit.com/r/GetStudying/comments/1w0ydko/how_do_i_stay_motivated_when_studying_alone/) | Wanting company and wanting competition are different needs. Keep hours private. If isolation dominates interviews, try an agreed start time with an existing friend before building social features. |
| Coming back after a gap | One user avoided a growing backlog. A reader described embarrassment after publicly losing a streak and staying away for weeks. [Hacker News](https://news.ycombinator.com/item?id=28029809) · [Habit discussion](https://www.reddit.com/r/productivity/comments/1yfivnt/when_i_lose_a_habit_streak_i_get_down_and_lose/) | Keep the no-streak decision. Even a factual weekly percentage can feel like a debt. Open on one choice and let someone dismiss stale work. |
| Returning to unfinished work | A doctoral researcher described leaving a few lines at day's end to avoid spending the next morning deciding where to begin. [PhD discussion](https://www.reddit.com/r/adhdwomen/comments/1vp4e4a/fellow_phd_students_please_give_tips_on_whats/) | This is an existing workaround worth testing. The transfer from long writing projects to exam practice remains uncertain. |

Two useful limits from research. [Leroy and Glomb](https://www.washington.edu/news/2018/01/16/task-interrupted-a-plan-for-returning-helps-you-move-on/) found that planning a return can help attention on the intervening task. They did not establish faster next-day study starts. [Epstein and colleagues](https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074/) describe people who stopped tracking after learning enough, alongside people who experienced guilt. Their domains included finances and activity tracking. In our interviews, ask what happened to the work after someone quit the tool.

## A first prototype

Start with adults studying independently across several sittings. Prioritize people who can recall a recent attempt to return to unfinished work. Include people who found returning easy. People seeking strict blocking, tutoring, companionship or relief from an impossible schedule may need different help.

**Example, invented for testing.** Meera has twenty minutes before her bus. She opens “Practice probability”, works through two questions and gets stuck on the third. The bus arrives.

1. She taps **Stop for now**. The sitting saves immediately. The task stays open. She can close the phone here.
2. Beneath “18 min recorded” is **Leave a note for next time**. She types “Q3, p. 42. Draw the tree before using the formula.” She can also save just “p. 42”.
3. Three days later she sees the note with **Continue**, **Choose something else** and a way to clear it. No missed-day count. Continue opens a new sitting on the same task. If she left abruptly with no note, fall back to the task title.
4. When she finishes, she can mark the task done once. Her time and completed tasks remain separate. If she studied without a timer, let her record the outcome alone. Unknown time stays unknown.

The simplest version is a paper slip saying “Next time, start here ____”. Give people that immediately. A useful result could be that the slip works just as well.

## Where the current plan could undermine trust

This review refers to the [original idea](archive/study-hall-original.md), [archived API draft](archive/api-stubs.md), [archived schema](archive/database-schema.md) and [diagram labels](archive/database-diagram.pdf).

| Decision | Proposed resolution and check |
| --- | --- |
| Credit for stopping | The idea's formula excludes stopped sittings. API section 13's stop behavior credits time. Follow the stop behavior. After 20 minutes with a 5-minute break, stopping records 15 minutes and zero completed tasks. |
| What the clock knows | Elapsed time minus recorded breaks cannot establish concentration or learning. Say “time recorded”. A checkpoint proves a save, not when the phone died. Say “Saved through 19:20” and offer correction. Preserve the original event and recalculate totals after edits. |
| What counts as done | The API counts completed sittings for task goals. Repeating the same chapter can inflate a chapters goal. Count distinct finished chapters once, or explicitly label repeatable units “sessions”. A five-second threshold cannot establish completion. |
| Returning after interruption | API resume ends a break inside an open sitting. Returning tomorrow starts another sitting. Prototype an optional editable note on the task, separate from its title and historical records. Never require typing to stop. |
| Guest trust | The idea promises an email code without a profile. The API uses a password and optional name. The schema describes a name on registration and lacks the recovery hash flagged by the API. Keep guest entry, settle the claim flow before promising recovery, and test reinstall with and without a saved code. |
| Value of the summary | Test a plain log against the proposed goal-first ending. Keep optional goals accessible. Defer quotes, predictive interpretations, uploaded audio and playlists until someone can describe a problem they solve better than the current workaround. |

## How confident should we be?

This is a purposive sample of public discussions, review excerpts and research, selected for concrete incidents and opposing views. Searches included abandonment, paper preferences, timer anxiety, motivation, mistakes, interruptions, studying alone and comparison. Public complaints and enthusiastic reviewers are self-selected. Some sources are old, reviews rotate, identities are unverified, and most material was in English with one Hinglish discussion. The accounts describe experiences, not current product guarantees or population rates. Never-users are particularly underrepresented.

Quora, TikTok and Facebook blocked direct access. Quora search excerpts were insufficient to validate answers. Instagram, X, Threads, Bluesky and Tumblr searches yielded no usable firsthand evidence here. YouTube evidence comes from the creator's description. No private groups, direct messages or interviews were used. This is not exhaustive social coverage.

Continue with the [interview guide, outreach drafts and pilot](study-hall-fieldwork.md).
