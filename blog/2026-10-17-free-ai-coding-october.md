---
title: "Free AI coding in October 2026: what got smaller, and what opened up"
description: Gemini and v0 trimmed their free plans; JetBrains, Qoder and Ollama opened free ways in; Claude Haiku 5.5 arrived at a much lower API price than Haiku 4.5; and Kiro's free student year covers schools in Latin America and Southeast Asia.
authors: hub
tags: [models, tools, free-tier, students]
---

This was a busy month for new models, and many of them start on a paid plan. Some free plans also got smaller, but a few new free ways in opened up.

{/* truncate */}

## Free plans that got smaller

**The free Gemini app now answers mostly with Flash-Lite.** Starting October 9, if you use [Gemini](/docs/tools/chat-assistants/gemini) without a Google AI plan, [most prompts go to Flash-Lite](https://support.google.com/gemini/answer/17004136). Auto, the default setting, may still send harder prompts to Flash or Pro. If you turn off smart model selection, every answer uses Flash-Lite. Usage limits still [refresh every 5 hours](https://support.google.com/gemini/answer/16275805?hl=en), up to a weekly limit. For your own code, a [Google AI Studio](/docs/opportunities/model-apis/google-ai-studio) key gets Gemini 3.8 Flash [free of charge](https://ai.google.dev/gemini-api/docs/pricing).

**v0's Free plan lists 7 messages a day.** The [pricing docs](https://v0.app/docs/pricing) for [v0](/docs/tools/app-builders/v0), last updated October 16, show that daily limit. New users who sign up under its one-time Free credit offer get $5 once. It doesn't renew. If you were already on Free, you keep your $5 monthly allowance.

## New ways in that cost nothing

**Junie Lite lets you use the Junie coding agent for free.** On October 2, JetBrains [introduced Junie Lite](https://junie.jetbrains.com/blog/junie-lite/), a free tier of [Junie](/landscape?q=Junie#landscape-entry-junie) for every JetBrains account, free ones included. JetBrains says usage is "virtually unlimited" and that it isn't a trial. Still, a footnote says the offer is valid until December 31, 2026. It runs Qwen 3.6 27B for now. Sign in to use it in JetBrains Air inside your IDE, or in Junie CLI.

**Qoder gives 100 free credits a day.** Since September 18, individual [Qoder](/landscape?q=Qoder#landscape-entry-qoder) users, Free plan included, can [claim 100 credits](https://docs.qoder.com/events/100credits) once a day in the desktop app. Each claim lasts 30 days, and a missed day can't be claimed later. Qwen3.8-Flash also [uses no credits](https://docs.qoder.com/events/flashoffer), until an end date Qoder will announce in advance.

**Beam is free on Ollama Cloud for a limited time.** On October 16, Ollama made Beam, Reflection's first open-weight model, [free on Ollama Cloud](https://ollama.com/blog/reflection-beam), with no end date given. It's released under Apache 2.0 and designed for software engineering. With the latest [Ollama](/docs/tools/local-models/ollama) installed, run `ollama run beam:cloud`, or `ollama launch opencode --model beam:cloud` to use it in OpenCode. You'll need to [sign in](https://docs.ollama.com/cloud) to use cloud models.

**ChatGPT Free is getting GPT-6 Luna in the Codex desktop app.** On September 22, the [Codex changelog](https://learn.chatgpt.com/docs/changelog) said Free and Go users can access Luna in the desktop app. The [Codex pricing page](https://learn.chatgpt.com/docs/pricing) lists it for Free and for Go ($8/month), "subject to rollout". The [CLI](/docs/tools/terminal-agents/openai-codex) and IDE extension are listed from Plus ($20/month) up, or with an API key at API prices. On October 14, GPT-5.5 [retired from Codex](https://learn.chatgpt.com/docs/changelog) for anyone signed in with ChatGPT, so update any script or setting that picks it.

## New models, and what they cost

**Claude Haiku 5.5 is the lowest-priced Claude on the API.** Anthropic released [Haiku 5.5](https://www.anthropic.com/news/claude-haiku-5-5) on October 7, after [Opus 5.5](https://www.anthropic.com/news/claude-opus-5-5) and [Sonnet 5.5](https://www.anthropic.com/news/claude-sonnet-5-5) in late September. On the [Claude API](/docs/opportunities/model-apis/anthropic-api), it [costs](https://platform.claude.com/docs/en/about-claude/pricing) $0.10 per million input tokens and $0.50 per million output tokens for prompts up to 100,000 tokens. Anthropic says that is 90% lower than Haiku 4.5. Longer prompts cost $0.50 input and $2.50 output per million tokens. Chat on [Claude](/docs/tools/chat-assistants/claude)'s [Free plan](https://claude.com/pricing) still costs nothing. [Claude Code](/docs/tools/terminal-agents/claude-code) still starts at Pro: $20 billed monthly, or $17 a month billed annually ($200 up front).

**Gemini 4 Argon has no free tier.** It became [generally available](https://ai.google.dev/gemini-api/docs/changelog) in the Gemini API on October 13. The [pricing page](https://ai.google.dev/gemini-api/docs/pricing) says it "is not available on the Free tier or on the Google AI Pro plan." Standard paid use costs $2 input and $10 output per million tokens through November 30, then $4 and $20 from December 1. Batch and Flex requests cost half as much. In the [Gemini app](https://blog.google/innovation-and-ai/products/gemini-app/gemini-4-argon-availability/) and [Antigravity](https://antigravity.google/pricing), though, it's for Google AI Pro and Ultra subscribers.

**Gemini 2.5 is closed to new users.** Since September 18, the Gemini API [limits its 2.5 models](https://ai.google.dev/gemini-api/docs/changelog) to people who have used them before. If a course names a gemini-2.5 model, use 3.8 Flash or 3.5 Flash-Lite, as Google advises for new projects. Both are free of charge on the [free tier](https://ai.google.dev/gemini-api/docs/pricing).

**Copilot's new models are on paid plans.** New in [GitHub Copilot](/docs/tools/editors/github-copilot): GPT-6 Sol and Luna ([September 22](https://github.blog/changelog/2026-09-22-openais-gpt-6-sol-and-gpt-6-luna-now-available/)), Claude Haiku 5.5 ([October 7](https://github.blog/changelog/2026-10-07-claude-haiku-5-5-in-github-copilot/)) and Gemini 4 Argon ([October 13](https://github.blog/changelog/2026-10-13-gemini-4-argon-in-github-copilot/)), among others. Luna and Haiku 5.5 start at Copilot Pro, $10 a month, and Sol and Argon at Pro+, $39 a month. GitHub bills these models by usage, from your plan's [monthly AI credits](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing). On [Copilot Free and Copilot Student](https://docs.github.com/en/copilot/get-started/plans), models come "through auto model selection only", so you can't pick these by name. GitHub says verified teachers and maintainers of popular open source projects may be eligible for free Copilot Pro.

## Prices that moved

**Cursor's $8 plan runs only Grok models.** On October 12, a Cursor [forum post](https://forum.cursor.com/t/introducing-the-x-subscription/174450) introduced The X Subscription, which bundles Grok, Grok Bot, Cursor and X Premium. The [pricing page](https://cursor.com/pricing) for [Cursor](/docs/tools/editors/cursor) still lists a $0 Free plan, with limited agent and Chat requests. Plus costs $8 a month, and its footnote reads "Only Grok models are available on this plan". Premium, at $30 a month, adds third-party models, billed by usage at API list price.

## For students

**Kiro's free student year covers more than 130 schools.** [Kiro's student terms](https://kiro.dev/students/terms/), last updated September 8, give up to a year of [Kiro](/docs/tools/editors/kiro) as 1,000 credits a month. You must be 18 or older, enrolled at a listed university, and signed up with its email. The [list](https://kiro.dev/students/) includes schools in Brazil, Colombia, Chile, Mexico, Indonesia, Malaysia and Singapore, such as USP, UNAL and Binus. It has no schools in Africa or South Asia yet. No credit card is needed. If your school is missing, submit your university email there. Meanwhile, Kiro's [free plan](https://kiro.dev/pricing/) includes 50 credits.

Some of our guides still show the older details, and we're updating them. Until then, go by the official pages linked above.
