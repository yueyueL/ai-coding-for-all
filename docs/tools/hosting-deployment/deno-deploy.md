---
title: Deno Deploy
sidebar_position: 9
description: "Serverless hosting for JavaScript and TypeScript apps that Deno is shutting down about six months after its October 2026 announcement of joining Cloudflare."
level: intermediate
language: English
cost: free-tier
access: "Deno announced on 9 October 2026 that it is joining Cloudflare and that Deno Deploy will keep operating for six months before shutting down, with migration support to Cloudflare Workers for paying customers; Deno gives no exact closing day. Until then: sign in at console.deno.com, create an organization, then connect a Git repository or deploy from the CLI."
source: "https://docs.deno.com/deploy/"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Sign-up is global, but apps are served from 2 regions only (US and Europe) — expect higher latency elsewhere; more regions are self-host only"
access_status: check
access_deadline: "Deno announced on 2026-10-09 that Deploy will operate for six months before shutting down, with migration support for paying customers moving to Cloudflare Workers. No exact closing day is published."
access_deadline_source: "https://deno.com/blog/cloudflare"
access_account: free
last_checked: "2026-08-27"
---

Deno Deploy runs JavaScript and TypeScript in the cloud: you push serverless
functions and full apps, and Deno serves them with no server to provision. The
docs describe it as "a serverless platform for running JavaScript and TypeScript
applications in the cloud (or self-hosted on your own infrastructure)". It suits
APIs, dynamic sites, and small full-stack projects built with modern web
standards.

## Deno Deploy is shutting down (announced 9 October 2026)

Deno announced on 9 October 2026 that it is
[joining Cloudflare](https://deno.com/blog/cloudflare). Deploy will operate for
six more months before shutting down, with migration support for paying
customers moving to Cloudflare Workers. The announcement gives no exact
closing day; check current migration guidance before starting a project that
needs longer-term hosting. The same post says the Deno runtime gets one more year
of releases, after which Deno will end its own development of it; the runtime
stays open source.

## The platform changed in July 2026 — read this before any tutorial

The docs at [docs.deno.com/deploy](https://docs.deno.com/deploy/) carry a
sunset notice: "Deno Deploy Classic (dash.deno.com) and the subhosting v1 API
will be shut down on July 20, 2026." That date has now passed, so:

- **`dash.deno.com` is not the dashboard any more.** Almost every Deno Deploy
  tutorial written before 2026 sends you there. The current dashboard is
  `console.deno.com` — the docs say "Deno Deploy comes with an easy to use
  dashboard at console.deno.com."
- **Nothing moved for you.** The
  [migration guide](https://docs.deno.com/deploy/migration_guide/) states:
  "Your Deploy Classic projects at dash.deno.com are not automatically
  transferred. You will need to create new apps and redeploy." If you deployed
  anything here following a pre-2026 tutorial, assume you have an orphaned
  project and go look for it.
- **`deployctl` is on the way out.** The same guide says: "The `deployctl` CLI
  is also being sunset. Use the `deno deploy` subcommand instead." A copied
  `deployctl deploy ...` command from a blog post is the wrong tool now.
- Deno KV still exists on the new platform, but the guide notes existing KV data
  "is not automatically migrated", and that Deno queues
  (`Deno.Kv.enqueue()` / `Deno.Kv.listenQueue()`) "are not supported on the new
  Deno Deploy".

## Why it's here

The free plan includes **1 million HTTP requests a month** with
automatic HTTPS and custom domains — so a learner can host a real dynamic
backend, not just static files, at no cost. It pairs well with an AI
assistant for building and shipping a first API.

## How to access it

1. Sign in at [console.deno.com](https://console.deno.com) and create an
   organization — the docs list this as a required first step before you can
   deploy anything.
2. Create an app, then connect a GitHub repository or deploy from the CLI with
   the `deno deploy` subcommand.
3. Your app goes live with HTTPS on a free address built from the app and
   organization slugs — the docs' example is `my-app.acme-inc.deno.net`. Add a
   custom domain any time. Renaming the app breaks the old address; the docs
   warn that "any previous deno.net URLs pointing to the app will no longer work
   after renaming."

## Free and affordable access

- Free plan (checked on the
  [pricing page](https://deno.com/deploy/pricing) 2026-07-25): **$0/month**,
  **1M** HTTP requests/month, **20GB** egress, **50/org** custom domains,
  **20** active apps, **15h** CPU time, **350 GB-h** memory time, **1 GiB**
  volume storage, and **1 GiB** of KV storage.
- Note that custom domains are counted **per organization**, not per app.
- The pricing page does not document every signup or billing control. Check the
  live flow before enabling paid usage or exceeding the free-plan allowances.

## Good to know

- **It is not a global edge network any more.** The docs' own comparison table
  lists **2 regions** for Deno Deploy against **6** for Deploy Classic, and the
  migration guide spells it out: "The new Deploy currently has 2 regions, US
  (`us`) and Europe (`eu`), with the ability to self-host additional regions on
  your own infrastructure." If your users are in Africa, South Asia, Latin
  America, or Oceania, every request crosses an ocean — measure real latency
  from where your users actually are before you build on it. The docs add: "If
  your application is latency-sensitive and depends on specific regions, please
  plan accordingly."
- The runtime is Deno (web-standard APIs), so some Node.js-only libraries
  need adjustment; standard web code moves easily.
- Going past the free request or CPU budget means a paid upgrade — set
  expectations before you rely on it for anything busy.
- Your code stays in your own Git repo, so lock-in is low for the app itself.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
- Stay at $0: [free-tier and billing strategy](/docs/handbook/practice/what-ai-coding-costs#stay-free)
