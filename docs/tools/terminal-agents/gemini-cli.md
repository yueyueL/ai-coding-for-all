---
title: Gemini CLI
sidebar_position: 4
description: "Google's open-source terminal coding agent after consumer Google login ended: use a paid Gemini API key (18+) or an existing organization Standard/Enterprise license, or migrate to Antigravity."
level: advanced
language: English (works with prompts in many languages)
cost: unknown
access: "Install Gemini CLI with Node.js 20 or newer; consumer Login with Google stopped working on 2026-06-18. Google's transition notice names only paid Gemini API keys and Gemini Code Assist Standard/Enterprise organization licenses as continuing routes, and Google stopped selling new Code Assist subscriptions on 2026-10-09 (checked 2026-10-22); whether an unpaid Google AI Studio key still works is unconfirmed (checked 2026-10-22). Gemini API key: users must be 18 or older and in a supported region. Former consumer users can migrate to Antigravity CLI."
source: "https://github.com/google-gemini/gemini-cli"
tags: [advanced, unknown, tools, interactive, by-product-company]
maturity: experimental
format: interactive
made_by: product-company
access_account: application
access_region: "Google Cloud and Gemini API supported regions (enterprise Code Assist licenses or paid Gemini API / Vertex AI keys)"
access_status: open
last_checked: "2026-10-22"
---

Gemini CLI is Google's terminal coding agent — it plans and runs multi-step
tasks, edits files, runs commands, and connects to tools. It is open source
and still works, but its consumer authentication changed materially.

**On June 18, 2026, Gemini Code Assist consumer accounts stopped serving
Gemini CLI requests, and consumer users can no longer access Gemini CLI with
Login with Google.** Google's current deprecation notice sends those users to
the Antigravity family. Gemini Code Assist Standard and Enterprise
organization access was not removed, but Google stopped selling new Standard
and Enterprise subscriptions on 2026-10-09, so that route is open only to
organizations that already subscribe.

## Why it's here

It remains useful when you deliberately want the open-source CLI and already
have either an eligible Gemini API key or organization access. It is no longer
the site's default free hosted agent: the former personal sign-in route is
gone, and the API-key route has an 18+ terms gate.

## How to access it

1. Choose a current authentication route **before** installing:
   - **Gemini API key:** users must be 18 or older and in a
     [supported region](https://ai.google.dev/gemini-api/docs/available-regions).
     Google's transition notice says Gemini CLI "will remain accessible via
     paid Gemini and Gemini Enterprise Agent Platform API keys" and does not
     name unpaid keys, so treat an unpaid Google AI Studio key as unconfirmed
     ([notice](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/),
     checked 2026-10-22).
   - **Organization access:** Gemini Code Assist Standard or Enterprise,
     provided and governed by your organization, if it already subscribes.
     Google stopped selling new subscriptions on 2026-10-09; existing ones
     can auto-renew until 2027-01-31 (annual) or 2027-12-31 (monthly)
     ([subscription notice](https://docs.cloud.google.com/gemini/docs/codeassist/sunset),
     checked 2026-10-22).
   - **Former consumer sign-in user:** follow Google's
     [Antigravity migration notice](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals)
     instead of retrying Login with Google.
2. Install Gemini CLI from the
   [official installation guide](https://geminicli.com/docs/get-started/installation/),
   then run `gemini`.
   The current requirement is Node.js 20 or newer; use the stable release, not
   preview or nightly, for a first session.
3. For the individual API route, set `GEMINI_API_KEY` as the official
   authentication guide describes, then choose **Use Gemini API key**. Treat
   the key as a password. For Standard or Enterprise, follow your
   administrator's identity and Cloud-project instructions.

## Free and affordable access

- **Consumer Google login:** ended for Gemini CLI on **2026-06-18**, per
  Google's [deprecation notice](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals),
  which was itself last updated 2026-10-09 (checked 2026-10-22). The
  [repository README](https://github.com/google-gemini/gemini-cli) now opens
  with that change and no longer advertises a personal-Google-account free
  tier, but expect other project pages to contradict it: the
  [authentication guide](https://geminicli.com/docs/get-started/authentication/)
  carries the same notice yet still says "For most users, we recommend starting
  Gemini CLI and logging in with your personal Google account" (checked
  2026-10-22). Where they disagree, the dated deprecation notice governs; the
  quota table is itself partly stale (see the next bullet), and expect to meet
  the stale version first.
- **Unpaid Gemini API key:** unconfirmed. The quota page's table still lists
  250 model requests per user per day, but the same page opens with "Unpaid
  tier and Google One users: Gemini CLI was replaced by Antigravity CLI on June
  18th, 2026", and its table still lists the ended Code Assist Individual tier
  (checked 2026-10-22). Do not plan around that figure. If a key does work,
  AI Studio's 18+ age, region, and unpaid-data terms apply.
- **A third free door:** the same page lists an express mode on Google's
  cloud platform with "90 days before you need to enable billing". Useful for
  a short course; not a standing allowance.
- **Antigravity CLI:** Google's supported migration for former consumer Gemini
  CLI users. Its Individual plan is currently $0 with basic weekly limits; use
  the [Antigravity entry](../editors/google-antigravity.md) for the current
  desktop and CLI routes.
- These are maximums, not a promise of uninterrupted capacity. Confirm the
  [current quota table](https://geminicli.com/docs/resources/quota-and-pricing/)
  before a class or deadline.

## Good to know

- **Training and retention.** On the unpaid Gemini API key route, Google's
  terms say it uses submitted content to "provide, improve, and develop Google
  products and services and machine learning technologies", human reviewers
  may read it, and no retention period is stated; EEA, Swiss and UK users get
  the paid-services terms. Source: [API
  terms](https://ai.google.dev/gemini-api/terms#unpaid-services) (checked
  2026-10-22).
- **Safety:** it runs commands and edits files. Mind the approval prompts
  and review what it proposes.
- **Default approvals:** mutating file and shell tools request confirmation —
  `--approval-mode` defaults to `default`. Use **Allow once**, not a
  session-wide approval, while learning. `--approval-mode=yolo` auto-approves
  everything and is inappropriate for a first session — and before 0.39.1 it
  also *ignored* the fine-grained tool allowlist in `settings.json`, so a "safe
  commands only" list was not in force in the one mode that most needed it
  ([advisory](https://github.com/advisories/GHSA-wpqr-6v78-jr5g)). `-y` is now
  documented as deprecated in favour of `--approval-mode=yolo`. Source:
  [CLI reference](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/cli-reference.md)
  (checked 2026-09-20).
- **Sandbox:** `gemini --sandbox` adds isolation when the operating system's
  sandbox route is available. **Sandboxing is off by default.** It reduces
  impact but does not replace review. It also has to start before anything
  else runs: [CVE-2026-12537](https://nvd.nist.gov/vuln/detail/CVE-2026-12537)
  let a repository's own `.gemini/.env` reach host-level execution before
  isolation took effect, on headless CI in versions before 0.39.1 (checked
  2026-09-20).
  [How tools see your codebase](handbook/understand/how-tools-see-your-codebase.md#the-same-file-in-somebody-elses-repository-is-not-a-note-to-you)
  explains the trigger, and
  [use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order)
  shows how to check that a sandbox actually refuses.
- **Folder trust — check yours, because Google's own pages disagree.** Folder
  trust is the prompt that decides whether a repository's own `.gemini/`
  settings, `.env`, MCP servers, hooks and custom commands load at all; with it
  off, an untrusted folder also means "You will always be prompted before any
  tool is run". The
  [Trusted Folders guide](https://www.geminicli.com/docs/cli/trusted-folders/)
  says the feature "is **disabled by default**"; the
  [settings reference](https://www.geminicli.com/docs/reference/configuration/)
  lists `security.folderTrust.enabled` with a default of `true` (both checked
  2026-09-20). Do not guess which applies to your install — run `/permissions`
  and look. A **separate** advisory to the CVE above turned on this same switch:
  before 0.39.1, headless runs trusted the workspace automatically, and the fix
  "aligns headless mode behavior with interactive mode, requiring folders to be
  explicitly trusted before configuration files (such as `.env`) are processed"
  ([GHSA-wpqr-6v78-jr5g](https://github.com/advisories/GHSA-wpqr-6v78-jr5g)).
- **Plan mode is a mode, not a guarantee.** While you are in it, the only
  writes allowed are plan Markdown files under your plans directory. But
  approving the finished plan exits the mode, and one of the two approval
  buttons is "Yes, automatically accept edits" — one keypress from read-only to
  auto-applied. The subtler half: an approval you grant *inside* plan mode is
  treated as a global grant, because the policy engine says such a rule
  "explicitly includes all modes (`plan`, `default`, `autoEdit`, and `yolo`)".
  So "Allow for all future sessions", pressed in the safest mode, is the widest
  grant you can make. Source:
  [plan mode](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/plan-mode.md)
  and
  [policy engine](https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/policy-engine.md)
  (both checked 2026-09-20).
- **Domain check:** geminicli.com is the documentation site linked from the
  official [google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli)
  repository README, so it is the project's own domain — but if a lookalike
  ever gives you pause, reach the docs from the repo.
- **Accessibility:** run `gemini --screen-reader`, or enable
  `ui.accessibility.screenReader` in `/settings`, for screen-reader-friendly
  terminal output.
- Google account, API-key, and organization-license quotas differ; check
  which identity the CLI is actually using when the allowance surprises you.

## Lower-risk starter configuration

- Confirm which API key or organization-provided route you are using before
  the first request; never retry the removed consumer login.
- Keep the approval prompts on and review commands before they run.
- Work in a scratch repo first.
- Turn checkpointing on before your first real edit. Gemini CLI can snapshot
  your project into a shadow git repository under your home directory before
  each file-modifying tool runs, and `/restore` puts both the files and the
  conversation back — but "The Checkpointing feature is disabled by default."
  It does not interfere with your own project's git history, so it complements
  a throwaway branch rather than replacing it. Source:
  [checkpointing](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/checkpointing.md)
  (checked 2026-09-20).
- Don't paste secrets; the agent can read the files you point it at.
- Watch which identity the CLI is using so a quota surprise doesn't stop you
  mid-class.

## Related

- First session method: [Steer a coding agent through one small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md) (tool-neutral; its task card, plan, diff and checks apply here)
- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Practice: [Manage one agent change](handbook/grow/understanding-agents.md#manage-one-safely)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Google AI Studio (Gemini API keys; whether an unpaid key works here is unconfirmed)](opportunities/model-apis/google-ai-studio.md)
