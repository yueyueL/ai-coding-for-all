---
title: Protect an API key
sidebar_position: 7
description: Practice storing a fake API key outside your code, prove Git ignores it, and learn the first response to a real leak.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides]
---

**Result:** a tiny project with a fake key in `.env`, a safe
`.env.example` you can share, and command output proving Git ignores the
secret file · **Time:** ~20 minutes · **Device:** a computer with Git ·
**Cost:** free · **Account:** none · **Prerequisites:**
[preserve and compare a working version](./your-first-git-commit.md) if Git is new

An [API key](start-here/glossary.md#api-key) is a password that lets code
use a service—and sometimes spend money. You will practice the standard
protection pattern without using a real key. **Do not paste a real key into
this tutorial, an AI chat, or a public
[repository](start-here/glossary.md#repository-repo).**

The key is stored as an **[environment variable](start-here/glossary.md#environment-variable)**: a named value that
lives *outside* your code, in the environment the program runs in. The
program reads it when it starts. That is the whole idea. It is why the
code you share can name the secret (`DEMO_API_KEY`) without containing it.

## What you need

- A computer with [Git](start-here/glossary.md#git). Check by running
  `git --version` in a
  [terminal](start-here/glossary.md#terminal-command-line).
- No account, model API, or real secret.

## The three-file mental model

| File | What it contains | Share it? |
| --- | --- | --- |
| `.env` | The real value used only on your machine | **No** |
| `.gitignore` | A rule telling Git not to track `.env` — it does not stop anything from *reading* the file | Yes |
| `.env.example` | The variable name with a safe placeholder | Yes |

```mermaid
flowchart LR
accTitle: The local-secret and shared-repository boundary
accDescr: On your machine, the program reads the private value from .env at run time, while .gitignore tells Git not to track that file. Only .gitignore and .env.example, which contains a safe placeholder, cross into the shared repository and its history.
    subgraph M["Your machine"]
        E[".env<br/>private value"]
        P["Program<br/>at run time"]
        G[".gitignore<br/>exclude .env"]
        X[".env.example<br/>safe placeholder"]
        E -- "read locally" --> P
        G -. "keeps out of Git" .-> E
    end
    subgraph R["Shared repository and history"]
        GR[".gitignore"]
        XR[".env.example"]
    end
    G -- "commit" --> GR
    X -- "commit" --> XR
```

The important mechanism is simple: your program reads the private value
locally, while Git records only the rule and the example.


## 1. Create an isolated practice folder

In a terminal, run:

```bash
mkdir secret-safety-practice
cd secret-safety-practice
git init
```

**You should see:** an initialized empty Git repository.

## 2. Create the three files from the terminal you already have open
Do not reach for TextEdit or Notepad here — see the box below for
why. Run these three lines:

```bash
printf 'DEMO_API_KEY=not-a-real-key\n' > .env
printf '.env\n' > .gitignore
printf 'DEMO_API_KEY=replace-with-your-own-key\n' > .env.example
```

:::note[Why a command and not a text editor]
Every one of these filenames begins with a dot, and that is not
decoration — on macOS and Linux a leading dot means "hidden," and the
graphical tools cooperate. The macOS **Save** dialog refuses names
starting with a dot unless you know the Cmd+Shift+period trick;
Notepad quietly appends `.txt` unless you set the file type to All
Files. Then, once the file exists, your file manager does not show
it. Ten minutes can disappear here, and the ten minutes teach
nothing. One `printf` per file sidesteps all of it.

**On Windows,** open **Git Bash** — it installs alongside Git for
Windows, and `printf` behaves there exactly as shown. In PowerShell
or the old command prompt, `printf` does not exist.
:::

Confirm all three exist. Plain `ls` will show you *nothing*, which is
the point; `ls -a` lists hidden files too, and should name `.env`,
`.env.example`, `.gitignore`, and the `.git` folder Git made in step
1 (the order and column layout vary by system):

```text
$ ls
$ ls -a
.  ..  .env  .env.example  .git  .gitignore
```

**What is in them, and why.** The values are deliberately useless —
real keys often begin with a provider-specific prefix, but never copy
one here to make the exercise feel realistic.

- `.env` holds the private value, and Git never records it. That is the only
  boundary this exercise builds: anything running in this folder — a program, a
  terminal command, an AI agent you point here — can still read `.env`. Keeping
  it away from an agent is a separate setting, covered in [how tools see your
  codebase](handbook/understand/how-tools-see-your-codebase.md).
- `.gitignore` holds the rule `.env`, which tells Git not to track
  that file. The rule affects files Git has not started tracking; it
  does not erase a secret that was already committed.
- `.env.example` tells another developer which variable the program
  expects, without revealing your value.

## 3. Read what you just wrote

Never trust a file you have not looked
at:

```bash
cat .env .gitignore .env.example
```

**You should see:** three lines, in that order, matching what you
typed. If one is empty, run its `printf` again — a mistyped `>` is
the usual cause.

## 4. Prove the rule works

Run:

```bash
git check-ignore -v .env
```

**You should see:** one line names `.gitignore`, its first line, the
`.env` rule, and the ignored `.env` file:

```text
$ git check-ignore -v .env
.gitignore:1:.env	.env
```

If nothing prints, check the filenames carefully and make sure both
files are in the same folder.

## 5. Inspect what Git can see

Run:

```bash
git status --short
```

**You should see:** `.gitignore` and `.env.example` appear as untracked
files, each marked `??`; `.env` does not appear at all. That absence
is the protection you just tested — not a claim, an observation.

```text
$ git status --short
?? .env.example
?? .gitignore
```

## 6. Save the safe files

Run:

```bash
git add .gitignore .env.example
git commit -m "Document local environment variables"
```

You are committing the *name* of the secret and the rule that hides
its value — never the value. Git may ask you to set your name and
email; follow the calm setup path in
[common setup problems](help/common-setup-problems.md), then retry.

## If this goes wrong

- **`.env` appears in `git status`:** check that the ignore rule is
  exactly `.env`, with no extra extension, and run
  `git check-ignore -v .env` again.
- **Git says `.env` is already tracked:** stop. Do not push. Adding an
  ignore rule is too late for a tracked file. Remove it from Git's index
  with `git rm --cached .env`, then check the staged change before
  committing.
- **A real key reached a commit, chat, screenshot, or public page:**
  assume it is exposed. Revoke or rotate it in the provider's dashboard
  first. Deleting the visible line does not invalidate the copied key or
  remove it from history. Then find every copy:
  [Gitleaks](tools/quality/gitleaks.md) (`gitleaks git --redact`) scans the
  history in your clone, not just today's files, and
  [TruffleHog](/landscape?q=TruffleHog#landscape-entry-trufflehog) can
  confirm that the revoked key no longer works — a check that contacts the
  provider with it.

## What you learned

You did not memorize a security slogan. You tested the boundary: `.env`
holds the private value, `.gitignore` keeps it out of new commits, and
`.env.example` documents what the program needs. Before any future push,
`git status` is the quick check that the boundary still holds.

## Next step

Now connect the predictor you built to the real mechanism:
[How AI coding models actually work](handbook/understand/how-ai-coding-models-actually-work.md).

If you will point a coding agent at this folder, the boundary you tested has
a second half: `.gitignore` keeps `.env` out of Git, not out of an agent that
reads files. [What to keep out](handbook/understand/how-tools-see-your-codebase.md#what-to-keep-out)
shows the two ways to close it and how to test them.
