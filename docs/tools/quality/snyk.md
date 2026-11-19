---
title: Snyk
sidebar_position: 4
description: "Developer-security platform for application developers scanning source code, open-source dependencies, containers, and infrastructure-as-code under product-specific usage limits."
level: intermediate
language: English
cost: freemium
cost_source: "https://snyk.io/plans/"
access: "Create a free Snyk account through a supported identity provider. Use the IDE, CLI, source-control, or web workflow for a supported scan. Snyk's current public pages conflict on exact Free test and Project limits, so check Settings > Usage in your account before planning repeated or repository-wide scans."
source: "https://snyk.io/plans/"
format: interactive
made_by: product-company
tags: [intermediate, freemium, tools, interactive, by-product-company]
maturity: established
access_region: "Online service with no exhaustive signup-country list published; Free and Team data is hosted in SNYK-US-01, while alternate US, EU, and AU residency requires Enterprise"
access_region_source: "https://docs.snyk.io/snyk-data-and-governance/regional-hosting-and-data-residency"
access_status: open
access_account: free
access_account_source: "https://snyk.io/platform/deployment-options/"
last_checked: "2026-08-10"
---

Snyk is a developer-security platform for finding issues in application code,
open-source dependencies, containers and infrastructure-as-code. It can run
through IDE extensions, a CLI, source-control integrations, CI workflows and
the Snyk web service.

The Free plan is a continuing account plan. It is not the separate self-serve
14-day trial, which samples some Enterprise features and has its own omissions.

## Why it's here

AI-generated code can contain unsafe patterns or introduce vulnerable and
incorrectly licensed dependencies. Snyk can add static analysis, dependency
analysis and configuration checks to the same development workflow. Its result
is evidence to investigate, not proof that an application is secure or that a
suggested fix is correct.

## How to access it

1. Open the [free-account route](https://snyk.io/platform/deployment-options/)
   and sign up with GitHub, Google or another identity option offered by the
   current flow.
2. Start with an IDE extension or the [Snyk CLI](https://github.com/snyk/cli),
   or connect a repository only after reviewing the requested permissions and
   your organization's rules for source-code services.
3. Select the intended Snyk Organization, run one supported test and inspect
   both its findings and **Settings > Usage** before enabling recurring or
   pull-request scans.

Do not import confidential code merely to explore the interface. Product and
integration choices change which source, metadata and credentials Snyk can
access or retain.

## Current Free-plan boundary

The [live plans page](https://snyk.io/plans/) lists Free at **$0 per month per
contributing developer** and includes SCA, SAST, IaC and Container access plus
IDE, CLI and source-code-manager integrations. Snyk defines a contributing
developer as someone who committed to a monitored private repository in the
previous 90 days; contributions to public open-source repositories are not
counted.

Paid plan prices, products and bundles are separate purchase decisions. Snyk
says products can be bought individually but must use the same plan, and that
Container is bundled with Open Source. Do not infer that every feature named on
the platform homepage belongs to Free.

## The published limits currently conflict

At the 2026-08-10 check, Snyk's current first-party pages do not agree:

| Current official source | What it publishes for Free |
| --- | --- |
| Plans-page FAQ | 200 Open Source, 100 Code, 100 Container and 300 IaC tests |
| Usage-settings documentation | 400 Open Source, 100 Code, 100 Container and 300 IaC tests |
| Plans comparison table | 200 Code tests and 5 Projects |
| Project-administration documentation | 10,000 Projects per Free Organization and up to 5 Organizations per Free Tenant |

Those differences are too large to hide behind one confident number. Use the
[current Usage documentation](https://docs.snyk.io/platform-administration/snyk-hierarchy/usage-settings)
to locate the values in your account, and check them again before enabling an
automated scan schedule. The canonical page does not resolve the providers'
conflict on Snyk's behalf.

The underlying unit also matters. Snyk's
[test-counting documentation](https://docs.snyk.io/snyk-data-and-governance/what-counts-as-a-test)
counts Open Source by manifest, Code by repository, Container by Dockerfile or
image and IaC by configuration file. One repository can therefore create more
than one test. The published test limits apply to private repositories and are
separate by product.

## What the scanners provide

- **Snyk Open Source:** dependency and licence analysis from manifests, lock
  files and related project information.
- **Snyk Code:** static analysis of first-party source and issue or fix context.
- **Snyk Container:** package, operating-system, image and Dockerfile analysis.
- **Snyk IaC:** checks for supported infrastructure configuration files.

Availability, recurring frequency, integration behavior and fix automation
vary by product and plan. A successful scan does not test every execution path,
prove business logic, guarantee exploitability or safety, or replace dependency
review, tests and human security judgment.

Snyk is not a compute grant. It does not include a general VM, notebook, GPU,
model endpoint, API budget, dataset licence, cloud credit, storage allocation or
capacity reservation. External Git hosts, CI systems, registries, clouds and
model providers retain their own accounts, quotas, licences and billing.

## Source, account and usage data

Read [How Snyk handles your data](https://docs.snyk.io/snyk-data-and-governance/how-snyk-handles-your-data)
for the scanner and integration you intend to use. Snyk documents common
storage of account, integration, contributor, repository, finding, billing and
usage information, followed by materially different product paths.

For example, Snyk Code accesses repository source for analysis and caches it
for approximately 24 hours in the default US environment or 24–48 hours in the
documented EU and Australian environments. It then removes source while
retaining issue locations, identifiers, explanations and results. Snyk states
that customer code is not used to train the Snyk Code engine or to extract fix
examples. Other scanners handle manifests, images and resource configurations
differently; a CLI command must not be assumed to remain entirely local.

The [Privacy Notice](https://snyk.io/policies/privacy/) separately covers
personal identifiers, third-party identity data, approximate location, device
and network activity, service analytics, disclosures, retention and user
rights. Repository approval and data-classification rules still apply even
when account signup is free.

## Hosting and deployment

Free and Team users use SNYK-US-01. Snyk documents US2, Frankfurt, Australia
and a US government environment, but alternate US, EU and Australian
multi-tenant residency is Enterprise-only. Some billing, authentication,
analytics, operational and support data remains globally stored even when a
regional environment is selected. A selected region cannot be migrated; Snyk
says moving requires re-onboarding.

Multi-tenant SaaS is the normal service across plans. Private Cloud is an
Enterprise-only managed single-tenant option, and Snyk says it does not offer
an on-premise platform. Broker can limit platform access to private systems,
but availability and setup remain plan- and contract-specific.

Snyk does not publish one stable exhaustive country-eligibility list for the
Free plan. Hosting location is therefore recorded here without turning it into
a claim that every person in every jurisdiction can create an account.

## Licence boundary

The public [`snyk/cli`](https://github.com/snyk/cli) repository is licensed
under Apache-2.0. That licence covers the repository's client code; it does not
make the hosted Snyk platform, vulnerability database, findings, fix
suggestions, connected repositories or third-party dependencies open source.
Review the service, repository and dependency terms separately before reusing
outputs or uploading material.

## Lower-risk starter configuration

- Create the card-free account, choose the intended Organization and inspect
  its live Usage view before connecting automation.
- Start on a small non-sensitive repository or a disposable branch. Review the
  integration's permissions and data path before adding private production
  source.
- Treat every finding and fix suggestion as a lead: reproduce the issue, test
  the change and review dependency and licence effects before merging.
- Export or record important results under your own retention policy; a hosted
  dashboard is not your source-code, evidence or disaster-recovery system.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Skill: [Dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md)
- Handbook: [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- The landscape keeps **[Snyk Learn](/landscape?q=Snyk%20Learn#landscape-entry-snyk-learn)**
  and **[Snyk Agent Scan](/landscape?q=Snyk%20Agent%20Scan#landscape-entry-snyk-agent-scan)**
  as separate records; their learning and agent-security boundaries are not
  bundled into this platform page.
