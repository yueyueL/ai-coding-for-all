---
title: Best practices for Claude Code (official Anthropic guide)
sidebar_position: 11
description: Anthropic's free-to-read guide to agentic coding with Claude Code — planning, verification loops, and context management.
level: intermediate
language: English, with Anthropic's own translations in German, Spanish, French, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, and Simplified and Traditional Chinese
language_codes: [en, de, es, fr, id, it, ja, ko, pt, ru, zh-Hans, zh-Hant]
cost: free
cost_note: "Free to read; practising in Claude Code needs a paid subscription or usage credits."
access: "Read the official guide free with no account. Practicing in the product requires a paid subscription or usage credits; learners without that access can still apply its planning, context, and verification patterns in another agent."
source: "https://code.claude.com/docs/en/best-practices"
tags: [intermediate, free, guides, tools, prompting, reading, by-product-company]
format: reading
made_by: product-company
maturity: experimental
last_checked: "2026-08-05"
---

Anthropic's official best-practices guide for Claude Code, its
command-line coding agent. It covers verification loops,
explore-plan-code workflows, managing the context window, CLAUDE.md memory
files, hooks, skills, subagents, and running agents headlessly or in
parallel.

## Why it's here

It is one of the clearest write-ups of how professionals actually work
with coding agents: plan before you code, give the agent a way to check
its own work, keep the context small. The guide is free to read with no
account or login, and most of its techniques transfer to any coding
agent — not just the one it describes.

## Good to know

- The tool it teaches is paid: the free Claude.ai plan does not include Claude
  Code. Its plans, their prices, metered Console usage and the programmes that
  include it are kept in one place, under
  [free and affordable access](tools/terminal-agents/claude-code.md#free-and-affordable-access)
  on the Claude Code entry. It can also use Amazon Bedrock,
  Google Cloud, or Microsoft Foundry credentials supplied by an institution or
  employer; that shifts the bill rather than creating a free tier.
- If you cannot pay, you can still apply the same patterns in free
  open-source coding agents such as
  [Aider](tools/terminal-agents/aider.md),
  [OpenCode](tools/terminal-agents/opencode.md), or
  [Gemini CLI](tools/terminal-agents/gemini-cli.md).
- It is aimed at people already comfortable with coding and the command
  line — not a first step into AI tools.
- Anthropic publishes the same guide in full in
  [Japanese](https://code.claude.com/docs/ja/best-practices) and
  [Korean](https://code.claude.com/docs/ko/best-practices).
- Claude Code evolves quickly and the guide is actively updated, so
  specific features may shift — check the page for current details.
- [Anthropic Academy](learn/courses/ai-assisted-development/anthropic-academy.md)'s
  free **Claude Code in Action** course covers longer
  sessions, plan mode, compaction, CLAUDE.md, skills, hooks, permissions,
  routines, and code review. Enrollment needs only a free Skilljar account, but
  practicing paid product features still requires appropriate Claude access.
- [Claude Community Ambassadors](https://claude.com/community/ambassadors)
  is a rolling global route for experienced Claude community organizers. It
  provides event funding, monthly API credits, swag, and product access but no
  direct pay; selection requires community history, an interview, and ongoing
  event activity.
- [Claude for Startups](https://claude.com/programs/startups) offers unpublished
  API-credit amounts and higher limits to selected companies founded within
  four years that already received institutional equity funding. Bootstrapped
  founders may join community events but do not qualify for credits, and normal
  API billing starts automatically when awarded credit ends.

**Last tested:** entry links and structure re-verified 2026-08-05 — the guide
still reads without an account and still covers verification, plan-first
workflows, context management, CLAUDE.md, hooks, skills, subagents, and
parallel sessions. Its own steps were not re-walked, and the plan pricing and
free-credit details were not re-fetched — verify those on claude.com/pricing.

## Related

- [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely) — the tool-neutral
  version of these disciplines.
- [Claude Code](tools/terminal-agents/claude-code.md) — the tool this
  guide is written for.
- [Anthropic Academy](learn/courses/ai-assisted-development/anthropic-academy.md) —
  the free video companion to this written guide.
