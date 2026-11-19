---
title: Choosing an open coding model
sidebar_position: 5
description: "A dated, source-checked guide to matching open-weight coding models to hardware, including RAM, license, and capability notes."
level: intermediate
language: English (models work with prompts in many languages)
cost: free
access: "Install a local runner such as Ollama, then pull one model matched to your machine's memory. All picks below are free, open-weight downloads; no account or card. Every tag and download size below was re-checked against the runner's own library page on the date below; licenses come from each model's own card, because the library page no longer shows a license field for every model. This page goes stale faster than most, so trust the pull command only after checking the library page."
source: "https://ollama.com/library"
tags: [intermediate, free, tools, reading, by-open-project]
maturity: established
format: reading
made_by: open-project
last_checked: "2026-08-17"
---

Every other page in this category explains the *how* of local models.
This page answers the question they all leave open: **which model do
you actually type into the pull command?** Names and versions change
fast, so unlike our concept pages, this one is dated — treat it like a
catalog entry, not a chapter.

## Why it's here

"Prefer models with 'coder' in the name" is real advice, but a beginner
staring at a library of hundreds of models needs one dated
shortlist. This is it — verified against the official Ollama library
and each model's official license card.

## The picks, by your machine's memory

The License column is not decoration — two of the families below carry terms
that forbid the thing a reader most often wants to do with them. If you plan to
publish, sell, or redistribute anything built on a model, read
[can I actually use this model?](handbook/practice/reading-a-model-license.md)
first; it is four questions and takes five minutes.

Tags and download sizes checked against Ollama's library pages on 2026-11-19.

| Your machine | Model | Pull command | Download | License |
| --- | --- | --- | --- | --- |
| ~8 GB RAM, tight | Qwen2.5-Coder 1.5B | `ollama pull qwen2.5-coder:1.5b` | ~1 GB | Apache 2.0 |
| ~8 GB RAM, main pick | Qwen2.5-Coder 7B | `ollama pull qwen2.5-coder:7b` | ~4.7 GB | Apache 2.0 |
| ~16 GB RAM | Qwen2.5-Coder 14B | `ollama pull qwen2.5-coder:14b` | ~9 GB | Apache 2.0 |
| ~16 GB RAM, faster alternative | DeepSeek-Coder-V2 Lite | `ollama pull deepseek-coder-v2:16b` | ~9 GB | MIT code; weights under DeepSeek's own license (commercial use allowed with restrictions) |
| 32 GB RAM or a strong GPU | Devstral Small 2 | `ollama pull devstral-small-2:24b` | ~15 GB | Apache 2.0 |
| 32 GB+ | Qwen3-Coder 30B | `ollama pull qwen3-coder:30b` | ~19 GB | Apache 2.0 |

**RAM figures:** the runner's own README and FAQ no longer publish a
per-size RAM rule of thumb at all — we re-checked both on 2026-07-25.
The clearest official numbers now come from the two desktop runners,
and they agree with each other: Jan says "Choose models that use less
than 80% of your available RAM", spelled out as "For 8GB systems: Use
models under 6GB" and "For 16GB systems: Use models under 13GB"; LM
Studio recommends 16 GB of RAM and "at least 4GB of dedicated VRAM"
for a discrete GPU. Compare those against the **Download** column
above — that column is the number to budget memory against. Two
per-model notes: Devstral Small 2 runs on "a single RTX 4090 or a Mac
with 32GB RAM" (Mistral's own claim), and its library page adds that
"this model requires Ollama 0.13.3 or later", so a stale runner will
fail the pull rather than the machine. Big-context models can also
exceed memory at full context — reduce the context setting if one
crashes. Closing your browser's spare tabs frees memory too.

## What to expect at each size

- **1.5–7B:** completion, small single-file programs, explaining code.
  Good enough for every chat-based exercise on this site's guided path
  (the agent-steering tutorial on the full path needs a bigger model or
  a hosted one). No vendor
  claims agent-style autonomy at this size — treat marketing that does
  with doubt.
- **14–16B:** noticeably better reasoning on multi-step problems;
  still a helper, not an agent.
- **24–30B:** the tier where vendors themselves start claiming
  tool-use and multi-file agentic work. Those are vendor claims —
  [benchmarks are marketing until verified](handbook/grow/making-sense-of-benchmarks.md) —
  but the size difference is real.

A local 7B model is far below the hosted frontier models in quality.
That is the trade: you give up capability and get privacy,
offline use, and $0 forever.

## Good to know

- **Check a pick on your own work before relying on it.** Give it three
  tasks from your own work whose right answer you already know, and check
  each answer against that. If you compare with a hosted model, use made-up
  or non-sensitive versions of the tasks. If it fails, try one size up.
- **Skip these unless you know why you need them:** `qwen2.5-coder:3b`
  (uniquely in its family, a restricted research license — the 1.5b and
  7b tags are Apache), `codestral` (non-production license; Devstral is
  the permissive successor), and older generations (`codellama`,
  `starcoder2`, v1 `deepseek-coder`) that remain pullable but
  superseded.
- **Privacy point worth stating plainly:** concerns about China-based
  AI *services* (data jurisdiction, training on your prompts) do not
  apply to locally-run open weights — whoever trained the model, a model
  running on your machine sees only what you type into it. Licenses
  govern redistribution and commercial use, not your privacy. One
  caveat, because `ollama run` alone is not the guarantee: Ollama also
  serves **cloud** models through the same command, so pull a model
  whose tag does not end in `cloud`. The
  [Ollama library](https://ollama.com/library) uses both forms, such as
  `gemma4:cloud` and `gpt-oss:120b-cloud` (checked 2026-10-22). Set
  `OLLAMA_NO_CLOUD=1` (or the `disable_ollama_cloud` setting) if you want
  the option gone entirely — see [Ollama](./ollama.md).
- **Why the two commonest rows still name a 2024 generation.** Reading
  `qwen2.5-coder` next to `qwen3-coder` in the same table looks like an
  oversight, so here is the reason, checked 2026-08-17 on the library's
  own tag pages: `qwen3-coder` publishes exactly two sizes, **30b and
  480b**. There is no 1.5B, 7B or 14B in that family, so at 8 GB and
  16 GB the newest *code-specialised* model available is still the 2.5
  generation. Newer general-purpose models do reach those tiers —
  `qwen3.5` ships 0.8b/2b/4b/9b and `granite4.1` ships 3b/8b — but a
  general model is not automatically better at code than a smaller
  code-specialised one, and this site does not have a benchmark of its
  own to make that call. If you want to try one, that is a reasonable
  experiment; it is not a recommendation we can evidence.
- Names drift fast. If a pull command here fails, the model was likely
  renamed or superseded — check the
  [library](https://ollama.com/library) and
  [tell us](help/report-a-problem.md#where-to-send-it). All six tags
  above were still live on 2026-11-19, and every download figure in
  the table matched the library page to within rounding.
- **Where the licenses come from.** The library page shows a license
  for some models and not others, so the license column is read from
  each model's own card rather than the runner's page. That is one more
  hop between you and the truth, which is exactly why it is worth
  checking the card yourself before you ship anything built with one
  of these.

## Related

- [Ollama](./ollama.md) — the runner these commands assume.
- [LM Studio](./lm-studio.md) · [Jan](./jan.md) — friendlier interfaces
  over the same models.
- [Where your code goes](handbook/practice/where-your-code-goes.md) —
  why local matters.
