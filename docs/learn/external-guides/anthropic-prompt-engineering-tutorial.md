---
title: Anthropic Prompt Engineering Interactive Tutorial
sidebar_position: 8
description: "Anthropic's official hands-on Claude prompting course — free to read in full; interactive exercises use the metered Anthropic API."
level: newcomer
language: English
cost: free
cost_note: "Free to read; the exercises need an Anthropic API key, billed per token after free test credits for new users (amount not published)."
cost_source: "https://platform.claude.com/docs/en/about-claude/pricing"
access: "All 9 chapters and the answer key are free to read on GitHub with no account. Running the interactive exercises needs an Anthropic API key from console.anthropic.com. Anthropic's pricing FAQ says new users receive free credits to test the API but gives no amount or expiry; verify the issued terms rather than relying on third-party figures."
source: https://github.com/anthropics/prompt-eng-interactive-tutorial
tags: [newcomer, free, prompting, guides, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
last_checked: "2026-08-05"
---

This is Anthropic's official interactive prompt-engineering course: nine
chapters of Jupyter notebooks that take you from basic prompt structure to
building complex real-world prompts, with graded exercises and a
free-to-view answer key. A Google Sheets version is linked from the README.

## Why it's here

Prompting is the core skill this site teaches, and this is one of the most
complete structured courses on it — written by the company that makes
Claude. Every lesson and the answer key can be read on GitHub without any
account, so it is usable even with zero budget.

## How to get it affordably

- **Read for free:** open the notebooks directly on GitHub, or clone the
  repository. No account or payment needed.
- **Hands-on exercises:** create an Anthropic Console account at
  console.anthropic.com and get an API key. Anthropic's public pricing FAQ says
  "New users receive free credits to test the API" (checked 2026-11-28), but
  does not publish the amount, verification method, or a 14-day expiry.
  Promotional credits expire when stated at issue or after one year when no
  time is specified.
  The notebooks were written against a small older model whose API name
  reached retirement in April 2026 — swap in a current small model's
  name where the notebook sets the model, and the exercises run;
  the prompting techniques still transfer directly to current models.

## Good to know

- **Why this is labeled Free, not Free tier.** The course is the resource,
  and the course costs nothing forever. The API that runs its exercises is
  Anthropic's separate paid product, and this entry names it rather than
  hiding it in a label — the same rule that puts the
  [OpenAI Cookbook](learn/external-guides/openai-cookbook.md) on Free.
  If you want the exercises at $0 after the trial credit, run them against
  a [free-tier key](opportunities/model-apis/index.md) instead.
- There is no published permanent free API tier. New organizations can begin in
  an Evaluation rate-limit tier, but that is a usage limit—not a money grant.
- Console access is limited to Anthropic's supported regions; do not create an
  account from an unsupported location merely to run a free course.
- The examples are Claude-specific, but the techniques carry over to other
  AI tools.

**Last tested:** entry links and structure re-verified 2026-08-05 — the
repository is public and active, and the nine chapters, answer key, and Google
Sheets version are all still there. The interactive exercises were not
re-walked; verify any issued credit in Console before relying on it.

## Related

- [Prompting and context](skills/prompting-and-context.md) — the
  tool-neutral skill this course trains.
- [Free model APIs & trial credit](opportunities/model-apis/index.md) — free
  keys to run the exercises without the trial credit.
- [OpenAI Cookbook](learn/external-guides/openai-cookbook.md) — the
  OpenAI-side counterpart of the same patterns.
