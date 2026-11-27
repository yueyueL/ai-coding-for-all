---
title: Visual Studio Code
sidebar_position: 11
description: A free code editor with built-in AI workflows and optional extensions; editing needs no account, while model access has separate plans or local-model setup.
level: newcomer
language: English interface, with official localizations for many languages
cost: free
access: "Download from code.visualstudio.com. Core editing is free for private or commercial use and needs no account. Current releases include AI workflows: GitHub sign-in connects a Copilot plan, while supported bring-your-own-key chat can work without GitHub. Provider costs, local hardware and feature limits are separate; built-in AI can also be disabled."
source: "https://code.visualstudio.com/docs/supporting/faq"
homepage: "https://code.visualstudio.com/"
tags: [newcomer, free, tools, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_account: none
access_region: "Global desktop download subject to Microsoft Software License Terms and export laws; optional GitHub Copilot features follow GitHub regional rules"
access_region_source: "https://code.visualstudio.com/license"
access_status: open
last_checked: "2026-10-22"
---

Visual Studio Code is Microsoft's free code editor for working with files,
running commands, debugging and version control. Current releases also have
integrated AI chat and agent workflows. You can use the editor without AI,
connect Copilot, or choose supported external/local models and extensions;
those choices have different access and data boundaries.

## Start with a small practice folder

[Your first safe session with VS Code and Copilot Free](tutorials/setup/vscode-copilot-free-first-session.md)
uses one tiny page, a read-only question and a suggestion you can check. Its
stated time is **25–40 minutes on a computer** with a personal GitHub account.
It remains **experimental**: we have recorded a macOS setup check, with account
sign-in and full Windows/Linux walkthroughs still pending.

For editing without AI, start with Microsoft's
[editor tutorial](https://code.visualstudio.com/docs/editing/getting-started/editor-tutorial).
If local inference is the requirement, choose a runner through the
[local-model overview](tools/local-models/index.md) before connecting it.

## Why it's here

The same workspace can hold your code, terminal, tests and AI conversation,
so you can compare a suggested change with its real result. The free editor,
the AI provider and installed extensions are separate choices; understanding
those boundaries is more useful than installing every assistant at once.

If you cannot install software (a school or work machine, a phone, a
Chromebook), you do not need this page yet. Start with
[vscode.dev](/landscape?q=vscode.dev#landscape-entry-vscode-dev)
for zero-install editing in a tab, or
[GitHub Codespaces](opportunities/cloud-compute/github-codespaces.md) when you
have a GitHub account and want a fuller cloud machine. On a phone
specifically, start from the
[limited-device path](start-here/paths/limited-device.md#phone-lane) (Acode or
Spck for local editing; Termux or a-Shell for a shell) rather than forcing a
desktop IDE install.

## How to access it

1. Download from [code.visualstudio.com](https://code.visualstudio.com/) —
   only from that address. Editors are impersonated on lookalike domains and
   in search advertisements.
2. Install it for your system. Core editing needs no account. Sign-in can
   enable Copilot or other account-backed services as well as Settings Sync;
   it is not only a settings-copying step.
3. Open a *folder*, not a loose file. VS Code treats the open folder as the
   project context. That does not sandbox extensions or shell commands to
   that folder — see [how tools see your codebase](handbook/understand/how-tools-see-your-codebase.md)
   and the [agent security guide](https://code.visualstudio.com/docs/agents/run/security).

## Free and affordable access

- **The editor is free**, including private and commercial use, according to
  Microsoft's FAQ (checked 2026-10-22).
- **Copilot model access is separate.** GitHub sign-in connects your plan and
  its allowances. Use [GitHub Copilot](tools/editors/github-copilot.md) for
  Free, student, teacher and maintainer routes; do not buy a plan just to edit
  a file.
- **Your own model is another route.** Supported bring-your-own-key chat
  works without a GitHub account or Copilot plan. Local models still need
  suitable hardware; hosted keys can incur provider charges. Copilot-service
  features such as inline suggestions, semantic search and embeddings are
  not included with that route. See the
  [model guide](https://code.visualstudio.com/docs/agent-customization/language-models)
  (checked 2026-10-22).
- **Want the editor without built-in AI?** Set `chat.disableAIFeatures` to
  `true`. Microsoft's [FAQ](https://code.visualstudio.com/docs/supporting/faq#can-i-disable-ai-functionality-in-vs-code)
  describes what this disables; other installed extensions have their own
  controls.
- **Source and distribution have different licences.** The `Code - OSS`
  repository is MIT-licensed; Microsoft's VS Code distribution adds
  customizations under its product licence. VSCodium is a community build;
  check its extension compatibility if that distinction matters to you.

## Good to know

- **Editor telemetry and model data are separate.** The editor's usage-data
  switch does not control every extension or the provider answering a chat.
  Check [Copilot's data setting](tools/editors/github-copilot.md#free-and-affordable-access)
  or your chosen provider's terms before sending code.
- **Telemetry is on by default.** Set `telemetry.telemetryLevel` to `off`
  in Settings to disable the editor's future usage and crash reporting.
  Extensions can collect their own data; the
  [telemetry guide](https://code.visualstudio.com/docs/configure/telemetry)
  explains that separate boundary (checked 2026-10-22).
- **Extensions are code you are running.** An extension can read your files
  and run commands. Check the publisher before installing — marketplace
  lookalikes are the same hazard as
  [package name-squatting](skills/dependency-and-supply-chain-safety.md).
- **It is not the only option.** [Zed](tools/editors/zed.md) offers an
  open-source editor with native AI; [Cursor](tools/editors/cursor.md) and
  [Devin Desktop](tools/editors/devin-desktop.md) are AI-first editors built on
  this same foundation, so the layout will feel familiar.

## Lower-risk starter configuration

- Turn telemetry off first if you care about it — before you start work, not
  after.
- Start with one AI setup, either the integrated Copilot route or a chosen
  extension, so you know which service is answering.
- Verify the publisher of every extension against the tool's own entry here.
- Open a practice folder, not your whole home directory. Review agent
  permissions separately: workspace context is not a filesystem sandbox.
- Keep secrets out of the project folder —
  [protect an API key](tutorials/basics/protect-an-api-key.md).
- Before you use Copilot's agent, read the two agent-safety bullets in
  [GitHub Copilot's starter configuration](tools/editors/github-copilot.md#lower-risk-starter-configuration):
  Restricted Mode for repositories you did not write, and approvals left on.

## Related

- Category overview: [editors and IDE assistants](tools/editors/index.md)
- [GitHub Copilot](tools/editors/github-copilot.md) and
  [Cline](tools/editors/cline.md) — the two assistants this site starts people on.
  Cline's [terms](https://cline.bot/tos) bar anyone under 18 in most
  jurisdictions (checked 2026-10-22).
- [Software basics](handbook/understand/software-basics.md) — what an editor,
  a runtime, and a repository each are, if those words are new.
- [Where your code goes](handbook/practice/where-your-code-goes.md) — the
  privacy question behind the telemetry setting above.
