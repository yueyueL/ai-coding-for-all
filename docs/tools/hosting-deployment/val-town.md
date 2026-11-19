---
title: Val Town
sidebar_position: 10
description: "A browser-based serverless playground for JavaScript and TypeScript that publishes functions as URLs on a free plan."
level: newcomer
language: English
cost: free-tier
access: "Sign up at val.town and write a 'val' in the browser; the free tier includes unlimited public vals and 100,000 runs a day, each up to 1 minute. It has no private vals, no custom domains, a 15-minute minimum cron interval, and email handlers that can only email you."
homepage: "https://www.val.town/"
source: "https://www.val.town/pricing"
format: interactive
made_by: product-company
tags: [newcomer, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Global"
access_status: open
access_account: free
last_checked: "2026-08-27"
---

Val Town is a browser-based playground for small serverless functions
("vals"): you write JavaScript or TypeScript in the editor, and it instantly
becomes a live HTTP endpoint, a scheduled cron job, or an email handler — no
setup, no deploy step, no server. It has an AI assistant built in.


## Reachability note

From some networks (checked 2026-08-27), `val.town` may show a Cloudflare "Just a moment…" / HTTP 403 challenge before the app loads. If that happens, try another network or a different free host such as [GitHub Pages](./github-pages.md) or [Cloudflare Pages](./cloudflare-pages.md), and return here when the site is reachable.

## Why it's here

For learning how HTTP endpoints, webhooks, and cron jobs actually work, it
removes almost all friction: type a function, get a URL. The free tier
includes **unlimited public vals** and **100,000 runs a day**, so a
beginner can build and share tiny working programs at no cost.

## How to access it

1. Sign up at [val.town](https://www.val.town) with an email or a Git
   provider.
2. Create a val in the browser editor; it runs and gets a URL immediately.
3. Make it an HTTP handler, a cron job, or an email handler — but read the free
   tier's shape below first, because two of those three are narrower than they
   sound.

## Free and affordable access

Checked on the [pricing page](https://www.val.town/pricing) 2026-07-25. The
free column reads, verbatim:

- **"Unlimited public vals"**, **"100,000 runs / day"**, and
  **"1 min wall clock time / run"** — the headline numbers, and they are real.
- **"No custom domains"** — your project lives on a `val.town` address until
  you pay.
- **"15 min cron intervals"** — the floor, not a default. A "run this every
  minute" job is not possible here; the paid tier is where
  "1 minute cron intervals" appears.
- **"3 days log retention"** — a bug you notice on Monday morning may have no
  logs left from Friday.
- **"Email yourself"** — email handlers on the free tier reach *your own*
  address. "Email anyone" is a paid-tier line, so the classic beginner project
  ("a daily reminder emailed to my friend") does not work at $0.
- **"MCP integration"** is included on the free tier.
- The pricing page does not document every signup or billing control. Check the
  live flow before enabling paid usage or exceeding the free-plan allowances.

## Good to know

- **The free tier has no private vals at all** — not "public by default". The
  pricing page lists "2,000 private vals" as a paid-tier feature and lists no
  private-val allowance on Free. So there is no toggle to find: never put an API
  key, a token, a password, or anyone's personal data in the code of a val while
  you are on the free tier. Val Town's docs say you can store secrets, keys, and
  API tokens as environment variables from the val's sidebar — do that instead,
  and see [security basics](handbook/practice/security-basics-for-ai-coding.md).
- The 1-minute run cap and per-day limit make it ideal for small endpoints,
  bots, and experiments — not for heavy or long-running workloads.
- It is a niche platform; treat it as a fast learning-and-prototyping space
  rather than where a large project lives long-term.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
- Stay at $0: [free-tier and billing strategy](/docs/handbook/practice/what-ai-coding-costs#stay-free)
