---
title: Dependency and supply-chain safety
sidebar_position: 16
description: "Deciding what code you let into a project: check the package is real, let a release age, commit the lockfile, and know what a scanner cannot see."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-09-20"
---

An AI names a [package](start-here/glossary.md#package) with exactly the
same confidence whether it is the library everyone uses, an abandoned
experiment, a misspelling, or a plausible string that has never existed. And installing is not reading —
it is *running* someone else's code on your machine and then shipping it
to whoever uses your project. This skill is the decision you make in the
seconds before that happens. The
[security basics chapter](handbook/practice/security-basics-for-ai-coding.md)
explains why attackers aim at this exact moment; this page drills the
check itself.

An MCP server your agent connects to is a dependency you run too, with
whatever access you give it, so the same check applies before you add one
([MCP servers: evidence and caveats](tools/mcp-servers/index.md#evidence-and-important-caveats)).

## The core moves

- **Ask whether you need a package at all.** A dependency is not free:
  it brings its own dependencies, its own update work, its own
  maintainers, and its own future compromise. Before you accept one, ask
  the AI what the language or platform already does here. A ten-line
  standard-library answer beats a framework you have to keep alive.
- **Verify the exact package on the registry's own page.** Not the link
  in the chat, not the top search result — the registry. Four questions,
  about a minute: does this exact spelling exist; who published it and
  when was it last published; does the repository link go where you
  expect; what license does it carry? Read those fields skeptically.
  [PyPI](https://pypi.org/), for instance, marks only what it can
  actually confirm: its
  [project metadata docs](https://docs.pypi.org/project_metadata/) say a
  project page's links are split into "verified and unverified subgroups",
  that verification "only attests that the URL is under control of the PyPI
  package owner at the time of verification, and does not imply any
  additional safety about that URL or any other relationship to the project
  in question", and that it "occurs when release files are uploaded and is
  not repeated afterwards" (checked 2026-09-20). The rest — the license and
  author lines included — is what the uploader typed.
- **Read the install command before you paste it.** On npm, installing
  runs the package's lifecycle scripts — `preinstall`, `install`,
  `postinstall`, `prepare` — so a package can execute code before you
  have written one line that uses it. npm's
  [`ignore-scripts` setting](https://docs.npmjs.com/cli/v11/using-npm/config)
  turns that off, and its documented default is `false`: by default,
  those scripts run. Treat an install command the way you treat any
  other command an AI hands you — if you cannot say what it does, it
  does not run.
- **Install from the manifest, and commit the lockfile.** npm's docs for
  [`package-lock.json`](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json)
  describe it as describing "the exact tree that was generated, such
  that subsequent installs are able to generate identical trees", and
  say plainly that it "is intended to be committed into source
  repositories." A frozen install (`npm ci`) requires that file and
  never writes to it. Deleting a lockfile to make an error go away
  destroys the only record of what you actually installed.
- **Let a release get a little old before you install it.** When a popular
  package is compromised, the bad version is usually spotted and pulled
  within hours or days — so the cheapest protection available is simply
  not being first. Package managers now build this in, and one of them
  has made it the default. pnpm's
  [`minimumReleaseAge`](https://pnpm.io/settings/dependency-resolution)
  "defines the minimum number of minutes that must pass after a version
  is published before pnpm will install it", applies "to all
  dependencies, including transitive ones", and defaults to 1440 — a
  full day — since pnpm v11.
  npm has [`min-release-age`](https://docs.npmjs.com/cli/v11/using-npm/config),
  which builds the tree so "only versions that were available more than
  the given number of days ago will be installed", with a
  `min-release-age-exclude` list for packages you need immediately; its
  own default is null, so you have to ask for it. In Python, uv's
  [`--exclude-newer`](https://docs.astral.sh/uv/reference/cli/) accepts
  an ISO 8601 duration such as `P7D` as well as a plain date. And
  [Dependabot](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference)
  now applies "a default cooldown period of 3 days to version updates,
  even when `cooldown` is not configured" — with the important
  exception that "this default cooldown does not apply to security
  updates." All four checked 2026-09-20. State the trade-off honestly:
  waiting also delays the fix for a vulnerability that is already
  public, which is exactly why the tools exempt security updates, and
  why the answer is to read advisories rather than to wait passively.
- **Know the one question a scanner answers.**
  [`npm audit`](https://docs.npmjs.com/cli/v11/commands/npm-audit)
  submits a description of your dependencies to the registry "and asks
  for a report of known vulnerabilities".
  [OSV-Scanner](https://google.github.io/osv-scanner/), the officially
  supported frontend to the OSV database, finds "existing
  vulnerabilities affecting your project's dependencies".
  [Dependabot alerts](https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts)
  come from the GitHub Advisory Database plus your repository's
  dependency graph. Three different tools, one question: *does anything
  in this tree match a published advisory?*
- **Review the update, not the version number.** When a bot or an agent
  proposes a bump, read the advisory it cites and the lockfile diff. A
  patch-level bump routinely pulls in transitive packages you have never
  heard of, and that is the part worth your attention.
- **Remove what you stopped using.** Every package left over from an
  abandoned experiment is code that still installs, still runs, and
  still needs watching.

```mermaid
flowchart TD
accTitle: Decide whether a proposed dependency enters the project
accDescr: First ask whether built-in code is enough. If a package is still needed, verify its exact registry identity and repository, inspect the install command and executable scripts, and account for release age and security advisories. Make the change on a branch with the manifest and lockfile together, then scan, review the resolved tree, and run tests. Any failed check stops the install; a clean advisory scan alone never approves it.
    P["AI or person proposes<br/>a package"] --> N{"Is a dependency<br/>actually needed?"}
    N -- no --> S["Use the standard library<br/>or existing code"]
    N -- yes --> R{"Exact registry name,<br/>publisher, repo, licence?"}
    R -- unclear --> X["Stop and investigate"]
    R -- verified --> C{"Install command and<br/>scripts understood?"}
    C -- no --> X
    C -- yes --> A{"New release or<br/>published advisory?"}
    A -- new, no urgent fix --> W["Wait the chosen<br/>release-age window"]
    A -- advisory --> V["Read affected versions<br/>and the actual fix"]
    A -- neither --> B["Update on a branch"]
    W --> B
    V --> B
    B --> L["Commit manifest<br/>and lockfile together"]
    L --> Q["Scan known advisories,<br/>review tree diff, run tests"]
    Q --> M{"All checks and purpose<br/>still make sense?"}
    M -- no --> X
    M -- yes --> K["Merge the reviewed change"]
```

## What a clean scan does not mean

A package published this morning, under a name one character away from
the library you meant, has no advisory filed against it. It is therefore
*clean* — clean by `npm audit`, clean by OSV-Scanner, clean by
Dependabot — because nobody has reported it yet. Scanners are a memory
of what the community has already found and written down; they are not a
judgment about the package in front of you. GitHub says so about its own
tool: "Alerts can't catch every security issue", and "Only advisories
reviewed by GitHub trigger alerts." The judgment is the registry check
in move two, and no scanner performs it for you.

This is also the gap the release-age move above closes, and it is the
reason that move exists: a scanner cannot warn you about a version that
is too new to have been reported yet, but a cooldown means you are not
the one who finds out first. The two work on the same problem from
opposite ends — one remembers what is already known, the other buys time
for something to become known.

A second kind of scanner does not wait for an advisory at all.
[GuardDog](/landscape?q=GuardDog#landscape-entry-guarddog), which runs
locally with no account, and
[Socket](/landscape?q=Socket#landscape-entry-socket-supply-chain-security),
a hosted service, read the package itself — its metadata, install scripts
and source — for the behaviours that mark a malicious release, so a
version published this morning can still be flagged. That narrows the gap
above; it does not close it. A clean result means nothing the scanner
knows how to recognise turned up in the code. It cannot mean "this is the
package you meant" — that is a fact about your intent, not about the
code — so the registry check in move two stays yours, with or without a
scan.

## The same moves in Python

The moves above are written with npm's names because npm's failure modes
are the loudest, but every one of them has a Python equivalent. If your
project is Python, this is the translation — all checked 2026-09-20:

- **The scanner.**
  [`pip-audit`](https://pypi.org/project/pip-audit/) describes itself as
  "a tool for scanning Python environments for packages with known
  vulnerabilities", and it answers exactly the one question above,
  against the Python Packaging Advisory Database. Its README says the
  project "is maintained in part by Trail of Bits with support from
  Google. This is not an official Google or Trail of Bits product", and
  the repository sits in the PyPA organisation; OSV-Scanner also reads
  Python projects if you would rather run one scanner across languages.
- **The lockfile.** `requirements.txt` alone is a wish list, not a lock.
  If you use uv, its documentation says
  [`uv.lock`](https://docs.astral.sh/uv/concepts/projects/layout/)
  "contains the exact resolved versions that are installed in the
  project environment" and that "this file should be checked into
  version control, allowing for consistent and reproducible
  installations across machines." If you use Poetry, its docs say
  [`poetry.lock`](https://python-poetry.org/docs/basic-usage/) records
  "all the packages and their exact versions that it downloaded",
  locking the project to those versions, and that committing it "is
  important because it will cause anyone who sets up the project to use
  the exact same versions of the dependencies that you are using."
  Commit whichever one your tool writes, for exactly the npm reasons.
- **Pinning by hash, when it matters.** Plain pip supports a
  [hash-checking mode](https://pip.pypa.io/en/stable/topics/secure-installs/)
  that "uses local hashes, embedded in a requirements.txt file, to
  protect against remote tampering and network issues" — you add a
  `--hash=sha256:...` line per requirement, and `--require-hashes`
  refuses to install anything without one. Overkill for a first
  tutorial; the right answer for anything that deploys.
- **Install scripts.** Python's nearest equivalent to npm's lifecycle
  scripts is the source-distribution build step. The Python Packaging
  User Guide explains that installers "cannot install from sdists
  directly – they need to first build a wheel, by invoking the build
  backend that the sdist specifies", and that when pip "cannot find a
  wheel to install, it will fall back on downloading a source
  distribution, compiling a wheel from it, and installing the wheel."
  A prebuilt wheel skips that build; the underlying rule is unchanged —
  bringing a package in can run its code, so read what you are
  installing first.

## Worked example

You ask an assistant for a script that reads a spreadsheet and emails a
summary. The reply is fluent and arrives with two install commands. The
first name returns nothing on the registry — it does not exist; the
model produced a convincing string. The second one exists, but its page
shows a first publish eleven days ago, a maintainer with no other
packages, and a repository link that opens an empty repo. Neither fact
proves bad intent, and neither has to: you have no reason to run it. You
ask again, this time for what the framework's own documentation
recommends, and that one checks out — years of releases, a repository
that matches, a license you can comply with. Cost: about four minutes
and one extra prompt. Note what a scanner would have contributed to that
story: run at any point, on any of the three, it would have reported no
known vulnerabilities.

## Practice

1. Open your project's manifest and guess how many of your direct
   dependencies you could describe in one sentence. Then label every one
   of them — essential, replaceable, development-only, or no idea.

   <details>
   <summary>What you should have noticed</summary>

   In most real projects the "no idea" pile is not empty, and it is the
   part of your project you have never actually reviewed. Compare its
   size against your guess; on a project you inherited it is usually
   larger than you expected, and that number is the honest starting
   point.

   </details>
2. Take the last package an AI suggested to you and run the four
   registry questions on it, out loud.

   <details>
   <summary>What you should have noticed</summary>

   You can now say *why* you trust it — an answer you did not have at
   the moment you installed it.

   </details>
3. Run a scanner on a repository you already believe is fine — `npm
   audit` for a Node project, `pip-audit` for a Python one, OSV-Scanner
   for either — then read one advisory from the vulnerable function to
   the affected path.

   <details>
   <summary>What you should have noticed</summary>

   The report is a list of matches against published advisories; it
   never claims that anything it did not flag is safe.

   </details>
4. On a throwaway copy, bump one dependency on a branch. Predict how
   many lines the lockfile diff will be, then read the whole thing
   before you run the tests.

   <details>
   <summary>What you should have noticed</summary>

   The diff is usually far larger than the version number implied — one
   bump moves packages you did not choose. A patch bump that really does
   touch one line exists, and finding one is a fine result: now you know
   the difference by having seen both.

   </details>

## Common mistakes

- Installing a package because the name sounds right and the AI sounded
  sure.
- Treating download counts as a safety rating. Popularity measures other
  people's past decisions, not this package's health today. Note which
  direction the signal runs: a package published last week with three
  downloads is a reason to look harder — the example
  [security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) uses — while millions of
  downloads is not a reason to look less. Low counts warn; high counts
  do not reassure.
- Taking a version the hour it was published, when a day of waiting
  costs you nothing and is the window in which most compromised
  releases get pulled.
- Deleting the lockfile to make an install error disappear.
- Merging an automated security update without reading the advisory or
  running the tests.
- Reading "no known vulnerabilities" as "safe".
- Letting an agent install things while you read its summary instead of
  its command — see [working with agents](handbook/grow/understanding-agents.md#manage-one-safely).
- Keeping packages from features you deleted months ago.

## Check yourself

- I can say why every direct dependency in my project is there.
- I check the registry page myself before any new install, by reflex.
- I read install commands, and I know that installing can execute code.
- My lockfile is committed, and I have never deleted one to clear an
  error.
- I know whether my package manager delays brand-new releases by
  default, and I can switch that on where it does not.
- I can run at least one dependency scanner and explain the one question
  it answers.
- I update on a branch, read the lockfile diff, and know how to undo it.

## Related

- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
  — the threat model, including why AI-invented package names are a
  target worth attacking.
- [Security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) — the six reflexes; this
  page is the long version of "look up before you install".
- [OSV-Scanner](tools/quality/osv-scanner.md) — the open scanner behind
  drill three.
- [Dependabot](tools/quality/dependabot.md) — the alerts-and-updates bot,
  and how to review what it proposes.
- [GuardDog](/landscape?q=GuardDog#landscape-entry-guarddog) and
  [Socket](/landscape?q=Socket#landscape-entry-socket-supply-chain-security)
  — the behaviour scanners for a release too new to have an advisory, and
  the limit [above](#what-a-clean-scan-does-not-mean) that still applies.
- [CVE Program (map)](/landscape?q=CVE%20Program#landscape-entry-cve-program)
  and [CVSS v4.0 (map)](/landscape?q=CVSS#landscape-entry-first-cvss-v4) —
  where an advisory's identifier is recorded, with affected versions and the
  linked weakness, and how its severity number is built; paste the vector
  string into the CVSS calculator to see which metric drives the score.
- [Snyk](tools/quality/snyk.md) — a hosted platform whose dependency scan
  asks the same advisory question; its page sets out the account and usage
  limits to check before you rely on it.
- [Review, test & secure code: overview](tools/quality/index.md) — the rest of
  the checking shelf.
- [Security contests and bug bounties](opportunities/competitions-hackathons/index.md#shelf-group-competitions-hackathons-security)
  — somewhere to use this skill against someone else's rules and deadline.
