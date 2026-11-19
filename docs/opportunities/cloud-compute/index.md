---
title: "Cloud & compute: overview"
sidebar_position: 1
description: Free notebooks, development machines and cloud free tiers an individual can sign up for — how to run real projects when your own machine isn't enough.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import cloudComputeGpuShelf from '@generated/materials-index/default/shelf-cloud-compute-gpu.json';

Sooner or later a project needs more than your laptop: a GPU to train
something, a server to host something, storage that survives. This shelf holds
the routes an individual can sign up for free, from zero-setup notebooks to
cloud-provider free tiers. When a free allowance is too small, the clouds that
rent a GPU by the hour are a Tools shelf:
[Model APIs & GPU hosting](../../tools/ai-stack/models.md#shelf-group-hosted-inference-apis-rent).

**At a university or research institute?** National supercomputers, shared
research clouds and company compute grants for research projects are on their
own shelf: [Supercomputers & research computing](./public-national-computing.md).
They are larger and slower to obtain, and nearly all need an affiliation.

## Short answer

**For free GPU time with nothing to set up, start with a
[browser notebook](#shelf-group-cloud-compute-gpu-start-now); for a real
development machine in the browser, use a
[cloud development machine](#shelf-group-cloud-compute-gpu-dev-machine).**
Both start with a free account. Check the card for what sign-up asks of you:
some notebooks need a verified phone number before they give you a GPU, and
some platforms need a local account. Each route below names where to start
when it has a clear first step.

**A full cloud account is a different commitment.** Most of the cloud free
tiers below ask for a payment card or an identity check at sign-up, even for
the free part, and bill you once you pass the allowance. The GPU rental group
is paid from the first minute.

A zero-price allowance does not make a cloud account risk-free. Before you
sign up, check:

- how long a session lasts, whether your files are kept, and whether a GPU is
  always available;
- how much compute and storage is included, and what happens when you reach
  the limit;
- whether billing starts by itself when the free part or the trial ends, or
  when you use more than the allowance;
- whether the credit expires, and whether you can set a hard spending cap.

Enable hard limits where available, stop rented machines you are not using,
and start with notebooks or an included development-machine allowance if you
do not yet need a full cloud account.

## What do you need to run?

The routes below go from nothing-to-set-up to a full cloud account, then to
paid rental. It is an order by setup and billing risk, not by the amount or
quality of compute.

<ShelfRoutes data={cloudComputeGpuShelf} />

## The complete shelf

Everything on the shelf, in the same groups as the routes above. Regroup it by kind, topic, cost or level with the
controls, or search it — names, summaries, subjects and verified
languages are all matched.

<ShelfLandscape
  data={cloudComputeGpuShelf}
  intro={<p>Open an entry for its dated evidence, eligibility and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the program.</p>}
/>

## Good to know

Cloud bills are the classic budget accident. Before touching anything
that *can* bill, set alerts and hard caps where available, understand what
happens when the free allowance ends, and read the entry's "How to get it
affordably" section. The [cost guide](../../handbook/practice/what-ai-coding-costs.md#stay-free)
explains how to choose a safe $0 route.
