---
title: Back up and restore a SQLite project
sidebar_position: 3
description: "A copy is not a backup until you have restored from it: make one, break the database on purpose, restore it, and check integrity and row counts before the file is allowed near your app."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides]
---

> **Status: experimental.** The complete drill and shown output were
> verified on macOS with Node v22.20.0. The PowerShell equivalents have
> not had a Windows walkthrough. If a step behaves differently on yours,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a database you deliberately lost and got back — with a
backup script that verifies its own output and will not replace a good
backup with a copy it could not check, a restore that refuses to
publish anything it has not checked and never destroys the current
database even when it accepts, and a written note of what the backup
does *not* cover · **Time:** 35–45 minutes · **Device:**
computer with **Node 22.16 or newer** — macOS verified, and the Windows
commands below have not been walked through ·
**Cost:** free · **Account:**
none · **Prerequisite:** the `study.db` file and the `sqlite-study`
folder from
[add a small SQLite database](tutorials/data-and-apis/add-a-small-sqlite-database.md)

[Rolling back a bad change](tutorials/operate/roll-back-a-bad-change.md)
covered code, because Git remembers code. Git does not remember your
database — and the file the AI helped you build is now the only copy of
data you would be upset to lose. Nearly everyone's first backup plan is
"I copied the file." The uncomfortable question is the one nobody asks
until the bad day: **do you know that copy opens?**

Use only invented practice data here. Real personal data belongs
nowhere near a tutorial folder.

**Phase — back up**

## 1. Create a backup that checks itself

In `sqlite-study`, create `backup-study-db.js`:

```js
// Make a backup and prove it is one. Run: node backup-study-db.js
const fs = require("node:fs");
const {DatabaseSync, backup} = require("node:sqlite");

const SOURCE = "study.db";
const TODAY = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
const TARGET = `backups/study-${TODAY}.db`;
const STAGING = `${TARGET}.part`; // not allowed to be called a backup yet

function rowCount(db) {
  return db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n;
}

async function main() {
  // Opening a missing SQLite file creates an empty one, so "the source is
  // gone" must be caught here or it gets reported as a successful backup.
  if (!fs.existsSync(SOURCE)) {
    console.log(`no such source database: ${SOURCE} — nothing was backed up`);
    process.exitCode = 1;
    return;
  }

  fs.mkdirSync("backups", {recursive: true});
  if (fs.existsSync(TARGET)) {
    console.log(`backup already exists for today: ${TARGET} — not replacing it`);
    process.exitCode = 1;
    return;
  }
  const source = new DatabaseSync(SOURCE);

  // A backup that starts while this connection still has a write transaction
  // open fails. Finish the transaction first — always.
  if (source.isTransaction) {
    source.exec("COMMIT");
    console.log("committed an open transaction before backing up");
  }

  // Copy into a staging file. The date-level guard above preserves any
  // earlier recovery point from today instead of replacing it.
  const pages = await backup(source, STAGING);
  console.log(`copied ${pages} pages -> ${STAGING}`);

  // A backup is a claim until it is checked.
  const copy = new DatabaseSync(STAGING, {readOnly: true});
  const integrity = copy.prepare("PRAGMA integrity_check").get().integrity_check;
  const sourceRows = rowCount(source);
  const backupRows = rowCount(copy);
  copy.close();
  source.close();

  console.log("integrity_check:", integrity);
  console.log(`rows in source: ${sourceRows} | rows in backup: ${backupRows}`);
  if (integrity === "ok" && sourceRows === backupRows) {
    fs.renameSync(STAGING, TARGET);
    console.log(`BACKUP VERIFIED — write down: ${TARGET} holds ${backupRows} rows`);
  } else {
    fs.rmSync(STAGING, {force: true});
    console.log("BACKUP NOT TRUSTED — the copy was deleted, the last good one is untouched");
    process.exitCode = 1;
  }
}

// Anything that throws below the guard — a missing table, a locked file —
// must end in the same place as a failed check, never in silence.
main().catch((error) => {
  fs.rmSync(STAGING, {force: true});
  console.log("BACKUP NOT TRUSTED —", error.message);
  process.exitCode = 1;
});
```

Three parts of that script exist because the first draft did not have
them, and the first draft could destroy your data. It opened `study.db`
with no existence check, so running it after the file went missing
**created a new empty `study.db`**, copied that emptiness over the
morning's verified backup, and then crashed before it could print a
warning. The existence guard, the `.part` staging name, and the `catch`
are three different ways of saying one thing: *a file only gets called a
backup after it has been checked.* You will watch the guard save the
drill in section 3.

This is not `cp study.db backup.db`. It uses SQLite's own backup
operation, which reads the source in small increments instead of holding
it still — *"the source database does not need to be locked for the
duration of the copy, only for the brief periods of time when it is
actually being read from"* — and which exists partly because the naive
copy has a documented failure mode: *"if a power failure or operating
system failure occurs while copying the database file the backup
database may be corrupted following system recovery."* Run it:

```bash
node backup-study-db.js
```

**You should see:**

```text
copied 2 pages -> backups/study-2026-07-25.db.part
integrity_check: ok
rows in source: 3 | rows in backup: 3
BACKUP VERIFIED — write down: backups/study-2026-07-25.db holds 3 rows
```

The copy lands as `study-2026-07-25.db.part` and is renamed to
`study-2026-07-25.db` only on the last line, after both checks passed.
`ls backups` afterwards shows one file, with no `.part` left over.
Run the backup again on the same date and it refuses with
`backup already exists for today` rather than replacing that recovery point.

Know exactly what that check does and does not promise. It compares the
copy against the source, so it catches a copy that came out wrong — but
if the *source* is intact and simply empty before today's first run, because
an app bug or a bad migration deleted every row an hour ago, then `0 == 0`
passes. No script can tell "nothing happened today" from "everything was
deleted today"; only you know which. A second same-day run is refused rather
than replacing the first recovery point. That is the argument for keeping
multiple days of backups and writing the row count down elsewhere.

Write that row count down somewhere outside the database. In section 4
it becomes the thing that tells you whether a restore actually worked.

## 2. Trigger the mid-write trap

Here is the failure that makes this tutorial worth doing. Create
`transaction-trap.js`:

```js
// What happens if a backup starts mid-transaction? Run: node transaction-trap.js
const {DatabaseSync, backup} = require("node:sqlite");

async function tryBackup(db, label, target) {
  try {
    const pages = await backup(db, target);
    console.log(`${label}: backup finished, ${pages} pages -> ${target}`);
  } catch (error) {
    console.log(`${label}: backup FAILED — "${error.message}"`,
      `(code ${error.code}, errcode ${error.errcode})`);
  }
}

async function main() {
  const db = new DatabaseSync("study.db");

  db.exec("BEGIN");
  db.prepare("INSERT INTO sessions (subject, minutes, saved_at) VALUES (?, ?, ?)")
    .run("Unfinished work", 15, new Date().toISOString());
  console.log("isTransaction:", db.isTransaction);
  await tryBackup(db, "mid-transaction", "trap-open.db");

  db.exec("ROLLBACK"); // undo the practice write
  console.log("isTransaction:", db.isTransaction);
  await tryBackup(db, "after ROLLBACK ", "trap-closed.db");

  db.close();
}

main();
```

`BEGIN` opens a transaction: a group of writes that either all happen or
none do. Between `BEGIN` and `COMMIT` the connection is *mid-write*.
Predict what the backup does, then run `node transaction-trap.js`.

**You should see:**

```text
isTransaction: true
mid-transaction: backup FAILED — "not an error" (code ERR_SQLITE_ERROR, errcode 0)
isTransaction: false
after ROLLBACK : backup finished, 2 pages -> trap-closed.db
```

Two things to take from that, and the second is worse than the first:

- **The backup failed** because SQLite refuses to copy from a connection
  that is in the middle of writing. Its documentation says so exactly:
  *"If the source database connection is being used to write to the
  source database when sqlite3_backup_step() is called, then
  SQLITE_LOCKED is returned immediately."* The fix is one line, and it is
  already in your backup script: finish the transaction (`COMMIT` or
  `ROLLBACK`) **before** the backup starts. `db.isTransaction` tells you
  whether you are in one.
- **The error message is useless.** `"not an error"` with `errcode 0` is
  what a real failure looked like on the tested version. A backup script
  that logs "done" unless something throws would have been fine here —
  and a script that logs the message would have printed reassuring
  nonsense.

Now look at the folder:

```bash
ls -l trap-open.db
```

**You should see:** a file that exists and is **0 bytes**. Now inspect it
the way a hurried person would — health check first, contents never:

```bash
node -e "
const {DatabaseSync} = require('node:sqlite');
const db = new DatabaseSync('trap-open.db', {readOnly: true});
console.log('integrity_check:', db.prepare('PRAGMA integrity_check').get().integrity_check);
try { console.log('rows:', db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n); }
catch (error) { console.log('rows:', error.message); }
"
```

**You should see:**

```text
integrity_check: ok
rows: no such table: sessions
```

**A zero-byte file passes `PRAGMA integrity_check`,** because an empty
file is a valid empty database. `integrity_check` verifies that the
pages are internally consistent — SQLite lists what it looks for, from
*"table or index entries that are out of sequence"* to *"missing pages"*
— and an empty database has nothing inconsistent in it. This is the
single most important line on this page: **"the file exists and the
integrity check said ok" is not evidence that your data is in there.**
Only counting rows tells you that. Delete the trap files
(`trap-open.db`, `trap-closed.db`) before moving on.

**Phase — restore**

## 3. Lose the database on purpose

Rename — never delete — so the drill can end badly without ending
sadly:

```bash
mv study.db study.db.lost
```

On Windows PowerShell the equivalent is
`Rename-Item study.db study.db.lost` — untested here, since this page was
walked through on macOS only.

Now you need a way to look at the database that *fails* when the file is
missing. This matters more than it sounds: opening a missing SQLite file
normally **creates a new empty one**, so a program that "still runs
fine" after data loss may just be talking to a brand-new empty
database. Create `check-study-db.js`:

```js
// Read-only check: does study.db exist, and what is in it?
// Run: node check-study-db.js
const {DatabaseSync} = require("node:sqlite");

try {
  // readOnly refuses to invent an empty database when the file is missing.
  const db = new DatabaseSync("study.db", {readOnly: true});
  console.log("integrity_check:", db.prepare("PRAGMA integrity_check").get().integrity_check);
  console.log("rows:", db.prepare("SELECT COUNT(*) AS n FROM sessions").get().n);
  for (const row of db.prepare("SELECT id, subject, minutes FROM sessions ORDER BY id").all()) {
    console.log(`  ${row.id}: ${row.subject} — ${row.minutes} min`);
  }
  db.close();
} catch (error) {
  console.log("cannot read study.db:", error.message);
  process.exitCode = 1;
}
```

Run `node check-study-db.js`. **You should see:**

```text
cannot read study.db: unable to open database file
```

Good. The loss is real, and your checker is honest about it.

### The move that would have ended the drill

Here is what a nervous person does next, and it is completely
reasonable: *let me take one more fresh backup before I try the
restore.* Do it, and watch the guard from section 1 earn its place:

```bash
node backup-study-db.js
```

**You should see:** the refusal below. Node may also print its documented
`node:sqlite` experimental warning:

```text
no such source database: study.db — nothing was backed up
```

```bash
ls -l backups/
```

**You should see:** the same 8192-byte file from section 1, untouched and
still holding 3 rows. The source guard prevents Node from creating an empty
database, while the separate date-level guard refuses to replace an earlier
backup from today. Both protections matter: one validates the input and the
other preserves the recovery point you already earned.

That is the same lesson as the zero-byte file in section 2, arriving
from the opposite direction: **a program that reports success is not
evidence, and the most dangerous moment for a backup is the moment
something has already gone wrong.**

## 4. Check first, swap second

Create `restore-study-db.js`. Note the order of operations, which is the
whole lesson: it restores into a **new** file, checks that file, and
only then lets it become the live database.

It is the same shape as the backup script in section 1 — including where
every failure lands:

```mermaid
flowchart TD
accTitle: Backup and restore are the same gated shape
accDescr: Backing up and restoring are the same gated shape. The backup asks whether the source exists and today's target is unused, finishes any open transaction, copies into a .part staging name, and gates on integrity_check plus a row count matching the source; only on a pass is the staging file renamed and allowed to be called the backup. The restore asks whether the backup exists, restores into a new file called restored-study.db, and gates on integrity_check plus the recorded row count. It then prepares a replacement beside the live database and copies any current live file to a timestamped recovery file before atomically publishing the replacement. Every failure leaves the existing backup and live path intact. A refused backup deletes its .part file; a rejected restore leaves restored-study.db behind for inspection.
    B1{"Backup — source exists<br/>and today's target unused?"} -->|"yes"| B2["Finish any open<br/>transaction"]
    B2 --> B3["Copy into<br/>.part staging"]
    B3 --> B4{"integrity_check ok +<br/>rows match source?"}
    B4 -->|"pass"| B5["Renamed — only now<br/>is it the backup"]
    R1{"Restore —<br/>backup file exists?"} -->|"yes"| R2["Restore into<br/>restored-study.db"]
    R2 --> R3{"integrity_check ok +<br/>rows = the number<br/>you wrote down?"}
    R3 -->|"pass"| R4["Prepare replacement,<br/>copy live aside,<br/>publish atomically"]
    B1 -->|"no"| X["Nothing is published —<br/>the last good state<br/>is still there"]
    B3 -->|"throws"| X
    B4 -->|"fail"| X
    R1 -->|"no"| X
    R3 -->|"fail"| X
```

```js
// Restore a backup — check first, swap second.
// Run: node restore-study-db.js backups/study-YYYY-MM-DD.db 3
const fs = require("node:fs");
const {DatabaseSync, backup} = require("node:sqlite");

const [backupPath, expected] = process.argv.slice(2);
const expectedRows = Number(expected);
const STAGING = "restored-study.db";
const LIVE = "study.db";
const READY = `${LIVE}.restore-ready-${process.pid}`;

async function main() {
  if (!backupPath || !Number.isInteger(expectedRows)) {
    console.log("usage: node restore-study-db.js <backup-file> <expected-row-count>");
    process.exitCode = 1;
    return;
  }
  // Opening a missing SQLite file creates an empty one. Refuse that trap.
  if (!fs.existsSync(backupPath)) {
    console.log(`no such backup file: ${backupPath}`);
    process.exitCode = 1;
    return;
  }

  // 1. Restore into a NEW file. Never restore straight over the live one.
  const source = new DatabaseSync(backupPath, {readOnly: true});
  const pages = await backup(source, STAGING);
  source.close();
  console.log(`restored ${pages} pages -> ${STAGING}`);

  // 2. Check the restored file before it goes anywhere near the application.
  const restored = new DatabaseSync(STAGING, {readOnly: true});
  const integrity = restored.prepare("PRAGMA integrity_check").get().integrity_check;
  const rows = restored.prepare("SELECT COUNT(*) AS n FROM sessions").get().n;
  const sample = restored.prepare(
    "SELECT subject, minutes FROM sessions ORDER BY id LIMIT 2",
  ).all();
  restored.close();
  console.log("integrity_check:", integrity);
  console.log(`rows restored: ${rows} | rows expected: ${expectedRows}`);
  console.log("sample:", sample.map((r) => `${r.subject} (${r.minutes} min)`).join(", "));

  if (integrity !== "ok" || rows !== expectedRows) {
    console.log("RESTORE REJECTED — the live file was not touched");
    process.exitCode = 1;
    return;
  }

  // 3. Prepare the replacement while LIVE still exists. A copy or publish
  //    failure must leave the application's path and bytes unchanged.
  let aside;
  let asideCreated = false;
  try {
    fs.copyFileSync(STAGING, READY, fs.constants.COPYFILE_EXCL);
    if (fs.existsSync(LIVE)) {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      aside = `${LIVE}.before-restore-${stamp}`;
      const reservation = fs.openSync(aside, "wx");
      asideCreated = true;
      fs.closeSync(reservation);
      fs.copyFileSync(LIVE, aside);
      console.log(`copied the existing live database aside -> ${aside}`);
    }
    fs.renameSync(READY, LIVE);
  } catch (error) {
    try { fs.rmSync(READY, {force: true}); } catch {}
    if (asideCreated) {
      try { fs.rmSync(aside, {force: true}); } catch {}
    }
    console.log(`RESTORE NOT PUBLISHED — live database unchanged: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`RESTORE ACCEPTED — checked replacement published as ${LIVE}`);
}

main();
```

Try both failure modes first.

**Wrong path** (a date that does not exist):

```bash
node restore-study-db.js backups/study-2020-01-01.db 3
```

```text
no such backup file: backups/study-2020-01-01.db
```

Without that check the script would have "restored" an empty database
it created by accident, reported success, and handed you a working
application with no data. That mistake happened during the writing of
this tutorial, which is why the check exists.

**Wrong row count** (claim the backup should hold 99 rows):

In both commands below, replace `YYYY-MM-DD` with the exact verified
filename printed in section 1.

```bash
node restore-study-db.js backups/study-YYYY-MM-DD.db 99
```

```text
restored 2 pages -> restored-study.db
integrity_check: ok
rows restored: 3 | rows expected: 99
sample: Algebra (25 min), History (40 min)
RESTORE REJECTED — the live file was not touched
```

`integrity_check` said `ok` and the restore was still refused — exactly
the judgment section 2 taught. `ls study.db` still reports **No such
file or directory**: a rejected restore changes nothing.

**Now the real one**, with the number you wrote down in section 1:

```bash
node restore-study-db.js backups/study-YYYY-MM-DD.db 3
```

```text
restored 2 pages -> restored-study.db
integrity_check: ok
rows restored: 3 | rows expected: 3
sample: Algebra (25 min), History (40 min)
RESTORE ACCEPTED — checked replacement published as study.db
```

:::caution[The most dangerous restore is the one that works]
Here `study.db` was already gone, so there was nothing to lose. On a
real bad day it is usually still there — damaged, or simply *newer*
than your backup because people kept using the app while you fetched
it. Copying the backup straight over it would silently destroy every
row written since the backup was taken, and the script would cheerfully
print `RESTORE ACCEPTED`.

That is why step 3 first prepares a replacement while `study.db` remains at
its live path. It copies the current file to
`study.db.before-restore-<timestamp>`, then atomically publishes the checked
replacement. A failed copy or publish leaves `study.db` untouched. Restoring
is not "put the old file back" — it is "keep both, then choose", and you
cannot choose what you have already overwritten.
:::

## 5. Prove the restore through the application

A restored file is a claim about bytes. The question users care about is
whether the program works. Run both:

```bash
node check-study-db.js
node study-db.js
```

**You should see:**

```text
integrity_check: ok
rows: 3
  1: Algebra — 25 min
  2: History — 40 min
  3: Reading SQLite docs — 20 min
```

```text
1: Algebra — 25 min
2: History — 40 min
3: Reading SQLite docs — 20 min
total rows: 3
```

Same rows, same order, same ids — from a database that did not exist
five minutes ago. *Now* you have a backup, because you have a restore.

Then tidy up, because the folder now holds three databases and only one
of them is live. Delete `restored-study.db` — the staging copy the
restore script left behind, which has the most reassuring name in the
folder and is the one most likely to be mistaken for the real thing next
month. Keep `study.db.lost` until you are satisfied the application
works, then delete that too; keeping a stale second copy of a database
around is its own kind of accident.

**Phase — record the recovery boundary**

## 6. Write down what the backup does not cover

Recovery always exposes the things nobody backed up. Finish the drill by
filling this in, in the project folder, as `RECOVERY.md`:

```text
What is backed up:        study.db, by backup-study-db.js
Where the backup lives:   backups/ (same disk — see the gap below)
How I verify it:          PRAGMA integrity_check + row count vs. a number I recorded
Last restore test:        <date> — restored, checked, application opened it
Rows expected:            <number>
Time the restore took:    <minutes>
NOT covered:              the code (Git has that), .env files and API keys,
                          uploaded images, anything on a hosting provider,
                          and this backup itself if the disk dies
```

That last line is the honest one. A backup on the same disk as the
original survives a mistake, not a hardware failure — move a copy
somewhere else and you have covered a second kind of loss. If your
practice data were real, the copy would need the same protection as the
original: a database backup is a complete copy of everything private in
it, which is precisely why
[where your code goes](handbook/practice/where-your-code-goes.md) tells
you not to hand it to a chat window or push it to a public repository.

## Reflect without AI

1. `trap-open.db` was zero bytes and `PRAGMA integrity_check` still said
   `ok`. Explain in one sentence why that is not a bug in SQLite, and
   name the one check that did catch it.
2. Section 3 refused to back up a database that was not there. Write
   down what the folder would have contained five minutes later if it
   had not refused — the source file, the backup file, and how many rows
   each held.
3. Read your `RECOVERY.md` and name the largest thing on the *NOT
   covered* line. What is the smallest step that would move it onto the
   covered list this week?

<details>
  <summary>What a strong answer names</summary>

- **On the zero-byte pass** — A strong answer says what `PRAGMA integrity_check`
  is scoped to — consistency among the pages that exist, and an empty file is a
  valid database with nothing in it to be out of sequence or missing — then
  names the row count, `SELECT COUNT(*) AS n FROM sessions`, as the check that
  broke and how it broke: `no such table: sessions`. *Thin:* calling it a SQLite
  bug, or stopping at "the file was empty" without naming the check that exposed
    it.
- **On the refused backup** — A strong answer is a list of files and numbers
  rather than an outcome: a brand-new empty `study.db` invented at the source
  path by opening a file that was not there, a `backups/study-<date>.db`
  overwritten with that same emptiness so the comparison passes on `0 == 0`, and
  `study.db.lost` left as the only place the 3 real rows still exist. *Thin:*
  "it would have crashed" or "the backup would be bad" — an outcome with no file
  names and no row counts.
- **On your NOT covered line** — A strong answer picks one item off the line you
  actually wrote — the `backups/` folder sitting on the same disk as `study.db`,
  the `.env` file and API keys, the uploads — and pairs it with a step small
  enough to finish and verify this week, such as putting today's verified backup
  somewhere off that disk and running `restore-study-db.js` against that copy to
  watch 3 rows come back. *Thin:* "I should back things up properly" — an
  intention with no named file, no destination, and nothing to check by Friday.

</details>

## If something goes wrong

- **`backup is not a function`.** The `backup()` function and
  `isTransaction` arrived in Node v22.16.0. Check `node --version` and
  install the current LTS from [nodejs.org](https://nodejs.org).
- **The backup fails with a message that is not a message.** That is
  section 2: a write transaction is open on the connection. Commit or
  roll back first. Any leftover target file from a failed backup is not
  a backup — delete it, do not keep it "just in case."
- **`no such source database: study.db — nothing was backed up`.** The
  script did its job: the file it was told to copy is not there. Find
  out *why* before running anything else — wrong folder, a rename you
  forgot, or a real loss. Do not delete the existing backup while you
  work it out; it may be the only copy left.
- **`BACKUP NOT TRUSTED — …`.** Something threw after the guard: a
  source file that opens but has no `sessions` table, a locked file, a
  full disk. The staging `.part` file has already been deleted and the
  previous backup is untouched, so nothing is worse than before — read
  the message after the dash and fix that.
- **`database is locked`.** Another program has the file open. Close
  your editor's database viewer, stop other runs, and retry.
- **The restore is rejected and you think the count is wrong.** Trust
  the drill: investigate before overriding. The number you recorded may
  be stale (rows were added after the backup), which is a *finding*
  about your backup schedule, not a reason to lower the bar.
- **You cannot find the backup file.** The filename uses your local
  date. `ls backups` shows what actually exists — copy that exact name.
- **Restoring on Windows.** `mv`, `cp`, and `ls` are Unix commands;
  PowerShell uses `Rename-Item`, `Copy-Item`, and `Get-ChildItem`, and
  Git Bash (installed with Git for Windows) accepts the Unix ones as
  shown. Those Windows routes have not been walked through for this
  page. The Node scripts are identical on every platform, which is why
  the risky steps live in them.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and
  [common setup problems](help/common-setup-problems.md) covers installs
  and version errors.

## What you learned

You made a backup, destroyed the original, and restored it. The drill
exposed four traps: an open write transaction, a zero-byte file that
passes `integrity_check`, a missing source that could become an empty
database, and a missing backup path that could do the same. Row counts
and existence guards catch what reassuring filenames and messages do not.

The transferable procedure is short enough to remember under pressure:
**refuse to copy a source that is not there, finish writes, back up with
the database's own backup operation into a staging name, check integrity
and row counts before that name becomes the backup, restore into a new
file, check it against a number you recorded earlier, and only then let
the file become live.** Everything
above is the same shape on a hosted database — the commands change, the
order does not. When you move to one, the free-tier routes are in
[backend and data services](tools/backend-data/index.md), and
the reference for what you just used is the
[official SQLite documentation](learn/documentation/sqlite-docs.md).

## Next step

You have just recovered from a failure you caused on purpose. Do the
thing professionals do afterwards and keep the lesson:
[write a small incident note](tutorials/operate/write-a-small-incident-note.md).
The wider picture of ownership, maintenance, and knowing when to retire
something lives in
[operating and maintaining what you build](handbook/practice/operating-and-maintaining-what-you-build.md).
