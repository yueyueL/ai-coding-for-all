---
title: Hugging Face AI Agents Course
sidebar_position: 15
description: "A free, hands-on course on building AI agents with smolagents, LlamaIndex and LangGraph, ending in a free certificate with no deadline."
level: intermediate
language: English, with complete community translations in Spanish, French and Simplified Chinese; Korean, Russian and Vietnamese partial
language_codes: [en, es, fr, zh-Hans]
cost: free
cost_note: "Free to take; the notebooks' hosted model calls need paid Hugging Face credits unless you run a model locally or use another free API."
access: "Create a free account for the exercises, community features, and certificates. The course is free and self-paced, but its hands-on notebooks call hosted models through Inference Providers, which includes no monthly credits for free accounts; the course's onboarding shows a free local route with Ollama."
source: "https://huggingface.co/learn/agents-course/unit0/introduction"
format: mixed
made_by: product-company
tags: [intermediate, free, courses, tools, community, by-product-company]
maturity: experimental
last_checked: "2026-09-20"
---

The Hugging Face AI Agents Course teaches you to build AI agents — programs
that use a large language model to plan and carry out tasks. It is hands-on
and self-paced, working through open-source frameworks (smolagents,
LlamaIndex, LangGraph) and ending with a final project you can deploy.

## Why it's here

Agents are fast becoming a core part of AI-assisted development, and this is
one of the few structured, practical ways to learn them without paying.
The course calls itself "This free course," says "The certification
process is completely free," and states that "There's no deadline for the
certification process" — an earlier deadline was removed. There is an
active Discord community and a public leaderboard, so you are not
learning alone.

## Good to know

- **Two certificates, both free.** Finishing Unit 1 earns a fundamentals
  certificate; the full completion certificate needs Unit 1 plus one
  use-case assignment plus the final challenge.
- You need a free Hugging Face account — the course lists one as a
  requirement, "to push and load models, agents, and create Spaces."
- It states its own bar as basic Python plus basic knowledge of large
  language models, with a recap of the latter in Unit 1.
- The hands-on notebooks call hosted models through Inference Providers, and
  a free Hugging Face account includes no monthly credit for it: the
  [pricing page](https://huggingface.co/docs/inference-providers/pricing)
  lists Free users' monthly credits as "None", so calls billed through
  Hugging Face need bought credits or PRO, which includes $2.00 a month
  (checked 2026-10-17). Free workarounds exist: the course's onboarding shows
  how to run a model locally with [Ollama](tools/local-models/ollama.md) by
  swapping `InferenceClientModel` for `LiteLLMModel`, or you can use the free
  tier of an external API.
- This field changes quickly, so expect the course material to keep
  evolving — check the site for the current unit list.
- Complete newcomers should still start with a beginner course first;
  "basic Python" here means you can already read and write it.

## Related

- [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely) — the tool-neutral
  discipline this course exercises.
- [Learn to build agents](learn/learn-to-build-agents.md) —
  the collection this course anchors.
- [Free model APIs & trial credit](opportunities/model-apis/index.md) — the
  free-tier workaround for the notebooks' hosted model calls.
