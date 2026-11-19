---
title: Groq
sidebar_position: 4
description: "An inference API with a rate-limited free tier that does not retain inference requests by default."
level: intermediate
language: English (prompts work in many languages)
cost: free-tier
cost_source: "https://console.groq.com/docs/rate-limits"
access: "Users must be 18 or older. Where GroqCloud is available, create an account at console.groq.com and generate an API key; the free plan is gated by rate limits."
source: "https://console.groq.com"
tags: [intermediate, free-tier, credits, tools, ai-free-tier, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "Provider-supported jurisdictions"
access_region_source: "https://console.groq.com/docs/legal/services-agreement"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://console.groq.com/docs/billing-faqs"
last_checked: "2026-10-17"
---

Groq (GroqCloud) runs open-weight AI models on its own custom hardware and
exposes them through an API. It is known for very high inference speed, and
its API is OpenAI-compatible, so most tutorials work after you change the base
URL and pick a current model ID.

## Why it's here

The free plan gives you a working API key gated by rate limits rather than a
dollar cap. That makes bounded learning exercises
and prototypes possible when the age, jurisdiction, data, and current quota
terms fit; it is not evidence of production capacity or comparative quality.

## How to get it

You must be **18 or older** to accept Groq's current Services Agreement.
Availability can also depend on your jurisdiction; a free plan is not a promise
of availability everywhere.

1. If you meet that age gate, sign up at
   [console.groq.com](https://console.groq.com).
2. Create an API key in the console and confirm the current free-plan limits.
3. Point an OpenAI-compatible client at Groq's base URL and call a model from
   the Free Plan table on the rate-limits page.

## Free and affordable access

- The free plan is gated by rate limits. Groq's current
  [rate-limits page](https://console.groq.com/docs/rate-limits) publishes a
  model-by-model Free Plan table, while your account's limits page is the
  authority for the limits actually assigned to your organization. At our
  2026-10-17 check the free table's chat models were `openai/gpt-oss-120b`,
  `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`, each at 30 requests per minute,
  1K requests per day, 8K tokens per minute and 200K tokens per day. Check
  both instead of copying a number from a blog or an old snapshot.
- **The Llama models in older tutorials are gone from the free plan.** Groq's
  [deprecations page](https://console.groq.com/docs/deprecations) says
  `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` shut down on 16 August
  2026 for free and developer-tier usage, with `openai/gpt-oss-20b` and
  `openai/gpt-oss-120b` as the replacements. `qwen/qwen3.6-27b` followed on
  14 September (its successor is `qwen/qwen3.8-27b`), and `groq/compound` and
  `groq/compound-mini` were decommissioned on 21 September. The
  [models page](https://console.groq.com/docs/models) now lists both Llama
  models as Enterprise, priced through sales. Expect a tutorial that calls a
  retired ID with a free key to fail, and swap in a current one (checked
  2026-10-17).
- It serves open-weight models only — not the proprietary frontier models
  from the big labs.
- Paid use is pay-as-you-go per token, priced per model on the models page;
  groq.com/pricing now redirects to Groq's home page. At our 2026-10-17 check
  `openai/gpt-oss-20b` listed at $0.075 per million input tokens and $0.30
  per million output, and `openai/gpt-oss-120b` at $0.15 and $0.60 — cents,
  not dollars, at this size. Preview models such as `qwen/qwen3.8-27b` ($0.80
  and $4.00) are "intended for evaluation purposes only." The
  [billing FAQ](https://console.groq.com/docs/billing-faqs) says upgrading to
  the Developer tier needs a valid payment method but brings no immediate
  charge; usage is then invoiced monthly in arrears, with earlier invoices for
  new accounts at progressive thresholds starting at $1, and you can set
  spend limits.

## Good to know

- **Groq does not retain inference requests by default.** Its
  [data page](https://console.groq.com/docs/your-data) states: "By default,
  Groq does not retain customer data for inference requests," and Zero Data
  Retention can be switched on in Data Controls, globally or per feature.
  The current [Services Agreement](https://console.groq.com/docs/legal/services-agreement),
  re-read at our 2026-10-17 check, also says Groq "is not permitted to use Inputs
  or Outputs for training or fine-tuning any AI Model Services or other models,
  unless explicitly granted permission or instructed by Customer." Retention controls and training permission
  are different promises: review both, and never send data you lack authority
  to disclose.
- "Rate limits apply at the organization level, not individual users" —
  they are shared across your keys, and Groq adjusts them over time, so
  re-check before depending on a number.
- Treat your API key like a password — see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).
- Pair a free key with [Aider](tools/terminal-agents/aider.md) or
  [Cline](tools/editors/cline.md) for a $0 coding agent.

## Related

- First bounded call:
  [Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md)
- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- Stay at $0: [free-tier and billing strategy](/docs/handbook/practice/what-ai-coding-costs#stay-free)
