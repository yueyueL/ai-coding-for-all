---
title: Semgrep
sidebar_position: 5
description: A static-analysis tool with an open-source engine and editable rules for bugs, security issues, and risky dependencies.
level: intermediate
language: English (works with prompts in many languages)
cost: free-tier
access: "Install the CLI or IDE extension for standalone scanning at no cost, or sign in with GitHub or GitLab to connect repositories to the hosted platform. The LGPL-2.1 Community Edition engine is free to run locally; Semgrep-maintained rules can carry separate licences. The hosted Free edition is capped at 10 repositories and a maximum of 10 contributors, where a contributor is counted only for commits to a scanned private repository."
source: "https://semgrep.dev/"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, ai-free-tier, interactive, by-product-company]
maturity: established
last_checked: "2026-08-10"
---

Semgrep is a static-analysis tool that scans source code for bugs, security
problems, secrets, and risky dependencies using readable, editable rules. It
can run locally, in your IDE, from the CLI, inside CI/CD, or through
Semgrep-managed repository scans, and can post findings on pull requests.

## Why it's here

Its rules are transparent and customizable, so you can write guardrails for
patterns your AI tends to produce. It combines deterministic rules with
optional AI analysis, can detect suspicious or malicious-lookalike
dependencies, and offers a coding-agent plugin meant to scan and fix code as
it is generated. The open-source engine costs nothing beyond your own machine.

## How to access it

1. Install the CLI or an IDE extension for standalone scanning — no account
   needed for the open-source engine.
2. Or sign in with GitHub or GitLab at [semgrep.dev](https://semgrep.dev/) to
   connect repositories to the hosted platform.

No region restriction is noted in the research; verify on the official site.

## Free and affordable access

- The Community Edition engine is free and open-source under LGPL-2.1 and runs
  locally; Semgrep-maintained rules can use separate licences.
- The hosted Free Edition, from the pricing page (checked 2026-08-10), lists
  "Scan up to 10 repositories", "Maximum 10 contributors", "Cross-file analysis
  with Pro rules", "AI-powered detection, triage, and remediation", and
  "60 AI credits included".
- **Read the contributor rule before you assume you are over the limit.** The
  usage docs say Semgrep Code and Supply Chain are "free for organizations with
  10 or fewer monthly contributors", that a contributor is someone who made "at
  least one commit to a Semgrep-scanned private repository within the last 90
  days", and that "There are no contributor limits on public projects." So an
  open-source project with fifty contributors is not counted out of the free
  tier by its contributor list — private repositories are what count people.
  The repository cap is worded plainly as 10 repositories and is *not* qualified
  as private-only, so do not plan on unlimited public repos.
- Paid Teams starts at roughly US$30 per contributor per month for Code or
  Supply Chain; Secrets starts at about US$15. The pricing page shows no
  last-updated date (the usage limits doc was last updated April 30, 2026), so
  verify current allowances.

## Good to know

- When scans run locally or in your own CI, your source code need not leave
  that environment.
- Enabling the optional AI analysis sends relevant portions of files for
  processing; Semgrep states providers may not train on that submitted code —
  verify current terms.
- It is deterministic-first: repeatable findings rather than conversational
  review.

## Lower-risk starter configuration

- Start with the open-source engine locally — no account needed, and your code
  never leaves your machine.
- If you enable the optional AI analysis or the fix-it agent, run it on a copy
  or a branch first so a change you did not want is easy to discard.
- Treat findings as guardrails, not proof: review each one, and tune the rules
  to the patterns your AI tends to produce.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Skill: [AI in code review](skills/ai-assisted-code-review.md) — where a
  rule scanner sits beside an AI reviewer's security lens.
- Handbook: [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md)
- [CodeQL](./codeql.md) — GitHub's data-flow engine: a second, differently
  built static check beside this one.
