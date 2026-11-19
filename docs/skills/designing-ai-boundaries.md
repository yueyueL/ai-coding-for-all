---
title: "Design the AI boundary"
sidebar_position: 6
description: Decide what should be ordinary code, stored data, a bounded model task, a human decision, or absent from version one—before adding AI complexity.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, architecture]
last_checked: "2026-07-27"
---

An AI assistant can help you write a project without the finished project
calling a model at all. Keep those two ideas separate:

- **AI-assisted development:** a model helps you plan, code, explain, test, or
  review ordinary software.
- **A model-backed product:** the software calls a model while a person uses
  it, so outputs can vary and each use can add latency, cost, and a data
  transfer.

The second is not a more advanced or more impressive version of the first. It
is a design choice with extra failure modes. This skill helps you make that
choice feature by feature instead of putting “AI” in every box.

**Result:** a one-page **AI boundary map** you can place beside a project brief
before anyone writes code. Paper or a notes app is enough.

## The five places a feature can belong

For each job in the brief, choose one home.

| Home | Put it here when… | Example |
| --- | --- | --- |
| **Ordinary code** | The rule is known, repeatable, and should give the same answer for the same input | Add two numbers, validate a date, check a permission |
| **Stored or retrieved data** | The answer is a fact your project owns or can cite; it should be saved or looked up rather than invented | A session count, a timetable, an official public-data record |
| **A bounded model task** | The job benefits from flexible language, perception, or judgment; several outputs may be acceptable; mistakes can be detected or tolerated | Draft a short explanation from already checked facts |
| **A human decision** | Context, consent, values, or consequences make a person responsible for the choice | Approve a refund, publish a post, choose whether to seek medical help |
| **Not in version one** | It does not directly serve the first user story, or its risk and complexity exceed its value | A leaderboard in a personal study tracker |

A database stores state; it does not decide what is true or allowed. A model
suggests; it should not silently become your authorization system. A human
approval is useful only when the person sees enough information to make a real
choice.

## Use the simplest baseline first

Before writing a prompt or choosing a provider, ask:

1. **What visible job is this feature doing?** “Use AI” is an implementation,
   not a user need.
2. **What is the smallest non-model baseline?** A fixed message, a search, a
   form, a rule, or no feature may already solve the job.
3. **What does a model improve?** Name the expected difference: more useful
   wording, coverage of varied inputs, less manual effort—not “it feels
   smarter.”
4. **How will you compare the two?** Use representative cases, a user task, or
   a measurable outcome. Keep the baseline available.

If the model does not beat the baseline enough to justify its variation,
latency, cost, privacy boundary, and maintenance, remove it. That is a
successful experiment, not a failed AI project.

## Draw one narrow model seam

When a model earns a place, put it behind an interface you can point to:

```mermaid
flowchart TD
accTitle: A bounded model-backed feature
accDescr: Validated input enters deterministic code. An optional model produces a suggestion. Deterministic checks accept it or use a fallback. Consequential actions require human approval before ordinary code acts.
    I["Input"] --> V["Validate and minimize<br/>ordinary code"]
    V --> B["Deterministic baseline"]
    V --> M["Optional model<br/>suggestion only"]
    M --> G{"Schema, policy,<br/>and evidence checks"}
    G -- fail or timeout --> B
    G -- pass --> C{"Consequential<br/>action?"}
    B --> O["Visible result"]
    C -- no --> O
    C -- yes --> H["Informed human<br/>approval"]
    H --> A["Authorized action<br/>ordinary code"]
```

This diagram is not saying every app needs all those boxes. It says the model
gets one bounded job. Ordinary code still owns validation, permissions, state
changes, budgets, and the failure path.

For that seam, write down:

- **Input:** the minimum data the model needs, with private fields removed.
- **Task:** one sentence saying what it may produce—not a vague role.
- **Output contract:** structure, length, allowed values, and required
  evidence. Valid JSON proves shape, not truth.
- **Authority:** what the output may influence and what it can never do.
- **Failure path:** timeout, refusal, malformed output, unsafe output, quota
  exhaustion, and provider outage. Prefer a useful baseline or a visible stop
  over unlimited retries.
- **Human checkpoint:** the information a person sees before a consequential
  action, and what happens when they say no.
- **Measurement:** quality, task success, error rate, fallback rate, latency,
  and cost—only the measures that affect this feature.
- **Off switch:** how the project returns to the baseline without a rewrite.

## Where a runtime filter or a code sandbox fits

Two kinds of tool sit around that seam. Neither one draws it for you.

- **A runtime filter** checks what crosses the seam.
  [NVIDIA NeMo Guardrails](/landscape?q=NVIDIA%20NeMo%20Guardrails#landscape-entry-nemo-guardrails)
  adds programmable checks on inputs, outputs, retrieval and tool calls.
  [Presidio](/landscape?q=Presidio#landscape-entry-presidio) detects and
  de-identifies personal data around model calls, though its own docs say
  there is no guarantee it finds all of it. A filter lowers exposure. It does not
  replace narrowing what the model may do, so the **Input** and **Authority**
  lines above still come first.
- **A code sandbox** is for when the model's output is code you will run.
  Run that code somewhere you can throw away, never on the machine that holds
  your keys and data.
  [E2B](/landscape?q=E2B#landscape-entry-e2b) provides hosted, isolated Linux
  sandboxes for agent-generated code, and
  [Daytona](/landscape?q=Daytona#landscape-entry-daytona) hosted container,
  VM and GPU sandboxes that you start and stop from its SDK. Ordinary code
  still decides what the result is allowed to change. Before you rely on one,
  check what it actually permits rather than what it was configured to permit:
  the "then check the box" step of
  [use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order)
  works for any sandbox, and
  [sandbox-probe](/landscape?q=sandbox-probe%20%28ControlPlane%29#landscape-entry-sandbox-probe)
  is the tool it runs from inside.

The [guardrails shelf](/landscape#tools-ai-application-safety-guardrails) and
the [agent sandboxes shelf](/landscape#tools-agent-sandboxes-code-execution)
list the alternatives.

## Copy this AI boundary map

Use one row per feature. Short, specific answers are better than architecture
jargon.

```text
Project and user story:

| Feature or job | Home: code / data / model / human / later | Why |
| --- | --- | --- |
| | | |

Non-model baseline:

If a model is still justified:
- Model's one bounded task:
- Minimum input:
- Output contract:
- What the model can influence:
- What it can never authorize or change:
- Timeout and retry limit:
- Fallback or visible stop:
- Human approval point, if any:
- Representative cases and success measure:
- Cost and latency budget:
- How to turn the model off:

Decision: ship the baseline / run a bounded experiment / omit the feature
Evidence that would change this decision:
```

The last line matters. A decision record should be revisable when evidence
changes, not become a promise to defend.

## Worked example

Take the hub's study-session tracker brief:

> As a student finishing a study session, I want to record one completed
> session, so that I can see today's progress without counting notes.

Its first boundary map looks like this:

| Feature or job | Home | Why |
| --- | --- | --- |
| Add one completed session | Ordinary code | `count + 1` is a known rule |
| Prevent Undo below zero | Ordinary code | The boundary must be identical every time |
| Keep the count after a reload | Stored data—later | Useful, but outside the first brief |
| Explain today's progress in friendly words | Fixed baseline first; bounded model experiment later | Flexible wording may help, but is not needed to count |
| Decide whether the learner should continue studying | Human decision | Energy, health, deadlines, and preference are outside the app's evidence |
| Accounts, sharing, and a leaderboard | Not in version one | They add identity, privacy, and moderation without serving the first story |

The correct first architecture is one HTML file with ordinary code and **no
runtime model call**. An AI can still help write and review it.

Suppose feedback later says that a short reflection would be useful. Start
with the fixed baseline:

> You recorded 3 sessions today. Check your goal, then decide what to do next.

Only then test a model-backed alternative:

```text
Task: Draft one encouraging observation from the checked session count.
Input: {"sessions": 3, "goal": 4} — no name, notes, or account data.
Output: {"message": "..."}; plain text, 1–120 characters.
May influence: the optional sentence shown under the count.
May never: change the count, set the goal, save data, send a notification,
or tell the learner they must continue.
Failure: after 2 seconds, or on invalid output, show the fixed baseline.
Retry: none in the user's request path.
Measure: blind preference and factual-error checks on 20 representative
count/goal pairs; also record fallback rate, response time, and cost.
Off switch: do not call the model; the fixed sentence already works.
```

The count remains trustworthy even when the model is slow, wrong, unavailable,
or removed. That separation is the architecture.

## Practice

1. **Classify before you design.** For a club-event helper, place these jobs in
   the five homes: add an event to a calendar, check that the end time is after
   the start time, summarize a long organizer description, approve public
   publication, save the venue, and add a social feed.

   <details>
   <summary>What you should have noticed</summary>

   The date check and calendar write are ordinary code, with the write gated
   by the user's authorization. The venue is stored data. A summary is a
   plausible bounded model task if a fixed excerpt or human-written summary
   is not enough. Public publication needs an informed human approval. A
   social feed is probably later unless the first user story requires it.
   “The model calls the calendar tool” does not move calendar authorization
   into the model.

   </details>

2. **Force the unhappy path.** Choose one model feature from your own idea.
   Write what the user sees if the model times out, returns the wrong shape,
   contradicts a checked fact, or the free allowance ends. Then turn the model
   off on paper and trace the main user task.

   <details>
   <summary>What you should have noticed</summary>

   A fallback is part of the design, not an error message added later. If the
   entire product becomes unusable when the optional model is off, either the
   model is actually the core product and needs a much stronger reliability
   plan, or the boundary is too wide. Repeating the same failing request
   forever is not a fallback.

   </details>

3. **Make the model earn its place.** Write a non-model baseline, ten
   representative cases, one quality measure, one failure measure, and the
   threshold that would make you keep the model. Decide in advance what result
   would make you remove it.

   <details>
   <summary>What you should have noticed</summary>

   “The demo looked impressive” disappeared as a decision rule. You now have a
   comparison, hard cases, and a removal condition. The baseline may win—and
   keeping it can make the project cheaper, faster, more private, and easier to
   maintain.

   </details>

## Common mistakes

- **Assuming AI-written software must contain an AI feature.** Development-time
  help and runtime architecture are separate choices.
- **Using a model for a known rule.** Arithmetic, schema checks, access
  control, spending limits, and state changes belong in auditable code.
- **Giving the model a whole workflow when one suggestion would do.** Each
  extra step multiplies cost, latency, and possible failure.
- **Calling valid output correct output.** A schema can reject malformed data;
  it cannot prove a claim is factual, fair, or useful.
- **Retrying until something passes.** Bound attempts. Surface a useful
  fallback, a clear stop, or a real human escalation.
- **Logging everything for later.** Prompts, retrieved text, and model outputs
  can contain personal or secret data. Decide what not to collect.
- **Adding a human who can only click Approve.** Show the source, proposed
  action, consequences, and a usable reject path.
- **Choosing a framework before the boundary.** A framework can implement a
  design; it cannot decide whether the model belongs.

## Check yourself

- I can explain the difference between AI-assisted development and a
  model-backed product.
- I classify each feature as code, data, model, human, or later.
- I write and keep a non-model baseline before adding a model call.
- A model has one bounded task, minimum input, and a checked output contract.
- Deterministic code owns permissions, important rules, budgets, and state
  changes.
- Timeouts, bounded retries, fallback, human escalation, and an off switch are
  written before launch.
- I know what evidence would make me keep, change, or remove the model.

## Sources and further study

These free primary sources were checked 2026-07-27:

- [Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml)
  — Google's engineering guide starts with a product that works without
  machine learning, then recommends a simple baseline and separately testable
  infrastructure. The hub's [vetted entry](../learn/external-guides/google-rules-of-machine-learning.md)
  explains where this older ML guidance transfers to LLM apps—and where it
  does not.
- [Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)
  — Anthropic distinguishes fixed workflows from agents, recommends the
  simplest solution that works, and adds complexity only when measured value
  justifies the latency and cost.
- [OWASP LLM06: Excessive Agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)
  — the practical reason authorization stays outside the model: minimize
  functionality, permissions, and autonomy; validate actions in downstream
  systems; require approval for high-impact actions.
- [NIST AI 600-1: Generative AI Profile](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
  — NIST's cross-sector guidance calls for defined system tasks and methods,
  documented knowledge limits and human oversight, and evaluation against
  known ground truth with automated and human methods.
- [AI App Architecture for Startups](https://learn.microsoft.com/en-us/startups/build/ai/ai-app-architecture)
  — Microsoft's current architecture guide makes primary paths, per-dependency
  timeouts, bounded retries, visible failure or human escalation, and fallback
  monitoring part of the orchestration design.

These sources come from a standards body, a security project, and vendors
describing their own engineering practice. They support the method; they do
not prove that one provider, model, or framework is best.

## Next step

Apply the map to a real brief, then
[build the smallest useful slice](../tutorials/projects/build-a-study-session-tracker.md).
If the map gives a model one real job, build the deterministic baseline first;
then [call one model safely](../tutorials/model-backed-apps/call-one-model-safely.md)
to make the boundary, fallback, receipt, and off switch executable. After that,
use [the tiny eval](../tutorials/projects/build-a-tiny-eval.md) to test variable
behavior across cases and runs.
