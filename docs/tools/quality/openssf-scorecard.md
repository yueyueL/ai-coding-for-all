---
title: OpenSSF Scorecard
sidebar_position: 11
description: Free automated checks that report security-practice signals for open-source dependencies during assessment and review.
level: intermediate
language: English
cost: free
access: "Free and open source (Apache-2.0), run by the Open Source Security Foundation. Look up a public repository in the web viewer, run the command-line tool yourself, or add the official GitHub Action to a project you maintain. No payment; the CLI wants a GitHub token in an environment variable so it is not rate-limited, and the project suggests the public_repo scope."
source: "https://scorecard.dev/"
format: interactive
made_by: nonprofit
tags: [intermediate, free, tools, interactive, by-nonprofit]
maturity: established
last_checked: "2026-09-20"
---

OpenSSF Scorecard "assesses open source projects for security risks through a
series of automated checks", in the project's own words. Each check looks for
one observable practice — is there code review, is the release signed, does the
CI workflow hand out more permission than it needs — and reports a score out of
ten with a risk level, plus an aggregate score for the project.

## Why it's here

Installing a package is a trust decision dressed up as a command. When an
assistant suggests a dependency you have never heard of, the useful question is
not "does it work" but "who maintains this, do they review changes, and what
happens to my build if they stop". Scorecard answers a chunk of that
automatically and shows its evidence, which is more than you get from asking a
model — and far more than you get from the download count.

## What the checks actually mean

A sample, in the project's own descriptions:

| Check | What it determines |
| --- | --- |
| Maintained | "whether the project is actively maintained" |
| Code-Review | "whether the project requires human code review before pull requests are merged" |
| Branch-Protection | "whether a project's default and release branches are protected" |
| Dangerous-Workflow | "whether the project's GitHub Action workflows has dangerous code patterns" |
| Token-Permissions | "whether the project's automated workflows tokens follow the principle of least privilege" |
| Vulnerabilities | "whether the project has open, unfixed vulnerabilities in its own codebase or its dependencies" |
| Security-Policy | "if the project has published a security policy" |
| Signed-Releases | "if the project cryptographically signs release artifacts" |

There are roughly a dozen more, and the
[checks documentation](https://github.com/ossf/scorecard/blob/main/docs/checks.md)
explains the risk each one is standing in for.

## How to access it

1. Fastest: open the web viewer at
   `scorecard.dev/viewer/?uri=github.com/<owner>/<repo>` for any public
   repository — nothing to install. [scorecard.dev](https://scorecard.dev/)
   itself links only the CLI and the Action, so go to that viewer address
   directly (checked 2026-09-20).
2. Or run the CLI against any repository. The
   [project README](https://github.com/ossf/scorecard) shows the invocation and
   the token setup; the shape is
   `scorecard --repo=github.com/ossf/scorecard`. Set a GitHub token in an
   environment variable first — the README accepts `GITHUB_AUTH_TOKEN`,
   `GITHUB_TOKEN`, `GH_AUTH_TOKEN`, or `GH_TOKEN` — otherwise GitHub's API rate
   limit will stop it.
3. Or add the official GitHub Action to a project you maintain, so the checks
   rerun as the project changes.

Then open the individual checks and read the reasons. The number is the least
informative part of the page.

## Free and affordable access

- The viewer, CLI, and GitHub Action are free and open source under Apache-2.0.
  There is no paid tier.
- The CLI needs a GitHub token only to avoid API rate limits, not to pay for
  anything. Follow the project's own instruction rather than ours: the README
  says to "Create a classic GitHub personal access token" and adds, "When
  creating the personal access token, we suggest you choose the `public_repo`
  scope." A bare no-scope token will get you further than none, but if checks
  start failing or rate-limiting, that scope is the first thing to fix.
- Running the Action uses GitHub Actions minutes under the usual rules — not
  billed on public repositories with standard runners.

## Good to know

- **A score is a signal, not a verdict.** The project says this itself in its
  [repository README](https://github.com/ossf/scorecard): an aggregate score
  "tells you nothing about what individual behaviors a repository is or is not
  doing". Two projects on the same number can be strong and weak in completely
  different places.
- Some checks do not fit small projects. A one-maintainer library cannot
  "require human code review before pull requests are merged" in any meaningful
  sense, and scoring it down for that tells you nothing you did not know.
- Weight the checks by how you are using the package. For something that runs
  in your build pipeline, the workflow and release checks matter most; for a
  small runtime helper, maintenance and known vulnerabilities matter more.
- Results can be stale relative to the current commit. Record the commit and
  the date when the decision matters.
- A high score does not mean the code has no vulnerabilities. Pair it with a
  known-advisory scan ([OSV-Scanner](./osv-scanner.md)), a look at the license,
  and the plainest question of all: do I need this dependency?

## Lower-risk starter configuration

- Pick one package your assistant added to a practice project and put it
  through the whole loop: repository, last release date, license, Scorecard
  evidence, advisory scan, and one sentence on why the package is necessary.
- Compare that against deleting it and writing the ten lines yourself. Often
  the answer is that you do not need it.
- Do this before you install, not after — a dependency is far easier to decline
  than to remove. The point is that you can then say *why* you trust it.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Skill: [Dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md)
- Handbook: [Whose code is it?](handbook/practice/whose-code-is-it-licensing-and-attribution.md)
- [OSV-Scanner](./osv-scanner.md) — known advisories in your own dependency
  files, the other half of the same decision.
