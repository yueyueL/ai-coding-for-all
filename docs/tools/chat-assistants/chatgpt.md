---
title: ChatGPT
sidebar_position: 2
description: A general-purpose assistant with signed-out and account-based free access, capped coding and research tools, Study Mode, and paid plans.
level: newcomer
language: English interface; accepts prompts in many languages
cost: freemium
cost_source: "https://chatgpt.com/pricing/"
access: "Open ChatGPT from a supported country. Signed-out web chats remain documented; a free account adds history and account-bound features. Free tools have separate changing quotas. Users must be at least 13 or the local consent age, and under-18s need parent or guardian permission."
source: "https://chatgpt.com/"
tags: [newcomer, freemium, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "OpenAI-supported countries and territories"
access_region_source: "https://help.openai.com/en/articles/7947663-chatgpt-supported-countries"
access_status: open
access_account: none
access_account_source: "https://help.openai.com/en/articles/7730893-data-controls-faq"
last_checked: "2026-10-20"
---

ChatGPT is OpenAI's general-purpose assistant for writing, coding, study,
research, images and files. You can use the web version on a phone or computer;
an app is optional.

## Why it's here

Start with a free conversation when you want to understand code or make a
small example. You do not need an API key or a paid coding agent to do that.
The [first-conversation tutorial](tutorials/first-steps/your-first-conversation-with-an-ai.md)
ends with a page you run, change and check yourself.

## How to access it

1. Open [chatgpt.com](https://chatgpt.com/) from a
   [supported country](https://help.openai.com/en/articles/7947663-chatgpt-supported-countries).
   The current help documentation still describes signed-out web use.
2. A free account adds history and account-bound features. Choose Free if you
   only want the practice route; leave any paid checkout unless you intend
   to subscribe.
3. Use a small, non-sensitive example and check the result. To see an HTML
   page run, follow [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md).
   A code block alone is a proposed program, not evidence that it ran.

## Lower-risk starter configuration

- Open **Settings → Data controls** and turn off **Improve the model for
  everyone**, when that setting is available. Signed-out choices apply to
  that browser; signed-in choices apply across your account's devices.
- Use practice code without passwords, API keys, private school work or
  customer data. An opt-out does not delete stored chats or make a hosted
  service local.
- Run one small check yourself before accepting an answer. The
  [prompting example](skills/prompting-and-context.md#worked-example) includes
  a faulty function, expected outputs and checks you can inspect without
  installing anything.

<details>
<summary>Training, history and temporary chats are different controls</summary>

Turning off model improvement keeps new conversations out of model training;
regular saved chats can remain in history. Temporary chats do not enter
history or model training while they remain temporary, and may be retained
for up to 30 days for safety. Saving one makes it a regular chat with the
account's normal settings. Personalization, feedback and managed workspaces
have additional rules; account or guardian controls can limit which settings
you can change. Read the [current data-controls guidance](https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt)
for your account (checked 2026-10-20).

</details>

## Free and affordable access

- **Free is enough for the first lesson.** The
  [Free Tier FAQ](https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq)
  describes everyday text chats subject to abuse safeguards, with separate
  limits for tools such as file uploads, image creation and data analysis.
  Check the message shown in your account when you reach a limit; a paid
  upgrade is optional.
- **Eligible US college students:** the
  [Back to School offer](opportunities/students/index.md#shelf-entry-chatgpt-back-to-school-2026)
  had a 31 October 2026 claim deadline, which has passed; no new claim window
  is announced. Periods already claimed continue, then renew at the paid price.
- **Building an app that calls the API?** API usage is billed separately.
  Eligible Pro and Business owners can
  [claim API credits](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions)
  after seven paid days. Plus and free trials are excluded. Check the
  [OpenAI API entry](opportunities/model-apis/openai-api.md) before buying
  credit (checked 2026-12-12).
- **Repository work has its own setup.** [Codex](tools/terminal-agents/openai-codex.md)
  explains app, CLI and editor routes, included allowances and separately
  billed options. A Free ChatGPT account does not establish that every Codex
  surface or feature is included.

<details>
<summary>Paid plans and older coding walkthroughs</summary>

The [pricing page](https://chatgpt.com/pricing/) compares Free, Go, Plus, Pro,
Business and Enterprise. Features, models and limits vary by plan and can
change; this guide does not copy a quota table.

Older walkthroughs may ask you to open Canvas. OpenAI's
[28 May release note](https://help.openai.com/en/articles/9624314-model-release-notes)
removed it from the then-current GPT-5.5 chat models and described writing
and code blocks instead. You do not need Canvas for the linked first lesson.
Data Analysis, where available, executes code in an OpenAI-managed environment;
it does not provide your own VM, API credits, GPU allocation or production
hosting. These sources were reopened on 2026-10-20.

</details>

## Good to know

- **Want help learning a concept?** [Study mode](https://help.openai.com/en/articles/11780217-using-study-mode-in-chatgpt)
  can ask questions and give practice. Use a signed-in regular conversation;
  on the web, type `@study` and select **Study**, or open
  [Study mode directly](https://chatgpt.com/studymode). It is unavailable in
  Temporary Chats, GPTs and Projects. It can still give
  incorrect or overly direct answers. [Learn with AI, not through it](skills/studying-with-ai.md)
  shows how to check what you understand; Study mode is not a course or credential.
- The [age rules](https://openai.com/policies/terms-of-use/) require at least
  age 13 or the local consent age, with parent or guardian permission for
  under-18s. Managed education and business accounts can have their own controls.
- Generated code and research claims need tests, source checks and human review.

## Separate educator and researcher offers

- [ChatGPT for Teachers](opportunities/educators.md#shelf-entry-chatgpt-for-teachers)
  is a verification-gated U.S. K–12 educator workspace advertised as free
  through June 2028. It is not a student plan.
- [ChatGPT for Academic Researchers](opportunities/credits/index.md#shelf-entry-chatgpt-for-academic-researchers)
  is a selective 12-month workspace for eligible faculty and postdocs. It
  excludes API credits and requires a payment card for its recorded $0 checkout.

The canonical cards keep the source, eligibility, application and dated
limits together. Neither program upgrades everyone's personal account.

## Related

- [Chat assistants](tools/chat-assistants/index.md) — choose another approach.
- [Verify everything](handbook/practice/verify-everything.md) — check the result.
- [Prompting and context](skills/prompting-and-context.md) — make a request checkable.
- [Your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md) — complete one task.
- [Understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free) — keep track of spending.
