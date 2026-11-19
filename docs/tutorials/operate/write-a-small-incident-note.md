---
title: Write a small incident note
sidebar_position: 4
description: Turn something that broke into a one-page record of what happened, what you did, and what you would change — a learning artifact you can show people.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides, careers]
---

**Result:** a one-page note about something that actually broke in your
own project, with the facts separated from the story and one change you
will really make · **Time:** 25–35 minutes · **Device:** phone or
computer · **Cost:** free · **Account:** none · **Prerequisites:**
something of yours went
wrong recently — the practice rollback from
[roll back a bad change](./roll-back-a-bad-change.md) counts, and so
does a page that stopped loading

Something breaks, you fix it, you feel relieved, and within a week you
remember none of it — not what the error said, not which of your four
attempts actually worked. An incident note is fifteen minutes of writing
that keeps the lesson.

Two things this is **not**. It is not a professional post-incident
review: no severity levels, no on-call rotation, no pager, no
stakeholder communication plan. Teams at that scale have their own
process, and you do not need it for a study tracker. When you do need that
larger process, continue with the freely readable
[incident-review and postmortem practices](https://newsletter.pragmaticengineer.com/p/incident-review-best-practices);
the templates linked from that article require a subscription. And it is not
theatre — do not invent an outage to practice on. Use a real, small
thing that genuinely went wrong, or wait until one does. Real ones
arrive soon enough.

What it *is*: a learning artifact. And, quietly, a portfolio asset.
"Tell me about a time something broke" is a standard interview question,
and most beginners answer it from memory with a vague story. Answering
it from a note you wrote at the time — with a timeline and a change you
made afterwards — is a completely different conversation.

## What you need

- **One real failure of your own.** Good candidates: the deliberate
  break you recovered from in
  [roll back a bad change](./roll-back-a-bad-change.md), or a published
  page that went down as described in
  [keep your project alive](tutorials/share/keep-your-project-alive.md).
- **Whatever evidence still exists** — terminal output, the error text,
  your `git log`, a screenshot. Gather it before you start writing;
  memory rewrites itself fast.
- **A plain-text editor or notes app.** The note is Markdown, no tools
  required.


## 1. Copy the template

This is the whole format — a title, a
metadata block, and six short sections; most of them are one or two
sentences:

```markdown
# Incident note — short name for what happened

**Date:** YYYY-MM-DD
**Impact:** who or what could not do what, and for how long
**Status:** resolved / still open

## What broke
Observable facts only. What did you see?

## When I noticed, and how
What made me look — an error, a failed check, someone telling me.

## Timeline
Four to six lines, in order. Times, commands, and what each one showed.

## What I did
Why you tried what you tried, including the attempts that did not work.

## What I would change
One or two changes I can actually make.

## What AI did, and what I checked
Which part came from an assistant, and what I verified myself.
```

**You should have:** a file named something like
`incident-2026-07-25-deleted-notes.md`, with the six empty headings
under the metadata block.

## 2. Fill in the facts before the story

Write *What broke* using only
what you observed — the error message, the missing file, the blank
page. Resist words you cannot evidence: "everything broke", "all my
data was lost", "it was hacked". If you do not know the scope, write
*unknown* and write down how you would find out. This is the same
discipline as
[verifying before you believe](handbook/practice/verify-everything.md),
pointed at your own memory. **You should have:** two or three
sentences containing no guesses.

## 3. Write the timeline, short

Under the `## Timeline` heading: four
to six lines, in order. Real clock times if you have them; relative
minutes are fine. Include the decisions and the evidence, not every
message you exchanged with an assistant:

```text
~10:00  Committed a working version. Page loaded fine.
~10:08  Asked the assistant to "clean up unused files". Committed the result.
~10:10  Noticed notes.md was gone from the folder.
~10:14  git log --oneline -- notes.md showed the deleting commit.
~10:16  git restore --source=HEAD~1 -- notes.md brought the file back.
~10:18  Committed the recovery. Folder correct again.
```

**You should have:** a `## Timeline` section a stranger could read
and then say what happened, without asking you anything. Keep it to
what a clock would have recorded — the *why* goes in the next
section, so the two do not turn into the same paragraph twice.

## 4. Separate the trigger from the conditions

The trigger is the
immediate event ("I approved a cleanup I had not read"). The
conditions are what made the trigger able to hurt ("the task I gave
was vague", "I had not committed for an hour", "I did not read the
diff"). Write both.

Note that *"the AI made a mistake"* is not a cause — it is where the
inquiry starts. The useful question is why an unreviewed suggestion
was able to reach your files, and what would have caught it. Blaming
the tool feels final and teaches nothing; naming the missing step
teaches something you can act on. **You should have:** one trigger
sentence and two condition bullets.

## 5. Choose one change you will actually make

One. A note that ends
in twelve resolutions ends in zero. Make it concrete enough that a
month from now you can tell whether you did it:

| Vague | Concrete |
| --- | --- |
| Be more careful with AI edits | Commit before every AI session; read `git diff` before staging |
| Test more | Open the live URL in a private window after every deploy |
| Improve my prompts | Name the exact files a task may touch, and say what is out of scope |

**You should have:** one line under *What I would change* that
names an action, not an intention.

## 6. Add the AI-use note, and strip anything private

Say which parts
an assistant wrote, which parts you decided, and what you verified
yourself — the same honesty that makes a
[project README](tutorials/share/write-a-project-readme.md) credible.
Then reread the whole note for API keys, tokens, passwords,
customer or classmate names, file paths that expose personal
information, and anything from someone else's private repository.
Remove them now, while the note is still just a file on your
computer. **You should have:** a note you would be comfortable
showing a stranger.

## 7. Put it where you will find it again

An `incidents/` folder in
the project repository works well — the note sits beside the code it
describes and travels with it. A dated notes-app entry is equally
fine; the only bad location is one you will not remember. If the
project is one of the three in
[your portfolio](tutorials/share/the-three-project-portfolio.md),
linking the note from the README is a quiet, strong signal: this
person notices when things break and writes down what they learned.
**You should have:** a saved file with a date in its name.

## A worked example

Filled in from the practice rollback, so you can see the size and tone
this is aiming for:

```markdown
# Incident note — deleted notes.md during an AI cleanup

**Date:** 2026-07-25
**Impact:** notes.md missing from my study-tracker folder for about
8 minutes. No published site, no other people affected.
**Status:** resolved

## What broke
I asked an assistant to "clean up unused files" and approved the
result. It deleted notes.md and I committed the deletion. The file
was gone from the folder; the page itself still worked.

## When I noticed, and how
About two minutes later, when I went to add an idea to notes.md and
the file was not there. Nothing warned me — I found it by accident.

## Timeline
~10:00  Committed a working version. Page loaded fine.
~10:08  Asked the assistant to "clean up unused files". Committed the result.
~10:10  Noticed notes.md was gone from the folder.
~10:14  git log --oneline -- notes.md showed the deleting commit.
~10:16  git restore --source=HEAD~1 -- notes.md brought the file back.
~10:18  Committed the recovery. Folder correct again.

## What I did
Looked for the file's history before touching anything, because a
deleted file that Git has ever seen is not really gone. `git log` on
the path confirmed which commit removed it, so I pulled that one file
out of the commit before the deletion rather than reverting the whole
cleanup — the rest of it was fine. The file came back untracked
(`??` in git status), which surprised me, so I added and committed it.

## What I would change
Before approving any "clean up" task, run `git status` and read the
list of files it wants to touch. Vague verbs like "clean up" are the
part I control.

## What AI did, and what I checked
The assistant proposed the deletion; I approved it without reading
the file list, which is the actual failure. The recovery commands
were mine, and I confirmed the file contents matched the original
before committing.
```

Notice what it does not do: no blame, no drama, no claim of impact it
cannot evidence, and one change instead of a list. Notice also that it
does not hide the author's own mistake — that is precisely what makes it
worth reading.

## If something goes wrong

- **"Nothing has broken yet."** Then do not write one. Keep the
  template, and use the practice failure from
  [roll back a bad change](./roll-back-a-bad-change.md) as a dry run so
  the format is familiar when a real one arrives.
- **"I can't remember the order things happened in."** Your tools
  remember for you: `git log --oneline`, `git reflog`, your shell
  history, your host's deploy log, the chat transcript. Reconstruct from
  those and mark anything you are inferring as a guess.
- **"I don't know why it broke."** That is a legitimate note. Write
  *cause unknown*, list what you ruled out, and record the one check you
  would run next time — that framing is exactly what makes a good
  [technical question](skills/asking-good-technical-questions.md), so
  the note doubles as one.
- **The note keeps growing into an essay.** Cut it back to one screen.
  If a section needs more than three sentences, the extra detail belongs
  in the code, a comment, or a test — not in the note.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, including the debugging loop that
  usually comes before there is anything to write about.

## What you learned

You can turn a bad half-hour into a one-page record: observable facts
first, a timeline a stranger could follow, the difference between the
trigger and the conditions that let it hurt, one change specific enough
to check, and an honest line about what the AI did versus what you
verified. That habit compounds — the notes become a private record of
how your judgment improved, and a public answer to the interview
question every beginner fumbles.

## Next step

The failures worth writing about mostly arrive after you publish. If you
have not yet set up something that tells you when your live project goes
down, do that next:
[keep your project alive after you publish](tutorials/share/keep-your-project-alive.md).
