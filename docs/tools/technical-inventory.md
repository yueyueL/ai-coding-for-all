---
title: "Build with AI models: the application stack"
sidebar_label: "AI application stack"
sidebar_position: 12
description: Which layers a first model-backed feature needs, which can wait, and where to start — a model, checks, a small eval, retrieval, frameworks, tools, tracing and hosting — with links to every shelf.
last_checked: "2026-09-24"
---

import HashForward from '@site/src/components/HashForward';

<HashForward prefixes={['#shelf-entry-', '#shelf-group-', '#shelf-filter']} to="/landscape" byRowHome byShelfHome />

This page is for putting a model **inside** software you build: a feature that
calls a model while the product runs. It says which layers a first feature
needs, in the order you add them, and which can wait. If you want an AI tool
that helps you write code, start with [the tool chooser](tools/index.md)
instead.

The page names no products. Each layer links to a page that lists them, with
dated evidence and official links for every entry.

## Short answer

**A first AI feature needs three things: a model you are allowed to call, code
that checks what comes back, and a small eval that tells you whether it
works.** Start with
[Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md).
Its local route through [Ollama](tools/local-models/ollama.md) needs no
provider account, though Ollama's [terms of service](https://ollama.com/terms)
say users must be at least 18 (checked 2026-10-22). Add every other layer only
when the need in the table below appears.

Before any of it, write down the model's one job with an
[AI boundary map](skills/designing-ai-boundaries.md). If ordinary code already
does that job, you need nothing on this page.

## Which layers does my feature need?

Read the table top to bottom: that is the order in which a feature usually
needs them. The first four rows are for every feature. Each later row waits
until its "Add it when" is true.

| Layer | Add it when | You can skip it while | Start with | Browse |
| --- | --- | --- | --- | --- |
| The model's one job | Always, first | — | [AI boundary map](skills/designing-ai-boundaries.md) | — |
| A model and a way to call it | Always | — | [Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md), with local Ollama or a free key | [Free model APIs & trial credit](opportunities/model-apis/index.md) · [Models & where they run](tools/ai-stack/models.md) · [Local & open-weight](tools/local-models/index.md) |
| Checked output | Always: the reply is input to your code | — | The local checks in [Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md) | [Structured-output libraries](tools/ai-stack/building-blocks.md#agent--application-frameworks) |
| A small eval | Before you say it works, and before you change the prompt or the model | You are still getting the first call to run | [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) | [AI evals & observability](tools/evals-observability/index.md) |
| Your own documents | The answer depends on documents the model has not seen | The job needs only the input you pass in | [Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md) — no vector database needed | [Ingestion and retrieval](tools/ai-stack/building-blocks.md#document--web-ingestion) |
| A framework | The feature takes several steps, calls tools or keeps state | One call with a fixed prompt does the job | [Build a tiny agent](tutorials/projects/build-a-tiny-agent.md), to see the loop a framework hides | [Frameworks and visual builders](tools/ai-stack/building-blocks.md#agent--application-frameworks) |
| Tools and actions | The model must call a function, read another system or run code | The model only returns text | [Connect a tool with MCP](tutorials/projects/connect-a-tool-with-mcp.md) | [MCP servers & registries](tools/mcp-servers/index.md) · [Sandboxes](tools/ai-stack/building-blocks.md#agent-sandboxes--code-execution) · [Guardrails](tools/ai-stack/building-blocks.md#ai-application-safety--guardrails) |
| Tracing | Runs fail and you cannot see why | You can still read every run in full | — | [AI evals & observability](tools/evals-observability/index.md) |
| Several providers | You need a fallback, a budget, or one key for many models | One provider does the job | — | [Gateways](tools/ai-stack/models.md#model-gateways--routing) · OpenRouter on [Free model APIs & trial credit](opportunities/model-apis/index.md) |
| Memory across sessions | People come back and the feature must remember them | Each request stands alone | — | [Memory for agents you build](tools/ai-stack/building-blocks.md#agent-memory) |
| Put it online | Someone else has to use it | It runs on your own machine | [Hosting & deployment](tools/hosting-deployment/index.md) | [Databases & sign-in](tools/backend-data/index.md) |
| Change the model itself | An eval shows that prompting plus retrieval is not enough | Always, for a first feature | — | [Train & adapt models](tools/ai-stack/train-and-adapt.md) |

The tutorials in the "Start with" column are marked experimental. Each page
says what was verified (the offline tests, for example) and what still needs a
walkthrough, such as a call to a live provider.

## One request, layer by layer

```mermaid
flowchart LR
accTitle: The path of one model-backed request
accDescr: Your code checks the input, can retrieve evidence, and calls a model through an API, a gateway or a local runtime. The output is checked before it is used; a failed check returns an ordinary fallback. A tool call, when there is one, runs in a sandbox and returns its result to the model.
    I["Input<br/>checked by your code"] --> M["Model call<br/>API, gateway or local runtime"]
    I -.-> R["Evidence<br/>retrieval, optional"]
    R -.-> M
    M --> V{"Output passes<br/>your checks?"}
    V -- yes --> O["Result"]
    V -- no --> F["Fallback<br/>from ordinary code"]
    M -.->|"tool call, optional"| T["Tool<br/>in a sandbox"]
    T -.-> M
```

Tracing records each arrow for one request. An eval sends a whole set of inputs
through the same path and grades what comes out.

## How the layers differ

- **Models** are the trained weights. **Model hubs** are where open models are
  published. The same model can reach you through several of the routes below.
- **Hosted APIs and gateways** run a model for you. An API is one provider; a
  gateway puts several behind one key and adds budgets, logs and fallbacks.
- **Local runtimes** run a downloaded model on your own hardware. The apps for
  local models are front ends to them.
- **Structured-output libraries** turn the reply into data your code can check.
- **Evals** test behaviour across a set of tasks. **Tracing** explains one run.
- **Ingestion** turns documents and web pages into text. **Retrieval** finds
  the right pieces of that text when a request arrives.
- **Frameworks** hold the loop, the tool calls and the state of a feature with
  several steps. **Visual builders** do the same on a canvas.
- **Memory** keeps what an agent learned between sessions. Retrieval searches
  documents you supplied.
- **Sandboxes** limit what generated code or a tool call can reach.
  **Guardrails** check inputs and outputs against rules. **Red-team tools**
  look for the ways those limits and checks fail.
- **Hosting and databases** put the feature online and keep its data.
- **Fine-tuning and training** change the model itself. It is the most
  expensive layer, and the last one to reach for.

## Browse everything

| Page | What it holds |
| --- | --- |
| [Models & where they run](tools/ai-stack/models.md) | Model families and hubs, models built for a language or region, hosted inference platforms and gateways |
| [Local & open-weight](tools/local-models/index.md) | Apps and runtimes for running a model on your own machine |
| [Building blocks for AI applications](tools/ai-stack/building-blocks.md) | Frameworks, visual builders, ingestion, retrieval, memory, sandboxes and guardrails |
| [AI evals & observability](tools/evals-observability/index.md) | Evals, protocol testing, tracing and red-team tools |
| [Train & adapt models](tools/ai-stack/train-and-adapt.md) | ML frameworks and libraries, fine-tuning and training tools |
| [Places to write and run code](tools/ai-stack/write-and-run-code.md) | Editors for phones, browsers and desktops, and notebooks |
| [Hosting & deployment](tools/hosting-deployment/index.md) and [Databases & sign-in](tools/backend-data/index.md) | Where the finished feature runs, and where its data lives |
| [Free model APIs & trial credit](opportunities/model-apis/index.md) | Free keys and quotas for hosted models, in Opportunities |

Every entry on these pages is also on the [Landscape](/landscape), under the
Tools groups "Models & where they run", "Build an AI application", "Train &
adapt models" and "Editors, hosting & databases", where it can be filtered and compared
with everything else.
