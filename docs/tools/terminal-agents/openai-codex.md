---
title: OpenAI Codex CLI
sidebar_position: 3
description: OpenAI's open-source terminal coding agent — edits files and runs commands in a sandbox; the plan page lists the CLI from ChatGPT Plus up, and Free and Go only in the desktop app.
level: advanced
language: English (works with prompts in many languages)
cost: freemium
cost_source: "https://learn.chatgpt.com/docs/pricing"
access: "Install the Apache-2.0 CLI, run `codex`, and sign in with a ChatGPT plan from Plus up or use a paid API key; the configuration docs also describe `--oss` for a local model served by Ollama or LM Studio. The plan page now lists Codex for Free and Go only in the desktop app (checked 2026-11-28)."
source: "https://github.com/openai/codex"
tags: [advanced, freemium, tools, ai-free-tier, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "ChatGPT-supported countries and territories"
access_region_source: "https://help.openai.com/en/articles/7947663-chatgpt-supported-countries"
access_status: open
access_account: free
access_account_source: "https://learn.chatgpt.com/docs/pricing"
last_checked: "2026-11-28"
---

Codex CLI is OpenAI's Apache-2.0 coding agent for the terminal. It reads a
project, edits files and runs commands. Codex also has a desktop app, an
editor extension and a cloud interface; access differs by client.

## Why it's here

Use it for a small repository task that needs both code changes and checks.
Its sandbox and approval controls let you set the boundaries before work
starts. Learn the workflow with one change before delegating a larger job.

## How to access it

Choose the interface you want, then check the [access route below](#free-and-affordable-access):

- **Terminal:** follow the [CLI installation guide](https://learn.chatgpt.com/docs/cli),
  open a project directory and run `codex`. The installer supports macOS/Linux
  and Windows, with npm and Homebrew alternatives.
- **Inside your editor:** use the [IDE extension](https://learn.chatgpt.com/docs/ide).
- **A graphical workspace:** use the [desktop app](https://learn.chatgpt.com/docs/app).
  Cloud tasks are a separate surface and require ChatGPT sign-in.

For the CLI, sign in with an eligible ChatGPT account or use an API key.
Check the active method with `codex login status`; the official
[authentication guide](https://learn.chatgpt.com/docs/auth) explains the
account and workspace controls attached to it.

## Free and affordable access

- **Included ChatGPT access:** the [current plan page](https://learn.chatgpt.com/docs/pricing)
  lists Free and Go for GPT-6 Luna in the desktop app, subject to rollout.
  Plus is the first personal plan listing the CLI, editor extension, web
  and iOS. Its model options include GPT-6.3 Astra, GPT-6.2 Sol and GPT-6 Luna
  (checked 2026-12-12). Check the picker in the workspace you plan to use.
- **API key:** local Codex work uses separately billed API usage, outside
  included ChatGPT allowances. This does not include cloud integrations
  such as GitHub review or Slack. Read the
  [OpenAI API entry](opportunities/model-apis/openai-api.md) before setting up billing.
- **Your own local model:** the CLI's `--oss` option uses Ollama or LM Studio.
  Follow the [configuration docs](https://learn.chatgpt.com/docs/config-file/config-advanced)
  and [choose a model your machine can run](tools/local-models/choosing-an-open-coding-model.md).
- **Targeted programs:** compare
  [student credits](opportunities/students/openai-codex-for-students.md),
  [Codex for Open Source](opportunities/funding-grants/openai-codex-for-open-source.md)
  and [Codex Ambassadors](opportunities/fellowships-mentorships/openai-codex-ambassadors.md).
  Their dated guides distinguish eligibility, benefits and current intake;
  an award is not access to every client or model.

<details>
<summary>Plan prices and credit details</summary>

The plan page lists Free at $0, Go at $8 and Plus at $20 per month; Pro has
$100, $200 and $500 monthly options. Business, Enterprise and Edu packaging
is separate. These are listed USD prices, not a quota guarantee
(checked 2026-11-28).

The student offer is $100 / 2,500 ChatGPT credits, one grant per eligible
student, expiring after 12 months. Enrollment **and residency** must be in
the United States or Canada. Selected open-source maintainers can receive
six months of Pro; the program guides above give the exact conditions.

Usage depends on the model, task and context. The plan's estimates are not
fixed message counts. Check its usage dashboard, or `/status` in the CLI,
before a long run; API token prices do not estimate included subscription tasks.

</details>

## Lower-risk starter configuration

1. Start in a disposable practice project or a fresh branch.
2. Inspect `/permissions`. Use `read-only` to examine an unfamiliar project;
   for edits, the official lower-risk preset is `workspace-write` with
   `on-request`. Review the effective network permissions too; web search,
   plugins and remote browsers have separate controls.
3. Give it one change, a completion condition and a command that checks it.
4. Read the diff and run the check before accepting the result. With an API
   key, watch usage and keep a budget; never paste secrets into prompts.

The [sandboxing guide](https://learn.chatgpt.com/docs/sandboxing) separates
file/network boundaries from when approval is requested.
[Where the dials actually are](handbook/practice/security-basics-for-ai-coding.md#where-the-dials-actually-are)
connects the CLI, app and configuration names. Full access removes those
sandbox boundaries; approval without a sandbox is a different choice.

## Learn it

- **Review a page on two screens.** The
  [responsive design walkthrough](https://learn.chatgpt.com/use-cases/frontend-designs)
  uses a reference image, the project's own styles and Playwright. Try one
  task, such as finding a free course. Ask for a phone and a desktop
  screenshot before and after the change. Check that you can reach the same
  result using only the keyboard.
- **Choose a model for the task.** In the CLI, type `/model` to see your
  options. The [model guide](https://learn.chatgpt.com/docs/models) suggests
  GPT-6.2 Sol for everyday coding. If GPT-6.3 Astra is available, try
  Persistent mode for work with several steps, such as tracing a bug,
  fixing it and running the regression test (checked 2026-12-12).
- **Try one small change:** our
  [guided coding-agent task](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
  walks through scoping, reviewing and checking a change. Its opening facts
  state the device, time, product access and experimental testing status.
- **Take a Codex-specific course:**
  [Get Started with Codex (OpenAI Academy)](learn/courses/index.md#shelf-entry-openai-academy-get-started-with-codex)
  covers repository context, completion criteria and verification. Course
  enrollment and the lab's tool access are separate.
- **Understand the permissions:** use the
  [sandboxing and approvals documentation](learn/documentation/index.md#shelf-entry-openai-codex-sandboxing-docs)
  before giving an agent repository access.

## Good to know

- **Data controls follow the sign-in method.** The
  [authentication guide](https://learn.chatgpt.com/docs/auth) distinguishes
  ChatGPT workspace policies from API-organization retention and sharing
  settings. Review the current
  [data-use explanation](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance)
  before sharing private code. A local client can still send files to a
  hosted model.
- **Capabilities change.** Codex supports repository instructions, skills,
  plugins, MCP connections and cloud tasks; check the official
  [changelog](https://learn.chatgpt.com/docs/changelog) when a saved setup
  stops working.

<details>
<summary>Older configurations and the guide's maturity evidence</summary>

GPT-5.5 retired from Codex with ChatGPT sign-in on 14 October 2026. Update
saved models, custom agents and scripts that still select `gpt-5.5` using
the [current models page](https://learn.chatgpt.com/docs/models). API-key
sessions were not affected.

The guide's established status reflects a sustained release history, not a
promise that every feature is stable. The 10 September check recorded plugin
management in CLI 0.153.0 and Windows background-server work in 0.154.0;
worktree support was explicitly experimental then. Follow the current
changelog before adopting those features.

</details>

## Create or edit image assets

Codex can generate images as well as code. Describe the asset in an
interactive session or name `$imagegen`; attach a reference to edit an
existing image. The official
[image-generation guide](https://learn.chatgpt.com/docs/image-generation)
covers app, CLI and editor-extension routes (checked 2026-11-28).

Start with one asset, such as a website illustration. Specify its purpose,
dimensions, style and what an edit must preserve. Review it at actual display
size, check text and transparent edges, and add meaningful alternative text.

Built-in image work shares general Codex limits; the
[current pricing FAQ](https://learn.chatgpt.com/docs/pricing#how-does-image-generation-count-toward-usage-limits)
excludes Free. The
[transparent-assets API recipe](https://developers.openai.com/cookbook/examples/multimodal/transparent-image-assets-for-campaigns-and-presentations)
is separate: it needs `OPENAI_API_KEY` and image-model access, with API
billing. That setup is not required for the built-in interactive route.

## Who to follow

For what changed in Codex and why, two people on the team post as it ships.
[Tibo Sottiaux](/people#person-tibo-sottiaux) built Codex and heads OpenAI's
Core Products and Platform organisation; he posts usage-limit resets and
context-window changes with the numbers attached, and gives long-form
interviews on how the harness is engineered.
[Jason Liu](/people#person-jason-liu) is a developer-experience engineer on
the Codex team and writes up agent workflows in public. For how agents like it
get attacked, [Johann Rehberger](/people#person-johann-rehberger) publishes
exploit write-ups with the full attack chain, each disclosed to the vendor
first.

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Model APIs and access routes](opportunities/model-apis/index.md)
