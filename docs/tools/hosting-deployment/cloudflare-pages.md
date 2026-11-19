---
title: Cloudflare Pages
sidebar_position: 3
description: "Free hosting for static sites and light full-stack apps, with unlimited bandwidth and automatic HTTPS."
level: newcomer
language: English
cost: free-tier
access: "Connect a Git repo (or upload a folder) in the Cloudflare dashboard. The free plan includes unlimited bandwidth, a free pages.dev address, custom-domain support, automatic HTTPS, and serverless functions within a daily request budget."
source: "https://pages.cloudflare.com"
format: interactive
made_by: product-company
tags: [newcomer, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Global"
access_status: open
access_account: free
last_checked: "2026-09-20"
---

Cloudflare Pages deploys a website from a Git repository and serves it from
Cloudflare's global network. It handles pure static sites **and** light
backend logic through serverless functions, so a beginner can start with a
portfolio and add an API route later without switching hosts.

## Why it's here

Its free plan is unusually generous — **unlimited bandwidth**, custom-domain
support, and automatic HTTPS — which makes it a strong choice when a static host's bandwidth caps would be a worry. Private
repositories work on the free plan too.

## How to access it

1. Create a free Cloudflare account.
2. In the dashboard go to **Workers & Pages → Create application → Pages**.
3. Connect a GitHub/GitLab repo (or upload a build folder directly).
4. Set the build command and output directory, then deploy.
5. The site is live on a free `*.pages.dev` subdomain with HTTPS; add a
   custom domain any time.

## Free and affordable access

The included `*.pages.dev` address is enough for a first project. A custom
domain is optional: linking a name you control does not include registering
or renewing that name. The [Pages custom-domain setup](https://developers.cloudflare.com/pages/configuration/custom-domains/)
and [domain-registration steps](https://developers.cloudflare.com/registrar/get-started/register-domain/)
describe those separate actions (checked 2026-10-20).

- Free plan (checked 2026-09-20): the product page no longer prints a free
  column — it now says only that "All plans come with unlimited sites, seats,
  requests, and bandwidth". The numbers sit on the limits page: 500 builds per
  month and "1 build at a time" on Free, "Builds will timeout after 20
  minutes", 100 custom domains per project, and up to 20,000 files per site at
  25 MiB each.
- The "unlimited sites" claim on the marketing page has one number behind it:
  the limits page states "Cloudflare Pages has a limit of 100 projects per
  account. This limit is not routinely increased."
- Dynamic **Pages Functions** are the one metered part. Cloudflare's functions
  pricing page says requests to them "count towards your quota for the Workers
  Free plan" — a shared 100,000 daily requests — while "On both free and paid
  plans, requests to static assets are free and unlimited. A request is
  considered static when it does not invoke Functions" (checked 2026-09-20).

## Good to know

- **Cloudflare now points new projects at Workers** (with static assets)
  rather than Pages: the Pages docs now open with "Are you sure you want to use
  Pages?" and "Start new projects with Workers" (checked 2026-09-20). Pages
  still works, stays free, and keeps similar limits,
  and a [migration guide](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/)
  exists if you move later — so this entry is still valid, but expect the
  dashboard to nudge you toward Workers.
- Static sites do not sleep — they are always on.
- Low lock-in for static sites (standard files in your repo). If you build on
  Cloudflare's serverless features, those are Cloudflare-specific and would
  need rework to move.
- Heavy dynamic use (past the daily function budget) forces a paid upgrade.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
