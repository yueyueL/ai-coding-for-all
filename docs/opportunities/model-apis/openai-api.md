---
title: OpenAI API
sidebar_position: 9
description: "Usage-priced OpenAI developer API for text, image, audio, Realtime and tool-using applications; normal new accounts require prepaid billing."
level: intermediate
language: English documentation; current models support multilingual prompts
cost: paid
cost_source: "https://help.openai.com/en/articles/8264778-what-is-prepaid-billing"
access: "Create an account from an OpenAI-supported country or territory, create an API organization and credential, and add prepaid credit unless the account already has promotional or programme credit. Normal new-account self-service has a US$5 minimum purchase; ChatGPT billing is separate."
source: "https://platform.openai.com"
tags: [intermediate, paid, credits, tools, reading, by-product-company]
maturity: established
format: reading
made_by: product-company
access_region: "OpenAI-supported countries and territories"
access_region_source: "https://developers.openai.com/api/docs/supported-countries"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://platform.openai.com/signup"
last_checked: "2026-08-10"
---

The OpenAI API provides managed model and tool calls through API keys or
supported short-lived credentials. The current reference separates Responses,
Realtime and Administration surfaces and supplies official client libraries.

## Why it's here

Many tutorials assume this API, so its billing boundary matters. Normal new
accounts use prepaid billing. The documentation's Free usage-tier row is a
rate-limit classification and monthly usage ceiling—not a promised US$100
credit balance or general free inference allowance.

## How to get it

1. Confirm that every user and deployment location is on the current
   [supported-country list](https://developers.openai.com/api/docs/supported-countries).
2. Create an API organization and a standard key, admin key or supported
   workload identity. Keep long-lived keys server-side and out of source code.
3. Check your API credit balance first. If you need to prepay, review the
   [current model prices](https://developers.openai.com/api/docs/pricing). Then
   set organization and project rate, usage and spend controls.

## Free and affordable access

- OpenAI documents a US$5 minimum prepaid purchase and a US$10 default.
  Purchased credits expire after one year and are non-refundable.
- Promotional or programme credit is an account-specific exception. Separate
  Researcher Access and grant programs keep their own eligibility, review and
  award terms; there is no standing generally usable free inference tier for
  normal new accounts.
- **Already paying for ChatGPT?** Check the
  [API credit benefit](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions)
  before you pay again. Eligible Pro and Business subscriptions qualify
  after seven paid days. Plus and trial subscriptions are excluded.
  The person claiming must own both the subscription or workspace and
  the receiving API organization, using the same email address.
- In ChatGPT billing, check the organization ID and the amount before
  confirming. A full month on Pro includes $100, $200 or $500 in API
  credits, matching the tier. On monthly Business plans, paid Standard
  seats contribute $20 each and Premium seats $100 each, up to $500
  for the workspace. The first grant is prorated. Unused credits expire
  at the end of the billing cycle. API limits still apply (checked 2026-12-12).

## Capabilities and limits

- Responses supports direct model requests, tools and stateful text, image and
  audio workflows. Realtime supports low-latency audio sessions; Administration
  endpoints support organization workflows.
- Prices and rate limits vary by model, modality, context length, organization,
  project and usage tier. Published prices are not a fixed project budget.
- The API supplies managed requests, not model weights, a learner GPU, VM,
  persistent research cluster, production hosting or unrestricted compute.

## Good to know

- API inputs and outputs are not used to train OpenAI models by default unless
  the customer explicitly opts in.
- No-training-by-default does not mean zero retention. Abuse-monitoring logs may
  contain prompts and responses for up to 30 days, and some endpoints retain
  application state longer. Check the current
  [endpoint table](https://developers.openai.com/api/docs/guides/your-data#default-usage-policies-by-endpoint).
- Access is restricted to allowed geographies, and OpenAI puts a warning on
  it: "Accessing or offering access to our services outside of the countries
  and territories listed below may result in your account being blocked or
  suspended." Check the
  [supported-countries list](https://developers.openai.com/api/docs/supported-countries)
  before you build, not after.
- Customer applications remain responsible for rights to inputs, evaluating
  output accuracy and appropriateness, end-user consent, and policy compliance.
- Prices, models, features and limits change; recheck them before deployment.
- Treat every API credential as a secret—see
  [security basics](handbook/practice/security-basics-for-ai-coding.md).
- **Access check (2026-08-10):** verified against current pricing, reference,
  country, prepaid-billing, rate-limit, data-control and service-agreement pages.

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- The subscription side: [ChatGPT](tools/chat-assistants/chatgpt.md), whose
  plans are billed separately from the API, and
  [Codex CLI](tools/terminal-agents/openai-codex.md), which runs on either a
  ChatGPT sign-in or your own API key.
- Free-tier alternatives first: [Google AI Studio](opportunities/model-apis/google-ai-studio.md) · [Groq](opportunities/model-apis/groq.md)
