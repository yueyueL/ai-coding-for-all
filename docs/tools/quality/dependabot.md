---
title: Dependabot
sidebar_position: 8
description: GitHub's repository service for dependency alerts and automated security or version-update pull requests.
level: newcomer
language: English
cost: free-tier
cost_source: "https://docs.github.com/en/get-started/learning-about-github/githubs-plans"
access: "Use a GitHub account and a repository with a supported manifest or lockfile. An administrator or owner enables the dependency graph, alerts and security updates; version updates use .github/dependabot.yml. Base Dependabot features are included on GitHub Free without a separate purchase or card, while some organization and private-repository security capabilities depend on plan."
source: "https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain"
format: interactive
made_by: product-company
tags: [newcomer, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "Provider-supported jurisdictions subject to GitHub account and trade-control terms"
access_region_source: "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service"
access_status: open
access_account: free
access_account_source: "https://docs.github.com/en/get-started/learning-about-github/githubs-plans"
last_checked: "2026-11-11"
---

Dependabot is GitHub's built-in dependency service. It can alert when a
supported dependency matches a GitHub-reviewed advisory and can open security
or routine version-update pull requests.

## Why it's here

AI-assisted projects can accumulate packages faster than a beginner can review
them. Dependabot supplies a useful watchlist and an ordinary pull-request
workflow, while leaving the developer responsible for tests, compatibility and
the broader supply chain.

## Three related features

| Feature | What it does |
| --- | --- |
| Dependabot alerts | Reports supported dependencies that match GitHub-reviewed advisories. |
| Dependabot security updates | Opens pull requests for dependencies with known vulnerabilities. |
| Dependabot version updates | Opens scheduled pull requests for routine dependency updates. |

These are not proof that a repository is secure. Silence can mean an unsupported
ecosystem, missing dependency graph, non-default branch, archived repository or
advisory gap.

## How to access it

1. Put a supported manifest or lockfile in the repository and commit the exact
   versions actually used.
2. A repository administrator or organization owner enables the dependency
   graph, alerts and security updates in the repository security settings.
3. Add a
   [`.github/dependabot.yml`](https://docs.github.com/en/code-security/tutorials/secure-your-dependencies/dependabot-quickstart)
   for scheduled version updates, naming the package ecosystem, directory and
   cadence.
4. Review one pull request at a time, read release notes and run the real test
   suite before merging.

The base GitHub Free route needs an account but no separate purchase or payment
card. Some organization-level and private-repository security features depend
on the owner's plan, so inspect the actual repository settings.

## Limits that matter

- Alerts use the dependency graph on the default branch and GitHub-reviewed
  advisories. Archived repositories are not scanned, and unsupported dependency
  references can be missed.
- Dependabot can propose an update; it cannot establish that the new version is
  compatible or that the vulnerable code path was reachable.
- Pull requests can trigger GitHub Actions. Public repositories and
  self-hosted runners have different billing from private hosted-runner use.
- A flood of update pull requests without tests creates work rather than
  confidence. Start with alerts, then security updates, then routine updates.

## Private registries and agent boundaries

Private registry credentials belong in encrypted Dependabot secrets, never in
the YAML file. The
[private-registry guide](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/configure-access-to-private-registries)
explains that external code execution is restricted when registries are
configured. Enabling insecure external execution can expose those credentials.

GitHub can also offer separate AI-assisted alert-assignment or remediation
flows. Those agents are not the base Dependabot service and retain their own
plan, permission, data and review boundaries. A generated draft pull request
still needs human review and tests.

## Lower-risk starter configuration

- Enable alerts and inspect what the dependency graph actually sees.
- Add security updates after one test command works reliably.
- Add scheduled version updates last, with a low pull-request limit.
- Keep registry secrets scoped narrowly and rotate them after any suspected
  exposure.
- Treat every update as untrusted code until tests and review say otherwise.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Skill: [Dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md)
- [OSV-Scanner](./osv-scanner.md) — a local alternative that does not require a GitHub account
