---
title: "How AI Impacts Skill Formation"
sidebar_position: 21
description: A preregistered experiment tests whether developers learn an unfamiliar programming library while using AI and distinguishes delegation from engaged use.
level: intermediate
language: English
cost: free
access: "Read the complete preprint on arXiv without an account; an accessible author summary is also linked from the entry."
source: "https://arxiv.org/abs/2601.20245"
format: reading
made_by: product-company
tags: [intermediate, free, research, reading, by-product-company, for-developers, for-teachers]
maturity: experimental
last_checked: "2026-10-20"
study_design: randomized-trial
publication_status: preprint
study_population: "52 developers with more than a year of Python experience and weekly use, learning the unfamiliar Trio library."
---

This study asks the question productivity tests usually leave out: after AI
helps finish the task, can the developer explain and debug what they built?

## Why it's here

It measures conceptual understanding, code reading, and debugging after the
assisted task. It also observes different interaction styles instead of
treating every use of AI as one treatment.

## What it measured

The preregistered main experiment assigned 52 developers to AI access or a
control condition while they learned Trio. Participants had more than a year
of Python experience and used it at least weekly. The
[paper's Methods section](https://arxiv.org/html/2601.20245v2#S4.SS1)
identifies the sidebar assistant's base model as **GPT-4o**. Task time and a
later quiz were measured; six interaction patterns were coded from recordings.

## What it found

The AI-access group scored lower on the immediate quiz (*d* = 0.738,
*p* = 0.010), without a statistically significant average speed gain.
The [authors' summary](https://www.anthropic.com/research/AI-assistance-coding-skills)
reports mean quiz scores of 50% with AI and 67% without it. That is about
17 percentage points in those displayed means, not a 17% relative reduction
or a predicted loss for an individual learner.

<details>
<summary>A scoring discrepancy to keep in view</summary>

The paper's Results section reports a 4.15-point difference on a 27-point
quiz and also describes it as 17%. That does not arithmetically match the
summary's displayed means. These are attributed source presentations; this
entry does not infer a correction or combine them into another exact figure.

</details>

## What it cannot tell you

The authors are affiliated with Anthropic; this was a GPT-4o sidebar study,
not a trial of Claude Code or another autonomous coding agent. It covers
one library and a short learning period, rather than long-term skill.

The six interaction styles were observed, not randomly assigned. Stronger
scores accompanied some explanation and conceptual-question patterns, but
that does not establish that adopting one style caused the difference.
The authors' summary explicitly limits that causal interpretation. Neither
mandatory retyping nor speaking aloud was established as a prerequisite
for learning. Sources reopened 2026-10-20.

## Read next

Turn the constructive result into practice with
[Studying with AI](skills/studying-with-ai.md), then compare the much larger
[GPT Surprise](learn/research-evidence/gpt-surprise-coding-class.md).
