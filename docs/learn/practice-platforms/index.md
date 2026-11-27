---
title: "Practice exercises & projects: overview"
sidebar_position: 1
description: Places to practise with feedback — coding drills, judged problems, interview prep, security wargames, hands-on labs and project briefs, from gentle to competitive.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import practiceProjectsShelf from '@generated/materials-index/default/shelf-practice-projects.json';

Courses teach; practice makes it stick. These platforms give you exercises
with feedback — the missing middle between "watched the lesson" and "can
actually do it."

## Short answer

**Once you can write a little code, start with the
[drills](#shelf-group-practice-projects-drill): small exercises with
feedback, some with a human mentor.** If you cannot yet write a small
function, take one
[coding-foundations course](learn/courses/coding-foundations/index.md)
first. Each route below names where to start when it has a clear first step.
For other goals:

- **Preparing for a technical interview:** the
  [interview group](#shelf-group-practice-projects-interviews) holds question
  banks, mock interviews and study guides. Some companies now run AI-assisted
  rounds, and the group includes practice for those.
- **Learning security, including AI security:** the
  [wargames and capture-the-flag group](#shelf-group-practice-projects-security)
  lets you break things legally, and several of its entries now target AI
  systems. On the Learning map you can
  [narrow the shelf to the AI safety & security topic](/learning?kind=practice-projects&topic=ai-safety-security);
  on this page, each card lists its topics.
- **Wanting something closer to real work:** take a brief, a legacy kata or a
  small repository from the
  [build group](#shelf-group-practice-projects-projects), and change real code
  instead of solving a puzzle.

<noscript>

The Learning map links on this page need JavaScript to apply their filter.
Without it, the map opens unfiltered. The shelf on this page lists every
platform, and each card lists its topics.

</noscript>

## What kind of practice do you need?

These build different things and are not substitutes for one another. Grinding problem-judge puzzles will not teach you to ship software, and a project brief will not drill syntax.

<ShelfRoutes data={practiceProjectsShelf} />

**Browse everything:** the complete shelf is below. On /learning,
[every practice platform](/learning?kind=practice-projects) can be filtered by
cost, level and publisher, and
[grouped by language](/learning?kind=practice-projects&by=language).

## Choose something else if...

If you want one finished workflow rather than repeated exercises, use
[Hands-on activities](learn/collections/hands-on-activities.md). If you want
teaching rather than repetition, choose a
[course](learn/courses/index.md).

## The complete shelf

Everything on the shelf, in the same groups as the routes above. Regroup it by kind, topic, cost or level with the
controls, or search it — names, summaries, subjects and verified
languages are all matched.

<ShelfLandscape
  data={practiceProjectsShelf}
  intro={<p>Open an entry for its dated evidence and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the entry.</p>}
/>

## Evidence and important caveats

The platform entries verify access, cost, audience, and the practice shape;
they do not treat leaderboard position as learning evidence.

## Should I let AI solve these?

The point of a practice platform is the reps, not the answer — so type the
solution yourself. Use AI the way
this site teaches for study — a hint when you're
truly stuck, an explanation of *why* an approach failed, or a review after
you've solved it — never as the thing that produces the answer. The
[studying-with-AI habit](skills/studying-with-ai.md) is the same across every
platform here.

Some routes rule this out entirely, and their rule wins over this page's
habit. The Odin Project states "We do not recommend using AI tools for your
learning" ([its Foundations lesson](https://www.theodinproject.com/lessons/foundations-motivation-and-mindset),
read 2026-09-02), and CS50's [academic honesty policy](https://cs50.harvard.edu/x/honesty/)
lists using AI software other than CS50's own duck to suggest or complete
answers as not reasonable. Read the route's policy before the first exercise.

## One more thing

Learning-oriented exercises and ranking-oriented contests reward different
habits. A leaderboard motivates some people and discourages others — both
reactions are normal, so pick what keeps *you* practicing.

When you want the contest itself, the competitions shelf has matching
groups:
[algorithm problems against the clock](opportunities/competitions-hackathons/index.md#shelf-group-competitions-hackathons-algorithmic)
for problem-judge practice, and
[security contests and CTFs](opportunities/competitions-hackathons/index.md#shelf-group-competitions-hackathons-security)
for wargames.
