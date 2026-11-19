---
title: CodeRabbit
sidebar_position: 2
description: Hosted AI review for pull requests, editors, and CLI workflows, with bounded Free use and a separate public-repository benefit.
level: intermediate
language: English (works with prompts in many languages)
cost: freemium
access: Sign in with GitHub or GitLab, install CodeRabbit on selected repositories, and use bounded Free access or the public-repository benefit.
source: "https://www.coderabbit.ai/"
format: interactive
made_by: product-company
tags: [intermediate, freemium, tools, interactive, by-product-company]
maturity: established
last_checked: "2026-10-28"
---

CodeRabbit connects to GitHub or GitLab and comments on pull requests with
summaries, contextual findings, and suggested fixes. It also supports editor
and command-line review workflows.

## Access and cost

- The permanent Free plan includes pull-request summaries and bounded IDE and
  CLI review across public or private repositories.
- Open-source repositories receive rate-limited Team features without a paid
  subscription. For public repositories with fewer than ten stars, trigger a
  review from the status comment or with `@coderabbitai review`; reviews are
  not automatic there (official plan documentation checked 2026-10-28).
- Paid plans raise limits and add integrations, planning, governance, and
  enterprise deployment options.

Install the application only on repositories it needs, then confirm current
limits in the official [plan documentation](https://docs.coderabbit.ai/management/plans).
The separate [Startup Program](https://www.coderabbit.ai/startup-program) is a
selective discount on a required paid annual plan, not a free product tier or
cash grant.

## Important boundaries

Repository authorization and a supported Git workflow are required. Hosted
review, IDE or CLI limits, paid add-ons, and enterprise hosting have distinct
terms. Automated findings remain advisory and cannot establish that business
logic, security properties, or generated tests are correct.

CodeRabbit can retain organization learnings by default. Administrators can
disable retention and delete stored learnings, but features that depend on
that memory are disabled too. Review the current
[learnings controls](https://docs.coderabbit.ai/knowledge-base/learnings),
[privacy policy](https://www.coderabbit.ai/privacy-policy), and
[trust center](https://trust.coderabbit.ai/) before using sensitive code.

## Lower-risk setup

- Begin with one non-sensitive repository and least-privilege installation.
- Remember the bot reads whatever a pull request contains, including its
  configuration files. A disclosed 2025 flaw let a pull request's linter
  config run attacker-written code on CodeRabbit's own servers; it was fixed,
  and
  [Kudelski Security's CodeRabbit write-up](/landscape?q=How%20We%20Exploited%20CodeRabbit%3A%20From%20a%20Simple%20PR%20to%20RCE%20and%20Write%20Access%20on%201M%20Repositories#landscape-entry-kudelski-coderabbit-rce)
  links the vendor's response.
- Require tests, static analysis, secret scanning, and human approval before
  merge.
- Review suggested patches line by line; do not auto-apply security-sensitive
  changes.
- Revisit retained learnings when repositories or team membership change.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md)
- Skill: [AI in code review](skills/ai-assisted-code-review.md)
- Evidence: [Is Agentic Code Review Helpful?](/landscape?q=Is%20Agentic%20Code%20Review%20Helpful%3F%20Mining%20Developers%27%20Feedback%20to%20CodeRabbit%20Reviews%20in%20the%20Wild#landscape-entry-agentic-code-review-developer-feedback)
  — 31,073 of this tool's comments in public repositories, and what the
  developers who received them did next.
