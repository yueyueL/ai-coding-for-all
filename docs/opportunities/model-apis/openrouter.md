---
title: OpenRouter
sidebar_position: 7
description: "One API key for hundreds of models across many providers, with a small free-model allowance and paid per-token routes."
level: intermediate
language: English (prompts work in many languages)
cost: free-tier
access: "Create an account at openrouter.ai and make an API key — free models give a small daily allowance. Buying $10 of credit raises the free-model daily limit; other models are billed per token at the provider's price."
source: "https://openrouter.ai"
tags: [intermediate, free-tier, credits, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "OpenRouter- and downstream-provider-supported jurisdictions"
access_region_source: "https://openrouter.ai/terms"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-09-20"
---

OpenRouter is a gateway: one account and one API key reach a very large
catalog of AI models across many providers ("400+ Models" from "70+
Providers" at our 2026-07-25 check), through an OpenAI-compatible
interface. It states that it passes each provider's pricing straight
through — "We pass through the pricing of the underlying model providers without
any markup, so you pay the same rate as you would directly with the
provider," per its [FAQ](https://openrouter.ai/docs/faq) (checked
2026-09-20) — and can fail over between providers for reliability.

## Why it's here

It lets a learner experiment across many models without a separate account or
subscription for each. A class of "free" models can be called at zero token
cost, which is useful for comparing models before spending anything. The
checked official pages do not state whether initial signup requires a payment
card, so that requirement remains unknown.

## How to get it

1. Sign up at [openrouter.ai](https://openrouter.ai/sign-up).
2. Create an API key. Optionally set a credit limit on it.
3. Call a model whose ID ends in `:free` to stay on the free tier — or use
   the on-site chat room instead of code.

## Free and affordable access

- Free models allow **20 requests per minute** and **50 requests per day**
  without any purchase; buying at least **$10** of credit raises the daily
  cap to **1,000**. These are published constants
  (`FREE_MODEL_RATE_LIMIT_RPM`, `FREE_MODEL_NO_CREDITS_RPD`,
  `FREE_MODEL_HAS_CREDITS_RPD`, `FREE_MODEL_CREDITS_THRESHOLD`) on the
  [limits page](https://openrouter.ai/docs/api-reference/limits), re-read
  2026-09-20 with the same values.
- Free models skew toward smaller and open-weight models; frontier
  proprietary models are generally paid.
- Other models are pay-per-token. Buying credits adds a purchase fee on top;
  the [FAQ](https://openrouter.ai/docs/faq) states the current percentage and
  its minimum, so read it there before your first top-up.

## Good to know

- **Privacy depends on which downstream providers you allow.** OpenRouter's
  own logging is off by default — "Prompt and completion are not logged by
  default. We do zero logging of your prompts/completions, even if an error
  occurs, unless you opt-in to logging them" — but an account setting
  controls whether your requests may route to providers that train on data.
  Configure that before sending anything sensitive; OpenRouter's promise
  does not bind the provider behind it.
- A negative credit balance can cause errors even on free models.
- Treat your API key like a password — see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
