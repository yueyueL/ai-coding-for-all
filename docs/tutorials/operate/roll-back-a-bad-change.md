---
title: Roll back a bad change
sidebar_position: 2
description: "The recovery ladder for an AI edit you did not want: restore the file, unstage it, revert the commit, and find work you thought was gone."
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides]
---

> **Every transcript on this page is real.** All the commands below were
> executed end to end in a throwaway practice repository (Git 2.39.5)
> and the output is pasted unedited. Only the commit hashes will differ
> on your machine — they are generated per repository. This tutorial
> uses Git alone, so there are no third-party screens to drift out of
> date.

**Result:** you can undo an unwanted change at four different stages —
uncommitted, staged, committed, and apparently lost — without guessing,
and you know which of those undos destroys work · **Time:** 40–50
minutes · **Device:** a computer (Git is a command-line tool; on Windows
use Git Bash, which ships with Git for Windows) ·
**Cost:** free · **Account:** none · **Prerequisites:**
[preserve and compare a working version](tutorials/basics/your-first-git-commit.md) — you
should be able to run `git init`, `git add`, `git commit`, and
`git diff` without looking them up

"The AI changed things I didn't want. How do I undo it?" is the most
common panic moment in AI-assisted work, and the reason it feels
frightening is that the answer depends on *when* you noticed. Five
seconds after the edit, one word fixes it. After a commit, a different
command fixes it. After the wrong kind of undo, a third command usually
still saves you. This tutorial walks the whole ladder on a practice
repository you break on purpose, so the first time you use these
commands is not the day it matters.

## The ladder — find your rung before you type anything

![A panicked learner reaches for a red reset lever while the AI points to a four-rung recovery ladder with the lowest rung highlighted: climb only as high as needed.](/img/figures/roll-back--ladder-not-lever.webp)

Diagnose first. Run `git status` and read it; it tells you which rung
you are on.

| What happened | Rung | The move |
| --- | --- | --- |
| Files were edited; you have not run `git add` | 1 | `git restore <file>` |
| You already ran `git add` | 2 | `git restore --staged <file>`, then rung 1 |
| You already committed it | 3 | `git revert <commit>` |
| A file is gone and the deletion is committed | 4 | `git restore --source=HEAD~1 -- <file>` |
| You ran `git reset --hard` and a commit vanished | 4 | `git reflog`, then `git branch rescue <hash>` |

**Climb only as high as you need.** Every rung above the one that fits
your situation touches more history than your problem requires. And
resist the urge to ask the assistant to "undo whatever you just did" —
the tool that made the mess is not the tool that should be trusted to
measure it. Five commands you understand beat one prompt you hope
about.

## 1. Build the practice repo

Make a folder somewhere disposable, open a terminal inside it, and set
up a two-file project with one commit:

```bash
git init -b main
printf '<h1>Study tracker</h1>\n<p>Sessions this week: 3</p>\n' > index.html
printf '# Notes\n\nIdeas for later.\n' > notes.md
git add index.html notes.md
git commit -m "starting point"
```

Confirm the snapshot exists:

```text
$ git log --oneline
22315c8 starting point
```

**You should see:** one commit with your message. If Git complains about
your identity, set a name and email for this repository only —
[preserve and compare a working version](tutorials/basics/your-first-git-commit.md)
covers that error.

That single commit is the entire safety net. Everything below works
*because* a known-good state was recorded first. No commit, no ladder.

## 2. Rung 1 — nothing is committed yet

This is the common case: an assistant rewrote a file and you dislike the
result. Simulate it by overwriting the page and losing the heading:

```bash
printf '<p>Sessions this week: 3</p>\n<p>Tidied by the assistant.</p>\n' > index.html
```

Now diagnose before you fix. `git status --short` names the files
touched; `git diff` shows the exact lines:

```text
$ git status --short
 M index.html

$ git diff
diff --git a/index.html b/index.html
index d7b9696..9251392 100644
--- a/index.html
+++ b/index.html
@@ -1,2 +1,2 @@
-<h1>Study tracker</h1>
 <p>Sessions this week: 3</p>
+<p>Tidied by the assistant.</p>
```

**You should see:** the heading on a `-` line — removed — and the new
paragraph on a `+` line. That is the whole diagnosis: one line deleted
that you never asked to delete. Now undo it:

```text
$ git restore index.html

$ git status --short

$ cat index.html
<h1>Study tracker</h1>
<p>Sessions this week: 3</p>
```

**You should see:** `git restore` print nothing at all (Git is quiet when
it succeeds), an empty `git status`, and the original file back. Silence
plus a clean status is success.

:::caution[Restore is itself destructive]
It throws away the uncommitted edits to that file, and those edits were
never recorded anywhere, so nothing can bring them back. Read `git diff`
*first*, every time. If the AI's version contained one good idea among
the damage, copy that part somewhere before restoring.
:::

## 3. Rung 2 — you already ran `git add`

Staging changes nothing about the danger; it just moves the mess one
step along. Make a new edit and stage it:

```bash
printf '<h1>Study tracker</h1>\n<p>Sessions this week: 3</p>\n<p>Half-finished edit.</p>\n' > index.html
git add index.html
```

`git status --short` shows two columns. The **left** column is the
staging area, the **right** column is your working files:

```text
$ git status --short
M  index.html
```

**You should see:** the `M` in the *left* position with a space after it
— staged. Unstage it, then look again:

```text
$ git restore --staged index.html

$ git status --short
 M index.html
```

**You should see:** the `M` move to the *right* position. The change is
still in your file; it is simply no longer queued for the next commit.
That is all `--staged` does. To also discard the edit, take rung 1:

```text
$ git restore index.html

$ git status --short
```

**You should see:** an empty status: nothing staged, nothing modified.
Two commands, in that order — unstage, then restore.

## 4. Rung 3 — you already committed it

Now the mistake is in history. Commit a line that should never have been
committed:

```bash
printf '<h1>Study tracker</h1>\n<p>Sessions this week: 3</p>\n<p>key = sk-not-a-real-key</p>\n' > index.html
git add index.html
git commit -m "add tracking snippet"
```

```text
$ git log --oneline
7e1f8e1 add tracking snippet
22315c8 starting point
```

The safe undo is `git revert`. It does not erase the bad commit; it
writes a **new** commit that reverses it. Git's own documentation puts
it plainly: revert is used "to record some new commits to reverse the
effect of some earlier commits (often only a faulty one)."

```text
$ git revert --no-edit HEAD
[main 00e84a9] Revert "add tracking snippet"
 Date: Sat Jul 25 01:51:42 2026 +0800
 1 file changed, 1 deletion(-)

$ git log --oneline
00e84a9 Revert "add tracking snippet"
7e1f8e1 add tracking snippet
22315c8 starting point

$ cat index.html
<h1>Study tracker</h1>
<p>Sessions this week: 3</p>
```

**You should see:** the file back to its good state and **both** commits
still in the log — the mistake and its reversal. That honesty is the
feature. Anyone who already pulled your branch gets a change that
applies cleanly on top of what they have, instead of a history that
silently disagrees with theirs. `--no-edit` accepts the generated commit
message so no editor opens.

### The destructive alternative, shown honestly

`git reset --hard` is the command people reach for in a panic, and it is
genuinely useful — on a private branch nobody has pulled. It moves your
branch backwards and makes your files match, discarding what came after.
Git's own manual page describes `--hard` as: "Resets the index and
working tree. Any changes to tracked files in the working tree since
`<commit>` are discarded. Any untracked files or directories in the way
of writing any tracked files are simply deleted." Read that second
sentence twice: *discarded* means gone, with no commit to recover from.
Untracked files are otherwise left alone — but a file Git has never
been told about is exactly the file with no safety net, which is why
step 6 below comes as a surprise to most people.

Commit one more bad change, then erase it:

```bash
printf '<h1>Study tracker</h1>\n' > index.html
git add index.html
git commit -m "drop the sessions line"
```

```text
$ git log --oneline
60b09d2 drop the sessions line
00e84a9 Revert "add tracking snippet"
7e1f8e1 add tracking snippet
22315c8 starting point

$ git reset --hard HEAD~1
HEAD is now at 00e84a9 Revert "add tracking snippet"

$ git log --oneline
00e84a9 Revert "add tracking snippet"
7e1f8e1 add tracking snippet
22315c8 starting point
```

**You should see:** the commit gone from the log entirely — no reversal
commit, no trace. Compare the two rows honestly:

| What changes | `git revert` | `git reset --hard` |
| --- | --- | --- |
| History | Adds a commit; nothing is removed | Moves the branch back; commits drop off |
| Safe on a shared branch | Yes | No — collaborators' history no longer matches |
| Uncommitted work in your files | Protected — it refuses rather than overwrite the files the revert touches (edits elsewhere are left alone) | Overwritten, with no copy kept |
| Recoverable afterwards | Nothing to recover | Committed work usually recoverable (rung 4); uncommitted work is not |

The rule that keeps beginners safe: **revert by default; use
`reset --hard` only on a branch that exists only on your machine, and
only when your working files are already clean.**

## 5. Rung 4 — it's deleted, or the commit is gone

Two flavors of "it's really gone" — and in both, it usually is not.

### A file was deleted and the deletion is committed

An agent "cleaning up" the project removes a file, and the cleanup gets
committed:

```bash
git rm notes.md
git commit -m "clean up unused files"
```

The file is missing from the folder, but Git still holds every version
it ever recorded. Ask which commits touched it:

```text
$ ls
index.html

$ git log --oneline -- notes.md
f0d2e2c clean up unused files
22315c8 starting point
```

**You should see:** the deleting commit at the top and the last commit
that still contained the file below it. Pull the file out of the commit
*before* the deletion — `HEAD~1` means "one commit back":

```text
$ git restore --source=HEAD~1 -- notes.md

$ ls
index.html
notes.md

$ git status --short
?? notes.md
```

**You should see:** the file back on disk, and `??` — untracked. This
detail surprises people: the deletion is still recorded in history, so
Git treats the recovered file as new. Finish the job by committing it:

```text
$ git add notes.md && git commit -m "put notes.md back"
[main cf860a3] put notes.md back
 1 file changed, 3 insertions(+)
 create mode 100644 notes.md
```

Use `git restore --source` when you want *one file* back and want to
keep the rest of that commit. When the whole commit was wrong, rung 3's
`git revert` is the shorter road.

### A commit vanished after `reset --hard`

Git keeps a private local journal of everywhere your branch tip has
been, including the places you moved away from. That journal is the
reflog, and it is the reason `reset --hard` on committed work is
recoverable:

```text
$ git reflog
cf860a3 HEAD@{0}: commit: put notes.md back
f0d2e2c HEAD@{1}: commit: clean up unused files
00e84a9 HEAD@{2}: reset: moving to HEAD~1
60b09d2 HEAD@{3}: commit: drop the sessions line
00e84a9 HEAD@{4}: revert: Revert "add tracking snippet"
7e1f8e1 HEAD@{5}: commit: add tracking snippet
22315c8 HEAD@{6}: commit (initial): starting point
```

**You should see:** your whole session, newest first — including
`reset: moving to HEAD~1` and, on the line below it, the commit that
reset threw away. Read it as a story: each line is a place your branch
stood.

Do not reset again to get it back. Park the lost commit on a branch,
where you can look at it before deciding anything:

```text
$ git branch rescue 60b09d2

$ git log --oneline rescue
60b09d2 drop the sessions line
00e84a9 Revert "add tracking snippet"
7e1f8e1 add tracking snippet
22315c8 starting point

$ git show --stat rescue
commit 60b09d2e346fc746e4cfc655bb822dced1187c8c
Author: Practice User <practice@example.com>
Date:   Sat Jul 25 01:51:42 2026 +0800

    drop the sessions line

 index.html | 1 -
 1 file changed, 1 deletion(-)
```

**You should see:** the "lost" commit alive at the tip of a branch named
`rescue`, with its files intact. From there you can copy a file out of
it with `git restore --source=rescue -- <file>` — no destructive command
required.

Two honest limits on the reflog. It is **local only**: it lives in your
repository and does not travel with a clone or a push, so it cannot
rescue work from a machine you no longer have. And its entries
**expire** — Git's defaults are 90 days for entries still reachable
(`gc.reflogExpire`) and 30 days for unreachable ones
(`gc.reflogExpireUnreachable`). It is a safety net for this week's
mistake, not an archive.

## What Git cannot undo

Every rung above restores *tracked files*. Nothing here reaches outside
the repository, and this is the part beginners learn the expensive way:

- **Uncommitted edits you discarded.** `git restore` and
  `reset --hard` overwrite them, and they were never recorded, so no
  reflog entry exists.
- **A leaked secret.** Reverting the commit removes the key from the
  current files; it does not remove it from history, from anyone's
  clone, or from the provider's logs. Rotate the key — see
  [protect an API key](tutorials/basics/protect-an-api-key.md) and
  [security basics](handbook/practice/security-basics-for-ai-coding.md).
- **Anything a command already did.** Rows written to or dropped from a
  database, emails and messages sent, money spent, files deleted outside
  the project folder, packages published. This is why
  [working with agents](handbook/grow/understanding-agents.md#manage-one-safely) insists you read
  a command before approving it: the review step is the only undo those
  actions have.

Write that boundary down once and it stops being a surprise: Git covers
your files; everything else needs its own plan.

## If something goes wrong

- **`printf: command not found`, or `>` writes nothing useful.** You are
  in PowerShell or the Windows command prompt, where `printf` does not
  exist. Open **Git Bash** instead — it is installed alongside Git for
  Windows, and every command on this page behaves there as shown. Git
  itself behaves the same everywhere; only the shell around it differs.
- **`git init -b main` is rejected.** Run `git init` on its own. Your
  first branch may then be named `master` — Git's documented default
  until it changes in a future release — and every command on this page
  behaves identically; only the branch name in the output differs.
- **`git restore` is not recognized.** `restore` arrived in Git 2.23
  (August 2019), which split the old `git checkout` into `git switch`
  and `git restore`. On an older Git the equivalents are
  `git checkout -- <file>` for rung 1 and `git reset HEAD <file>` for
  rung 2. Both still work in current Git.
- **`error: pathspec 'notes.md' did not match any file(s) known to git`.**
  That is the exact message Git gives when it has never tracked the name
  you typed — check the spelling, or you may be in the wrong folder. For
  a file that *was* tracked and then deleted, use the `--source` form in
  rung 4.
- **Revert refuses because your files are dirty.** The real message:

  ```text
  error: Your local changes to the following files would be overwritten by merge:
  	index.html
  Please commit your changes or stash them before you merge.
  Aborting
  fatal: revert failed
  ```

  This is Git protecting work you have not saved. Commit it (or set it
  aside) and run the revert again.
- **Revert stops with a conflict.** If later commits touched the same
  lines, Git cannot reverse the change on its own and says so:

  ```text
  Auto-merging index.html
  CONFLICT (content): Merge conflict in index.html
  error: could not revert 48bbe51... add tracking snippet
  hint: After resolving the conflicts, mark them with
  hint: "git add/rm <pathspec>", then run
  hint: "git revert --continue".
  hint: You can instead skip this commit with "git revert --skip".
  hint: To abort and get back to the state before "git revert",
  hint: run "git revert --abort".
  ```

  That block comes from a separate conflict run, so its hash
  (`48bbe51`) is not the `7e1f8e1` you saw above — only the shape of the
  message matters. The word `error` here means "I stopped and left this
  for you", not "something is broken" — your history is untouched until
  you finish or abort.

  `git status --short` then shows `UU index.html`. If you are not ready
  to resolve it by hand, `git revert --abort` puts everything back
  exactly as it was — in our run it printed nothing and left a clean
  status.
- **A full-screen editor opened and you're trapped.** You ran
  `git revert` without `--no-edit`, so Git opened an editor for the
  message. Type `:q!` and press Enter to escape (that's vim), then run
  the command again with `--no-edit`.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, including the "we keep going in
  circles" loop that often precedes a panicked undo.

## What you learned

You can now answer the question that stops most beginners cold —
*the AI changed something I didn't want, how do I undo it?* — by
diagnosing with `git status` and `git diff` instead of guessing, then
choosing the smallest rung that fits: `git restore` for an unsaved edit,
`git restore --staged` for a staged one, `git revert` for a committed
one, `git restore --source` for a deleted file, and `git reflog` for a
commit you thought was gone. You also know the honest difference between
revert and `reset --hard`, and that neither of them reaches the
database, the sent message, or the leaked key. That is what turns AI
edits from a risk into an experiment: reversible by default.

Keep the habit sharp in
[Git and version control](skills/git-and-version-control.md), which
drills the same loop until it is reflex.

## Next step

Turn what just happened into a record you can learn from and show
people:
[write a small incident note](tutorials/operate/write-a-small-incident-note.md).
