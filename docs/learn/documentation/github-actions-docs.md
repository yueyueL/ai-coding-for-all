---
title: Official GitHub Actions documentation
sidebar_position: 11
description: "The official reference for GitHub's built-in automation, including workflow syntax and its security model."
level: intermediate
language: English
cost: free
access: "Read everything free at docs.github.com/en/actions with no account. Running workflows needs a free GitHub account; GitHub's billing page states Actions usage is free for public repositories on standard GitHub-hosted runners."
source: "https://docs.github.com/en/actions"
tags: [intermediate, free, documentation, reading, by-product-company]
format: reading
made_by: product-company
maturity: established
last_checked: "2026-08-27"
---

GitHub Actions runs automated jobs — tests, checks, deploys, scheduled
pings — from YAML files kept in your own repository. Its documentation is
where you find out what each key in that file means and what the job is
allowed to touch.

## Why it's here

The moment a tutorial hands you a workflow file, you own a small program
that runs on someone else's computer with access to your repository —
[keeping a published project alive](tutorials/share/keep-your-project-alive.md)
does exactly that, and
[adding a basic CI check](tutorials/share/add-a-basic-ci-check.md) builds the
smallest useful workflow against this reference. This is also where
AI-generated YAML gets checked: an assistant will happily produce a plausible
workflow with the wrong trigger or far more permission than the job needs.

## How to access it

1. Go to [docs.github.com/en/actions](https://docs.github.com/en/actions)
   — no login to read. It is split into getting started, concepts,
   how-tos, tutorials, and reference.
2. Run one before you read about them: the
   [Quickstart](https://docs.github.com/en/actions/get-started/quickstart)
   has you save a first file and explains the one path that matters —
   "you must save the workflow files in a directory called
   `.github/workflows`."
3. **Bookmark one reference page:**
   [Workflow syntax for GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).
   It documents every key you will meet — `on`, `jobs`, `runs-on`,
   `steps`, `permissions` — and opens with the definition worth keeping:
   "A workflow is a configurable automated process made up of one or more
   jobs."
4. Before accepting a workflow from an AI or a marketplace example, read
   the [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use).

## Free and affordable access

- Reading the documentation is free with no account.
- GitHub's billing page states that "GitHub Actions usage is free for
  self-hosted runners and for public repositories that use standard
  GitHub-hosted runners" — so automating a public learning project costs
  nothing.
- Private repositories draw on a monthly allowance instead. Checked
  2026-07-25, the GitHub Free row listed **2,000 minutes** per month and
  **500 MB** of artifact storage — those are the numbers that scale with your
  plan. **Cache storage does not:** the same page states "Actions cache storage
  is a separate allowance of 10 GB per repository", and its table shows the same
  10 GB on Free, Pro, Team, and Enterprise Cloud. So upgrading buys you minutes
  and artifact space, never more cache. Those figures change: read
  the [billing page](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
  rather than trusting a number in any course, including this one.

## Good to know

- **A workflow is code running with your repository's permissions.** The
  security reference is blunt: "You should therefore make sure that the
  `GITHUB_TOKEN` is granted the minimum required permissions." Set
  `permissions` explicitly instead of inheriting a default.
- Third-party actions are someone else's code executing in your
  repository. The secure-use page covers pinning them and treating
  outside contributions as untrusted input.
- **A green check only means the checks you configured passed** — not
  that the program is correct.
- GitHub reorganizes its documentation URLs fairly often, so search from
  the docs home rather than bookmarking deep links. Swapping `/en/` in a
  URL for another language code loads a translated page where one exists.

## Related

- Overview: [Official docs, standards & policy](learn/documentation/index.md)
- The rest of the platform: [GitHub Docs](./github-docs.md)
- Where the hub uses it: [keep your project alive](tutorials/share/keep-your-project-alive.md)
- The habits behind reviewing YAML: [security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes)
- Check it rather than trust it: [verify everything](handbook/practice/verify-everything.md)
