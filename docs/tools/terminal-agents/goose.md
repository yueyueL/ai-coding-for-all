---
title: Goose
sidebar_position: 9
description: Open-source desktop and terminal agent, now governed by the Agentic AI Foundation at the Linux Foundation; bring your own provider, or run it fully offline on a local model.
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "Goose is free and open-source (Apache-2.0) with no Goose account for the tool itself. Install the desktop app or the CLI, then pick one model provider on first run — the README says it can connect to over 85 providers or load local models directly, without a separate model server, so a $0 offline route exists if your machine can hold the model. Hosted providers bill you directly."
source: "https://github.com/aaif-goose/goose"
tags: [intermediate, free, tools, ai-free-tier, interactive, by-open-project]
maturity: established
format: interactive
made_by: open-project
access_account: none
access_account_source: "https://goose-docs.ai/docs/getting-started/providers/"
access_region: "Open-source local CLI and desktop app with no project-specific country gate; model provider terms govern hosted APIs"
access_region_source: "https://goose-docs.ai/docs/quickstart/"
access_status: open
last_checked: "2026-11-28"
---

Goose is an open-source AI agent that runs on your own machine — it reads and
edits files, runs commands, and connects to outside tools over MCP. It ships
both as a desktop app (macOS, Linux, Windows) and as a terminal CLI, and it is
written in Rust.

## Why it's here

Goose separates the free agent from the paid model, which is exactly the split
a budget-conscious learner needs. The README says it can "connect to over 85
providers" or load local models directly inside goose, without a separate model
server — so the same agent you learn on can run entirely offline once you have
a model downloaded. Its governance is also unusually
legible for this category: the README states goose "is part of the Agentic AI
Foundation (AAIF) at the Linux Foundation", and the code is Apache-2.0.

## How to access it

1. Install from the official project. The docs — now at goose-docs.ai; the old
   `block.github.io/goose` address shows a "goose has moved" page that
   redirects there (checked 2026-11-28) —
   offer a desktop download for macOS, Linux, and Windows, a Homebrew cask
   (`brew install --cask block-goose`), a Homebrew formula for the CLI
   (`brew install block-goose-cli`), and a shell installer that pulls the CLI
   from the project's own releases. Prefer a release download you can inspect
   over piping an install script to your shell while you're still learning. The
   Homebrew names still say "block" even though the project moved.
2. Launch it. The docs say that on first use "you'll be prompted to configure
   your preferred provider" — Goose itself supplies no model.
3. Point it at one project folder, not your home directory.

No Goose account is needed for the software. Whatever the provider requires is
a separate question, and it varies.

## Free and affordable access

- **The tool:** free and open-source under Apache-2.0.
- **Local model, $0 inference:** the providers page states that "by using a
  local LLM, you keep your data private, maintain full control over your
  environment, and can work entirely offline without relying on cloud access".
  Your hardware pays instead — see
  [choosing an open coding model](tools/local-models/choosing-an-open-coding-model.md).
- **Free hosted tiers:** the providers page describes two as free — one vendor's free API
  tier (our [Google AI Studio entry](opportunities/model-apis/google-ai-studio.md)
  covers that route) and one fast host that offers free access to open-weight
  models. Quotas move; check the provider before a class.
- **First-run credit:** the providers page says you get "$10 in free credits the
  first time you automatically authenticate with Tetrate through goose"
  (checked 2026-11-28). Treat promotional credit as a trial, not a budget, and
  verify it is still offered.

## Good to know

- **Training and retention.** Goose sends prompts and code only to the model
  provider you pick, so training and retention are that provider's policy; its
  own telemetry is opt-in and excludes "your conversations, code, tool
  arguments, error messages, or any personal data", and sessions stay in a
  local file with no stated expiry. Source: [telemetry
  docs](https://goose-docs.ai/docs/guides/usage-data) (checked 2026-11-28).
- **Its default is full autonomy — change that before the first real task.**
  goose has three permission modes, and its permissions page states
  "Autonomous Mode is applied by default"; in that mode goose "can modify
  files, use extensions, and delete files without requiring approval". The
  other two are Manual Approval and Smart Approval. Switch with
  `/mode approve` in session, with `goose configure` → goose settings → goose
  mode, or with the `GOOSE_MODE` variable, whose documented default is `auto`.
  Only Manual and Smart Approval carry the per-tool Always Allow / Ask Before /
  Never Allow settings, so a "Never Allow" you set does nothing while the mode
  is Auto. Sources:
  [permission modes](https://goose-docs.ai/docs/guides/managing-tools/goose-permissions),
  [tool permissions](https://goose-docs.ai/docs/guides/managing-tools/tool-permissions)
  and [configuration files](https://goose-docs.ai/docs/guides/config-files)
  (all checked 2026-11-28).
- **Safety:** it installs, edits, and executes. Approve the specific action,
  not the general goal, and read the command before it runs.
- **goose documents no sandbox of its own, and no network limit.** The
  Developer extension is on by default and its own page rates the shell tool
  high risk because it "Can run any system command with your user privileges";
  goose's isolation tutorial routes you to the Container Use MCP extension
  rather than to anything built in; `GOOSE_ALLOWLIST` restricts which
  extensions may be *installed*, not which hosts a session may reach, and its
  page says that when it is unset "no allowlist restrictions are applied"; and
  the `.gooseignore` guide that documented a read block now returns 404. No
  documented boundary is not proof there is none — it means the boundary has to
  be one you supply, with a container or a VM. Sources:
  [developer extension](https://goose-docs.ai/docs/mcp/developer-mcp),
  [isolated development environments](https://goose-docs.ai/docs/tutorials/isolated-development-environments),
  [extension allowlist](https://goose-docs.ai/docs/guides/allowlist)
  (all checked 2026-11-28).
- **Its two guards are off until you switch them on.** Prompt-injection
  detection is disabled by default and turns on with `SECURITY_PROMPT_ENABLED`;
  its page says the checks "provide a safeguard, not a guarantee". Adversary
  mode runs only if `~/.config/goose/adversary.md` exists, reviews the `shell`
  tool alone unless you list more, and "uses the same model and provider goose
  is already configured with" — so the reviewer and the reviewed are one model.
  When its reviewer errors, its page says the call "is allowed through
  (fail-open)" (checked 2026-11-28) — the reason to ask
  [which way a control fails](handbook/practice/security-basics-for-ai-coding.md#which-way-does-it-fail).
  Sources:
  [prompt-injection detection](https://goose-docs.ai/docs/guides/security/prompt-injection-detection),
  [adversary mode](https://goose-docs.ai/docs/guides/security/adversary-mode)
  (both checked 2026-11-28).
- **"Local agent" is not "local inference."** The Goose process runs on your
  machine either way; if the provider you picked is hosted, your prompts and
  code still leave the device. Check the provider, not the app.
- **Extensions widen the blast radius.** Goose connects to many MCP extensions.
  Each one adds tools and data access, so add them one at a time and read what
  each requests.
- **Model choice changes behavior.** The docs warn that goose "extensively uses
  tool calling, so models without it can only do chat completion" — a small
  local model may simply refuse to act as an agent.
- **Governance changed:** the old `github.com/block/goose` address now redirects
  to `github.com/aaif-goose/goose`, and the documentation moved to goose-docs.ai
  — old `block.github.io/goose` links now send a browser on to goose-docs.ai,
  though the server still answers 404 for the old pages, so a bookmark lands
  only if that page still exists at the new address. The
  installation page now carries "Copyright © 2026 AAIF (Agentic AI Foundation)".
  Older tutorials pointing at Block URLs are not wrong about the tool, just out
  of date about who stewards it.

## Lower-risk starter configuration

- Start in a throwaway repository with no secrets and no personal data.
- Configure one provider and zero extensions for your first session.
- Set the mode to Manual Approval before the first real task — the shipped
  default is Auto — then ask it to inspect and plan before it edits anything.
- Watch it refuse once. In Manual or Smart Approval, set the Developer
  extension's `shell` tool to **Never Allow** (`goose configure` → goose
  settings → Tool Permission), then ask goose to run `echo hello`. The docs say
  a tool set to Never Allow "Tool cannot be used"; if the command runs anyway,
  the setting is not in force, and you have learned that on a harmless command
  rather than a real one (checked 2026-11-28).
- Allow one small change, then read `git diff` and run the check yourself.
- For private code, choose a local model and confirm the setting — don't assume
  the word "local" in the product description covers your inference.
- If you use a hosted provider, set a spending cap there.

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Practitioner: [Rizel Scarlett](/people#person-rizel-scarlett) — wrote the
  goose blog's hands-on agent-workflow posts, including how the team maintained
  goose with goose. Her card says where she is now; read the posts as worked
  examples rather than as current documentation.
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Where your code goes](handbook/practice/where-your-code-goes.md)
- Free access route: [Run a local model with Ollama](tools/local-models/ollama.md)
- Free access route: [Google AI Studio (free API key)](opportunities/model-apis/google-ai-studio.md)
