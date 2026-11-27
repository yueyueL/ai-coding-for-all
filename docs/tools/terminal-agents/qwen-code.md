---
title: Qwen Code
sidebar_position: 11
description: Apache-2.0 multi-provider coding agent for terminal, headless, IDE, desktop, daemon, SDK, and messaging workflows.
level: intermediate
language: English (documentation is available in several languages)
cost: free
access: "The Qwen Code framework is free and needs no Qwen account to install or use with a local compatible model. Hosted inference is separate: the free Qwen OAuth allowance ended on 2026-04-15, and Qwen OAuth now needs an active Plus or Pro subscription from chat.qwen.ai. Otherwise use a local endpoint, QwenCloud, Alibaba Model Studio or another provider, and apply that provider's account, region, quota, billing, and data terms."
source: "https://github.com/QwenLM/qwen-code"
tags: [intermediate, free, tools, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_account: none
access_account_source: "https://qwenlm.github.io/qwen-code-docs/en/users/support/tos-privacy/"
access_region: "Open-source CLI with no local country gate; QwenCloud, Alibaba Cloud ModelStudio, Vertex AI, and BYOK endpoints follow each provider’s regional terms"
access_region_source: "https://qwenlm.github.io/qwen-code-docs/en/users/configuration/auth/"
access_status: open
last_checked: "2026-11-28"
---

Qwen Code is an Apache-2.0, multi-provider coding-agent framework maintained by
the Qwen team. It can inspect and edit a repository, run shell commands and
tests, use MCP servers, coordinate subagents and workflows, and operate through
interactive or headless terminal sessions.

The same framework also powers official IDE and desktop integrations, an
experimental `qwen serve` daemon, TypeScript, Python and Java SDKs, and
messaging bots. Those are interfaces to Qwen Code, not separate agents or
separate free offers.

## Why it's here

Qwen Code is useful when you want one agent client that can switch between
OpenAI-, Anthropic-, Gemini-, Qwen- and other compatible APIs, including local
Ollama, vLLM and LM Studio endpoints. The framework is open source and can be
used locally without first opening a Qwen account.

Two corrections matter:

- the former free Qwen OAuth allowance was discontinued on **April 15,
  2026**; Qwen OAuth now signs in as "Qwen Account with Subscription", which
  needs an active Plus or Pro subscription from chat.qwen.ai (checked
  2026-11-28); and
- the current documentation identifies classifier-driven **Auto Mode** as the
  out-of-box approval default, so a fresh session is not necessarily waiting
  for manual approval before every action.

[v0.28.7](https://github.com/QwenLM/qwen-code/releases/tag/v0.28.7) was the
latest stable release (checked 2026-11-28). The v0.21.8 release notes, from
August 2026, included a fix for explicitly distrusted workspaces
incorrectly inheriting trust from a parent directory. This is an actively and
rapidly changing agent; check releases and update or pin deliberately.

## Install and choose an interface

Official standalone installers cover Linux, macOS and Windows. Homebrew and
npm routes are also documented; npm requires Node.js 22 or later:

```bash
npm install -g @qwen-code/qwen-code@latest
```

Run `qwen` inside a project for an interactive session or use `qwen -p` for a
headless request. Verify that the repository is `QwenLM/qwen-code` and the npm
package is `@qwen-code/qwen-code` before executing an installer.

Qwen Code began from Gemini CLI 0.8.2 but stopped syncing with that upstream at
Qwen Code v0.1 and now develops independently as a multi-protocol,
multi-platform framework. It is a distinct product, not a current Gemini CLI
distribution.

## Cost, accounts, cards, and regions

| Route | What is included | Account and payment boundary |
| --- | --- | --- |
| Public framework plus local model | Apache-2.0 client and local execution; no per-token fee from Qwen Code | No Qwen account. You supply the compatible model server, hardware, electricity, storage and connectivity. |
| Qwen Account with Subscription (Qwen OAuth) | Qwen Code and Agent through a Qwen subscription, with no API key to configure | Needs a Qwen account with an active Plus or Pro subscription from chat.qwen.ai; usage follows that plan. The legacy free Qwen OAuth allowance was discontinued on April 15, 2026. |
| Alibaba Model Studio Qwen-Coder quota | For new users in the Singapore region, one million tokens per [Qwen-Coder model](https://www.alibabacloud.com/help/en/model-studio/qwen-coder), valid 90 days from activation, model release or approval, whichever is later, under the [free-quota rules](https://www.alibabacloud.com/help/en/model-studio/new-free-quota) (checked 2026-11-28) | Requires a Model Studio account with completed account information and a general API key; Coding Plan and Token Plan keys do not use this quota. Free Quota Only is off by default; turn it on to prevent paid overage. |
| Alibaba Cloud Coding Plan Pro | Fixed-fee coding-model access: [currently](https://www.alibabacloud.com/help/en/model-studio/coding-plan) USD 50/month, 6,000 requests per five hours, 45,000/week and 90,000/month (checked 2026-11-28) | Paid, limited-availability and non-refundable. Slots restock daily first-come. Use the plan-specific key and endpoint; a general Model Studio key can incur pay-as-you-go charges. |
| Other hosted or custom provider | The provider's model, quota and service | Requires whatever account, key, region, payment method, card and legal eligibility that provider sets. |

The Model Studio quota and Coding Plan are Alibaba Cloud provider offers. They
are not the former free Qwen OAuth allowance and are not benefits guaranteed
by the Qwen Code licence. A single agent request can result in several model calls,
so a request quota is not the same as a prompt count.

The framework publishes no complete global country or age list. Public source
access, package and network availability, local law, export controls, and each
hosted provider's account and region rules are separate questions.

## Capability and compute boundary

The maintained project documents interactive and headless use, IDE plugins,
the desktop app, an experimental shared-session daemon, SDKs, messaging bots,
MCP, hooks, LSP integration, Plan Mode, worktrees, computer use, subagents,
agent teams, dynamic workflows, auto-memory, auto-skills and built-in skills.

These features run commands and change files on the user's computer or in an
environment the user connects. Qwen Code does not include a reusable cloud VM,
GPU, notebook, dataset, storage allocation, research grant or transferable
compute credit. Local inference consumes your CPU, GPU, RAM and disk; hosted
inference consumes the selected provider's quota and can create charges.

Daemon, SDK, extension, bot and computer-use surfaces expand the actions and
credentials in scope. Treat experimental or integration-specific behavior as
changeable, and do not equate a successful agent run with a correct, secure,
licensed or production-ready result.

## Approval and sandbox boundaries

Qwen Code currently documents five approval modes:

- **Plan:** read-only analysis until the user explicitly exits Plan Mode;
- **Ask Permissions:** manual approval for tool actions;
- **Auto-Edit:** automatic file edits with approval for shell commands;
- **Auto:** an LLM classifier auto-approves actions it classifies as safe and
  blocks risky actions; this is the documented fresh-install default; and
- **YOLO:** full automation, intended only for controlled trusted work.

Asking the model in prose to “make a plan” does not itself enter read-only Plan
Mode. Explicitly select Plan or Ask Permissions before inspecting an unfamiliar
repository. A classifier decision is not human review.

Sandboxing is opt-in through a command flag, environment variable or setting.
On macOS, the default Seatbelt profile restricts writes outside the project but
still permits most operations and outbound network access. Container mode
mounts the workspace and `~/.qwen` so settings and authentication persist.
Sandboxing reduces risk; it does not remove access to project content, mounted
credentials, dependencies, network services or every host capability.

## Keys, telemetry, and provider data

Use environment-variable references or a protected local environment file for
API keys. Authentication setup can save a key in the `env` section of
`settings.json`, where it is plaintext and may be copied by settings sync.
Never commit keys, place them in prompts or screenshots, or give a task broader
credentials than it needs.

Qwen Code's optional product telemetry covers command, performance, error,
crash and general usage patterns. Its privacy page says this telemetry does not
collect source code, prompts sent to models, model responses or personal
information, and says Qwen Code itself does not use prompts, code or responses
for model training.

That is not a universal no-data promise. Prompts and selected repository
context still go to the inference service you configure, and that provider's
terms determine collection, retention, training, location and deletion. Turning
off Qwen Code telemetry does not turn off provider processing. A local endpoint
is the only route here that avoids sending inference requests to a hosted
provider.

## Licence and output boundary

The Qwen Code repository is licensed under Apache-2.0. Follow its licence,
notice, attribution, patent and trademark conditions when modifying or
redistributing the framework.

Do not extend that licence to every selectable model, API, extension,
dependency, documentation page or generated patch. A Qwen model can have a
different model-specific licence, and third-party providers retain their own
service terms. Review output origin, dependency licences, attribution,
security, tests and project policy before publishing or merging changes.

## Lower-risk first task

1. Start in a disposable branch with a clean `git status` and no secrets in the
   repository.
2. Use a local model if suitable, or create a scoped and revocable provider key
   with billing controls.
3. Explicitly enter Plan Mode to inspect repository instructions, setup scripts
   and dependencies before allowing changes.
4. Switch to Ask Permissions for one bounded edit, with named files, tests and
   exclusions.
5. Enable the most restrictive usable sandbox, remembering its mounts and
   network behavior.
6. Read every command, diff, test result, dependency and external effect before
   accepting the work; revoke unused provider and integration credentials.

## Learning and community boundary

The public multilingual documentation and repository examples cover product
setup and operation, and built-in skills supply reusable agent instructions.
They are references, not an instructor-led course, assessed curriculum,
certificate, academic credit or employment credential.

Ordinary issues and pull requests support community participation. Suspected
security vulnerabilities have a dedicated reporting portal in the repository's
security policy. Neither route promises a mentor, response time, private
support, employment or a bounty payment.

## Related

- [Qwen Code repository](https://github.com/QwenLM/qwen-code)
- [Authentication and provider routes](https://qwenlm.github.io/qwen-code-docs/en/users/configuration/auth/)
- [Approval modes](https://qwenlm.github.io/qwen-code-docs/en/users/features/approval-mode/)
- [Sandboxing](https://qwenlm.github.io/qwen-code-docs/en/users/features/sandbox/)
- [Terms and privacy boundary](https://qwenlm.github.io/qwen-code-docs/en/users/support/tos-privacy/)
- [Working with agents](/docs/handbook/grow/understanding-agents#manage-one-safely)
- [Where your code goes](/docs/handbook/practice/where-your-code-goes)
- [Security basics for AI coding](/docs/handbook/practice/security-basics-for-ai-coding)
