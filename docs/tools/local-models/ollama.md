---
title: Ollama
sidebar_position: 2
description: "A free runtime to run and chat with open-weight models on your own computer, with no account for local use and an optional local-only mode."
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "Local model execution needs no account, API key, or subscription; install on macOS 14+, Windows 10 22H2+, or Linux, pull an open-weight model, and Ollama serves its unauthenticated local API on 127.0.0.1:11434 by default. Cloud models need sign-in and are optional; on the $0 Pay as you go plan every cloud model is billed per token, and Pro ($20 a month) includes $60 of usage credits. Ollama's terms of service, which cover its website, software and APIs, say users must be at least 18 (checked 2026-10-22)."
source: "https://ollama.com/"
tags: [intermediate, free, tools, low-bandwidth, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
last_checked: "2026-10-22"
---

Ollama runs open-weight models on your own computer. You install it on macOS,
Windows, or Linux, download a model, and then chat or code with it locally,
with no subscription or account. Ollama also offers cloud models, whose names
end in `cloud`, such as `gemma4:cloud` or `gpt-oss:120b-cloud`; choose a
downloaded model without that ending when locality matters.

## Start with one local response

**New to local models?** Use [Run your first local coding model](tutorials/setup/ollama-first-local-model.md)
before connecting an editor or agent. It starts with a deliberately small
398 MB download, asks a question with a checkable answer, and records which
model is installed. Allow **25–60 minutes on a supported computer**; this is
the tutorial's estimate, mostly download time, and the walkthrough remains
**experimental** rather than a completed cross-platform test.

After that response works, use the
[model-picking guide](tools/local-models/choosing-an-open-coding-model.md) to
choose a more capable model your hardware can run. You do not need a cloud
account, a coding agent or a large download to prove the local setup.

## Why it's here

Subscription costs and metered API bills are one of the biggest barriers to
using AI tools. Ollama removes them: after a one-time model download,
the downloaded model runs locally at no cost, even with no internet connection.
It serves its own local API and provides an OpenAI-compatibility endpoint for
tools that need that format.

## How to access it

1. **Local use (free, unlimited):** download the installer for macOS or
   Windows, or use the official Linux install script, then pull an
   open-weight model. No account or card needed. This never expires.
2. **Wire it into other tools:** Ollama automatically serves a local API on
   `127.0.0.1:11434`; it also documents OpenAI-compatible endpoints for tools
   that expect them.

## Free and affordable access

- **Local (free):** the whole point — unlimited, offline, no account. The
  pricing page lists the base tier at "$0" and says "Running models on your own
  hardware is always unlimited" (checked 2026-10-22).
- **Optional cloud:** cloud-suffixed models run on Ollama's service and require
  sign-in. The [pricing page](https://ollama.com/pricing) calls the $0 tier
  "Pay as you go" and says "Pay per token for every cloud model", so cloud use
  is billed from the first request. Pro is "$20 / mo. or $200/yr billed
  annually" with "$60 of usage credits per month" (checked 2026-11-12).
  Plans, capacity, and prices can change; none is required for local
  execution.
- **Age:** the code is MIT-licensed, but Ollama's
  [terms of service](https://ollama.com/terms) cover its "website, software,
  APIs, and related services" and say "You must be at least 18 years old to
  use our services" (checked 2026-10-22).

## Which model should I pull?

"Pull an open-weight model" is vague, and quality varies a lot, so start
from your RAM. Note: Ollama's own README and FAQ no longer publish
a per-size RAM rule of thumb (checked 2026-10-22), so the tiers below are our
guidance, cross-checked against what other runners still publish — the
[LM Studio](./lm-studio.md) and [Jan](./jan.md) entries carry those figures:

- **Around 8GB of RAM:** a small coding-focused model — useful for
  explanations, small scripts, and everyday help.
- **16GB of RAM:** a mid-size model, noticeably stronger on multi-step
  coding tasks.
- **24–32GB of RAM (or a gaming GPU):** a larger model handles more
  complex, multi-step tasks.

For a dated, verified shortlist matched to your hardware — exact pull
commands, download sizes, and license notes — see
[choosing an open coding model](tools/local-models/choosing-an-open-coding-model.md).
To browse yourself, open the
[Ollama model library](https://ollama.com/library) and prefer recent models
with "coder" or "code" in the name. If an answer seems weak, check the prompt
and compare a more capable model only if your memory and download budget
allow it. Model
files can be tens or hundreds of gigabytes, so disk space matters as much
as RAM.

## What to learn next

| Your next job | Use this route | Check before continuing |
| --- | --- | --- |
| Make the first download and offline response work | [Hub first-session walkthrough](tutorials/setup/ollama-first-local-model.md) | Experimental status, supported computer and free disk space |
| Work through a fuller local-model curriculum | [Handy Ollama](learn/courses/index.md#shelf-entry-handy-ollama) | Chinese lessons; current notebook and dependency instructions |
| Study local LLMs and build an application | [Freiburg's local-LLM course](learn/courses/index.md#shelf-entry-freiburg-lokale-llms-und-anwendungen) | German material; later fine-tuning and project requirements |
| Connect your existing editor or agent | [Ollama integrations](https://docs.ollama.com/integrations) | Model capability, allocated context, memory and the tool's permissions |

The curriculum links open the existing Hub cards, which retain their source,
language, cost and prerequisite evidence. For a graphical chat app, compare
[LM Studio](./lm-studio.md); for the whole offline workflow, follow
[Private and local](learn/collections/private-and-local.md).

### Context is a memory choice

A short chat working does not prove an agent's larger request will fit.
Ollama's [context guide](https://docs.ollama.com/context-length) describes
memory-dependent defaults and shows `ollama ps` to inspect allocated context
and CPU/GPU placement. Increasing context increases memory use. Check the
integration's requirement and your actual allocation before increasing it
(source checked 2026-10-22).

## Good to know

- Model downloads range from hundreds of megabytes to tens of gigabytes. Plan
  for that on a slow connection. A downloaded local model can run offline.
- These are **open-weight** models: free to download and run, though most
  don't publish their training data — see the
  [glossary](start-here/glossary.md) on how that differs from open source.
- The local API has no authentication and binds to `127.0.0.1` by default. Do
  not change its bind address, forward port `11434`, or create a tunnel unless
  you understand and add an authentication boundary.
- Ollama says it does not see prompts or data when a model runs locally. To
  disable cloud models and web search completely, use its documented
  `disable_ollama_cloud` setting or `OLLAMA_NO_CLOUD=1`, then restart Ollama.
- Local models are not as capable as the largest cloud models. For learning
  and everyday coding help, they are often good enough.

## Lower-risk starter configuration

- Match the model to your RAM: about 8GB fits a small coding model, 16GB a
  mid-size one, 24–32GB a larger one. A model that overflows memory swaps to
  disk and crawls.
- A weak answer can reflect the model, prompt, missing context or the task.
  Check it against a known result before deciding whether a larger download
  is worthwhile.
- Start small: the smallest pick that fits still helps with explanations and
  short scripts, and it downloads faster on a slow connection.
- Do not expose the local API to a network without adding authentication — it
  has none by default.

## Related

- First session: [Run a small local model](tutorials/setup/ollama-first-local-model.md)
- [Local & open-weight overview](tools/local-models/index.md)
- [Understanding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Model APIs and free access routes](opportunities/model-apis/index.md)
