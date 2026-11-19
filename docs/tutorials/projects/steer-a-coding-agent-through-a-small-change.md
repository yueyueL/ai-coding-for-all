---
title: Steer a coding agent through one small change
sidebar_position: 6
description: Give a coding agent a bounded task, inspect its plan and diff, run independent checks, and decide whether the change is safe to keep.
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides, tools]
---

> **Status: experimental.** Major agent types still need separate device
> walkthroughs. Their screens differ; preserve the method—task card, plan,
> small diff, and independent checks—and
> [report the mismatch](/docs/help/report-a-problem#where-to-send-it).

**Result:** one small, reviewed change made with a coding agent — plus a task
card, evidence, and a decision you can explain · **Time:** 45–75 minutes ·
**Device:** computer · **Cost:** free — a coding agent or editor with a free
tier · **Account:** depends on your chosen tool

An agent can read files, edit them, run commands, and try again. That makes it
useful — and means “make the app better” is no longer a safe instruction. In
this tutorial you manage an agent the way you would manage a fast junior
teammate: give it a bounded task, inspect the plan, limit permissions, and
review evidence before accepting the work.

The work is a sequence of gates, not a single prompt. A plan you cannot
explain, a diff that leaves the task card, or a check you did not run
yourself is a stop — not a reason to trust the agent more.

```mermaid
flowchart TD
accTitle: A bounded agent change has to pass every gate
accDescr: You write a task card first. The agent may only inspect and propose a plan. An unclear or oversized plan stops the work. A small approved edit is then reviewed against the card, checked by you, and only then accepted, rejected, or accepted with follow-up.
    A[Write the task card] --> B[Ask for a read-only plan]
    B --> C{Plan is small and clear?}
    C -->|no| D[Stop or narrow the task]
    C -->|yes| E[Approve one small edit]
    E --> F{Diff stays on the card?}
    F -->|no| D
    F -->|yes| G[Run your own checks]
    G --> H[Accept, reject, or follow up]
```

## What you need

- A safe practice project. Use a copy of the tiny click-counter from
  [Change code you didn't write](../basics/change-code-you-didnt-write.md),
  the [study-session tracker](./build-a-study-session-tracker.md) if
  you built it, or a small repository that you own.
- A coding agent with a plan/read-only mode if possible, and a way to see the
  changed files and command output. No agent yet? Pick one from the
  [terminal agents](tools/terminal-agents/index.md) or
  [AI editors](tools/editors/index.md) catalog and read its entry's access
  and safest-setup notes before you start.
- A disposable copy, branch, or folder, with a baseline Git commit made
  **before** you start the agent. That commit is your recovery point. If
  `git status` is unfamiliar, do
  [Make your first Git commit](../basics/your-first-git-commit.md) first.
  Do not use production code, real user data, or an environment containing
  secrets.

:::note[Route used on this page]

**VS Code with Copilot Free** (a free personal GitHub account, no payment
method). Set it up with
[your first safe session with VS Code and Copilot Free](../setup/vscode-copilot-free-first-session.md).
Put a copy of the click counter in a new folder. In a terminal in that
folder, run:

```bash
git init
git add .
git commit -m "baseline"
```

In Chat, keep the permission picker on **Manual permissions**. Never choose
**Allow all** or **Autopilot** for this exercise: both skip the approval
prompts. For step 3 choose the **Plan** role (it researches and proposes
without editing); switch to **Agent** only for step 4. Run `git diff` in a
terminal yourself. Labels checked 2026-09-23 against VS Code's
[approvals](https://code.visualstudio.com/docs/agents/run/approvals) and
[planning](https://code.visualstudio.com/docs/copilot/agents/planning) pages;
this route has not yet been walked end to end for this page. Any other agent
works if it shows you a plan, a diff, and each command before it runs.

:::

:::caution[Start with least privilege]

Do not grant an agent permission to delete files, install packages, access
accounts, send data over the network, or deploy anything for this exercise.
If a tool cannot limit or show its actions, use a smaller and more disposable
practice project.

:::

**Phase — define and constrain the change**

## 1. Choose one visible, reversible change

Use a task that has a clear answer. For the click counter, choose:

> Change the celebration message so it appears on every third click rather
> than every fifth click. Keep the counter and every other behavior the same.

Avoid tasks like “clean up,” “make it production-ready,” “fix every warning,”
or “update all dependencies.” They make it impossible to know what the agent
was allowed to change.

**You should have:** one behavior that a person can check in less than a
minute.

## 2. Write a task card before opening the agent

Copy this card and complete it yourself:

```text
Goal:

In scope (files and behavior the agent may change):

Out of scope (must stay unchanged):

Acceptance checks:
1.
2.

Allowed actions: read files, propose a plan, edit the named file,
run the existing local check.

Not allowed: install packages, change configuration, delete files,
use the network, access secrets, or deploy.
```

For the click counter, the acceptance checks could be:

1. The celebration appears after clicks 3, 6, and 9.
2. Clicks 1, 2, 4, and 5 show the ordinary count message.
3. The counter starts at 0 after reloading and still increases by one per
   click.

**You should have:** the definition of success before the agent sees the
code. This gives you an independent standard for judging its answer.

**Phase — plan and apply narrowly**

## 3. Ask for a plan in read-only mode

Open the project in your agent. Give it the task card and say:

> Inspect only. Do not edit files or run commands yet. Identify the smallest
> relevant file or function, explain the current behavior, and propose the
> smallest plan. For each step, name which acceptance check it supports and
> which command, if any, you would run.

Read the plan against the code if you can. Look for scope drift: packages,
configuration, unrelated files, a new framework, a network request, or a test
suite the project does not need for one visible change.

If the plan is unclear, ask one precise question: “Which exact expression
controls the every-fifth-click behavior?” Do not approve a plan you cannot
summarize in your own words.

**You should have:** a plan you can explain, or a reason to stop before any
file is changed.

## 4. Approve only the smallest necessary work

Allow the edit only after the plan is acceptable. Repeat the boundaries in one
short message:

> Apply only step 1 to the named file. Do not change dependencies,
> configuration, or unrelated formatting. Then stop, show the diff, and state
> which acceptance checks still need to be run.

Watch the proposed commands. A command that is unnecessary, destructive, or
outside the task card is a stop sign, not a sign that you need to “trust the
agent more.” Reject it, restore your copy if needed, and narrow the task.

**You should have:** a small diff, not a rewritten project.

**Phase — review and challenge the result**

## 5. Review the change before running it

Leave the agent open. Switch to a second terminal in the same folder and
run:

```bash
git diff
```

Read that output line by line, not the agent's summary of it. Ask these
questions:

- Does every changed line support the stated goal?
- Did the agent change any file outside the task card?
- Is the old every-fifth-click condition now an every-third-click condition,
  without hiding another behavior change?
- Did it add a library, a remote request, a secret, or a broad command that
  was not needed?

Then use a **fresh** chat or agent session for an independent review:

> Review this diff against the task card. List only bugs, missing acceptance
> checks, or scope/security violations. For each finding, say how I can verify
> it. Do not edit anything.

Treat the review as leads, not verdicts. Confirm each finding against the
actual diff and task card.

**You should have:** a short accept/reject note for each meaningful review
finding.

## 6. Run your checks, not only the agent's checks

Open the page and perform the acceptance checks from step 2. Record what
happened in a table like this:

| Check | What you did | Expected | Actual | Pass? |
| --- | --- | --- | --- | --- |
| Celebration | Clicked 3 times | Celebration message |  |  |
| Ordinary count | Clicked 2 times | `Clicks: 2` |  |  |
| Regression | Reloaded, clicked once | Starts at 0; then 1 |  |  |

If the project has an existing local test command, run it only after reading
what it does. Record the exact command and its result. A green test run is
evidence; it is not permission to skip the visible checks that matter to the
user story.

## 7. Prove one important check could catch a failure

Save the working version. In a separate copy, temporarily change the target
from every third click to every fourth click. Run the first acceptance check:
the celebration should **not** appear on click 3. Restore the working version
after recording the failure.

This is a small mutation check. It demonstrates that your check has a chance
to detect the exact regression you care about, rather than merely producing a
comforting pass.

## 8. Make a decision and reflect

Finish your task card with one sentence:

> I **accepted / rejected / accepted with follow-up** this change because…

Then answer without AI:

1. What information in the task card kept the agent from doing extra work?
2. Which proposed action did you approve, reject, or question, and why?
3. What did your manual check find that a diff alone could not prove?
4. What permission would have made this task less safe without making it
   better?

Keep the card, diff, check table, and reflection together. That is your
evidence of agent management, not just of a changed line of code.

## If something goes wrong

- **The agent edited before you saw a plan.** Run `git restore .` to put
  tracked files back to your baseline commit; `git status` shows any new file
  it left behind. Start a new session with “inspect only” and a narrower task
  card.
- **The agent wants to install or update something.** Decline. A one-line
  behavior change is not a reason to alter the project's supply chain.
- **The diff is too large to understand.** Reject it and ask for one exact
  change. If it still cannot produce a small diff, choose a smaller exercise.
- **The tool does not show a diff or commands.** Do not use it for this
  exercise. Choose a tool or workflow that gives you inspectable evidence.
- **A check fails.** Describe one failure: action, expected result, actual
  result. Ask the agent to diagnose only that failure, then return to step 5.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors when setting up your tool.

## What you learned

You scoped the work, controlled permissions, inspected the plan and diff,
challenged a check, and made the final decision. The agent edited; you retained
engineering responsibility.

## Next step

Take the method forward: repeat it on a small test, documentation, or
bug-fix task in a non-production repository, with
[debugging with AI](skills/debugging-with-ai.md) and
[testing with AI](skills/testing-with-ai.md) beside you. If you skipped
the theory, [Understanding coding agents](../../handbook/grow/understanding-agents.md)
explains the plan–act–observe loop and permission model you just used.

Before you point an agent at a real repository — one with secrets, history,
or an instruction file someone else wrote — take the ordered route in
[use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order);
this exercise's least-privilege box is only one of its rungs. To decide
whether an agent is worth keeping for your own work, reuse today's task card
in [how to actually choose a tool](handbook/grow/making-sense-of-benchmarks.md#how-to-actually-choose-a-tool):
the same small tasks, two tools, checks you run yourself.

## Teaching source

This is a tool-neutral practice adaptation of Stanford CS146S's progression
from coding agents and AI IDEs to agent-management patterns, testing/security,
code review, and operations; see [The Modern Software Developer](https://themodernsoftware.dev/).
It also reflects the first Codex Bootcamp session's emphasis on scoping,
context, steering, and reviewing real changes, and its later workflow and
automation sessions: [Codex Bootcamp](https://academy.openai.com/en/public/clubs/builders-etkn1/resources/codex-bootcamp-2026-07-18).
The task card, example, and wording are the hub's own.
