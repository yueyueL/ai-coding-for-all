---
title: "Train & adapt models"
sidebar_position: 3
description: Machine-learning frameworks and libraries, and the tools for fine-tuning, compressing, training and tracking models — for changing a model rather than calling it.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import mlFrameworksShelf from '@generated/materials-index/default/shelf-ml-frameworks-libraries.json';
import trainingShelf from '@generated/materials-index/default/shelf-model-customization-training.json';

The last layer of the [AI application stack](tools/technical-inventory.md),
and the one a first AI feature skips. These tools change a model rather than
call it.

## Short answer

**Skip this page until an eval shows that prompting and retrieval are not
enough.** Fine-tuning costs data, GPU time and a way to measure whether the new
model is better, so build the [tiny eval](tutorials/projects/build-a-tiny-eval.md)
first. If you are here to learn how models work rather than to change one,
start with the ML frameworks: PyTorch and Hugging Face Transformers underlie
many of the training tools further down.

## ML frameworks & libraries

The libraries you import to build and train models: deep-learning frameworks,
libraries of pretrained models, classical machine-learning and language
libraries, and the array and dataframe libraries underneath them,
[NumPy](#shelf-entry-numpy) and [pandas](#shelf-entry-pandas). Code a model
wrote for pandas 2 can behave differently on pandas 3, as that entry explains.
On a Mac with Apple silicon, [MLX](#shelf-entry-mlx) trains and runs models
without CUDA. A free GPU to run them on is an opportunity, not a tool: see
[cloud compute](opportunities/cloud-compute/index.md).

## Fine-tuning & training

Tools for each job in a training project: fine-tune an open model, make it
smaller, build a dataset, train with reinforcement learning, train across many
GPUs, and track experiments so results can be compared.

<ShelfRoutes data={trainingShelf} />

## The complete shelves

<ShelfLandscape
  data={[
    mlFrameworksShelf,
    trainingShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. The order within a group is a navigation aid, not a ranking.</p>}
/>
