---
title: GitHub Copilot CLI
sidebar_position: 10
description: GitHub's terminal coding agent with per-tool approvals, currently documented for every Copilot plan including Free; organization policy can disable it.
level: intermediate
language: English (works with prompts in many languages)
cost: free-tier
access: "Install with npm, Homebrew, WinGet, or GitHub's installer, then sign in with a GitHub account. Current docs say Copilot CLI is available with all Copilot plans, and Copilot Free is a plan with no payment required. An install-page phrase, 'active subscription', is ambiguous rather than proof of a paid gate. Organization policy can disable CLI access."
source: "https://docs.github.com/en/copilot/concepts/copilot-surfaces/copilot-cli"
tags: [intermediate, free-tier, tools, ai-free-tier, student, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_account: free
access_account_source: "https://github.com/features/copilot/plans"
access_region: "GitHub-supported jurisdictions subject to U.S. export and trade controls"
access_region_source: "https://docs.github.com/en/site-policy/other-site-policies/github-and-trade-controls"
access_status: open
last_checked: "2026-11-28"
---

GitHub Copilot CLI is GitHub's coding agent for the terminal. The docs say it
"allows you to use Copilot directly from your terminal", and that "You can use
it to answer questions, write and debug code, and interact with GitHub.com" —
including asking it to change a project and open a pull request. It runs on
Linux, macOS, and Windows (PowerShell or WSL).

## Why it's here

It is a current no-payment route for a personal GitHub user who already
understands repositories and approval prompts. Its Free allowance is limited,
and access supplied by an organization remains subject to administrator
policy.

## Does Copilot Free include the CLI?

**Yes, on the current documentation, with a change-prone caveat.** GitHub's
[plans documentation](https://docs.github.com/en/copilot/get-started/plans)
says "All plans include Copilot CLI and the Copilot app", and the
[Copilot plans page](https://github.com/features/copilot/plans) lists Copilot CLI under
Free (checked 2026-11-28). Copilot Free is one of those plans and requires no
payment. That is enough to classify Free access as current, not unresolved.

The install page also uses the phrase “active GitHub Copilot subscription.”
Because the same current documentation explicitly includes all plans, that
wording is an ambiguity—not evidence that a paid plan is required. Still test
the exact account before a workshop: GitHub can change plan access, a managed
account may be restricted, and an organization owner can disable Copilot CLI.
Keep a [local-model route](tools/local-models/index.md) as the fallback.

## How to access it

1. Install it. The official routes are `npm install -g @github/copilot`
   (the npm route needs Node.js 22 or later), `brew install --cask copilot-cli`,
   `winget install GitHub.Copilot`, or GitHub's install script. On Windows the
   prerequisites list PowerShell, and Copilot CLI can also use Windows
   PowerShell 5.1.
2. Change into the project directory you want to work in, then run `copilot`.
3. Enter `/login` and authenticate with your GitHub account. Copilot Free needs
   no payment, but verify the live plan and any organization policy before
   depending on it.
4. Answer the trust prompt carefully. GitHub's docs say: "When you start a
   GitHub Copilot CLI session, you'll be asked to confirm that you trust the
   files in, and below, the directory from which you launched the CLI." Note
   **and below** — you are trusting the whole tree, not one folder. The same
   page adds: "You should only launch Copilot CLI from directories that you
   trust." Do not launch it from your home folder, your Downloads folder, or
   anywhere holding unrelated private files.

## Free and affordable access

- **Copilot Free:** GitHub's
  [billing page](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/billing)
  says "Copilot Free includes 2000 code completions per month" and that Free
  and Student "both have an allowance of AI credits and access to models
  through auto model selection only"; the
  [Copilot page](https://github.com/features/copilot) says "No credit card
  required" (checked 2026-11-28). Copilot CLI use spends those AI credits.
  It is for personal accounts, not accounts managed by an organization. Agent
  runs consume far more than a one-line question, so the allowance goes quickly.
- **Verified students:** GitHub's
  [plans documentation](https://docs.github.com/en/copilot/get-started/plans)
  lists a separate Copilot Student plan, free for verified students, and the
  billing page says it "includes unlimited code completions". The
  [Student Developer Pack](opportunities/students/github-student-developer-pack.md)
  page lists Copilot Student as available again (re-checked on GitHub's pack
  page 2026-11-28); treat that pack entry as the live offer wording, and use
  Copilot Free if Student activation has not completed yet. See also
  [student offers](opportunities/students/index.md) and the
  [GitHub Copilot](tools/editors/github-copilot.md) entry.
- **Paid plans** raise the credit allowance; the current prices are on
  [GitHub's plans page](https://github.com/features/copilot/plans), and the
  [editor entry](tools/editors/github-copilot.md) covers the same billing model
  in more detail.
- **Organization-provided Copilot:** the
  [install page](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli)
  says that with Copilot from an organization or enterprise, "you cannot use
  Copilot CLI if your organization owner or enterprise administrator has
  disabled it in the organization or enterprise settings" — so an admin can
  switch this off entirely (checked 2026-11-28).

## Good to know

- **Approval model:** the docs describe it plainly — "In manual approval mode,
  Copilot asks for your approval when a tool request isn't already allowed.
  This can include tools that modify or execute files—for example, `touch`,
  `chmod`, `node`, or `sed`." You can allow it once, or for the rest of the
  running session, and the session-wide choice is the one worth thinking about:
  the CLI restores those approvals when you resume the session. Rejecting is a
  normal move, and you can give it feedback about *why* instead of just
  stopping.
- **The overrides are the dangerous part, and they come in two shapes.** The
  docs carry a caution that with an automatic approval option such as
  `--allow-all-tools`, Copilot "has the same access as you do to files on your
  computer, and can run any shell commands that you can run, without getting
  your prior approval". That is a launch flag. Separately, the docs list
  `/permissions allow-all` (or `/allow-all`) and `/yolo` as slash commands you
  can type *inside* a running session — so the risk is not only how you start
  the session but what you do once you are in one, usually several approvals
  deep and impatient. Leave all of them alone.
- **Plan mode exists** — the docs say "Press Shift+Tab to cycle between
  modes"; in plan mode Copilot "analyzes your request, asks clarifying questions
  to understand scope and requirements, and builds a plan before writing any
  code." Use it first on anything non-trivial. The docs also describe local
  sandboxing (`/sandbox enable`), which is off by default and has "no extra
  charge"; cloud sandboxing "is billed based on usage"
  ([sandbox docs](https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes),
  checked 2026-11-28).
- **Research produces a file, not just chat.** The current `/research` command
  searches the working codebase, accessible GitHub repositories and the web,
  then writes a cited Markdown report. It can save the report to a local file
  or gist, but it still consumes plan AI credits and its citations and
  conclusions need human verification.
- **Custom providers are supported.** The current CLI can point at an
  OpenAI-compatible endpoint, Azure OpenAI or Anthropic, including a local
  Ollama or vLLM endpoint. This does not make hosted model access free: the
  selected provider's authentication, model and billing terms still apply.
- **Voice transcription stays on your machine.** Type `/voice` to download a
  voice runtime and a speech model (multilingual by default, or a dedicated
  English or Spanish one). Hold Space to dictate a short prompt, or press
  Ctrl+X then V to start a longer one and a letter key to stop (Esc cancels);
  the text lands in
  the prompt box for you to edit before sending. GitHub says "Transcription
  runs entirely on your local machine. Your audio is not sent over the
  network."
  `/voice devices` picks the microphone and `/refine` tidies a dictated prompt.
  Voice input runs on Windows (x64 and ARM64), Linux (x64) and Apple Silicon
  Macs, not Intel Macs. Source:
  [voice input](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/voice-input)
  (checked 2026-11-28).
- **Screen readers:** launch with `copilot --screen-reader`, or set
  `"screenReader": true` in `~/.copilot/settings.json` to keep it on. GitHub's
  [command-line accessibility guide](https://accessibility.github.com/documentation/guide/cli/)
  says the flag "reduces unnecessary output, improves dialog consistency, and
  prevents placeholder text from being repeatedly read", and suggests adding
  `--no-banner` to skip the decorative ASCII banner (checked 2026-11-28).
- **Not the old `gh copilot`.** The earlier command-suggestion extension's
  [own repository](https://github.com/github/gh-copilot) says it was
  "deprecated on October 25, 2025 in favor of GitHub Copilot CLI". If a tutorial
  tells you to install a `gh` extension, it predates this tool.
- **Your prompts and context go to GitHub** under Copilot's terms, and the
  individual-plan data settings differ from business plans — the
  [editor entry](tools/editors/github-copilot.md) explains the training-data
  switch to check first.

## Lower-risk starter configuration

- Check your usage settings before the first run so an agent session cannot
  quietly bill you.
- Work on a disposable branch of one repository, and launch `copilot` from that
  repository's own folder — trust extends to everything below wherever you
  started it.
- Use plan mode for the first task, and read the plan before approving edits.
- Approve tools one at a time. Never launch with `--allow-all-tools`, and never
  type `/permissions allow-all`, `/allow-all` or `/yolo` once you are inside a
  session.
- Review `git diff` and run the tests yourself — a confident summary is not a
  passing build.
- Never paste a personal access token or password into a prompt; use the
  documented `/login` flow.

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Editor version: [GitHub Copilot](tools/editors/github-copilot.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Skill: [Git and version control](skills/git-and-version-control.md)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Budget: [understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free)
