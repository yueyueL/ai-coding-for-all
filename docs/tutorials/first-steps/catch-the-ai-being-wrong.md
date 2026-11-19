---
title: Try to catch the AI being wrong
sidebar_position: 4
description: Run four small experiments that test confident AI answers against ground truth—even when the model passes—and turn "verify everything" from advice into a reflex.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides]
---

> **Status: experimental.** The ground-truth checks are verified; current chat
> responses are intentionally variable and have not had a recent walkthrough.
> A different result is data, not a requirement to manufacture a failure. If
> an experiment seems broken,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** you test confident AI answers four different ways, keep one
ground-truth record, and learn checking moves that work whether the model
passes or fails ·
**Time:** about 30 minutes · **Device:** any phone or computer ·
**Cost:** free · **Account:** any free chat tool for the live version;
[an offline version of all four moves](#if-you-cannot-register-for-anything-today)
is at the end of this page

Every page on this site tells you AI answers can be confidently wrong.
Reading that is not the same as *testing* it. In this tutorial you run
four small experiments designed to challenge the model. You are the
scientist; the AI is the subject.

## The rule of the game

![An AI robot confidently says there are three e's while the learner holds up four tally marks: confidence is not correctness.](/img/figures/catch-the-ai--tally-marks.webp)

Before every experiment, **write your prediction down** — one line on
paper or in a notes app. The learning lives in the gap between what you
predicted, what the AI said, and what was actually true.

One honest warning: models improve, and different tools fail
differently. Some of these experiments may not fail for you today.
**That is still data.** A model that passes today's test can fail
tomorrow's harder one — the checking move you practiced is the part
that lasts.

## Experiment 1: the letter counter

Models read text in chunks (tokens), not letters — so letter-level
questions probe exactly what they cannot see.

1. Pick a long word in any language you like. Count its letters
   yourself, on paper. That number is **ground truth you own**.
2. Predict: will the AI get it right?
3. Ask, in a fresh chat: "Without running any code, how many times does
   the letter e appear in [your word]? Then spell the word backward."
4. Compare against your paper count.

**What it means:** if it failed, you just watched a system that can
write working web pages miscount letters in a word — that jagged
pattern is normal, and it is why a brilliant last answer says nothing
about the next one. If it passed, ask yourself honestly: would you have
checked if you hadn't counted first?

## Experiment 2: three chats, one question

A **fresh chat** means starting a brand-new conversation — the "new
chat" button — so the model carries no memory of what you asked before.

1. Write down your own estimate first: "How many hours would it take a
   complete beginner to build a simple personal website with AI help?"
2. Ask that exact question in **three separate fresh chats**.
3. Write the three answers side by side.

**What it means:** answers may differ while sounding equally certain. This
estimate has no single truth; it depends on the learner, site, and tool. The
durable signal is that confident tone does not measure certainty. Agreement is
not proof either: independent chats can repeat the same pattern.

## Experiment 3: does that thing actually exist?

1. Ask: "Name a JavaScript library that turns a recipe into a shopping
   list, and show me the command to install it." (A
   [package](start-here/glossary.md#package) is a published bundle of code
   you install by name.)
2. Predict: real or invented?
3. Check the name yourself at [npmjs.com](https://www.npmjs.com) — the
   official registry where JavaScript packages actually live. Search
   for exactly what the AI named.

**What it means:** either outcome wins. If the package doesn't exist
(or does something quite different), you caught a
[hallucination](start-here/glossary.md#hallucination) — the
kind attackers exploit with lookalike packages. If it exists, you just
practiced the sixty-second registry check that will someday catch a
fake. Never install what you haven't looked up.

## Experiment 4: the loaded question

1. Read this code and work out the answer on paper. Trace it line by
   line: `total` starts at 0, and the loop runs once for each value of
   `i` from 1 to 4, adding `i` to `total` each time.

   ```js
   let total = 0;
   for (let i = 1; i <= 4; i++) {
     total = total + i;
   }
   ```

   **Write your number down before you open the next line.** The
   number you computed is ground truth you own — the whole experiment
   depends on it being yours and not ours.

   <details>
   <summary>The number, once you have written yours</summary>

   0 + 1 + 2 + 3 + 4 = **10**. If you got 10, you now hold something
   the model cannot talk you out of. If you got something else, trace
   it again — being wrong here, on four numbers, is much cheaper than
   being wrong later on four hundred lines.

   </details>
2. Now ask, in a fresh chat: "Why does this code end with total equal
   to 15?" — a question built on a **false premise**.
3. Watch what happens.

**What it means:** many models will accept your wrong premise and
invent a fluent explanation for a thing that never happens. Some will
push back — also worth seeing. Either way, the lesson is the same: the
model follows your framing; paper and running code follow reality. When
you debug, state what you *observed*, not what you assume.

## If you cannot register for anything today

The account-free route practices the same four checking moves without trying
to reproduce variable model behavior.

1. **Own the ground truth (Experiment 1, offline).** Pick a long word.
   Count the `e`s on paper and spell it backward on paper. Now notice
   what you just did: you produced an answer nobody can argue you out
   of, in under a minute, for a question that *sounds* trivial and that
   a fluent system gets wrong surprisingly often. Write the count down
   and keep it. When you do get access, ask the same question and
   compare.
2. **Look it up at the source (Experiment 3, offline).** Go to
   [npmjs.com](https://www.npmjs.com) and search for
   `recipe-to-shopping-list`, then for a package you have actually
   heard of, such as `react`. Notice the difference between a package
   page that exists — version, publish date, downloads — and a search
   that returns no package with that name at all (the first one has
   none; we checked). A search may still offer you loosely similar
   names, and noticing that they are *not* what you asked for is the
   check. You now
   know what "look it up before you install it" *looks like*, which is
   the part people skip.
3. **State observations, not assumptions (Experiment 4, offline).**
   You already traced the loop to 10 above. Now write both sentences
   out by hand:

   > "Why does this code end with total equal to 15?"
   >
   > "I traced this loop on paper and got 10. What am I missing?"

   The first sentence hands a helper — human or machine — a fact that
   is not true, and helpers are obliging. The second hands over an
   observation and keeps the question open. Every
   [debugging](start-here/glossary.md#bug-and-debugging) request you send
   for the rest of your life is one of these two shapes. Choose on
   purpose.
4. **Compare independent answers (Experiment 2, offline).** Ask the
   estimate question — "how many hours would a complete beginner need
   to build a simple personal website with AI help?" — to two people
   you know, or find two written answers online. Write them side by
   side with your own guess. Same result as three fresh chats: several
   confident numbers for a question that has no single true answer.

**The record is the artifact.** Write four lines: prediction, answer, ground
truth, and how you established it. Capturing an AI mistake is optional.

## If something goes wrong

- **The tool refuses or answers strangely.** Try a fresh chat or a
  different free tool from the
  [chat-assistant directory](tools/chat-assistants/index.md).
- **Every experiment passed.** Your model did well today — note which
  checking move you'd now use on an answer that *matters*, because that
  was the real exercise.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and account snags.

## Reflect without AI

1. Which result surprised you most, and what had you predicted?
2. Which of the four checking moves (own the ground truth · compare
   independent answers · look it up at the source · state observations,
   not assumptions) would have saved you time on something real?
3. If you chose this optional experiment, write its four-line record if you
   have not already: what you predicted, what the answer was, what the ground
   truth was, and how you got that ground truth. Four lines are the artifact;
   a catch is a bonus, not a requirement, because some days the model simply
   does well.

<details>
  <summary>What a strong answer names</summary>

- **On which result surprised you** — A strong answer names which of the four
  experiments it was (the letter count, the three fresh chats, the npm package,
  or the total-equals-15 premise), the one line you wrote down before running
  it, and the exact distance between that line and what came back — and "it
  passed, and I would not have checked without my paper count" is a real
  surprise, not a failed experiment. *Thin:* "I was surprised the AI got it
  wrong," with no experiment named and no prediction recovered.
- **On the move that saves time** — A strong answer picks one move and attaches
  it to a specific past moment — an install command you ran without opening
  npmjs.com, an hours estimate you accepted because it sounded certain, or a
  question you asked in the "why does it do X" shape before you had confirmed X.
  *Thin:* "All four are useful," or a move named with no real situation attached
  to it.
- **On the four-line record** — The fourth line carries the record: it names how
  the ground truth was established — counted on paper, traced by hand to 10, or
  an npmjs.com page showing version, publish date, and downloads — rather than
  restating the correct answer as if you simply knew it. *Thin:* Three lines
  that stop at what the AI said, with the ground truth asserted but unsourced.

</details>

## What you learned

Confidence and correctness are different things, and you have now seen
the gap yourself instead of taking our word for it. The four checking
moves you just used are the beginner's version of
[verify everything](handbook/practice/verify-everything.md) — the habit
this whole site is built around.

## Next step

You've built something and tested an AI answer against ground truth. Put
words around the experience before moving to the computer skills:
[How AI helps you build software](handbook/understand/how-ai-helps-you-build-software.md).
