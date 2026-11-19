---
title: When you don't understand the code
sidebar_position: 4
description: The AI gave you 200 lines you can't read. Here is the calm, step-by-step way out — and how to stop it happening again.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

Sooner or later it happens to everyone: you asked for something small,
the AI answered with a wall of code, it maybe even works — and you have
no idea what it does. That moment feels like failure. It isn't. It is
the single most common moment in AI-assisted development, and there is a
standard way through it.

## Why this chapter exists

![A learner faces a towering wall of 200 lines of code while the AI robot offers a small route map: ask for the map before the streets.](/img/figures/dont-understand--ask-for-the-map.webp)

[Verify everything](./verify-everything.md) says "read the code." This
chapter is for the honest next question: *what if I read it and
understand nothing?*

## The way out, step by step

Work in the same chat where the code was written, so the AI has the
context.

1. **Ask for the map before the streets.** "In three sentences, what
   does this code do overall?" Understanding the shape first makes the
   details land.
2. **Ask for a line-by-line walk of one part.** Not the whole thing —
   pick the part that matters or scares you: "Explain lines 10–25 in
   plain words, as if I'm new to programming."
3. **Ask for a simpler version.** "Rewrite this so a beginner can follow
   it, even if it gets longer or slower." Simple-but-clear beats
   clever-but-opaque while you are learning — and often the simpler
   version is all you needed.
4. **Interrogate anything that still looks like magic.** "Why is this
   line needed? What breaks if I delete it?" Then actually delete it and
   run the code. Watching things break on purpose is one of the fastest
   ways to understand why they exist.
5. **Explain it back.** Tell the AI what you think the code does and ask
   what you got wrong. If you can't explain it, you don't understand it
   yet — and that check takes one message.

## The rule that keeps you honest

**Don't ship what you can't explain.** For practice projects, an unread
working page is fine. But the moment code matters — it handles other
people's data, it is graded work, someone else will run it — being able
to say what each part does is the line between *your* project and a
lucky accident. This is the same "AI drafts; you decide" rule the whole
handbook runs on: you can't decide about code you can't read.

There is a simple test for whether you actually understand it: explain
the code out loud, in your own words, as if teaching a friend. Wherever
you stumble is exactly the part to ask the AI about next — a smaller,
sharper question than "explain this again." You understand it when you
can say what it does without looking. Practicing that on a program you
didn't write is its own tutorial: [change code you didn't
write](tutorials/basics/change-code-you-didnt-write.md).

## How to stop it happening again

- **Ask for less at a time.** Walls of code come from wall-sized
  requests. One small change per message keeps every answer readable.
- **Ask for explanations as you go** — "add a short comment above each
  section saying what it does" — instead of archaeology afterwards.
- **Let the confusion pick your next lesson.** If the AI's explanation
  mentioned "functions" and that word is fog, that is exactly the next
  topic to learn in your [course](handbook/grow/learning-paths.md). Confusion
  is a syllabus, and [learning with AI, not through
  it](skills/studying-with-ai.md) shows the routine.

## When to stop asking

Sometimes the honest move is to stop using AI on the task. The signal
is simple: **three failed fix attempts on the same problem.** By then
the chat is full of wrong turns, and each new answer is built on them.
Stop, revert to the last version that worked (this is where the
[git safety net](./verify-everything.md) pays off), and either make the
task smaller or work through it manually — reading the code and the
official docs yourself. [When you're stuck](learn/when-you-are-stuck.md)
gives the order to try once the chat stops helping: the error message,
then the official documentation, then a well-asked question in the right
forum. Taking over is not a defeat; knowing when the
tool has stopped helping is exactly the judgment this handbook is
trying to build.

## Go deeper

Both links checked and free:

- **[The Missing Semester: Debugging and Profiling](https://missing.csail.mit.edu/2020/debugging-profiling/)**
  — MIT CSAIL. The classic practical lecture on figuring out what code
  actually does when it isn't obvious — the manual version of the skills
  this chapter automates.
- **[Here's how I use LLMs to help me write code](https://simonwillison.net/2025/Mar/11/using-llms-for-code/)**
  — [Simon Willison](learn/media/simon-willison-weblog.md). Notice how he
  supplies concrete context, tests the result, iterates, and takes over
  when prompting stops helping.

**Next in the handbook:** [Security basics for AI-assisted coding](handbook/practice/security-basics-for-ai-coding.md)
