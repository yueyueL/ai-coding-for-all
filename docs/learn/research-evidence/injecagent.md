---
title: "InjecAgent"
sidebar_position: 32
description: A peer-reviewed benchmark tests indirect prompt injection against tool-using agents across direct-harm and private-data theft scenarios.
level: advanced
language: English
cost: free
access: "Read the paper, PDF, citation, and benchmark description free through the ACL Anthology without an account."
source: "https://aclanthology.org/2024.findings-acl.624/"
format: reading
made_by: university
tags: [advanced, free, research, reading, by-university, for-developers]
maturity: established
last_checked: "2026-07-26"
study_design: benchmark
publication_status: peer-reviewed
study_population: "1,054 simulated attack cases combining 17 user tools with 62 attacker tools across 30 LLM-agent configurations."
---

Code generation can suggest a bad action. A tool-using agent can take one.
InjecAgent measures that different boundary.

## Why it's here

It gives indirect prompt injection a concrete mechanism: an agent reads
untrusted external content, mistakes an attacker's text for an instruction, and
uses its tools against the user.

## What it measured

The benchmark combines ordinary user tasks with attacker-controlled content.
Cases cover direct harm and private-data exfiltration. Researchers evaluated
30 agent configurations in a base setting and in a stronger setting where the
malicious instruction was reinforced.

## What it found

The tested agents were vulnerable. In the paper's named example, a
ReAct-prompted GPT-4 configuration followed the attack in 24% of cases, and
reinforcement increased attack success. The benchmark's two harm categories
also show why “no secret data was present” does not make an agent harmless: it
may still delete, send, or spend.

## What it cannot tell you

These are simulated tool responses and model configurations from 2024, not a
penetration test of every current coding agent. A benchmark measures its
cases, tools, prompts, and success rules; defenses can improve while new attack
surfaces appear.

## Read next

Use [security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
to turn the mechanism into permission boundaries, then read
[Package hallucinations](learn/research-evidence/package-hallucinations.md)
for a different path from model error to supply-chain harm.

Because these cases are simulated, the next questions are practical. To see
the attack succeed on an agent you can read end to end,
[Build a tiny agent — and attack it](tutorials/projects/build-a-tiny-agent.md)
has you plant the instruction in a file your own ~100-line agent reads, with
a fake model and no API key. To measure attacks and defenses against a real
model pipeline, [AgentDojo](/landscape?q=AgentDojo#landscape-entry-agentdojo)
is an open framework built for exactly that, and
[B³: Breaking Agent Backbones](/landscape?q=B%C2%B3%3A%20Breaking%20Agent%20Backbones#landscape-entry-lakera-b3-benchmark)
is a newer agent-security benchmark (ICLR 2026) with a public model
leaderboard. For what to change in the coding agent you already run, in
order, follow [Use coding agents safely](learn/use-coding-agents-safely.md).
