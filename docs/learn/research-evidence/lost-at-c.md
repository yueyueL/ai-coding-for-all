---
title: "Lost at C"
sidebar_position: 31
description: A peer-reviewed user study found only a small security effect when students used an early code assistant for one low-level C programming task.
level: advanced
language: English
cost: free
access: "Read the paper, appendix, slides, and presentation video free on the USENIX page without an account."
source: "https://www.usenix.org/conference/usenixsecurity23/presentation/sandoval"
format: reading
made_by: university
tags: [advanced, free, research, reading, by-university, for-developers]
maturity: established
last_checked: "2026-07-26"
study_design: randomized-trial
publication_status: peer-reviewed
study_population: "58 student programmers implementing a linked shopping-list structure in C."
---

This study belongs beside—not underneath—the paper that found worse security.

## Why it's here

Two competent experiments can disagree because they ask different narrow
questions. Keeping this counter-result visible prevents the catalog from
turning a real warning into a universal statistic.

## What it measured

Student programmers implemented a singly linked shopping list in C with or
without an assistant based on OpenAI Codex. The researchers measured critical
security bugs and documented the participants' interaction with the tool.

## What it found

AI-assisted participants produced critical security bugs at a rate no more
than 10% above the control group. In this low-level C task, the authors
interpreted the security impact as small. The open USENIX record includes the
paper, appendix, slides, and talk, so the result can be inspected beyond its
abstract.

## What it cannot tell you

“No large difference here” does not prove AI-generated code is safe. The study
uses one data-structure task, students, C, and an early model. Its outcome and
task differ from the multi-language security problems in the Perry study, so
neither experiment cancels the other.

## Read next

Read [Do Users Write More Insecure Code?](learn/research-evidence/users-write-insecure-code.md)
and compare task, population, and outcome line by line. For current practice,
use [review AI code like a stranger's code](handbook/practice/security-basics-for-ai-coding.md#review-ai-code-like-a-strangers-code),
which adds a check that fails differently from the model.
