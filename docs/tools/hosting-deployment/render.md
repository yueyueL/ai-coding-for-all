---
title: Render
sidebar_position: 6
description: "Free full-stack hosting including a backend and a database — with two catches: free services sleep when idle, and the free database expires 30 days after you create it."
level: intermediate
language: English
cost: free-tier
access: "Sign up with a Git provider and deploy a static site, web service, or database. Free web services spin down after 15 minutes without inbound traffic, and the free Hobby workspace is capped at 5 GB bandwidth, 500 pipeline minutes, and 750 free instance hours a month. Free PostgreSQL is the sharp edge: it expires 30 days after creation."
source: "https://render.com"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Global"
access_status: open
access_account: free
last_checked: "2026-09-20"
---

Render is a full-stack cloud platform: its free workspace can host static
sites, real backends (Node.js, Python, Go, and more), one managed PostgreSQL
database, and a key-value store — deployed straight from a Git repository.

## Why it's here

Unlike static-only hosts, Render lets a learner run an actual backend or API
and a database on the same free plan, so you can grow from an HTML page to a
full-stack app without switching hosts, with free automatic HTTPS.

## How to access it

1. Sign up at [render.com](https://render.com) with a Git provider or email.
2. **New → Static Site** or **Web Service**, and connect your repo.
3. Set the build/start command, then deploy — you get a free `onrender.com`
   URL with HTTPS.
4. Add a custom domain (free TLS) any time.

## Free and affordable access

- Free ("Hobby") workspace, from Render's own pricing page and docs (checked
  2026-09-20): **5 GB** included bandwidth ("then $0.15 per GB"), **500** build
  pipeline minutes a month, and **750** free instance hours per workspace per
  calendar month, shared across your free web services. Render's FAQ says the
  Hobby plan "does not have a monthly fee". Static sites also get a free CDN.
- Free PostgreSQL is 1 GB, one per workspace, and **"Free Render Postgres
  databases expire 30 days after creation"** — there is then a 14-day grace
  period to upgrade before it is deleted. Read that twice: this is not an
  idle-pause you can wake with a query, it is a countdown from the moment you
  create it. Export your schema and data before the month is up, and plan on
  recreating the database (or paying) if the project outlives it.
- The free key-value store is one per workspace and holds nothing durably:
  "Whenever an instance restarts, all of its data is lost."

## Good to know

- **Free web services sleep.** The docs say Render "spins down a Free web
  service that goes 15 minutes without receiving any inbound traffic", and
  spinning back up takes about a minute — so the first visitor after a quiet
  spell waits. The filesystem is ephemeral (data resets on redeploy). Static
  sites do not sleep. If your 750 monthly instance hours run out, free services
  are suspended until the next month.
- **Recent cut:** an April 2026 plan change reduced free bandwidth to 5 GB, and
  that migration window has now closed: the changelog said any workspace still
  on a legacy plan would "automatically move to the corresponding new plan" on
  August 1, 2026 (checked 2026-09-20), so an older account should be showing you
  the numbers above rather than the old ones.
- Your code stays in your own Git repo, and the database is standard Postgres
  (exportable), so lock-in is low.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
