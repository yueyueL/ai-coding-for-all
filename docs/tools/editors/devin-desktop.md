---
title: Devin Desktop (formerly Windsurf)
sidebar_position: 5
description: Cognition's local code editor and local/cloud agent manager, renamed from Windsurf (earlier Codeium), with a limited Free plan.
level: intermediate
language: English (works with prompts in many languages)
cost: freemium
cost_source: "https://devin.ai/pricing"
access: "Download a current macOS, Windows or Linux build, install it and sign in to a Devin account. Free is listed at $0 with a light agent quota, limited models, unlimited inline edits and Tab completions (checked 2026-10-22). Paid plans and extra usage require billing information. The terms say users must be at least 13, while the current privacy policy says the services are not intended for people under 18 (checked 2026-10-22)."
source: "https://devin.ai/desktop"
tags: [intermediate, freemium, tools, ai-free-tier, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_region: "Provider-supported jurisdictions and operating systems"
access_region_source: "https://cognition.com/legal/platform-terms-of-service"
access_status: open
access_account: free
access_account_source: "https://devin.ai/pricing"
last_checked: "2026-10-22"
---

Devin Desktop is Cognition's local editor and agent manager. It was previously
called Windsurf, and Codeium before that. The current product can edit files,
run commands and manage local ACP-compatible agents or Cognition-hosted Devin
sessions.

## Why it's here

The $0 plan provides a practical route to an agent-oriented editor on a local
machine. The important boundary is hybrid execution: the application is local,
but selected models, cloud agents, integrations and account services can still
send code and prompts to provider infrastructure.

## How to access it

1. Use the official [download page](https://devin.ai/download) and select the
   build for macOS, Windows or Linux and the correct architecture.
2. Check the operating-system and Linux library requirements shown for that
   build, then install and sign in to a Devin account.
3. Start on a disposable repository or fresh branch, keep command approvals on,
   and inspect every diff before merging.
4. Choose deliberately between a local agent and a hosted Devin session. A
   local editor does not make a remote model local.

The old page's Mac-only warning is no longer correct: the current download
surface publishes macOS, Windows and Linux packages.

## Free and affordable access

The [pricing page](https://devin.ai/pricing) lists Free at $0 with a light agent
quota, limited model availability, unlimited inline edits and unlimited Tab
completions. It does not publish a fixed number of messages, tasks, tokens or
compute hours (checked 2026-10-22).

Paid individual plans add larger quotas and hosted-agent access: Pro is $20 a
month and Max $200 a month. Teams is $80 a month for the team plus $40 a month
per full developer seat, with centralized billing and priority support. Extra
usage is metered at API pricing (checked 2026-11-12).
Verify the live price, tax, included allowance and reload controls before
paying.

Paid subscriptions and usage charges require a payment method under the current
terms (checked 2026-10-22). Confirm the current free-plan quota and upgrade
behavior before relying on it for a deadline.

## The rename and product boundary

Cognition announced the [Windsurf to Devin Desktop rename](https://devin.ai/blog/windsurf-is-now-devin-desktop)
in June 2026 as an over-the-air update. Older Windsurf and Codeium pricing or
privacy posts do not establish the current plan. Use Devin's current pricing,
documentation, terms and privacy policy.

Desktop is not the same thing as the hosted Devin agent, but both now share an
account and plan family. JetBrains integrations and third-party ACP agents can
have separate licences, billing, model and data rules.

## Security and data boundaries

- An agent that can run commands can delete files, expose secrets, install
  packages or send data through tools. Use a fresh branch, narrow repository
  access and keep credentials out of readable files.
- Cognition's current terms allow Customer Data to train models by default.
  Paid users can opt out; a Team administrator controls the Team opt-out. The
  resulting provider ZDR still has safety, abuse and legal-process exceptions
  (checked 2026-10-22).
- Free users have no published training opt-out. Do not put confidential,
  regulated or third-party code into Free without authorization.
- The terms say users must be at least 13, while the current privacy policy says
  the services are not intended for people under 18 (checked 2026-10-22).
  Apply the stricter under-18 boundary until Cognition reconciles the sources.
- Generated code and actions are not guaranteed correct. Keep backups, review
  diffs and commands, run tests, and preserve repository protections.

## A separate startup program

[Devin for Startups](https://devin.ai/startups) is a separate rolling program,
not part of Free. The page lists two steps, apply and get approved, and does
not require a paid Team plan before applying (checked 2026-10-22).
Approval adds $15,000 of credits; the advertised additional $50,000 is a
one-to-one match that requires the customer to reload $50,000.

## Related

- Category overview: [Editors & IDE assistants](tools/editors/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Safety: [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
