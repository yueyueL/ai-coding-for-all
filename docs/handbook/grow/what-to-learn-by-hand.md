---
title: What to learn by hand in the AI era
sidebar_position: 6
description: "The honest answer to the most-asked beginner question — which skills still need to live in your head, what you can delegate to AI from day one, and how to practice deliberately."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, careers]
---

The question beginners ask more than any other right now: *if AI can
write the code, what should I still learn by hand?* The internet
answers with contradictions — "learn everything first," "learn nothing,
just prompt," and every recipe in between. Here is a calmer map: what
must live in your head, what you can delegate from day one, and how to
tell the difference for everything else.

## The test that decides

One question sorts almost every skill: **can you check the AI's work
on this without the skill?** If verifying an answer requires the skill,
the skill must live in your head — because "the AI did it" is only safe
when you can tell whether it did it *right*. If you can verify the
result without the skill (you can see the page, run the check, compare
the output), delegating is fine.

## Learn by hand — the short list

These are the skills you cannot verify your way around:

- **Reading code you didn't write.** The single non-negotiable. Every
  AI answer is code you didn't write;
  [reading and verifying](handbook/practice/verify-everything.md#paper-trace-and-invariants) is
  the skill this whole site orbits.
- **Tracing.** Following one input through code on paper. It turns
  "looks right" into a testable claim, and no tool does it for you.
- **One language's fundamentals** — variables, conditions, loops,
  functions, in any one language. Not to write everything by hand, but
  because every diff you review is written in these words. The
  [tiny predictor](tutorials/basics/build-a-tiny-text-predictor.md)
  exists to make you type exactly this much.
- **Problem decomposition.** Breaking "build my idea" into slices small
  enough to check —
  [plan before you build](skills/plan-before-you-build.md). AI amplifies
  a good decomposition and multiplies a bad one.
- **The debugging method.** What changed, make it small, one change at
  a time — [debugging with AI](skills/debugging-with-ai.md). When the
  AI's fixes loop, this method is the exit.
- **Git's safety loop.** Commit, diff, restore —
  [half an hour](tutorials/basics/your-first-git-commit.md), and every
  AI experiment becomes reversible.

## Delegate from day one — guilt-free

- Syntax details and boilerplate ("how do I write a for-loop in this
  language again?") — looking these up by hand builds nothing.
- Configuration files, regular expressions, and API-glue code — verify
  by running, not by writing.
- First drafts of anything — the skill is in the review, not the
  typing.
- Explanations. Asking "explain this like I'm new" is not cheating; it
  is the [best use of the tool](skills/studying-with-ai.md).

## The gray zone — decide by your goal

Algorithms and data structures, framework internals, advanced language
features: whether to hand-learn these depends on where you're going.
Aiming at engineering interviews and CS study? They stay on the by-hand
list ([practice platforms](learn/practice-platforms/index.md) drill
them). Building your own tools and projects? Learn them when a project
makes them matter — the need will announce itself.

## The four schools, mapped

You will meet contradictory advice because there are four real working
styles, and their advocates each talk as if theirs is the only one:

| School | The rule | Best for |
| --- | --- | --- |
| No-AI purist | Learn with AI off, use it only at work | Exam/interview prep blocks |
| Hints only | AI may explain and hint, never write your code | Coursework, fundamentals |
| AI as critic | You write first, AI reviews | Building skill while shipping |
| AI-first, verify | AI drafts, you review and test everything | Real projects, prototypes |

None is wrong. The skill — same as [vibe coding's two modes](handbook/practice/vibe-coding.md) —
is **switching deliberately**: hints-only for what you're trying to
learn, AI-first for what you're trying to ship, and a no-AI block
before anything that will test you without the tool.

## Practice mode: the habit that makes this work

Once a week, work one small problem with AI fully off — autocomplete
too. **You should notice:** exactly where you reach for the tool is
exactly what hasn't moved into your head yet. That's not failure; it's
your by-hand list, personalized and current. Then turn the AI back on
and enjoy it.

## Related

- [Do I need to know how to code?](start-here/do-i-need-to-know-how-to-code.md) —
  the before-you-start version of this question.
- [Learn with AI, not through it](skills/studying-with-ai.md) — the
  daily habits behind the hints-only school.
- [The full path](start-here/paths/the-full-path.md) — every by-hand
  skill above has a stage that teaches it.

**Next in the handbook:** [Careers and confidence in the AI era](handbook/grow/careers-in-the-ai-era.md)
