---
title: CodeQL
sidebar_position: 9
description: GitHub's semantic code-analysis engine — it queries your code like a database to find injection and data-flow bugs, and it is free on public repositories.
level: intermediate
language: English
cost: free-tier
access: "Free to use on public repositories on GitHub.com — GitHub's docs state that a repository qualifies for code scanning default setup if GitHub Actions is enabled and it 'is publicly visible, or GitHub Code Security is enabled'. Private repositories need a GitHub Code Security license. The standalone CodeQL CLI is also free to use on public repositories."
source: "https://codeql.github.com/"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
last_checked: "2026-09-20"
---

CodeQL is described by GitHub as "the code analysis engine developed by GitHub
to automate security checks". Instead of searching your files for suspicious
text, it converts your codebase into a database and runs queries over it, so it
can follow a value from where it enters your program to where it is used.

## Why it's here

Professional security analysis is normally something you buy. On a public
repository this one is free, and it catches a class of bug that AI-assisted
code produces often: something that passes your tests, reads fine, and still
lets untrusted input reach a database query, a file path, or a shell command.
Reading a diff catches the mistakes you thought to look for; a data-flow engine
catches the path you did not trace.

## How to access it

1. Push the project to GitHub. Code scanning default setup needs GitHub Actions
   enabled, and the repository must be publicly visible (or covered by a
   GitHub Code Security license).
2. Open **Settings**, then **Advanced Security** under "Security and quality"
   in the sidebar. Under "Code Security", choose **Set up** next to "CodeQL
   analysis" and pick **Default**.
3. Review the languages it selected, then **Enable CodeQL** to run the first
   scan.
4. Read the first batch of alerts before you make the check a merge gate.
   Findings land on the Security tab and, for pull requests, on the diff.

Advanced setup adds a workflow file instead, which you need when a compiled
project has custom build steps. The
[CodeQL CLI](https://docs.github.com/en/code-security/codeql-cli/getting-started-with-the-codeql-cli/about-the-codeql-cli)
runs the same analysis locally or in another CI system.

## Free and affordable access

- GitHub's CodeQL site states plainly: "CodeQL is free for research and open
  source." The CLI documentation adds that "The CodeQL CLI is free to use on
  public repositories."
- Private repositories need a GitHub Code Security license: GitHub's code
  scanning overview says "If you want to use code scanning on private
  repositories, you need a GitHub Code Security license." That license is an
  organization- and enterprise-level purchase — GitHub's Advanced Security
  billing docs state "You need to **pay** to use Advanced Security features in
  **private repositories** on GitHub.com" and count usage against committers who
  hold "a GitHub Team or GitHub Enterprise license with your organization or
  enterprise". If your private practice repository sits under your personal
  account, do not go hunting for the button: make a small public repository to
  learn on, or use [Semgrep](./semgrep.md), which runs on private code without a
  license.
- Scans run as GitHub Actions workflows. On public repositories with standard
  runners GitHub does not bill those minutes; private repositories draw on the
  account's monthly allowance.
- Using CodeQL outside those terms — commercial or proprietary automated
  analysis — is a sales conversation, not a free route. Read the CodeQL terms
  before wiring it into anything closed-source.

## Good to know

- **It is not a substitute for reading your own diff.** CodeQL answers "does
  untrusted data reach a dangerous place along a path I have a query for". It
  has no opinion on whether the feature is correct, whether the AI invented an
  API, or whether the change belongs in your project at all.
- Language coverage is finite. GitHub's supported list is C/C++, C#, Go,
  Java/Kotlin, JavaScript/TypeScript, Python, Ruby, Rust, Swift, and GitHub
  Actions workflows, and the docs say CodeQL "does **not** support languages
  that are not listed above", naming PHP and Scala as examples. If your project
  is not on that list, this tool is simply not for you yet.
- A result is a lead with evidence attached, not a verdict. Follow the reported
  path — source, sink, and the steps between — before you change anything.
- Dismiss false positives with a written reason. Silent dismissal destroys the
  only record of why the alert was judged harmless.
- An AI-written "fix" for a CodeQL alert can move the problem rather than
  remove it, or simply break the pattern the query recognizes. Confirm the path
  is actually gone, and add a test. Do not hand it back for another round
  unchecked either: in
  [one controlled experiment](learn/research-evidence/security-degradation-iterative-generation.md),
  repeated rounds of model "improvement" added critical vulnerabilities.
- No findings does not mean no vulnerabilities. It means no findings from the
  queries that ran, on the languages that were analyzed.

## Lower-risk starter configuration

- Start on a small public practice repository with default setup — nothing to
  install, nothing to pay, and a real alert list to learn from.
- Work one high-confidence alert all the way through: read the source, the
  sink, and the path, then fix it yourself and confirm the alert closes.
- Keep running your normal tests. Security analysis and functional testing miss
  different things.
- Require human review before merging any automated security fix, yours or an
  assistant's.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Skill: [AI in code review](skills/ai-assisted-code-review.md)
- Handbook: [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Semgrep](./semgrep.md) — pattern rules you can read and edit, and it runs on
  private code without a license.
