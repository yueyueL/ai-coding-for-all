---
title: GitHub Codespaces free tier
sidebar_position: 4
description: "Browser-accessible cloud development environments with a personal monthly allowance and a hard stop when no payment method is on file."
level: newcomer
language: English
cost: free-tier
cost_source: "https://docs.github.com/en/billing/concepts/product-billing/github-codespaces"
access: "A GitHub Free personal account includes a monthly Codespaces allowance. Without a valid payment method, usage is blocked when the included quota ends. Organization accounts receive no included allowance, and billing ownership depends on the repository."
source: "https://docs.github.com/en/billing/concepts/product-billing/github-codespaces"
tags: [newcomer, free-tier, tools, low-bandwidth, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Provider-supported jurisdictions subject to GitHub account and trade-control terms"
access_region_source: "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://docs.github.com/en/billing/concepts/product-billing/github-codespaces"
last_checked: "2026-08-10"
---

GitHub Codespaces provides a development VM with an editor, terminal and
repository checkout in a browser or local editor. It can make a modern
toolchain usable from a modest device, but compute, storage and repository
ownership all affect the monthly allowance.

## Why it's here

The personal-account allowance is a genuine included cloud-development route.
It is useful for learning, short projects and reproducing a repository without
installing its toolchain locally. It is not a general free server or research
compute grant.

## How to access it

1. Sign in to a personal GitHub account and open a repository you may use.
2. Choose **Code → Codespaces → Create codespace**.
3. Check the machine core count and who will pay before starting. An
   organization repository or approved fork can make the organization the
   billing owner, and organization accounts have no included personal quota.
4. Stop the environment when idle and delete it when finished. Stopped time
   does not consume compute, but storage continues while the codespace exists.

## Included use and payment behavior

The current [billing documentation](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces)
lists these monthly personal allowances:

| Personal plan | Core-hours | Storage |
| --- | ---: | ---: |
| GitHub Free | 120 | 15 GB-month |
| GitHub Pro | 180 | 20 GB-month |

A two-core machine uses two core-hours per clock hour, so 120 core-hours is
about 60 hours on the smallest two-core configuration. Larger machines consume
the allowance faster.

GitHub explicitly says that when no valid payment method is on file, Codespaces
is blocked after the included quota is exhausted. The allowance resets with the
next billing month. Adding a payment method and a nonzero budget can enable
charged use; budgets and alerts must be configured deliberately.

If quota blocks an active environment, use the documented export route to push
changes to a branch. Do not leave important work only in a codespace filesystem.

## Storage and lifecycle

- Storage accrues while a codespace exists, including while stopped. Prebuilds
  also use storage.
- Deleting an environment stops future storage accrual but does not erase usage
  already recorded for the billing month.
- The default idle timeout stops a quiet codespace; it does not delete it.
- Inactive codespaces can be automatically deleted, with a default retention
  period that the user or organization can change within current limits.
- Commit and push often. Automatic deletion and quota recovery are not backups.

## Security boundaries

Each codespace runs in its own VM and network, but repository configuration is
still code. A dev container can install packages and execute lifecycle commands
such as a post-create hook. Review unfamiliar repositories and configuration
before creating the environment.

Forwarded ports can be private, organization-visible or public. A public port
is reachable without GitHub authentication, so do not expose an admin panel,
database or secret-bearing debug server. Codespaces secrets become environment
variables and must be scoped and rotated like any other credential.

Extensions, dotfiles, copied tokens and outbound network access create further
boundaries. Use least privilege, repository protections and a disposable branch
for untrusted work.

## Region and data

GitHub publishes service regions and chooses capacity according to the current
service; it does not promise blanket worldwide availability. Account terms,
trade controls, repository policy and organization settings still apply.

The service processes repository code, files, environment usage and account
metadata. VS Code and extensions can add their own telemetry. Review GitHub's
privacy statement and editor telemetry settings before using confidential or
regulated material.

## Related

- [GitHub Student Developer Pack](opportunities/students/github-student-developer-pack.md)
- [Google Colab](./google-colab.md) — a notebook-shaped alternative
- [Preserve and compare a working version](tutorials/basics/your-first-git-commit.md)
