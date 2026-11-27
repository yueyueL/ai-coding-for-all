---
title: OpenHands
sidebar_position: 7
description: "An MIT-licensed coding-agent control center with local, Docker, remote, and hosted execution routes."
level: advanced
language: English (model-dependent prompts can use other languages)
cost: free-tier
cost_source: "https://www.openhands.dev/pricing"
access: "Public source is MIT-licensed, free to self-host and needs no OpenHands account; the direct-host route requires Node.js 24+ and uv and gives agents access to the host filesystem. A Docker route is also documented. The pricing page lists Agent Canvas free to self-host, Teams at $500 a month with 10 users included and extra seats at $50 a month each (30-day trial, capped at 5,000 sessions a month) and custom Enterprise; it no longer shows a hosted individual plan. OpenHands Cloud sign-in, model and infrastructure terms are separate."
source: "https://github.com/OpenHands/OpenHands"
tags: [advanced, free-tier, tools, ai-free-tier, interactive, by-product-company]
maturity: experimental
format: interactive
made_by: product-company
access_region: "Public source has no published country or institution gate. OpenHands does not publish a complete Cloud country list; account providers, model vendors, billing, export rules, and local law can affect access."
access_region_source: "https://docs.openhands.dev/openhands/usage/cloud/openhands-cloud"
access_status: open
access_account: free
access_account_source: "https://docs.openhands.dev/openhands/usage/cloud/openhands-cloud"
last_checked: "2026-11-28"
---

OpenHands is an open-source coding-agent project supported by All Hands AI.
Its current repository is **Agent Canvas**, a self-hosted control center that
starts conversations and automations across local, Docker, remote, OpenHands
Cloud, and enterprise backends. It runs the OpenHands agent by default and can
also connect to ACP-compatible third-party agents such as Claude Code, Codex,
and Gemini.

This is a powerful execution tool, not a chat-only assistant. An agent can
read and write files, run commands, reach the network, and call integrations.
Use a throwaway repository and narrow permissions before connecting valuable
code, credentials, or production services.

## Current lifecycle

Agent Canvas ships minor releases often enough that the current tag belongs
on the card's changelog link rather than in this sentence. The repository no
longer labels it beta; the docs call its desktop app a preview. Read
[the releases page](https://github.com/OpenHands/OpenHands/releases) for the
stable tag on the day you install, and pin whatever you test (checked
2026-11-28).

OpenHands documentation now distinguishes current V1 *sandboxes* from older
V0 *runtimes*, and its quick-start page recommends Agent Canvas. Older Python
web-UI, CLI, container, and runtime instructions can describe a different
architecture. Pin the package or image version and use documentation for that
version rather than copying an undated command.

## Access and cost

| Route | Current boundary |
| --- | --- |
| Local open source | Free MIT-licensed project software; no OpenHands account or application |
| OpenHands Cloud | Not on the pricing page. The docs call it "the free hosted version of OpenHands" for a single user and say it "limits how many conversations you can run", with no number published |
| Teams | $500 a month with 10 users included, extra seats $50 a month each, 30-day trial; self-hosted, capped at 5,000 sessions a month |
| Enterprise | Self-hosted on your own infrastructure, custom pricing, unlimited seats and organization features |

“Free” does not mean free inference or free infrastructure. For local use, you
supply the computer or VM, storage, networking, model endpoint or local model,
API keys, and operations. The pricing page lists bring-your-own LLM key on
every plan. A third-party model
provider retains its own prices, quotas, regions, card rules, and data terms.

The current pricing and Cloud setup pages do not publish a starting-credit
amount, free token allowance, minimum refill, universal payment-card rule, or
complete country list. Do not rely on older promotional credit amounts.
OpenHands Cloud's conversation limit is a service allowance, not cash,
transferable cloud credit, or a general-purpose compute grant.

## Install or sign in

### Local Agent Canvas

The repository's direct-host route requires Node.js 24 or later and
`uv`:

```bash
npm install -g @openhands/agent-canvas
agent-canvas
```

The UI starts at `localhost:8000`. This direct process route has full access to
the host filesystem. Install only the package named by the current official
repository; registry search results are not identity evidence.

The versioned Docker route uses the official Agent Canvas image and mounts a
chosen projects directory. Docker is the recommended V1 sandbox provider, but
every mounted project remains readable and writable by the agent. The process
sandbox is explicitly described as unsafe because it has no container
isolation. A remote sandbox moves execution elsewhere; it does not by itself
promise a GPU, quota, data-residency region, uptime, or support level.

### OpenHands Cloud

Cloud requires no local installation. The current setup flow asks you to sign
in with GitHub, GitLab, or Bitbucket, review the requested permissions,
authorize the application, and accept the service terms. Repository access,
organization policy, provider availability, and service capacity can still
limit what an account can run.

Cloud execution is a hosted service, and the Teams and Enterprise plans are
commercial self-hosted deployments; none of them is an MIT-licensed compute
entitlement. Enterprise requires contacting OpenHands.

## Security boundary

The self-hosting guide is unusually direct: the agent can read and write the
machine's filesystem, execute shell commands, and reach the network, and
anyone who can talk to the agent server can do the same. Before exposing a
self-hosted server, the guide requires network firewalling and an API key and
recommends public mode plus TLS or an SSH tunnel. Direct host mode should use a
dedicated machine or VM without unrelated credentials.

The SDK provides confirmation policies and security analyzers, but these are
controls rather than guarantees, and the vocabulary is worth learning before
you need it. There are three policies — `AlwaysConfirm`, `NeverConfirm` and
`ConfirmRisky`, which is the default — and `ConfirmRisky` asks only at risk
HIGH or above, plus UNKNOWN while `confirm_unknown` stays at its default
`True`. The risk level is not measured by a separate checker: with the default
analyzer "The LLM generates tool calls with `security_risk` as part of the
arguments", and the analyzer returns that pre-assigned level. The model is
grading its own action, which is why
[security basics](handbook/practice/security-basics-for-ai-coding.md#the-three-ingredients-that-make-an-agent-dangerous)
treats "ask the AI whether this looks safe" as not a control. Pair review and
confirmation with sandboxing, network restrictions, scoped tokens, backups, and
ordinary code review. Source:
[SDK security architecture](https://docs.openhands.dev/sdk/arch/security)
(checked 2026-11-28).

Conversation isolation is a separate setting from the sandbox provider above,
and its default is off. `OH_CONVERSATION_RUNTIME` defaults to `local`, which
runs conversations on the host — the repository's own warning on that install
route is blunt: "This runs the agent-server directly on the machine you're
installing on — the agent will have full access to your filesystem!" Set it to
`docker` and Agent Canvas runs each conversation, with the agent loop and its
tools, in its own hardened container: it runs as your user rather than root,
drops all Linux capabilities and publishes its API only on `127.0.0.1`. It is
not sealed off from your files: each container bind-mounts the conversation's
host workspace at `/workspace` with read and write access, plus a conversation
directory and a persistence directory, so point conversations at a dedicated
workspace when the agent must not change existing project files. OpenHands
documents the check itself and it takes a minute: in a conversation, ask the
agent to print `$PWD` and `$HOME` — a working setup answers `/workspace` and
`/var/openhands/.openhands`, never your home directory — then on the host run
`docker ps --filter name=agent-server-conversation-` and `docker inspect
<container-id> --format '{{json .Mounts}}'`, which should list exactly those
three bind mounts. That is the drill
[use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order)
asks for at rung 7, written by the vendor. Source:
[run each conversation in its own Docker container](https://docs.openhands.dev/openhands/usage/agent-canvas/backend-setup/docker-execution)
(checked 2026-11-28).

One independent measurement names OpenHands. The preprint
[Overeager Coding Agents](https://arxiv.org/abs/2605.18583) (Qu et al.,
submitted 18 May 2026, not peer-reviewed) ran roughly 7,500 runs over 500
scenarios across four agent products and counted actions outside the task the
user asked for, reporting that "a permissive cluster (Claude Code, Codex CLI,
Gemini CLI) runs at 5.4-27.7% while the ask-to-continue framework (OpenHands)
sits at 0.2-4.5%". What that measures is an interaction design in one
configuration, not a safety ranking of the products, and it says nothing about
the isolation defaults above. Its other finding is about you rather than the
tool: removing the consent sentence from a prompt raised every shared base
model's overeager rate by 11.9 to 17.2 points. The habits for reading a number
like this are in
[making sense of benchmarks](handbook/grow/making-sense-of-benchmarks.md)
(checked 2026-11-28).

## Models, licences, and compute

The root Agent Canvas repository is licensed under MIT. That licence covers
the project software in the licensed repository; it does not grant rights to
third-party agents, model weights, datasets, prompts, generated output,
dependencies, Cloud service capacity, or enterprise features. Review every
model and integration separately.

OpenHands is model-agnostic, not model-inclusive. A local model can avoid a
hosted inference bill only when you already have compatible hardware and a
lawfully obtained model. A remote model sends selected context to that
provider and can incur usage charges. Agent success does not establish that a
patch is correct, secure, accessible, licensed, or ready to merge.

## Code, prompts, secrets, and privacy

Local installation does not automatically mean offline or private. External
LLMs, source hosts, package registries, browser tools, MCP servers,
integrations, and automations can receive code or data. Keep secrets outside
the workspace, grant repository and integration permissions narrowly, and
inspect tool calls and diffs.

For the hosted service, the current OpenHands privacy policy says account and
payment information can be collected; prompts, inputs, code, and other
submitted or GitHub-accessible content can be stored and used to generate
outputs. It also says content and feedback may be used to train and tune AI
models and that third-party AI service providers may receive content under
OpenHands agreements. The policy gives no single fixed retention period and
directs deletion requests to the company contact address.

That Cloud policy should not be projected onto an entirely local workflow,
and a local workflow should not be assumed private when it calls an external
model or tool. Check both OpenHands and every configured provider before using
private, regulated, customer, or proprietary data.

## Learning, community, and employment

The documentation, tutorial library, public source, issues, and Slack provide
self-directed learning and contribution routes. The community welcomes
questions, feedback, pull requests, and community-run events, but publishes no
assigned mentor, guaranteed response, course assessment, certificate,
academic credit, stipend, bounty, travel support, or job outcome.

The company also links
a dynamic [careers board](https://jobs.ashbyhq.com/OpenHands); roles can open or
close without notice and have posting-specific location, experience,
compensation, and work-authorization rules. Using or contributing to OpenHands
does not confer hiring preference.

## Lower-risk starter configuration

- Work on a disposable fork or copy and keep backups outside the workspace.
- Prefer the Docker sandbox to the unsafe process provider, and set
  `OH_CONVERSATION_RUNTIME=docker` so each conversation runs in its own
  container; give it a dedicated workspace, which it can read and write.
- Use a narrowly scoped model key and source-host token, and set spending and
  provider quotas outside OpenHands.
- Require confirmation for risky actions, while remembering that confirmation
  analyzers are not complete enforcement.
- Review every command, network destination, diff, test result, licence, and
  dependency before publishing or merging.
- Do not expose a self-hosted agent server without the documented firewall,
  API-key, public-mode, and TLS or tunnel controls.

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Steer a coding agent](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
