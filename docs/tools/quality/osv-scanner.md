---
title: OSV-Scanner
sidebar_position: 10
description: Google's open-source dependency scanner — one command in your own terminal checks your packages against the OSV database, with no account required.
level: intermediate
language: English
cost: free
access: "Free and open source (Apache-2.0). Install from a package manager, a signed release binary, or Go, then run it in your project folder. No account or sign-in is required — the tool talks to the public OSV database, and an offline mode lets it run with no network connection at all."
source: "https://google.github.io/osv-scanner/"
format: interactive
made_by: product-company
tags: [intermediate, free, tools, low-bandwidth, interactive, by-product-company]
maturity: established
last_checked: "2026-07-28"
---

OSV-Scanner is Google's command-line scanner for the Open Source Vulnerabilities
database — its repository describes it as a "Vulnerability scanner written in Go
which uses the data provided by https://osv.dev". It reads the dependency files
already in your project and reports which of your packages have published
advisories, and which versions fix them.

## Why it's here

Every other dependency check in this category assumes you are on a platform:
GitHub, a hosted dashboard, a signed-in account. This one assumes nothing. It is
a binary you run in your own folder, and the answer comes back in your terminal.
If you cannot use a card, cannot create yet another account, or simply do not
want your dependency list leaving your machine, this is the route that still
works. It is also the counterweight to asking an assistant "is this
package safe?" — the model is recalling; the scanner is checking your actual
resolved versions against a structured record.

## How to access it

1. Install it. The project documents Homebrew (`brew install osv-scanner`),
   Scoop and WinGet on Windows, `pacman`, `apk`, and the BSD package tools, plus
   SLSA3-compliant binaries for Linux, macOS, and Windows on the releases page.
   From source it is `go install github.com/google/osv-scanner/v2/cmd/osv-scanner@latest`,
   which the docs note requires a recent Go toolchain — they name a minimum
   version, so read the installation page rather than assuming whatever Go you
   already have will do. If that is a hurdle, take a release binary instead;
   nothing about the tool needs a Go install.
2. In your project folder, scan the source tree. The README's example is:

   ```bash
   osv-scanner scan source -r /path/to/your/dir
   ```

3. Read each result properly: which file it came from, the installed version,
   the advisory, and the fixed version.
4. Upgrade, replace, remove, or knowingly accept each finding — then scan again
   so the list is a record and not a backlog.

No account is needed at any point. The
[official GitHub Action](https://google.github.io/osv-scanner/github-action/)
adds pull-request, scheduled, and release scans if you later want the same check
in CI.

## Free and affordable access

- The scanner is Apache-2.0 licensed and the OSV data is public. There is no
  paid tier to miss out on.
- No account or email — worth stating plainly, because most of this
  category asks for all three.
- Offline mode matters on a metered or unreliable connection: the docs say the
  `--offline` flag scans "against a previously downloaded local database" and
  that "No network connection is required when using this flag". A companion
  flag downloads or refreshes that local copy when you do have bandwidth.
- In CI it only costs the runner minutes of whatever platform you run it on.

## Good to know

- Prefer a committed lockfile over a loose manifest. The lockfile names the
  versions actually installed, including transitive ones your assistant never
  mentioned.
- A known-vulnerability scanner can only find what has been published and mapped
  to a package version. A clean scan means "nothing known today", not "safe".
- It also cannot tell you a package is *junk* — unmaintained, oddly named, or
  a lookalike of the one you meant. That judgment is yours; see
  [OpenSSF Scorecard](./openssf-scorecard.md) for evidence to judge with.
- A finding may truly be unreachable in your app, but that needs evidence.
  Do not dismiss it because an assistant said the code path is "probably"
  unused.
- Upgrading to the fixed version can break behavior. Run your tests after each
  dependency change, not after all of them.
- If you use offline mode, the local database ages. Refresh it deliberately, and
  note the date when a scan is going into a decision that matters.

## Lower-risk starter configuration

- A normal scan is **non-mutating by default**, but it can send dependency
  names and versions to the public OSV API over the network. For a confidential
  project, use a previously downloaded database with `--offline`, verify the
  database date, and review generated files and network behavior. “Reads only”
  is not the same as “keeps metadata private.”
- Start with a small repository that has a committed lockfile, and save the
  first report as your baseline.
- Change one dependency at a time, run the tests, scan again, and write down why
  each finding is resolved or accepted.
- When asking for help publicly, do not paste internal package names or private
  dependency paths along with the report.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Skill: [Dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md)
- Handbook: [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Dependabot](./dependabot.md) — the same check, but it lives on GitHub and
  opens the pull request for you.
