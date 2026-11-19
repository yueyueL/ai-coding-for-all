---
title: "Local & open-weight: overview"
sidebar_position: 1
description: Run downloaded AI models on your own computer, understand the cloud and network boundaries, and choose a runner and model that fit your hardware.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import localInterfacesShelf from '@generated/materials-index/default/shelf-local-interfaces.json';
import localRuntimesServingShelf from '@generated/materials-index/default/shelf-local-runtimes-serving.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

A local setup runs **model weights** (the download) using a **runner** (the
app). After downloading, local chat can work offline without per-message fees;
you supply the hardware, storage and electricity.

**[Check the whole workflow for privacy](learn/collections/private-and-local.md):**
optional cloud models, search and tools can send data elsewhere. Downloadable
weights do not automatically mean [open source](start-here/glossary.md#open-source).

## Short answer

**Use [LM Studio](./lm-studio.md) if you want a normal graphical app, or
[Ollama](./ollama.md) if you prefer a terminal workflow or your tool already
documents an Ollama integration.**

<GuidedToolsTable />

Both can serve a local API. Choose
[Jan](./jan.md) when
open-source, local-by-default desktop software is the deciding requirement.
Start with a short chat and a model that fits. An editor integration or
coding agent is a later step: it adds context, memory use and permissions.

## Try one small thing first

- **Want a guided, observable setup?** [Run your first local coding model](tutorials/setup/ollama-first-local-model.md)
  uses Ollama and a 398 MB model, then checks the response and offline
  boundary. Its stated time is 25–60 minutes on a supported computer. The
  walkthrough is **experimental** and still needs complete platform runs.
- **Prefer buttons to terminal commands?** [LM Studio's first-chat route](./lm-studio.md#start-with-one-local-chat)
  points to the maker's current setup steps before documents or API serving.
- **Only have a phone or cannot install software?** Use a
  [chat assistant](tools/chat-assistants/index.md) or the
  [limited-device path](start-here/paths/limited-device.md) today. You can
  learn the same explain–change–check habits before choosing local hardware.

## Choose by what connects to the model

| Need | Choose this shape | Main constraint |
| --- | --- | --- |
| Chat with a downloaded model | Desktop model app | Cloud features, model storage, hardware detection, and licence |
| Connect an editor, agent, or script | Local model runner with an API | API exposure, model format, context memory, and startup behavior |
| Serve several users or GPUs | Serving engine | Authentication, batching, observability, and operator skill |
| Run a very small model on a phone | On-device runtime | RAM, context length, speed, heat, and battery use |

## Choose something else if...

**On a phone, or a device with under 8 GB of RAM?** A hosted
[chat assistant](tools/chat-assistants/index.md) avoids downloading a model.
On-device options exist too, but check the model's memory needs, the app's
platform support and what you need it to do.

<details>
<summary>What can run directly on a phone?</summary>

The phone apps in the complete shelf below download small models; the
on-device-runtime group contains the engines behind them. Available memory,
[context](start-here/glossary.md#context-window), speed, heat and battery use
vary with the model and device. Do not assume a small chat model can drive a
repository-wide coding agent. Liquid AI's
[LFM2.5](/landscape?q=LFM2.5#landscape-entry-liquid-lfm2-5) models are built
for on-device use, and its card says the 2.6B runs in under 2.5 GB of memory,
but Liquid itself does not recommend them for agentic coding. For voice,
[sherpa-onnx](/landscape?q=sherpa-onnx#landscape-entry-sherpa-onnx) runs speech
recognition and text-to-speech offline on Android, iOS and a Raspberry Pi. The sizes further down this
page assume a laptop. Hosted chat and
[model APIs](opportunities/model-apis/index.md) keep inference on a provider's
servers; an API still needs a suitable client application.

</details>

**With 8 GB of RAM, start small and keep context modest.** Leave room for the
operating system and other apps; a model-file download size is not its complete
runtime memory requirement. The runner's platform and processor requirements
can rule out a device before RAM does.

**Writing code on the phone itself?** Terminals and editors for Android and
iPhone are on [Places to write and run code](tools/ai-stack/write-and-run-code.md).

**Need a hosted model, a model built for your language, or one endpoint for
several providers?** See [Models & where they run](tools/ai-stack/models.md).
To change a model rather than run it, see
[Train & adapt models](tools/ai-stack/train-and-adapt.md).

## Evidence and important caveats

Free local routes still make the hardware, model files, and setup yours. A
small model may be enough for a short explanation and still fail a larger coding
task; compare it on work whose result you can check. “Local”
also describes only inference: optional cloud models, web search, extensions,
telemetry, external tools, or a network-exposed API can still send data away.
The [private-and-local route](learn/collections/private-and-local.md) checks
the whole boundary. Platform, processor, and operating-system floors can decide
before RAM does; use the dated entry for the exact runner requirements.

## What your hardware allows, and what to run on it

### What your RAM allows

| Your RAM | Model size that fits | What to expect |
| --- | --- | --- |
| ~8GB | small coding models | Try short explanations or small scripts; check the result |
| 16GB | mid-size models | More room for a model and context; capability still varies |
| 24–32GB (or gaming GPU) | larger models | Larger models may fit; check GPU memory and the model card |

A local runner turns a chosen model into a download and launch step. Hardware
needs depend on the model you pick, not the runner:
roughly 8GB of RAM gets you started, 16GB is more comfortable, and a GPU
helps but is not always required. Leave room for the operating system, editor,
browser, and model context rather than treating total RAM as usable model
memory. For learning and everyday help, a smaller model can still be enough.

Wondering which model to actually download? The dated
[model-picking guide](./choosing-an-open-coding-model.md) names verified picks
by hardware tier. That special guide is where this site commits to model names;
the shelf below remains the runner inventory.

A local model can also plug into agents as a free backend. The agent may still
use the network or external tools, so local inference does not automatically
make the whole workflow local. See
[Understanding agents](handbook/grow/understanding-agents.md).

### Before connecting an agent

Test an ordinary local chat first. Then check the integration's required
context against available memory. Ollama's dedicated context page now describes
defaults that depend on GPU memory; a larger context also costs memory. Read the
[official context guidance](https://docs.ollama.com/context-length) rather than
raising it blindly (checked 2026-10-20). The
[agent guide](handbook/grow/understanding-agents.md#manage-one-safely) explains
permissions and review; a local backend does not restrict an agent's tools.

## Where will the model run?

The runtimes shelf splits by where the model has to run: on your own
computer, inside an app or a browser, or on a server for many users, plus the
Whisper models and engines that transcribe speech locally. Counts are live.
The apps for local models (desktop apps, phone apps, chat clients and web
interfaces) are front ends to those runtimes and sit in the complete shelf
below. Use these groups when you need a more specific runtime than the two
starting choices above.

<ShelfRoutes data={localRuntimesServingShelf} />

## The complete shelf

<ShelfLandscape
  data={[
    localInterfacesShelf,
    localRuntimesServingShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. Fold groups you do not need; the complete inventory remains available here.</p>}
/>
