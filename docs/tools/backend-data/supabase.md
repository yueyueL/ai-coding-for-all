---
title: Supabase
sidebar_position: 2
description: "Hosted PostgreSQL, authentication, storage and APIs on a free plan that pauses idle projects and does not include automatic backups."
level: newcomer
language: English
cost: free-tier
cost_source: "https://supabase.com/pricing"
access: "Create an account and choose a supported project region. Free currently allows two active projects, a 500 MB database per project, 50,000 monthly active users, 5 GB uncached plus 5 GB cached egress, and 1 GB storage. Free projects can pause after one week of insufficient activity. Pricing does not require checkout for Free; whether a card is collected at signup is unknown."
homepage: "https://supabase.com/"
source: "https://supabase.com/pricing"
format: interactive
made_by: product-company
tags: [newcomer, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Choose from Supabase's currently supported project regions"
access_region_source: "https://supabase.com/docs/guides/platform/regions"
access_status: open
access_account: free
access_account_source: "https://supabase.com/pricing"
last_checked: "2026-08-10"
---

Supabase is a hosted PostgreSQL service with authentication, file storage,
realtime updates and generated APIs. You manage a project in a browser and
connect an application with a project URL and keys.

## Why it's here

It is a direct route from local data to a shared PostgreSQL backend. The free
plan is large enough for learning and small prototypes, but its pause, backup,
billing and security boundaries need to be understood before it holds data you
care about.

## How to access it

1. Create a Supabase account and a Free organization.
2. Create a project in one of the [currently supported regions](https://supabase.com/docs/guides/platform/regions).
3. Store the generated database password and service-role key outside the
   repository. A browser-safe public key is not a substitute for access rules.
4. Enable row-level security and test both signed-out and wrong-user requests.
5. Export a real backup before the project matters.

The Free route is listed at $0. The checked pricing page does not send a Free
user through checkout, but the current [terms](https://supabase.com/terms)
allow Supabase to require payment-method preauthorization or validation when an account is
created or before services are provisioned. Treat initial card collection as
**unknown** and stop if the signup flow asks for a payment method you do not
want to provide.

## Free and affordable access

The [pricing page](https://supabase.com/pricing) currently lists:

- two active Free projects;
- a 500 MB database per project and shared compute with 500 MB memory;
- 50,000 monthly active users;
- 5 GB uncached plus 5 GB cached egress; and
- 1 GB file storage and community support.

Free also has shorter log retention and no uptime SLA or paid email support.
Quotas belong to the current plan, not to a permanent contract; verify them
again before a launch.

## Pause and recovery

The [pausing guide](https://supabase.com/docs/guides/platform/free-project-pausing)
says a Free project can pause after one week of insufficient database
activity. A few real requests per day are typically enough, and Supabase sends
a warning before pausing. A scheduled query can keep a legitimate demo active,
but do not manufacture traffic merely to evade plan rules.

A paused project can currently be restored from the dashboard for up to one
year. Restoration is a recovery route, not an uptime guarantee. Store the
warning email where you will see it and test the restore flow before a demo.

## Backups and exit

Automatic daily database backups cover paid plans, not Free. The
[backup guide](https://supabase.com/docs/guides/platform/backups) tells Free
users to export database dumps and keep them off-site. Database backups also do
not contain the objects in file storage.

The CLI dump defaults matter: schema, data and roles can require separate
flags. Make a complete export, restore it to a disposable project, and retain
the command with your project documentation. A backup that has never been
restored is only a hope.

## Security, privacy and billing boundaries

- Row-level security is the data boundary for browser clients. The service-role
  key bypasses it and belongs only in a trusted server or secret store.
- Customers retain their data and grant Supabase the licence needed to operate
  the service. Current terms say customer or AI data is not used for model
  training without prior written consent.
- You remain responsible for lawful data collection, access policies, secret
  handling and recovery. Health information requires an appropriate agreement,
  and payment-card data needs separate approval and controls.
- Upgrading creates paid organization and usage obligations. Check current
  prices, included quotas, overage controls and tax before adding billing.

## Connecting a coding agent (MCP)

Supabase runs a hosted MCP server at `https://mcp.supabase.com/mcp`, which
lets a coding agent run SQL and manage the project directly rather than
through your code. Supabase's
[MCP guide](https://supabase.com/docs/guides/getting-started/mcp) (read on
2026-09-25) names prompt injection as the primary attack vector, and its
advice follows from that:

- connect to a production project only when the task needs production
  evidence;
- scope the server to one project. Unscoped, it can reach every project in
  the account, including account tools that create or pause projects;
- turn on read-only mode, which runs SQL as a read-only Postgres user; and
- keep manual approval of tool calls on for interactive work.

The
[MCP servers overview](tools/mcp-servers/index.md#evidence-and-important-caveats)
covers the same risk for any server you plug in.

## Related

- Overview: [Databases & sign-in](tools/backend-data/index.md)
- Start smaller: [Add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)
- Skill: [Security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes)
- Handbook: [Authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md)
