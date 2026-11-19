---
title: Turn a real need into a project brief
sidebar_position: 2
description: Find a small problem worth solving, turn it into a bounded user story and testable brief, and use AI as a critic rather than a pretend customer.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides, prompting]
---

**Result:** a one-page project brief for something small enough to build and
check · **Time:** 35–60 minutes · **Device:** phone or computer · **Cost:**
free · **Account:** none until the optional AI critique

Before an AI can help you build a useful thing, you need something better than
“make me an app.” This tutorial turns a real observation into a brief that a
person — or an AI — can act on without quietly inventing half the product.

You will not write code today. That is intentional. The brief is the first
piece of engineering, and it works in a notebook or notes app. (Short on
time? The [plan before you build](skills/plan-before-you-build.md) skill is
the five-minute pocket version of this tutorial; come back here when a
project deserves the full treatment.)

:::note[Bring your own problem, and know what happens to it]
Use a real problem. Copying the example makes this transcription, not discovery.

Before the [build tutorial](./build-a-study-session-tracker.md), read its
own-project note: your project needs its own slice plan and check table. The
tracker-first route is valid. If you already made the five-minute brief, expand
it here.
:::

## What you need

- A small situation you know about: your own annoyance, a club task, a family
  task, or a study routine.
- Paper or a notes app.
- Optional: any chat AI for the critique in step 5. Share only a redacted safe
  brief: no secrets, personal data, private file paths, or confidential code.

If the project is for other people, speak to real people before you claim to
know what they need. An LLM can help rehearse interview questions; it cannot
be evidence that people want a product.

## 1. Describe an observed problem

Write three short notes without opening an AI tool:

1. **Who has the problem?** Be specific: “I, after a 25-minute study session,”
   not “students.”
2. **What happens now?** Describe a recent moment, not a hoped-for feature.
3. **What is frustrating or costly about it?** Time, confusion, missed work,
   or something else concrete.

Example:

> After I finish a short study session, I forget whether I already counted it
> today. I open several notes and still cannot tell. This makes it harder to
> decide whether to take another session.

**You should have:** an observation about a problem, not a list of screens or
features.

## 2. Do a tiny discovery check

Choose one honest route:

- **It is your own problem.** Look at two recent examples — for instance, two
  days of notes, receipts, messages, or a repeated routine. Record what you
  actually did and where it broke down.
- **It affects other people.** Have two short conversations. Ask about their
  recent behavior, such as “Tell me about the last time you tracked a study
  session. What did you do?” Ask follow-up questions instead of selling your
  solution. Record anonymized notes.

Do not ask “Would you use my app?” People are good at being encouraging and
bad at predicting the future. Do not write invented interview answers because
you cannot find people; use the personal-problem route instead.

**You should have:** two pieces of concrete evidence — a repeated personal
observation, two conversations, or one of each.

## 3. Write the smallest user story

Use this form:

> As a **[specific person]**, I want to **[one action]**, so that
> **[concrete benefit]**.

For the example:

> As a student finishing a study session, I want to record one completed
> session, so that I can see my progress for today without counting notes.

If your sentence contains “and,” it probably hides two stories. Pick one. A
small first story makes it possible to learn from a working result instead of
spending weeks describing a perfect app.

**You should have:** one sentence that says *who*, *what*, and *why*.

## 4. Make “done” observable

Copy this template into your notes and fill it in. The brief should stay short
enough to read before every build request.

```text
Project name:

Evidence for the problem:

User story:

Acceptance criteria:
1.
2.
3.

Constraints (must be true):
-

Out of scope (must not be added yet):
-

Runtime model decision (choose one):
- No model call; ordinary code is enough.
- Bounded model call for:
  Why ordinary code is not enough:
  What data may be sent:
  What happens when the model is wrong or unavailable:

One risk or failure to watch for:

How I will check it:
```

For the study-session example, useful acceptance criteria are:

1. The count starts at 0 when the page is opened.
2. Selecting “Add session” increases the count by exactly 1.
3. Selecting “Undo” never makes the count less than 0.

“It should be easy to use” is a valuable goal, but it is not yet a check. Turn
it into something observable, such as “all controls have visible labels and
work with a keyboard.”

Set boundaries too. For this first version: one HTML file, no account, no
network request, no analytics, and no personal data. Those are not missing
features; they are deliberate decisions that keep the work safe and small.

### Decide the AI boundary before building

Using an AI while you build does **not** mean the finished product needs an AI
model inside it. Make the runtime decision now:

- Choose **No model call** when ordinary rules can produce the result. The
  study-session tracker counts button presses, so a model would add cost,
  privacy exposure, delay, and unpredictable output without solving a
  missing capability.
- Choose **Bounded model call** only when you can name a narrow task ordinary
  code cannot reasonably do. Record the input allowed to leave the device,
  the output you will verify, a non-model baseline, and what the product does
  when the service fails.

“AI would be impressive” is not a justification. “Summarize this user-provided
paragraph, with the original always visible and an ordinary-text fallback” is
bounded enough to evaluate. For a larger project, the optional
[design-the-AI-boundary drill](../../skills/designing-ai-boundaries.md)
expands this decision; it is not required for this path.

**You should have:** a brief another person could use to say whether the first
version is done, plus an explicit `No model call` or justified bounded-model
decision.

## 5. Ask AI to challenge the brief — not replace it

Only now, optionally paste that redacted brief into a fresh chat. Use a request
like:

> Act as a skeptical reviewer, not a product manager. Do not rewrite my brief
> or add features. List (1) assumptions that need checking, (2) acceptance
> criteria that cannot yet be tested, (3) privacy or scope risks, and (4) the
> single question you would ask before building. Keep the answer under 250
> words.

Keep, change, or reject each suggestion in your notes. The tool may notice a
missing edge case; it cannot decide whether your evidence represents real
people or whether an added feature is worth the cost.

**You should have:** one deliberate revision, or a written reason for keeping
the brief as it is.

## 6. Make an evidence packet

Keep these five items together — in a note, a README, or next to the code:

1. Your original observation or anonymized discovery notes.
2. The user story.
3. The final brief.
4. The one AI critique you used, if any, and your decisions about it.
5. The first checks you will run once there is a build.

This is not bureaucratic paperwork. When a future change gets confusing, it
answers the most important question: “What problem were we actually trying to
solve?” ([Example: a finished evidence packet](./example-evidence-packet.md)
shows a complete one.)

## If something goes wrong

- **Your brief is turning into a feature wish-list.** Cross out every item
  that does not directly serve the one user story. Put good later ideas in a
  “later” list, not in this first version.
- **You cannot find a real problem.** Do not force a startup idea. Start with a
  personal repeated task that takes even two minutes, then observe it twice.
- **The AI says your idea is brilliant.** That is not evidence. Go back to the
  observed behavior and acceptance criteria.
- **The criteria feel too technical.** Write what someone would do and see:
  “press Undo after a new page opens; the number still says 0.” A technical
  test can come later.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and environment
  errors when you reach the build.

## Reflect without AI

Answer in your own words:

1. What evidence changed or challenged your first idea?
2. What did you deliberately keep out of version one?
3. Which acceptance criterion would catch the most expensive mistake?
4. What decision did the AI not have enough information to make?

<details>
  <summary>What a strong answer names</summary>

- **On the evidence that moved you** — A strong answer points at one concrete
  thing from step 2 — a detail in two days of your own notes, or something a
  person said about the last time they did the task — and names what it forced
  you to edit afterward: the "who" in your step-1 observation, a clause in the
  user story, or a criterion you had already written. *Thin:* "The discovery
  confirmed my idea," with no detail named and nothing in the brief actually
    different.
- **On what you cut** — A strong answer reads back your own Constraints and Out
  of scope lines — the account, the network request, the analytics, the personal
  data, the second story the "and" test split off — and says what each exclusion
  buys this version, since the tutorial treats them as decisions rather than
  gaps. *Thin:* "I kept it simple," or a list of features that were never within
  reach this week anyway.
- **On the costliest failure** — A strong answer picks one criterion from your
  own list, states the specific wrong behavior it would catch, and argues the
  cost — how long that wrongness would go unnoticed and what it would ruin —
  rather than how hard the criterion is to check. *Thin:* Choosing the criterion
  that is easiest to test, or answering that all three matter equally.
- **On the AI's missing facts** — A strong answer names one line from the step-5
  critique you kept or rejected and the fact the model never had — whether your
  two pieces of evidence represent anyone besides you, whether a suggested
  feature is worth its cost to you, or whether the constraint it questioned was
  a limitation or a deliberate boundary. *Thin:* A general claim that AI lacks
  context or human judgment, with no specific suggestion from the critique
    attached.

</details>

## What you learned

You turned a need into a user story, acceptance criteria, constraints, and a
check plan. You used AI as a critic after doing the product thinking yourself.
That is the beginning of a safer and more useful AI-assisted development
workflow.

## Next step

[build a small project from the testable spec](./build-a-study-session-tracker.md).
Its opening section explains the real trade-off between building the supplied
tracker and building the thing you just wrote a brief for. Keep this brief and
its boundary decision either way; both stay useful when the code changes.

For a product that genuinely needs a runtime model, the
[design-the-AI-boundary drill](../../skills/designing-ai-boundaries.md) is an
optional deeper branch.

## Teaching source

This tutorial is a newcomer-scale adaptation of CMU's public sequence from
[user discovery](https://ai-developer-tools.github.io/assets/pdfs/04-user-discovery.pdf)
to [user stories](https://ai-developer-tools.github.io/assets/pdfs/05-user-stories.pdf)
and [development specifications](https://ai-developer-tools.github.io/assets/pdfs/06-development-specs.pdf).
CMU asks learners to ground stories in discovery and evaluate the result; this
page keeps that judgement loop while making the first task possible on a phone
and without a team. The examples and wording are the hub's own.
