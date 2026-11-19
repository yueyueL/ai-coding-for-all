---
title: Bolt
sidebar_position: 4
description: StackBlitz's in-browser prompt-to-code builder for full-stack web apps, with ZIP or GitHub export and free bolt.host hosting.
level: newcomer
language: English (works with prompts in many languages)
cost: freemium
access: Open bolt.new, create or sign in to a linked StackBlitz account, and describe your project; the Free plan needs no card. Bolt's terms require you to be 18 or older and bar use from comprehensively sanctioned countries (checked 2026-10-22). The official pages publish no full country list or phone-verification rule, so the live sign-up flow may impose additional checks.
source: "https://bolt.new/"
format: interactive
made_by: product-company
tags: [newcomer, freemium, tools, ai-free-tier, interactive, by-product-company]
maturity: established
access_account: free
access_account_source: "https://support.bolt.new/account/tokens"
access_region: "Provider-supported jurisdictions under StackBlitz Terms of Service (complete country list not published)"
access_region_source: "https://stackblitz.com/terms-of-service"
access_status: open
last_checked: "2026-10-22"
---

Bolt is a browser-based builder from StackBlitz that turns prompts into websites
and full-stack web apps. It generates and runs the application code inside a
development environment in your browser, and can create databases, authentication,
server functions, and hosted projects for you.

## Why it's here

On the free tier you can build, run, and host a small app without paying,
and you keep the code: a project can be downloaded as a ZIP or
synced to GitHub and continued in a normal editor.

## How to access it

1. Go to [bolt.new](https://bolt.new/), sign in with a StackBlitz account, and
   describe a non-sensitive, authorized project. The
   [terms](https://stackblitz.com/terms-of-service) say you "must be at least
   eighteen (18) years old" (checked 2026-10-22).
2. Let Bolt generate the files and preview, then refine with prompts or edits.
3. Download the project as a ZIP or sync it to GitHub to work on it elsewhere.

## Free and affordable access

- Free plan, from the [pricing page](https://bolt.new/pricing) (checked
  2026-10-22): "$0/month", "Free forever, no card required", "1M tokens/month"
  with a 300K daily token limit, "Public and private projects", and website
  hosting on a bolt.host address with Bolt branding.
- Note the shape of that pair: the monthly figure is not what you can spend in a
  day. One heavy day of debugging can hit the daily ceiling, and at that pace
  the month's tokens run out on the fourth day.
- Cheapest paid step: Pro at $25 a month billed monthly, per the
  [billing help](https://support.bolt.new/account-and-subscription/billing), or
  $18 a month billed annually ($216 a year), plus applicable taxes. It removes
  the daily token cap, starts at "10M tokens/month, rollover included", and
  adds custom domains and larger hosting limits. Teams is $27 per member a
  month billed annually, $324 a year (checked 2026-10-22).
- The pricing page does not publish a revision date; use the live page before
  relying on a quoted allowance.

## Good to know

- **Training and retention.** StackBlitz's privacy policy (updated 2026-09-22,
  in force for existing accounts from 7 October 2026) says that unless you opt
  out it may use Bolt prompts, outputs, interaction data and processed project
  files created from 7 October 2026 to "train, fine-tune, evaluate, benchmark,
  and improve" AI models, and may license de-identified datasets made from them
  to third parties. The opt-out is free on any plan, "through your account
  settings or by contacting privacy@stackblitz.com"; accounts in the EEA, the
  UK and Switzerland are excluded. Bolt Forge, its open-model mode on eligible
  plans, asks for consent to this use, and the opt-out does not cover Forge
  content. Content is kept while the account is active and deleted or
  anonymized "within a reasonable period" after closure. Source:
  [privacy policy](https://stackblitz.com/privacy-policy) (checked
  2026-10-22).
- You can export and own the code: ZIP download, open in StackBlitz, or GitHub
  sync. Netlify deployment is also supported for eligible projects.
- Free sites stop serving traffic once the monthly hosting allowance is used
  up: 10 GB of bandwidth and 333,333 requests, shared across your account
  ([hosting plans](https://support.bolt.new/bolt-cloud/hosting/plans)).
- Token consumption drives the limits and is hard to predict, especially during
  debugging; external integrations like payments or databases can add cost.
- Generated apps still need testing and a security review before you share them —
  [verify everything](handbook/practice/verify-everything.md).

## Lower-risk starter configuration

- The free plan hosts on a bolt.host address — you can publish
  without paying.
- Watch the token cliff: everything you do spends tokens and debugging burns them
  fast and unpredictably, so a stuck loop can drain your daily cap.
- Download the ZIP or sync to GitHub early so your code survives when the free
  allowance runs out.
- Test and security-review the app before sharing it.

## Related

- Category overview: [App builders](tools/app-builders/index.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md),
  [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Skill: [Prompting and context](skills/prompting-and-context.md)
- Access: [Hosting and deployment](tools/hosting-deployment/index.md)
