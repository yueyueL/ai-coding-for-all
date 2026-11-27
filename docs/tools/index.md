---
title: "AI coding tools: which one to start with"
sidebar_position: 1
description: Which AI coding tool to start with, by the job you have — where the work happens, the cheapest honest start, and how chat, editors, agents and app builders differ.
---

import HashForward from '@site/src/components/HashForward';
import JobChooser from '@site/src/components/ShelfIndex/JobChooser';
import StartHere from '@site/src/components/ShelfIndex/StartHere';
import ToolKindsTable from '@site/src/components/ToolKindsTable';

<HashForward prefixes={['#shelf-entry-', '#shelf-group-', '#shelf-filter']} to="/docs/tools/technical-inventory" byRowHome byShelfHome />

## Short answer

<StartHere>

**If this is your first AI coding tool, start with a
[chat assistant](./chat-assistants/index.md).** It works in a browser on a
phone or computer, needs no installation or card, and teaches the same
describe → run → check loop used by every more powerful tool.

- **Use a screen reader, voice or switch input?** Start with
  [voice, screen readers & alternative input](./accessible-input/index.md), then
  the [accessible AI coding route](learn/collections/accessible-ai-coding.md).
- **Comparing tools?** Each category below opens with the tools it has a
  guide for, side by side — [coding agents](./terminal-agents/index.md#short-answer),
  [editors](./editors/index.md#short-answer),
  [chat assistants](./chat-assistants/index.md#short-answer) — and every tool
  page has a Compare tab where you choose the tools.
- **A student?** [Student offers](/opportunity-navigator/for/students) lists
  the free and discounted plans some of these tools give students.
- **Know what you are looking for already?**
  [Search and filter every tool on the Landscape →](/landscape)

</StartHere>

## Pick the job

Each job opens the guide, or the part of a guide, that answers it.
The thirteen guides on this page are the ones in this list and the three
under it, for what comes next.

<JobChooser>

| What you need | Open this guide | Where the work happens | Cheapest start |
| --- | --- | --- | --- |
| Ask questions, understand code, or make one tiny page | [Chat assistants](./chat-assistants/index.md) | The provider's web app | A free plan; some work briefly without an account |
| Help inside the editor you already use | [Editors & IDE assistants](./editors/index.md) | Your editor; the model usually in the provider's cloud | GitHub Copilot Free in VS Code, with no payment method |
| An editor rebuilt around AI | [Editors & IDE assistants](./editors/index.md#choose-by-how-much-control-to-hand-over) | A separate desktop editor | A free plan with monthly limits, or an open-source editor on your own key |
| Hand a task to an agent on your computer | [Coding agents](./terminal-agents/index.md) | Your terminal or a desktop app | OpenCode's free models, or any open-source agent on a local model |
| Hand an issue to a cloud agent | [Coding agents](./terminal-agents/index.md#or-hand-it-to-a-cloud-agent) | The provider's sandbox; a pull request comes back | GitHub Copilot cloud agent on Copilot Student (free for verified students) or Copilot Pro (US$10 a month); not in Copilot Free |
| Build an app by describing it | [App builders](./app-builders/index.md) | The builder's cloud, which also hosts the app | A free plan's credits; export the source early |
| Keep the model on your own laptop | [Local & open-weight](./local-models/index.md) | Your machine | Free software; the laptop's memory is the limit |
| A first review of a pull request | [Review, test & secure](./quality/index.md) | Your code host, through a review service | CodeRabbit's bounded free use, and its public-repository benefit |
| Tests and linters | [Review, test & secure](./quality/index.md#test-and-lint) | Your machine or CI | Open-source test runners and linters, with no account |
| Keep secrets and risky dependencies out | [Review, test & secure](./quality/index.md#secure-the-code-and-what-it-depends-on) | Your machine or CI | Gitleaks and OSV-Scanner, with no account |
| Give a continuing assistant a project task across files and apps | [Always-on personal agents](./personal-assistants/index.md) | A continuing cloud workspace; connected apps only as granted | A worked no-account exercise; live access and allowances are on each card |
| Understand or clean up a codebase you did not write | [Understand a codebase](./codebase/index.md) | Your machine, or a hosted index of the repository | A free repository packager, from a web page or the command line |
| Work by voice, screen reader or switch | [Voice, screen readers & alternative input](./accessible-input/index.md) | Your device | What your operating system ships, or free software |
| Plug extra abilities into an assistant you use | [MCP servers & registries](./mcp-servers/index.md) | Your machine, or a hosted server | The tutorial builds one server for $0 |

</JobChooser>

Once something works, three guides cover what comes next:

- **Your product calls a model and its behaviour can vary:**
  [AI evals & observability](./evals-observability/index.md), after you can
  state what a good result means.
  Task suites, repeated trials, graders, and traces, for software whose
  output changes when the model does.
- **You need a public URL:** [Hosting & deployment](./hosting-deployment/index.md),
  static or application hosting by what has to run.
- **The project must remember shared data or sign-in:**
  [Databases & sign-in](./backend-data/index.md) — but start with SQLite if only
  one device needs the data.

Adding a model-backed feature to your own app is a build job rather than a
tool choice:
[Build with AI models: the application stack](./technical-inventory.md) says
which layers a first feature needs, which can wait, and where to start on each.

If your code, prompts or files must not reach any cloud service, the
[private and local route](learn/collections/private-and-local.md) puts the
local-model, offline-reference and network checks in one order.

## How the ways of working differ

The same model can sit behind several surfaces; what changes is what the tool can see,
what it may change, and how much you check per step. The last-but-one column
is the Handbook's [autonomy dial](handbook/understand/the-tool-landscape.md#one-dial-behind-the-categories).
Structural, checked 2026-09-24; personal-bot row added 2026-10-18. Prices and
limits live on the dated entries; each tool page quotes its kind's row.

<ToolKindsTable />

An agent that runs a model on your own machine also needs the memory for it;
[local models](./local-models/index.md) gives the sizes.

Checking tools — review, tests, scanners — sit off the dial: they apply at
every setting, and matter more the further right you turn it.

## Browse everything

The field-wide inventory is the **[Landscape](/landscape)**: every tool,
whether or not it has a guide here, with its official evidence and check date.
The layers people combine when they build AI-backed software — foundation
models, agent frameworks, retrieval, sandboxes, guardrails, model
customization and more — are on
[the AI application stack](./technical-inventory.md), which links each
layer to the page that lists it.

## Evidence and important caveats

**Tools is the software-work-surface shelf: software whose primary purpose is
to help you build, evaluate, ship, or run work.** [Resources](learn/index.md)
is material to study, and [Opportunities](opportunities/index.md) is access or
participation you qualify for, claim, or join — such as an API key, compute, or
a student offer. Hosted notebook compute, such as Google Colab and Kaggle,
lives with [cloud-compute opportunities](opportunities/cloud-compute/index.md),
because the scarce thing there is a quota or an account; notebook software
itself is on [Places to write and run code](./ai-stack/write-and-run-code.md#notebooks).

Every guide answers the same five questions — **what job the tool does, the
cheapest legitimate way to access it, what code and data it can see, what it
is allowed to change, and when we last checked those claims** — and the
[Handbook's tool landscape chapter](handbook/understand/the-tool-landscape.md)
teaches the concepts behind them. If a word in a table stops you, the
[glossary](start-here/glossary.md) defines it in a paragraph.

The [guided path](start-here/paths/the-full-path.md) stays free from beginning
to end, and these guides put a useful free route first. That is not a boundary
on the Landscape: paid products and unknown access details appear there when
their cards say exactly what the official evidence establishes.

**Paid reference.** A page on this site may document a paid product when it
matters to understanding the field.
[Claude Code](./terminal-agents/claude-code.md) is one such reference; these
pages name a free alternative, and inclusion is not a recommendation to buy.

The guides are ordered by how people arrive at them, and entries within a
guide are not scored against each other: a chat assistant and a terminal agent
are not competing for the same job. General developer software without AI
features, and public datasets, are outside this section; the
[public data and APIs collection](learn/collections/public-data-and-apis-for-projects.md)
covers the second.
