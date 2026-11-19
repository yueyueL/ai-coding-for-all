---
title: Official SQLite documentation
sidebar_position: 9
description: "The official free reference for SQLite, including two introductory pages on the database and its use."
level: intermediate
language: English
cost: free
access: "Read everything free at sqlite.org — no account, no payment. The whole documentation set also downloads as a bundle of static HTML files for offline use, and most Python installs include an SQLite interface already."
source: "https://www.sqlite.org/docs.html"
tags: [intermediate, free, documentation, low-bandwidth, reading, by-open-project]
format: reading
made_by: open-project
maturity: established
last_checked: "2026-09-20"
---

The official SQLite documentation is the reference for the database that
lives in a single file on your own device — no server to install, no
account, no network. It covers the SQL dialect, the command-line shell,
the type system, and the honest question of when SQLite is *not* the
right choice.

## Why it's here

The [Data & APIs track](tutorials/data-and-apis/index.md) is where a
project stops forgetting things, and SQLite is the cheapest possible way
to get there: one file, no setup, no cost. These docs are also the fix
for a common AI mistake — SQL that is perfectly valid in some *other*
database and quietly wrong here.

## How to access it

1. Go to [sqlite.org/docs.html](https://www.sqlite.org/docs.html) — no
   login. The index is a long list of technical documents; do not start
   there.
2. Start on the two friendly pages instead:
   [SQLite In 5 Minutes Or Less](https://www.sqlite.org/quickstart.html)
   creates a database and runs your first statements, and
   [Appropriate Uses For SQLite](https://www.sqlite.org/whentouse.html)
   tells you whether you should.
3. Then keep two pages open while you work:
   [Command Line Shell For SQLite](https://www.sqlite.org/cli.html) for
   the `sqlite3` program and its dot-commands, and
   [SQL As Understood By SQLite](https://www.sqlite.org/lang.html) for
   the dialect itself.
4. If you work in Python, the standard library's
   [`sqlite3` module](https://docs.python.org/3/library/sqlite3.html) has
   its own tutorial and is a gentler on-ramp than the C-oriented pages.
   (Python calls it an optional module, so a stripped-down install may
   not have it.)

## Free and affordable access

- Everything is free to read with no account, and no paid tier unlocks
  anything extra.
- The project's [copyright page](https://www.sqlite.org/copyright.html) states
  that "All of the code and documentation in SQLite has been dedicated to the
  public domain by the authors."
- The [download page](https://www.sqlite.org/download.html) offers the
  documentation as a bundle of static HTML files — roughly 11 MB (checked
  2026-09-20) — a complete reference that needs no connection at
  all.

## Good to know

- **The docs are famously terse.** They are written for people
  implementing against SQLite, not for people meeting databases for the
  first time — which is why the two pages above are the real entrance.
- **It is not a client/server database, and says so.** The site's own
  line is "SQLite does not compete with client/server databases. SQLite
  competes with fopen()," and its checklist sends you to a server database
  when the data sits across a network, when many writers need to write at
  once, or when the data is very large.
- **Typing behaves differently from other engines.** SQLite uses type
  affinity, where "the type is recommended, not required. Any column can
  still store any type of data." For the strict behavior you may be
  expecting, the docs describe opt-in STRICT tables.

## Related

- Overview: [Official docs, standards & policy](learn/documentation/index.md)
- The concepts underneath: [where data lives](handbook/understand/where-data-lives.md)
- The track that uses it: [Data & APIs](tutorials/data-and-apis/index.md)
- When one file is not enough: [PostgreSQL docs](./postgresql-docs.md)
- Check it rather than trust it: [verify everything](handbook/practice/verify-everything.md)
