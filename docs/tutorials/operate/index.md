---
title: "Operate & recover: overview"
sidebar_position: 1
description: "An optional extension for people whose project is now running: undo an unwanted AI change at any stage, restore a database from a backup you have actually tested, and turn the incident into a record worth keeping."
---

Once something of yours is running — a page at a real URL, a project a
friend uses, a repository an assistant edits — a new class of problem
starts: not "how do I build it?" but "how do I get it back?" This short
track answers the version of that question beginners actually hit, and
stops well short of the version professional teams hit.

**Who it's for:** you have published or shared something (the
[Share track](tutorials/share/index.md)), you let a coding tool edit a
project you care about, or you built the database in
[add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)
and want to know you could get it back. **Cost:** $0, no accounts,
nothing to install beyond Git for step 1 — step 2 additionally needs Node
22.16 or newer and a folder from the Data & APIs track; step 3 needs only a
notes app. **The artifact you keep:** a recovery ladder you have
actually walked, a backup you have restored from rather than merely
made, and a one-page note about a real failure.

## Short answer

**Do [roll back a bad change](./roll-back-a-bad-change.md)** — 40–50 minutes on
a computer with Git, and it is the one skill that makes letting an AI edit your
files reversible rather than frightening. Every transcript on that page is real.
Do [back up and restore SQLite](./back-up-and-restore-sqlite.md) as well only if
you built the database in
[add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)
— it picks up that exact folder and will not run without it. The
[incident note](./write-a-small-incident-note.md) works on a phone and needs no
prior failure of your own beyond the one you just caused on purpose.

## The route

1. **Computer:**
   [Roll back a bad change](./roll-back-a-bad-change.md) — the recovery
   ladder for "the AI changed things I didn't want": restore an
   uncommitted edit, unstage a staged one, revert a committed one, bring
   back a deleted file, and find a commit you thought was destroyed.
   Every transcript on the page is real (40–50 min).
2. **Computer, Node 22.16+:**
   [Back up and restore a SQLite database](./back-up-and-restore-sqlite.md) —
   a copy is not a backup until you have restored from it. Make one,
   simulate losing the original, restore it, and check the row counts
   agree before you trust it. Do this one if you finished
   [add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md);
   it picks up that exact `sqlite-study` folder and the `study.db` file
   in it, so start there if you have not. The habit transfers to any
   database, but the steps do not run without those files (35–45 min).
3. **Phone or computer:**
   [Write a small incident note](./write-a-small-incident-note.md) —
   what broke, when you noticed, what you did, what you would change.
   Fifteen minutes of writing that keeps the lesson, and answers the
   interview question every beginner fumbles (25–35 min).

Each page stands alone, but they work best in order: the first two give
you a real (if deliberate) failure to recover from, and the note gives
you somewhere to put the lesson.

## What this track deliberately does not cover

Being honest about scope is part of the promise here. This is **not**
an operations course. It leaves out, on purpose:

- **Production reliability engineering** — service levels, error
  budgets, on-call rotations, escalation, and severity classification.
  Those exist because teams run systems other people depend on; a study
  tracker does not need them, and pretending otherwise teaches ceremony
  instead of judgment.
- **Monitoring and observability stacks** — metrics pipelines,
  dashboards, log aggregation, alert routing. The one piece of this a
  beginner genuinely benefits from is a check that tells you your live
  page went down, and that already exists in the Share track:
  [keep your project alive](tutorials/share/keep-your-project-alive.md).
- **Formal post-incident review process** — blameless-postmortem
  templates, action-item tracking, review meetings. The incident note
  here is a personal learning artifact, deliberately smaller.
- **Backup strategy for real user data** — offsite copies, retention
  schedules, encryption, and the legal duties that arrive with other
  people's information. The drill here restores one small database on
  your own machine so you learn the habit; a service real people depend
  on needs more than a habit, starting with
  [authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md).

## Move on when

- You can name which rung of the recovery ladder your situation is on —
  uncommitted, staged, committed, or apparently lost — before you type
  a command.
- You can say plainly what `git revert` and `git reset --hard` each do
  to your history, and which one is safe on a branch someone else has.
- If your project stores data: you have restored a database from a
  backup and checked that the row counts agree, rather than assuming a
  copied file would have worked.
- You have a written note about one real failure of your own, with a
  timeline and exactly one change you actually intend to make.

## Where this fits

This is an **optional extension after the Share track**, not a stage of
[the full path](start-here/paths/the-full-path.md) — that path remains
five stages, and finishing it does not require this one. Take this track
when you have something running and the question
"what if I break it?" has started to feel real. The habits behind it
live in [Git and version control](skills/git-and-version-control.md) and
[working with agents](handbook/grow/understanding-agents.md#manage-one-safely); the wider map of
what happens after code ships is in
[operating and maintaining what you build](handbook/practice/operating-and-maintaining-what-you-build.md)
and
[the AI-assisted development lifecycle](handbook/understand/the-ai-assisted-development-lifecycle.md).
