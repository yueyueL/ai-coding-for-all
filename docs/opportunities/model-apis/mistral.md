---
title: Mistral (La Plateforme)
sidebar_position: 3
description: "A European model API, paid per token from prepaid credits. Free mode lets new accounts try Vibe and Studio, but API keys need billing and pay-as-you-go."
level: intermediate
language: English (prompts work in many languages)
cost: paid
cost_source: "https://docs.mistral.ai/admin/billing-usage/usage-limits"
access: "Sign in at console.mistral.ai. Free mode, the default for new accounts, includes a monthly budget for trying Vibe and Studio but no API access; creating API keys and calling the API need billing activation, pay-as-you-go and prepaid credits."
source: "https://docs.mistral.ai/getting-started/quickstarts/studio/activate-and-generate-api-key"
tags: [intermediate, paid, credits, tools, ai-free-tier, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "Terms vary between the EU and the rest of the world"
access_region_source: "https://legal.mistral.ai/terms"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-07-29"
---

Mistral's developer platform (branded La Plateforme / Mistral Studio) lets
your own code call Mistral's AI models through an API key. It runs a range
of models from smaller and faster to frontier-class, plus code, document,
and embedding endpoints.

## Why it's here

Its free tier is enabled by default within published rate limits. That makes it
one of the few frontier-lab APIs a budget-constrained
learner can start building against at zero cost, from a European,
open-weight-friendly provider.

## How to get it

1. Sign in or create an account at [console.mistral.ai](https://console.mistral.ai).
2. Open **API Keys**, create a key, and copy it (the full key shows once).
3. The free tier works immediately within its rate limits.

## Free and affordable access

- The default **free mode** lets you make real calls for evaluation and
  prototyping — the docs describe it as operating "with limited usage and
  rate limits." It is a rate-limited tier, not a dollar credit.
- Exact free rate-limit numbers are not published on the quickstart page —
  they show per-account in the console limits page, so verify yours after
  signing up.
- Beyond free is pay-as-you-go per token. At our 2026-07-25 check the
  [API pricing page](https://mistral.ai/pricing/api) listed a mid-range
  model at "$1.5" per million input tokens and "$7.5" per million output,
  with "Batch processing -50%" and "Cached input tokens -90% on input
  token" — so the cheap paths are batching and caching, in that order.

## Good to know

- Mistral's Legal Center separates consumer terms for the EU from terms for
  the rest of the world (checked 2026-07-29). Read the terms for your region
  before relying on availability.
- **Training use is on by default for Free, Pro, and Education accounts unless
  you opt out.** Re-read at our 2026-07-28 check: Mistral's current
  [data-use help page](https://help.mistral.ai/en/articles/347617-do-you-use-my-user-data-to-train-your-artificial-intelligence-models)
  states that input and output data "are used by default to train our artificial
  intelligence models, unless you opt-out of training," and describes the console
  opt-out. Change and verify that setting before
  sending source you do not authorize for model improvement; retention and
  training are separate controls.
- Free mode is the lowest-limit tier, meant for learning and prototypes,
  not production traffic.
- Treat your API key like a password — never paste it into code you share.
  See [security basics](handbook/practice/security-basics-for-ai-coding.md).
- A free key plus a free open-source agent like
  [Aider](tools/terminal-agents/aider.md) or [Cline](tools/editors/cline.md)
  is a complete coding setup at no cost.

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- Stay at $0: [free-tier and billing strategy](/docs/handbook/practice/what-ai-coding-costs#stay-free)
- Safety: [security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
