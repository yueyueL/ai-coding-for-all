---
title: Debugging with AI
sidebar_position: 7
description: "A calm, repeatable routine for when something breaks: read the error, find what changed, make the problem small — then bring in the AI with real evidence."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

[Debugging](start-here/glossary.md#bug-and-debugging) is what you do when
code that should work does not. AI can help a lot here — but only if you
run the investigation and treat the assistant as a powerful helper, not
a slot machine you feed errors into. This skill is the routine that keeps
you in charge.

**Before you share debugging evidence with a chat, remove API keys, tokens,
passwords, personal data, private file paths, and confidential code.** Keep the
error's generic filename and line number, and use the smallest safe example
instead of a whole private project.

## The core moves

- **Read the error yourself first.** Before you ask anyone or anything,
  read the message and form one guess about the cause.
  [Read your first error message](tutorials/basics/read-your-first-error-message.md)
  teaches how. The guess does not have to be right — the comparison
  between your guess and the real answer is where the skill grows.
- **Ask the most valuable question in debugging: "what changed since it
  last worked?"** Usually the answer is: your last change. Look there
  first. If you use [Git](start-here/glossary.md#git), `git diff` answers
  the question precisely —
  [preserve and compare a working version](tutorials/basics/your-first-git-commit.md)
  sets that up. Without Git, your memory of the last edit is the next
  best thing.
- **Make the problem small.** Remove or comment out pieces until the
  smallest thing that still fails remains. A 10-line failing example
  gets a better answer — from a human or an AI — than 300 lines of
  context.
- **Change one thing at a time.** One hypothesis, one change, one run.
  If you change three things and it works, you learned nothing about
  which one mattered — or what the other two quietly broke.
- **Then bring in the AI, fully armed.** Paste the complete relevant error
  after redacting it, the small safe failing example, what changed since it
  last worked, and what you already ruled out. That message gets a diagnosis. "Fix it" gets
  a guess.
- **Three failed fixes means stop.** Revert to the last version that
  worked and make the task smaller. This is the
  [when to stop asking](handbook/practice/when-you-dont-understand-the-code.md)
  rule, and it saves more time than any prompt trick. When you try
  again, write a five-line stuck note first — the goal, what happens,
  what I tried, what I ruled out, my best guess — and take it to a
  fresh chat. Ask for the single next thing to check, not for a fix: a
  fresh chat starts from your evidence instead of the pile of failed
  attempts.

## Worked example

Your tip-calculator page worked yesterday. Today the button does
nothing. The routine, compressed:

What changed since it last worked? Yesterday you edited the colors.
So you look at the lines you touched — and there it is: a missing
quote mark in the edited line. Put it back, run, the button works.
Two minutes, no AI needed.

Now the contrast. The same person pasting the whole file into a chat
with "it doesn't work" would likely have gotten back a rewritten page —
maybe working, maybe with new surprises — and learned nothing about
what was actually wrong. Same bug, same tools. The routine was the
difference.

## Practice

1. Take a working page and break it on purpose: delete one quote mark.
   Then run the full routine — write your one guess down *before*
   opening the console, then check the error, find the line, fix it.
   No console on your phone? The
   [phone route](start-here/paths/limited-device.md#phone-lane) lists
   Spck Editor,
   Acode, and
   vscode.dev — each can show errors in an
   editor panel instead of the mobile browser menu.

   <details>
   <summary>What you should have noticed</summary>

   The thing to look at is whether your guess matched the real error —
   and either way, comparing the two is the move that grows the skill.
   Being right the first time is not the goal; noticing the size of the
   gap is.

   </details>
2. On your next real bug, write the question "what changed since it
   last worked?" and answer it in writing before you open any chat.

   <details>
   <summary>What you should have noticed</summary>

   How often the answer already points at the fix, before any AI is
   involved.

   </details>
3. Find an old error — a screenshot, or one you remember — and rewrite
   the ask you would send: complete relevant error after redacting it,
   small safe failing example, what changed, what you ruled out. Compare it with what you actually sent
   at the time.

   <details>
   <summary>What you should have noticed</summary>

   The rewritten ask carries enough for a stranger to diagnose it; the
   original probably did not. If the original already did, you can skip
   this drill for good.

   </details>

## Common mistakes

- After redacting it, pasting a fragment of the error instead of the complete
  relevant part. The part you cut off is often the part with the line number.
- Asking "fix it" with no evidence, then trusting whatever comes back.
- Changing many things between runs, so you cannot tell what mattered.
- Letting the AI thrash: accepting fix after fix while the pile of
  changes grows. That is how one bug becomes three. Three failed
  fixes — stop and revert.

## Check yourself

- I can read an error and form one guess before asking for help.
- I can ask "what changed since it last worked?" before anything else.
- I can shrink a failing program to a small example that still fails.
- I can change one thing per run, and explain why.
- I can write an ask that carries the error, a small example, and what
  I ruled out — not just "it doesn't work."
- I can stop and revert after three failed fixes instead of pushing on.

## Related

- [Read your first error message](tutorials/basics/read-your-first-error-message.md)
  — the hands-on tutorial behind the first move.
- [Preserve and compare a working version](tutorials/basics/your-first-git-commit.md) —
  the safety net that makes "what changed?" and "revert" one command each.
- [When you don't understand the code](handbook/practice/when-you-dont-understand-the-code.md)
  — the way out when the fix arrives and you cannot read it.
- [Testing with AI](./testing-with-ai.md) — once the bug is fixed, a
  test that fails on that bug keeps it from coming back.
- [Debug JavaScript](/landscape?q=Debug%20JavaScript#landscape-entry-chrome-devtools-debug-javascript)
  and [Debug code with Visual Studio Code](/landscape?q=Debug%20code%20with%20Visual%20Studio%20Code#landscape-entry-vscode-debugging-docs)
  — the official walkthroughs of a real debugger, in the browser and in
  VS Code: pause on a breakpoint, step through, and watch the values
  change. The next move when reading the error is not enough. Both are
  on the map; this site read them but did not test them.
- [The Pocket Guide to Debugging](/landscape?q=The%20Pocket%20Guide%20to%20Debugging#landscape-entry-wizard-zines-pocket-guide-to-debugging)
  — Julia Evans's illustrated zine on the same routine in more depth,
  from getting unstuck to finding the root cause. Paid: a US$12 PDF.
