---
title: Preserve and compare a working version
sidebar_position: 4
description: "Keep a known-good version, inspect exactly what changed, and restore it using a browser-friendly file pair or Git on a computer."
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides]
---

**Result:** a known-good version you can reopen, an exact record of what
changed, and a recovery you have tested · **Time:** 20–30 min · **Device:**
phone/browser or computer · **Cost:** free · **Account:** none

Choose one complete lane:

- **Phone/browser lane:** keep dated whole-file versions and compare them
  yourself. This proves version preservation and comparison, but not Git
  proficiency. Save each version under a distinct filename in a notes app
  or a vetted phone editor — see the
  [phone route](start-here/paths/limited-device.md#phone-lane)
  (Acode, Spck Editor,
  or vscode.dev when you have a connection).
- **Computer lane:** use Git to create the same safety net, inspect a diff,
  and restore a tracked file.

Both lanes reach the core gate: you can identify the exact change and recover
the known-good version. Neither can undo a command that changed a database,
sent a message, spent money, or exposed a secret.

## Phone/browser lane: dated version pairs

Use the page from
[Change code you didn't write](./change-code-you-didnt-write.md).

1. Save or paste the last working code under a name that will not be
   overwritten, such as `counter-1-working.html`. In a notes app, put the date
   and “button counts; message appears every fifth click” above the code.
2. Make the one bounded change from that tutorial and save it as
   `counter-2-every-third.html`. Never reuse the first name.
3. Put the two versions side by side, or switch between them, and write the
   exact difference: for example, “the condition changed from `% 5` to `% 3`;
   no other line changed.” A visual comparison is slower than `git diff`, but
   it tests the same habit.
4. Run both files. Confirm the first still has the old behavior and the second
   has the new behavior.
5. Test recovery: reopen `counter-1-working.html` and confirm it still works.
   Do not delete either file.

**You should have:** two clearly named versions, a one-sentence comparison,
and a recovery you actually tried. If your editor cannot save files, two dated
code blocks in a notes app are acceptable. Keep the whole blocks, not only the
changed line.

Continue at [What you learned](#what-you-learned), then go on to
[build a study-session tracker](tutorials/projects/build-a-study-session-tracker.md)
— that is the next core activity for both lanes. The remainder of this page is
the computer/Git lane; the optional verification branch is linked under
[Next step](#next-step).

## Computer lane: Git

When an AI tool edits your files, Git automates the history and comparison
you just made by hand. This is not a full Git course. It teaches a small safety
loop for tracked files.

### Five words, before Git says them to you

Git will use these in its own output, in the next ten minutes, without
explaining any of them. They are not hard; they are just unfamiliar.

| Word | What it means here |
| --- | --- |
| **repository** ("repo") | Your project folder *plus* the hidden record of its history that Git keeps beside it. `git init` creates that record; nothing else about the folder changes. |
| **tracked** / **untracked** | Git watches a file only after you `git add` it — then it is tracked. Everything else in the folder is untracked: Git can see it sitting there and records nothing about it. This is the distinction that keeps a file full of passwords out of your history. |
| **commit** | One saved snapshot of your tracked files, with a message you wrote. As a verb: to save that snapshot. Git's own glossary calls it "a single point in the Git history." |
| **branch** | One line of work. You get one automatically, usually called `main` or `master`, and this tutorial never leaves it. When `git status` says "On branch main," that is all it means. |
| **diff** | The line-by-line list of what changed. Reading one is the single most useful Git habit for AI-assisted work. |

```mermaid
flowchart LR
accTitle: How a file moves through Git's three zones
accDescr: An untracked file begins only in the working folder. Git add copies chosen content to the staging area, and Git commit saves the staged snapshot in history. Editing a committed file creates a tracked working copy that Git restore can replace from Git's saved state; an untracked file has no saved state to restore.
    subgraph W["Working folder"]
        U["Untracked file<br/>no saved Git copy"]
        E["Tracked edit<br/>not staged"]
    end
    S["Staging area<br/>next snapshot"]
    C["Committed history<br/>saved snapshot"]
    U -- "git add" --> S
    E -- "git add" --> S
    S -- "git commit" --> C
    C -- "edit the file" --> E
    C -. "git restore replaces<br/>a tracked edit" .-> E
```

Each of these also has a [glossary entry](start-here/glossary.md) if you
want it again later.

### What you need

- A computer for this lane. If you do not have one, the complete
  [phone/browser lane](#phonebrowser-lane-dated-version-pairs) above reaches
  the core gate without claiming you used Git.
- A small file to practice on — the HTML page from the earlier tutorials
  works well.
- You can open a terminal in the folder containing that file. If that
  sentence is not concrete yet, complete
  [Run and change a small program](./run-and-change-a-small-program.md)
  first.


## 1. Check that git exists

Open a terminal — the text window where you
type commands instead of clicking (see the
[glossary](start-here/glossary.md#terminal-command-line)). Run:

```bash
git --version
```

You should see something like `git version 2.x.x`. If you get
"command not found", ask your AI assistant: *"How do I install git on
[my operating system]?"* — installing things is a fine use of AI. The
[Git entry on the map](tools/ai-stack/write-and-run-code.md#shelf-entry-git)
links the official site; on Windows, Git for Windows also installs Git Bash.

## 2. Make a project and inspect it

Create a folder, put one file in it
(for example, `index.html`), then open a terminal inside that folder and
run:

```bash
git init
git status
```

You should see `Initialized empty Git repository`, followed by a status
report that lists `index.html` as untracked. Status is your first safety
check: read the file list before adding anything.

:::note[If `git init` printed a wall of yellow "hint:" lines]
You did not break anything, and you can ignore all of it. On a fresh
Git installation with no default branch configured, `git init` prints
a block of `hint:` lines explaining that it is naming your first
branch `master`, that the default "is subject to change," and how to choose
a name yourself. Git's own documentation says the default is
"currently `master`, but this will change to `main` when Git 3.0 is
released." Every command on this page works identically either way;
only the name in the `git status` output differs. If you want the
notice gone, run `git config --global init.defaultBranch main` once —
it changes nothing about this tutorial.
:::

## 3. Make your first Git commit

Add only the practice file and commit it:

```bash
git add index.html
git commit -m "starting point"
```

You should see a line like `1 file changed` with your message. That
snapshot is your safety net. Avoid `git add .` until you understand every
listed file; it can accidentally include passwords, API keys, or generated
files that do not belong in the repository.

## 4. See exactly what changed

Edit the file — or better, let an AI
tool change it. Then run:

```bash
git diff
```

You should see every changed line: removed lines marked with `-`,
added lines with `+`. (Press `q` if the view takes over the screen.)
This is what "review the diff" means everywhere on this site — you see
exactly what the AI did before you decide anything.

## 5. Keep it — or restore the tracked file

If you like the change:

```bash
git add index.html
git commit -m "what I changed"
```

If you don't:

```bash
git restore index.html
```

The tracked file goes back to the last commit. Read `git diff` first:
restore discards the uncommitted edits to that file. It does not remove
new untracked files, and it cannot reverse effects outside the repository.

## 6. Make it a habit

:::tip[The rule]
`git status` → commit a known-good state → let the AI edit →
`git diff` → test → keep or restore. Git protects the file history;
reviewing commands protects everything outside it.
:::

## If something goes wrong

- **"fatal: not a git repository"** — you are in the wrong folder. Use
  `cd` to move into your project folder and try again.
- **Commit complains about your identity** — Git wants a name and email
  for the snapshot. Inside this practice repository, set them without
  `--global`, then commit again:

  ```bash
  git config user.name "Your name"
  git config user.email "you@example.com"
  ```
- **A strange full-screen editor appears** — you forgot `-m`, so git
  opened an editor (often vim) for the message. Type `:q!` and press
  Enter to escape, then commit again with `-m "your message"`.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and the "command not found" and identity errors above.

## What you learned

You can now keep a known-good version, compare a proposed change against it,
and recover it. In the browser lane you did that with two dated whole-file
copies. In the computer lane you gave tracked files a reviewable history:
`git init` once, then status → commit → change → diff → test → keep or restore.
Record which lane you completed. When you want more than this safety net, the
free [Pro Git book](learn/documentation/pro-git.md) is the deeper reference.

## Next step

Continue the core path with
[Build a small project from a testable spec](../projects/build-a-study-session-tracker.md);
it supplies its own specification and uses the same save, compare, test, and
recover loop. If you want the optional verification depth first, use the
preserved versions to make a prediction and try to disprove it in
[Verify everything](../../handbook/practice/verify-everything.md).
