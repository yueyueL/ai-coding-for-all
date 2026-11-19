---
title: Cloudflare Workers AI
sidebar_position: 13
description: "A daily free allocation of hosted model inference — 10,000 neurons per day at no charge, hard-capped so it stops instead of billing, callable with a single curl command."
level: intermediate
language: English (prompts work in many languages)
cost: free-tier
access: "Create a free Cloudflare account (users have the Workers Free plan by default), make a Workers AI API token in the dashboard, and call the REST endpoint. The free allocation is 10,000 Neurons per day and resets at 00:00 UTC; using more requires the paid Workers plan, so the free tier stops rather than charges. Seven Kimi, GLM and DeepSeek models need a paid billing method."
homepage: "https://www.cloudflare.com/products/workers-ai/"
source: "https://developers.cloudflare.com/workers-ai/platform/pricing/"
tags: [intermediate, free-tier, credits, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Cloudflare global serverless GPU network; no Regional Services support or selectable inference country"
access_region_source: "https://developers.cloudflare.com/data-localization/compatibility/"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-10-17"
---

Cloudflare serves a catalog of third-party models from its own network; each
model keeps its own licence and catalog access does not grant downloadable
weights. The service has a free daily
allocation measured in "neurons" — its unit for the GPU compute a
request uses. The pricing page states "Our free allocation allows anyone to
use a total of 10,000 Neurons per day at no charge," that "All limits reset
daily at 00:00 UTC," and that beyond a limit "further operations will fail
with an error" unless you sign up for the Workers Paid plan, which charges
"$0.011 / 1,000 Neurons for any usage above the free allocation of 10,000
Neurons per day." The
[Workers pricing page](https://developers.cloudflare.com/workers/platform/pricing/)
sets Workers Paid at "a minimum charge of $5 USD per month for an account." So
the free tier is hard-capped: it stops, it does not bill (checked 2026-10-17).

## Why it's here

It is one of the calmest free doors to a first API call: a real allocation
that resets daily, and a REST quickstart
that is literally one `curl` command with a token — no code deployment
needed. For someone graduating from chat tools to
[what an API key is](opportunities/model-apis/index.md), that is a
gentle first step with no billing anxiety.

## Good to know

- **Seven models need a paid billing method.** The pricing page says "Some
  models require a paid billing method" and names `@cf/moonshotai/kimi-k2.6`,
  `@cf/moonshotai/kimi-k2.7-code`, `@cf/zai-org/glm-5.2`, `@cf/zai-org/glm-5.3`,
  `@cf/zai-org/glm-5.3-flash`, `@cf/deepseek-ai/deepseek-v4-flash-0731` and
  `@cf/deepseek-ai/deepseek-v4-pro-0813`, reachable with the Workers Paid plan
  or prepaid AI Gateway credits. Only those seven models' pages carry a "Paid
  access required" notice, so the Llama, Gemma, Qwen and `gpt-oss` models in
  the catalog still draw on the free daily allocation (checked 2026-10-17).
- Neurons are opaque on their own, so the pricing page now also shows each
  model's price in tokens or another unit, such as audio minutes, characters,
  image tiles or steps, though billing is still in neurons. Large models
  consume the daily 10,000 quickly; small models go much further.
  `@cf/openai/gpt-oss-20b`, for example, is listed at 18,182 neurons per
  million input tokens and 27,273 per million output. Fine for learning; not
  sized for heavy use.
- Model licences differ. Catalog access is permission to call the hosted model,
  not a common open licence or a right to download and self-host every weight.
  Check the exact model card and terms before use.
- Rate limits also vary by task and model: text generation defaults to 300
  requests per minute, while models that need the Workers Paid plan are
  limited to 20 (50 with prepaid AI Gateway credits). Even Wrangler local mode
  consumes hosted inference limits.
- Cloudflare says it "does not use Customer Content processed by Workers AI to
  train AI models," and that for standard inference requests it does not
  retain inputs or outputs once they are no longer needed, with limited
  safety, security and legal exceptions. Content may be stored when you use
  R2, KV, Durable Objects or Vectorize, turn on AI Gateway logging or caching,
  or use a batch or other stateful feature; those features have their own
  retention rules.
- Treat the API token like cash, as always:
  [protect an API key](tutorials/basics/protect-an-api-key.md).

## Related

- [Groq](opportunities/model-apis/groq.md) and
  [OpenRouter](opportunities/model-apis/openrouter.md) — other free doors to
  hosted open models.
- [Cloudflare Pages](tools/hosting-deployment/cloudflare-pages.md) —
  the same account hosts your site for free.
