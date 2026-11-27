---
title: JetBrains AI
sidebar_position: 7
description: AI features built into JetBrains IDEs — completion, chat, and an autonomous agent, with a free tier that includes unlimited local models and a limited cloud quota.
level: intermediate
language: English (works with prompts in many languages)
cost: freemium
access: "Update to a recent JetBrains IDE, install the AI Assistant plugin (it is not bundled), and sign in with a JetBrains account. The AI Free tier includes \"3 AI credits per 30-days\" of cloud use; it is not available in Android Studio, or in IntelliJ IDEA or PyCharm without an Ultimate or Pro subscription. AI Pro is $10/month for individuals, AI Ultimate $30/month, and a 30-day AI Pro trial is offered on first activation."
source: "https://www.jetbrains.com/ai-ides/"
tags: [intermediate, freemium, tools, ai-free-tier, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_account: free
access_region: "Countries and territories listed in the JetBrains AI Service Territory schedule"
access_region_source: "https://www.jetbrains.com/legal/docs/terms/jetbrains-ai/service-territory/"
access_status: open
last_checked: "2026-11-28"
---

JetBrains AI brings AI features natively into JetBrains IDEs (IntelliJ IDEA,
PyCharm, WebStorm, GoLand, Rider, and others) — completion, chat, generation,
test and doc creation, and an autonomous agent (Junie). It's part of the IDEs
you already use rather than a separate editor.

## Why it's here

If you already work in a JetBrains IDE with an active license (paid,
educational or open-source), the AI is one plugin install away, and its free
tier supports unlimited use of
local models, which keeps cost and data under your control. The cloud half of
that free tier is tiny; the local half is the part that lasts.

## How to access it

1. Update to a recent JetBrains IDE — with an IntelliJ IDEA Ultimate or
   PyCharm Pro subscription if you want the free AI tier in those two, because
   JetBrains states "The AI Free license tier is not available in Community
   Editions of PyCharm and IntelliJ IDEA, as well as in PyCharm Unified when
   used for free", and it is not available in Android Studio either.
2. Install the AI Assistant plugin from the AI Chat icon in the right sidebar
   (JetBrains says it is "not bundled with JetBrains IDEs"), then sign in with
   a JetBrains account. The AI Free tier is available, and JetBrains offers "a
   limited trial that includes 30 days of AI Pro usage". Starting the
   trial means you "link a payment card" to your JetBrains Account; if you buy
   nothing, you move to AI Free when it ends (checked 2026-11-28).

## Free and affordable access

- **Where you are decides whether you get the JetBrains AI service.**
  JetBrains publishes a territory limitation for JetBrains AI: usage "is only
  permitted in the following locations", followed by roughly 200 entries from
  Afghanistan to Zimbabwe. Mainland China is not on that list, and the
  separate China-region service has closed. JetBrains'
  [licensing docs](https://www.jetbrains.com/help/ai-assistant/licensing-and-subscriptions.html)
  say "Since July 13, 2026, the JetBrains AI service is no longer available in
  China," and that you "can still use AI Assistant there with your own API
  keys or third-party and local models" (checked 2026-11-28).

- Code completion and local models do not draw on AI Free's cloud quota.
  JetBrains' AI page lists "Unlimited code completion and next edit
  suggestions via JetBrains AI" with "Zero AI credit usage", and its licensing
  docs say AI credits "are consumed when you use AI features that rely on
  cloud models". Local models connect through Ollama or LM Studio, or any
  OpenAI-compatible endpoint
  ([custom-models docs](https://www.jetbrains.com/help/ai-assistant/use-custom-models.html)).
- **How limited that cloud quota is, in a number:** the licensing documentation
  states "3 AI credits per 30-days" for AI Free. That is the whole monthly cloud
  allowance for chat and agent work inside AI Assistant, so plan on the
  local-model route being the part you actually live in there.
- **Junie Lite is a separate free agent route.** Since October 2, 2026, every
  JetBrains account, free ones included, can run the Junie agent on Junie Lite,
  which its docs say currently runs on OpenAI GPT-6 Luna (the announcement
  named Qwen 3.6 27B, and JetBrains may change the model without notice), with
  no card and no published quota. It works in JetBrains Air and in Junie CLI,
  where a free JetBrains account is enough, but not inside AI Assistant. The
  docs call Lite a standing tier that does not expire, yet the same page says
  it "is available until 31 December 2026", the date the announcement gives
  ([Junie Lite docs](https://junie.jetbrains.com/docs/junie-lite.html), checked
  2026-11-28).
- Cheapest paid step for individuals: AI Pro at $10/month or $100/year; AI
  Ultimate is $30/month or $300/year
  ([JetBrains AI store](https://www.jetbrains.com/store/ai/), checked
  2026-11-28). AI Pro is also included in paid All Products Pack and
  dotUltimate subscriptions, but not in the free ones for students, teachers
  and classrooms. If you run out mid-month on a trial or paid plan, JetBrains
  says "you can purchase more to continue using AI features"; AI Free cannot
  buy extra credits (checked 2026-11-28).
- Local models are supported, so you can reduce cloud cost for privacy or budget.

## Good to know

- **Training and retention.** On JetBrains' free non-commercial licence,
  detailed code-related data sharing is on by default: full prompt text and
  source-code snippets go to JetBrains, which may use them to train its own
  models and keeps them for one year. Turn it off in Settings | Appearance &
  Behavior | System Settings | Data Sharing. Source: [data
  sharing](https://www.jetbrains.com/legal/docs/terms/product_data_collection/)
  (checked 2026-11-28).
- It is only useful inside JetBrains IDEs, so this is an ecosystem-lock-in choice.
- **The free tier is not a free IDE.** JetBrains' licensing docs say AI Free
  is not available in Android Studio, in the Community Editions of IntelliJ
  IDEA and PyCharm, or in PyCharm Unified when used for free, and that it is
  not automatically included in any IDE trial license (checked 2026-11-28).
  Without a paid or
  complimentary IDE license, an extension in a free editor is the cheaper
  route. Students are the exception: the
  [JetBrains Student Pack](opportunities/students/jetbrains-student-pack.md)
  gives the full IntelliJ IDEA and PyCharm free for non-commercial use while
  you study. Its AI part is a JetBrains AI Pro trial, after which the AI Free
  limits above apply.
- Three cloud credits go fast — expect the cloud side of the free tier to be an
  evaluation rather than a workflow.
- The agent can make changes across files — review its edits before accepting.
- The marketing pages do not spell the quota out. The figures above come from
  JetBrains' own AI licensing and subscription documentation — that is where
  to check them, rather than the product page.

## Lower-risk starter configuration

- Use a local model for the free unlimited completion when privacy or budget
  matters.
- Turn the agent loose only on a throwaway project first.
- Review agent edits across files before accepting them.
- Keep secrets out of chat prompts.
- Watch the free cloud quota — three credits per 30 days — so you know when
  you've hit it.

## Related

- Teaching a class: [JetBrains Teacher Pack](opportunities/educators.md#shelf-entry-jetbrains-teacher-pack)
  — verified educators can obtain IDE licences, while the classroom route
  adds course-level AI controls. An IDE licence and a cloud AI allowance are
  separate entitlements; check the AI tier before planning a lab.
- Category overview: [Editors & IDE assistants](tools/editors/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Understand the model: [Understanding agents](handbook/grow/understanding-agents.md)
- Free models: [Local models](tools/local-models/index.md)
- Habit to build: [Verify everything](handbook/practice/verify-everything.md)
