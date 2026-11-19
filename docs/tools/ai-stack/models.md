---
title: "Models & where they run"
sidebar_position: 1
description: Model families and model hubs, models built for a language or region, hosted inference platforms and gateways — what each shelf holds, how they differ and where to start.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import foundationModelsShelf from '@generated/materials-index/default/shelf-foundation-models.json';
import languageModelsShelf from '@generated/materials-index/default/shelf-language-and-regional-models.json';
import hostedInferenceShelf from '@generated/materials-index/default/shelf-hosted-inference-apis.json';
import gatewaysShelf from '@generated/materials-index/default/shelf-model-gateways-routing.json';

The first layer of the [AI application stack](tools/technical-inventory.md):
the models themselves, and the hosted services that run them for you. Running a
model on your own machine has its own guide,
[Local & open-weight](tools/local-models/index.md). The free keys most people
start with are under [Free model APIs & trial credit](opportunities/model-apis/index.md)
in Opportunities.

## Short answer

**For a first call you do not need to choose from these shelves.** Follow
[Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md)
with a local model or a free key. Come here when you need a particular model
family, a model built for your language, a platform to host an open model, or
one endpoint in front of several providers.

## Models & model hubs

A model family is the set of models one publisher releases. You can download an
open-weight family and run it wherever its licence allows. A hosted family is
available only through its publisher's API or cloud partners. Hubs are where
open models and datasets are published, and where you download them.

<ShelfRoutes data={foundationModelsShelf} />

## Models built for a language or region

A model goes on this shelf when its publisher says it was built for a
particular language, script or region. A general family may handle your
language as well: [Models in your language](learn/collections/models-in-your-language.md)
explains how to tell, and a [tiny eval](tutorials/projects/build-a-tiny-eval.md)
is the way to check.

<ShelfRoutes data={languageModelsShelf} />

## Model APIs & GPU hosting \{#hosted-inference--gpu-platforms\}

Platforms that run models for you and bill by use: metered APIs for open
and proprietary models, including the large clouds' model platforms; regional
and public-interest services; speech and embedding APIs; serverless GPUs for a
model you package yourself; and clouds that rent you a GPU by the hour.

<ShelfRoutes data={hostedInferenceShelf} />

## Model gateways: one API, many models \{#model-gateways--routing\}

A gateway sits between your code and one or more providers. It gives you one
key and one request format for many models, plus budgets, logs and fallbacks.
Add one when a single provider is no longer enough, not before.

<ShelfRoutes data={gatewaysShelf} />

## The complete shelves

<ShelfLandscape
  data={[
    foundationModelsShelf,
    languageModelsShelf,
    hostedInferenceShelf,
    gatewaysShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. The order within a group is a navigation aid, not a ranking.</p>}
/>
