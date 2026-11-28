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
through a pay-per-token API, plus fine-tuning and rentable GPU capacity.

## Why it's here

It serves many open-weight models behind one API, so learners ask about it.
There is no free tier: you buy at least $15 of credit before you can create
an API key (checked 2026-11-28).

## How to get it

1. Register at [together.ai](https://together.ai).
2. Buy prepaid credit: at least $15 for your organization's first purchase,
   then $5 or more after that. Until then the playground, API keys and
   teammate invites are unavailable.
3. Create an API key and call the API per the
   [docs](https://docs.together.ai).

## Free and affordable access

- No free tier and no self-serve free credits. Together's
  [credits docs](https://docs.together.ai/docs/billing-credits) say:
  "Together AI doesn’t currently offer free trials. To use the platform, you
  must purchase at least $15 of credits. Free credits on your balance don’t
  count toward this minimum." Together is fully prepaid: if your balance
  reaches zero, "API access is suspended until you add credits" (checked
  2026-11-28).
- What you buy does keep: "prepaid balance credits in your Together AI
  account do not currently have an expiration date."
- Serverless API prices are per million tokens and differ by model. The
  [pricing page](https://www.together.ai/pricing) lists gpt-oss-120B at $0.15
  input and $0.60 output per million tokens (checked 2026-11-28). Dedicated
  inference and GPU clusters are priced per GPU per hour, and fine-tuning per
  million tokens processed. Prices change, so check the page before you
  budget.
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
- Program credits do **not** remove the paid access gate: the billing
  documentation says the $15 minimum purchase is still required, and free
  credits on your balance don't count toward it (checked 2026-11-28).

## Good to know

- **Training is opt-in, and new organizations start with zero data
  retention.** Together's
  [privacy and security docs](https://docs.together.ai/docs/privacy-and-security)
  say "Data sharing for training other models is opt-in and not enabled by
  default" and "New organizations start with zero data retention (ZDR)
  enabled." If an admin turns prompt storage on, Together stores prompts and
  model responses and "may use them for product improvements" (checked
  2026-11-28).
- Serverless throughput is not guaranteed. Together's
  [rate-limits page](https://docs.together.ai/docs/serverless/rate-limits)
  says "Rate limiting may occasionally occur with high request volumes or
  large bursts of traffic" and sends readers who need guarantees to
  provisioned throughput (checked 2026-11-28).
- Treat your API key like a password — see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- Free-tier alternatives first: [Google AI Studio](opportunities/model-apis/google-ai-studio.md) · [Groq](opportunities/model-apis/groq.md)
