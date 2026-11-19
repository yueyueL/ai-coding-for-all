---
title: OpenCode
sidebar_position: 6
description: Open-source terminal coding agent with several free routes — built-in free models with no account, bring-your-own-key, or a local model; Plan mode gates edits.
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "OpenCode is free and open-source with no account for the tool itself, and its home page says it \"comes with a set of free models that you can use without creating an account\", up to a free-message limit that resets. Its paid OpenCode Console models need sign-in, billing details and credits; the other $0 routes are a bring-your-own free-tier key or a local model. Install from opencode.ai (there is a name collision with an older project, so use that site; the code lives under the GitHub owner `anomalyco/opencode`), and note that OpenCode 1 and OpenCode 2 install separately but share the `opencode` command (checked 2026-10-22)."
source: "https://opencode.ai"
tags: [intermediate, free, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_account: none
access_account_source: "https://opencode.ai/docs/"
access_region: "Open-source CLI and desktop app with no local country gate; hosted OpenCode services and third-party model APIs follow their respective terms"
access_region_source: "https://opencode.ai/legal/terms-of-service"
access_status: open
last_checked: "2026-10-22"
---

OpenCode is an open-source AI coding agent for the terminal (also a desktop
app and editor extensions). It helps you write, debug, and understand code
using any provider you choose, with Plan and Build modes, editor-grade code
understanding, MCP support, and undo/redo.

## Why it's here

It has several free routes in this category. Its [home page](https://opencode.ai)
says it "comes with a set of free models that you can use without creating an
account", and its [2.1.2 release notes](https://opencode.ai/changelog) describe
what happens "When your free messages run out": the app shows the reset time
(checked 2026-10-22). A bring-your-own free-tier key or a local model are the
other $0 routes. On data: the OpenCode *client* states it stores none of
your code (aside from the optional share feature), but the official model docs
say that for several free models "collected data may be used to improve the
model" during their free period, while other free models are listed as
zero-retention (checked 2026-10-22). For private code, bring your own key or
run a local model.

## How to access it

1. Install with a single command **from opencode.ai** — there is a naming
   collision with an older, separate project, so use the official site. The
   documented routes are an install script, npm, a Homebrew tap, a Windows
   package manager, and a container image; the tap and image names now sit
   under the project's new owner, `anomalyco`, which is a useful way to tell
   an official route from a lookalike. The docs list those routes for
   OpenCode 1; the newer OpenCode 2 has its own:
   `curl -fsSL https://opencode.ai/v2/install | bash`,
   `brew install anomalyco/tap/opencode-v2` or `npm install -g @opencode/cli`.
   Pick one version, because both answer to the same `opencode` command.
2. Choose how to run it: use the built-in free models with no account, bring
   your own API key (a free-tier key can be a $0 route), or point it at a
   local model. The paid OpenCode Console models need sign-in, billing
   details and credits. No account or card is needed for the tool itself.
3. Run it in your repository.

## Free and affordable access

- **Bring-your-own-key:** connect one of many providers and pay only that
  provider; a free-tier key can provide a $0 route.
- **Local model:** run a model on your own machine for $0 inference.
- **OpenCode Zen free models:** still listed at $0 for input and output, each
  for a limited time, and usable without an account up to the free-message
  limit. The old Zen docs address now opens the
  [OpenCode Console models page](https://opencode.ai/v2/docs/console/models/),
  which describes its pay-as-you-go route as "Sign in to the console, add your
  billing details and credits, and copy your API key", and adds "A processing
  fee of 4.6% + $0.31" to each credit purchase (checked 2026-10-22). Several
  of the free models carry the training caveat above. The NVIDIA-hosted ones
  add their own warning: "Trial use only — do not submit personal or
  confidential data."
- **OpenCode Go, a $10 model subscription:** an optional plan for a curated
  list of coding models at $10 a month (Go Plus is $40) that the
  [Go docs](https://opencode.ai/v2/docs/console/go/) say is "designed
  primarily for international users". You sign in to the console, subscribe,
  add billing details and paste the API key into OpenCode; Go is for
  workspaces with a single member, such as the personal one created at
  sign-up. Usage limits are
  monthly dollar amounts, and each model's five-hour and weekly limits are 20%
  and 50% of its monthly one. Three models are listed free for a limited time;
  one of them, Beam Free, is not offered in a listed set of countries that
  includes China, Nigeria and Russia, and the Muse Spark "Contributor" models
  are limited to regions Meta permits. On the "Contributor" models your
  prompts and completions may be used to train the model maker's future
  models (checked 2026-10-22).
- You can also sign in with some existing paid accounts you may already
  have — verify current options on the official site.

## Good to know

- **Default approvals are more permissive than the word "agent" suggests.**
  **Build** is "the **default** primary agent with all tools enabled", and with
  no `permission` block in your config "Most permissions default to
  `"allow"`" — edits, `bash`, `webfetch` and `websearch` all run without
  asking. Only `doom_loop` and `external_directory` default to `ask`, and the
  only default `deny` is reading `*.env`. Press Tab for **Plan**, which moves
  all file edits and all bash commands to `ask`, or write your own rules in
  `opencode.json`; `--auto` approves anything not explicitly denied. Source:
  [permissions](https://opencode.ai/docs/permissions/) and
  [agents](https://opencode.ai/docs/agents/) (both checked 2026-09-20).
- **Sandbox: none, and the project says so itself.** Its security policy states
  "OpenCode does **not** sandbox the agent. The permission system exists as a UX
  feature to help users stay aware of what actions the agent is taking ... it is
  not designed to provide security isolation", and "If you need true isolation,
  run OpenCode inside a Docker container or VM". Read the prompts as awareness,
  not a boundary, and put the limit outside the tool — rungs 6 and 7 of
  [use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order).
  Source:
  [SECURITY.md](https://github.com/anomalyco/opencode/blob/dev/SECURITY.md)
  (checked 2026-09-20).
- **Install carefully:** the name collides with an older separate project;
  install from opencode.ai to get the right one. The site's own docs no longer
  carry that warning, so it is on you.
- **Two major versions, one command.** The docs open with "New OpenCode v2 is
  now available" and warn that "OpenCode 1 and OpenCode 2 both use the
  `opencode` command and cannot be installed side by side under their default
  command"; the version 1 install routes "can conflict with or replace an
  OpenCode 2 installation". The site's
  [changelog](https://opencode.ai/changelog) reached 2.1.2 on 2026-10-21,
  while GitHub's latest release is still 1.19.3 from 2026-10-16, and its 2.0.30 entry
  removes the `/share` command and publishes a config schema that accepts both
  versions' formats during migration. Run `opencode --version` before you
  follow a tutorial, and read this page's permission notes as OpenCode 1
  behavior (checked 2026-10-22).
- **New steward, same tool.** The repository moved from `sst/opencode` to
  `anomalyco/opencode` and the site footer now reads "©2026 Anomaly" (checked
  2026-10-22). Old links still resolve, but a tutorial that names the old owner
  predates the move — and the company behind it is the same one selling the Zen
  models, which is worth knowing when you read its benchmarks.
- Terminal comfort helps, and agent quality tracks the model you pick.

## Lower-risk starter configuration

- Use **Plan mode** first (Tab) — it moves all file edits and all bash commands
  to a prompt. The default Build agent does not: most permissions ship as
  `"allow"`.
- For private code, bring your own key or run a local model rather than the
  free Zen models (which may train on your data).
- Install only from opencode.ai — there is a name collision with an older
  project.
- Work in a scratch project first and review actions before building.
- Keep secrets out of prompts; set a provider spending cap if you pay per
  token. Keys you add at sign-in are written to your OpenCode credentials file
  (`~/.local/share/opencode/auth.json`), so treat that path as a credential
  store. Source: [CLI](https://opencode.ai/docs/cli/) (checked 2026-09-20).

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Run a local model with Ollama](tools/local-models/ollama.md)
