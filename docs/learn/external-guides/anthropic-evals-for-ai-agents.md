---
title: "Demystifying evals for AI agents"
sidebar_position: 20
description: Anthropic's free advanced guide to agent evaluation tasks, trials, graders, transcripts, outcomes, isolation, and long-term suite maintenance.
level: advanced
language: English
cost: free
cost_note: "Free to read; model-graded evals and repeated agent trials are paid API calls."
access: "Read the complete Anthropic Engineering article free in a browser with no account. The method and examples are free; implementing model-based graders or repeated agent trials can consume paid model API usage, so begin with the hub's deterministic tiny-eval lab."
source: "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents"
format: reading
made_by: product-company
tags: [advanced, free, guides, evals, reading, by-product-company, for-developers]
maturity: experimental
last_checked: "2026-07-27"
---

This Anthropic Engineering guide explains how teams design evaluations for
agents that act across many turns, use tools, and change an environment. It
defines the pieces—task, trial, grader, transcript, outcome, agent harness,
evaluation harness, and suite—then follows them from a first dataset through
grader design, isolation, transcript review, regression testing, and ongoing
maintenance.

## Why it's here

The hub's [tiny eval](tutorials/projects/build-a-tiny-eval.md) teaches the
mechanism in one deterministic file. This guide shows what changes when the
thing under test is a real agent:

- the final environment can matter more than the agent's written claim;
- one task needs multiple trials because model behavior varies;
- code-based, model-based, and human graders have different failure modes;
- each trial needs a clean environment so shared state does not inflate or
  depress results;
- transcripts must be read to distinguish an agent failure from a broken
  task, grader, or harness;
- capability suites and regression suites serve different purposes.

The guide spends substantial time on evaluation failure modes rather than
presenting the framework as automatic proof.

## What to take from it

1. Begin with a small set of real failures and requirements, not a generic
   benchmark chosen because it is popular.
2. Write a reference solution or known-good outcome so the task and grader
   prove they can pass.
3. Prefer deterministic outcome checks when possible. Use model judges for
   nuance, then calibrate them against human labels.
4. Grade what the agent produced, not an unnecessarily rigid sequence of
   internal steps.
5. Isolate trials and record the tested harness, model, tools, budget, and
   environment.
6. Choose the metric for the job: pass@k when one success is enough,
   pass^k (all k trials pass) when the agent will run unattended. The
   guide's example: at 75% per trial, three trials all pass only about
   42% of the time.
7. Read passes as well as failures. A passing agent may have exploited a
   grader or skipped the intended challenge.
8. Move solved capability tasks into a regression suite while adding harder
   tasks that still expose room to improve.

## What to question

- Anthropic builds and sells the Claude models, Agent SDK, and Claude Code.
  Its examples and vocabulary naturally reflect those products and internal
  workflows.
- The article describes experience from advanced agent teams. A personal
  project does not need a large harness, hundreds of trials, or a dedicated
  evaluation team.
- Model-based graders multiply inference cost and can share blind spots with
  the system they grade.
- A vendor's internal results are useful operational evidence, not
  independent proof that its product is better.

Use the concepts across providers, and choose a tool only after the evaluation
question is clear.

## A practical reading route

Read the definitions and grader comparison first. Then pause and write one
task from your own project:

```text
Task:
Expected outcome:
Prohibited side effect:
Deterministic grader:
One known-good fixture:
One known-bad fixture:
```

Return to the guide's sections on isolation and transcript review only after
that task exists. This keeps a long advanced article attached to a concrete
artifact.

## Related

- [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) — type the
  mechanism before adopting a framework.
- [Evaluating AI outputs](skills/evaluating-ai-outputs.md) — the transferable
  practice.
- [AI evals & observability tools](tools/evals-observability/index.md) —
  Promptfoo, Inspect AI, Langfuse, and Phoenix compared by job and data
  boundary.
- [Making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md) —
  how harness choices, contamination, and weak tests distort public scores.
