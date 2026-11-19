---
title: "Echoes of AI: downstream maintainability"
sidebar_position: 12
description: A two-phase experiment separates initial AI-assisted coding from the next developer's manual maintenance work and finds small, uncertain downstream effects.
level: advanced
language: English
cost: free
access: "Read the complete open-access journal article, method, tables, and appendices on Springer Nature without an account."
source: "https://link.springer.com/article/10.1007/s10664-026-10889-1"
format: reading
made_by: university
tags: [advanced, free, research, reading, by-university, for-developers]
maturity: established
last_checked: "2026-07-26"
study_design: randomized-trial
publication_status: peer-reviewed
study_population: "151 participants, 95% professional developers, across an initial Java task and a separate manual-evolution task."
---

Most AI-coding studies stop when the first task ends. This one hands the code
to another developer.

## Why it's here

Software is maintained far longer than it is first written. The design asks
whether an initial AI-assisted speed gain becomes help, debt, or neither for
the next person.

## What it measured

In phase one, developers added a feature to a Java web application with or
without their preferred AI assistant. In phase two, different developers,
working without AI, were randomly assigned to evolve those solutions. The
study measured time, perceived productivity, CodeHealth, test coverage, and
specific code smells.

## What it found

AI-assisted developers finished the first task faster. For the later
maintenance task, the evidence did not establish a clear time or test-coverage
difference. Downstream CodeHealth effects were small, and experience with both
AI and Java mattered. Some code-smell categories moved in opposite directions,
which is more honest than a single “quality” score.

## What it cannot tell you

The valid-solution counts were much smaller than the 449 people initially
screened, limiting statistical power. Participants worked remotely on one Java
application, mostly with assistant and chat tools rather than fully autonomous
agents. “Maintainability” here means one later feature task, not years of
production change.

## Read next

Use the [enterprise experiments](learn/research-evidence/enterprise-copilot-field-experiments.md)
for initial throughput and
[verify everything](handbook/practice/verify-everything.md) for the engineering
controls that remain necessary when the average effect is uncertain.
