---
title: "Agent practice on existing code: a tiny brownfield lab"
sidebar_position: 7
description: "A three-file practice project with one seeded bug and a real regression risk — trace the call chain, scope an agent task, review a bounded diff, and watch failing checks turn green."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides, tools]
---

> **Status: experimental.** A maintainer still needs to walk through
> this lab with each major agent type. If your tool behaves
> differently, keep the *method* — baseline, scope, plan, bounded
> diff, neighbor check — and
> [report the mismatch](/docs/help/report-a-problem#where-to-send-it).

**Result:** one bug fixed in code you didn't write, with a recorded
baseline, a bounded diff, passing checks, and a rollback you tested ·
**Time:** 45–60 minutes · **Device:** computer · **Cost:** free ·
**Account:** whatever your chosen agent or chat tool requires; none for the
by-hand route · **Prerequisites:** [steer a coding agent](./steer-a-coding-agent-through-a-small-change.md)
(the method), [preserve and compare a working version](tutorials/basics/your-first-git-commit.md)
(the safety net) · **No agent?** Every step also works with a chat tool
or entirely by hand — the method is the lesson.

Real professional work is rarely a fresh file: it is a small change
inside code someone else wrote, where your fix must not break the
neighbors. The [steer-agent tutorial](./steer-a-coding-agent-through-a-small-change.md)
taught the discipline on a one-file toy; this lab gives you what it
could not — **a multi-file project with a dependency between files, a
failing check suite, and a regression waiting for a careless fix.**

**Phase — establish and trace the baseline**

## 1. Set up the fixture

Create a new folder `reading-list/` with these three files. (Pasting
is fine here — this project is your *workplace*, not your exercise.)

`list.js` — the data layer:

```js
function createList() {
  return [];
}

function addBook(books, title) {
  books.push({title: title, read: false});
  return books;
}

function markRead(books, title) {
  for (let i = 0; i < books.length; i++) {
    if (books[i].title === title) {
      books[i].read = true;
    }
  }
  return books;
}

function countUnread(books) {
  let count = 0;
  for (let i = 0; i <= books.length; i++) {
    if (!books[i].read) {
      count = count + 1;
    }
  }
  return count;
}
```

`format.js` — the presentation layer, which *depends on* the data
layer:

```js
function formatSummary(books) {
  const unread = countUnread(books);
  const bookWord = books.length === 1 ? "book" : "books";
  return books.length + " " + bookWord + ", " + unread + " unread";
}
```

`tests.html` — a tiny check runner, no framework:

```html
<!DOCTYPE html>
<html>
<body>
  <h1>Reading-list checks</h1>
  <pre id="results"></pre>
  <script src="list.js"></script>
  <script src="format.js"></script>
  <script>
    const lines = [];
    function check(name, fn, expected) {
      try {
        const actual = fn();
        const pass = actual === expected;
        lines.push((pass ? "PASS" : "FAIL") + "  " + name +
          (pass ? "" : "  (expected " + expected + ", got " + actual + ")"));
      } catch (error) {
        lines.push("FAIL  " + name + "  (crashed: " + error.message + ")");
      }
      document.getElementById("results").textContent = lines.join("\n");
    }

    check("new list starts empty", function () {
      return createList().length;
    }, 0);

    check("adding two books stores two", function () {
      const books = addBook(addBook(createList(), "A"), "B");
      return books.length;
    }, 2);

    check("unread count sees both new books", function () {
      const books = addBook(addBook(createList(), "A"), "B");
      return countUnread(books);
    }, 2);

    check("marking one read leaves one unread", function () {
      const books = addBook(addBook(createList(), "A"), "B");
      markRead(books, "A");
      return countUnread(books);
    }, 1);

    check("summary for an empty list", function () {
      return formatSummary(createList());
    }, "0 books, 0 unread");

    check("summary uses singular for one book", function () {
      return formatSummary(addBook(createList(), "A"));
    }, "1 book, 1 unread");
  </script>
</body>
</html>
```

Then make it a repository with a clean starting point:
`git init`, `git add .`, `git commit -m "baseline with failing checks"`.

## 2. Record the baseline — before touching anything

Open `tests.html` in a browser. **Predict first:** how many of the six
checks pass?

**You should see:** 2 PASS and 4 FAIL, every failure crashing with the
same kind of message about reading a property of `undefined`. Write
down the exact counts — this is your baseline, and "four failures, one
error message" is your first clue. In brownfield work, multiple
failures with one shape usually mean **one root cause**, not four bugs.

## 3. Trace the call chain yourself — before the agent does

Ten minutes of your own reading, chat closed:

1. Which functions do the failing checks call? (Follow each FAIL line
   back to its `check`.)
2. `formatSummary` is in `format.js` — but two of its checks fail. Does
   the bug have to be in `format.js`? Trace what `formatSummary`
   *calls*, and you cross a file boundary — the crucial brownfield
   move.
3. Form your hypothesis: name the one function, and if you can, the one
   line. Write it down; you are about to check your own diagnosis
   against the agent's.

**Phase — scope and apply the smallest fix**

## 4. Scope the task card

```text
Goal: make all six checks in tests.html pass.

In scope: the one function you diagnosed, in its file.

Out of scope: tests.html (checks are the specification — they must not
change), the other source file, formatting, renames, "improvements."

Allowed: read files, propose a plan, edit the named file.
Not allowed: install anything, touch git history, edit the checks.
```

## 4b. Put the rule where the agent reads it

A task card lasts one conversation. A standing instruction file lasts the
project: many agents load it at the start of every session. Create
`AGENTS.md` in `reading-list/` with three lines:

```text
Checks: open tests.html in a browser.
Never edit tests.html.
Change at most one function per task.
```

Commit it: `git add AGENTS.md`, then `git commit -m "add agent rules"`.
Start a **fresh** agent session in the folder and, before you paste the
task card, ask:

```text
What rules does this project give you?
```

**You should see:** the three rules stated back. If the agent cannot state
them, the file was not loaded. Check which filename your tool reads (some
read `CLAUDE.md` or a file of their own) and whether that feature is on.
VS Code, for example, "automatically detects an `AGENTS.md` Markdown file
in the root of your workspace" when the `chat.useAgentsMdFile` setting is
on (checked 2026-09-23). On the chat-tool or by-hand route, skip this step.

In step 5, note whether the plan respected the rule without you repeating
it.

## 5. Plan in read-only mode, then approve the smallest diff

Give your agent the task card and ask for a plan without edits —
"identify the root cause, name the exact line, explain why four checks
fail from one cause." Compare its diagnosis against your step-3
hypothesis before approving anything. Then allow the single smallest
edit, and read the diff:

- One file, one line region changed?
- Did it touch `tests.html` or `format.js`? (Reject if so — that is
  the regression risk this lab is about.)
- Can you explain the fix in one sentence?

**Phase — verify the fix and the exit**

## 6. Verify fail → pass, then check the neighbors

Reload `tests.html`. **You should see:** 6 PASS. Now the step careless
fixes skip — the neighbor check: the two `formatSummary` checks lived
in a file the agent never touched, and they pass because the *contract*
between the files survived. Say out loud what would have happened if
the agent had "fixed" the crash by making `countUnread` return a
string.

## 7. Prove your rollback works

`git diff HEAD` shows the accepted change. Now practice the exit:
`git stash` (or check out the baseline commit in a spare clone), reload
`tests.html`, and confirm you are back to 2 PASS / 4 FAIL. Restore the
fix (`git stash pop`), confirm 6 PASS again, and commit. A rollback you
have *run* is a safety net; a rollback you assume is a hope.

## If something goes wrong

- **The agent wants to edit `tests.html`.** That is the classic
  green-at-any-cost move (making the checks pass by weakening the
  checks) — reject it and restate that checks are the specification.
- **The agent rewrites the whole function.** Ask for the minimal fix:
  "change the smallest number of characters that makes all six checks
  pass."
- **All six checks still don't pass.** Re-read the FAIL lines — they
  print expected versus actual. Give the agent (or yourself) exactly
  one failing check at a time.
- **No agent available.** Do steps 3–7 with a chat tool (paste the two
  source files) or fully by hand. The baseline, diagnosis, bounded
  change, neighbor check, and rollback are the skill; the agent is
  optional labor.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors, including git snags.

## What you learned

You established a baseline, traced across files, formed your own diagnosis,
protected the checks with a task card, reviewed a bounded diff, checked an
untouched neighbor, and proved rollback. That loop—not the tool—is what makes
work on existing code controlled.

## Next step

Do it once more on real ground: pick the smallest open issue in a
repository you own (or a fork of something small), and run this exact
loop. When the diff is yours to keep,
[testing with AI](skills/testing-with-ai.md) turns today's checks into
permanent ones. If it is a fork, read its `AGENTS.md`, `CLAUDE.md` and
dotfiles yourself before the agent opens the folder:
[in somebody else's repository](handbook/understand/how-tools-see-your-codebase.md#the-same-file-in-somebody-elses-repository-is-not-a-note-to-you)
that text is a stranger's briefing, and your agent reads it first.
