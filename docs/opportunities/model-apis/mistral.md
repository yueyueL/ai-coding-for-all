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
tags: [intermediate, paid, credits, tools, reading, by-product-company]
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

Mistral is a European provider that also publishes open-weight models. Its API
is no longer free to start: Mistral's
[usage and limits page](https://docs.mistral.ai/admin/billing-usage/usage-limits)
says Free mode "doesn't include API access. Creating API keys and using the
API require billing activation and pay-as-you-go" (checked 2026-11-28).

## How to get it

1. Sign in or create an account at [console.mistral.ai](https://console.mistral.ai).
   New accounts start in Free mode.
2. Activate billing: add a payment method and buy prepaid credit for
   pay-as-you-go.
3. Open **API Keys**, create a key, and copy it (the full key shows once).

## Free and affordable access

- **Free mode** is the default for new accounts. Mistral says it "includes a
  monthly usage budget for trying Vibe and Studio", with no API access
  (checked 2026-11-28).
- The API is pay-as-you-go per token, paid from prepaid credit. At our
  2026-11-28 check the [pricing page](https://docs.mistral.ai/inference/pricing)
  listed Mistral Small 4 at $0.15 per million input tokens and $0.6 per
  million output tokens. Prices change, so check the page before you budget.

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
- Treat your API key like a password — never paste it into code you share.
  See [security basics](handbook/practice/security-basics-for-ai-coding.md).
- An API key works with open-source agents such as
  [Aider](tools/terminal-agents/aider.md) or [Cline](tools/editors/cline.md);
  Mistral bills the tokens they use.

## Related

- Overview: [Free model APIs & trial credit](opportunities/model-apis/index.md)
- Free-tier alternatives first: [Google AI Studio](opportunities/model-apis/google-ai-studio.md) · [Groq](opportunities/model-apis/groq.md)
- Safety: [security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
