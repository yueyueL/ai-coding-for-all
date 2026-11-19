---
title: Git & version control
sidebar_position: 12
description: "The five-move safety loop that makes every AI experiment reversible — status, commit, diff, test, keep-or-restore — drilled until it is reflex."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

[Git](start-here/glossary.md#git) records the history of your tracked
files so you can see exactly what changed and go back. In the AI era that
is not an optional professional nicety — it is what makes letting a tool
edit your files *safe*. This page drills the small loop that covers most
of what a learner needs day to day; the
[tutorial](tutorials/basics/your-first-git-commit.md) teaches the
commands the first time.

## The core moves

- **Commit before the AI touches anything.** A known-good snapshot
  turns every experiment into a free experiment. No snapshot, no
  safety.
- **`git status` before you trust.** One command answers "what did the
  tool actually touch?" — including files it created that you never
  asked about.
- **`git diff` is the review.** Read the exact changed lines — the
  [diff](start-here/glossary.md#diff) — not the AI's summary of them.
  This is the same move as
  [reading the diff](handbook/practice/verify-everything.md#paper-trace-and-invariants), made
  mechanical.
- **Stage by name, not by bundle.** `git add src/app.js` commits what
  you reviewed; `git add .` commits what you didn't — including
  secrets and junk.
- **Restore is precise, not magic.** `git restore file` discards
  uncommitted edits to that tracked file — and nothing else. Git does
  not undo database writes, sent requests, leaked keys, or untracked
  files. Know both halves.

## Worked example

An agent "cleans up" a project. `git status` shows three modified
files — and one deleted test. The learner never asked for a deletion.
`git diff` confirms the test was removed to make the suite pass.
One `git restore tests/totals.test.js` brings it back, the agent gets a
narrower task card, and the whole incident costs ninety seconds —
*because the commit existed before the agent started.*

## Practice

These drills assume Git on a computer with a
[terminal](start-here/glossary.md#terminal-command-line). On a phone
only, start with the phone/browser lane in
[preserve and compare a working version](tutorials/basics/your-first-git-commit.md).

1. In any practice repo, commit, then let an AI change two files.
   Before you look, write down what you expect the diff to contain.
   Then run `git status` and `git diff` — before running the code.

   <details>
   <summary>What you should have noticed</summary>

   Often the diff contains at least one change you didn't predict, and
   that gap is why the review step exists. When the diff matches your
   prediction exactly, that is the good case, and it is also evidence
   that your request was well scoped — worth noticing what you did
   differently.

   </details>
2. Break something on purpose, then `git restore` it.

   <details>
   <summary>What you should have noticed</summary>

   Recovery took one command and zero fear — that feeling is the point
   of the whole habit.

   </details>
3. Next AI session, stage files by name only.

   <details>
   <summary>What you should have noticed</summary>

   Sooner or later, `git status` lists a file you would not have wanted
   committed — a log, a build output, a stray copy. It may not happen
   the first time; staging by name is cheap enough to keep doing until
   it does.

   </details>

## Common mistakes

- Letting the AI edit first, planning to commit "once it works."
- Reading the agent's summary instead of `git diff`.
- `git add .` as a reflex.
- Believing git protects untracked files or undoes real-world effects.
- Never practicing restore until the day it matters.

## Check yourself

- I commit before every AI editing session, without thinking about it.
- I can say what changed — from the diff, not the chat.
- I stage by name and can explain every file in my commit.
- I can restore a file in one command, and I know what restore cannot do.

## Related

- [Preserve and compare a working version](tutorials/basics/your-first-git-commit.md) —
  the hands-on first hour.
- [Roll back a bad change](tutorials/operate/roll-back-a-bad-change.md) —
  the full recovery ladder when `restore` is not enough: unstage, revert,
  bring back a deleted file, and rescue a commit after `reset --hard`.
- [Verify everything](handbook/practice/verify-everything.md) — step 7
  is this loop inside the bigger ladder.
- [Pro Git](learn/documentation/pro-git.md) — the free deep reference
  when you outgrow the loop.
- [GitHub Skills](learn/courses/ai-assisted-development/github-skills.md)
  — the loop moved onto GitHub: each course is a real repository in your
  account where you make commits and open pull requests, and a bot checks
  every step.
- [Mentored open-source programmes](opportunities/fellowships-mentorships/index.md#shelf-group-fellowships-mentorships-oss-mentoring)
  — where this loop runs on someone else's repository and to someone
  else's deadline, with a mentor assigned to you.
