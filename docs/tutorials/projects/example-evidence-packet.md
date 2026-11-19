---
title: "Example: a finished evidence packet"
sidebar_position: 4
description: One complete, realistic evidence packet for the study-session tracker—observation, brief, AI boundary map, build log, checks, and reflection—so you can see what done looks like.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

This page is one realistic, complete evidence packet for the
[study-session tracker project](./build-a-study-session-tracker.md), written by
the hub as an exemplar. Yours will differ — differing is the point, because a
packet records what actually happened to *you*. Read it before or after doing
the project; both work.

The [runnable reference implementation](pathname:///examples/study-session-tracker.html)
is the inspectable project beside this example packet. It is not the exact
AI-generated file described in the narrative—generated names and layout vary—
but it follows the same specification and lets you reproduce every row in the
check table. Open its page source when you want to connect the evidence below
to one concrete implementation.

**Two things about this example before you compare yourself to it.** The
dates and times below are made up to show the *shape* of a build log —
this one happens to span two evenings, and yours finishing in fifty
minutes means nothing is wrong. And the recorded failure was a real
failure for this author on this run; if your build produces no failure,
that is covered under "no failed check yet" at the bottom of the page.

## 1. The observation

> When I study in short sessions, I lose track of how many I completed today.

Discovery notes, two days:

- **Tuesday:** studied 3 short sessions; by evening I could not remember if
  the afternoon one counted, even after checking two notes apps.
- **Wednesday:** tried paper tally marks, left the paper at home, and guessed
  a count that turned out to be off by one.

## 2. The user story

> As a student, I want to record completed study sessions so that I can see my
> progress today.

## 3. The brief

```text
Project name: Study-session tracker (one page)

Evidence for the problem: two days of notes (Tuesday: unsure if the
afternoon session counted; Wednesday: paper tally left at home, count
off by one).

User story: As a student, I want to record completed study sessions so
that I can see my progress today.

Acceptance criteria:
1. The page starts at 0 completed sessions.
2. "Add session" increases the count by exactly 1.
3. "Undo" removes exactly 1 but never goes below 0.
4. "Reset" returns the count to 0 only after confirmation.
5. All controls work with a keyboard and have visible text labels.

Constraints (must be true):
- One HTML file; plain HTML, CSS, and JavaScript; no framework, login,
  analytics, network request, or personal data.

Out of scope (must not be added yet):
- Accounts, streaks, reminders, sharing, and cloud storage.

One risk or failure to watch for: Undo pressed on an empty day could
push the count below zero.

How I will check it: run the tutorial's 7-row check table myself, add
two rows of my own, guess a confidence for each row before running any
of them, then break one line on purpose to prove the checks can fail.
```

## 4. The AI boundary map

Using the five homes from
[Design the AI boundary](../../skills/designing-ai-boundaries.md):

| Feature or job | Home | Why |
| --- | --- | --- |
| Add one session | Ordinary code | Adding exactly 1 is a fixed rule |
| Undo without going below zero | Ordinary code | The boundary must hold on every run |
| Reset after confirmation | Ordinary code + human confirmation | The page proposes the action; the learner chooses |
| Keep the count after reload | Stored data—later | The first criterion deliberately starts at 0 |
| Write a friendly progress sentence | Fixed baseline—later | It does not serve the first user story |
| Accounts, reminders, sharing | Not in version one | They add identity and privacy work without helping today's count |

**Non-model baseline:** the visible count and fixed label “sessions completed
today” already answer the user story.

**Decision:** ship the baseline. The project uses AI during development but
needs no runtime model call, API key, provider, network request, timeout, or
model-output evaluation. Evidence that could change the decision would be
repeated user feedback that a short reflection helps people understand their
progress better than the checked count and fixed label. If that happens, the
next experiment begins with a fixed set of reflection messages before testing
a model.

## 5. The build log

- **Thursday, 19:10.** Pasted the brief, asked for a four-step plan with no
  code. Got four steps: static page, Add, Undo/Reset, final checks. The plan
  also suggested localStorage "so the count survives reload" — rejected it;
  criterion 1 says the page starts at 0, so the count must not survive a
  reload.
- **Thursday, 19:25.** Asked for step 1 only. Opened the file: a heading, `0`,
  and three labeled buttons that do nothing yet. Correct.
- **Thursday, 19:40.** "Implement only Add session. Keep everything else
  unchanged." Two presses showed 2. Kept a copy of this working file.
- **Thursday, 19:50.** Closed the chat and wrote Undo by hand first, as the
  tutorial asks. Got the subtraction working in about ten minutes; got stuck
  on stopping at zero and wrote down where: "I know I need a condition, I do
  not know where to put it so it runs before the display updates." That
  sentence turned out to be the useful artifact of the evening.
- **Thursday, 19:55.** Asked for Undo; the reply also restyled all three
  buttons. Asked again with "change only the Undo behavior, keep everything
  else the same," and compared the result against my saved copy. Its guard
  went exactly where my note said I did not know to put it.
- **Friday, 08:30.** "Implement only Reset, with a confirmation before
  changing the count." Cancel left the count alone; confirm zeroed it.
- **Friday, 08:50.** Closed the chat and ran the check table below.

## 6. The check table

Confidence was written in before any row was run.

| Check | Action | Expected result | Confidence | First run | Re-run after fix |
| --- | --- | --- | --- | --- | --- |
| Starting state | Reload the page | Count is 0 | 5 | Pass | Pass |
| Normal case | Press Add session twice | Count is 2 | 5 | Pass | Pass |
| Boundary | Reload, then press Undo | Count stays 0 | 4 | **Fail: count showed -1** | Pass |
| Undo | Add twice, then Undo once | Count is 1 | 5 | Pass | Pass |
| Cancel reset | Add once, press Reset, cancel | Count stays 1 | 3 | Pass | Pass |
| Confirm reset | Press Reset and confirm | Count becomes 0 | 4 | Pass | Pass |
| Keyboard | Tab to each button, then Enter, then Space | Visible focus ring on each; Enter and Space both activate | 2 | Pass | Pass |
| *Mine:* repeated Add | Press Add ten times | Count is 10 (criterion 2, which the supplied table only tested twice) | 4 | Pass | Pass |
| *Mine:* Reset at zero | On a fresh page, Reset and confirm | Count stays 0, no negative number (criterion 4 said nothing about this) | 3 | Pass | Pass |

**Failure note.** On the first run, Undo on a fresh page showed -1 — and I had
written 4 in the confidence column for that row. I gave the AI only that row:
"I reloaded, pressed Undo once, expected 0, and saw -1." It added a guard so
the count never goes below zero. I then re-ran all the rows, not just the fixed
one, because a fix can break a neighbor.

## 7. The mutation check

In a spare copy of the file, I changed the Add-session increase from 1 to 2.

**Predicted before running:** normal case fails; everything else survives.

**Actually happened:** three rows went red, not one.

| Row | Predicted | Result |
| --- | --- | --- |
| Starting state | survives | Pass |
| Normal case | **fails** | Fail — two presses showed 4 |
| Boundary | survives | Pass |
| Undo | survives | **Fail — add twice, undo once showed 3** |
| Cancel reset | survives | **Fail — showed 2, not 1** |
| Confirm reset | survives | Pass |
| Keyboard | survives | Pass |
| Repeated Add (mine) | survives | **Fail — ten presses showed 20** |
| Reset at zero (mine) | survives | Pass |

I had assumed each row watched one behavior. Four of them watch Add, because
Add is how they get the count to a non-zero starting position. That is worth
knowing about my table: the rows are not independent, so a single break shows
up in several places and a single green row proves less than it looks like it
does. I deleted the spare copy and re-ran the failed rows on the real file:
2, 1, 1, and 10.

## 8. The reflection (written without AI)

1. **Which part of the specification prevented an unwanted feature?** Two
   parts. Criterion 1 ("starts at 0") ruled out the localStorage idea, and
   the out-of-scope line stopped an account signup form I never wanted. Both
   times I pointed at the brief instead of arguing from scratch.
2. **Which check caught something you might otherwise miss?** The boundary
   row. I would never have pressed Undo on an empty page by habit, and the
   -1 bug would have stayed in the finished page.
3. **What did the AI change that you rejected or corrected?** It restyled all
   three buttons while adding Undo. I rejected that and re-asked with "change
   only the Undo behavior, keep everything else the same."
4. **What would you specify more clearly next time?** The Reset confirmation
   wording. I accepted whatever dialog text appeared; next time I will write
   the exact sentence into the criteria so I can check it.
5. **Where was your confidence highest and your result wrong?** The boundary
   row: I wrote 4 and it failed. I trusted it because I had *asked* for "never
   below zero" in the request, and the reply had said it handled that. What I
   actually verified was that the sentence appeared in the chat, not that the
   behavior appeared in the page. That is the mistake worth remembering — I
   graded the answer's wording instead of the program's behavior.

## What to notice

- **Evidence, not claims.** Every "it works" points at a dated note, a table
  row, or a comparison against a saved copy.
- **A recorded failure.** The -1 result is written down, not hidden. A packet
  with zero failures usually means the checks were too gentle.
- **A rejected AI change, with a reason.** The restyled buttons and the
  localStorage idea were both refused by pointing at the brief.
- **A justified “no runtime model” decision.** The boundary map separates
  using AI to build the page from adding AI to the page. The fixed baseline
  meets the user story with fewer failure modes.
- **A reflection that names a next improvement.** "Specify the confirmation
  wording" is a concrete change to the *method*, not a vague promise.
- **Confidence recorded before the result was known.** Any number written
  afterwards is a memory of a feeling, not a measurement. The one row where
  high confidence met a failure is the most informative line in the packet.
- **Two rows the tutorial did not supply.** Deriving a check from a criterion
  is a different skill from running one, and a reader can see which you have.

## Before you share your own packet

- **Strip anything private.** A build log written in the moment often picks
  up an API key, a personal email, private code, or a pasted chat you no
  longer need. Remove it before the packet leaves your machine, and if a
  credential was exposed, replace it rather than deleting the line —
  [protect an API key](tutorials/basics/protect-an-api-key.md) explains why.
- **Keep it yours.** This page is a worked example to compare against, not a
  file to submit. Every observation in your packet should be a result you
  actually saw, on a date you actually ran it. A packet is only worth
  anything because it is true.
- **No failed check yet?** That usually means the checks are too gentle
  rather than the code being perfect. Introduce one harmless defect in a
  disposable copy and confirm a check catches it.

## Next step

Keep your packet next to your code. The
[README tutorial](tutorials/share/write-a-project-readme.md) turns it into
something another person can understand and check.
