---
title: Zed
sidebar_position: 6
description: An open-source code editor with native AI and free bring-your-own-key access; Zed's own edit predictions now need the $10 Pro plan, and verified students get Pro free for a year.
level: intermediate
language: English (works with prompts in many languages)
cost: free-tier
access: "Download Zed for macOS, Linux, or Windows; the editor is free and needs no account to start. The Personal tier is \"$0 forever\" with \"Unlimited use with your API keys or external agents\"; it no longer includes Zed's own edit predictions, which need Pro at $10/month, but another provider such as GitHub Copilot or a local model can supply them (checked 2026-10-22). Zed's terms say you \"must be at least 18 years old to use the Service\", meaning those signed-in features rather than the open-source editor, and rule out U.S.-embargoed countries (checked 2026-10-22)."
source: "https://zed.dev"
tags: [intermediate, free-tier, tools, ai-free-tier, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_account: none
access_account_source: "https://zed.dev/pricing"
access_region: "Open-source editor with no local country gate; Zed-hosted AI plans require an OAuth account under Zed Terms of Service"
access_region_source: "https://zed.dev/terms"
access_status: open
last_checked: "2026-10-22"
---

Zed is a fast, open-source code editor with native AI: inline edit predictions
you can accept with a keypress, an assistant panel for chat and inline edits,
and support for plugging in external agents. It runs as its own desktop app.

## Why it's here

It's open source and free to run, and its free personal tier gives real AI if
you bring your own API key, a local model or an external agent such as Codex
CLI. Zed's own edit predictions now need Pro, but the free tier can take
predictions from GitHub Copilot or a local model instead.

## How to access it

1. Download Zed — the [download page](https://zed.dev/download) has builds
   for macOS, Windows and Linux. The editor is free and needs no account to
   start, and no credit card.
2. The Personal tier is free, but it includes no AI that Zed hosts: no
   hosted models and none of Zed's own edit predictions.
3. To use AI on it, add your own API key and pay the model provider
   directly, point Zed at a local endpoint, or connect an external agent
   such as Codex CLI.

## Free and affordable access

- **[Students: a free year of Pro](opportunities/students/index.md#shelf-entry-zed-student-plan).** Zed's docs say "The Zed Student plan
  includes unlimited Edit Predictions, $10/month in token credits, and all
  hosted AI models except Claude Fable, Claude Opus, GPT-6 Astra, GPT-5.5
  pro, and GPT-5.4 pro. The plan is available free for one year to verified
  university students." Eligibility is current enrolment
  at an accredited university and being at least 18; international students
  are eligible. Verification uses your university email plus a GitHub account
  older than 30 days, and the plan downgrades to Free after the year rather
  than billing you (checked 2026-10-22).
- **You cannot overspend on the student plan**, which is the part worth
  knowing before you start: the docs say "Student plan users cannot configure
  spend limits; usage is capped at the $10/month included credit", and "Once
  the spend limit is hit, we'll stop any further usage until your token spend
  limit resets." A hard cap, not a floor with billing on top.
- **If your university is not in the verification list, you are not stuck.**
  Zed verifies against JetBrains' open-source `swot` database of university
  domains and says "If your domain isn't listed, you can add it yourself,
  which will make it easier for fellow students to apply in the future too."
  Application trouble goes to education@zed.dev, where the page commits to a
  72-hour response.
- **A campus route, if you want more than a licence:** the Campus Ambassador
  program (2026 Edition) asks for enrolment "in an undergrad or master's
  program" and a commitment to "hosting +3 Zed events per year", and offers
  mentorship, interview practice, and support from the team. Applications go
  through a form linked from the education page.
- Personal: "$0 forever", with **"Unlimited use with your API keys or
  external agents like Claude Agent, Codex CLI, and more"** — you pay the
  provider, or $0 with a local model endpoint. **It no longer includes Zed's
  own edit predictions.** The 2,000 a month that this page used to record are no
  longer on the pricing page, and Zed's docs now say "Zed's hosted models and
  Edit Predictions require a Pro subscription." You can still get
  predictions on the free plan from another provider: the docs name "GitHub
  Copilot or a local model" (checked 2026-10-22).
- **The editor itself asks for nothing.** Zed's docs state "No authentication
  is required for the editor itself" — sign-in is only for collaboration and
  for AI that Zed hosts, such as Pro's edit predictions. Zed's
  [terms](https://zed.dev/terms) say you "must be at least 18 years old to use
  the Service", meaning those signed-in features rather than the open-source
  editor, and rule out U.S.-embargoed countries (checked 2026-10-22).
- Cheapest paid step: Pro at "$10 per month", which now carries the edit
  predictions ("Unlimited edit predictions") and includes "$5 of tokens", with
  "Usage-based billing beyond $5" at API list price plus 10% — so the sticker
  price is a floor, not a cap. The docs set a default spend limit of $10 on
  top, for $20 a month in total; set it to $0 to cap Zed at exactly $10. The
  14-day Pro trial, with $5 of GPT-6 Luna usage, needs no credit card and turns
  back into the free plan when it ends. A Business tier is $30 per seat per
  month (checked 2026-10-22).

## Good to know

- **Training and retention.** Zed's AI Privacy docs say Zed "does not retain
  your prompts or code context by default" and that provider agreements
  "prohibit training on your prompts or code context"; Edit Prediction
  training data is collected only if you toggle Training Data Collection in an
  open-source project. Source: [AI
  privacy](https://zed.dev/docs/ai/privacy-and-security) (checked 2026-10-22).
- Bring-your-own-key is the money-saver here: unlimited AI at only the model
  provider's cost, and $0 with a local model.
- The extension ecosystem is smaller than VS Code's, and it reached its first
  stable release only recently, so some language tooling still lags.
- External agents you plug in can run commands — review what they propose.

## Lower-risk starter configuration

- Bring your own key or point Zed at a local endpoint so inference cost stays
  visible and capped.
- Review edits from any external agent you plug in before accepting them.
- Work in a scratch project first.
- Don't paste secrets into the assistant panel.
- With a paid provider key, set a spending cap.

## Related

- Category overview: [Editors & IDE assistants](tools/editors/index.md)
- Official docs: [zed.dev/docs](https://zed.dev/docs/) — getting started,
  language support, AI configuration, and migration guides from VS Code,
  IntelliJ, PyCharm, WebStorm and RustRover.
- If you are a student: [student offers](opportunities/students/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Free models: [Local models](tools/local-models/index.md)
- Save money: [Stretch free allowances](handbook/practice/what-ai-coding-costs.md#stretch-free-allowances)
- Habit to build: [Verify everything](handbook/practice/verify-everything.md)
