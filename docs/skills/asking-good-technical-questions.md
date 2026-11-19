---
title: Asking good technical questions
sidebar_position: 11
description: The one message format that gets useful answers from forums, teammates, and AI tools alike — with a checklist, a worked rewrite, and drills.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, forums]
---

A good technical question is one that a stranger can answer without
asking you anything back. That is the whole skill. It works the same
way on a forum, in a team chat, and — word for word — with your AI
tool.

## The core moves

Before you send any question, make sure it contains:

1. **What you're trying to do** — the goal, not just the broken step.
2. **What you expected** to happen.
3. **What actually happened** instead.
4. **The complete relevant error text**, copied as text after you redact it.
5. **The smallest piece of code** that still shows the problem.
6. **What you already tried**, even if it failed.
7. **A safe share.** Remove API keys, tokens, passwords, personal data,
   private file paths, and confidential code before you paste. See
   [common setup problems](help/common-setup-problems.md).

## Worked example

**Bad:** "My code doesn't work, help."

Nobody can act on that — not a forum, not an AI. The same stuck moment,
rewritten with the checklist:

> I'm learning Python and writing a function that reads a CSV file (a
> plain-text table of data) and prints the total of the "price" column.
> I expected it to print a number. Instead it stops with this error:
>
> `KeyError: 'price'` (complete relevant, redacted error text below)
>
> Here is the function, 8 lines: ...
>
> I already checked that the file opens, and I tried renaming the
> column in my code. Same error. What am I missing?

Same person, same problem — but now anyone reading it can answer in one
reply instead of five rounds of "can you share the error?"

## Practice

1. **Rewrite your last stuck moment.** Take the most recent time you got
   stuck and write it out using all seven moves, even if it's already
   solved. Predict first which move will be hardest to fill in.

   <details>
   <summary>What you should have noticed</summary>

   Usually there is at least one move you can't fill in cleanly —
   often "what I already tried" or the smallest code sample — and that
   gap is why the original question was hard to answer. Whether it was
   the move you predicted is its own piece of information.

   </details>
2. **Post one real question this week** to one of the
   [forums and Q&A sites](learn/forums-qa/index.md), using the checklist.

   <details>
   <summary>What you should have noticed</summary>

   A checklist-shaped question tends to get an answer in one reply,
   rather than a round of "can you share the error?" first. If it got no
   reply at all, that is a different problem — usually the wrong forum
   rather than the wrong question — and worth reading the room before
   rewriting.

   </details>
3. **Say it out loud before asking.** Answer "what did I expect, and
   what actually happened?" in one spoken sentence.

   <details>
   <summary>What you should have noticed</summary>

   Often you spot the answer before you finish the sentence — forcing
   the words in order is itself a
   [debugging](start-here/glossary.md#bug-and-debugging) step.

   </details>

## Common mistakes

- **A screenshot of code instead of text.** Nobody can copy, run, or
  search a picture. Paste safe code and redacted errors as text.
- **Trimming the error after redacting it.** The line you cut is often the one
  that matters. Paste the complete relevant error.
- **Two questions in one post.** Each gets half an answer. Ask them
  separately.
- **Deleting the question after you solve it.** Post your solution
  instead — the next person with your error will thank you.

## Check yourself

- I can write a question a stranger could answer without replying "what error?"
- I can produce a small code sample that still shows my problem.
- I check every question for API keys, tokens, passwords, personal data,
  private file paths, and confidential code before sending.
- When I solve my own question, I post the answer instead of deleting it.

## Related

- [Common setup problems](help/common-setup-problems.md) — the errors you'll ask about most.
- [Forums and Q&A sites](learn/forums-qa/index.md) — where to practice this skill.
- [Prompting & context](./prompting-and-context.md) — the same skill aimed at AI tools.
- [Collaborating with AI and humans](skills/collaborating-with-ai-and-humans.md)
  — the same skill inside a team: handoffs, pull requests a reviewer can
  use, and disclosing AI assistance plainly.
- [Your first open-source contribution](tutorials/share/your-first-open-source-contribution.md)
  — the tutorial that exercises this skill for real, where a clear
  question is the difference between a merged change and silence.

## Next step

Put the checklist to work where it counts:
[your first open-source contribution](tutorials/share/your-first-open-source-contribution.md)
walks you through asking a real project a question a maintainer can
answer without a single round-trip.
