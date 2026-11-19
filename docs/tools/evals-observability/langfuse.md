---
title: Langfuse
sidebar_position: 4
description: "An open-source platform, now part of ClickHouse, for tracing LLM and agent runs, collecting feedback, building datasets, and running offline or production evaluations."
level: advanced
language: English
cost: free-tier
access: "Use Langfuse Cloud's Hobby plan (50,000 units per month, 30 days of data access, and 2 users when checked), or self-host the MIT-licensed core features on your own infrastructure. Cloud regions are separate in the EU, US, and Japan, so choose before creating the project. Model calls and self-hosting infrastructure are separate costs."
source: "https://langfuse.com/docs/"
format: interactive
made_by: product-company
tags: [advanced, free-tier, tools, evals, ai-free-tier, interactive, by-product-company, for-developers]
maturity: established
last_checked: "2026-11-11"
---

Langfuse is an observability and evaluation platform for applications that
call language models. It records traces, model generations, tool calls,
latency, token use, cost, and feedback; selected examples can become datasets
for experiments and regression evaluations.

## Why it's here

An offline suite tells you that a known case failed. A trace shows which
prompt, retrieval step, tool call, or model response produced the failure.
Langfuse connects those two views: production runs can become reviewed
examples, examples become a dataset, and a prompt, model, or code change can
be compared on that same dataset before release.

It is most useful after a model-backed application has real multi-step
behavior. For a first ten-task suite, use the hub's
[tiny eval](tutorials/projects/build-a-tiny-eval.md) or
[Promptfoo](tools/evals-observability/promptfoo.md) before operating a tracing
service.

## How to access it

Choose one route:

1. **Cloud:** select the EU, US, or Japan region, create an account, and use
   the Hobby plan. Create a project and instrument a
   single development request first.
2. **Self-hosted:** deploy the open-source core using the official Docker or
   Kubernetes guide. You own the databases, credentials, backups, upgrades,
   retention, and network boundary.

The current Python and JavaScript/TypeScript SDKs use OpenTelemetry-based
instrumentation. Langfuse is moving through a major-version transition, and
its [compatibility page](https://langfuse.com/docs/compatibility) distinguishes
Cloud from self-hosted availability. Check that page before copying an
integration written for an older SDK.

## Free and affordable access

- The [Cloud Hobby plan](https://langfuse.com/pricing) was listed on
  2026-07-27 as free with 50,000 units per month, 30 days of data
  access, and two users.
- The repository's core is MIT-licensed; separately named enterprise
  directories and enterprise self-hosting features have different terms.
  The official self-hosted comparison says the core tracing, evaluation,
  prompt, dataset, and experiment features can be self-hosted without usage
  limits.
- Self-hosting removes the Langfuse subscription, not the cost of databases,
  storage, backups, upgrades, or model inference.
- Model-based evaluators call a model and consume that provider's quota.
  Deterministic code evaluators and human labels do not.

## Data and security boundaries

- A useful trace often contains the exact prompt, output, retrieved text, tool
  arguments, identifiers, and errors. Decide what must be excluded before
  instrumentation sends it.
- Client-side masking is the stronger boundary because sensitive data is
  removed before transmission. A server-side cleanup happens after the
  receiver already obtained it.
- [Cloud regions](https://langfuse.com/security/data-regions) are separate. An
  account and project created in one region do not simply move when you select
  another login endpoint.
- “30 days of data access” is a plan limit, not a promise that every copy is
  automatically deleted on day 31. Read the current
  [retention documentation](https://langfuse.com/docs/administration/data-retention)
  and deletion, backup, and export documentation for your requirements.
- Public trace or session sharing is an explicit feature. Never enable it for
  a trace until you have inspected every input, output, metadata field, and
  attachment.

## Good to know

- Trace structure becomes an API of its own: evaluators and dashboards depend
  on stable observation names and meaningful input/output fields. Name one
  request consistently before instrumenting everything.
- A full prompt-and-output log may be inappropriate even when the model
  provider itself is approved. Observability creates a second data store with
  its own users and retention.
- A chart trending upward can still be a broken grader trending consistently.
  Read sampled traces and calibrate automated scores against human judgments.
- Separate development, staging, and production environments so a synthetic
  test does not silently mix with real user traffic.

## Safest first setup

- Start with synthetic development data and one trace type.
- Mask secrets, personal data, and proprietary documents in the SDK before
  transmission.
- Give project access only to people who need the raw traces.
- Build a ten-example dataset and one deterministic score before adding an
  LLM judge.
- Export or delete test data deliberately, and document which system owns the
  durable copy.

## Related

- Category: [AI evals & observability](tools/evals-observability/index.md)
- Skill: [Evaluating AI outputs](skills/evaluating-ai-outputs.md)
- Guide: [Demystifying evals for AI agents](learn/external-guides/anthropic-evals-for-ai-agents.md)
- Handbook: [Where your code goes](handbook/practice/where-your-code-goes.md)
