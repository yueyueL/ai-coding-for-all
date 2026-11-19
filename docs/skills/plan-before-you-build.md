---
title: "Plan before you build"
sidebar_position: 5
description: Decide what you want before you prompt, using two tiny artifacts you can type in a notes app — with a worked before/after and phone-friendly drills.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, prompting]
---

One lesson shared by strong AI-software courses is simple: decide what
you want before you prompt. If you type "build me an app,"
the AI will build *an* app — often the wrong one — and you will spend
your time steering it back. A few minutes of planning first can reduce
that rework, and you can do it in a notes app on your phone, with no code
and no computer.

## The core moves

Write these two tiny things before you open any AI tool.

- **Write a one-line [user story](start-here/glossary.md#user-story).** Fill
  in this sentence:
  "As a [who], I want to [do what], so that [why]." This answers WHY the
  thing should exist.
- **Write a mini-spec.** 4 to 6 plain bullets: what it does, who uses
  it, the main steps or screens, what information it stores, and one
  thing that could go wrong. This answers HOW.
- **Add "how I'll know it works."** One more line. If you cannot say how
  you would check that it worked, you do not yet fully understand what
  you asked for. Write down the test.
- **Say what's out of scope.** One line naming what the AI should *not*
  touch or add. This easy-to-forget boundary helps stop the AI from
  rewriting half your project when you asked for one small thing.
- **Build section by section.** Do not paste the whole spec and say
  "build all this." Draft the spec with the AI's help if you like,
  review each part yourself, then ask it to build one bullet at a time.

For a whole small project, use [Turn a real need into a project brief](../tutorials/projects/write-a-project-brief.md).
It adds a lightweight discovery check, clear boundaries, and an evidence packet
without turning a first idea into a heavyweight document.

## Match the plan to the risk

The mini-spec above is enough for a one-file learning project or a small,
reversible change. As the cost of a mistake grows, add the parts that let
other people review the decision: data flows, interfaces, existing code
that must stay compatible, privacy and security risks, failure recovery,
deployment, and monitoring. The
[AI-assisted development lifecycle](handbook/understand/the-ai-assisted-development-lifecycle.md)
shows where those details belong.

For an existing codebase, do not plan from the prompt alone. First ask
the AI to map the relevant files, current behavior, callers, and tests;
verify that map yourself; then write the smallest change plan. This is
the difference between designing a new exercise and changing software
people already depend on.

## The industry calls this spec-driven development

Deciding what to build before you build it has a name in current
practice: *spec-driven development* — you write the spec first and let a
coding agent implement against it, instead of improvising line by line.
It is the same habit as this page, scaled up to a whole project. Exercise
it on a real need with
[Turn a real need into a project brief](tutorials/projects/write-a-project-brief.md);
see it built into a product in [Kiro](tools/editors/kiro.md), which turns
your spec into work an agent runs; and go deeper through the
[DeepLearning.AI course catalog](learn/courses/ai-assisted-development/deeplearning-ai-short-courses.md).

## Worked example

The idea: a page that lists your grandmother's recipes.

**Before:** "Build me a recipe app."

The AI guesses everything — login screens, star ratings, a database you
never wanted. You spend ten messages removing things.

**After:**

> **User story:** As someone who cooks, I want to see my grandmother's
> recipes in one place, so that I don't lose them.
>
> **Mini-spec:**
> - Shows a list of recipe names I can tap.
> - Tapping a name opens that recipe's ingredients and steps.
> - Used by me and a few family members on our phones.
> - Stores each recipe's name, ingredients, and steps.
> - Could go wrong: a recipe with no steps yet should still open.
> - Out of scope: no login, no ratings, no photos — just the list and
>   the recipes.
> - How I'll know it works: I add "Apple cake," tap it, and see its
>   steps.

Same idea, far less ambiguity. The AI is more likely to build close to
what you meant, and you have a clear test for "done."

## Practice

You can do all three today, on a phone, in a free chat tool.

1. **Write a user story** for something you would actually use — a daily
   "I'm okay" check-in page, a shopping list, anything small. One
   sentence, using the "As a... I want to... so that..." shape.

   <details>
   <summary>What you should have noticed</summary>

   The "so that" clause is the hard part. If you can't finish it, the
   idea isn't ready to build yet — and that is worth knowing before you
   prompt rather than three hours into a build.

   </details>
2. **Turn it into a 5-bullet mini-spec** and add the "how I'll know it
   works" line at the end.

   <details>
   <summary>What you should have noticed</summary>

   The "how I'll know" line is usually harder to write than the five
   bullets, and if you can't write it, you don't yet fully understand
   what you're asking for.

   </details>
3. **Paste a safe, non-identifying mini-spec to a free chat AI** and ask it
   to build *only the first bullet*. Omit private school/work/client details,
   secrets, and personal records. Check that piece before you ask for the next.

   <details>
   <summary>What you should have noticed</summary>

   The AI asks fewer clarifying questions and makes fewer wrong guesses
   than the last time you started from "build me an app" — the plan did
   that. If it still guessed wrong, read your spec for the sentence it
   guessed *from*; that sentence is the one to sharpen next time.

   </details>

## Common mistakes

- **Asking for everything at once.** One giant prompt gives you one
  giant answer you cannot check. Small pieces stay checkable.
- **A spec with no way to check success.** Without the "how I'll know"
  line, you cannot tell whether the AI finished or just stopped.
- **Treating the AI's first draft of your spec as the truth.** If you
  ask the AI to help draft the spec, that draft is something to react to
  and correct — it is not a real user, and it does not know what you
  want.

## Check yourself

- I can write a one-line user story that says who, what, and why.
- I can turn an idea into a 4-6 bullet mini-spec.
- I can state how I would check that the thing worked.
- I ask the AI to build one piece at a time, not all at once.

## Related

- [Prompting basics: how to ask AI for code](skills/prompting-and-context.md)
  — how to phrase each request once you know what you want.
- [Asking good technical questions](skills/asking-good-technical-questions.md)
  — the same clarity, aimed at people on forums.
- [Vibe coding](handbook/practice/vibe-coding.md)
  — building by conversation, once you have a plan.
- [Verify everything](handbook/practice/verify-everything.md)
  — checking each piece the AI builds against your spec.
- [Weekend hackathons](opportunities/competitions-hackathons/index.md#shelf-group-competitions-hackathons-build-in-a-weekend)
  — this skill under someone else's deadline: short, team-friendly events
  with no time to build the wrong thing twice.

## Teaching source

This lesson is a short, newcomer-friendly adaptation of the requirements
and development-specification sequence in CMU's public
[AI Tools for Software Development course](https://ai-developer-tools.github.io/),
especially its [requirements project](https://ai-developer-tools.github.io/project/p1/)
and [development-specification project](https://ai-developer-tools.github.io/project/p2).
The examples and wording here are the hub's own.

## Optional Stage 3 depth

If you take this optional branch, use the skill on a real need:
[Turn a real need into a project brief](tutorials/projects/write-a-project-brief.md).
