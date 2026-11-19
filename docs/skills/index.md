---
title: "Skills: get good at this"
sidebar_position: 1
description: The transferable abilities of AI-era development — each with core moves, a worked example and practice drills. Tools change; these don't.
---

import SectionMap from '@site/src/components/SectionMap';

Tools change monthly; these abilities transfer between all of them. The
[Handbook](handbook/index.md) explains how things work — this section
trains what you can *do*. Every skill gives you the core moves, a worked
example and practice drills. All sixteen are live in two shapes: thirteen
as pages in this section, and three — reading and verifying code, working
with agents, and security habits — as sections of the Handbook chapters
that already teach them, linked from the map below. The sidebar
therefore lists thirteen, not sixteen.

## Short answer

**Start with
[prompting and context](./prompting-and-context.md)** — everything else on this
page assumes it, and it is the cheapest thing to fix. Then do not read on: pick
the skill your *current* project is failing at, do its drills, and come back when
a different wall appears. If nothing is failing yet because you have not built
anything, this section is premature —
[build something first](tutorials/index.md).

## The skills

What builds on what, from the first skill down: a skill that branches off
another sits beside it, and three apply at every stage.

<SectionMap
  label="How the skills build on each other"
  steps={[
    {
      node: {title: 'Prompting & context', href: '/docs/skills/prompting-and-context', line: 'Give the AI what it needs to help you'},
      branches: [
        {
          edge: 'The same skill, for people',
          node: {title: 'Asking good technical questions', href: '/docs/skills/asking-good-technical-questions', line: 'The skill that unlocks every forum — and every AI'},
          aside: 'For teams, it leads on to collaborating with AI and humans.',
        },
      ],
    },
    {node: {title: 'Plan before you build', href: '/docs/skills/plan-before-you-build', line: 'Decide what you want before you prompt'}},
    {node: {title: 'Design the AI boundary', href: '/docs/skills/designing-ai-boundaries', line: 'Put code, data, models, and human decisions in the right places'}},
    {
      node: {title: 'Reading & verifying AI code', href: '/docs/handbook/practice/verify-everything#paper-trace-and-invariants', line: "Never ship what you can't explain", note: 'A section of the Handbook chapter Verify everything'},
      branches: [
        {
          node: {title: 'AI-assisted code review', href: '/docs/skills/ai-assisted-code-review', line: 'A second opinion on demand'},
          then: {node: {title: 'Collaborating with AI and humans', href: '/docs/skills/collaborating-with-ai-and-humans', line: 'Hand off work people can read, question, and own'}},
        },
      ],
    },
    {node: {title: 'Debugging with AI', href: '/docs/skills/debugging-with-ai', line: 'Read the error first, then ask well'}},
    {
      node: {title: 'Testing with AI', href: '/docs/skills/testing-with-ai', line: 'Make the machine prove its own work'},
      branches: [
        {node: {title: 'Evaluating AI outputs', href: '/docs/skills/evaluating-ai-outputs', line: 'Judge outputs beyond a single passing test'}},
        {node: {title: 'Accessibility', href: '/docs/skills/accessibility', line: 'Build things everyone can use'}},
      ],
    },
    {node: {title: 'Working with agents', href: '/docs/handbook/grow/understanding-agents#manage-one-safely', line: 'Scope tasks, set the dial, review diffs', note: 'A section of the Handbook chapter on agents'}},
  ]}
  alongside={{
    title: 'At every stage',
    nodes: [
      {
        title: 'Security habits',
        href: '/docs/handbook/practice/security-basics-for-ai-coding#practice-the-six-reflexes',
        line: 'Keys, packages, permissions — the reflexes',
        note: 'A section of the Handbook chapter on security basics',
        then: {node: {title: 'Dependency & supply-chain safety', href: '/docs/skills/dependency-and-supply-chain-safety', line: "Know what you install, and what a scanner can't tell you"}},
      },
      {title: 'Studying with AI', href: '/docs/skills/studying-with-ai', line: 'Learn with it, not through it'},
      {title: 'Git & version control', href: '/docs/skills/git-and-version-control', line: 'Save your history, work without fear'},
    ],
  }}
/>

## How to use this section

Each drill ends with a **What you should have noticed** toggle instead
of printing its answer. That is deliberate, and it only works if you
play along: commit to a prediction — out loud, or on paper — and *then*
open it. The gap between what you expected and what happened is where
the skill forms. Reading the answer first feels like understanding and
leaves nothing behind.

Don't read it straight through. Pick the skill your current project is
failing at, do its drills, and come back when a different wall appears.
Deeper external references — prompting tutorials, tool best-practice
guides, security checklists — live in
[External guides](learn/external-guides/index.md), linked from the
skills they serve.

Drills have no deadline and nobody judging the result. When you want to
use a skill where someone else sets both, pick it under **More filters →
Skill** on [the map](/landscape). That filter covers tools, learning
resources and opportunities alike, so read the Opportunities panel. Or
open the
[Opportunity Navigator for competitions, fellowships and mentorships](/opportunity-navigator?need=experience).
Where one kind of event fits a skill closely, that skill's Related list
names it.
