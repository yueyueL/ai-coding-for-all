---
title: "AI evals & observability: overview"
sidebar_position: 1
description: Compare free and open tools for testing model-backed behavior, tracing agent runs, finding regressions, and checking the evaluator itself.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import evaluationShelf from '@generated/materials-index/default/shelf-evaluation.json';
import observabilityShelf from '@generated/materials-index/default/shelf-observability.json';
import redTeamShelf from '@generated/materials-index/default/shelf-ai-red-team-evaluation.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

A unit test checks deterministic code: given this input, did the function
return that output? An **eval** checks model-backed behavior across a set of
tasks and repeated runs. **Observability** records what happened inside one
run—model calls, retrieved context, tool calls, latency, cost, and errors—so a
failed score can become an explanation rather than a mystery.

## Short answer

**Do not start with a tool on this page — build the hub's
[tiny eval](tutorials/projects/build-a-tiny-eval.md) first**, where the whole
evaluation mechanism fits in one file and needs no account.

<GuidedToolsTable />

## Before you choose a tool

When one file is no
longer enough, choose an evaluation runner when the question is *did behavior
pass across these tasks?* Choose an observability system when the question is
*why did this run fail?* Language, configuration format, data boundary, and
whether you need self-hosting decide the route. A small project usually needs
one system, not a stack of them.

These are related jobs, not synonyms:

1. **A task set** says which situations matter.
2. **Graders** check the outcome, scope, safety, or quality of each trial.
3. **Repeated trials** expose variation that one successful run hides.
4. **Traces** show where a failed trial went wrong.
5. **Production feedback** supplies new failures for the task set.

```mermaid
flowchart TD
accTitle: The evaluation and production-learning loop
accDescr: A task set drives repeated trials and graders. Failures lead to trace inspection and human triage, which produces new regression tasks. Redacted production feedback also enters triage, while known-good and known-bad fixtures test the grader itself.
    T["Task set"] --> R["Repeated trials"] --> G["Graders"] --> F["Failures"]
    F --> X["Trace inspection"] --> H["Human triage"] --> N["New regression tasks"] --> T
    P["Redacted production feedback"] --> H
    K["Known-good and<br/>known-bad fixtures"] -->|"check the grader"| G
```

Do not begin with a platform. If you have never crossed the runtime model
boundary, first [Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md)
to make input minimization, timeout, response limits, local validation,
fallback, receipt, and off switch concrete. Then complete
[Build a tiny eval](tutorials/projects/build-a-tiny-eval.md), where the
evaluation mechanism fits in one file. A framework can schedule trials, store
traces, and draw charts. It cannot decide what success means for your users,
prove that a grader is fair, or notice that your task set avoids the hard
cases.

Make the output inspectable before making the evaluation elaborate. Hamel
Husain's practitioner guide, [AI Evals](https://hamel.dev/notes/llm/evals/),
starts with reviewing failures and treats evaluator validation as a separate
job; his product-design examples show why visible evidence and intermediate
work are easier for both users and evals to check.

If the application retrieves documents, add
[Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
before judging prose. Measure whether the relevant chunk appeared, whether
missing evidence caused abstention, and whether access or stale records crossed
the boundary. A generation grader cannot repair evidence the retriever never
supplied.

## Which question are you asking?

Evaluation asks whether behaviour passed across a set of tasks; observability
asks why one run failed; red-team tools ask how an attacker could make it fail.
Each shelf splits again by the job. Counts are live.

### Evaluation

<ShelfRoutes data={evaluationShelf} />

### Observability

<ShelfRoutes data={observabilityShelf} />

### Red-team & vulnerability evaluation

<ShelfRoutes data={redTeamShelf} />

## Choose by the job

| If you need to… | Start with | Why |
| --- | --- | --- |
| compare prompts, models, or APIs from a small project | Configuration-first evaluation runner | A direct route from a task matrix to repeated trials, graders, and red-team checks |
| write structured model or coding-agent evaluations in code | Code-first evaluation framework | Explicit tasks, solvers, scorers, logs, providers, and execution sandboxes |
| trace a team application and turn production examples into datasets | Tracing and evaluation platform | Feedback, datasets, experiments, retention controls, and online/offline scoring |
| inspect an application locally before adding shared infrastructure | Local observability server | OpenTelemetry traces, datasets, experiments, and a visible self-hosting boundary |

There is overlap. Evaluation runners begin with tasks you define.
Observability systems begin by recording application runs, then help turn
selected runs into datasets and evaluations. Compare the concrete entries on
the complete shelves below only after choosing which of those jobs comes
first.

## The smallest useful progression

Use the least machinery that answers the next question.

| Stage | Question | Evidence |
| --- | --- | --- |
| One deterministic check | Does the ordinary code work? | A test that you have watched fail and pass |
| Small offline eval | Does the model-backed behavior work on representative cases? | Tasks, graders, model/configuration, and repeated results |
| Trace inspection | Why did this trial pass or fail? | The prompt, model, tools, intermediate steps, outcome, latency, and cost |
| Regression gate | Did a prompt, model, tool, or code change make known behavior worse? | Same suite before and after, with failure examples reviewed |
| Production learning loop | Which real failures should become tomorrow's tests? | Redacted traces, user feedback, triage labels, and new regression tasks |

Do not jump from a three-example prototype to “continuous monitoring.” If
there is no written success criterion and no known-bad fixture, a dashboard
only makes an untested judgment look official.

## Cost and data boundaries

The frameworks have a free route. The work they cause may not.

- **Model calls multiply.** Twenty tasks, three trials, and a separate
  model-based grader can mean far more than sixty calls. Begin with
  deterministic graders and a small suite; record an explicit run budget.
- **Tracing captures the sensitive part.** Prompts, outputs, retrieved
  documents, tool arguments, user identifiers, and errors can all enter a
  trace. Redact before transmission, not after a dashboard receives it.
- **Local is not the same as offline.** A locally installed runner still sends
  data to whichever model provider or hosted grader you configure. Telemetry,
  sharing, and update checks can be separate network paths.
- **Self-hosted is an operations decision.** It gives you control over
  storage and network boundaries, and makes you responsible for access
  control, upgrades, backups, retention, and deletion.
- **An evaluator is another fallible system.** Model-based graders need
  calibration against human judgments. Code graders need known-good and
  known-bad fixtures. Read failed and successful traces rather than trusting
  an aggregate score alone.

For methods before products, compare the practitioner workflow above with
[Demystifying evals for AI agents](learn/external-guides/anthropic-evals-for-ai-agents.md).
The latter is a vendor source and says so on its entry; both are starting
points to test against your own task, traces, and domain judgments.

## A safe first evaluation

1. Use ten synthetic tasks with no private user data.
2. Write the expected outcome and one prohibited side effect for each.
3. Prefer code-based checks where the outcome is objective.
4. Add one known-good and one known-bad result to test the grader.
5. Run the same configuration more than once and save its exact model,
   prompt, tool permissions, and budget.
6. Read at least one pass and one failure end to end.
7. Keep logs, trace databases, API keys, and exported datasets out of Git.

When code execution or tools are part of an eval, isolation is not optional.
Use a disposable environment and a sandbox documented by the runner. “The
model only has a test task” does not limit what a shell tool can reach.

## The complete shelf

<ShelfLandscape
  data={[
    evaluationShelf,
    observabilityShelf,
    redTeamShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## What these tools do not prove

- A high pass rate does not prove the task set represents real use.
- A trace explains recorded events; it does not expose hidden model state.
- An LLM judge agreeing with your preferred answer is not independent truth.
- A red-team scan covers named attacks, not every way an agent can cause harm.
- A framework comparison is not a model comparison unless prompts, tools,
  budgets, retries, and graders are held constant.

The transferable skill is in
[Evaluating AI outputs](skills/evaluating-ai-outputs.md). The tools on this
page make that discipline repeatable; they do not replace it.

The parts these tools check (frameworks, retrieval, memory, sandboxes and
guardrails) are on [Building blocks for AI applications](tools/ai-stack/building-blocks.md).
The [AI application stack](tools/technical-inventory.md) says in which order a
feature needs them.
