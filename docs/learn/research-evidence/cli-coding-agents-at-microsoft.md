---
title: "CLI coding agents in a Microsoft rollout"
sidebar_position: 13
description: A four-month telemetry study of Claude Code and GitHub Copilot CLI across tens of thousands of Microsoft engineers estimates about 24% more merged pull requests among adopters.
level: intermediate
language: English
cost: free
access: "Read the abstract and full paper on arXiv without an account or payment."
source: "https://arxiv.org/abs/2607.01418"
format: reading
made_by: product-company
tags: [intermediate, free, research, reading, by-product-company, for-developers]
maturity: experimental
last_checked: "2026-07-27"
study_design: deployment-study
publication_status: preprint
study_population: "Tens of thousands of Microsoft engineers observed over a four-month early-2026 internal rollout of Claude Code and GitHub Copilot CLI."
---

Terminal agents have a whole shelf in this catalog. This is the first
large-scale evidence on what happens when an organization actually turns
them on.

## Why it's here

The evidence shelf covered agent security but not agent adoption or impact.
This study fills that lane at unusual scale, and its questions are the ones a
team lead actually asks: who adopts, who keeps using it, and does output
change?

## What it measured

Researchers at Microsoft analyzed telemetry from the company's early-2026
internal rollout of two command-line coding agents, [Claude Code](tools/terminal-agents/claude-code.md) and
[GitHub Copilot CLI](tools/terminal-agents/github-copilot-cli.md), over a four-month window — adoption, retention, how usage spread
between colleagues, and output measured as merged pull requests.

## What it found

The authors estimate adopters merged roughly 24% more pull requests than they
would have without the tools. Adoption spread through peer networks rather
than arriving evenly, and who kept using the agents tracked coding activity
rather than demographics. The paper also notes the cost side: organizational
token spend can reach millions of dollars a year.

## What it cannot tell you

This is one company studying its own deployment, by authors employed there,
covering a tool the company also sells — read it as strong internal evidence,
not neutral ground. Merged pull requests measure output, not code quality or
downstream maintenance. It was a preprint at our check, and four months
cannot show long-term effects.

## Read next

[Echoes of AI: downstream maintainability](learn/research-evidence/echoes-of-ai-maintainability.md)
covers what an output count misses, and
[Early-2025 AI on experienced maintainers](learn/research-evidence/metr-developer-productivity-rct.md)
shows a careful randomized trial pointing the other way a year earlier.

If you are deciding for a team rather than reading for the field, this study
cannot answer the question you have. Run
[the three-task comparison](handbook/grow/making-sense-of-benchmarks.md#how-to-actually-choose-a-tool)
on your own repository instead, and read
[why agent loops run up the meter](handbook/practice/what-ai-coding-costs.md#why-agents-run-up-the-meter)
for the mechanism behind a bill like the one above — it is the same loop at
any scale.
