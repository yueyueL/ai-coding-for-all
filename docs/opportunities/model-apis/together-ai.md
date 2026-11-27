---
title: Together AI
sidebar_position: 12
description: "A pay-per-token API for open-weight models that requires a minimum prepaid balance before use."
level: intermediate
language: English (prompts work in many languages)
cost: paid
cost_source: "https://docs.together.ai/docs/billing-credits"
access: "Create an account at together.ai, buy at least $15 of prepaid credit (the first purchase; later top-ups start at $5), and generate a key. Together's docs say it does not currently offer free trials and free credits do not count toward that minimum; training on your data is opt-in, and new organizations start with zero data retention."
source: "https://together.ai"
tags: [intermediate, paid, credits, tools, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "Together-supported jurisdictions"
access_region_source: "https://www.together.ai/terms-of-service"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://docs.together.ai/docs/quickstart"
last_checked: "2026-08-08"
---

Together AI is a cloud that serves a broad catalog of **open-weight** models
through a pay-per-token API, plus fine-tuning and rentable GPU capacity. It
is a good route when you specifically want open models behind one API.

## Why it's here

It is a common choice for running open-weight models cheaply at scale, so
learners ask about it. The honest note: there is no general free tier — you
need a small prepaid minimum to start — but per-call prices are low and its
data defaults are good.

## How to get it

1. Register at [together.ai](https://together.ai).
2. Buy prepaid credit — the documented minimum is $5.
3. Create an API key and call the API per the
   [docs](https://docs.together.ai).

## Free and affordable access

- No free tier and no self-serve free credits. Together's
  [credits docs](https://docs.together.ai/docs/billing-credits) are blunt
  about it: "Together AI does not currently offer free trials," "Access to
  the Together platform requires a minimum $5 credit purchase," and
  "Together AI is **fully prepaid**. You need a positive credit balance to
  use the platform." At zero, "API access is suspended until you add
  credits."
- What you buy does keep: "prepaid balance credits in your Together.ai
  account do not currently have an expiration date."
- Pay-per-token prices are low, with smaller models cheapest — at our
  2026-07-25 check an open 20B model listed at "$0.05" input and "$0.20"
  output per million tokens, a 70B model at "$1.04" both ways. There are
  also per-GPU-hour options for fine-tuning and dedicated capacity. Verify
  on the [pricing page](https://www.together.ai/pricing).
- The [Startup Accelerator](https://www.together.ai/startup-accelerator) is a
  rolling, selection-based application for AI-native startups. Its Build,
  Scale, and Grow tiers are defined by capital raised (up to $5 million,
  $5–10 million, and over $10 million) and advertise up to $15,000, $30,000,
  or $50,000 in platform credits plus three, six, or ten hours of engineering
  help. Credits do not apply to Reserved GPU Clusters, and the maxima are not
  guaranteed.
- The separate [research-credits request](https://www.together.ai/research-credits-program-request)
  remains invite-only and not widely available. It targets students doing
  research outside formal classes and describes support only as “a few
  hundred dollars.” Both programs issue product credits, not cash.
- Program credits do **not** remove the paid access gate: the current billing
  documentation says a minimum $5 purchased credit is still required even
  when the account has free credits.

## Good to know

- **By default it neither trains on nor stores your requests.** Together's
  [privacy and security docs](https://docs.together.ai/docs/privacy-and-security)
  state that "Data sharing for training other models is **opt-in and not
  enabled by default**" and that "Together does not store inputs or outputs
  by default, i.e. it supports zero data retention (ZDR)" — with temporary
  caching for performance unless you configure otherwise.
- Rate limits are dynamic and scale with paid usage, so free/low-usage
  throughput is not predictable.
- Treat your API key like a password — see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- Genuinely free alternatives first: [Google AI Studio](opportunities/model-apis/google-ai-studio.md) · [Groq](opportunities/model-apis/groq.md) · [Mistral](opportunities/model-apis/mistral.md)
