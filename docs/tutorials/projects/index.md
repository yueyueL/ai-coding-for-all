---
title: "Build a project: overview"
sidebar_position: 1
description: Complete, small, real projects — the step where separate skills become the actual experience of building software with AI.
---

Tutorials teach single actions; projects connect them into the real
thing. Each project tutorial here produces something you could show
another person, and each web project includes an accessibility check in
its definition of done — "works for everyone" is part of "works."

Two habits carry every project here, and both come straight from how
serious courses teach building with AI: [plan before you
build](skills/plan-before-you-build.md) — a few lines of what you want
before you prompt — and the willingness to [change code you didn't
write](tutorials/basics/change-code-you-didnt-write.md), since real
projects always start from something that already exists.

## Short answer

**Exploring personal bots such as Muse or Grok Bot?** Try
[Give a personal bot one checkable task](./give-a-personal-bot-a-checkable-task.md)
as a 25–35 minute optional activity. Review a project checklist against supplied
notes; a complete worked route needs no account or paid plan.

**Build the
[study-session tracker](./build-a-study-session-tracker.md)** — 60–90 minutes,
phone or computer, no framework, database, paid service, or powerful machine.
It ships with a complete specification and five acceptance criteria, so you do
not have to invent a project first, and it is what the
[Share & advance track](tutorials/share/index.md) turns into public proof. Write
[your own brief](./write-a-project-brief.md) first only if you already have a
real problem you want to solve — the build tutorial itself recommends doing the
tracker before your own project, and the studio sequence below reads best in
that order too.

## Use the project-studio sequence

The projects are deliberately ordered as a lightweight studio. You can stop
after any step with a complete, valuable outcome; the next step adds a new
kind of engineering responsibility.

1. [Turn a real need into a project brief](./write-a-project-brief.md) —
   research a small problem, state what version one must and must not do, and
   decide how to recognize success. No code or computer required.
2. [Design the AI boundary](../../skills/designing-ai-boundaries.md) —
   place each feature in ordinary code, stored data, a bounded model task, a
   human decision, or later. Keep a non-model baseline and failure path. The
   supplied tracker correctly needs no runtime model.
3. [Build a small project from a testable spec](./build-a-study-session-tracker.md)
   — make one visible feature in reviewable slices, check it from the brief,
   and prove one check can fail. Suitable for newcomers; no framework,
   database, paid service, or powerful computer required.

Not sure what "done" looks like? [Example: a finished evidence
packet](./example-evidence-packet.md) shows one complete, honest packet
for studio step 3 — including a recorded failure and a rejected AI change.

4. [Automate a boring file task safely](tutorials/projects/automate-a-boring-file-task.md) —
   repeat the same brief → plan → build → verify method on a different shape
   of software: a Python command-line tool with real filesystem side effects.
   It works only in a marked practice folder, previews by default, rejects
   collisions, and includes executable tests. This is an optional second
   project, not a prerequisite for sharing the tracker.

Once a project is built and checked, the natural next move is to make it
public in the [Share & advance track](tutorials/share/index.md) — the
route the [guided path](start-here/paths/the-full-path.md) follows.

If your boundary map gave a model one justified runtime job, take the optional
[Add one model call](../model-backed-apps/index.md) branch after the ordinary
project works. It turns the map's baseline, minimized input, output contract,
fallback, receipt, and off switch into executable code before you reach for an
agent framework.

## Go further with an agent (optional, computer lane)

With a built project and a computer, [steer a coding agent through one
small change](./steer-a-coding-agent-through-a-small-change.md) applies the
same discipline — task card, plan, small diff, independent review — to an
agent instead of a chat: the standard way a professional makes a bounded
change in code that already exists. It extends the studio; it is not a
gate on it, and the guided path reaches Share without it.

Already comfortable? Four more optional labs go deeper: the
[brownfield agent lab](./agent-practice-on-existing-code.md) supplies a
three-file fixture with a failing check suite and a seeded regression
risk — no need to source your own practice repository —
[build a tiny agent — and attack it](./build-a-tiny-agent.md) has you
construct the agent machinery itself (loop, tools, permissions), then
prompt-inject your own creation and harden it twice,
[build a tiny eval](./build-a-tiny-eval.md) turns that agent's
one-off verification into a ten-task graded suite with scope checks
and repeated trials, and
[MCP: give your AI tool one new ability](./connect-a-tool-with-mcp.md)
has you build the server side of the Model Context Protocol in plain
Node — one tool, real JSON-RPC — and drive it with the exact messages a
real assistant sends.

The agent and eval labs use a fake deterministic model so everyone can inspect
the machinery without an account. If you need to see the separate network
boundary first, complete
[Call one model safely](../model-backed-apps/call-one-model-safely.md); do not
paste a provider call into the agent loop until its timeout, validation,
fallback, cost, and privacy behavior are already visible.

The [project-studio guide](../../handbook/grow/project-studios.md) explains
how learners, clubs, and educators can repeat this sequence with a shared
project while offering different entry points for different devices and
experience levels.

The projects above assume the [first steps](tutorials/first-steps/your-first-conversation-with-an-ai.md)
but let you choose any browser chat route you can access. Some projects
require a [set-up tool](../setup/index.md). When you finish one, the
[Share & advance track](../share/index.md) turns it into public proof.
