---
title: "Data & APIs: overview"
sidebar_position: 1
description: "The bridge from 'a page that forgets' to connected software: browser storage, a tiny server, fetch failure, SQLite, and a safe public-data snapshot — free, no accounts, no frameworks."
---

Everything you have built so far forgets itself on refresh and lives
on one device. This module removes both limits — and in doing so
teaches the concepts that separate a page from an application: where
data lives, how programs talk, why servers trust no one, why a table
beats a blob of JSON once your data has relationships, and what to
check in AI-generated backend code. The final lab turns the arrow around:
instead of storing data your project creates, it safely imports data made
elsewhere.

**Who it's for:** you have built and run
[a small project](tutorials/projects/build-a-study-session-tracker.md)
(or at least [a page](tutorials/first-steps/build-a-tiny-site-in-chat.md))
and wondered where the data goes. **Cost:** $0, no accounts, nothing
installed beyond [Node.js](help/common-setup-problems.md#node-and-npm)
for the computer lane. The first five steps work offline; the public-data
lab needs one live request. **The artifacts you keep:** a tracker whose data
survives, a server and database you typed and attacked yourself, and a public
dataset snapshot whose source and permission travel with it.

## Short answer

**Start with
[save your project data in the browser](tutorials/data-and-apis/save-data-in-the-browser.md)**
— 30–45 minutes, phone or computer, and it is the step that makes your project
stop forgetting itself. Read
[where data lives](handbook/understand/where-data-lives.md) first only if the
words *browser*, *server*, and *JSON* are new (15 minutes). Steps 3–6 need a
computer with Node.js; on a phone, step 2 is a real skill and a fine place to
stop.

## The route

1. **Read the map:**
   [Where data lives and how software talks](handbook/understand/where-data-lives.md) —
   browser vs. server, requests, JSON, validation, why secrets can't
   live in browser code (15 min read).
2. **Phone or computer:**
   [Save your project data in the browser](tutorials/data-and-apis/save-data-in-the-browser.md) —
   localStorage, inspecting saved data, and surviving corrupted data
   (30–45 min).
3. **Computer:**
   [Build a tiny JSON API without a framework](tutorials/data-and-apis/build-a-tiny-json-api.md) —
   ~140 lines of Node built-ins, then five hostile requests against
   your own server (45–60 min).
4. **Computer:**
   [Connect a page to an API — and handle failure](tutorials/data-and-apis/connect-a-page-to-an-api.md) —
   fetch(), two kinds of failure, the server-kill experiment, and the
   tracker capstone (45–60 min).
5. **Computer:**
   [Add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md) —
   a real table with a primary key and a constraint, and a SQL injection
   you run against your own data before writing the parameterized query
   that stops it (45–60 min).
6. **Computer, one live request:**
   [Use a public data API safely](tutorials/data-and-apis/use-a-public-data-api-safely.md) —
   verify the source and reuse terms, reject an unexpected response, preserve
   missing values, and save three World Bank records beside a data receipt
   and offline tests (45–60 min).

**Phone-only?** Steps 1–2 are fully yours and stand alone: browser
storage is a real skill, not a consolation prize. Steps 3–6 need a
computer; the [handbook chapter](handbook/understand/where-data-lives.md)
carries the concepts in the meantime.

## Move on when

- Your tracker (or any page) keeps its data across a refresh — and
  you know on which device that promise holds.
- You have seen your own server refuse five bad requests without
  crashing.
- You can say, without notes, why validation must live on the server
  even when the page also checks — and why an API key must not appear
  in browser-delivered code.
- You have watched string-built SQL hand over data it should not have
  and then delete a table, and you reach for a placeholder without
  thinking about it.
- Before an AI touches external data, you can name its publisher, exact
  dataset, license, scope, retrieval date, missing-value meaning, and privacy
  boundary—and your code rejects a different response shape.

## Where this fits

This module is an **extension after your first project**, not a gate
before it — the [full path](start-here/paths/the-full-path.md) remains
a five-stage route, and this is an optional road after its Stage 5. The
[lifecycle chapter](handbook/understand/the-ai-assisted-development-lifecycle.md)
shows the stages beyond (deployment, monitoring, recovery) that these
six lessons make concrete for the first time. Recovery gets its own
drill once you have a database worth losing:
[back up and restore a SQLite project](tutorials/operate/back-up-and-restore-sqlite.md)
in the [Operate & recover track](tutorials/operate/index.md).
