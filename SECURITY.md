# Security policy

This project teaches readers to look for a `SECURITY.md` before reporting
a vulnerability. This is ours. It is deliberately honest about what we can
and cannot offer.

## What this project is

A documentation site — Markdown content built by Docusaurus and published
as static pages at
<https://yueyuel.github.io/ai-coding-for-all/>. There is no
application server of ours, no database, and no reader accounts; the
site's configuration declares no analytics or tracking plugin. That shape
limits what a vulnerability here can be, and it is worth knowing before
you spend time.

## In scope

- The published site and its build: cross-site scripting or content
  injection in a rendered page, a supply-chain problem in this
  repository's own dependencies or build scripts, a deployment or
  workflow misconfiguration.
- Content that puts a reader at risk: a tutorial step that would leak a
  secret, disable a protection, or run untrusted code without saying so;
  a link that now points at malware or a phishing page.

## Out of scope

- Vulnerabilities in the third-party tools, courses, services, and
  programs this site catalogs. Report those to their own maintainers,
  under their own security policy, and then tell us — without exploit
  detail — so the entry can carry a warning.
- Wrong, stale, or missing information that is not a safety risk. That is
  an ordinary report: open an
  [issue](https://github.com/yueyueL/ai-coding-for-all/issues/new/choose),
  as [`docs/help/report-a-problem.md`](./docs/help/report-a-problem.md)
  describes.

## How to report

**Report privately through GitHub:** open this repository's **Security**
tab and choose **Report a vulnerability**, or go straight to
<https://github.com/yueyueL/ai-coding-for-all/security/advisories/new>.
Only the maintainers can read the report, and you can follow and discuss
it there. You need a GitHub account.

**Never put a security finding in an issue, a pull request or a
discussion:** they are public the moment you press the button.

A useful report says what you found, on which page or in which file, what
you did to observe it, and what a reader could lose. Do not include
working credentials or another person's data; describe them instead.

This follows [GitHub's guidance on coordinated disclosure](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/about-coordinated-disclosure-of-security-vulnerabilities),
which also notes that a reporter may go public after a period of time if
the maintainers were contacted and did not respond, or asked the reporter
to wait too long. We do not ask you to wait indefinitely.

## Supported versions

This is a continuously published site, not versioned software. Only the
current contents of the `main` branch and the site built from it are
supported; older builds are not maintained.

## Dependency risk

Run `npm run audit:dependencies` after changing dependencies. Compatible
updates and two narrow overrides keep fixed `serialize-javascript` and `uuid`
releases in the build graph. The remaining npm report is one transitive
`image-size` issue, repeated through Docusaurus dependants: its ICNS, JXL, and
HEIF parsers can loop indefinitely, and npm currently reports no fixed
release. This project does not accept reader uploads or parse reader images;
the package is used while building trusted repository content. That reduces
exposure but does not erase the build-worker denial-of-service risk.

The audit script permits only advisory sources 1138808 and 1138809 for that
known upstream issue and fails on a new advisory or any critical finding.
Dependabot is configured for grouped monthly update pull requests for npm
packages and workflow actions; those version updates stay off until the
maintainer turns them on (`.github/dependabot.yml` says how), while Dependabot
security alerts and updates are a repository setting. GitHub Actions are
pinned to reviewed commit hashes so a moving tag cannot silently replace code
executed by CI.

## What you can expect

No bounty program exists for this project, and none is planned. What a
reporter gets is an acknowledgement, a fix, a dated note in the site's Updates
feed when the problem affected readers, and credit if you want it.
