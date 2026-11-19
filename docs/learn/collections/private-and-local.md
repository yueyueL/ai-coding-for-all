---
title: "Private and local: keep code on your device"
sidebar_position: 3
sidebar_label: "Private & local"
description: "The verified route for learners whose code, prompts, or circumstances must stay private — local models, offline references, and the honest limits."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, low-bandwidth]
last_checked: "2026-08-29"
---

Some learners can't send code to any cloud — employer rules, thesis
confidentiality, jurisdiction worries, or simply principle. This is
the assembled route for configuring a workflow with no code egress, with its
honest trade-offs and the checks needed to keep that promise.

## The route

1. **Understand the decision:**
   [Where your code goes](handbook/practice/where-your-code-goes.md) —
   what each tool category sends, stores, and trains on.
2. **Run a downloaded model locally:** [Ollama](tools/local-models/ollama.md)
   can run inference on-device, but it also offers optional cloud features.
   Select a model without a cloud suffix, disable cloud features when required,
   and keep its unauthenticated API on localhost. Use
   [LM Studio](tools/local-models/lm-studio.md) or
   [Jan](tools/local-models/jan.md) as graphical alternatives, and the dated
   [model-picking page](tools/local-models/choosing-an-open-coding-model.md)
   for what to actually download per your RAM.
3. **Pair with a local-friendly agent:** with 8–16 GB of memory, use the
   local model in chat instead
   ([the editor step](tutorials/setup/ollama-first-local-model.md#8-optional-use-the-model-from-your-editor-still-local)).
   Only when your machine runs the 24–30B tier, point
   [Aider](tools/terminal-agents/aider.md),
   [OpenCode](tools/terminal-agents/opencode.md),
   [Goose](tools/terminal-agents/goose.md), or
   [Qwen Code](tools/terminal-agents/qwen-code.md) at your local model.
   If you do not need the editor step above, [VSCodium](/landscape?q=VSCodium#landscape-entry-vscodium)
   is the MIT-licensed VS Code build whose homepage, checked 2026-08-29,
   states telemetry is disabled. Then disable web search, remote tools, telemetry you do not
   accept, and every extension you do not need. Only that complete
   configuration—not the word “local”—can give the workflow zero code
   [egress](start-here/glossary.md#egress-data-egress). Each entry says where
   the provider setting lives, because a local *agent* is not the same thing as
   local *inference*.
4. **Keep references offline:**
   [DevDocs](learn/documentation/devdocs.md) works offline;
   [the offline collection](./offline-and-low-bandwidth.md) lists
   downloadable courses and books;
   [MIT's Missing Semester](learn/courses/coding-foundations/mit-missing-semester.md)
   clones for offline reading.
5. **Check it before you trust it:** with the model downloaded, turn the
   network off and run one small, complete task through the agent or editor
   you set up in step 3 (the Ollama tutorial's
   [offline test](tutorials/setup/ollama-first-local-model.md#5-test-the-no-internet-property-when-practical)
   does this for the model alone). If it finishes, inference and the tools it
   used were on your machine. That does not prove nothing leaves once you
   reconnect: telemetry, update checks, and web tools are what the step-3
   settings are for. Confirm the runner listens only on `127.0.0.1` (see the
   Ollama tutorial's
   [boundary section](tutorials/setup/ollama-first-local-model.md#2-understand-the-boundary-before-downloading-a-model)).

## The honest limits

A local [7B-class model](start-here/glossary.md#7b-class-model) is far
below hosted frontier quality — that's
the trade, stated plainly in the
[model-picking page](tools/local-models/choosing-an-open-coding-model.md).
Local also means your hardware pays the cost: check RAM honestly.
And "local" claims deserve the same
[verify-everything habit](handbook/practice/verify-everything.md) —
check cloud features, external tools, telemetry, local logs, and the network
bind address. Turn off what your policy does not allow; the entries note where
the important switches live.
