---
title: Jules
sidebar_position: 8
description: "Google's cloud coding agent, read-only after November 11, 2026 and winding down on December 31, 2026; existing users can export their Jules data before then."
level: intermediate
language: English
language_codes: [en]
cost: free-tier
cost_source: "https://jules.google/docs/faq/"
access: "Google's Jules Turndown post says Jules turned read-only after November 11, 2026 and winds down on December 31, 2026 (checked 2026-11-28), so no plan starts new tasks. Until then, existing users can install Jules Tools, sign in with their Google account and export settings, environment variables, scheduled tasks, connected repositories, memories, setup scripts and sessions to a local folder; code, branches and pull requests stay in GitHub. Using Jules requires being 18 or older (\"To use Jules, you must be 18 years of age or older.\", checked 2026-11-28)."
source: "https://jules.google/"
tags: [intermediate, free-tier, tools, ai-free-tier, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
access_region: "No complete public country list is published for the no-cost plan; Google account eligibility, paid-plan availability, capacity, organization policy, and local law can affect access."
access_region_source: "https://support.google.com/googleone/answer/14534406"
access_status: closing
access_deadline: "2026-12-31"
access_deadline_source: "https://jules.google/docs/changelog/2026-10-29"
access_account: free
access_account_source: "https://jules.google/docs"
last_checked: "2026-10-22"
---

Jules is Google's hosted coding agent. It can work asynchronously on a GitHub
repository or start a repoless session, prepare a plan, run commands and tests
in a cloud environment, and return a diff, files, a branch, or a pull request.

**Jules is closing.** In its changelog post
[Jules Turndown](https://jules.google/docs/changelog/2026-10-29) (October 29,
2026), Google says "Jules will wind down on December 31, 2026" and that Jules
is read-only after November 11, 2026 (checked 2026-11-28). It no longer takes
new tasks. If you used Jules, export your data before it closes
([Before Jules closes](#before-jules-closes)). For a cloud agent that still
takes new work, see
[GitHub Copilot cloud agent](/landscape?q=GitHub%20Copilot%20cloud%20agent#landscape-entry-copilot-cloud-agent),
or [OpenHands](./openhands.md) to run an agent on infrastructure you operate.

The web app, the alpha REST API, and the `@google/jules` command-line tool are
interfaces to the same Jules service and account limits. They are not three
separate agents or three separate free offers.

## Why it's here

Jules was listed as a no-cost way to learn the asynchronous cloud-agent
workflow. Google's FAQ still describes a plan available **without cost**, and
its limits page still gives it **15 tasks per rolling 24 hours** and
**3 concurrent tasks** (checked 2026-11-28). But Jules turned read-only after
November 11, 2026, so no plan starts new tasks. This page stays until Jules
winds down on December 31, 2026, for readers who need to export their work.

## Access, plans, and payment

Jules turned read-only after November 11, 2026, so none of the plans below
starts new tasks. They are kept here as a record of what Google documents.

To use Jules, you must:

- be at least 18;
- sign in with an eligible Google account and accept the one-time privacy
  notice;
- use English for officially supported interaction; and
- authorize the Jules GitHub App if a task needs an existing repository.

Google's limits page lists these plans (checked 2026-11-28):

| Plan | Tasks per rolling 24 hours | Concurrent tasks | Access route |
| --- | ---: | ---: | --- |
| Jules | 15 | 3 | No-cost plan |
| Jules in Pro | 100 | 15 | Google AI Pro benefit |
| Jules in Ultra | 300 | 60 | Google AI Ultra benefit |

Paid Jules plans are currently documented for individual Google accounts
ending in `@gmail.com`. Google directs business users who need more capacity
to an interest form; that is not a generally available enterprise plan, grant,
or promised upgrade.

The public no-cost setup requires a Google account, privacy-notice acceptance,
and, for repository work, GitHub authorization. It does not state a payment-card
step. Pro and Ultra are paid Google AI subscriptions with separate regional,
price, billing, family, and payment-method rules. Google's
[U.S. plans page](https://gemini.google/us/subscriptions/?hl=en) lists Google
AI Pro at US$19.99/month and Google AI Ultra from US$99.99/month; prices differ
by country (checked 2026-10-22). Google's
[student offer](/docs/opportunities/students#shelf-entry-google-ai-student-offer)
can include a free year of Google AI Pro in the U.S., which included Jules
in Pro until Jules turned read-only; the limits page lists no Jules tier for Google AI Plus, the 12-month
student trial offered outside the U.S.
Limits and features can change, and Google says capacity is not guaranteed.

Google's current model pages conflict. The homepage and limits table still
name Gemini 2.5 Pro for the base plan, while the maintained changelog says
Gemini 3 Flash became the base for all tiers in January 2026 and Gemini 3.1 Pro
became available to Pro users in March. Treat the in-product model shown to
your account as controlling; do not select a plan based on a copied model name.

## Choose an interface

### Web app

The web flow can use an authorized repository and branch, or a repoless task.
For a repository task, Jules clones the selected source into a task VM, reads
instructions such as `AGENTS.md`, proposes a plan, edits files, runs commands,
and shows its activity and diff. You decide whether to export work, publish a
branch, or open a pull request.

GitHub issue labels, scheduled tasks, suggested tasks, pull-request feedback,
and automatic CI-failure repair can trigger or continue work with less direct
interaction. Those features make repository permissions and review controls
more important, not less.

### REST API

The Jules REST API is a **v1alpha** interface. A key generated in Jules can
create and monitor sessions, list sources and activities, send feedback, and
retrieve outputs. API definitions and keys can change while it remains alpha.

The approval default differs from the introductory web walkthrough: API-created
sessions auto-approve plans unless `requirePlanApproval` is explicitly set to
`true`. Set that field when a person must review the plan before execution.
Keep the API key out of source control and logs; public keys can be disabled.

### Jules Tools CLI

Jules Tools is installed from npm as `@google/jules`. It signs in through a
Google account and can create, list, monitor, and pull remote sessions from a
terminal or TUI. Pulling a patch locally helps you test it before publishing,
but the agent work still runs in the Jules cloud and consumes the same account
allowance.

The current npm package and public documentation do not publish an open-source
licence for the CLI. Installing a public package is permission to use it under
applicable terms, not evidence that its source or binaries may be copied,
modified, or redistributed as open-source software.

## Compute and capability boundary

Each task uses a fresh, short-lived Ubuntu VM with common JavaScript,
TypeScript, Python, Go, Java, Rust, C/C++, Docker, and build tools. You can add
a repository setup script, validate it, and save an environment snapshot for
later tasks on that codebase.

Jules can install dependencies, edit code and non-code files, run discrete
builds or tests, search the web, react to CI and pull-request events, and use
selected integrations. It cannot run long-lived setup processes such as a
development server or watch task. Installed versions, disk capacity, network
behavior, models, integrations, and limits can change.

This is not a reusable VM login, raw shell account, notebook, GPU award,
storage allocation, Google Cloud project, research grant, or transferable
compute credit. A task that reports success is also not proof that its patch is
correct, secure, accessible, licensed, or ready to merge.

## Repository, secret, and data boundaries

Jules can access only the GitHub repositories authorized through its GitHub
App. Prefer specific repositories over “all repositories,” and change or revoke
that access in GitHub settings when it is no longer needed. Repoless work avoids
repository authorization but still sends prompts and generated task data to
the hosted service.

The task VM has internet access and can execute repository setup scripts and
third-party dependencies. Treat both code and non-code repository content as
input to an agent. Do not commit credentials, tokens, production data, private
keys, or secrets for Jules to discover.

Google says it does **not use private repository content to train models**.
That is a useful, narrow promise. It does not establish a general no-training
rule for public repositories, feedback, prompts, task history, or every other
piece of data processed by Google. The public Jules pages do not publish one
product-specific retention schedule.

Optional features add more data paths:

- repository memory can save preferences, corrections, and nudges for later
  tasks and can be disabled in repository settings;
- environment variables are associated with a project and, once enabled for a
  task, remain available for that task; and
- selected integrations and MCP connections can store API credentials and
  expose external context or actions.

Use scoped, revocable credentials, avoid production secrets, and inspect the
current signed-in privacy notice before connecting a real repository. Google's
general Privacy Policy covers account, content, device, activity, retention,
deletion, service-provider, and international-processing boundaries.

## Content and licence boundary

Google's general Terms say that intellectual-property rights in content you
submit remain yours and that Google does not claim ownership of original
content generated through its services. The same Terms grant Google a licence
needed to host, process, operate, protect, and improve its services.

Those statements do not clear generated code for use. A patch can reproduce or
depend on third-party code, packages, documentation, assets, or APIs. You remain
responsible for checking origin, licence compatibility, attribution, security,
tests, and project policy before publishing or merging it.

No open-source licence was verified for the hosted Jules service, its models,
the Jules Tools package, or the product documentation. Apply the actual licence
of each dependency and component rather than treating public access as an
open-source grant.

## Before Jules closes

Jules no longer takes new tasks. Google's post says you can export
"everything Jules knows about your work into a local folder": account
settings, environment variables, scheduled tasks, connected repositories,
memories, setup scripts, and every session. The export uses Jules Tools and a
Google sign-in. Your code, branches, and pull requests are already in GitHub
and stay there.

The export saves your environment variable values in `env-variables.json`, so
keep the folder private and out of your repositories. If you used Jules with
GitHub, connect your GitHub account before you export, or the export has no
repository data. After the export, revoke the Jules GitHub App and any API,
integration, and environment credentials you no longer need.

## Learning and community

The public Jules documentation covers setup, environments, planning, review,
errors, API, CLI, automation, and integrations. The separate
[Awesome Jules Prompts](https://github.com/google-labs-code/jules-awesome-list)
repository collects categorized prompt examples and is represented as a
resource on the landscape map.

Google also points users to in-product feedback and the shared Google Labs
Discord. These are feedback and peer-discussion routes, not private support,
personal mentoring, a response-time promise, certification, academic credit,
employment, fellowship, prize, or funding.

## Related

- [Jules documentation](https://jules.google/docs)
- [Limits and plans](https://jules.google/docs/usage-limits)
- [Jules API](https://jules.google/docs/api/reference/)
- [Jules Tools CLI](https://jules.google/docs/cli/reference)
- [Working with agents](/docs/handbook/grow/understanding-agents#manage-one-safely)
- [Where your code goes](/docs/handbook/practice/where-your-code-goes)
- [Security basics for AI coding](/docs/handbook/practice/security-basics-for-ai-coding)
