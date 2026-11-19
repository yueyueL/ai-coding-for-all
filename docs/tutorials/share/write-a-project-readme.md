---
title: Write a project README
sidebar_position: 2
description: Explain what you built, how to run it, and — honestly — what AI did versus what you verified, so a stranger can trust your work.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides, careers]
---

**Result:** a README that lets a stranger understand what you built, run it,
and see how you checked it — the difference between having code and having
proof · **Time:** ~40 minutes · **Device:** phone or computer · **Cost:** free ·
**Account:** none

A project without a README is a locked box. The code may be good, but
mentors, employers, and you in six months all have to open every file
to tell what it is. Forty minutes of plain writing fixes that.

## What you need

- A finished or nearly finished small project. The
  [study session tracker](tutorials/projects/build-a-study-session-tracker.md)
  works well.
- Your project brief and check table, if you have them.
- A notes app or any plain-text editor.


## 1. Know what a README is

It is a plain text file named `README.md` that
lives next to your code and answers a stranger's questions, in order. On
code-hosting sites it is shown automatically on the project page; even
without hosting, it travels with the folder. For a single-file project, a
README can simply sit beside the HTML file. **You should have:** an empty
`README.md` (or a note you will save under that name).

:::note[What the `.md` means, because nobody ever says]
`.md` is **[Markdown](start-here/glossary.md#markdown)**: a plain-text
way of marking up writing. `#` at the start of a line makes a big
heading, `##` a smaller one, `-` starts a list item, and `**text**` is
bold. That is nearly all of it.

The part that confuses everyone the first time: **it only *looks*
formatted once something renders it.** In your text editor you will
see literal `#` characters, and that means it is working, not broken.
GitHub renders it; this site renders it; your notes app may or may
not. Write the `#` and trust it.
:::

## 2. Answer the five questions, in this order

Copy this skeleton and fill
it in:

```markdown
# Project name

## What is this?
One sentence, plus who it is for.

## Why does it exist?
The observed need — take this from your project brief.

## How do I run it?
Exact steps, naming the exact filename. Assume nothing. "Download
tracker.html and open it in any browser" counts.

## How was it checked?
Summarize your check table. State what is still unchecked, honestly.

## What would I do next?
One or two items from your reflection.
```

**You should have:** all five sections filled with at least one honest
sentence each.

## 3. Add the AI-honesty section

Add a short note titled "How AI was used":
what the assistant drafted, and what *you* decided, rejected, and verified.
For example:

> The assistant drafted the HTML and the counter logic from my brief.
> I rejected its suggestion to add a streak feature (out of scope).
> I verified all 7 cases in my check table by hand, including Undo at 0.
> I have not tested on old browsers.

This is strength, not confession. Anyone can generate code; explaining
what you verified is the rare skill, and employers and mentors read it as
maturity. **You should have:** three or four lines that separate the
tool's work from your judgment.

## 4. Reuse your evidence packet

If you did the project studio, most
of the README already exists: the brief gives What and Why, the check
table gives How-was-it-checked. See the
[example evidence packet](tutorials/projects/example-evidence-packet.md)
for worked source material. Copying your own past work is not cheating;
it is the reason you kept it.

## 5. Make a stranger test

Best: hand it to a person who has never seen
the project and watch where they stop. Next best: read it yourself
after a day away, which is enough time to forget what you meant.
Use the AI fallback only with an intended-public README; remove private or
secret material first. Weakest, and worth naming as weakest: paste that
redacted README into a fresh AI chat
with "You know nothing about this project. Following only this README,
what would confuse you or fail?" — a model *simulates* confusion
rather than experiencing it, and it will never report the one thing a
real stranger reports, which is the moment they gave up. Use it when
the other two are impossible, and say in your notes that you did. Fix
the top confusion only. READMEs improve by iteration, not perfection.
**You should have:** one concrete fix made in response.

## 6. Keep it honest and short

One screen is a fine length. A README that
overclaims ("fully tested, production ready") reads worse than one that
says "checked by hand against the 7 cases in my table; not tested on old
browsers." Cut anything you cannot stand behind.

One thing that goes stale fastest: the filename in "How do I run it?"
If you later
[publish with GitHub Pages](./publish-with-github-pages.md), step 2
has you rename your file to `index.html` — and your README will still
be telling strangers to open `tracker.html`. Fix it in the same
sitting, or the first sentence a visitor reads will be wrong.

## If something goes wrong

- **"I don't know what to write."** Copy the skeleton and fill only the first
  question. Then run the project once and describe what you did — that is
  section three.
- **"My project feels too small to document."** Small and documented beats
  big and unexplained. This README is practice for every future project.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and environment
  errors.

## What you learned

You turned code into proof: a stranger can now understand your project, run
it, and see exactly what was checked — and what AI did versus what you
verified. That honest record is what makes a project portfolio-ready.

## Next step

Show the project to one real person and observe what happens:
[Get first feedback on a small project](./get-first-user-feedback.md).
