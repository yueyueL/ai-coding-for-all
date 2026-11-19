---
title: DeepSeek API
sidebar_position: 11
description: A prepaid hosted inference API with OpenAI- and Anthropic-format endpoints, current per-token pricing, and developer-controlled downstream privacy duties.
level: intermediate
language: English (prompts work in many languages)
cost: paid
access: Register on the DeepSeek platform, create a secret API key, and fund a topped-up balance. Granted balance can exist but is not a dependable free tier.
source: "https://platform.deepseek.com"
tags: [intermediate, paid, credits, tools, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "Provider-supported jurisdictions; export and sanctions restrictions apply"
access_region_source: "https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-08-12"
---

The DeepSeek API is a hosted, pay-per-token inference service. It exposes
OpenAI Chat Completions and Anthropic-format endpoints for current DeepSeek
models, but compatibility is limited to the fields and mappings documented by
DeepSeek.

## How to use it

1. Register at [platform.deepseek.com](https://platform.deepseek.com).
2. Create an API key and keep it out of browser code, repositories and logs.
3. Add prepaid balance, then choose the current model and endpoint from the
   [pricing page](https://api-docs.deepseek.com/quick_start/pricing/).
4. Set application-side spending limits, user isolation, input validation and
   output review before exposing a public integration.

## Cost and capacity boundary

- Calls consume topped-up or granted balance according to input, cache and
  output token usage. Product prices may change, so use the live pricing page
  instead of copying a fixed budget into an application.
- There is no dependable standing free allocation. A granted balance is
  promotional and is spent before topped-up balance when both exist.
- Concurrency is account-level and model-specific. Capacity expansion remains
  provider-controlled, and API access does not include general GPU, storage,
  notebook or deployment capacity.
- Anthropic-format support is a compatibility layer, not access to Anthropic
  models or full parity with every Anthropic SDK feature.

## Data, rights and operator duties

- The Open Platform terms make developers responsible for their downstream
  systems, users, lawful basis, notices, consent, security and rights requests.
- DeepSeek's consumer privacy policy explicitly does not govern personal data
  collected by downstream applications. Publish your own policy and do not
  assume a universal zero-retention or no-training guarantee that the current
  API materials do not state.
- Keep keys server-side. The account holder is responsible for charges and
  losses caused by leaked or shared keys.
- Inputs, outputs, model access and use remain subject to DeepSeek's platform,
  intellectual-property, content, export and sanctions terms.

## Related

- [Model APIs overview](/docs/opportunities/model-apis/)
- [DeepSeek consumer chat](/docs/tools/chat-assistants/deepseek)
- [Security basics for AI coding](/docs/handbook/practice/security-basics-for-ai-coding)
