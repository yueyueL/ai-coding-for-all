---
title: Official PostgreSQL documentation
sidebar_position: 10
description: "The official free PostgreSQL manual, including an introductory tutorial for new users."
level: intermediate
language: English
cost: free
access: "Read the whole manual free at postgresql.org/docs — no account, no payment. Every major version has its own manual plus a downloadable PDF; read the version your provider actually runs."
source: "https://www.postgresql.org/docs/"
tags: [intermediate, free, documentation, low-bandwidth, reading, by-open-project]
format: reading
made_by: open-project
maturity: established
last_checked: "2026-09-20"
---

The PostgreSQL manual is the reference for the open-source relational
database that sits underneath many free hosted backends. It is organized
in eight parts, from a beginner tutorial through the SQL language, server
administration, client interfaces, and a full reference section.

## Why it's here

A free backend service hands you a PostgreSQL database and its own
dashboard. The provider's docs tell you which buttons to click; this
manual tells you how the database itself behaves — which is what you
need when a query fails, a permission is wrong, or an AI hands you SQL
that was really written for a different engine.

## How to access it

1. Go to [postgresql.org/docs](https://www.postgresql.org/docs/) and pick
   the manual for the version your provider runs. The "current" link
   always points at the newest stable release.
2. **Start with Part I, the
   [Tutorial](https://www.postgresql.org/docs/current/tutorial.html)** —
   not the top of the manual. It is three short chapters (getting
   started, the SQL language, then views, foreign keys, transactions, and
   window functions) and it opens by saying it assumes "no particular
   Unix or programming experience."
3. After that, Part II ("The SQL Language") is your working lookup for
   queries, data types, and constraints; Part III ("Server
   Administration") holds roles, privileges, and backup — read those
   before you put real data anywhere.
4. For offline reading, each version links its complete manual as an A4
   or US-Letter PDF — a single download of roughly 15 MB (checked
   2026-09-20). One file, no connection, the whole manual.

## Free and affordable access

- The manual is free with no account, for every supported version, with
  older releases kept in an archive.
- PostgreSQL itself is released under the PostgreSQL License, described
  by the project as "a liberal Open Source license, similar to the BSD or
  MIT licenses," so running it on your own machine costs nothing.
- A hosted provider may charge for the database; see
  [backend & data services](tools/backend-data/index.md) for the
  free routes and their dated limits.

## Good to know

- **It is enormous, and that is the main obstacle.** Eight parts written
  for database administrators as much as for beginners. Treat Part I as
  the course and everything after it as lookup; do not read it through.
- **Read the version you actually run.** Newer syntax may simply not
  exist on an older managed instance. Every page has a version selector
  at the top, and the number in the URL is the version you are reading.
- **A provider's extras are not PostgreSQL.** Hosted platforms add their
  own authentication, storage, and generated APIs; those live in the
  provider's docs, and they are the parts that do not move with you if
  you switch.
- If a single file on your own device would do, start with the
  [SQLite docs](./sqlite-docs.md) instead.

## Related

- Overview: [Official docs, standards & policy](learn/documentation/index.md)
- The concepts underneath: [where data lives](handbook/understand/where-data-lives.md)
- Free hosted routes: [backend & data services](tools/backend-data/index.md)
- Check the SQL before you run it: [verify everything](handbook/practice/verify-everything.md)
