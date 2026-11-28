---
title: "Help: when you're stuck"
sidebar_position: 1
description: Something failed and you need a way forward. Find your situation and the page that helps.
---

Everyone gets stuck when building software. Find your situation below.

## Short answer

**If code from an AI does not work:** first remove API keys, tokens,
passwords, personal data, private file paths and confidential code. Then paste
the complete error and ask what it means before asking for a fix.
[Read your first error message](tutorials/basics/read-your-first-error-message.md)
shows how to read one, and [debugging with AI](skills/debugging-with-ai.md)
covers the whole routine. Tried three fixes already? Go to the second item
below.

## "The AI gave me code and..."

- **...it has an error.** Remove the private details listed above, paste the
  complete error, and ask what it means before asking for a fix.
  [Read your first error message](tutorials/basics/read-your-first-error-message.md)
  shows how to read one.
- **...the fixes keep failing — we're going in circles.** After three failed
  fixes, stop, revert to the last working version, write a five-line stuck
  note (goal · what happens · what I tried · what I ruled out · best guess),
  and take it to a *fresh* chat asking for the single next thing to check —
  not a fix. [Debugging with AI](skills/debugging-with-ai.md) drills the whole
  routine.
- **...I don't understand it.** Read
  [When you don't understand the code](handbook/practice/when-you-dont-understand-the-code.md).
- **...it looks wrong or dangerous.** Don't run it yet. Check
  [security basics](handbook/practice/security-basics-for-ai-coding.md) first,
  especially before running commands or installing packages.
- **...it changed or deleted things I didn't want — how do I undo it?**
  You can go back, if you set up the safety net first. A git commit is a
  saved snapshot you can return to;
  [Git and version control](skills/git-and-version-control.md) is the habit
  that makes AI changes reversible, and
  [proving your rollback works](tutorials/projects/agent-practice-on-existing-code.md#7-prove-your-rollback-works)
  drills the exact undo on a real change.
  If it has already happened and you need the command now,
  [roll back a bad change](tutorials/operate/roll-back-a-bad-change.md)
  walks the whole recovery ladder — uncommitted, staged, committed, and
  apparently lost — with real terminal output at every rung.
  Afterwards, [write a small incident note](tutorials/operate/write-a-small-incident-note.md)
  so the hour you just lost becomes something you can reuse.

## "A link on this site gave me a 404"

If the dead link is on **this site**, start with
[Report a problem](./report-a-problem.md). It says what to include and
[where to send it](./report-a-problem.md#where-to-send-it). GitHub Pages forwards
bookmarks from `yueyuel.github.io/ai-coding-for-all` to `aicodingforall.org`.
If you have an older bookmark with `democratizing-ai4se-hub`, open
`https://aicodingforall.org` with the same path after that name, including
any filters or section anchor.

If the dead link pointed at **somebody else's site** — a course, a
provider's pricing page, a program — that is a real problem with an entry
here, and the same page tells you how to report it in six lines.

## "My setup is fighting me"

- Installation and environment problems:
  [common setup problems](./common-setup-problems.md).
- A tutorial's steps don't match what you see on screen: the product
  probably changed. Check the page's last-checked date, then
  [report it](./report-a-problem.md) — six lines is enough.

## "My access disappeared"

- **A free tier stopped working or asks for a card:** check the tool's
  entry here first (each shows when we last verified it), then the
  provider's pricing page, which is the final word. The
  [free-allowance guidance](handbook/practice/what-ai-coding-costs.md#stretch-free-allowances)
  helps you route around a lost tier.
- **A service isn't available in my country:** each entry carries a region
  line, and that line is the answer — start there. For a **program** (API keys,
  compute, training, fellowships) filter the
  [Opportunity Navigator](/opportunity-navigator) by country. For a **tool**,
  open its category chooser and read the region and account rows —
  [chat assistants](tools/chat-assistants/index.md) states plainly which
  providers publish an availability list and which do not. Then try the same
  category's [alternative tools](tools/index.md), not risky account tricks: never
  enter a false country at sign-up.
- **A course is too expensive:** check whether your public library already
  licenses it through the
  [library-card route](opportunities/smart-budget/your-library-card-is-a-free-tier.md).

## "I need a human"

- Learn [asking good technical questions](skills/asking-good-technical-questions.md)
  first — it gives another person the goal, evidence, and context needed
  to help without guessing.
- Then pick a venue: the curated
  [Forums, Q&A & chat communities](learn/forums-qa/index.md) entries, or a
  [community](/docs/opportunities/communities) for ongoing support and mentorship.

## "This site is wrong or outdated"

Prices and free tiers change often; we'd rather hear it than have you
misled. [Report a problem](./report-a-problem.md) gives you the short
template, what must never go into a report, and how to handle a security
finding responsibly. It also carries the
[current route for sending it](help/report-a-problem.md#where-to-send-it):
an issue form in the project's repository, or a relay through whoever
pointed you here if you have no GitHub account.
Read [how we verify](start-here/how-we-verify.md) to see what our labels
promise.

## "Something useful is missing here"

Tell us about it. [Suggest a resource](./suggest-a-resource.md) sets out
what makes a course, tool, or program listable — a genuinely free route,
an official source, claims a stranger can re-check — and the things we
will not list at any price.
