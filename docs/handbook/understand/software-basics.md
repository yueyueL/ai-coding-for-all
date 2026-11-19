---
title: "Software basics: the words the tutorials assume"
sidebar_position: 8
description: "A plain reference for the everyday vocabulary of software: files and paths, editors and IDEs, the terminal, runtimes, repositories, and where programs put their things."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

Some of this site's hands-on tutorials casually use words like *path*,
*terminal*, *runtime*, and *repository*, as if everyone already knows them.
If you reached those lessons without that vocabulary, nothing is wrong with
you — these words are usually taught by accident, years apart, to people who
happened to be nearby. This page gathers them in one place, in plain
language, so you have a reference to keep open. Read it straight through, or
jump to the word that just tripped you up. Every idea links a tutorial where
you actually use it.

Its companion is the [glossary](start-here/glossary.md), and the two do
different jobs. The glossary gives you a one-line definition for any term on
this site, in alphabetical order, when you just need to know what a word
means. This page takes the dozen words you cannot get through a tutorial
without and explains them at paragraph length, with the *why* attached —
why "which folder am I in?" keeps mattering, why "install Node" keeps
appearing. Look a word up in the glossary; come here when the one-line
answer did not stick.

## Files, folders, and paths

A **file** is one saved thing — a document, an image, a piece of code. A
**folder** (also called a *directory*) is a labeled box that holds files and
other folders. Your whole computer is folders inside folders.

A **path** is the address of a file: the list of folders you open to reach
it, like `projects/my-site/index.html`. Two kinds show up:

- An **absolute path** starts from the very top and works from anywhere,
  like `/Users/sam/projects/my-site/index.html`.
- A **relative path** is directions from wherever you currently are, like
  `my-site/index.html`.

This is why a tutorial keeps asking "which folder are you in?" A command that
says "run the file `app.js`" only works if `app.js` is *right there* where
you are standing. Half of all early confusion is really a "where am I?"
problem. You will feel this directly in [Run and change a small
program](tutorials/basics/run-and-change-a-small-program.md), where being in
the right folder is the difference between the program running and a
not-found error.

## An editor, and an IDE

An **editor** is the program you type code into — the way a word processor is
where you type documents. A popular one is VS Code. A plain editor shows your
text and colors it so code is easier to read.

An **IDE** (Integrated Development Environment) is an editor with the extra
tools bundled in: a built-in place to run your program, to search the whole
project, to step through code when hunting a bug. The line between "editor"
and "IDE" is blurry now — VS Code with a few add-ons behaves like an IDE.
For your purposes: both are just the window where the code lives. AI coding
tools usually live *inside* one of these. You use one for real — opening a
file someone else wrote, finding the line that matters, and changing it — in
[Change code you didn't write](tutorials/basics/change-code-you-didnt-write.md),
which has a phone route if you do not have a computer to hand.

## The terminal and the shell

The **terminal** is a text window where you type commands to your computer
instead of clicking. You type a line, press Enter, the computer does it and
prints the result. The **shell** is the program running inside that window
that actually reads your command and carries it out — you will hear both
words used for roughly the same thing.

It feels intimidating because it gives no buttons and few hints, but it is
just a plainer way to ask the computer to do things: move to a folder, list
what is there, run a program, install something. Most coding tools expect you
to have one open. When a command prints something red and stops, that is not
a disaster — that is the computer telling you what went wrong, which is a
skill of its own in [Read your first error
message](tutorials/basics/read-your-first-error-message.md).

## A runtime (and why "install Node" keeps appearing)

Code you write is just text until something *runs* it. A **runtime** is the
program that reads your code and actually does what it says.

- **Node** is the runtime for JavaScript code outside a web browser. When a
  tutorial says "install Node," it means: put the thing that can run
  JavaScript files onto your computer, so `node app.js` works.
- **Python** is both a language and its runtime — "install Python" means the
  same idea for Python code.

You install a runtime once, and afterward many projects use it. That is why
the instruction shows up again and again across unrelated tutorials: they all
need *something* to run the code, and that something is a runtime you set up
early and forget about. You do the install-and-run half of this for real in
[Run and change a small program](tutorials/basics/run-and-change-a-small-program.md).

One useful exception, because it explains why some tutorials skip all of
this: a web browser already contains a JavaScript runtime. That is why
[Build a tiny text predictor](tutorials/basics/build-a-tiny-text-predictor.md)
needs no install at all — you open one file and the browser runs it. Same
idea, runtime already on your machine.

## A repository (local, and on GitHub)

A **repository** — "repo" for short — is a project folder that is keeping
track of its own history. Every saved checkpoint (a *commit*) is remembered,
so you can see what changed, when, and roll back if you break something.

There are two places a repo lives, and they are easy to confuse:

- A **local repository** is the copy on your own computer, where you actually
  work.
- **GitHub** is a website that hosts a copy online — for backup, for sharing,
  and so more than one person can work on the same project. GitHub is not the
  same thing as the tool that does the tracking; it is one popular place to
  keep a repo.

The mechanics feel abstract until you make a commit yourself, which is
exactly what [Your first Git
commit](tutorials/basics/your-first-git-commit.md) walks you through — after
it, the words *commit* and *repository* stop being jargon.

## Where programs put their things

When you set up a project, things land in a few predictable places. Knowing
the pattern stops the folder from feeling like clutter:

- **The project folder** holds your own files — the code and content you
  write.
- **Dependencies** are outside code your project reuses instead of writing
  from scratch. A tool downloads them into a folder inside your project
  (often named something like `node_modules` for Node projects). These files
  are numerous and not yours to edit; you let the tool manage them.
- **Configuration** files, usually small and living at the top of the
  project, record settings — which dependencies you use, how to run the
  project, what to ignore. They often have plain names ending in things like
  `.json` or starting with a dot.

You do not need to memorize any of this. You need to recognize, when you open
a fresh project folder, that most of what you see was put there *for* you, and
only a small part is the code you actually touch. Configuration files stop
being abstract the moment you write one:
[Protect an API key](tutorials/basics/protect-an-api-key.md) has you create a
`.env` file and a `.gitignore`, which is this section's ideas doing real work.

## When something won't work

The moment a command fails or nothing appears where you expected it, the
feeling is "I broke it and I don't know how." You almost certainly did not
break anything, and the fixes are usually small and common. [Common setup
problems](help/common-setup-problems.md) collects the ones beginners hit
most, with plain fixes. Keep it and this page bookmarked; needing a reference
is how everyone works, not a sign you are behind.

## Related

- [Glossary](start-here/glossary.md) — the one-line definition of any term on
  this site, alphabetically.
- [Digital basics](tutorials/basics/index.md) — the hands-on track that uses
  every word on this page: folders, running a program, reading an error,
  committing, and keeping a key out of Git.
- [Common setup problems](help/common-setup-problems.md) — when a command
  fails and you want the fix, not the theory.
- [How AI coding models actually work](handbook/understand/how-ai-coding-models-actually-work.md)
  — the same plain treatment, aimed at the tool rather than the computer.

**Next in the handbook:** [Vibe coding](handbook/practice/vibe-coding.md) —
Part II starts here, where the vocabulary above becomes daily practice.
