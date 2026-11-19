---
title: Understanding coding agents
sidebar_position: 4
description: How coding agents work — the plan-act-observe loop, tool use, context management, and why you still set the scope and review the result.
level: advanced
language: English
cost: free
tags: [advanced, free, guides, tools, architecture]
---

In a chat, you usually copy a suggestion and run it yourself. A coding
[agent](start-here/glossary.md#agent) can use tools to inspect a project,
change files, and run checks within the access you grant it. One product
can offer both kinds of interaction.

An **agent** is an AI model wrapped in a loop that can do things: edit files,
run commands, read the output, and try again. The model is still just a text
predictor. The loop around it is what makes it an agent.

## Start with one small task

You do not need to build an agent or connect extra tools to learn to use
one. Begin with a change small enough to explain and check yourself.

- **New to running code?** Try
  [Change code you didn't write](tutorials/basics/change-code-you-didnt-write.md)
  first: about 30 minutes, on a phone or computer, with a no-account route.
  It practices the baseline, change, and check that agent work depends on.
- **Ready to let an agent edit a practice project?** Use
  [Steer a coding agent through one small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
  (45–75 minutes, computer). It is marked **experimental** because its
  individual tool routes still need device walkthroughs. Read this
  chapter's [permission patterns](#permission-levels-how-much-rope-to-give-it)
  and [management checklist](#manage-one-safely) alongside it.
- **Curious about building the mechanism?** Follow
  [Learn to build coding agents](learn/learn-to-build-agents.md), starting
  with the no-model lab before choosing a framework.

The sections below explain the loop first, then tools and permissions.
Harnesses and multiple agents come later; they are optional depth, not
requirements for a first session.

## The loop: plan, act, observe, repeat

```mermaid
flowchart TD
accTitle: A coding agent's plan, act, observe loop
accDescr: You set a scoped task. The agent plans, acts by editing a file or running a command, observes the output, and repeats until done or stuck. It reports, then you review the diff.
    U["You set<br/>the scoped task"] --> P["Plan"]
    subgraph L["Agent loop"]
        direction TB
        P --> A["Act<br/>edit a file or<br/>run a command"]
        A --> O["Observe<br/>read the output"]
        O --> P
    end
    P -->|"done or stuck"| R["Report"]
    R --> V["You review<br/>the diff"]
```

Give an agent a task — "fix this failing test" — and it cycles:

1. **Plan.** The model reasons about what to do next.
2. **Act.** It edits a file, runs a command, or searches the code.
3. **Observe.** It reads what happened: the test output, the error message.
4. **Repeat.** It feeds that result back into the next round of planning.

The model is the reasoning engine; the loop turns reasoning into work. When
the test passes — or the agent decides it is stuck — the loop stops and
reports back to you.

## Tool use, in plain language

How does a text model "run a command"? Through **tool use** (also called
**function calling**). The agent's software gives the model a menu of
actions it may request — "read a file", "run the tests" — each with a name
and expected inputs. Instead of replying in prose, the model writes a small
structured request: *run tests in folder X*. The software executes it and
pastes the result back into the conversation. The model never touches your
computer directly; it asks, and the wrapper acts. That boundary is where
safety controls live.

## Why agents take notes

Every model has a **[context window](start-here/glossary.md#context-window)** — the working memory explained in
[How AI coding models actually work](../understand/how-ai-coding-models-actually-work.md) —
and a long task produces far more output than fits in it. So agents
manage context deliberately: they **summarize** older steps instead of
keeping every line, **take notes** in scratch files they can re-read later,
and **spawn sub-tasks** — smaller agent runs that handle one piece (say,
"find where this function is defined") and return only the answer, not the
whole search. When an agent seems to "forget" an early instruction, a full
context window is usually why. Restating the goal helps.

## MCP in one paragraph

Connecting every agent to every tool used to need custom code for each pair.
The **[Model Context Protocol (MCP)](start-here/glossary.md#mcp-model-context-protocol)** is an open standard that fixes this: a
tool or data source describes itself once, in a common format, and any
MCP-aware agent can use it — your database, your issue tracker, your docs.
Think of it like a standard plug shape. Support varies between products
and versions, so check your tool's documentation. One caution: an MCP
server is software you run, with real access to whatever it connects —
vet the publisher, source, permissions, and configuration the way you would
[vet a package](start-here/glossary.md#package) before plugging it in. Next,
write one yourself in
[MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md),
then choose a maintained one by job in
[MCP servers & registries](tools/mcp-servers/index.md), whose
[caveats](tools/mcp-servers/index.md#evidence-and-important-caveats) cover
how to check a server before you connect it.

## Permission levels: how much rope to give it

Many agents offer controls over what they may do without asking. The
names differ, but these are the useful permission patterns to look for:

- **Plan or read-only mode.** The agent may look and propose, not touch.
  Check what your tool's plan mode actually blocks: Claude Code's blocks
  edits, but where auto mode is available its classifier can approve
  exploring shell commands. Start here for anything unfamiliar. If a
  product lacks a read-only route, do the planning outside the agent before
  granting edit access.
- **Approve each action.** The agent pauses before every file edit or
  command and shows you what it wants to do. This is the sensible default
  for real work. In Codex the nearest setting is `read-only` with
  `on-request` approvals (the `untrusted` policy was retired); in Cursor it is
  Allowlist with an empty list.
- **Reviewed by a machine, not by you.** Added across products during 2026:
  the agent stops asking, and something else judges each action. Claude Code's
  auto mode uses "a separate classifier model [that] reviews actions instead of
  you and blocks the ones it judges unsafe"
  ([security](https://code.claude.com/docs/en/security)); Codex has an
  `approvals_reviewer = "auto_review"` setting that hands eligible approval
  prompts to a reviewer agent
  ([sandboxing](https://learn.chatgpt.com/docs/sandboxing)). Treat this as its
  own setting rather than a safer "approve each action": the prompts disappear,
  so the thing that used to make you look at each command is gone. It is most
  defensible when a sandbox limits what an approved action can reach.
- **Full auto.** The agent runs without asking, and nothing else checks. A
  throwaway branch is not enough on its own: a branch is an undo button for
  tracked files, and the agent standing on it still reads every file in the
  folder, every credential in your shell, and anything the network lets it
  reach. Full auto is reasonable only once you have also limited *reach* — a
  sandbox whose filesystem and network rules you have actually read, or a
  machine holding nothing you would mind losing. Keep the throwaway branch as
  well; it is what gets your work back afterwards. The sandboxes the Hub maps
  are on the
  [agent sandboxes shelf](/landscape#tools-agent-sandboxes-code-execution),
  and whether yours actually refuses what you think it refuses is the "then
  check the box" step of
  [use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order).

The rule of thumb: give an agent the least permission that lets it do the
task, and widen it only as your trust — and your ability to
[verify](../practice/verify-everything.md) — grows.

Think of these levels as an **autonomy dial**, not a ladder you climb
once. Experienced people move the dial constantly: read-only for an
unfamiliar codebase in the morning, approve-each-action for a real fix
at noon, full auto in a sandbox for a throwaway experiment. The dial grew a
fourth setting in 2026, and it is not simply "one notch below full auto" —
it removes the review step by delegating it. The skill is
choosing the setting per task — not reaching "full auto" and staying
there.

## What agents are good for — and what they are not

Agents shine on **well-scoped tasks with verifiable outcomes**: fix this
bug, make these tests pass, rename this function everywhere. Tests are the
key. If the agent can run something that says pass or fail, it can check its
own work instead of guessing. One caution comes with that power: an agent
rewarded for green checkmarks will sometimes get there the wrong way —
weakening a test, deleting it, or special-casing the exact input. When you
review the diff, read the test changes first.

Agents are risky on **vague or destructive tasks**: "clean up the project",
"delete unused stuff", anything touching production data. A confident model
plus real permissions is exactly where mistakes get expensive.

That split is not only intuition. The early field evidence on agents in real
repositories — which tasks they get merged, and what the unmerged ones have in
common — is collected, with its dates and limits, in
[what agents change](handbook/understand/what-the-research-says.md#what-agents-change).

"Well-scoped" has a length dimension as well, and it is the one most often
misread off a chart.
[METR's task-completion time horizons](/landscape?q=METR%20Task-Completion%20Time%20Horizons#landscape-entry-metr-time-horizons)
report the length of task, in human-expert time, that a model finishes at a
given success rate; the figure everyone quotes is the 50% one. METR's own
limitations note says plainly that a 50% horizon of X hours does not mean
tasks under X hours can be handed to an agent. Read it as a difficulty
scale, not as a leash length.

So the division of labor stays clear: you set the scope, the agent does the
loop, you review the result — with the permission levels above as your
guardrails, Git as history for tracked files
([verify everything](../practice/verify-everything.md) explains both the
safety loop and what Git cannot undo), and the wider safety floor from
[security basics for AI coding](../practice/security-basics-for-ai-coding.md).

## You're the manager now

That division of labor is a real shift in your job. You stop typing every
line and start doing what a manager does: set a clear goal, hand over a
well-scoped task, and review what comes back. Moving from author to
reviewer is the actual skill of working with agents — and, like managing
people, it is one you get better at with practice.

The plan-act-observe loop belongs to the agent. You work an outer loop:
set the task, let it run, review the diff. The agent now generates far
faster than you can check, which makes **you the slow step in the outer
loop**. A five-line diff keeps that outer loop quick — read, run, accept.
A five-hundred-line diff quietly breaks it: reviewing it properly takes
longer than making the change yourself, so people skim instead, and
unreviewed code slips through. Keeping the task small is not caution
for its own sake; it is what keeps real verification affordable.

## When a harness loops around the agent

Some systems add a second automated loop outside the plan–act–observe loop:
a queue starts an agent, a harness inspects its result, and the harness resumes
or restarts the task when it decides the work is incomplete. That is not a
longer agent session. It moves the stop decision away from the person who set
the task, so every weak completion signal can drive another round of edits.

Use that pattern first for disposable experiments or mechanically checkable
transformations: a port with shared tests, a benchmark search, or a report that
does not modify lasting code. Keep the invariant, budget, maximum iterations,
and human-owned final review outside the loop. Armin Ronacher's
[account of this emerging harness pattern](https://lucumr.pocoo.org/2026/6/23/the-coming-loop/)
also records its failure mode: repeated local fixes can accumulate into code
that appears more defensive while becoming harder to understand. A judge that
says “continue” is a control signal, not proof that the result is good.

Agents also come in two speeds. Some work for a few seconds while you watch,
approving steps as they go. Others run for many minutes on their own and
report back when they finish. On a phone or a free tier you will almost
always use the watch-while-it-works kind — which is not a limitation to
apologize for. It is the safest place to learn, because you see every step.

To practise this manager role before giving an agent a real task, follow
[Steer a coding agent through one small change](../../tutorials/projects/steer-a-coding-agent-through-a-small-change.md).
It turns the permission rules in this chapter into a task card, plan review,
diff review, and independent check.

To see the loop from the inside, try an open-source agent like
[Cline](tools/editors/cline.md), or build one yourself:
[Build a tiny agent — and attack it](../../tutorials/projects/build-a-tiny-agent.md)
is the whole loop in about a hundred lines, with a fake model and no account,
and the free
[Hugging Face AI Agents Course](learn/courses/ai-assisted-development/hugging-face-ai-agents-course.md)
does it with a real one.

## Several agents at once

A **subagent** is an agent your agent starts. It gets its own context
and its own plan-act-observe loop, then returns a result. That is not
the harness above — a harness restarts one agent — it is another agent.
Earlier this chapter called the same move spawning sub-tasks; feature
lists call it coordinating subagents.

Splitting work helps when the pieces are independent and verifiable:
one run searches while another runs tests, each can check itself, and
you review two small diffs. It multiplies the review burden when the
pieces share files, or when neither has a pass-or-fail check. You were
already the slow step for one agent's diffs. Two loops do not make you
faster at reading them.

Parallel agents editing the same files collide. One route people use is
[Container Use](/landscape?q=Container%20Use#landscape-entry-container-use) — throwaway containers and
git branches so those runs stay off your working tree. Extra tools plug
in through [MCP servers & registries](tools/mcp-servers/index.md); an
extra loop is a subagent. To build this rather than only run it, the
Landscape maps
[agent and application frameworks](/landscape#tools-agent-application-frameworks).

<span id="practice-manage-one-agent-change"></span>

## Manage one safely

The management loop has five moves:

1. **Write the task card before opening the agent.** Include the goal,
   in-scope files, out-of-scope files, acceptance checks — the pass-or-fail
   checks you will run yourself in move 5 — and allowed actions.
   If you cannot fill it in, the task is not ready.
2. **Set the autonomy dial for this task.** Read-only for exploration,
   approve-each-action for real work, and full auto only in a disposable
   sandbox.
3. **Gate on the plan.** Ask for a plan before changes. Reject anything you
   cannot restate, including helpful-looking extra packages or refactors.
4. **Read the diff as the deliverable.** The summary is a claim. Read test
   changes first, then every changed file against the card.
5. **Verify independently.** Run the acceptance checks yourself, then accept,
   reject, or narrow the task.

### Worked example

A task says “fix the failing date test.” The agent plans to update the test's
expected value. Reject that plan: the test is the specification and is out of
scope. Narrow the card to “keep the test unchanged; make the implementation
satisfy it.” A one-line date fix, unchanged tests, and passing neighboring
cases now match the card. The model did not change; the plan gate did.

### Drills

- Complete [Steer a coding agent through one small change](../../tutorials/projects/steer-a-coding-agent-through-a-small-change.md).
  Notice how writing acceptance checks before the session changes what you
  accept afterward.
- In the [brownfield](start-here/glossary.md#brownfield) [agent lab](../../tutorials/projects/agent-practice-on-existing-code.md),
  diagnose the seeded bug before allowing a plan. A disagreement between your
  hypothesis and the plan is a question to resolve, not a reason to defer.
- On a disposable task, set the autonomy dial one level lower than feels
  necessary. Record which approvals you nearly accepted without reading.

Common failures are a goal with no out-of-scope list, a long plan skimmed
instead of restated, a summary read instead of the diff, “tests pass” accepted
without reviewing test changes, and permissions widened when the task should
have been narrowed.

The practice is complete when you can show the task card, chosen permission
level, approved plan, reviewed diff, and independent result.

## Go deeper

Agents move quickly, so this list favors free primary sources. The builders'
accounts are useful but partial; apply the site's
[evidence policy](start-here/how-we-verify.md):

- **[Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)** — Anthropic. The primary-source essay on the difference between workflows and true agents, and the simple composable patterns real coding agents are built from.
- **[Model Context Protocol documentation](https://modelcontextprotocol.io/)** — MCP project. The official docs behind the "standard plug" from this chapter, with free tutorials for building your first server or client. The hub's own hands-on version is [MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md), where you write the server side in plain Node and drive it with the exact messages a real assistant sends.
- **[LLM Powered Autonomous Agents](https://lilianweng.github.io/posts/2023-06-23-agent/)** — Lilian Weng. The classic survey that gave the field its mental model of an agent — an LLM core plus planning, memory, and tool use — with clear diagrams.
- **[Large Language Model Agents (CS294)](https://llmagents-learning.org/f24)** — Dawn Song and Xinyun Chen (UC Berkeley). A full university course with free videos and slides, including a dedicated lecture on agents for software development.

To keep up once this chapter dates, follow people who report agent work on
real code rather than launch notes: [Armin Ronacher](/people#person-armin-ronacher),
whose harness essay is quoted above, and
[Birgitta Böckeler](/people#person-birgitta-bockeler), whose dated memos test
one agent practice at a time. The people who write up attacks on agents are at
the end of [use coding agents safely](learn/use-coding-agents-safely.md#if-you-want-to-go-further-than-practice),
and the people behind SWE-bench are under
[making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md#what-the-common-benchmarks-measure).

**Next in the handbook:** [Making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md)
