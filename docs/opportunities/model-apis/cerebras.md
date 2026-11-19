---
title: Cerebras
sidebar_position: 6
description: "An inference API for open-weight models; its free trial is a one-time $5 credit that needs a verified payment method and expires after 30 days."
level: intermediate
language: English (prompts work in many languages)
cost: free-tier
access: "Sign up at cloud.cerebras.ai, add a verified payment method and create an API key; without the payment method, Playground and API access stay inactive. The one-time $5 credit expires 30 days after it is granted, and access pauses when it runs out or expires until you buy pay-as-you-go credits (checked 2026-10-17)."
source: "https://cloud.cerebras.ai"
tags: [intermediate, free-tier, credits, tools, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "Provider-supported jurisdictions"
access_region_source: "https://www.cerebras.ai/terms-of-service"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-10-17"
---

Cerebras runs open-weight AI models on its own wafer-scale hardware and
serves them through an OpenAI-compatible API, marketed for extremely high
inference speed. It is a first-party host of a curated set of open models,
not a multi-provider gateway.

## Why it's here

It lets you try two open-weight models, gpt-oss-120b and Qwen 3.8 27B, on a
one-time $5 credit, and Cerebras says it does not retain inference inputs and
outputs. It is a trial, not a standing free tier: the rate-limits FAQ answers
"Is there a permanently free tier?" with "No," the credit arrives only after
you add a verified payment method, and it expires 30 days after it is granted
(checked 2026-10-17). If a payment method or a 30-day window does not fit,
use a standing free tier such as
[Google AI Studio](opportunities/model-apis/google-ai-studio.md) or compare
the other [model API routes](opportunities/model-apis/index.md).

## How to get it

1. Sign up or log in at [cloud.cerebras.ai](https://cloud.cerebras.ai).
2. Add a verified payment method. Cerebras says adding one costs nothing and
   is what grants the $5 credit; without it, Playground and API access stay
   inactive.
3. Create an API key and set it as an environment variable.
4. Point an OpenAI client library at `https://api.cerebras.ai/v1`. Cerebras
   says its API "is compatible with OpenAI client libraries for many common
   workflows," and its
   [compatibility page](https://inference-docs.cerebras.ai/resources/openai)
   lists the parameters it does not support.

## Free and affordable access

- **The free trial is a credit, not a renewing allowance.** The
  [rate-limits FAQ](https://inference-docs.cerebras.ai/support/rate-limits)
  says "Cerebras doesn't currently offer a no-cost tier that renews
  automatically or a per-model always-free allowance." New accounts get $5 in
  credits after adding a verified payment method; the credits expire 30 days
  after they are granted, and once they are used up or expire, "API and
  Playground access stop on the Free Trial tier until you purchase credits"
  (checked 2026-10-17). The [pricing page](https://www.cerebras.ai/pricing)
  now says the same and adds "You will not be charged or automatically
  enrolled in paid usage."
- **While the credit lasts, the limits are small.** The Free Trial table lists
  two models, `gpt-oss-120b` and `qwen-3.8-27b`, each at **5 requests per
  minute**, **30K uncached tokens per minute** and **1M tokens per day**. The
  FAQ says every model in the Shared Inference catalog is available on the
  trial, and the [model catalog](https://inference-docs.cerebras.ai/models/overview)
  lists the same two models (checked 2026-10-17). Your console's Limits page
  shows the limits assigned to your own account.
- **After the trial you pay per token.** Your first credit purchase moves you
  to the Developer (Pay as You Go) tier, with "significantly higher rate
  limits and no hourly or daily token caps." At our 2026-10-17 check the
  pricing page listed GPT OSS 120B at $0.35 per million input tokens and $0.75
  per million output tokens, and Qwen 3.8 27B at $0.99 and $1.49.
  Auto-recharge is off by default, and none of the pages we read states a
  minimum purchase.

## Good to know

- **Cerebras states it does not retain your prompts or API responses.** Its
  [privacy policy](https://www.cerebras.ai/privacy-policy) reads: "We do not
  retain inputs and outputs associated with our training, inference and
  chatbot Services." Its current terms also withhold a right to train on
  service content. Retention and training rights are separate promises; check
  both again for a compliance-sensitive use.
- Coding-focused subscription plans are capacity-constrained: the
  [Cerebras Code page](https://www.cerebras.ai/code) still showed both plans,
  Pro ($50) and Max ($200), as **sold out** at our 2026-10-17 check, and the
  pricing page no longer lists them. Check the Code page before planning
  around them.
- It serves open-weight models only, not proprietary frontier models.
- Treat your API key like a password — see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).
- **Check note (2026-10-17):** `https://cloud.cerebras.ai` still loads only a
  console shell titled "Cerebras Cloud", so the figures above come from
  Cerebras's rate-limits, pricing, account-billing, model-catalog, Code and
  privacy pages instead.

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- Free coding agent: [Aider](tools/terminal-agents/aider.md) · [Cline](tools/editors/cline.md)
