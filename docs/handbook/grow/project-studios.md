---
title: "Run a project studio"
sidebar_position: 2
description: "A project-first way to learn or teach AI-assisted software development: one real problem, small evidence-bearing steps, and a reflection that makes the learning visible."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, careers]
---

AI-assisted development is not a new programming language that people can
learn by reading a manual. It is a way of working: deciding what matters,
giving a tool enough context, inspecting its work, and being accountable for
what ships. The best way to learn that is a **project studio**.

A studio can be one person with a browser, a student group, a club, or a
university class. Everyone works on a small real problem. The result is not
just an app. It is a short chain of evidence showing how the app was chosen,
built, checked, and improved. (Running this for a class or club? The
[educator kit](./teach-with-this-site.md) adds the week-by-week plan,
grading, policy, and device logistics around this method.)

## The studio loop

```mermaid
flowchart TD
accTitle: The studio loop
accDescr: Observe a real need, write a brief, map what belongs in code, data, a model, human judgment, or later, build one reviewable slice, collect evidence, explain and reflect, then observe again.
    N[Observe a real need] --> B[Write a project brief]
    B --> M[Map the AI boundary]
    M --> S[Build one reviewable slice]
    S --> E[Collect evidence: run, test, review]
    E --> R[Explain and reflect]
    R --> N
```

Each arrow is a learning outcome. A learner who can only produce the middle
box has learned to generate code. A learner who can move around the whole loop
is beginning to practice software engineering.

## Keep one shared project spine

Do not teach prompting, agents, testing, Git, security, and deployment as
unrelated tool demonstrations. Let one modest project carry the ideas from
start to finish:

1. **Need.** Observe a problem yourself or speak with the people who have it.
   Do not invent evidence and do not treat an LLM role-play as customer
   research.
2. **Brief.** Turn the problem into a user story, acceptance criteria,
   boundaries, and a small risk note. Start with
   [a project brief](../../tutorials/projects/write-a-project-brief.md).
3. **Boundary.** Put each feature in ordinary code, stored data, a bounded
   model task, a human decision, or later. Keep a non-model baseline and write
   the failure path before choosing a framework. Use
   [Design the AI boundary](../../skills/designing-ai-boundaries.md).
4. **Build.** Ask for a plan, then make one visible, reversible slice at a
   time. A one-file page is enough at first.
5. **Evidence.** Check the running behavior against the acceptance criteria.
   Review the change and, where practical, run a test that you have seen fail.
6. **Reflection.** Explain what the tool did, what you decided, what failed,
   and what you would change in the brief next time.

The same project can become more technical as learners grow: a front end can
receive a mocked API; later it can receive a real backend, automated tests,
continuous integration, deployment, and a postmortem. Do not add those parts
until the project actually needs them.

## Offer four entry points, not one prerequisite ladder

People arrive with very different devices, confidence, and programming
experience. Give them a common method with different-sized work.

| Studio | Suitable starting point | Core activity | Evidence of learning | Useful stretch |
| --- | --- | --- | --- | --- |
| **Explorer** | Phone or shared device; no coding experience | Describe and improve a one-page site | A visible page and one thing the learner can explain | Replace invented content with real material |
| **Builder** | New coder with a browser | Turn a need into a brief, then build and manually test a small feature | Brief, test table, and reflection | Add an accessibility or edge-case check |
| **Maintainer** | Learner who can read and run code | Change one behavior in an existing small project | Before/after change, regression check, and commit | Ask for and judge an AI code review |
| **Operator** | Developer with a safe local repository | Steer an agent through a bounded task | Task card, reviewed diff, commands/tests run, and decision log | Add CI, a security review, or a deployment runbook |

The first two are legitimate destinations, not watered-down versions of the
last two. A newcomer should not need a paid agent, a fast laptop, or an
existing repository to learn product judgement and verification. Conversely,
a working developer should not be asked to repeat HTML syntax before learning
how to specify, constrain, and review agent work.

## A repeatable 75-minute session

Use this shape for a class, a meetup, or a focused solo session. For a longer
project, repeat the middle four steps rather than making each session longer.

| Time | Move | Learner output | Facilitator or peer role |
| --- | --- | --- | --- |
| 0–10 min | Show the problem and predict a failure | One prediction or question | Make the success criterion concrete; do not demo the answer first |
| 10–20 min | Make the next artifact | A user story, plan, test case, or task card | Ask “how will we know?” before accepting an answer |
| 20–45 min | Build in pairs or independently | One small, runnable slice | Circulate on scope and evidence, not on prompt wording alone |
| 45–55 min | Check and deliberately challenge it | Recorded pass/fail results | Ask learners to show what would make a check fail |
| 55–65 min | Explain or peer-review | A two-minute teach-back or review note | Rotate roles: driver, skeptic, note-taker, reviewer |
| 65–75 min | Reflect and choose the next slice | A short decision log | Surface mistakes as information for the next iteration |

For asynchronous learners, make the same rhythm explicit on the page:
**result first**, then a time/device/cost label, numbered steps, expected
evidence, recovery guidance, and one reflection. A comment thread, a study
partner, or a voice note can replace the live teach-back.

## Make AI use visible without making it the assignment

Ask learners to retain only the AI interaction that matters: the prompt or
task card, the important response, the change made, and the evidence used to
accept or reject it. The purpose is not surveillance. It lets a learner and a
reviewer reconstruct the decision when the result is surprising.

Three practices are especially effective:

- **Human first, AI second.** Draft the problem, value proposition, or test
  expectation before asking the tool. Compare the two and explain the
  difference. This keeps the learner's judgement in the loop.
- **Change one thing.** A narrow request produces a diff and a behavior that
  can be checked. “Improve the project” produces neither.
- **Teach it back with the chat closed.** If a learner cannot explain the
  goal, the important files, and the evidence, the task is too large or the
  AI did too much of the thinking.

## Assess decisions, not prompt theatrics

The fastest prompt or prettiest demo is a weak measure of engineering skill.
Use a small rubric that rewards what will still matter when tools change.

| Question | Beginning evidence | Strong evidence |
| --- | --- | --- |
| Is the problem grounded? | A feature list | A specific user/problem observation and a clear non-goal |
| Is the work scoped? | “Build an app” | A bounded story or task with acceptance criteria and constraints |
| Was the AI steered? | One unexamined generation | A plan, small changes, and documented human decisions |
| Was the result checked? | “It looked right once” | Behavioural checks, edge cases, and a review of the change |
| Does the learner understand it? | Repeats tool output | Explains the trade-off, a failure, and the next action in their own words |

For teams, require every person to own a small artifact or review, then rotate
the person typing, the person recording evidence, and the person challenging
assumptions. This prevents one confident “prompt driver” from doing all the
learning.

## Raise the safety bar as power increases

The studio must get stricter when a tool can edit files, run commands, reach
the web, or deploy. Start agents in plan/read-only mode. Keep secrets and
production systems out of learning exercises. Require approval for commands
and review the diff before merge. The [agent tutorial](../../tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
and [security basics](../practice/security-basics-for-ai-coding.md) give a
concrete version of that rule.

## Teaching sources

This design is the hub's own synthesis of several public courses:

- CMU's [AI Tools for Software Development](https://ai-developer-tools.github.io/)
  moves one team project through requirements, development specifications,
  front end, backend, testing, deployment, and postmortem while combining
  activities, discussion, and reflection.
- Stanford's [CS146S: The Modern Software Developer](https://themodernsoftware.dev/)
  progresses from LLMs and prompting through agents, AI IDEs, testing,
  security, review, end-to-end building, and post-deployment operation.
- The [OpenAI Codex Bootcamp](https://academy.openai.com/en/public/clubs/builders-etkn1/resources/codex-bootcamp-2026-07-18)
  separates individual agentic coding, repeatable team workflow, and advanced
  automation rather than treating them as one skill.
- [Anthropic Academy](https://anthropic.skilljar.com/) offers distinct
  foundations, coding, platform, skills, and subagent routes; the separation
  supports role- and experience-aware entry points.
- Berkeley's [Advanced LLM Agents MOOC](https://agenticai-learning.org/sp25)
  combines short quizzes, labs, a project, and optional completion tiers,
  which inspired the multiple valid exits above.

These sources are teaching inspiration, not required tools or endorsements.
The examples, structure, and wording in this handbook are original to the
hub.

**Next:** Make the first artifact: [turn a real need into a project brief](../../tutorials/projects/write-a-project-brief.md).
