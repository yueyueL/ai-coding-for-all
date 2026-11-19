---
title: LM Studio
sidebar_position: 3
description: A desktop app for running open-weight models locally, with $0 local use and an OpenAI-compatible local API.
level: newcomer
language: English (works with prompts in many languages)
cost: free
access: Download and install the desktop app for macOS (Apple Silicon, macOS 14.0 or newer), Windows, or Linux; the download page also offers LM Studio Bionic, a separate agent app (checked 2026-10-22). Local model use needs no account, the Free tier is listed at $0, reading "Run local LLMs on your machine", and LM Studio serves a local OpenAI-compatible API. Some optional cloud, search, or device-linking functions require login.
source: "https://lmstudio.ai/"
tags: [newcomer, free, tools, low-bandwidth, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
last_checked: "2026-10-22"
---

LM Studio is a desktop application for finding, downloading, chatting with,
and serving open-weight models on your own computer. It runs on macOS,
Windows, or Linux, and offers a graphical route for someone who prefers
buttons and menus to terminal commands.

## Start with one local chat

You need the application **and** a downloaded model. Installing the app alone
does not put a model on your computer.

1. Check the [official system requirements](https://lmstudio.ai/docs/app/system-requirements)
   before a large download. The maker recommends 16 GB of RAM and documents
   smaller-model limits on 8 GB Macs; Intel Macs are not supported.
2. Follow [Get started with LM Studio](https://lmstudio.ai/docs/app/basics):
   use **Discover** to download a model that fits, then **Chat** to select
   and load it. Choose downloaded local weights for this first attempt.
3. Ask a small question whose answer you can check, such as explaining one
   expression from code you are allowed to use. Compare the reply with the
   real result before asking it to change anything.
4. Once the model and runtime are downloaded, local chat can work offline.
   The [offline guide](https://lmstudio.ai/docs/app/offline) distinguishes
   that from model search, new downloads and update checks.

These are links to the maker's current instructions, checked 2026-10-22,
with a suggested checking habit. The Hub has **not** completed a separate
LM Studio setup lab or assigned it a completion time.

## Choose your next step

| When you can already… | Try next | Keep in mind |
| --- | --- | --- |
| Load a model and check a short reply | [Chat with a document](https://lmstudio.ai/docs/app/basics/rag) | Start with a non-sensitive short file and check the answer against its contents |
| Chat reliably on your hardware | [Choose a model-backed application exercise](tutorials/model-backed-apps/index.md) | Choose its local endpoint route and check programming prerequisites before starting |
| Review code changes and manage agent permissions | [AI Coding Workflows: From Cloud to Local](learn/courses/index.md#shelf-entry-deeplearning-ai-ai-coding-workflows-cloud-to-local) | A course about comparing workflows; its model/tool access is separate from reading the course |

Choose [Ollama](./ollama.md) if a tool's integration specifically expects it;
choose [Jan](./jan.md) if an open-source desktop application is your deciding
requirement. The [local-model overview](./index.md) keeps the full inventory
and hardware choices together.

## Why it's here

For a non-expert with a modest laptop, LM Studio presents downloads, memory
information, chat, documents, and the local API through one graphical
application — no command line needed. Local use is free, so after a one-time
model download you can run and code with a model offline at no cost.

## How to access it

1. **Local use (free):** download the app for macOS, Windows, or Linux and
   install it. The [download page](https://lmstudio.ai/download) now offers
   both LM Studio and LM Studio Bionic, an agent app that the
   [Bionic docs](https://lmstudio.ai/docs/bionic) call "a new, separate app
   from LM Studio" (checked 2026-10-22). No account or card is needed to run
   models locally in either.
2. **Pick a model:** use the built-in model browser, which shows
   hardware-fit information. For which model to pull, see
   [choosing an open coding model](tools/local-models/choosing-an-open-coding-model.md) —
   a dated shortlist by RAM tier.
3. **Wire it into other tools:** LM Studio can run a local server exposing
   OpenAI-compatible and Anthropic-compatible endpoints, restricted to your
   machine or opened to the local network with authentication.

## Free and affordable access

- **Local (free):** local model running, offline voice transcription, and the
  main desktop functions are listed at $0. The tier now reads "Run local LLMs
  on your machine"; the "No data ever leaves your device" line we quoted before
  has gone from the pricing page, and the nearest current statement is in the
  [docs](https://lmstudio.ai/docs/app/offline) — "LM Studio can operate
  entirely offline, just make sure to get some model files first"
  (checked 2026-10-22).
- **Read this if you need it for paid work:** the pricing page still says
  nothing about personal versus work or commercial use, but the app's
  [terms of use](https://lmstudio.ai/app-terms) (version of August 23, 2026)
  license it "solely for Your personal and / or internal business purposes",
  and the [LM Link page](https://lmstudio.ai/link) says "LM Studio, including
  the LM Link free tier, can be used either at home or at work" (checked
  2026-10-22). If your employer needs a license position, read those terms
  rather than trusting any summary, ours included.
- **Optional cloud:** the [pricing page](https://lmstudio.ai/pricing) lists
  Bionic+ at "$20USD / month" and Pro at "$100USD / month", and cloud credits
  sit on top of them — "Cloud credits cover usage beyond the allowance
  included with your plan" (checked 2026-10-22). None of it is needed to run
  a model locally.
- **Login is only for the extras:** the free tier lists device linking for up
  to five devices and a limited web-search tool, both of which want an account.
  Running a model locally does not.

## Good to know

- The complete application is **not** presented under a public open-source
  license — an official open-source license for the full app was not found,
  though some SDKs and components are public. (Ollama and Jan are open
  source.)
- **Check the hardware page before you download.** The official requirements say
  "16GB+ RAM recommended" on macOS, "At least 16GB of RAM is recommended" on
  Windows, and "at least 4GB of dedicated VRAM is recommended" for a discrete
  GPU. Below that it still works — the same page notes "You may still be able to
  use LM Studio on 8GB Macs, but stick to smaller models and modest context
  sizes".
- **Two requirements that rule machines out entirely:** the macOS build is listed
  for Apple Silicon chips with "macOS 14.0 or newer is required", and on Windows
  "AVX2 instruction set support is required (for x64)" — an older laptop can fail
  on the instruction set, not the memory. Linux is documented from Ubuntu 20.04
  or newer (all checked 2026-10-22).
- Local messages, documents, and chat history stay on the device; the app
  still contacts its services for updates and model searches. Optional cloud
  and web functions change the otherwise fully local data path.
- It uses more desktop resources than a lightweight command-line runner.

## Lower-risk starter configuration

- Pick a model that fits your RAM — the built-in browser flags hardware fit, and
  the official requirements recommend 16GB, with 8GB workable for small models
  and modest context sizes.
- Mind the size: a model bigger than your memory will be slow or fail, so
  start with a small coding model and move up only if answers are too weak.
- Local chats and documents stay on your device; optional cloud and web features
  change that, so leave them off if you want a fully local path.
- Test and review any generated code before you rely on it.

## Related

- [Local & open-weight overview](tools/local-models/index.md)
- [AI coding tools chooser](tools/index.md)
- [The tool landscape](handbook/understand/the-tool-landscape.md)
- [Understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free)
