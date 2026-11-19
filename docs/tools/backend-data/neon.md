---
title: Neon
sidebar_position: 3
description: "Hosted PostgreSQL whose free plan sleeps when idle instead of pausing, with branches you can throw away."
level: intermediate
language: English
cost: free-tier
access: "Sign up and create a project. The free plan is listed at $0 with 0.5 GB storage and 100 compute-hours per project, 10 branches per project, and 5 GB of network transfer. Idle compute suspends after five minutes and wakes on the next query; the data stays put."
homepage: "https://neon.com/"
source: "https://neon.com/pricing"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Several cloud regions; you choose one per project"
access_status: open
access_account: free
last_checked: "2026-08-10"
---

Neon is hosted PostgreSQL that you reach with an ordinary connection string, so
any Postgres client or library works unchanged. Its distinctive feature is
branching: a copy of your database you can experiment on and delete.

## Why it's here

For a learner it removes the two worst parts of running a database — installing
one, and paying for it while nobody is using it. The
[plans page](https://neon.com/docs/introduction/plans) lists scale-to-zero on
the free plan as "Free: 5 min inactivity; cannot disable", which is exactly the
behavior you want on a practice project: it costs nothing while idle and you
cannot accidentally leave it running.

## How to access it

1. Create an account and select the free plan.
2. Create a project in a region near you.
3. Copy the connection string into an environment variable. It is a password:
   never paste it into a chat window, a public repository, or an AI prompt.
4. Keep your table definitions as `.sql` migration files in the repository so
   the database can be rebuilt from scratch.
5. Before a risky change, create a branch, test the migration there, and delete
   the branch afterward.

## Free and affordable access

- The plans table lists the free plan at "$0/month" with "0.5 GB/project"
  storage, "100 CU-hours/project", "10/project" branches, "5 GB included"
  public network transfer, "1" manual snapshot, "100" projects, and a history
  window of "6 hours, up to 1 GB-month" for instant restore (checked
  2026-08-10).
- Nothing on the free route asks for a card, so it stops rather than bills.
- Paid plans start above that; read the current
  [pricing page](https://neon.com/pricing) before you rely on any figure.

## Good to know

- **It sleeps, it does not pause.** After five idle minutes the compute
  suspends; the next query wakes it, which adds a delay of a second or two.
  Time your first request as well as your warm ones before you demo. There is
  nothing to do to "keep it alive" — unlike Supabase and Turso, an idle Neon
  project is not archived or paused, so no keep-warm job is needed.
- **What runs out instead is compute time.** The plans page says that on the
  free plan, "when you run out of CU-hours or public network transfer, your
  compute is suspended until the next billing period or until you upgrade" —
  that is the failure to plan for, and unlike idleness it does not fix itself
  with one query. It also states "None of these limits delete your data", so
  hitting a cap costs you availability, not the database.
- A branch isolates the database only. Emails, payments, file uploads, and
  third-party APIs still hit the real thing unless you point them somewhere
  else.
- The history window is a safety net for accidents, not a backup — and read the
  qualifier: it is "6 hours, up to 1 GB-month", described in the prose as
  "6-hour limit, capped at 1 GB of change history". A project churning more than
  that does not have six hours of history.
- **The export command.** Neon's docs say it "supports traditional backup
  workflows using `pg_dump` and `pg_restore`", and the backup guide's own
  example has the shape:

  ```bash
  pg_dump -Fc -v -d "<your Neon connection string>" -f mydatabase.bak
  ```

  Your connection string is a password — keep it in an environment variable and
  out of your shell history. Run this once now and restore it into a throwaway
  branch, so you find out today whether it works.
- Neon is now part of the Databricks Platform. Neon's current
  [brand announcement](https://neon.com/blog/new-neon-logo) states the completed
  ownership directly, while the managed database and Free plan remain live.
  Ownership and product integration can still change quotas or terms, so check
  the plans page again before a deadline.

## Related

- Overview: [Databases & sign-in](tools/backend-data/index.md)
- Start smaller: [Add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)
- Reference: [Official PostgreSQL documentation](learn/documentation/postgresql-docs.md)
- Budget: [Stretch free allowances](handbook/practice/what-ai-coding-costs.md#stretch-free-allowances)
