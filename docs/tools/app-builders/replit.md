---
title: Replit
sidebar_position: 5
description: A browser platform where an AI agent builds apps, with an editable code workspace and hosting.
level: newcomer
language: English (works with prompts in many languages)
cost: freemium
access: "Create a Replit account, verify your email, describe the app on the home page, and let the agent build it. As of November 2026 the free Starter plan is no longer available to new builders: eligible new builders can start a 3-day free trial of Replit Core, which needs a payment method, and Core then costs $20 a month, or $18 a month billed annually (checked 2026-11-28). Existing Starter builders keep a limited Free Mode allowance and one published app, whose link goes down after 30 days. Replit's terms require you to be at least 13, with a parent's or guardian's permission under 18, but the official pages do not publish exhaustive phone-verification rules or a country list beyond a U.S. sanctions clause, so the live sign-up flow may add checks (checked 2026-10-22)."
source: "https://replit.com/"
format: interactive
made_by: product-company
tags: [newcomer, freemium, tools, ai-free-tier, interactive, by-product-company]
maturity: established
access_account: free
access_account_source: "https://replit.com/pricing"
access_region: "Provider-supported jurisdictions under Replit Terms of Service (13+, or parent/guardian permission if under 18)"
access_region_source: "https://replit.com/terms-of-service"
access_status: open
last_checked: "2026-10-29"
---

Replit's agent converts plain-language requests into working software. Of the
builders here it covers a wide range: full-stack web apps, APIs, internal
tools, dashboards, mobile apps, games, and command-line tools, across different
languages and frameworks. The editor, database, authentication, storage, testing,
and publishing all live in one browser environment.

## Why it's here

A beginner can create a first app without writing any code, and there is room to
grow: experienced users can edit the source, configure databases and deployments,
and use Git. You own the agent-generated code — Replit says so explicitly — and
are responsible for reviewing it.

## How to access it

1. Go to [replit.com](https://replit.com/), create an account, and verify your
   email. A new builder then starts the 3-day Core trial from the
   [pricing page](https://replit.com/pricing), which needs a payment method.
2. Describe a non-sensitive, authorized app on the home page and let the agent
   create the project.
3. Refine it in the editor, then publish, or export the source via a Git remote.

## Free and affordable access

- **No free plan for new builders.** Replit's
  [Starter plan docs](https://docs.replit.com/billing/plans/starter-plan) say
  "As of November 2026, the Starter plan is no longer available to new
  builders." Eligible new builders can try a 3-day free trial of Replit Core
  after signup, and the
  [pricing help](https://docs.replit.com/help/pricing-and-plans) says "A
  payment method is required to start the trial" (checked 2026-11-28).
- Existing Starter builders keep a limited Free Mode allowance and only Lite
  build, which the Starter docs describe as a build experience for quick edits
  and targeted changes. In Replit's words, "Full build requires Core or Pro."
  The Free Mode docs say Starter builders must upgrade before using Power Mode
  or Max Mode (checked 2026-11-28).
- Existing Starter builders get one free published app, and "This published
  link will automatically go down after 30 days." It carries a "Made with
  Replit" badge containing your referral link, and removing the badge needs
  Core. A second published app needs Core or Pro.
- Paid access: the [pricing page](https://replit.com/pricing) lists Core at
  $20 a month, or $18 a month billed annually, and Pro at $100 a month, or $90
  a month billed annually. The
  [current pricing help](https://docs.replit.com/help/pricing-and-plans) says
  Core includes $20 in monthly credits and Pro adds tiered credits, but it
  still says "Core is $204/year", which does not match the pricing page, so
  confirm the amount at checkout. The
  [Core guide](https://docs.replit.com/billing/plans/replit-core) describes
  five collaboration seats and one active background task (checked
  2026-11-28).
- Students: Replit's
  [pricing help](https://docs.replit.com/help/pricing-and-plans) says it "runs
  an education program for students and educators" and that "Eligible students
  can also get discounted access through the education program", and leaves
  amounts and eligibility to the education page (checked 2026-11-28). Its
  replit.com/education link still returns a 404. The
  [student](https://replit.com/edu/students) and
  [educator](https://replit.com/edu/educators) pages return a shell to text
  readers and explicitly blocked an ordinary browser in this check. The
  [startup page](https://replit.com/startups) has the same limitation. Specific
  amounts, eligible locations, renewal terms and startup-credit conditions
  remain unverified; the readable pricing help confirms only that an
  education discount programme exists (retried 2026-10-29).
- Extra agent work and deployment can be billed pay-as-you-go, so cost is harder
  to predict. Replit overhauled its plans in early 2026 (a new Pro tier, a
  revamped Core, and the old Teams tier retired). The pricing page does not
  publish a revision date, so check the live page before committing.

## Good to know

- **Training and retention.** On the free Starter plan Replit collects your
  "code, project files, text, commands and prompts" and claims a legitimate
  interest in using data "to improve the accuracy of our machine learning
  technologies such as code generation". Source: [privacy
  policy](https://replit.com/privacy-policy) (checked 2026-10-22). Replit
  markets a no-training commitment on higher plans; that claim is not on the
  privacy policy, so check the plan page for the tier you are on rather than
  taking it from here.
- You can export and own the code: source can normally be exported and projects
  can use Git remotes, though enterprise administrators can optionally block ZIP
  export.
- Hosting is included but metered — production hosting and agent work draw credits
  or usage-based billing.
- Replit states that generated code must be reviewed for correctness, security,
  licensing, authentication, and access-control problems — so test it and run a
  security review before you share it —
  [verify everything](handbook/practice/verify-everything.md).

## Lower-risk starter configuration

- A new builder's 3-day Core trial needs a payment method, so read the plan and
  billing terms before you start it. If you already have the free Starter
  plan, it can publish one app without paying, but its link goes down after
  30 days, so treat it as a short demo.
- Understand the credit cliff: agent work and deployment draw credits and
  can bill pay-as-you-go, so costs are hard to predict — watch your balance.
- Export your source through a Git remote so you are not locked in.
- Replit says generated code must be reviewed for correctness, security, and
  access-control problems — do that before you share it.

## Related

- Category overview: [App builders](tools/app-builders/index.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md),
  [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Skill: [Prompting and context](skills/prompting-and-context.md)
- Access: [Hosting and deployment](tools/hosting-deployment/index.md)
