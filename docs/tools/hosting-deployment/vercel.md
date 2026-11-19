---
title: Vercel
sidebar_position: 5
description: "Full-stack hosting with Git-push deploys and automatic HTTPS; its free Hobby plan is limited to personal, non-commercial use."
level: newcomer
language: English
cost: free-tier
cost_source: "https://vercel.com/pricing"
access: "Sign up with a Git provider or email, connect a repo, and deploy. The Hobby plan is free and includes a Vercel domain and HTTPS, but is limited to personal, non-commercial use."
source: "https://vercel.com"
format: interactive
made_by: product-company
tags: [newcomer, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Provider-supported jurisdictions (personal, non-commercial Hobby use)"
access_region_source: "https://vercel.com/legal/terms"
access_status: open
access_account: free
access_account_source: "https://vercel.com/signup"
last_checked: "2026-07-28"
---

Vercel is a full-stack hosting platform (from the makers of the Next.js
framework) that deploys static sites, serverless functions, and full-stack
apps straight from a Git repository, with a global CDN and automatic
build-on-push.

## Why it's here

For a beginner building with a modern JavaScript framework, Vercel gives a
public URL, automatic HTTPS, and Git-push deploys with no server management.
The free **Hobby** plan has one important use restriction below.

## How to access it

1. Sign up at [vercel.com/signup](https://vercel.com/signup) with a Git
   provider or email.
2. Push your project to a Git repository (or start from a template).
3. Import the repo in Vercel and deploy.
4. The site is live on a free `*.vercel.app` URL with automatic HTTPS; add a
   custom domain in project settings.

## Free and affordable access

- Free Hobby plan, from Vercel's limits and
  [pricing page](https://vercel.com/pricing) (checked 2026-07-28):
  **100 GB** Fast Data Transfer a month, **1 million** function invocations,
  4 CPU-hours of Active CPU, **50** domains per project with free HTTPS, up to
  200 projects, **100 builds per hour**, and **100 deployments per day**. The
  hourly build and daily deployment limits are separate.
- **The hourly build figure changed, and this entry used to be wrong.** It said
  32 builds per hour. At our 2026-07-28 re-read, Vercel's limits page states for
  Hobby: "You are able to build 100 Deployments every 3600 seconds (1 hour)."
  The number 32 still appears on that page, but as "Custom Disk Size (GB) 32" and
  in an unrelated token rate limit — not as a build ceiling. If you planned
  around 32, you had less headroom than you needed to.
- Two smaller Hobby limits that catch people mid-project: a build may run for at
  most 45 minutes, only 1 deployment builds at a time, and runtime logs are kept
  for **1 hour** — so a bug you hear about in the afternoon may have no logs left.
- Hitting a limit pauses the feature (no paid overage on Hobby).
- Pro is about $20/seat/month with usage credit, then pay-as-you-go.

### Project-specific support

- [Vercel for Startups](opportunities/credits/index.md#shelf-entry-vercel-for-startups)
  is for eligible partner-backed startups, with application evidence and a
  payment method required. Credits can cover several Vercel services; normal
  billing begins when the credit or term ends.
- [Vercel Open Source Program](opportunities/memberships/index.md#shelf-entry-vercel-open-source-program)
  supports selected actively maintained projects. Applications are currently
  closed; the card records the published benefit and the status check.

These program pages were reopened on 2026-10-20. A public repository or a
startup idea alone does not establish acceptance.

## Good to know

- **The free Hobby plan is for non-commercial, personal use only.** The pricing
  FAQ puts it in one line: "Our Hobby plan is for personal, non-commercial use."
  Monetized or commercial sites are expected to move to a paid plan.
- On a personal Hobby account you cannot connect repositories owned by a Git
  *organization*: the docs state Vercel "does not support connecting a project
  on your Hobby team to Git repositories owned by Git organizations." Use a
  personal repo, or the import will simply not offer you the one you want.
- Standard sites move easily; Vercel-specific features would need rework to
  migrate.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
