---
title: Google Antigravity
sidebar_position: 8
description: "Google's agent-development family: Antigravity 2.0, CLI, SDK, and IDE, with a $0 Individual baseline and overage credits that Google AI Pro and Ultra subscribers can buy."
level: intermediate
language: English prompts and instructions only; checked interface and documentation are in English
language_codes: [en]
cost: free-tier
cost_source: "https://antigravity.google/pricing"
access: "You must be at least 18, use a personal Google account in a country or territory that Antigravity's FAQ lists, and sign in. The generally available Individual plan is listed at $0/month with capacity-dependent weekly limits. Its default model is Gemini 4 Hydrogen; Gemini 3.8 Flash, the two Claude 4.6 models and GPT-OSS-120b are marked for removal on November 30, 2026, after which Gemini 4 Hydrogen is the only model it lists (checked 2026-11-28). Paid Google AI plans and purchased AI-credit overages are separate."
source: "https://antigravity.google/"
tags: [intermediate, free-tier, tools, ai-free-tier, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_region: "More than 220 countries and territories listed in Antigravity's FAQ; China, Hong Kong, Russia, Iran, Belarus and Cuba are not on it, and Google One AI plans are unavailable in 31 of the listed places"
access_region_source: "https://antigravity.google/docs/faq"
access_status: open
access_account: free
access_account_source: "https://antigravity.google/docs/plans"
last_checked: "2026-10-22"
---

Google Antigravity is Google's agentic development platform. The current
product home page presents one family with five surfaces:

- **Antigravity 2.0** — a desktop command center for multiple local agents,
  projects, workspaces, and scheduled messages;
- **Antigravity CLI** — the `agy` terminal interface for coding agents, shell
  commands, and background subagents;
- **Antigravity SDK** — a Python route for prototyping custom agents and
  evaluations on the Antigravity harness;
- **Antigravity IDE** — the editor surface with agent management, artifacts,
  and codebase context; and
- **Antigravity Extensions** — agent extensions for editors you already use:
  Visual Studio Code, Visual Studio, JetBrains IDEs, Zed and Xcode, so you do
  not have to switch to Google's editor.

They share the Antigravity identity, account, plans, agent harness, and
documentation. This page therefore treats them as product surfaces rather
than five separate free offers.

## Why it's here

The current pricing page lists the generally available Individual plan at
**$0/month**. That gives an eligible individual a practical way to try
agent-driven coding in a desktop app or terminal without first buying a
subscription.

It is not unlimited agent compute. Google describes the no-subscription tier
as a capacity-dependent baseline with a weekly rate limit, and it does not
publish a fixed prompt, token, or credit quantity.

## Free, paid, and credit boundaries

The live plan pages make several different promises that need to be kept
separate:

- The Individual plan is $0/month and has a baseline model quota refreshed
  weekly, unlimited Tab completions, access to product features such as
  scheduled tasks and the CLI, and a weekly rate limit. The desktop app's
  October 7, 2026 release renamed Scheduled Tasks to Automations.
- Google AI Pro and Google AI Ultra are paid Google AI plans with higher
  quotas. The Antigravity pricing page does not show their price; Google's
  [U.S. plans page](https://gemini.google/us/subscriptions/?hl=en) lists
  Google AI Pro at US$19.99/month and Google AI Ultra from US$99.99/month
  (checked 2026-10-22). Prices differ by country, so verify the offer available
  to your account. Google's
  [student offer](/docs/opportunities/students#shelf-entry-google-ai-student-offer)
  can include a free year of Google AI Pro in the U.S., but the FAQ says paid
  Google AI Pro and Ultra subscriptions include "additional frontier models
  that may not be included in free trials" (checked 2026-11-28).
- Pro and Ultra users can buy AI credits for model overage after baseline
  quota is exhausted. Credits are consumed at "standard Gemini Enterprise
  consumption pricing", not supplied as cash or a reusable cloud balance.
- The overage setting can be **Never** or **Always**. Choose Never if you want
  work to pause at the baseline limit instead of consuming purchased credits.
- The CLI `/credits` command only opens a panel showing a balance, usage
  history, and links to upgrade or buy more. Running the command does not award
  free credits.

**The free plan's models change on November 30, 2026.** The Plans page
sends you to the [Models page](https://antigravity.google/docs/models) for
which models each plan gets. There the "Free & Google AI Plus" column lists
Gemini 4 Hydrogen, Gemini 3.8 Flash, Claude Sonnet 4.6 (thinking), Claude Opus
4.6 (thinking) and GPT-OSS-120b, and marks the last four "Will be removed on
November 30, 2026." The same page says "Gemini 4 Hydrogen is available on all
plans and is the default model for Free, Google AI Plus, and standard Google
AI Pro trial accounts", so from that date the free column lists only Gemini 4
Hydrogen. Google AI Plus shares that column, so it adds no models here. The
newer Gemini 4 Neon and Gemini 4 Carbon are marked for Google AI Ultra and for
paid Google AI Pro plans, and Claude Sonnet 5.5 and Claude Opus 5.5 for Google
AI Ultra, and for Google AI Pro "for non-trial subscriptions only" (checked
2026-11-28). The [pricing page](https://antigravity.google/pricing) lists the
same five models and the same removal date for the $0 Individual plan, so plan
free work around Gemini 4 Hydrogen and check the in-product model selector for
your account.

Likewise, “Unlimited Tab completions” on the Plans page does not mean
unlimited model work: the same page applies baseline weekly rate limits to
agent usage, and Google says limits can change with capacity.

## Eligibility, language, and region

Google's current Google One help says Antigravity users must be **18 or
older**, that prompts and instructions support **English only**, and that
capacity is not guaranteed (checked 2026-10-22). This corrects the older
claim on this page that prompts worked in many languages.

Antigravity's FAQ publishes the complete list: more than 220 countries and
territories, region by region, for personal Google Accounts (it suggests an
@gmail.com address if a Google Workspace account causes problems). Outside
those places, it says, you cannot use Antigravity at this time. China, Hong
Kong, Russia, Iran, Belarus and Cuba are among the places not listed. The same
FAQ names 31 listed places, Türkiye among them, where Google One AI plans are
unavailable, so a paid plan can be out of reach where the $0 plan works
(checked 2026-10-22). Google separately says purchased AI credits work for
Antigravity in supported countries or regions **except Japan**, and that some
memberships billed through a third party, Pixel Pass, or Apple cannot buy
credits.

The same FAQ warns that using third-party software such as Claude Code,
OpenClaw or OpenCode with an Antigravity login breaks its Terms of Service and
"can result in suspension or termination of your account". For a third-party
agent it recommends a Gemini Enterprise or Google AI Studio API key instead.

Paid Google AI plans and purchased credits use Google One billing, while the
organization route requires a billing-enabled Google Cloud project. The
billing owner and controls therefore depend on the chosen account route.

## Install and choose a surface

Use the official [download page](https://antigravity.google/download). At our
2026-11-12 check it listed the desktop app, the CLI, the IDE and the SDK, plus
extensions for Visual Studio Code, Visual Studio, JetBrains IDEs, Zed and
Xcode; it always offers the current version.

The desktop and IDE downloads cover Windows x64 and ARM64, Linux x64 and
ARM64, and macOS on Apple silicon or Intel. The desktop app's stated minimum
is "macOS 12 (Monterey) or later (Apple Silicon or Intel)"; the page no longer
says x86 is unsupported (checked 2026-10-22).

The CLI documentation provides official macOS/Linux and Windows installers
and signs in through a local browser or a copy-and-paste OAuth flow over SSH.
It stores valid session tokens in the operating system keyring. Read the
installer before piping it to a shell, and use `/logout` to clear the documented
local session and cache state when needed.

The current Gemini CLI migration page can import compatible legacy settings,
extensions as plugins, skills, MCP configuration, and keyring sessions. It
also documents partial parity and a changed workspace skill path. Migration
is optional compatibility help, not evidence that every Gemini CLI feature,
account route, extension, or policy transfers unchanged.

## Control agent risk

- **Training and retention.** Google's Antigravity Terms, which cover the $0
  Individual route, say it uses "Interactions" to "evaluate, develop, and
  improve Google and Alphabet research, products, services and machine
  learning technologies". To opt out, the terms now say only to "navigate to
  settings to change your preference"; you can delete your Interactions, and
  no retention period is stated. Source: [Antigravity
  terms](https://antigravity.google/terms) (checked 2026-10-22).

Antigravity can edit files, execute commands, follow URLs, call MCP tools, and
run work in the background. Start with a disposable repository and review the
resulting plan, diff, commands, tests, and external effects.

**Plugins add to what the agent can do.** The desktop app's September 28, 2026
release (v2.18.1) added a Customizations tab with a marketplace to "discover,
install and manage plugins", and the CLI's `/plugin` manager (v1.3.2, October
8, 2026) installs plugins that bundle skills, MCP servers, subagents, rules
and hooks, from the official marketplace or from a folder on your computer.
Since v2.22.0 an installed plugin can also draw its own interface in the side
panel. Treat a plugin as code you are choosing to run beside the agent: check
where it comes from, and read its permission request in full before you turn
it on (checked 2026-10-17).

The CLI's permission engine supports `deny`, `ask`, and `allow`, with **deny
before ask before allow**. Unconfigured commands, MCP calls, URL execution,
and non-workspace file access default to Ask. Keep broad commands, network
access, credentials, deployment tools, package installation, and writes
outside the test workspace on Ask or Deny until you understand the behavior.

Neither a generated diff nor an agent-completed test proves correctness,
security, licensing, accessibility, or fitness for production. The checked
pages publish no open-source licence for the whole Antigravity service,
documentation, models, or generated output. The SDK download linking to a
public repository does not make every product surface or model open source;
check each component's actual licence.

## Organization route

Organizations use Antigravity through Gemini Enterprise on Google Cloud. The
pricing page lists, for eligible Gemini Enterprise customers, Standard and
Plus plans "starting at $30 USD per seat per month" and a pay-as-you-go plan
with a "$0 seat fee and consumption based pricing" (checked 2026-10-22).
Connecting a project directly needs a Google Cloud project with an invoiced
Cloud Billing account, the Gemini Enterprise API, and appropriate IAM roles.
Google documents global, multi-region EU, and multi-region US endpoints;
image generation is currently unavailable on the EU and US endpoints.

This enterprise route is managed model-backed agent execution, not a free
research-compute grant, raw GPU or VM allocation, transferable API credit, or
bring-your-own-key entitlement. The Individual and Cloud routes use different
terms and billing controls.

## Learning and credentials

The Antigravity documentation includes installation, permissions, tutorials,
artifacts, plugins, skills, MCP, and migration guidance. The catalog also has
a separate Google Skills lab for Antigravity CLI. Public documentation and a
hands-on lab are learning resources, not proof that Antigravity itself awards
a degree, professional certification, academic credit, job placement, mentor,
fellowship, stipend, prize, or government benefit.

## Related

- [GSP1348 — Vibe Coding with Antigravity CLI](https://www.skills.google/focuses/132622?parent=catalog)
- [Gemini CLI](/docs/tools/terminal-agents/gemini-cli)
- [Editors & IDE assistants](/docs/tools/editors)
- [Working with agents](/docs/handbook/grow/understanding-agents#manage-one-safely)
- [Security basics for AI coding](/docs/handbook/practice/security-basics-for-ai-coding)
