---
title: "Learn Claude Code — how an agent harness is built"
sidebar_position: 26
description: "A seventeen-lesson MIT-licensed course on building agent loops, tools, permissions, hooks, memory, teams, MCP, and a workflow runtime."
level: advanced
language: English, Chinese, and Japanese
language_codes: [en, zh-Hans, ja]
cost: free
cost_source: "https://github.com/shareAI-lab/learn-claude-code/blob/main/LICENSE"
access: "Read or clone the canonical root-level s01-s17 curriculum with no course account or card. Running examples requires Python dependencies plus a learner-supplied Anthropic API key and model budget; no subscription, API quota, hosted notebook, or compute is included. The docs and agents folders keep an older twelve-lesson transition track, and the hosted web app still shows an older twenty-session numbering; do not mix either numbering with the current course."
source: "https://github.com/shareAI-lab/learn-claude-code"
format: reading
made_by: open-project
tags: [advanced, free, courses, guides, by-open-project, reading]
maturity: experimental
access_region: "Public source has no course-specific country or institution gate; GitHub, package hosts, Anthropic-supported regions, account rules, export controls, and local law affect hands-on model use."
access_region_source: "https://github.com/shareAI-lab/learn-claude-code"
access_status: open
access_account: none
access_account_source: "https://github.com/shareAI-lab/learn-claude-code"
last_checked: "2026-11-28"
---

Learn Claude Code is a self-paced course on **harness engineering**: the code
around a model that turns it into a tool-using agent. It builds one mechanism at
a time rather than hiding the agent behind a finished framework.

It is an open project, not Anthropic's, and it does not teach you to use the
[Claude Code](tools/terminal-agents/claude-code.md) product. If that is what
you came for, start with
[Best practices for Claude Code](learn/external-guides/claude-code-best-practices.md),
Anthropic's own guide.

The current course is the repository's root-level `s01` through `s17` track.
Older links can still lead to a twelve-lesson transition track under `docs/`
and `agents/`, and the hosted web app (learn.shareai.run) still shows an older
twenty-session numbering. All are public, but chapter numbers and
implementations do not always correspond; start with the root folders and do
not splice the sequences together.

## Current seventeen-lesson path

The canonical sequence, as the repository listed it on 2026-11-28:

1. the agent loop and tool use (s01–s02);
2. permissions and hooks (s03–s04);
3. TodoWrite, subagents, skill loading, and context compaction (s05–s08);
4. memory (s09);
5. persisted tasks, background work, and cron scheduling (s10–s12);
6. agent teams (s13), which now also covers the team protocols, autonomous
   task claiming, and task-bound worktrees the old track taught separately;
7. MCP plugins (s14), then an integrated harness that reconnects every
   mechanism (s15), a workflow runtime (s16), and a goal loop (s17).

Each root lesson includes an English README with Chinese and Japanese
translations, runnable Python, and diagrams where needed; contributors are
asked to keep the three languages synchronized. The repository publishes a
table mapping old chapter numbers to new ones.

## Access and cost

The repository is MIT-licensed. Reading, cloning, and adapting the licensed
course material requires no course account, enrollment application, or payment
card.

Running examples is a separate boundary. The current quick start installs the
Python requirements and asks for an `ANTHROPIC_API_KEY` plus a model identifier
in `.env`. The learner supplies:

- a compatible computer, Python, package downloads, and network access;
- an [Anthropic API](opportunities/model-apis/anthropic-api.md) account, key,
  supported region, and usage budget;
- a disposable working directory and any external MCP services used later.

The course includes no Claude subscription, API credit, free token quota,
hosted notebook, VM, GPU, storage, model licence, provider SLA, or universal
payment rule. Reading remains free even when running the examples would incur
provider charges.

## Teaching code, not a production runtime

The repository explicitly simplifies or omits production mechanisms to keep the
learning path visible. Its contribution guide calls the simplifications
intentional, and the MCP lesson says it does not implement a real MCP transport.

The permission lesson is especially important: its simple rule checks are
illustrative and can be bypassed by command construction or indirect behavior.
The JSONL mailbox and team protocols are teaching implementations, not claims
about a vendor's private production internals.

Run the code in a temporary directory with narrowly scoped credentials. Do not
point an early lesson at a valuable repository or production service. Treat
model output, commands, file writes, dependencies, and network destinations as
untrusted until reviewed.

## Language, level, and support

This is an advanced programming course. It assumes Python, command-line tools,
Git, asynchronous behavior, and ordinary software-development fundamentals.
The final lessons combine several stateful mechanisms and are not a beginner
introduction to prompting.

The public repository provides issues and a contribution process, not an
instructor-led cohort. There is no grading, certificate, exam, academic credit,
assigned mentor, response guarantee, hardware, stipend, internship, or job
placement. Contributors are asked to open an issue first, keep changes focused,
synchronize languages, and disclose AI assistance; submission does not promise
review or merge.

## Lifecycle and reuse

The current repository was active when checked and the canonical seventeen-lesson
track is still settling beside the legacy track. Pin the commit used for study,
because lesson code, model identifiers, SDK behavior, provider APIs, and the
transition layout can change.

MIT governs repository content covered by its licence. It does not grant rights
to Anthropic models, outputs, third-party packages, MCP services, copied code,
datasets, trademarks, or provider infrastructure. Check each dependency and
input separately.

## Lower-risk study setup

- Start at root `s01_agent_loop`, not an old web chapter with the same number.
- Clone at a recorded commit and create a fresh virtual environment.
- Use a restricted provider key with external spend limits.
- Run examples in a disposable directory without unrelated credentials.
- Inspect every command and diff; do not treat the teaching permission matcher
  as a sandbox.
- Compare the integrated harness (s15) with the earlier minimal versions to see
  which control each mechanism adds—and which production controls are absent.

## Related

- [Build a tiny agent](tutorials/projects/build-a-tiny-agent.md) — a smaller
  first implementation.
- [Understanding coding agents](handbook/grow/understanding-agents.md) — the
  operating model from the user's side.
- [Connect a tool with MCP](tutorials/projects/connect-a-tool-with-mcp.md) — a
  focused protocol exercise.
- [AI-assisted development courses](learn/courses/ai-assisted-development/index.md)
  — the rest of this shelf.
