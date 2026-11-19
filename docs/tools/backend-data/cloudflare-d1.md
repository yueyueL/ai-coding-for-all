---
title: Cloudflare D1
sidebar_position: 5
description: "A SQLite-style database for Cloudflare Workers whose free plan stops at a daily row budget instead of billing you."
level: intermediate
language: English
cost: free-tier
access: "Included with the free Workers plan on any Cloudflare account. The free budget is 5 million rows read per day, 100,000 rows written per day, and 5 GB of storage across up to 10 databases; when you hit a daily limit, queries stop until it resets at 00:00 UTC. There is no egress charge."
homepage: "https://www.cloudflare.com/products/d1/"
source: "https://developers.cloudflare.com/d1/platform/pricing/"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Automatic or jurisdiction-constrained Cloudflare placement; hints are not exact-location guarantees"
access_region_source: "https://developers.cloudflare.com/d1/configuration/data-location/"
access_status: open
access_account: free
last_checked: "2026-08-10"
---

D1 is Cloudflare's managed database. It speaks SQLite's dialect of SQL, and you
query it from a Cloudflare Worker rather than over a public connection string,
so it fits projects already deployed on Cloudflare.

## Why it's here

Its free plan is the clearest "it stops, it does not bill" database we found.
The Cloudflare docs say plainly: "When your account hits the daily read and/or
write limits, you will not be able to run queries against D1." For a learner
who is afraid of waking up to an invoice, that sentence is worth more than a
bigger allowance.

## How to access it

1. Create a free Cloudflare account — the same one behind
   [Cloudflare Pages](tools/hosting-deployment/cloudflare-pages.md).
2. Create a Worker, in the dashboard or with the `wrangler` command-line tool.
3. Create a D1 database and bind it to the Worker. The binding is how your code
   reaches the database — there is no connection string to paste into your
   source. (D1 is still reachable through Cloudflare's REST API with an account
   token, and `wrangler` deploys with one, so "no connection string" is not
   "no credentials": treat those tokens like passwords.)
4. Keep your schema as `.sql` migration files in the repository.
5. Deploy, then watch the rows-read counter in the dashboard.

## Free and affordable access

- The pricing page lists the Workers Free plan as "5 million / day" rows read,
  "100,000 / day" rows written, and "5 GB (total)" storage, and states "Free
  limits reset daily at 00:00 UTC" (checked 2026-08-10).
- The limits page adds a cap of "10 (Free)" databases at "500 MB (Free)" each,
  a 30-second maximum query duration, and seven days of Time Travel on Free.
- "There are no data transfer (egress) or throughput (bandwidth) charges for
  data accessed from D1."
- Going past those limits means moving to the paid Workers plan; see the
  [pricing page](https://developers.cloudflare.com/d1/platform/pricing/).

## Good to know

- Rows read means rows scanned: "Rows read measure how many rows a query reads
  (scans), regardless of the size of each row." A missing index can spend
  thousands of rows to return one.
- D1 scales to zero and does not bill idle capacity. The docs describe daily
  quota hard stops rather than an idle-pause timer, but they do not promise that
  an abandoned database can never be archived or lifecycle-managed. Export data
  you need to keep.
- **The export command**, from Cloudflare's import-and-export guide:

  ```bash
  npx wrangler d1 export <database_name> --remote --output=./database.sql
  ```

  Add `--no-data` for schema only or `--no-schema` for data only. Two documented
  limits are worth knowing before you rely on it: export "is not supported for
  virtual tables", including full-text-search tables, and a running export
  blocks other requests to that database — so do not run it against something
  people are using.
- D1 encrypts data with AES-256-GCM at rest and TLS in transit using
  Cloudflare-managed keys. A binding still does not decide *who* may read
  *which* row: application authorization remains your code's job. Test a
  signed-in user asking for someone else's data.
- SQL knowledge transfers anywhere; the Workers-and-bindings wiring around it
  does not. Expect to rewrite the plumbing if you move hosts.

## Related

- Overview: [Databases & sign-in](tools/backend-data/index.md)
- Same account, free hosting: [Cloudflare Pages](tools/hosting-deployment/cloudflare-pages.md)
- Same account, free model calls: [Cloudflare Workers AI](opportunities/model-apis/cloudflare-workers-ai.md)
- Reference: [Official SQLite documentation](learn/documentation/sqlite-docs.md)
