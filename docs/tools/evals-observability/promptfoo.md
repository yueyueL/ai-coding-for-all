---
title: Promptfoo
sidebar_position: 2
description: An open-source CLI for comparing prompts and models, running repeatable LLM application evals, and red-teaming agents and APIs.
level: intermediate
language: English
cost: free-tier
access: "Install the MIT-licensed CLI from the official Promptfoo documentation and run it locally with no account. The Community edition is free forever; you supply a model API key or a local provider such as Ollama. Hosted collaboration and enterprise deployment are paid routes, and model-provider usage is billed separately."
source: "https://www.promptfoo.dev/docs/intro/"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, evals, ai-free-tier, interactive, by-product-company, for-developers]
maturity: established
last_checked: "2026-11-11"
---

Promptfoo is a command-line evaluation and red-team runner for prompts,
models, retrieval systems, agents, and HTTP APIs. You describe providers,
test inputs, and assertions in configuration; it runs the matrix, records the
results, and can fail a CI job when a change regresses.

## Why it's here

It is a low-setup bridge from the hub's one-file
[tiny eval](tutorials/projects/build-a-tiny-eval.md) to a maintained
evaluation suite. You can keep tasks beside the code, compare several
providers on the same cases, mix deterministic and model-based assertions,
and add adversarial tests without first deploying an observability platform.

Promptfoo became part of OpenAI in 2026. Its official project page states that
the core remains MIT-licensed, open source, and multi-provider. The company
relationship matters because Promptfoo also sells enterprise services; the
local Community route is still a standing free route, not a trial.

## How to access it

1. Follow the official
   [getting-started guide](https://www.promptfoo.dev/docs/getting-started/).
   The documented quick route uses the `promptfoo` npm package.
2. Create a configuration with one prompt or target, a small provider list,
   and several tests.
3. Put provider credentials in environment variables, not in the
   configuration file.
4. Run the eval locally, inspect individual failures, then open the local
   result viewer only on your own machine.

No Promptfoo account is required for local evaluation.

## Free and affordable access

- The official [Community plan](https://www.promptfoo.dev/pricing/) is listed
  as **Free Forever** and currently includes all evaluation features, model
  integrations, local/self-hosted use, vulnerability scanning, and up to
  10,000 red-team probes per month. Treat that allowance as a checked plan
  limit rather than a permanent property of the open-source package.
- The software does not include model inference. A paid provider can still
  charge for every target call, test generator, embedding, and model-based
  grader. A local model or a documented
  [free model API route](opportunities/model-apis/index.md) keeps that separate
  cost at zero.
- Enterprise collaboration, managed cloud deployment, larger red-team
  allowances, and on-premises support are paid.

## Data and security boundaries

- Ordinary evals run locally, but prompts and outputs still go to the model
  providers you configure.
- [Basic usage telemetry](https://www.promptfoo.dev/docs/configuration/telemetry/)
  is on by default. It records command and assertion types, package version,
  and CI state; when local account information exists it can also include the
  Promptfoo user ID, email, cloud-login state, and authentication method. The
  official switch is `PROMPTFOO_DISABLE_TELEMETRY=1`; update checks and
  sharing are separate features.
- Red-team generation has additional hosted paths. Some plugins are
  remote-only, and the official
  [data-handling page](https://www.promptfoo.dev/docs/red-team/troubleshooting/data-handling/)
  says disabling remote generation is a preference—not a network-isolation
  guarantee. Use its data-flow table before testing private material.
- Promptfoo configurations can reference scripts, transforms, providers, and
  assertions that execute code with your user permissions. The project's
  [security policy](https://github.com/promptfoo/promptfoo/security) treats
  configurations and everything they reference as trusted code, not sandboxed
  data.
- The local web viewer is a single-user developer interface. Do not expose it
  to an untrusted network without real authentication and network controls.

## Good to know

- A large red-team preset can create hundreds of calls. Inspect the generated
  cases and estimate the provider budget before running it.
- Cached results are useful for iteration and dangerous when you think you
  re-tested a changed system. Record the configuration and confirm whether a
  result came from cache.
- An `llm-rubric` assertion is a model opinion. Calibrate it against human
  labels and keep deterministic checks for exact outcomes, side effects, and
  security boundaries.
- Red teaming and capability evaluation answer different questions. Keep
  ordinary regression tasks even when an adversarial scan is green.

## Safest first setup

- Start in a disposable project with synthetic prompts and ten tests.
- Use exact, JSON-schema, regex, or custom code checks before adding a
  model-based grader.
- Keep credentials in environment variables and generated result databases
  out of Git.
- Disable telemetry and sharing when the evaluation contains anything you
  would not publish.
- Never run a configuration copied from an untrusted repository on your host.
  Review it like a build script or run it inside an isolated environment.

## Related

- Category: [AI evals & observability](tools/evals-observability/index.md)
- Tutorial: [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md)
- Skill: [Evaluating AI outputs](skills/evaluating-ai-outputs.md)
- Security reference: [OWASP Top 10 for LLM Applications](learn/external-guides/owasp-llm-top-10.md)
