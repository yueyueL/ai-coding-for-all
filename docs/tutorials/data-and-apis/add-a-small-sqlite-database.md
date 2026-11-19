---
title: Add a small SQLite database
sidebar_position: 5
description: "Trade a JSON file for a real table with a primary key and a NOT NULL constraint, then run a SQL injection against your own data before writing the parameterized query that stops it."
level: intermediate
language: English
cost: free
tutorial_status: established
tags: [intermediate, free, guides]
---

> **Every command and every output on this page is real.** The program,
> the repeat runs, the constraint failure, and the injection attack were
> executed end to end on macOS with Node v22.20.0, and the output is
> pasted unedited. Nothing here depends on a third-party screen, so
> there is nothing to drift out of date — but only one operating system
> was tested. If a step behaves differently on yours,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a real relational database in a single file — a table with
a primary key and a constraint that refuses broken rows, a program you
can re-run without duplicating anything, and proof from your own
attack that a parameterized query stops what string-built SQL does not
· **Time:** 45–60 minutes · **Device:** computer with **Node 22.16 or
newer** (check with `node --version`) · **Cost:** free · **Account:**
none — no install, no server, no network · **Prerequisite:** you have
saved data to a file before, in
[the tiny JSON API](tutorials/data-and-apis/build-a-tiny-json-api.md)
or anywhere else

Your tiny API keeps everything in `sessions.json`: read the whole file,
change one thing, write the whole file back. That works until the day
your data grows a *relationship* — sessions that belong to a subject,
subjects that belong to a course — and suddenly every question ("how
many minutes on Algebra?") means loading everything into memory and
looping. A database answers questions like that in one line, refuses
rows that break your rules, and does not lose the file when your
program is interrupted halfway through writing it.

SQLite is that database in the smallest possible package: one file, no
server, no account, no install — it is already inside Node. Its own
documentation puts the comparison exactly right: **"SQLite does not
compete with client/server databases. SQLite competes with
[fopen()](https://www.sqlite.org/whentouse.html)."** That is the trade
you are making here — not JSON versus PostgreSQL, but a file you parse
by hand versus a file that understands queries.

## 1. The database

Make a folder `sqlite-study`, and inside it `study-db.js`:

```js
// A tiny study-session database — Node's built-in SQLite only.
// Run: node study-db.js
const {DatabaseSync} = require("node:sqlite");

const db = new DatabaseSync("study.db");

// The table is the contract. IF NOT EXISTS makes re-running safe.
db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    id       INTEGER PRIMARY KEY,
    subject  TEXT    NOT NULL,
    minutes  INTEGER NOT NULL,
    saved_at TEXT    NOT NULL
  )
`);

function addSession(subject, minutes) {
  db.prepare(
    "INSERT INTO sessions (subject, minutes, saved_at) VALUES (?, ?, ?)",
  ).run(subject, minutes, new Date().toISOString());
}

function countSessions() {
  return db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n;
}

// Seed only when the table is empty, so a second run changes nothing.
if (countSessions() === 0) {
  addSession("Algebra", 25);
  addSession("History", 40);
  addSession("Reading SQLite docs", 20);
}

for (const row of db.prepare("SELECT id, subject, minutes FROM sessions ORDER BY id").all()) {
  console.log(`${row.id}: ${row.subject} — ${row.minutes} min`);
}
console.log("total rows:", countSessions());

db.close();
```

Four things in that schema are worth naming before you run it:

- **`id INTEGER PRIMARY KEY`** — every row gets a unique number, filled
  in for you. "Which row do you mean?" now has an exact answer, which
  is what a JSON array of look-alike objects never had.
- **`NOT NULL`** — a rule the *database* enforces, on every writer,
  forever. Not a check in one function that the next contributor (or
  the next AI suggestion) forgets to call.
- **`IF NOT EXISTS`** — the schema is created once and then left alone.
- **`?` placeholders** — the reason section 4 will fail to destroy
  anything. Hold that thought.

Run it:

```bash
node study-db.js
```

**You should see:**

```text
1: Algebra — 25 min
2: History — 40 min
3: Reading SQLite docs — 20 min
total rows: 3
```

On Node 22 you will also see one line on the error stream —
`ExperimentalWarning: SQLite is an experimental feature and might change
at any time`. That is expected, not a failure: Node's own documentation
labeled this module *"Stability: 1.1 - Active development"* in the 22
line and has since moved it to *"Stability: 1.2 - Release candidate"*.
The API can still change between Node versions, which is a real
trade-off for a beginner project and a fine one for a learning file you
own.

Now look at the folder: alongside your script sits **`study.db`** — one
file, your entire database. Nothing was installed, no server is
running, and no account exists.

## 2. Run it again — nothing should change

The most common quiet bug in "save my data" code is the program that
duplicates its own seed data on every start. Run it twice more:

```bash
node study-db.js
node study-db.js
```

**You should see:** exactly the same four lines each time, ending in
`total rows: 3`. That is not luck; it is `CREATE TABLE IF NOT EXISTS`
plus the `countSessions() === 0` guard. This tutorial was executed three
times in a row to confirm it — the row count stayed 3.

Delete `study.db` and run once more if you want the other half of the
proof: the file comes back, and the count is 3 again.

## 3. Make the table refuse bad data

A constraint you have never seen fire is a constraint you do not trust.
Create `constraint-test.js`:

```js
const {DatabaseSync} = require("node:sqlite");
const db = new DatabaseSync("study.db");
try {
  db.prepare(
    "INSERT INTO sessions (subject, minutes, saved_at) VALUES (?, ?, ?)",
  ).run(null, 30, new Date().toISOString());
  console.log("saved — the database accepted a missing subject");
} catch (error) {
  console.log("refused:", error.message);
}
console.log("total rows:", db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n);
db.close();
```

Predict the outcome, then run `node constraint-test.js`.

**You should see:**

```text
refused: NOT NULL constraint failed: sessions.subject
total rows: 3
```

The write was rejected at the storage boundary — not by a validation
function someone remembered to call, and not by a form. This is the
same argument
[the tiny API](tutorials/data-and-apis/build-a-tiny-json-api.md) made
about server-side validation, one layer deeper: **the last line of
defense should be the one that cannot be skipped.** Keep validating in
your code for good error messages; keep the constraint for the day the
code is wrong.

## 4. Attack your own database

Here is the part that matters most, and the reason this tutorial exists.
Plenty of material tells you to "use parameterized queries" and moves
on; advice you have not seen fail is advice you will drop under time
pressure. So run the failure. Create `injection-demo.js` — it
works on a **throwaway copy**, so your `study.db` is never at risk:

```js
// Runs on a THROWAWAY copy: injection-demo.db. Run: node injection-demo.js
const fs = require("node:fs");
const {DatabaseSync} = require("node:sqlite");

fs.copyFileSync("study.db", "injection-demo.db");
const db = new DatabaseSync("injection-demo.db");

function countRows() {
  try {
    return db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n;
  } catch (error) {
    return `NO TABLE (${error.message})`;
  }
}

// ---- THE UNSAFE WAY: the search text is pasted into the SQL ----
function unsafeSearch(text) {
  const sql = `SELECT subject FROM sessions WHERE subject = '${text}'`;
  console.log("  SQL sent:", sql);
  return db.prepare(sql).all();
}

function unsafeDelete(text) {
  const sql = `DELETE FROM sessions WHERE subject = '${text}'`;
  console.log("  SQL sent:", sql);
  db.exec(sql);
}

// ---- THE SAFE WAY: the text is a value, never code ----
function safeSearch(text) {
  return db.prepare("SELECT subject FROM sessions WHERE subject = ?").all(text);
}

function safeAdd(text) {
  db.prepare("INSERT INTO sessions (subject, minutes, saved_at) VALUES (?, ?, ?)")
    .run(text, 5, "2026-07-25");
}

console.log("rows at start:", countRows());

console.log("\n[1] UNSAFE search for a subject nobody has:  ' OR 1=1 --");
console.log("  rows returned:", unsafeSearch("' OR 1=1 --").length);

console.log("\n[2] SAFE search for exactly the same text");
console.log("  rows returned:", safeSearch("' OR 1=1 --").length);

console.log("\n[3] UNSAFE delete of subject:  Algebra'; DROP TABLE sessions; --");
try {
  unsafeDelete("Algebra'; DROP TABLE sessions; --");
} catch (error) {
  console.log("  error:", error.message);
}
console.log("  rows now:", countRows());

console.log("\n[4] rebuilding the table, then a SAFE add of the same text");
db.exec(`CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY, subject TEXT NOT NULL,
  minutes INTEGER NOT NULL, saved_at TEXT NOT NULL)`);
safeAdd("Algebra'; DROP TABLE sessions; --");
console.log("  stored subject:", JSON.stringify(
  db.prepare("SELECT subject FROM sessions ORDER BY id DESC LIMIT 1").get().subject));
console.log("  rows now:", countRows());

db.close();
```

Write down your prediction for each of the four numbered blocks. Then
run `node injection-demo.js`.

**You should see:**

```text
rows at start: 3

[1] UNSAFE search for a subject nobody has:  ' OR 1=1 --
  SQL sent: SELECT subject FROM sessions WHERE subject = '' OR 1=1 --'
  rows returned: 3

[2] SAFE search for exactly the same text
  rows returned: 0

[3] UNSAFE delete of subject:  Algebra'; DROP TABLE sessions; --
  SQL sent: DELETE FROM sessions WHERE subject = 'Algebra'; DROP TABLE sessions; --'
  rows now: NO TABLE (no such table: sessions)

[4] rebuilding the table, then a SAFE add of the same text
  stored subject: "Algebra'; DROP TABLE sessions; --"
  rows now: 1
```

Read that output slowly, because each block is a different lesson:

1. **A search for a subject that does not exist returned every row.**
   The `'` closed the string, `OR 1=1` made the condition always true,
   and `--` turned the leftover quote into a comment. On a real site
   with user accounts, that is the shape of "show me everyone's data."
2. **The identical text through a `?` placeholder returned nothing** —
   correctly, because no session is *named* `' OR 1=1 --`.
3. **The table is gone.** One field of user text deleted the schema.
   The printed `SQL sent:` line shows why: the value did not stay
   inside the quotes, so the database received two statements and ran
   both.
4. **The same hostile text, stored through a placeholder, is just a
   subject line** — punctuation and all — and the table is still
   standing.

The rule underneath is one sentence: **a parameterized query sends the
SQL and the values along separate channels, so a value can never become
a command.** It is not escaping, not filtering, not a list of banned
words. It is a different wire.

Same characters, two wires — the difference is *when* the parser runs:

```mermaid
flowchart TD
accTitle: Where the SQL is parsed on each wire
accDescr: The same text, ' OR 1=1 --, takes two routes. On the unsafe route it is pasted into the SQL string first, so when the database parses that string the text has become SQL: the quote closes the string and OR 1=1 makes the condition always true, and a search for a subject nobody has returns every row. On the safe route the database parses SQL that holds only a ? placeholder and produces a compiled statement; the text arrives afterwards on a separate channel, bound as a value once the parse is over. A value is never parsed, so the same text stays data: just a subject line, punctuation and all.
    T["Your text<br/>' OR 1=1 --"]
    T --> U["UNSAFE: text pasted<br/>into the SQL string"]
    U --> P1{{"Database parses<br/>the SQL"}}
    P1 --> G["Text is now SQL:<br/>the quote closes the string,<br/>OR 1=1 returns every row"]
    Q["SAFE: SQL with a ?<br/>placeholder, no text in it"] --> P2{{"Database parses<br/>the SQL"}}
    P2 --> C["Compiled statement"]
    C --> V["Text bound after the parse,<br/>as a value"]
    T -- separate channel --> V
    V --> D["Text stays data:<br/>just a subject line"]
```

Two traps worth knowing before you go looking for shortcuts:

- **"I'll just use `prepare()` instead of `exec()`."** Not a defense.
  Attack 1 needs no second statement at all — it rewrites the meaning of
  the *first* one. (`prepare()` does compile only the first statement
  and silently ignore the rest, which was verified here: the trailing
  `DROP TABLE` never ran. That is a side effect, not a security
  boundary.)
- **"I'll strip quotes and semicolons."** Every filter like this has a
  documented bypass, and you are now maintaining a list of hostile
  punctuation for the rest of the project's life. Use placeholders and
  stop thinking about it.

This is also a concrete answer to "why should I read AI-generated code
so carefully?" String-built SQL looks completely normal in a diff — it
reads fine, it passes on your test data, and nothing in the output tells
you it is wrong. When an assistant hands you a query, look for the `?`
before you look at anything else;
[security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
covers the rest of that checklist, and
[testing with AI](skills/testing-with-ai.md) turns attacks like the four
above into tests you keep.

## If something goes wrong

- **`Cannot find module 'node:sqlite'`.** Your Node is too old. The
  module arrived in Node v22.5.0 behind a flag, and Node's own change
  log records that it *"is no longer behind `--experimental-sqlite` but
  still experimental"* from v22.13.0 and v23.4.0 onward. Install the
  current LTS from [nodejs.org](https://nodejs.org) —
  [common setup problems](help/common-setup-problems.md#node-and-npm)
  has the safe route.
- **`backup is not a function` or `isTransaction` is undefined.**
  Those two arrived in Node v22.16.0. You will need them in the next
  tutorial, so upgrade now rather than later.
- **`no such table: sessions`.** You are running the script from a
  different folder than the one holding `study.db`, so SQLite created a
  fresh empty database next to wherever you are. `cd` into
  `sqlite-study` and try again.
- **The row count keeps growing.** The `countSessions() === 0` guard
  was removed or the seed moved above it. Delete `study.db` and re-run
  the unmodified script.
- **`database is locked`.** Another program still has the file open —
  usually an editor's database viewer, or an earlier run you did not
  close. Close it and retry. SQLite allows many readers but only one
  writer at a time, which its documentation is explicit about: *"SQLite
  supports an unlimited number of simultaneous readers, but it will only
  allow one writer at any instant in time."*
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and
  [common setup problems](help/common-setup-problems.md) covers
  installs, versions, and environment errors.

## Reflect without AI

1. Attack 1 returned three rows for a subject that does not exist.
   Write the exact SQL string the database received, and circle the
   moment the user's text stopped being data.
2. Your program validates `minutes` before inserting. Why keep the
   `NOT NULL` constraint as well? Section 3 gave you the answer.
3. Which of the four blocks would a passing test suite have caught, if
   the tests only used polite inputs?

<details>
  <summary>What a strong answer names</summary>

- **On the injected string** — A strong answer writes out the line the run
  actually printed — `SELECT subject FROM sessions WHERE subject = '' OR 1=1
  --'` — and marks one exact point rather than a vague region: the apostrophe
  that closed the empty string so `OR 1=1` and `--` were read as SQL, or the
  template literal inside `unsafeSearch` where the text was pasted in before the
  database ever parsed it. *Thin:* "The input was not sanitized," with no SQL
  string transcribed and no single character marked.
- **On keeping both layers** — A strong answer names `constraint-test.js` as a
  second writer that never touched your validation code and still got `refused:
  NOT NULL constraint failed: sessions.subject` with `total rows: 3`, and states
  the split the section draws — validation for readable error messages, the
  constraint as the layer a future contributor or an AI suggestion cannot forget
  to call. *Thin:* "Two checks are safer than one," with no second writer named.
- **On what polite tests miss** — A strong answer takes the four blocks one at a
  time and says what a polite subject like `Algebra` would have printed on each
  path — whether `rows returned`, `rows now`, or `stored subject` would differ
  at all between the unsafe and safe version — which is the tutorial's point
  that string-built SQL reads fine in a diff and passes on your own test data.
  *Thin:* Naming one block, or saying tests cannot catch security bugs, without
  checking each block's printed output against a polite input.

</details>

## What you learned

You moved from a file you parse by hand to a real relational table: a
primary key that names each row, a `NOT NULL` constraint that the
database enforces on every writer, and a program that can be re-run
without duplicating anything. Then you did the thing most database
tutorials skip — you ran the attack. You watched string-built SQL hand
your data to a stranger and then delete your table, and you watched the
identical text pass harmlessly through a `?` placeholder and end up
stored as ordinary words. **Values go through placeholders. Always.**
That single habit prevents an entire category of bug you will otherwise
meet in generated code for the rest of your career.

You also learned SQLite's honest edges: one writer at a time, one file,
one machine. Its documentation is direct about when to stop — *"If there
are many client programs sending SQL to the same database over a
network, then use a client/server database engine instead of SQLite."*
Until that day, this file is a real database. Keep the
[official SQLite documentation](learn/documentation/sqlite-docs.md)
open while you work; when you do outgrow it,
[backend and data services](tools/backend-data/index.md) has the
free-tier routes to hosted databases. If writing the queries is what slows
you down, [SQLZoo](/landscape?q=SQLZoo#landscape-entry-sqlzoo) checks your
SQL in the browser from `SELECT` to window functions, and
[SQL Island](/landscape?q=SQL%20Island#landscape-entry-sql-island) (six
languages) and [SQL 之母](/landscape?q=SQL%20%E4%B9%8B%E6%AF%8D#landscape-entry-sql-mother)
(Chinese) turn the same practice into a game. Those three are on the map
but were not run for this page.

## Next step

You now have data that would actually hurt to lose — which makes the
next question unavoidable, and it is not "how do I copy this file?" but
**"how do I prove the copy works?"**
[Back up and restore a SQLite project](tutorials/operate/back-up-and-restore-sqlite.md)
answers it with a real failure: a backup that dies with a meaningless
error message and leaves behind a zero-byte file which passes the health
check anyway. For the wider map of where data can live, re-read
[where data lives](handbook/understand/where-data-lives.md).
