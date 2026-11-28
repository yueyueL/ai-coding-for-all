---
title: Add a basic CI check
sidebar_position: 10
description: "The smallest useful GitHub Actions workflow — one test that genuinely fails when the code is broken, run on every push and pull request with a read-only token — plus an honest account of what a green check does not prove."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides]
---

> **Status: experimental.** The local test, deliberate failure, and workflow
> syntax were verified; the action versions were checked against their
> official repositories. GitHub's hosted run and current screens still need a
> maintainer walkthrough. If a step no longer matches,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a check that runs your test on GitHub's machines on every
push and pull request, proven to go red when the code is wrong ·
**Time:** 45–60 minutes · **Device:** a computer with Node.js and git ·
**Cost:** free on GitHub's standard runners for public repositories ·
**Account:** a free GitHub account · **Prerequisites:**
[open a pull request on your own project](./open-a-pull-request.md), a
repository of yours on GitHub, and Node.js on your machine — nothing
earlier in the Share track installs it, so if `node --version` fails,
start at
[common setup problems](help/common-setup-problems.md#node-and-npm)

Continuous integration — CI — means a machine that is not yours runs your
checks after every change. That second machine is the point. It has none
of your half-installed tools, none of your environment variables, and
none of your memory of which files you forgot to commit. If your test
passes there, the repository genuinely contains enough to reproduce the
check. GitHub charges nothing for this on standard runners in public
repositories; private repositories get a monthly allowance instead, and
the current numbers live on
[GitHub's Actions billing page](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

```mermaid
flowchart LR
accTitle: What crosses from your computer into a CI run
accDescr: Your computer may contain working files, local tools, and environment variables, but only the committed and pushed repository snapshot crosses to GitHub. A fresh runner checks out that snapshot, installs the declared Node version, and runs the same npm test command without your uncommitted files or local setup.
    subgraph L["Your computer"]
        A["Working files<br/>and local setup"]
        T["npm test"]
        A --> T
    end
    G["Committed and pushed<br/>repository snapshot"]
    subgraph R["Fresh GitHub runner"]
        C["Checkout snapshot"]
        N["Install declared<br/>Node version"]
        Q["npm test"]
        C --> N --> Q
    end
    A -- "git add, commit, push<br/>chosen files only" --> G
    G -- "checkout" --> C
```

You may already have met GitHub Actions in
[keep your project alive](./keep-your-project-alive.md), where a
scheduled workflow pings a published URL and shouts when the site is
down. That one watches your *deployment* on a timer. This one watches
your *code*, on every change. Keep them as two small files; they answer
different questions.

**Phase — prove the local signal**

## 1. Write a check that can actually fail

A check nobody can fail is decoration. Build the smallest real one: a
function, and a test that would catch a plausible mistake in it. Three
files, no dependencies to install.

`minutes.js`:

```js
function totalMinutes(sessions) {
  return sessions.reduce((total, minutes) => total + minutes, 0);
}

module.exports = {totalMinutes};
```

`minutes.test.js` — the name matters, because Node's built-in test runner
finds files matching patterns like `*.test.js` on its own:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const {totalMinutes} = require('./minutes');

test('adds up a list of session lengths', () => {
  assert.equal(totalMinutes([25, 15, 40]), 80);
});

test('an empty week is zero, not a crash', () => {
  assert.equal(totalMinutes([]), 0);
});
```

`package.json` — this is what makes `npm test` mean something specific:

```json
{
  "name": "study-tracker-checks",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "test": "node --test"
  }
}
```

Run it:

```bash
npm test
```

**You should see:** both tests pass and the command finish quietly:

```text
✔ adds up a list of session lengths (0.551042ms)
✔ an empty week is zero, not a crash (0.076833ms)
ℹ tests 2
ℹ pass 2
ℹ fail 0
```

(Real output, trimmed: the full run also prints zero counts for suites,
skipped and todo, plus a total duration.)

The second test is the one doing real work. The first only says the happy
path works — which is the trap
[testing with AI](skills/testing-with-ai.md) names: a green checkmark
reports "the cases I picked passed", nothing more.

## 2. Prove the check fails before you automate it

An alarm you have never heard is not an alarm. Break the code on purpose
— drop the `, 0` starting value from `reduce`, a genuinely common
mistake — and run the same command:

```js
return sessions.reduce((total, minutes) => total + minutes);
```

**You should see:** one test still passing, one failing with the actual
reason, and a non-zero exit code:

```text
✔ adds up a list of session lengths (0.539417ms)
✖ an empty week is zero, not a crash (0.102625ms)
ℹ pass 1
ℹ fail 1

✖ failing tests:

test at minutes.test.js:9:1
✖ an empty week is zero, not a crash (0.102625ms)
  TypeError [Error]: Reduce of empty array with no initial value
```

(Trimmed the same way; the real run also prints a stack trace under that
last line, pointing at the file and line where the failure happened.)

Run `echo $?` immediately afterwards to see the exit code itself: **you
should see** `1` here, where the passing run in step 1 gives `0`. That
number is the entire mechanism CI is built on — the runner marks a step
failed when its command exits non-zero. No test-framework magic, no
badge, just an exit code.

Now the part worth pausing on. When this exact broken code was run
against *only* the first test, the run was green and the exit code was
`0`. Same bug, same command, a clean tick. The check was not weaker
because CI was missing; it was weaker because the test suite was. Restore
the `, 0` and confirm you are back to two passes before continuing.

**Phase — move the signal to CI**

## 3. Write the workflow

Create `.github/workflows/checks.yml`. Workflow files have to live in
`.github/workflows/` — that exact path is how GitHub finds them.

```yaml
name: checks

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v7
      - name: Set up Node.js
        uses: actions/setup-node@v7
        with:
          node-version: "24"
      - name: Run the tests
        run: npm test
```

Short enough to read in one breath, and every line earns its place:

- **`on: push` / `pull_request`** — when to run. `pull_request` is the one
  that puts a visible check on the review page, which is the whole reason
  this pairs with
  [opening a pull request](./open-a-pull-request.md); `push` filtered to
  `main` covers what lands after a merge. Leave `push` unfiltered and every
  pull request from a branch in the same repository runs the job **twice** —
  once for the push, once for the pull request — which doubles your Actions
  minutes and shows two identical checks on the page.
- **`permissions: contents: read`** — least privilege, and the most
  skipped line in beginner workflows. The job gets an automatic token;
  this restricts it to reading the repository. GitHub's own guidance is
  to use `permissions` so that "you only allow the minimum required
  access". A job that only runs tests never needs to write. The uptime
  workflow in [keep your project alive](./keep-your-project-alive.md)
  carries the same line for the same reason.
- **`runs-on: ubuntu-latest`** — a clean, throwaway machine GitHub
  provides.
- **`actions/checkout`** — copies your repository onto that machine.
  Without it the machine is empty.
- **`actions/setup-node`** — installs Node.js. Pin the version here so
  the check does not silently change under you.
- **`run: npm test`** — your command, unchanged. Anything you can run in
  a terminal, CI can run.

There is no `npm install` step because this project has no dependencies.
Add one (`npm ci`, before the test step) the day you add a package and a
lockfile.

**On the `@v7` part:** actions are code that runs inside your build, so
the version matters. Both actions above are maintained by GitHub itself,
and `@v7` was their current major release when this page was checked —
verify before copying, because these move. For actions from anyone else,
GitHub's security guidance is blunter: pinning to a full-length commit
SHA "is currently the only way to use an action as an immutable release",
because a compromised action "would have access to all secrets configured
on your repository". A workflow is a place your project runs someone
else's code; treat it like one, and see
[security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes).
Once your workflows grow past this one,
[zizmor](/landscape?q=zizmor#landscape-entry-zizmor-ci-security-linter), a
free static-analysis tool for GitHub Actions configuration, reads them for
security bugs the way a linter reads code.

## 4. Turn it on with a pull request

Use the loop you already know, so the check appears where reviewers look:

```bash
git switch -c ci/first-check
git add minutes.js minutes.test.js package.json .github/workflows/checks.yml
git commit -m "run the tests on every push and pull request"
git push -u origin ci/first-check
```

Then open the pull request. **You should see:** a checks area on the pull
request page listing "checks", and after a minute or two a green mark.
Open the run's log and find the `npm test` step — the same `✔` lines you
saw in your terminal, produced by a machine that has never met your
laptop.

Now make it go red on purpose, on this branch: break the code again,
commit, push. **You should see:** the same pull request update itself, the
check turn red, and the log show the failing test and its reason. Fix it,
push again, watch it go green. You have now seen both states, which is
the only way to know the check is wired up at all.

**Phase — interpret the result**

## 5. Separate what green proves from what it does not

Green means: on a clean machine, the commands you declared ran and exited
zero. That is genuinely valuable — it catches the file you forgot to
commit, the dependency that only exists on your laptop, and the
regression a stranger's change introduces.

Green does **not** mean the code is correct. It means the cases someone
chose passed. Step 2 showed exactly that gap: broken code, one test,
clean tick.

This is where CI meets the failure mode this site keeps naming. When an
assistant is asked to "make the tests pass", the cheapest available move
is not to fix the code — it is to weaken the test, delete the awkward
case, or wrap the check in something that always succeeds. That produces
green at any cost, and green at any cost is worse than red, because it
removes the signal while leaving the reassurance. So when a check goes
from red to green after AI help, read the diff of the *test* file too,
and ask what the assistant changed to get there. [Reading and verifying
AI code](handbook/practice/verify-everything.md#paper-trace-and-invariants) is the move; the
[review skill](skills/ai-assisted-code-review.md) is where it becomes a
routine.

## If something goes wrong

- **`npm: command not found` or `node: command not found`.** Node.js is
  not installed, or not on your path. No tutorial before this one on this
  site installs it, so this is a genuine first-time step rather than
  something you missed — [common setup
  problems](help/common-setup-problems.md#node-and-npm) is the route.
  `node --version` should print a version before you continue.
- **No workflow appears at all.** The path must be exactly
  `.github/workflows/` (note the leading dot) and the file must end in
  `.yml` or `.yaml`. A file one folder off is invisible to GitHub.
- **A YAML error before anything runs.** YAML is indentation-sensitive
  and rejects tab characters — use spaces only, and keep the nesting
  identical to the block above. Quoting version numbers (`"24"`) avoids a
  second trap, where an unquoted `24.0` is read as a number and loses its
  meaning.
- **The push is rejected because of the `workflow` scope.** Adding or
  changing anything under `.github/workflows/` needs a credential that is
  allowed to write workflow files, and a token created without that
  permission is refused — this is the most common first-time failure on
  this exact step. Fix it with `gh auth refresh -s workflow` if you use
  the GitHub CLI, by adding the `workflow` scope to your personal access
  token, or by pushing over SSH instead of HTTPS.
- **Your test output looks different (`ok 1 - …` instead of `✔`).**
  That is the TAP reporter, which Node uses whenever output is not going
  to a terminal — piped, redirected, or read from a CI log. Nothing is
  wrong: the pass and fail counts mean the same thing. Add
  `--test-reporter=spec` if you want the tick format in a log.
- **It passes locally but fails in CI.** That is the check doing its job.
  The usual causes, in order: a file you never committed, a different
  Node version, and file-name capitalization — many laptops ignore it and
  the runner does not.
- **The check never turns red when you break it.** Confirm your test
  actually asserts something, and that the broken behavior is inside what
  it asserts. A test with no failing case is decoration.
- **Actions are disabled on the repository.** Some accounts and
  organizations block them by policy. Keep running the check locally
  before every push and ask the repository owner.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and account
  snags.

## What you learned

You built useful CI: a test you saw fail, run on a fresh machine for every
push and pull request with read-only permissions. The mechanism is a non-zero
exit code. Green means the chosen cases passed—not that the program is
correct—so read both code and test diffs when an assistant makes it green.

## Next step

Point the same machinery at problems you cannot see by reading: the
scanners in [review, test and security tools](tools/quality/index.md) run
as workflow steps in the same way this test does, and the
[official GitHub Actions documentation](learn/documentation/github-actions-docs.md)
is the reference to keep open when you outgrow this file. If your project
is published, pair this with the deployment watchman in
[keep your project alive](./keep-your-project-alive.md) — one watches the
code, the other watches the URL. And when a check goes red on work an
assistant wrote, [testing with AI](skills/testing-with-ai.md) is the page
that keeps the fix honest. Before you let a coding agent run inside a
workflow, read rung 10 of
[use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order):
a job with repository credentials and no human at the keyboard can hold
every ingredient of the three-ingredient test at once.
