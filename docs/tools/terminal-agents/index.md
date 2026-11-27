---
title: "Coding agents: on your computer or in the cloud"
sidebar_position: 1
description: Agents that work in your repository — reading files, editing, running commands and tests — on your own computer or in a provider's cloud workspace, compared by access route, where they run, and what they can change.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import StartHere from '@site/src/components/StartHere';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import terminalDesktopAgentsShelf from '@generated/materials-index/default/shelf-terminal-desktop-agents.json';
import remoteBackgroundAgentsShelf from '@generated/materials-index/default/shelf-remote-background-agents.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

A coding agent does not just suggest code — it **acts**: reads your
repository, edits files, runs commands and tests, and reports back,
asking approval as it goes. Some run on your computer — in the terminal,
a desktop app, or several at once; others are cloud agents that take a
task, work in their own sandbox and hand back a pull request. This
is the fastest-moving category in AI coding, and the one where
capability differences between tools are largest.
[Understanding coding agents](handbook/grow/understanding-agents.md)
explains the machinery, [working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
trains the habits, and this page compares the actual tools.

## Short answer

<StartHere>

**For a first agent session with no API key and no card, use the Copilot Free
agent in VS Code with the
[steer tutorial](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)**;
the entries below list each tool's own gate.

</StartHere>

<GuidedToolsTable />

## What do you want the agent to do?

On your computer, the choice is by job: an agent in the terminal, skills or
plugins for an agent you already run, several agents side by side, a desktop
or phone app, or a research harness built to be measured. Counts are live.

<ShelfRoutes data={terminalDesktopAgentsShelf} />

For Claude Code, the default place to find skills and plugins is Anthropic's
[plugin directory](#shelf-entry-claude-plugins-official), which lists its own
plugins beside partner and community ones; Anthropic says it cannot vouch for
what each plugin includes, so trust one before you install it. To read how a
skill is built before writing your own, its example skills and template are
in [anthropics/skills (map)](/landscape?q=anthropics%2Fskills#landscape-entry-anthropic-skills-repository),
free to read without an account.

### Or hand it to a cloud agent

For a continuing assistant across project notes, files and apps, see
[always-on personal agents](../personal-assistants/index.md),
including Muse and Grok Bot. The cloud agents below focus on repository
changes that come back for review.

A cloud agent works in the provider's sandbox and hands back a branch or pull
request, so you review the finished change rather than each step. Start where
the task already lives: an issue in your code host or tracker, or the
service's own workspace.

<ShelfRoutes data={remoteBackgroundAgentsShelf} />

If you already use Claude Code or Gemini CLI, each has a GitHub Action that
runs the same agent in your own repository's workflows, answering a mention
in an issue or pull request.
[Claude Code GitHub Actions](#shelf-entry-claude-code-github-actions) has no
general free tier: it needs a Claude API key or a Pro, Max, Ultra, Team or
Enterprise plan. Approved open-source contributors can use the six free months
of Claude Ultra from [Claude for Open Source](opportunities/memberships/index.md#shelf-entry-anthropic-claude-for-open-source)
([setup docs](https://code.claude.com/docs/en/github-actions) and
[program page](https://claude.com/contact-sales/claude-for-oss), checked
2026-11-19).
[run-gemini-cli](#shelf-entry-run-gemini-cli) takes a Gemini API key. Its
README still points to AI Studio's free quota, but whether Gemini CLI accepts
an unpaid key since June 2026 is unconfirmed (see [Gemini CLI](./gemini-cli.md));
its card carries the terms for unpaid use and the security advisory that sets
the minimum version.

## Where the agent runs

Compared by where the work happens, not by product; each entry's card has its
own dated account gate and data terms.

| Where it runs | What it can change | What you review | Where your keys and secrets are |
| --- | --- | --- | --- |
| [In your terminal](#shelf-group-terminal-desktop-agents-terminal) | Files in the repository and anything a command can reach, as you approve | Each command and each diff as it goes | On your machine, within reach of every command it runs |
| [In a desktop or phone app](#shelf-group-terminal-desktop-agents-desktop) | The same as a terminal agent; a phone client mirrors a session running on your computer | Each step, in a window or on your phone | On the computer running the session |
| [Several at once](#shelf-group-terminal-desktop-agents-parallel) | One copy of the repository per agent, usually a git worktree each | Several finished diffs, one per agent | On your machine, shared by every agent |
| [In the cloud, from an issue](#shelf-group-remote-background-agents-issue) | A branch in the provider's runner, opened as a pull request | The whole pull request | In the code host's settings, only the ones you grant |
| [In the cloud, in its own workspace](#shelf-group-remote-background-agents-workspace) | A copy of the repository in the provider's sandbox | The branch or pull request it returns | In the service, only what you give it |

## Choose by the access and execution boundary

| Situation | Choose this shape | Check before use |
| --- | --- | --- |
| Existing consumer or organization entitlement | Provider-linked terminal agent | Whether the exact login route works, current quota, age, and region |
| Free API key and any ordinary laptop | Open-source bring-your-own-provider agent | Separate provider terms, key storage, command approval, and spend limits |
| Code cannot leave the machine | Local-model agent | RAM, model capability, network extensions, and sandbox boundaries |
| Prefer a graphical approval surface | Desktop agent environment | Repository permissions, provider path, telemetry, and rollback |
| Hand work to a remote service | Cloud agent | Source upload, secret access, execution isolation, logs, and billing |

The entitlement you already hold usually names the provider-linked agent: a
ChatGPT Plus or higher plan signs in to [OpenAI Codex CLI](./openai-codex.md)
(Free and Go list Codex only in the desktop app), a Copilot
plan runs [GitHub Copilot CLI](./github-copilot-cli.md), and a paid Claude
plan runs [Claude Code](./claude-code.md). To hand work to a remote service
instead, [GitHub Copilot cloud agent](#shelf-entry-copilot-cloud-agent) takes
an issue and returns a pull request, and [OpenHands](./openhands.md) is an
agent you can run on infrastructure you operate; [Jules](./jules.md) is
read-only and winds down on December 31, 2026. Whether a free plan counts, and what it
allows, is on each entry's dated account gate — check it before you install
any of them.

## Choose something else if...

If [Git](start-here/glossary.md#git), [diffs](start-here/glossary.md#diff),
commands, and approval prompts are new, start with an
[editor assistant](tools/editors/index.md), and learn the safety net every
agent here assumes in
[preserve and compare a working version](tutorials/basics/your-first-git-commit.md);
the [working-with-agents skill](handbook/grow/understanding-agents.md#manage-one-safely)
covers the approvals. If code must not
leave the machine, use the complete
[private-and-local route](learn/collections/private-and-local.md), not merely
a tool labeled local.

## The complete shelf

<ShelfLandscape
  data={[
    terminalDesktopAgentsShelf,
    remoteBackgroundAgentsShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

**Hosted routes and their gates.**
No hosted default has passed our current access walkthrough. In plain words:
we have not yet started any agent on its maker's own hosted model from a
clean machine and confirmed the route ourselves. Google's consumer Gemini CLI
login ended on 2026-06-18, and its replacement, the Antigravity CLI route, has
not passed that walkthrough yet. The verified $0 exercise uses [Aider](./aider.md) with a
free API key — [Google AI Studio](opportunities/model-apis/google-ai-studio.md)
or [Groq](opportunities/model-apis/groq.md), both 18+ — which runs on any
laptop; note that Aider's repository has had no push since 22 May 2026
(checked 2026-11-12). A fully **local** $0 route is heavier than it looks:
agentic editing wants roughly 32 GB of RAM (Devstral Small 2 or Qwen3-Coder
30B), and at 8 GB a local model is a code helper, not an agent — see
[choosing an open coding model](tools/local-models/choosing-an-open-coding-model.md).
Compare hosted options only after checking their current account gate.

This category changes quickly. A product can remain installable while its login
route, free allowance, owner, repository, or documentation moves. Each dated
card records the current route without turning this overview into a second
status inventory.

Every agent can edit files and run commands. Keep approval or sandbox modes on,
work in a restorable branch or disposable project, and review the diff.

Whether an agent helps on your code is a separate question from which one to
install. [What agents change](handbook/understand/what-the-research-says.md#what-agents-change)
keeps the dated studies of agents in real repositories, with their limits, and
[making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md)
says how much a quoted SWE-bench or Terminal-Bench score can carry — and how
to run the comparison that does settle it, on your own code.

## How a terminal agent actually works

```mermaid
flowchart TD
accTitle: The agent loop
accDescr: You describe a task; the agent plans, edits files, runs commands and tests; if it works you review and approve, otherwise it replans.
    Y["You: describe a task"] --> P["Agent plans"]
    P --> E["Edits files"] --> R["Runs commands & tests"] --> C{Works?}
    C -->|No| P
    C -->|Yes| Rev["You review & approve"]
```

The loop is shared; the access boundary is not. Before installing, verify the
exact authentication route, whether model use is included or billed
separately, where commands execute, which files and secrets the agent can read,
and how to recover a bad edit. Repository activity is only one maintenance
signal: release notes, security notices, ownership, archived status, and a
working installation path matter more than a single recent commit.

## Before you hand over the keys

Every agent here edits files and runs commands — on your machine, or in a
sandbox that holds a copy of your code and any secrets you grant. Read
what they propose before approving, keep a sandbox or approval mode on, and
review the diffs —
[security basics](handbook/practice/security-basics-for-ai-coding.md)
covers the specific risks,
[understanding coding agents](handbook/grow/understanding-agents.md)
explains the machinery, and
[verify everything](handbook/practice/verify-everything.md) is not
optional just because the tool looks confident. When you want those steps in
order, including how to test that a sandbox actually refuses,
[use coding agents safely](learn/use-coding-agents-safely.md) is the route
through them.
