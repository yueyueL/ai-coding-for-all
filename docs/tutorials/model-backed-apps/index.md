---
title: "Add one model call: overview"
sidebar_position: 1
description: "The missing bridge from an ordinary working project to one bounded runtime model feature: baseline, private server-side call, checked output, visible fallback, receipt, and off switch."
---

AI can help you build ordinary software without appearing inside the finished
product. This optional module is for the moment when a model has earned one
real job **while the product is running**.

It does not start with a framework, chatbot, or autonomous agent. It starts
with a useful deterministic result, places one language task behind a narrow
interface, and makes the failure path executable:

```mermaid
flowchart LR
accTitle: One bounded runtime model call
accDescr: Checked counts produce a deterministic fact and fallback. A minimized copy also goes to an optional model. Local validation either accepts its one short field or returns to the fallback.
    I["Checked input<br/>sessions + goal"] --> F["Fact + baseline<br/>ordinary code"]
    I --> M["Optional model call<br/>one language task"]
    M --> V{"Local checks pass?"}
    V -- yes --> O["Fact + optional<br/>model sentence"]
    V -- no / timeout --> F
    F --> O2["Useful visible result"]
```

The fact never comes from the model. The model cannot change a count, save
data, tell the learner what they must do, or trigger another action.

## Short answer

**Do [call one model safely](./call-one-model-safely.md)** — 60–90 minutes on a
computer with Node.js, and the local [Ollama](tools/local-models/ollama.md) route completes every required
exercise with no provider account; Ollama's terms still set an 18+ minimum
(see the age gate below). Do
[ground one answer in checked evidence](./ground-one-answer-in-evidence.md)
instead only if the model's job depends on your own documents. And if your
[boundary map](skills/designing-ai-boundaries.md) says ordinary code already
solves the job, stop before either — that is the right answer, not a failure.

## Who this is for

Come here after you can run a small Node program and have completed an
[AI boundary map](skills/designing-ai-boundaries.md). If the map says ordinary
code already solves the job, stop there—that is good architecture.

You can practise through any of three access routes:

**Age gate:** GroqCloud and Google AI Studio require hosted-service users to
be at least 18. Ollama's [terms of service](https://ollama.com/terms), which
cover its software as well as its website and APIs, also say "You must be at
least 18 years old to use our services" (checked 2026-10-22). If you cannot
accept a hosted provider's terms, use the local Ollama route; it needs no
provider account and still completes every required exercise in this module.
If you are under 18, skip the live call: the baseline and offline tests in
[call one model safely](./call-one-model-safely.md),
[ground one answer in checked evidence](./ground-one-answer-in-evidence.md)
and [build a tiny eval](tutorials/projects/build-a-tiny-eval.md) need no model.

| Route | Money and account | Data boundary | Best when |
| --- | --- | --- | --- |
| Local Ollama | 18+; free; no account | Stays on your computer in this exercise | Your computer can run a small local model |
| Groq free tier | 18+; free account | Counts cross to Groq | You need a hosted free route and meet its terms |
| Google AI Studio free tier | 18+; free Google account | Counts cross to Google; free-tier content may be used to improve products | It is available where you live, you meet its terms, and the data is non-sensitive |

Free access, model IDs, availability, and data terms change. The maintained
[model API catalog](opportunities/model-apis/index.md) records the current
differences and alternatives. This module does not hide that choice behind
one vendor SDK.

## The route

1. [Call one model safely](./call-one-model-safely.md) — run the baseline and
   ten offline boundary tests, choose local or hosted access, make one real
   call, force the fallback, and turn the feature off again (60–90 minutes).
2. [Ground one answer in checked evidence](./ground-one-answer-in-evidence.md)
   — if the model's job depends on project documents or policies, filter the
   source set, retrieve visible evidence, measure a known miss, abstain on a
   corpus gap, and constrain citations before optional generation
   (75–105 minutes; no model required).
3. [Build a tiny eval](../projects/build-a-tiny-eval.md) — expand one inspected
   result into representative cases, repeated trials, and graders before you
   claim the model is better (60–90 minutes).

## The artifacts you keep

- a dependency-free OpenAI-compatible client small enough to read;
- an example environment file with no secret;
- ten deterministic tests covering success, provider failure, and one seeded
  internal bug that must surface;
- a second eight-test grounding fixture with source, access, freshness,
  retrieval, abstention, injection, fallback, and citation failure cases;
- a six-question retrieval evaluation whose known lexical miss stays visible;
- a privacy and authority boundary you can explain;
- a model-call receipt with outcome, latency, and token counts when the
  provider returns them—but no key, prompt, or output;
- a one-line off switch that returns to the working baseline.

## Move on when

- you can trace input → request → provider response → local validation →
  accepted result or fallback;
- `.env` is ignored and the key exists only in the server-side process;
- a 429, timeout, wrong content type, malformed model JSON, invented count,
  and oversized response do not break the useful result;
- you can show that baseline mode makes zero requests;
- when external knowledge is involved, you can distinguish a source failure,
  retrieval miss, unsupported claim, and provider failure;
- you know what this small example does **not** make production-ready:
  authentication, user quotas, spend controls, abuse handling, monitoring,
  provider-policy review, and task-specific quality evaluation.

This is a bridge, not a universal AI application template. Keep the seam
small enough that you can replace the provider—or remove the model—without
rewriting the product.
