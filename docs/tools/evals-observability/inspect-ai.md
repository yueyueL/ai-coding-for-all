---
title: Inspect AI
sidebar_position: 3
description: The UK AI Security Institute's open-source Python framework for reproducible model, coding-agent, and safety evaluations.
level: advanced
language: English
cost: free
access: "Install the MIT-licensed framework from PyPI with `pip install inspect-ai`; no Inspect account is required. You still need a model: configure a provider key, use an available free API route, or run a supported local provider such as Ollama. Model and compute costs are separate from the free framework."
source: "https://inspect.aisi.org.uk/"
format: interactive
made_by: government
tags: [advanced, free, tools, evals, interactive, by-government, for-developers]
maturity: established
last_checked: "2026-11-11"
---

Inspect AI is a Python framework for writing and running evaluations as
explicit datasets, solvers or agents, tools, scorers, and metrics. It is
developed by the UK AI Security Institute and Meridian Labs, with an
MIT-licensed core and a public collection of more than 200 evaluation tasks.

## Why it's here

Inspect is the Python-first evaluation runner in this category. It can evaluate a
single-turn model, a tool-using coding agent, or an external agent such as a
coding CLI while preserving the task, model configuration, transcript,
scores, and environment. Its components stay visible in Python, so the
framework scales the mechanism taught in
[Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) instead of
replacing it with a dashboard.

## How to access it

1. Create a fresh Python virtual environment.
2. Install `inspect-ai` from PyPI using the command on the official
   [getting-started page](https://inspect.aisi.org.uk/).
3. Choose a model provider. Inspect supports hosted APIs and local routes,
   including Ollama, Hugging Face, vLLM, and llama.cpp-compatible servers.
4. Begin with one task, a tiny dataset, and a deterministic scorer. Run it
   from the CLI, then inspect the generated log with `inspect view`.
5. Add tools or an external coding agent only after the task and grader work.

The optional VS Code extension can run tasks, debug them, and view logs, but
the framework does not require VS Code.

## Free and affordable access

- Inspect is MIT-licensed and free. It has no hosted subscription or paid
  feature tier.
- Model inference is not included. Provider API calls can cost money and a
  repeated agent evaluation can use many turns. A supported local model makes
  the framework route free, subject to your own hardware.
- Public task implementations are also free to inspect and run, but individual
  datasets can have their own licenses, download sizes, and compute needs.

## Data and security boundaries

- [Eval logs](https://inspect.aisi.org.uk/eval-logs.html) are written to
  `./logs` by default and contain transcripts, scores, configuration, and model
  events. Inspect also records raw model API request/response data for the
  first few calls and errors by default. Treat logs as sensitive artifacts and
  use `--no-log-model-api` when that data is unnecessary.
- A hosted model provider receives the evaluation inputs you send to it.
  Local log storage does not make the model call local.
- Tool execution is **not automatically sandboxed**. Inspect's
  [sandbox documentation](https://inspect.aisi.org.uk/sandboxing.html) says
  the local sandbox runs in the same filesystem as the evaluation and should
  only be used when the whole evaluation is already isolated.
- Docker sandbox support is built in for code execution and per-sample
  filesystems. Use it for coding agents, untrusted model-written code, and
  adversarial tasks.
- A public benchmark can download external data or container images. Read the
  task implementation and license before running it.

## Good to know

- A prebuilt benchmark measures its own task distribution, not your product.
  Use public suites to understand a capability, then write small tasks from
  your actual failures.
- Record the model, provider, generation settings, tool access, token/turn
  limits, sandbox image, and scorer version. “Model X passed” is not
  reproducible without the harness.
- Inspect supports model-based scorers, but an LLM judge still needs
  known-answer fixtures and human calibration.
- Logs can become large, especially for images and long agent trajectories.
  Keep a retention policy and do not commit them with source code.

## Safest first setup

- Use a virtual environment and a synthetic five-task dataset.
- Start with a local or low-cost model and a strict token and sample limit.
- Write one known-good and one known-bad sample for the scorer.
- Keep API keys in environment variables and add the log directory to
  `.gitignore`.
- Use a Docker sandbox before giving the evaluated model a shell, Python, file
  editing, web browsing, or an external coding-agent harness.

## Related

- Category: [AI evals & observability](tools/evals-observability/index.md)
- Tutorial: [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md)
- Handbook: [Making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md)
- Research example: [InjecAgent](learn/research-evidence/injecagent.md)
