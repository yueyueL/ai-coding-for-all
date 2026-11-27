---
title: "Security degradation in iterative AI code generation"
sidebar_position: 34
description: A controlled 400-sample experiment finds critical vulnerabilities rise 37.6% after five rounds of asking an LLM to improve its own code.
level: intermediate
language: English
cost: free
access: "Read the abstract and full paper on arXiv without an account or payment."
source: "https://arxiv.org/abs/2506.11022"
format: reading
made_by: university
tags: [intermediate, free, research, reading, by-university, for-developers]
maturity: established
last_checked: "2026-07-27"
study_design: benchmark
publication_status: peer-reviewed
study_population: "400 code samples refined through up to 40 rounds of LLM feedback under four prompting strategies."
---

"Ask the AI to improve it again" feels safer with every round. This
experiment measured the opposite.

## Why it's here

This site already teaches
[refreshing a stale context](skills/prompting-and-context.md#refresh-a-stale-context)
as a working habit, triggered by symptoms you can see: replies that circle,
contradict earlier facts, or revive rejected approaches. This study measures a
cost the conversation never shows you — security getting worse as the rounds
pile up — so refinement loops can compound problems instead of fixing them
while every reply still looks reasonable.

## What it measured

The researchers ran 400 code samples through up to 40 rounds of LLM
"improvements" under four different prompting strategies, tracking how
security vulnerabilities appeared, persisted, and accumulated across rounds.
The paper's header states it was peer-reviewed and accepted at IEEE ISTAS
2025; the authors are at the University of San Francisco, the Vector
Institute, and the University of Massachusetts Boston.

## What it found

Critical vulnerabilities increased 37.6% after just five iterations, and the
failure patterns differed by prompting strategy — the abstract's own
conclusion is that iterative refinement does not reliably improve security
and that human validation between rounds is essential.

## What it cannot tell you

No human developers were in the loop: this measures the model-feedback cycle
itself, not a real team's practice around it. Results come from 2025-era
models, so magnitudes may shift even where the mechanism persists, and
vulnerability counts inherit the blind spots of the scanners that produced
them.

## Read next

[Do Users Write More Insecure Code with AI Assistants?](learn/research-evidence/users-write-insecure-code.md)
is the human-subjects version of the same worry, and
[Package hallucinations in code-generating LLMs](learn/research-evidence/package-hallucinations.md)
covers a different route from generated code to real exposure.

For the self-review habit this result qualifies,
[review AI code like a stranger's code](handbook/practice/security-basics-for-ai-coding.md#review-ai-code-like-a-strangers-code)
says where asking the AI to review its own code stops being enough, and
[Using AI in code review](skills/ai-assisted-code-review.md) is the drill for
treating each AI review as a lead you confirm against the code, not a
verdict — the human validation between rounds that the authors call
essential.
