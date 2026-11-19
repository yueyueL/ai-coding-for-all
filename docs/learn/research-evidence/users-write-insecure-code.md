---
title: "Do Users Write More Insecure Code with AI Assistants?"
sidebar_position: 30
description: A peer-reviewed user study found less-secure solutions and greater confidence among participants given an early AI code assistant.
level: advanced
language: English
cost: free
access: "Read the complete author manuscript on arXiv without an account; the DOI links to the peer-reviewed ACM CCS 2023 record."
source: "https://doi.org/10.1145/3576915.3623157"
format: reading
made_by: university
tags: [advanced, free, research, reading, by-university, for-developers]
maturity: established
last_checked: "2026-07-26"
study_design: randomized-trial
publication_status: peer-reviewed
study_population: "47 analyzed participants completing five security-relevant programming tasks across several languages."
---

This is one half of the best-known disagreement about AI assistance and secure
code.

## Why it's here

It measures both the security of submitted code and what participants believed
about that security. The confidence gap is directly relevant to learners who
cannot yet recognize a plausible vulnerability.

## What it measured

Participants completed security-relevant programming tasks with or without an
assistant based on `codex-davinci-002`. Researchers evaluated solution
security, surveyed confidence and trust, and analyzed prompting behavior. The
[free full manuscript](https://arxiv.org/abs/2211.03622) includes the tasks
and apparatus.

## What it found

Participants with assistant access produced significantly less-secure code and
were more likely to believe their solutions were secure. Secure solutions were
associated with lower trust and more active engagement, but that behavioral
relationship is observational inside the experiment rather than a separately
randomized treatment.

## What it cannot tell you

The assistant and model are from 2022, the analyzed sample is small, and five
tasks cannot represent production security. The result establishes harm in
this setting, not a fixed vulnerability rate for current tools or every
language.

## Read next

Read [Lost at C](learn/research-evidence/lost-at-c.md), which found a smaller
effect in a different task, before forming a conclusion. Then practice
[reviewing AI code like a stranger's code](handbook/practice/security-basics-for-ai-coding.md#review-ai-code-like-a-strangers-code),
and the [six reflexes](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes)
around it — habits that do not depend on either average being universal.
