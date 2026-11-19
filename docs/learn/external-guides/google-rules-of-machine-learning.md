---
title: "Rules of Machine Learning"
sidebar_position: 21
description: Google's free engineering guide to launching without ML, building a simple baseline, separating model code from infrastructure, and measuring before adding complexity.
level: intermediate
language: English
cost: free
access: "Read the complete Google for Developers guide free in a browser with no account. It teaches engineering decisions rather than a Google Cloud product, and no model, API key, payment, or setup is required."
source: "https://developers.google.com/machine-learning/guides/rules-of-ml"
format: reading
made_by: product-company
tags: [intermediate, free, guides, architecture, reading, by-product-company, for-developers]
maturity: established
last_checked: "2026-08-05"
---

Google's **Rules of Machine Learning** is a practical engineering guide about
when to add a learned model and how to keep the surrounding system
trustworthy. Its most useful opening advice is also easy to skip in an AI
boom: launch a useful product without machine learning when you can, define
metrics, keep the first model simple, and test the infrastructure separately.

## Why it's here

The hub's [Design the AI boundary](skills/designing-ai-boundaries.md) skill
needs an external source that treats “no model yet” as a legitimate
architecture, not as a beginner compromise. This guide does that and then
shows what earns the next step:

- a non-model heuristic supplies baseline behavior and baseline metrics;
- a model is added for a specific prediction job rather than for prestige;
- model-dependent parts are encapsulated so ordinary infrastructure can be
  tested independently;
- evaluation data reflects future use rather than only the data that shaped
  the model;
- product health is measured separately from the number a model optimizes.

Those habits transfer directly to model-backed software: build the plain
version, identify one bounded model seam, compare outcomes, and keep the
surrounding application understandable without the model.

The guide's prose is reusable under CC BY 4.0 and its code samples under Apache
2.0, subject to the page's “except as otherwise noted” carve-out and separate
trademark rules. Keep the two licenses distinct when adapting course material.

## What does not transfer unchanged

- The guide is about traditional machine-learning systems—training data,
  features, objectives, and serving—not specifically about generative models
  or tool-using agents.
- It predates today's prompt injection, retrieval, structured generation,
  model-provider, and agent-permission patterns. Pair it with
  [OWASP's LLM Top 10](./owasp-llm-top-10.md) when a model reads untrusted
  content or can act.
- Google is a vendor with large-scale internal systems and commercial AI
  products. Its operational experience is valuable; it is not an independent
  comparison of providers.
- Forty-three rules are too much for a first personal project. Start with
  Rules 1, 2, 4, and 5, then return when a real problem makes another section
  relevant.
- Google's companion Machine Learning Crash Course is a self-paced browser
  course with videos, visualizations, and Colab exercises. It assumes comfort
  with algebra, graphs, statistics, and preferably Python; the checked page did
  not state price, account, or certificate terms, so verify those rather than
  treating their absence as “free.”
- Gemini API has an unpaid tier, but Google says unpaid-service inputs
  and outputs may be used to improve products and reviewed by humans. Do not
  send confidential, personal, client, or institution-restricted code. Users
  must be 18+ and in a supported territory; some deployed EEA/Swiss/UK clients
  must use paid services.
- Google's PhD Fellowship is a university-nomination route, not a direct student
  application. Region-specific funding and stage rules differ; the 2026 cycle
  is closed, so interested students need their department's internal nomination
  timeline before the next round.

## A practical reading route

Read **Before Machine Learning** and the first five rules. Then make this
small record for one proposed feature:

```text
User-visible job:
Non-model baseline:
Metric that says whether the job improved:
One narrow task a model might do better:
Ordinary code that must remain separately testable:
Evidence required before keeping the model:
```

If you cannot fill the first three lines, adding a model gives you more
machinery without a clear product experiment.

## Related

- [Design the AI boundary](skills/designing-ai-boundaries.md) — the
  newcomer-friendly, generative-AI version with a copyable decision map.
- [The AI-assisted development lifecycle](handbook/understand/the-ai-assisted-development-lifecycle.md)
  — where the boundary decision fits between specification and building.
- [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) — what to add
  once the shipped product really does contain variable model behavior.
- [AI evals & observability](tools/evals-observability/index.md) — tools for
  repeated trials and traces after the task and success measure are clear.
