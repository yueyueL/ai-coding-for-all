---
title: "A model that works in your language"
sidebar_position: 12
sidebar_label: "Models in your language"
description: National and multilingual model families, and the public or university APIs that serve them — for readers whose first language is not English.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-08-31"
---

English is not the constraint this site can fix, but it is the one most often
in the way. Two different questions hide inside "does this work in my
language", and they have different answers:

1. **Will a general model handle my language well enough?** Often yes for
   widely-published languages, unevenly for everything else, and no page here
   can promise it — that is a claim about model quality, which this catalogue
   does not make.
2. **Is there a model or an API built *for* my language, by people who publish
   in it?** That one is answerable, because those projects say so themselves.

This page is about the second. It routes into the catalogue; it keeps no list
of its own.

## Short answer

**If you want a model built for your language, look for a national or regional
family first, and reach it through a public or academic API rather than a
consumer product.** Those two routes — the models, and the places that serve
them — are separate shelves on this site, which is why they are easy to miss.

## The two routes, and what each gives you

**Model families built for a language or a region.** Open the
[models built for a language or region](tools/ai-stack/models.md#models-built-for-a-language-or-region).
These are projects whose stated purpose is a language, a script or a region:
Switzerland's Apertus, Singapore's SEA-LION, Korea's EXAONE and HyperCLOVA X
SEED, Japan's LLM-jp and Rakuten AI, Taiwan's Llama-Breeze2, India's Krutrim,
Indonesia's Sahabat-AI, Spain's Salamandra from the Barcelona Supercomputing
Center, the UAE's Arabic-English Jais, and Cohere Labs' multilingual Aya. The
shelf also holds Latin America's
[Latam-GPT](/landscape?q=Latam-GPT#landscape-entry-latam-gpt), INSAIT's
Ukrainian [MamayLM](/landscape?q=MamayLM#landscape-entry-mamaylm-insait) and
Bulgarian [BgGPT](/landscape?q=BgGPT#landscape-entry-bggpt-insait), Greece's
[Llama-Krikri](/landscape?q=Llama-Krikri#landscape-entry-llama-krikri-ilsp) and
Kazakhstan's [ISSAI models](/landscape?q=ISSAI#landscape-entry-issai-kazakh-models).
Most publish weights, so the card tells you whether you can run it yourself.

**Public and university APIs.** Two groups on the model API page hold them,
served by a research institute, a national programme or a university rather
than a commercial provider. The
[models built for a language or country](opportunities/model-apis/index.md#shelf-group-model-api-access-public-services)
include Poland's PLLuM, India's Bhashini, Qatar's Fanar and Farasa for Arabic,
Thailand's Typhoon and Japan's Sakura AI Engine. The services
[through a university or research institute](opportunities/model-apis/index.md#shelf-group-model-api-access-institution)
include Poland's PCSS, Germany's KISSKI, and Blablador from Forschungszentrum
Jülich, and are usually open only to members. They
usually ask who you are and what you are doing, and they usually do not ask for
a card. That group also lists Portugal's IAedu, a free chat portal for staff,
students, teachers and researchers at member institutions; its official pages
mention no API (checked 2026-11-28). The
[Public AI Inference Utility](opportunities/model-apis/index.md#shelf-entry-public-ai-inference-utility)
is a nonprofit gateway to open-weight models, among them Switzerland's
Apertus and Southeast Asia's SEA-LION. New accounts get $2 of free starter
credit; after that, you add a payment method and top up a wallet to pay per
token (checked 2026-11-28).

## Choose this if...

| Your situation | Where to go | Why |
| --- | --- | --- |
| You want to read, watch or work through material in your language | [Learn AI coding in your language](learn/collections/learn-in-your-language.md) | That page owns the learning half, and carries routes the filter cannot index |
| You want to filter every entry by a verified teaching language | [Language Navigator](/language-navigator) | Reads the `languageCodes` the catalogue records with evidence |
| You want a model you can run on your own machine | [Local & open-weight models](tools/local-models/index.md) | The runners and the hardware floors, separate from which model to run |
| You want an API key today and language is secondary | [Free model APIs & trial credit](opportunities/model-apis/index.md) | The standing free tiers, most of which are English-first |
| You are building for a language and need data | [Public data and APIs](learn/collections/public-data-and-apis-for-projects.md) | Datasets with documented access, including several language corpora |

## What this page cannot tell you

**It does not rank models, and it cannot tell you whether one is good at your
language.** A project saying it was built for a language is a fact about the
project's stated purpose, which is what the cards record. Whether the output is
any good for your task is something only your own evaluation answers — the
[tiny eval tutorial](tutorials/projects/build-a-tiny-eval.md) is the shortest
route to finding out, and it works just as well in your language as in English.

**A national model is not automatically an open one, and not automatically
free.** Read the card: openness, cost and the licence are recorded separately,
and several of these publish weights under terms that restrict commercial use.

**Coverage here follows what projects publish, not what languages exist.** A
language with no entry on this page is far more likely to be a gap in this
catalogue than a gap in the world. If you know of one,
[tell us](help/suggest-a-resource.md) — the entry needs an official page
stating the language, which is the same bar every other route here clears.
