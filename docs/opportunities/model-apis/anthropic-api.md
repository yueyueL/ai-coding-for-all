---
title: Anthropic API
sidebar_position: 10
description: "Usage-priced Anthropic API for Claude models and managed-agent features, with free test credits for new users (amount unpublished) and separate selective access programs."
level: intermediate
language: English documentation; current Claude models support multilingual prompts
cost: paid
cost_source: "https://platform.claude.com/docs/en/about-claude/pricing"
access: "Create a Claude Console organization in a supported country or region. New users receive free credits to test the API (the amount is not published); ordinary self-service use is prepaid and metered. Standard paid accounts accept major cards, while Enterprise customers may arrange invoicing or another payment method."
source: "https://platform.claude.com"
tags: [intermediate, paid, credits, tools, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "Anthropic-supported countries and regions"
access_region_source: "https://www.anthropic.com/supported-countries"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://platform.claude.com/docs/en/about-claude/pricing"
last_checked: "2026-11-28"
---

The Anthropic API provides managed access to Claude models and Claude Managed
Agents through API keys or supported workload identities. Current APIs include
Messages, Message Batches, Token Counting and Models, alongside beta Files,
Skills, Agents, Sessions and Environments.

## Why it's here

Many learning resources assume this API, so its access, billing and retention
boundaries matter. Anthropic's pricing page says new users "receive free
credits to test the API" but publishes neither the amount nor the expiry
(checked 2026-11-28). It is therefore a trial balance, not a dependable
always-free tier.

## How to get it

1. Check the current
   [supported-country list](https://www.anthropic.com/supported-countries).
2. Create a Claude Console organization and add prepaid credit unless the
   organization already has introductory, promotional or program credit.
3. Create an API key or configure a supported workload identity, then use the
   REST API, Workbench or an official SDK.

## Free and affordable access

- There is no published renewable always-free tier. New users receive free
  credits to test the API, but their amount and expiry are not stated.
- Ordinary self-service is prepaid and usage-priced. Purchased credits expire
  after one year, cannot be extended and are non-refundable.
- Model, prompt-caching and batch prices differ. Verify the live
  [pricing page](https://platform.claude.com/docs/en/about-claude/pricing)
  before estimating a workload.
- **Already on Max, Ultra or Team?** Eligible active plans, including
  discounted Team plans, offer a separate monthly API credit after seven days.
  A plan owner must link a Console organization to claim it. Credits expire
  each billing cycle and do not cover interactive Claude Code or extra chat
  usage. Free, Pro and Enterprise are excluded. See the
  [official claim and spending rules](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans)
  (checked 2026-11-28); purchased credit or auto-reload can keep spending after
  the monthly balance runs out.

## Capabilities and limits

- Organization-level spend caps and model-specific request, input-token and
  output-token limits control use. These are maximum permitted usage—not free
  credit, a promised budget or guaranteed throughput.
- New or low-history organizations may begin in an Evaluation tier below the
  normal Start, Build and Scale tiers. Requests can still receive rate-limit
  errors within a published monthly spend ceiling.
- The service supplies managed model and agent calls, not model weights, a
  learner GPU, VM, persistent research cluster or unrestricted sandbox.

## Good to know

- Under Anthropic's commercial terms, customer content is not used for model
  training unless the customer explicitly opts into a development program or
  provides feedback. Customers retain input rights and, where law permits,
  own assigned outputs; this is not a warranty of accuracy or uniqueness.
- No-training-by-default is not zero retention. Standard API inputs and
  outputs are deleted from Anthropic's backend within 30 days, with exceptions
  for customer-controlled services, policy enforcement, law and another agreed
  retention arrangement.
- Zero Data Retention is approved per organization and eligible product. It
  retains safety-classifier results, and designated Covered Models impose
  30-day prompt/output retention even for otherwise ZDR organizations.
- Commercial API use is limited to
  [supported countries and regions](https://www.anthropic.com/supported-countries).
- Treat your API key like a password — see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).
- **Access check (2026-08-10):** verified against Anthropic's current API,
  pricing, billing, rate-limit, commercial-terms, supported-country and
  privacy documentation.

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- The subscription side: [Claude](tools/chat-assistants/claude.md), whose
  eligible Max, Ultra and Team plans have a separately claimed API credit, and
  [Claude Code](tools/terminal-agents/claude-code.md), which can run on a
  Console account at API rates instead of a plan.
- Genuinely free alternatives first: [Google AI Studio](opportunities/model-apis/google-ai-studio.md) · [Groq](opportunities/model-apis/groq.md)
