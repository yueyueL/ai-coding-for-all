---
title: Qodo
sidebar_position: 3
description: Hosted AI review and governance for pull requests, IDEs, and CLI workflows, with separate open-source and ambassador programs.
level: intermediate
language: English (works with prompts in many languages)
cost: paid
paid_reference: true
cost_source: "https://www.qodo.ai/pricing/"
access: Create a Qodo account and connect an authorized repository; commercial hosted access is trial or paid, with separate open-source and self-hosted routes.
source: "https://www.qodo.ai/"
format: interactive
made_by: product-company
tags: [intermediate, paid, tools, interactive, by-product-company]
maturity: established
last_checked: "2026-10-28"
---

Qodo reviews code changes across pull requests, editors, and command-line
workflows. It can apply repository context and review standards, suggest tests,
and help teams govern automated review.

## Why a paid reference is included

Qodo is a comparison point for repository-wide AI review and governance.
Its ordinary hosted product requires payment after the trial; the open-source
program has its own qualification rules.

**Free alternative:** [CodeRabbit](tools/quality/coderabbit.md) offers a
permanent, bounded Free plan and a separate public-repository benefit. A free
[human review checklist](skills/ai-assisted-code-review.md) can also help you
review a diff before connecting a hosted service.

## Access and cost

- Commercial hosted access starts with a 14-day, no-card trial and then
  requires a paid plan. Reviews pause when the trial ends. The
  [pricing FAQ](https://www.qodo.ai/pricing/) explicitly says there is no
  permanent free tier (checked 2026-10-28).
- Qualified public open-source projects can use the separate
  [Qodo for Open Source route](opportunities/memberships/index.md#shelf-entry-qodo-for-open-source).
- [PR-Agent](/landscape?q=PR-Agent#landscape-entry-pr-agent-community), the
  open-source reviewer Qodo donated to its community, can be self-hosted, but
  users provide the infrastructure, model credentials, and provider budget.
  Its [repository](https://github.com/The-PR-Agent/pr-agent) says it is
  distinct from Qodo's own review product, and that Qodo Merge was rebranded
  into Qodo (checked 2026-10-22).

See the current [plans](https://www.qodo.ai/pricing/) and
[documentation](https://docs.qodo.ai/) before connecting a repository.

## What it does—and does not include

Qodo supplies contextual pull-request feedback, review standards, IDE and CLI
workflows, and enterprise governance. Its Academy is a public learning library,
not a published credential route. The separate
[Super Qodoer Ambassador Program](https://www.qodo.ai/community/super-qodoer/)
is represented independently in the landscape.

Hosted use needs an account, a supported Git host, and repository permission.
Qodo's current trust material says submitted code is discarded and not used to
train models, but account data, subprocessors, and optional model providers
remain governed by their respective terms.

## Use it safely

- Start with a non-sensitive repository and grant only the repositories needed.
- Treat review comments and generated tests as evidence to inspect, not a merge
  decision.
- Keep required human review, tests, static analysis, and secret scanning in the
  branch-protection workflow.
- Recheck the [trust center](https://trust.qodo.ai/) and
  [privacy policy](https://www.qodo.ai/privacy-policy/) for the deployment you
  intend to use.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md)
- Skill: [AI in code review](skills/ai-assisted-code-review.md)
