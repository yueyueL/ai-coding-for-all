---
title: Lovable
sidebar_position: 2
description: A prompt-based browser builder for full-stack web apps, with GitHub synchronization and self-hosting support.
level: newcomer
language: English (works with prompts in many languages)
cost: freemium
access: Create a free account at lovable.dev and describe your app. Lovable's privacy policy says you must be 18 or older to create your own account; under-18s need a school or organization program (checked 2026-10-22). The checked official pages do not state an initial payment-card requirement or a full country list; verify the signup form.
source: "https://lovable.dev/"
format: interactive
made_by: product-company
tags: [newcomer, freemium, tools, ai-free-tier, student, interactive, by-product-company]
maturity: established
access_region: "Provider-supported jurisdictions (complete list not published)"
access_region_source: "https://lovable.dev/terms"
access_status: open
access_account: free
access_account_source: "https://docs.lovable.dev/introduction/create-an-account"
last_checked: "2026-10-22"
---

Lovable turns plain-language prompts into full-stack web apps using standard
web technologies. It builds web apps, not native mobile apps.

## Why it's here

You can test an idea on the free tier and keep the generated code. Lovable
states that users own their projects, generated code, and customer data.

## How to access it

1. Go to [lovable.dev](https://lovable.dev/), create an account, and enter a
   first description of a non-sensitive, authorized app. Lovable's
   [privacy policy](https://lovable.dev/privacy) says "You must be 18 or older
   to create your own Lovable account" (checked 2026-10-22).
2. Review the generated project and keep refining it with prompts or the editor.
3. To reach the code on the free plan, use the included Git sync with GitHub,
   GitLab or Bitbucket and clone from the connected repository. Direct
   "Download code" and in-editor "Edit code" are paid (Pro) features, so do not
   expect a download button on the free plan.

## Free and affordable access

- Free plan, from the pricing page (checked 2026-10-22): "a daily grant of 5
  build credits (up to 30 a month)", "monthly grants of 20 Cloud credits", and
  "4 credits usable by AI features built into user apps". Credits are consumed at
  different rates depending on task complexity. Publishing is possible on free
  because it draws the monthly Cloud credits.
- Read the two numbers together: the
  [plan docs](https://docs.lovable.dev/introduction/subscription-plans) say that
  on Free "you receive daily build credits for the first 6 days each month
  (6 × 5 = 30), then none until the next month starts", and unused daily
  credits expire at the end of each day. It is not a daily allowance you can
  spend thirty times.
- Cheapest paid step: Pro is $25/month for 100 credits, or $250 a year
  ($21/month) billed annually; Business starts at $50/month. These are the US
  dollar prices in the plan docs (checked 2026-10-22); the
  [pricing page](https://lovable.dev/pricing) mentions regional plans, so check
  the price shown for your country.
- **Students and teachers:** [Lovable for Students](opportunities/students/index.md#shelf-entry-lovable-for-students)
  is a paid discount for eligible Free-plan users, not free Pro access: 50% off
  Pro with 100 credits a month, billed monthly ($12.50 instead of $25). Verify
  with your school email; verification itself needs no card. The discount
  lasts up to 12 months, then regular pricing applies. Cancelling loses the
  discount and it cannot be reactivated (official offer checked 2026-10-22).
- The pricing page does not publish a revision date. Lovable's
  [13 June 2026 billing announcement](https://lovable.dev/blog/simplifying-billing)
  documents its move to a shared credit balance and a revised usage dashboard;
  check the live pricing and usage pages before committing.

## Good to know

- **Training and retention.** From 9 September 2026 Lovable’s docs say Free
  and Pro customer data — prompts, attached files, code, project files,
  generated outputs — may train its models unless you disable “Use my Lovable
  content for model training” in Account settings → Preferences → AI model
  training. Its [privacy policy](https://lovable.dev/privacy) keeps account
  data and customer content “while your account is open, then deleted or
  de-identified after it closes”, and opting out or deleting does not remove
  content from models already trained. Source: [model-training
  docs](https://docs.lovable.dev/features/business/data-opt-out) (checked
  2026-10-22).
- You keep the code, but know the free route: on the free plan, GitHub/GitLab
  Git sync is included, so your source is reachable through the synced
  repository and can be cloned, deployed elsewhere, or self-hosted. Direct code
  download and in-editor code editing are Pro features. The Lovable editor and
  AI service itself cannot be self-hosted.
- Moving a full app away may still mean migrating its database, authentication,
  file storage, environment variables, and third-party integrations.
- Credit-based building plus usage-based production costs can add up on heavy
  iteration or debugging.
- Whatever it ships, the app still needs testing and a security review before you
  share it — [verify everything](handbook/practice/verify-everything.md).

## Lower-risk starter configuration

- You can build and publish on the free plan; check the live plan page for its
  current daily and monthly credit limits before starting a larger project.
- On the free plan your source lives in the synced GitHub/GitLab repo (direct
  download and in-editor editing are paid), so connect Git early if you want
  the code.
- Watch the credit cliff: building spends daily credits and a live app spends
  usage-based credits, so heavy iterating or debugging can run you dry — check
  consumption as you go.
- Test and security-review anything before you share it.

## Related

- Category overview: [App builders](tools/app-builders/index.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md),
  [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Skill: [Prompting and context](skills/prompting-and-context.md)
- Access: [Hosting and deployment](tools/hosting-deployment/index.md)
