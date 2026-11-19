---
title: Cline
sidebar_position: 4
description: An open-source coding agent for VS Code and JetBrains — bring your own AI model, including free local ones.
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "Install the Cline extension free from the VS Code Marketplace or the JetBrains Marketplace — Cline's IDE page labels the JetBrains build \"Early Access\". The docs also list Cursor, Devin Desktop (formerly Windsurf), VSCodium, Antigravity and the Open VSX registry, plus a command-line version installed with npm. You bring your own API key, point it at a free local model to run at no cost, or sign in to a Cline account for its limited-time free models; Cline's terms bar minors, \"under the age of 18 in most jurisdictions\" (checked 2026-10-22)."
source: "https://cline.bot"
tags: [intermediate, free, tools, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_account: none
access_account_source: "https://github.com/cline/cline"
access_region: "Open-source extension and CLI with no local country gate; hosted Cline accounts and connected model providers follow their respective terms and age gates"
access_region_source: "https://cline.bot/tos"
access_status: open
last_checked: "2026-10-22"
---

Cline is an open-source coding agent that can read your codebase, edit files,
and run commands. It runs as an extension inside VS Code and JetBrains
editors — and, since our last check, as a command-line version installed with
npm — and it lets you bring whichever AI model you want. The two surfaces do
not start in the same place, which is the thing to know before you install
either: the repository README says that in the editor "Every file edit and
terminal command requires your approval", while the CLI reference says a bare
`cline` prompt is "Default to start in act mode with auto-approve enabled"
(checked 2026-09-20).

## Why it's here

The agent itself is free and open source — its
[GitHub repository](https://github.com/cline/cline) is licensed Apache-2.0
(checked 2026-10-22) — with no required subscription to use it. Because you choose the
model, there is no lock-in: connect a free local model and you have a complete
AI coding agent that costs nothing to run.

## How to access it

1. Install "Cline" from the VS Code Marketplace or the JetBrains Marketplace.
   Cline's [IDE page](https://cline.bot/ide) labels the JetBrains build "Early
   Access", so treat it as newer and rougher than the VS Code one. Its
   [pricing page](https://cline.bot/pricing) lists "JetBrains Extension" under
   Enterprise rather than the free plan, while the JetBrains Marketplace lists
   the plugin as free (checked 2026-10-22). The docs also list Cursor,
   Devin Desktop (formerly Windsurf), VSCodium, Antigravity and the Open VSX registry.
   Cline's [terms](https://cline.bot/tos), which cover both extensions, bar
   minors: "under the age of 18 in most jurisdictions" (checked 2026-10-22).
2. Or install the command-line version with npm (`npm install -g cline`),
   which the [CLI page](https://cline.bot/cli) says "Works on macOS, Linux, and
   Windows" (checked 2026-10-22).
3. Add your own API key (any major provider), or point it at a free local
   model. The provider's account and billing terms apply to a hosted key.

## Free and affordable access

- **There is money for open-source work, paid in credits.** Cline has
  committed "$1 million dollars in Cline credits to fund open source
  projects", with "Grant amounts will range from $1,000 to $10,000 dollars in
  credits depending on the scope and ambition of your project", reviewed "on a
  rolling basis". Read *credits*, not cash — this pays for using Cline, not
  for your time. It is for your own project, not Cline's: "We're not paying
  you to build our project. We're paying you to build your open source
  project", and Cline says it is "especially interested in projects from
  developers who haven't had access to traditional funding." Apply through the
  form at cline.bot/oss-grant; no closing date is published, so check it is
  still open (checked 2026-10-22).

- The extension is free. The pricing page states (checked 2026-10-22): "Cline
  is free for individual developers. Pay only for AI inference on a usage
  basis - no subscriptions, no vendor lock-in." Two free routes: a local coding model via
  [Ollama](tools/local-models/ollama.md), or a free-tier API key from
  [Google AI Studio](opportunities/model-apis/google-ai-studio.md).
- Cloud models bill you per use — light use can be cents a day, while heavy
  agent runs cost more, and you see every charge.
- The docs list three model routes: "the Cline Provider for pay-as-you-go
  access, ClinePass for a flat monthly subscription, or bring your own provider
  key." [ClinePass](https://cline.bot/cline-pass) is $9.99 a month for a set of
  open-weight models, and its page adds "Additional processing fees may
  apply." Your own free-tier key or local model is the only lasting no-cost
  route: Cline's [free models](https://docs.cline.bot/getting-started/free-models)
  are offered "on a rotating, limited-time basis" to "any user with a Cline
  account", up to a usage quota, and that usage "may be used to help improve
  model performance and quality." An enterprise tier exists at custom pricing
  (checked 2026-10-22).

## Good to know

- **Training and retention.** With your own API key, Cline's terms say it
  "does not receive or store your input tokens, output tokens, underlying
  code"; your model provider's policy governs training. On Cline credits the
  FAQ says "we never use them to train models"; free-model usage is the
  exception noted above. No retention period for inputs is stated on
  cline.bot. Sources: [terms](https://cline.bot/tos) and
  [FAQ](https://cline.bot/faq) (checked 2026-10-22).
- Local models are weaker than the big cloud ones, so expect a trade-off
  between cost and capability.
- It runs terminal commands and edits files — review the edits and the commands
  it proposes before approving them.
- **"Safe command" is the model's judgement, not a list.** The auto-approve
  page is explicit: "Cline does not use a fixed allowlist. The model marks each
  command with a `requires_approval` flag based on the command and arguments,"
  and it calls its own examples "not guarantees". So *Execute safe commands* is
  a decision made by the same model that is reading whatever the task put in
  front of it (checked 2026-09-20).
- **`.clineignore` is not an access boundary.** Its page is now titled
  "(deprecate soon)" and warns that the file "filters what Cline loads
  automatically, but it is not a security or access-control boundary — ignored
  files can still be read via explicit `@` mentions or shell commands". Cline
  publishes a `PreToolUse` hook that does block on those patterns and names its
  own holes on the same page: a token check rather than a shell parser,
  unresolved symlinks, and no hooks at all in the CLI's `--yolo` mode
  (checked 2026-09-20).
- **Undo is built in; containment is not.** Checkpoints are enabled by default
  and keep "a shadow Git repository separate from your project's actual Git
  history", so a bad edit is one restore rather than a manual revert. That is
  recovery, in the sense
  [security basics](handbook/practice/security-basics-for-ai-coding.md#run-agents-where-a-mistake-cannot-reach-anything)
  distinguishes from narrowing what a session can reach (checked 2026-09-20).
- **The CLI keeps your provider keys in a file in your home directory.** Its
  configuration guide lists "API keys and provider config" at
  `~/.cline/data/settings/providers.json`, and documents no OS keychain and no
  file-permission handling for it. A session that can run `cat` is a session
  that can read it, so do not point the CLI at a project while that file holds
  a key you would mind losing (checked 2026-09-20).
- It is actively maintained and fast-moving, so check the site for current
  setup steps. Of the well-known forks, **Roo Code**'s repo was archived in
  May 2026. Its makers now sell [Roomote](https://roomote.dev): the hosted
  version is a 7-day trial then from $49/month, and self-hosting it is free for up
  to 10 users, but you supply the servers and the model. **Kilo** (formerly
  Kilo Code, now at [kilo.ai](https://kilo.ai) after joining Anaconda) stays
  active and open source under an MIT license (checked 2026-10-22).

## Lower-risk starter configuration

- Start with a free local model (via [Ollama](tools/local-models/ollama.md)) or
  a free-tier API key so a runaway loop can't run up a bill.
- In the editor, Cline asks before it acts — approve each command and edit
  rather than turning that off while you are still learning. Leave Auto
  Approve's edit, command, browser and MCP toggles off, and leave **YOLO Mode**
  (Settings → Features) unchecked: Cline's own page calls it dangerous and says
  it "disables all safety checks".
- On the command line the default is the other way round. The CLI reference
  gives `--auto-approve` as "(default: `true`)", so start with `cline --plan`
  or `cline --auto-approve false "…"` until you have watched a few runs
  (checked 2026-09-20).
- Work in a scratch repo or a fresh branch first, not your real project.
- Never paste API keys, passwords, or private data into the chat.
- On a paid key, set a low spending cap with your provider so a long session
  can't surprise you.

## Related

- Category overview: [Editors & IDE assistants](tools/editors/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Practitioner: [Saoud Rizwan](/people#person-saoud-rizwan) — writes Cline's
  engineering and incident posts under his own byline; his card lists them.
- Understand the model: [Understanding agents](handbook/grow/understanding-agents.md)
- Safety: [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Free models: [Local models](tools/local-models/index.md)
