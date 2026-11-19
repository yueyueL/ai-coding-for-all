---
title: Run your first local coding model with Ollama
sidebar_position: 4
description: Install Ollama, download a small open-weight coding model, prove the response is local, and keep the local API off the network.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides, tools, low-bandwidth]
last_checked: "2026-09-20"
---

> **Status: experimental.** Install requirements, loopback behavior, commands,
> model size, and licence were checked against Ollama's official sources. The
> full download-and-run transcript still needs execution on macOS, Windows,
> and Linux.

**Result:** a 398 MB coding model answering from your own computer, plus
evidence showing the installed model and the local-only safety boundary ·
**Time:** 25–60 minutes, mostly download time · **Device:** supported Windows,
macOS, or Linux computer with at least 5 GB free for the app and this exercise ·
**Cost:** free · **Account:** none for local use

“Local model” describes *where the model runs*, not how smart it is. You will
start with a deliberately small model so setup is cheap and observable. It is
good for proving the mechanism; larger models usually answer coding questions
better but require more disk space and memory.

## What you need

- macOS 14 or newer, Windows 10 22H2 or newer, or a current Linux system —
  the installer floor recorded on the [Ollama entry](../../tools/local-models/ollama.md),
  checked 2026-09-20.
- Permission to install an application.
- At least 5 GB of free disk space for the application and this exercise.
  Ollama's Windows documentation budgets 4 GB for the binary installation,
  and other models can require much more.
- Internet for the installer and one 398 MB model download. After the model is
  present, this exercise can run without internet.
- No account, API key, or subscription.

The model used here is `qwen2.5-coder:0.5b`: a small instruction-tuned coding
model, listed by Ollama as a 398 MB download under the Apache 2.0 license.
Small also means limited—check every answer.


**Phase — install and define the boundary**

## 1. Install Ollama only from its official download page

Open [ollama.com/download](https://ollama.com/download) and choose your
operating system.

- **macOS:** mount the official disk image and move Ollama to Applications.
  The [Ollama entry](../../tools/local-models/ollama.md) records macOS 14 or
  newer (checked 2026-09-20).
- **Windows:** run the official installer. The same entry records Windows 10
  22H2 or newer; the installer normally runs for your user without
  Administrator rights.
- **Linux:** follow the current command on Ollama's
  [Linux page](https://docs.ollama.com/linux). Read the script address
  before running a pipe-to-shell command; it must be exactly Ollama's HTTPS
  domain.

Start the Ollama application if your operating system does not start it
automatically. Open a new terminal and run:

```bash
ollama -v
```

**You should see:** Ollama's version. If the command is missing,
close and reopen the terminal once so it reloads the updated PATH.

## 2. Understand the boundary before downloading a model

For local models:

- Ollama's server binds to `127.0.0.1:11434` by default, so other computers
  cannot reach it through the network.
- The local API requires no authentication.
- Ollama says it does not see prompts or data when a model runs locally.

Those facts belong together. **Do not** change `OLLAMA_HOST`, create a
tunnel, or forward port `11434`; exposing an unauthenticated model server
would remove the default protection.

A model name ending in `cloud` (`:cloud` or `-cloud`, such as `gemma4:cloud`)
runs on Ollama's cloud service and needs an account
([Ollama's cloud docs](https://docs.ollama.com/cloud), checked 2026-10-22).
This tutorial uses no cloud suffix and no sign-in.

```mermaid
flowchart LR
accTitle: Ollama's default loopback boundary and the unauthenticated local API
accDescr: An app on your computer can call Ollama's unauthenticated API at 127.0.0.1 port 11434, and the local server runs the downloaded model on that same computer. Other devices cannot reach this loopback address by default; changing OLLAMA_HOST or adding a proxy or tunnel exposes the same unauthenticated service beyond the boundary.
    subgraph C["Your computer"]
        A["Local app or CLI"]
        S["Ollama API<br/>127.0.0.1:11434<br/>no authentication"]
        M["Downloaded model<br/>local inference"]
        A -- "local request" --> S --> M
    end
    N["Other devices<br/>or the internet"]
    N -. "cannot reach loopback<br/>by default" .-> S
    X["OLLAMA_HOST, proxy,<br/>port forward, or tunnel"]
    X -- "would expose the API" --> S
```

**Phase — run and verify the local model**

## 3. Download and run the exact small local model

Run this one-shot prompt:

```bash
ollama run qwen2.5-coder:0.5b "Explain this JavaScript expression in two sentences: [1, 2, 3].map(n => n * 2)"
```

The first run downloads about 398 MB, verifies it, loads the model, and then
prints an answer. Later runs reuse the local model.

**You should see:** `.map(...)` create an array by doubling every number,
so the result is `[2, 4, 6]`. Wording will vary. If the model gives a
different result, the installation may still be working—the small model
made a reasoning error. Your independent calculation wins.

## 4. Prove which model is on your machine

Run:

```bash
ollama ls
```

**You should see:** `qwen2.5-coder:0.5b` and a size near
398 MB. This distinguishes a downloaded local model from a response silently
delegated to an unnamed service.

You can also run:

```bash
ollama ps
```

It may show the model loaded in memory for a few minutes. An empty list later
is normal; it does not remove the downloaded model.

## 5. Test the no-internet property when practical

After the model has downloaded, disconnect Wi-Fi or unplug the network for a
minute. Run the same `ollama run` command again.

**You should see:** the model still answers because its weights and runtime
are on your computer. Reconnect afterward.

Skip this step if disconnecting would interrupt other people, remote work,
accessibility services, or a managed device.

**Phase — record and clean up deliberately**

## 6. Choose whether to keep the model

Keep it if you want a small offline helper. To reclaim the model's disk
space later, first confirm the exact name with `ollama ls`, then run:

```bash
ollama rm qwen2.5-coder:0.5b
```

Removing the model is optional. It does not uninstall Ollama.

## 7. Write the evidence in plain language

Complete:

```text
Model name:
Approximate download size:
What my independent check says the expression returns:
Evidence the model was local:
One limitation I noticed:
```

If you cannot name the model and evidence, the setup is not yet
understandable enough to build on.

## 8. Optional: use the model from your editor, still local

*From [VS Code's language-models documentation](https://code.visualstudio.com/docs/copilot/customization/language-models)
(checked 2026-09-23); not yet walked on this site.*

VS Code's chat can use this model instead of a cloud one. Its documentation
says models you bring yourself, local ones included, "work without signing
into a GitHub account and without a Copilot plan", and that "you can use a
local model completely offline".

1. While you are still online, open VS Code and run **Chat: Manage Language
   Models** from the Command Palette. Choose **Install Model Providers** and
   install the Ollama extension whose publisher is **Ollama**. VS Code's
   built-in Ollama provider is deprecated.
2. In the chat's model picker, choose `qwen2.5-coder:0.5b`. Reuse the 0.5b
   model you already have; pull `qwen2.5-coder:1.5b` (986 MB) only if the
   answers are too weak.
3. Turn Wi-Fi off. Open the `index.html` from the
   [VS Code and Copilot Free session](./vscode-copilot-free-first-session.md#4-ask-a-read-only-question-first),
   or any small file of your own, and ask that step's read-only question.

**You should see:** an answer while you are offline. The faint inline
suggestions as you type will not come from this model: "Currently, you cannot
connect to a local model for inline suggestions."

VS Code's own telemetry is separate from the model: set
`telemetry.telemetryLevel` to `off` if nothing may leave the machine. This step
needs stock VS Code: VSCodium installs extensions from Open VSX, where the
Ollama extension was not published when checked (2026-09-23).

## If something goes wrong

- **`ollama` is not found:** start the app, open a new terminal, and retry. On
  macOS, the app may ask permission to add its CLI link to your PATH.
- **The download stops:** keep the partial setup, check disk space and network,
  then rerun the same command. Do not download a model file from an unofficial
  mirror.
- **The computer freezes, swaps heavily, or becomes very slow:** stop the run
  with `Ctrl+C`. This is already the 0.5B model; the machine may not be a good
  local-model device. Use a browser or cloud-compute route instead.
- **The answer is weak or wrong:** verify the mechanism with `ollama ls`.
  A 0.5B model is a teaching choice, not a quality recommendation. If hardware
  allows, compare a larger vetted model later.
- **A sign-in page appears:** cancel it. Local `qwen2.5-coder:0.5b` needs no
  account. Check that you did not select a model whose name ends in `cloud`
  (`:cloud` or `-cloud`).
- **Port `11434` is already in use:** another Ollama process may be running.
  Quit duplicate instances rather than changing the server to a public bind
  address.
- **A managed computer blocks installation:** respect the policy and use the
  [limited-device path](../../start-here/paths/limited-device.md).
- For installer and network failures, use
  [common setup problems](../../help/common-setup-problems.md).

## What you learned

You separated runtime, downloaded weights, model capability, and the
`127.0.0.1` network boundary. You also checked the answer instead of treating
“local” as a synonym for “correct.”

## Next step

Choose a model that fits your real hardware and task:
[Choosing an open coding model](../../tools/local-models/choosing-an-open-coding-model.md).

## Sources and verification

- [Ollama quickstart](https://docs.ollama.com/quickstart)
- [VS Code: language models, including local ones](https://code.visualstudio.com/docs/copilot/customization/language-models) (step 8; checked 2026-09-23)
- [Ollama macOS requirements](https://docs.ollama.com/macos)
- [Ollama Windows requirements](https://docs.ollama.com/windows)
- [Ollama FAQ: local data, cloud disablement, and network binding](https://docs.ollama.com/faq)
- [Ollama CLI reference](https://docs.ollama.com/cli)
- [Qwen2.5 Coder model tags and sizes](https://ollama.com/library/qwen2.5-coder/tags)
- [Qwen2.5 Coder 0.5B details and license](https://ollama.com/library/qwen2.5-coder:0.5b-instruct)
