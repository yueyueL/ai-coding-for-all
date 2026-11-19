---
title: Arize Phoenix
sidebar_position: 5
description: A local-first, self-hostable platform for tracing AI applications, evaluating outputs, building datasets, and comparing prompt or model changes.
level: advanced
language: English
cost: free-tier
access: "Install Phoenix locally with `pip install arize-phoenix`, run its official Docker image, or create up to two free Phoenix Cloud instances. Self-hosting has no Phoenix feature gates under the Elastic License 2.0; Arize's separate AX service and support are paid. Model calls, storage, and hosting infrastructure remain separate costs."
source: "https://arize.com/docs/phoenix/"
format: interactive
made_by: product-company
tags: [advanced, free-tier, tools, evals, ai-free-tier, interactive, by-product-company, for-developers]
maturity: established
last_checked: "2026-07-27"
---

Arize Phoenix is an AI-application observability and evaluation server built
around OpenTelemetry and OpenInference traces. It records model and agent
steps, lets you label or score them, turns examples into datasets, and runs
experiments across prompt, model, retrieval, or code changes.

## Why it's here

Phoenix provides a local-first route for someone who wants to see a real
trace before operating a hosted platform. One command starts a local
server backed by SQLite; the same system can later use PostgreSQL, Docker,
Kubernetes, authentication, retention policies, and multiple instances.

It overlaps with [Langfuse](tools/evals-observability/langfuse.md). Choose
Phoenix when local OpenTelemetry tracing and a self-hosted observability UI
are the starting point. Choose Langfuse when its hosted team workflow,
feedback loop, or existing SDK integration fits better. Do not deploy both
until one has a measured gap.

## How to access it

1. For a local experiment, install `arize-phoenix` in a Python environment
   and run `phoenix serve`. The UI listens on `localhost:6006` by default.
2. Or use the official Docker image and mount persistent storage. Pin a
   version rather than using `latest` for durable work.
3. Send one synthetic application trace using a documented OpenInference or
   OpenTelemetry integration.
4. Inspect the trace before adding datasets, evaluators, prompt replay, or
   production traffic.

Phoenix Cloud provides a no-infrastructure route. The official product page
listed up to two free instances when checked; review current storage and
retention terms before sending real application data.

## Free and affordable access

- The official [license page](https://arize.com/docs/phoenix/self-hosting/license)
  says self-hosted Phoenix is free with no feature gates under the Elastic
  License 2.0 (ELv2). ELv2 permits ordinary self-hosting but is not the MIT
  license; read its managed-service restriction before redistributing Phoenix
  as a service.
- A local single-user instance uses SQLite. PostgreSQL and persistent
  infrastructure are your cost when the deployment grows.
- Phoenix Cloud has a free route; the separate Arize AX hosted product adds
  paid monitoring and enterprise features.
- Evaluators and prompt replay can call external models. Those calls consume
  the selected provider's quota even when Phoenix itself is free.

## Data and security boundaries

- Local Phoenix stores data under `~/.phoenix/` by default. That database can
  contain prompts, outputs, retrieved documents, tool calls, user metadata,
  feedback, and evaluator explanations.
- Telemetry can be disabled with `PHOENIX_TELEMETRY_ENABLED=false`.
- [Authentication](https://arize.com/docs/phoenix/deployment/authentication) is
  disabled by default for a first local deployment. Never expose that server
  beyond loopback or a private development network. Enable authentication,
  secure cookies, CSRF trusted origins, and real secrets before a shared
  deployment.
- Playground and evaluation features make outbound requests to configured
  model endpoints. Custom provider URLs can reach internal services from the
  Phoenix server; the
  [network-security guide](https://arize.com/docs/phoenix/self-hosting/security/network-security)
  recommends restricting allowed providers and network egress.
- [Retention](https://arize.com/docs/phoenix/settings/data-retention) is
  indefinite by default. Define deletion and backup behavior before sending
  production traces, not after storage fills.

## Good to know

- A trace is only as complete as the instrumentation. Missing tool spans can
  make a failed agent look like one unexplained model call.
- LLM-based evaluators return structured scores and explanations, but the
  explanation is still generated output. Validate the evaluator on known
  cases and sample its traces.
- Replaying a prompt may call a current model rather than recreate an old
  provider state. Record model identifiers, parameters, code, and data
  versions with the experiment.
- OpenTelemetry makes traces portable; product-specific datasets, prompts,
  and evaluator configuration may be less portable. Export a small project
  before treating migration as solved.

## Safest first setup

- Run Phoenix on loopback with synthetic traces.
- Disable telemetry if your policy requires no product analytics.
- Do not log secrets, personal data, or full private documents.
- Add a known-good and known-bad example before trusting an evaluator.
- Enable authentication and an explicit retention policy before any shared or
  production deployment.
- Restrict provider endpoints and outbound network access when the server can
  make model calls.

## Related

- Category: [AI evals & observability](tools/evals-observability/index.md)
- Tutorial: [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md)
- Skill: [Evaluating AI outputs](skills/evaluating-ai-outputs.md)
- Handbook: [Where your code goes](handbook/practice/where-your-code-goes.md)
