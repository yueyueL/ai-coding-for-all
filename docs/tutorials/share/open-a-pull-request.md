---
title: Open a pull request on your own project
sidebar_position: 9
description: "Rehearse the whole review loop where nothing social is at stake: a branch on a repository you own, a diff you read before anyone else does, a description that states what changed and what you verified, and a clean merge."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides, careers]
---

> **Status: experimental.** The Git commands and output were verified against
> practice repositories. A local remote stood in for GitHub, so shown remote
> URLs use the form you will see. GitHub screens are described by label because
> their positions change. If a step no longer matches,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** one merged pull request on a repository you own, with a diff
you reviewed yourself and a description a stranger could audit ·
**Time:** 45–60 minutes · **Device:** a computer (git is a command-line
tool) · **Cost:** free · **Account:** a free GitHub account ·
**Prerequisites:** [preserve and compare a working version](tutorials/basics/your-first-git-commit.md),
and one small repository of yours on GitHub — the project from
[publishing with GitHub Pages](./publish-with-github-pages.md) works
well. That one is built entirely in the browser, so it lives on GitHub
and not yet on your computer — step 0 below gets it there, and it is the
step nobody mentions

A pull request packages one change, why it exists, and what you verified.
Rehearse that review loop alone before it matters on someone else's project.

```mermaid
flowchart TD
accTitle: Rehearse a pull request on a repository you own
accDescr: After the project is on your computer, you update main, make a branch, push it, open a pull request, read the diff yourself, then merge. The merge returns you to main; it is not a one-way upload to a second place.
    A[Clone if the repo is only on GitHub] --> B[Update local main]
    B --> C[Create a branch]
    C --> D[Commit the change]
    D --> E[Push the branch]
    E --> F[Open the pull request]
    F --> G[Read the diff yourself]
    G --> H[Merge]
    H --> B
```
Commands below use `main`; if GitHub marks another branch **Default**,
substitute that branch name throughout.

## Why do this on your own repository first

[Your first open-source contribution](./your-first-open-source-contribution.md)
runs the same machinery inside *someone else's* project: a stranger reads
your work, a CONTRIBUTING file sets rules you didn't write, and silence
or rejection feels personal. That social layer is the real lesson there —
and it is a bad place to also be learning what `git push -u` does. Here
you get the same branch, diff, description and merge with nobody else in
the room, so you can close it, redo it, and get it wrong at zero cost.
When the mechanics feel dull, go do the version that has a stranger in
it.

**Phase — prepare the branch**

## 0. Get the repository onto your computer

If you built your project in the GitHub web interface — which is exactly
what [publishing with GitHub Pages](./publish-with-github-pages.md) has
you do — then the repository exists on GitHub and **nowhere on your
machine**. Every command below would fail on its first line. Skip this
section only if you already have a folder on your computer that you
`git push` from.

Copying a repository down is called **cloning**. On the repository's
GitHub page, use the **Code** button and copy the HTTPS URL it shows
(it ends in `.git`). Then, in a folder where you keep projects:

```bash
git clone https://github.com/yourname/study-tracker.git
cd study-tracker
```

**You should see:** Git report that it made the copy:

```text
Cloning into 'study-tracker'...
done.
```

A clone over the network also prints progress lines — `remote:` counts
and `Receiving objects:` — between those two. Now confirm you landed
somewhere real, with a link back to GitHub already configured:

```bash
git log --oneline
git remote -v
```

```text
e4e60a7 starting point
origin	https://github.com/yourname/study-tracker.git (fetch)
origin	https://github.com/yourname/study-tracker.git (push)
```

**You should see:** the commits you made in the browser, and `origin`
twice. `origin` is just a nickname for "the copy on GitHub" — cloning
sets it up for you, which is why the rest of this page can say
`git push origin` without ever explaining where that came from. Your
hashes will differ; they are generated per repository.

Cloning a public repository needs no sign-in, but the first `git push`
in step 4 will. Follow whatever GitHub prompts — a browser sign-in
through the [GitHub CLI](tools/ai-stack/write-and-run-code.md#shelf-entry-github-cli)
(`gh auth login`) or a credential helper, or a personal access
token typed where Git asks for a password. Your account password will
not work: GitHub's own documentation says password-based authentication
for Git has been removed in favor of more secure methods. If it gets
awkward, [common setup problems](help/common-setup-problems.md) covers
the account snags.

## 1. Start from a clean, current main

Three commands, in this order, every time:

```bash
git switch main
git pull --ff-only
git status
```

**You should see:** confirmation that you are on the default branch, that
it matches the copy on GitHub, and that nothing is half-finished:

```text
Already on 'main'
Your branch is up to date with 'origin/main'.
Already up to date.
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
```

`--ff-only` is deliberate: it updates your branch if it can do so
cleanly, and refuses (rather than inventing a merge) if it can't. If you
see modified files here, deal with them before you branch — an unrelated
edit dragged into a pull request is the most common reason a small change
becomes unreviewable.

## 2. Name a branch after the change

A branch is a private workspace with a name. Name it after what you are
doing, not after yourself:

```bash
git switch -c docs/run-instructions
```

**You should see:**

```text
Switched to a new branch 'docs/run-instructions'
```

`docs/`, `fix/`, `feat/` prefixes are a common convention and cost
nothing. The real rule is that someone reading a list of branches should
be able to guess the contents from the name.

**Phase — package one change**

## 3. Change one thing, then read the diff

Make the smallest change that stands on its own. For this run it was four
lines added to a README explaining how to run the project. Then look at
exactly what you touched:

```bash
git status --short --branch
git diff
```

**You should see:** your branch name, the files you changed, and then the
changed lines themselves:

```text
## docs/run-instructions
 M README.md

diff --git a/README.md b/README.md
index 79ede62..b9f259a 100644
--- a/README.md
+++ b/README.md
@@ -1,3 +1,7 @@
 # Study tracker

 A tiny page that records study sessions.
+
+## How to run it
+
+Open `index.html` in any browser. No install, no build step.
```

Lines starting with `+` are additions, `-` are removals, and unmarked
lines are context. This is the same
[read-the-diff habit](handbook/practice/verify-everything.md#paper-trace-and-invariants) you use on
AI output, and it is where accidental deletions, reformatted whole files,
and stray debug lines get caught — while they are still free to fix.

## 4. Commit and push the branch

Stage by name, not with `git add .`, so you commit what you read:

```bash
git add README.md
git commit -m "document how to run the project"
git push -u origin docs/run-instructions
```

**You should see:** the commit summary and then GitHub accepting a new
branch:

```text
[docs/run-instructions f8bd57d] document how to run the project
 1 file changed, 4 insertions(+)
To https://github.com/yourname/study-tracker.git
 * [new branch]      docs/run-instructions -> docs/run-instructions
branch 'docs/run-instructions' set up to track 'origin/docs/run-instructions'.
```

`-u` links your local branch to the one on GitHub, so later pushes on
this branch are just `git push`. Nothing has changed on `main` yet —
pushing a branch proposes nothing by itself.

## 5. Read the whole branch as one diff

You reviewed one edit in step 3. A reviewer sees the *branch*: every
commit, combined. Look at what they will look at:

```bash
git diff main...docs/run-instructions --stat
```

**You should see:** a summary of the whole proposal:

```text
 README.md | 4 ++++
 1 file changed, 4 insertions(+)
```

Drop `--stat` to read the full text. The three-dot form compares your
branch against the point where it left `main`, which is what a pull
request shows. Ask three questions before you go anywhere near a browser:

- **Is every changed file here on purpose?** A `package-lock.json`, an
  editor config, or a whole reformatted file you never meant to touch is
  the classic surprise.
- **Would the summary line still be true if someone only read it?** If
  the diff does two things, the branch should have been two branches.
- **Is there anything in here that should not be public forever?** Keys,
  tokens, a personal path, a test password — see
  [protect an API key](tutorials/basics/protect-an-api-key.md). Deleting
  it in a later commit does not remove it from history.

Reviewing your own work before requesting review is the habit. Asking
someone to find what you could have found yourself spends their goodwill
on your homework.

**Phase — review and merge**

## 6. Open the pull request

Now the browser. Right after a push, GitHub usually offers a
**Compare & pull request** action on the repository page; if it has
scrolled away, the repository's **Pull requests** area has a button to
start a new one and pick your branch. Confirm the base is your default
branch and the compare branch is yours, then create it.

**You should see:** a pull request page with a **Files changed** tab that
shows the same diff you just read in the terminal. If it shows more, stop
and go back to step 5 — the terminal was telling the truth.

## 7. Write the description as evidence

"Updated README" tells a reader nothing they could not get from the file
list. The description is where you make the change auditable. Four
headings do the whole job:

```text
## What changed
Added a "How to run it" section to README.md — one command and what
you should see when it works.

## Why
Two people who tried the project asked how to start it. Nothing in the
repository answered that.

## What I verified
- Followed the new instructions from a fresh terminal in a copy of the
  repo: the page opened.
- Checked the file name in the instructions matches the file in the repo.

## AI assistance
An assistant drafted the wording. I ran the command myself and rewrote
the final sentence.
```

The third and fourth headings are the ones this hub cares about most.
They are the same honesty your
[README](./write-a-project-readme.md) carries — *what AI did versus what
you verified* — applied to a single change, and they follow the standard
in [verify everything](handbook/practice/verify-everything.md). A
reviewer who can see what you checked knows exactly what is left to
check. A reviewer who can't has to redo all of it, or trust you blindly;
neither is a favor.

If the change is bigger than this one, add a line naming what would
break and how to undo it. "Revert this commit" is a perfectly good
answer, and writing it down forces you to notice when it isn't true.

## 8. Merge, then clean up locally

When the diff and the description agree, merge it yourself
(**Merge pull request**, then **Confirm merge**) and accept GitHub's
offer to delete the branch on its side. Then bring your computer back in
line:

```bash
git switch main
git pull --ff-only
git branch -d docs/run-instructions
git fetch --prune
```

**You should see:** your local `main` fast-forward onto the merge, and the
finished branch deleted:

```text
Switched to branch 'main'
Your branch is up to date with 'origin/main'.
From https://github.com/yourname/study-tracker
   6ad6daf..81a9058  main       -> origin/main
Updating 6ad6daf..81a9058
Fast-forward
 README.md | 4 ++++
 1 file changed, 4 insertions(+)
Deleted branch docs/run-instructions (was f8bd57d).
```

`git branch -d` (lowercase) refuses to delete a branch whose work is not
merged anywhere — a small safety net worth keeping, and one that also
refuses after a squash merge, for a reason worth reading in the
troubleshooting list below. `git fetch --prune`
drops the local memory of the remote branch GitHub just deleted. Save the
pull request URL: a merged PR with a real description is the most
compact piece of evidence a
[portfolio](./the-three-project-portfolio.md) can carry.

## If something goes wrong

- **`fatal: not a git repository (or any of the parent directories): .git`.**
  You are in a folder Git knows nothing about — almost always because
  the repository is still only on GitHub, or because you forgot the `cd`
  after cloning. Go back to step 0. Do **not** run `git init` here: that
  would start a second, unrelated repository with no connection to the
  one on GitHub.
- **`fatal: 'origin' does not appear to be a git repository`.** This
  folder is a repository, but nothing has told it where GitHub is —
  typical of a project you started locally with `git init` rather than
  cloning. `git remote -v` will print nothing. Create the repository on
  GitHub first, then attach it with
  `git remote add origin https://github.com/yourname/study-tracker.git`
  and push with `git push -u origin main`.
- **`git push` is rejected.** Read the message rather than adding
  `--force`. "Updates were rejected" usually means the branch on GitHub
  has commits yours doesn't — `git pull --ff-only` on that branch, then
  push. Never force-push your default branch.
- **The pull request shows files you didn't touch.** Almost always a
  `git add .` or a stray formatter run. Close the pull request, go back
  to a clean branch from step 1, and redo only the intended change.
  Nobody is bothered by a closed PR on your own repo.
- **`git switch` says "unknown option".** You are on an older git;
  `git checkout -b name` and `git checkout main` do the same two jobs.
- **`git branch -d` refuses after a merge that went through.** The exact
  message:

  ```text
  error: The branch 'docs/run-instructions' is not fully merged.
  If you are sure you want to delete it, run 'git branch -D docs/run-instructions'.
  ```

  If the repository is set to **Squash and merge** (a common setting),
  GitHub replays your work as one new commit on `main` rather than
  joining your branch to it, so your branch is not an ancestor of `main`
  and `-d` cannot prove it is safe to delete. Confirm on GitHub that the
  pull request says merged, check that `git log --oneline` on your
  updated `main` contains the change, and only then use `-D`.
- **There is a merge conflict.** Your branch and `main` changed the same
  lines. Read both versions and decide yourself — do not accept an AI's
  resolution you haven't read, because a conflict is exactly where a
  plausible-looking merge quietly deletes someone's work.
- **A secret is in the diff.** Treat it as leaked: revoke it at the
  provider first, then remove it. [Security basics for AI
  coding](handbook/practice/security-basics-for-ai-coding.md) covers the
  order of operations.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and account
  snags.

## What you learned

You completed the pull-request loop on your own repository: clean `main`,
bounded branch, diff review before staging and before requesting review,
an evidence-based description, merge, and local cleanup. The commands
transfer; the lasting habit is reviewing your own work before asking
someone else to review it.

## Next step

Two directions, and they compose:
[add a basic CI check](./add-a-basic-ci-check.md) so every future pull
request is tested by a machine before you read it, or take the same
machinery somewhere it has a stranger in it with
[your first open-source contribution](./your-first-open-source-contribution.md).
The [git and version control skill](skills/git-and-version-control.md)
drills the underlying loop until it is reflex.
