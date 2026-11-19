---
title: Turso
sidebar_position: 4
description: "Hosted SQLite-compatible databases with a useful free tier, embedded replicas, branching, backups, and usage-based paid plans."
level: intermediate
language: English
cost: free-tier
access: "Create a Turso account, then use the dashboard or CLI. Free currently includes 100 databases, 5 GB storage, 500 million monthly rows read, 10 million monthly rows written, 3 GB monthly sync, and one day of point-in-time restore."
homepage: "https://turso.tech/"
source: "https://turso.tech/pricing?frequency=monthly"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Service availability and database locations vary; no exhaustive public country list was found"
access_status: open
access_account: free
last_checked: "2026-08-12"
---

Turso is a managed database service with SQLite-compatible tooling. It is useful
when a project has outgrown a local file but does not yet need a large database
platform.

## Why it is here

The free plan is large enough for practice apps and small prototypes, while the
CLI and SQL workflow stay close to local SQLite. Turso also supports embedded
replicas and database branching, but those features have their own limits and
operational trade-offs.

## Start safely

1. Create an account and a database from the dashboard or CLI.
2. Keep the database URL and scoped token in environment variables.
3. Apply a schema kept in version control.
4. Add indexes before queries begin scanning large tables.
5. Export and restore a test copy before treating the database as important.

## Current access boundaries

- The [pricing page](https://turso.tech/pricing?frequency=monthly) lists Free at
  $0 with 100 databases, 5 GB storage, 500 million rows read, 10 million rows
  written, 3 GB sync, and one-day point-in-time restore. Developer currently
  starts at $5.99 per month; higher plans add usage and administrative controls.
- Rows read count work performed, not only rows returned. An unindexed query can
  consume much more allowance than its result size suggests.
- A one-day restore window is not an independent backup. Export a SQL dump and
  prove that it restores before relying on it.
- Turso's [platform roadmap](https://turso.tech/blog/upcoming-changes-to-the-turso-platform-and-roadmap)
  separated the hosted service from earlier libSQL-era features. Check current
  docs before copying older edge-replica, multi-database schema, or `ATTACH`
  tutorials.
- Client libraries and database projects have their own open-source licences;
  that does not make Turso Cloud an open-source or self-hosted service.
- Turso supplies database capacity, not application hosting, model inference,
  GPUs, monitoring, or a general cloud-credit grant.

## Security checklist

- Scope tokens to the smallest practical database and rotate exposed tokens.
- Keep privileged tokens out of browser code and public build logs.
- Validate authorization in the application; a database token is not a user
  permission model.
- Review data location, retention, recovery, and paid overage settings before a
  production launch.

## Related

- Overview: [Databases & sign-in](tools/backend-data/index.md)
- Start smaller: [Add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)
- Reference: [Official SQLite documentation](learn/documentation/sqlite-docs.md)
- Tutorial track: [Data & APIs](tutorials/data-and-apis/index.md)
