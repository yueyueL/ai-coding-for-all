---
title: "Databases & sign-in: overview"
sidebar_position: 1
description: Where to put data once a file on your laptop is not enough — and the honest answer about which free databases go to sleep.
---

import ShelfLandscape from '@site/src/components/ShelfLandscape';
import backendDataAuthShelf from '@generated/materials-index/default/shelf-backend-data-auth.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

At some point a project needs to remember something between visits: accounts,
saved items, a score. That is when people go looking for a hosted database. The
services on the shelf have documented access routes, and every one has a catch
that beginners can discover the hard way — so each card makes that catch
visible.

## Short answer

**Use [Supabase](tools/backend-data/supabase.md) when you need standard SQL
and sign-in in one dashboard.**

<GuidedToolsTable />

Its free projects pause after a week of
inactivity, so do not choose it for a demo you expect to wake instantly after
being ignored. When waking on its own is the requirement, use
[Neon](tools/backend-data/neon.md) instead — its card carries the idle, wake
and compute-hour rules that decide whether it fits.

## Choose by the data shape

| Your need | Backend shape | Main constraint to compare |
| --- | --- | --- |
| SQL plus authentication and file storage | Managed relational backend | Idle pause, restore process, storage and egress limits |
| SQL that wakes on demand | Serverless relational database | Cold starts, compute-hour accounting, connection limits |
| Move a local SQLite design online | Hosted SQLite-compatible database ([Cloudflare D1](./cloudflare-d1.md), [Turso](./turso.md)) | Replication model, write limits, platform integration |
| Offline-capable phone or web app | Managed document database | Client security rules, reads/writes billing, vendor-specific APIs |
| Sign-in only, keeping your own database | Auth library or hosted sign-in service | Where accounts are stored, free-plan limits on sessions and multi-factor sign-in, how you would move off it |
| No account, on your own machine or server | Single-file or self-hosted backend | Breaking changes before 1.0, your own backups, updates and HTTPS |
| Tables and migrations kept as code | ORM with a migration tool | Which major version a tutorial or agent targets |

The complete shelf below is grouped by the same questions: a hosted database
or backend, a backend you run yourself, sign-in on its own, and a schema kept
in code. Three routes answer questions the hosted services do not.
[PocketBase](#shelf-entry-pocketbase) is a backend in one executable (a
database, sign-in and file uploads) that runs on a laptop with no account; its
card carries the project's own warning that it is not yet recommended for
production-critical apps before 1.0.
[Better Auth](#shelf-entry-better-auth) adds sign-in to an app that keeps its
own database, as a library rather than a hosted service.
[Prisma ORM](#shelf-entry-prisma-orm) keeps tables and migrations as code; read
its card before running a command an agent suggests, because the current
`npm install prisma` gives a version 8 release candidate with no `generate`,
`migrate dev` or `db push`. For WeChat Mini Programs,
[Tencent CloudBase (云开发)](#shelf-entry-tencent-cloudbase) is the hosted
backend, with documentation in Simplified Chinese and English.

## Choose something else if...

If your project is for one person, or you are still learning SQL, a plain
**SQLite** file on your own machine is enough. No account, no region, no
quota, no bill — and the SQL is the same SQL. Move to a hosted service when
more than one device has to read the same data, or when the thing you built
has to stay up while your laptop is closed.

The hub's walkthrough of that is
[add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md),
and it says what it costs you up front: it wants **Node 22.16 or
newer** installed and assumes you have already saved data to a file, in
[the tiny JSON API](tutorials/data-and-apis/build-a-tiny-json-api.md) or
anywhere else. That is more setup than clicking "sign up" on one
of the hosted services — which is exactly why it is worth doing first, and
also why plenty of people will not. If you skip it, come back to it later:
the hosted services are easier to *start* and harder to *understand*, and
every concept on the cards below is easier once you have made a table
yourself.

## The complete shelf

<ShelfLandscape
  data={backendDataAuthShelf}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

Hosted free routes can still differ on payment validation and what happens at a
limit. A service may pause, sleep, archive, stop at a daily quota, or exhaust a
monthly allowance. Each entry carries the current provider source and check
date; do not copy a quota from this overview.
Before committing, test export and a wrong-user request, not just sign-up.

## The vocabulary first

Databases arrive with their own vocabulary and none of it is hard, so
here it is before you need it. The [glossary](start-here/glossary.md) has
the rest of the site's terms.

- **SQL** — the language for asking a database questions
  (`select name from users where id = 3`). Nearly every service below
  speaks some version of it.
- **PostgreSQL** ("Postgres") — a long-established open-source SQL
  database. When an entry says "PostgreSQL", it means standard SQL that
  behaves the way most tutorials on the internet assume.
- **SQLite** — a database that is just a single file, with no server to
  run. Smaller, simpler, and already on your machine.
- **Serverless** — you never set up or pay for a machine; the provider
  starts one when a request arrives and stops it after. It does not mean
  there is no server. It usually means you are billed for *time spent
  working* rather than time existing, which is why "compute-hours" shows
  up in the free limits.
- **Compute-hours** — how long your database was actually awake and
  working. Idle time is not counted, so a small project can use very few.
- **Branch** (of a database) — a throwaway copy you can break without
  touching the real data, like a branch in Git.
- **Egress** — data flowing *out* of the service to your users. It is
  metered because it costs the provider money; downloads and images eat
  it fastest.
- **Row-level security** — a rule stored in the database itself deciding
  which user is allowed to see which row. It matters because the
  alternative is trusting the browser, and the browser is not yours.

### Ask these before you commit

1. **What happens at the limit — a stop or a bill?** While you are learning, a
   hard stop is the feature.
2. **Does it pause, sleep, or archive?** Three different words for "your demo
   is broken", with three different recovery routes. Read the entry and test
   recovery before a demo.
3. **What prevents inactivity?** Do not assume a keep-alive request is allowed,
   sufficient, or a substitute for the documented lifecycle. Keep provider
   warning email visible and plan for a cold start or restore.
4. **Can you get your data out?** Keep table definitions as files in your
   repository, run the documented export now, and restore it into a disposable
   database. An export you have never restored is only a hope.
5. **Who decides which user sees which row?** Not the browser. Turn on
   row-level security or write real server rules, then test a wrong-user
   request — see [security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes).
6. **Where does the data live, and whose is it?** If real people's information
   is involved, read
   [authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md)
   before collecting anything you would not want leaked.

### Good to know

A free database is a place to learn, not a promise of uptime. Practice
restoring from an export once, early, while it costs you nothing. And if the
app around the database was written with AI help, review it before it holds
anyone's data — [verify everything](handbook/practice/verify-everything.md).
