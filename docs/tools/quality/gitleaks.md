---
title: Gitleaks
sidebar_position: 7
description: "MIT command-line secret scanner for files, streams and Git history; feature complete, with future releases limited to security patches."
level: intermediate
language: English
cost: free
cost_source: "https://github.com/gitleaks/gitleaks/blob/master/LICENSE"
access: "Install the MIT-licensed CLI from a current release, Homebrew, Docker, or source and scan locally with no Gitleaks account. The optional Gitleaks Action is a separately licensed product: personal repositories need no Action key, organization repositories require one, and the current README advertises a free key while the EULA also permits paid tiers. GitHub runner minutes and artifacts remain separate."
source: "https://github.com/gitleaks/gitleaks"
format: interactive
made_by: open-project
tags: [intermediate, free, tools, interactive, by-open-project]
maturity: established
access_region: "Public CLI source has no project-specific country or institution gate; GitHub, package registries, container registries, the Action licence service, export controls, and organizational policy can vary by region."
access_region_source: "https://github.com/gitleaks/gitleaks"
access_status: open
access_account: none
access_account_source: "https://github.com/gitleaks/gitleaks"
last_checked: "2026-11-11"
---

Gitleaks scans Git history, directories, files, and standard input for patterns
that resemble API keys, passwords, tokens, and other secrets. It is a useful
defense against committing credentials, especially when generated examples or
copied configuration include realistic-looking keys.

It is a safety net, not proof that a repository is clean. Pattern and entropy
rules can miss real secrets and flag harmless strings. Rotate a real exposed
credential immediately; deleting a file or rewriting history does not revoke
the credential.

## Access and cost

The command-line scanner is MIT-licensed and requires no Gitleaks service
account or application. Install a current release, Homebrew
package, official container, or source build, then run it on infrastructure you
control.

The optional **Gitleaks Action is different software under a separate EULA**.
Its current README says personal repositories need no Action licence key and
organization repositories require one. It advertises a no-cost organization
key request, while the EULA also defines paid licence tiers and restrictions.
Do not generalize the CLI's MIT licence to the Action.

GitHub Actions runner minutes, repository access, artifacts, retention, and
organization policies are GitHub services. They are not compute or storage
granted by the CLI, and they can have their own limits and billing.

## Run the CLI

Install a pinned current version, then choose the scan mode deliberately:

```bash
gitleaks git --redact
gitleaks dir --redact ./path/to/source
```

`gitleaks git` examines repository history reachable in the local clone;
shallow checkouts can omit older commits. `gitleaks dir` scans current files,
and stdin supports generated or piped content. Pre-commit integration can catch
a candidate before it is committed.

The latest stable tag checked was `v8.30.1`. The maintainer describes Gitleaks
as feature complete, with future releases focused on security patches while
new feature work moves to
[Betterleaks](/landscape?q=Betterleaks#landscape-entry-betterleaks). Pin and
verify the current release rather
than assuming an old binary has current rules or fixes.

## Detection limits

Default rules are a starting point. Coverage changes with configuration,
allowlists, custom rules, baselines, encodings, archive handling, recursive
decoding, Git history depth, generated files, and the credential format. A
successful scan does not certify that a repository has no secrets.

Review each finding in context. False positives may belong in a narrow,
documented allowlist or baseline. A true positive requires rotation at the
provider, investigation of access logs and downstream exposure, and careful
history remediation where appropriate.

## Reports and sensitive data

Gitleaks can emit JSON, CSV, JUnit, SARIF, and custom template reports. Console
redaction is not permission to publish every report: structured reports and
templates can include matched content, rule identifiers, file paths, commit
metadata, fingerprints, and other sensitive context.

Protect CI artifacts, avoid logging raw credentials, restrict report access,
and delete sensitive outputs under the surrounding platform's retention rules.
The Action documentation says its scan runs inside GitHub Actions and sends
licence-validation data for organization use; repository code remains within
the GitHub workflow. That statement applies to the documented Action path, not
to every third-party wrapper or upload destination.

## Security and support

The security policy supports only the latest release and uses GitHub private
vulnerability reporting. It publishes no bounty, backport schedule, commercial
support SLA, or guarantee that every disclosure receives a particular outcome.

Public issues, discussions, configuration examples, and contributions provide
self-directed community help. They are not an enrolled course, assigned mentor,
credential, academic credit, stipend, or employment path.

## Lower-risk workflow

- Pin a current CLI version and record the rules and configuration used.
- Scan a full clone when history matters; do not mistake a shallow checkout for
  complete history.
- Use redaction for logs and protect every structured report as potentially
  sensitive.
- Verify findings, rotate true credentials, and investigate provider logs.
- Add pre-commit and CI checks only after testing exclusions and failure modes.
- Treat the Gitleaks Action licence, GitHub runner allowance, and CLI licence as
  three separate boundaries.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Semgrep](./semgrep.md) — a code-pattern scanner beside this secret scanner.
- [Protect an API key](tutorials/basics/protect-an-api-key.md) — practise
  keeping the next key out of Git, with a fake one.
- [TruffleHog](/landscape?q=TruffleHog#landscape-entry-trufflehog) — the
  question after a finding: whether that credential still works. Checking
  contacts the credential's provider.
