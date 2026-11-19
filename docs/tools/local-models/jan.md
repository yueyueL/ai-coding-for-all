---
title: Jan
sidebar_position: 4
description: An open-source desktop app for running open-weight models fully offline, with an optional cloud connection.
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "Download the installer for your platform; local models need no account or API key. Mac local inference needs Apple Silicon; Windows supports x64 with AVX2 or ARM64, and the Linux page lists AVX2. Check operating-system, storage and model-memory requirements below. Cloud connections need a provider key."
source: "https://jan.ai/"
tags: [intermediate, free, tools, low-bandwidth, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
last_checked: "2026-09-20"
---

Jan is an open-source desktop app for downloading and running open-weight
models locally, chatting offline, and creating custom assistants. It runs on
macOS, Windows, or Linux, and it can optionally connect to cloud providers —
but its default is fully local and privacy-first.

## Why it's here

Jan gives you an open-source desktop interface with a clear line between
local and cloud: run entirely offline on your own machine at no cost after a
one-time model download, or bring your own cloud-provider key when you want
it. Jan adds no markup when you connect your own key.

## How to access it

1. **Local use (free):** download the installer for your platform and
   install it. Local models need no account or API key.
2. **Pick a model:** check the hardware-fit label in
   [Jan's model browser](https://docs.jan.ai/desktop/manage-models) before
   downloading. For which model to pull, see
   [choosing an open coding model](tools/local-models/choosing-an-open-coding-model.md) —
   a dated shortlist by RAM tier.
3. **Optional cloud:** to use a hosted provider instead, add that provider's
   own API key; that provider's data policy then applies.

## Free and affordable access

- **Local (free, open source):** unlimited local use under the Apache-2.0
  license, offline, with your data on the device.
- **Bring your own key:** connect a cloud provider with your own key at no
  extra markup. A general paid local-runner plan was not found.

## Good to know

- **Check your platform first:** [Mac](https://docs.jan.ai/desktop/install/mac)
  needs Apple Silicon and macOS 13.6+;
  [Windows](https://docs.jan.ai/desktop/install/windows) 10+ has x64/AVX2 and
  ARM64 installers; [Linux](https://docs.jan.ai/desktop/install/linux) lists
  AVX2. Windows/Linux list 8GB RAM minimum, 16GB recommended; all three list
  at least 10GB free storage (checked 2026-10-20).
- **Leave memory for more than the download.** The model and its
  [context](https://docs.jan.ai/desktop/model-parameters) need working memory,
  alongside the operating system and other apps. Jan's model browser shows
  hardware-fit estimates; a file smaller than your total RAM is not a promise
  that it will load with your chosen context. Its
  [troubleshooting guide](https://docs.jan.ai/desktop/troubleshooting) recommends
  a smaller or more quantized model, less context or fewer GPU layers for
  allocation failures (checked 2026-10-20).
- Local models, chats, settings, and downloads stay on the device; Jan says
  local use can run offline and does not use telemetry without consent.
- The product roadmap and documentation have changed frequently — verify
  current details on the official docs.
- The local API and optional server-side tool execution add security
  concerns if you expose them to a network.

## Lower-risk starter configuration

- Start with a model Jan estimates will fit and a short conversation. Leave
  working-memory headroom; model-file size does not include the context's
  complete memory needs.
- If an answer is weak, check the prompt and relevant context before changing
  models. Larger models can require more memory without fixing the task.
- A downloaded-model chat can stay local and work offline, but a cloud
  provider, web search or fetch, MCP/integration, enabled telemetry, exposed
  local API, or network-capable tool can also cause data egress. Disable each
  feature you do not need and verify the network boundary; a bring-your-own
  cloud key is not the only way data can leave.
- Test and review generated code before you rely on it.

## Related

- [Local & open-weight overview](tools/local-models/index.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Understanding agents](handbook/grow/understanding-agents.md)
- [Understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free)
