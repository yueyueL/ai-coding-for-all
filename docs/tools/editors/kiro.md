---
title: Kiro
sidebar_position: 9
description: "AWS's spec-driven agentic development platform — an IDE, CLI, web, and mobile surface with a free tier of 50 monthly credits and no waitlist; web and mobile need a paid plan."
level: intermediate
language: English (works with prompts in many languages)
cost: free-tier
access: "Download free from kiro.dev and sign in with GitHub, Google or an AWS Builder ID — no waitlist, and the site states \"You do not need an AWS account to use Kiro\". The free plan includes \"50 credits\" a month (a credit is a unit of agent work; heavier models cost more credits per task) and \"Unused credits do not roll over to the next month\". Paid plans run $20–$200/month per user and need a credit card."
source: "https://kiro.dev"
tags: [intermediate, free-tier, tools, student, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_account: free
access_account_source: "https://kiro.dev/pricing/"
access_region: "AWS-supported jurisdictions under the AWS Service Terms (complete Kiro country list not separately published)"
access_region_source: "https://aws.amazon.com/service-terms/"
access_status: open
last_checked: "2026-10-22"
---

Kiro is AWS's agentic development platform, built around spec-driven
development: you describe intent, Kiro turns it into an executable spec,
and agents work against it. The site describes it as "Built and operated by
AWS" and now lists four surfaces: an IDE, a CLI, a web browser, and mobile.

## Why it's here

It is AWS's designated successor to Amazon Q Developer (which stopped
accepting sign-ups in May 2026), and its free tier lets you try
spec-first agentic work — the same plan-before-you-build
discipline this site teaches, productized.

## How to access it

1. Download from kiro.dev. The downloads page lists macOS (Apple
   silicon and Intel, each also as a `.pkg`), Windows (x64), and Linux
   as either a Debian/Ubuntu 24+ package or a universal build.
2. Sign in with GitHub, Google or a free AWS Builder ID for the free plan.
   AWS IAM Identity Center sign-in is for Kiro Enterprise, which has no free
   tier (checked 2026-10-22).
3. Start in a disposable project and watch the credit meter — a bigger
   model burns credits faster than the default.

## Free and affordable access

- **Students at 133 listed universities get a free year.** Kiro's students
  page offers "1,000 credits per month free for one year", the same monthly
  allowance as the $20 Pro plan, with "No credit card required". You verify
  through SheerID with a university email. Check the list before you plan
  around it: beyond the United States and Canada it now names schools in
  Brazil (USP, UNICAMP, Insper and others), Mexico, Colombia, Chile, Europe,
  Singapore, Malaysia, Indonesia, South Korea and Japan, but none in Africa
  or South Asia. The terms, last updated September 8, 2026, set no residency
  rule: you must be 18 or older, currently enrolled at a participating
  university, and use a Kiro account created with that university's email
  address. Credits do not roll over, you cannot buy add-on credits during the
  year, and the account "will be automatically downgraded to the Kiro free
  tier" when the year ends. If your school is missing, the page lets you
  submit your university email, and Kiro says it "will be expanding to more
  universities soon" (checked 2026-10-22).

- Free plan: "50 credits" a month, with access to open-weight models
  plus one frontier model. "Unused credits do not roll over to the next
  month." The web and mobile apps need a paid account (checked 2026-10-22).
- Paid: $20/month, $40/month, $100/month and $200/month by tier, each
  with a larger credit bundle (1,000 up to 10,000 credits). Extra
  credits are priced at "$0.04/credit". Upgrading needs a credit card and
  a billing address in a country on the
  [pricing page](https://kiro.dev/pricing/) list, which leaves out, for
  example, Nigeria, Kenya, Egypt, Pakistan, Vietnam, Turkey and Ukraine
  (checked 2026-10-22).
- The pricing model has "no daily or weekly rate limits", but free-tier
  model access itself is "subject to rate limits" — so the meter you
  watch is the credit balance, not a clock.

## Good to know

- **Data:** on the free and individual plans, AWS says "content may be
  used for service improvement" — there is a documented opt-out in
  settings; use it if that matters to you. Paid organization routes
  via IAM Identity Center are excluded from training per AWS.
- 50 credits is enough to evaluate the workflow, not to live in it —
  treat the free tier as a trial with a meter.
- No Windows ARM build (checked 2026-10-22).

## Lower-risk starter configuration

- Start in a disposable project and watch the credit meter — a bigger model
  burns credits faster than the default.
- Turn on the training opt-out in settings first if your code matters.
- Review the spec and the agent's edits before applying them.
- Keep secrets out of prompts and specs.
- Treat the free tier as a trial with a meter — don't build a workflow that
  assumes more than the monthly credits.

## A route that is not limited to listed universities

Kiro's **Ambassador program** gives accepted ambassadors "A full year of
premium Kiro", plus private betas, event credits, and monthly calls with the
product team — and unlike the student tier it is not tied to a named-university
list: the FAQ says "We welcome builders from all countries or regions where
Kiro is available", though that link lists AWS regions rather than countries,
so check it first. It asks a lot back, and is a selective application rather than a
signup: ambassadors "sign an NDA", must "Create Kiro content or host a
community event at least once a month", join 60% of private betas, and give
quarterly feedback — Kiro estimates "at least 3-4 hours" a month, for "one (1)
year from the date of acceptance". Reviewed on a rolling basis (checked
2026-10-22).

## Related

- Category overview: [Editors & IDE assistants](tools/editors/index.md)
- The habit it productizes: [plan before you build](skills/plan-before-you-build.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Safety: [security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Budget: [understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free)
