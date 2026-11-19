---
title: "AI & machine learning"
sidebar_position: 3
description: Courses that explain how AI and machine learning actually work — from gentle AI literacy to deep learning and large language models.
---
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import coursesShelf from '@generated/materials-index/default/shelf-courses-you-can-finish.json';

These teach the theory under the tools — useful when you want to understand
*why* AI behaves as it does, not just how to prompt it. They range from
no-math introductions to serious deep-learning courses.

## Short answer

**Start with [Elements of AI](learn/courses/ai-and-ml/elements-of-ai.md)** — no
maths, no programming, a few weeks of casual study, and a free certificate for
the first course.
Unless you already code well, in which case go straight to
[fast.ai](learn/courses/ai-and-ml/fast-ai.md); and if you want the models behind
coding tools specifically, the
[Hugging Face LLM Course](learn/courses/ai-and-ml/hugging-face-llm-course.md) is
the target — but it assumes solid Python *and* a prior deep-learning course, so
check that before you open it.

**On this shelf the thing to check is what each course assumes you already
know** — it is the only shelf here where starting in the wrong place wastes
weeks rather than minutes. Some entries need no coding at all; others assume
Python or mathematics. Open a card or local entry and read its prerequisite
evidence before choosing.

## By format

This guide names the bridges between courses: what to learn before each. The
shelf at the foot of this page holds courses only — the same subject in every
format:

| Format | Where to start | Everything on this subject |
| --- | --- | --- |
| Course you can finish | The shelf below | [All courses](/learning?topic=machine-learning&kind=courses-you-can-finish) |
| Platform or academy | [Kaggle Learn](kaggle-learn.md), [NVIDIA Deep Learning Institute](nvidia-deep-learning-institute.md), or [CodeAI](codeai.md) for school-age learners | [All platforms](/learning?topic=machine-learning&kind=learning-platforms) |
| A real class's lectures and assignments | [Stanford CS336](stanford-cs336-language-modeling-from-scratch.md), once the prerequisites below are behind you | [All classes](/learning?topic=machine-learning&kind=university-class-materials) |
| Single lesson | One concept at a time | [All single lessons](/learning?topic=machine-learning&kind=single-lessons-and-material) |

Or every [machine-learning](/landscape?topic=machine-learning) and
[LLM-foundations](/landscape?topic=llm-foundations) entry on the Landscape.

## The prerequisite bridges

The Short answer above stands; what this shelf adds is the bridge courses.
Before
[Google's ML Crash Course](learn/courses/ai-and-ml/google-machine-learning-crash-course.md),
know that it expects basic algebra and Python — if you have not coded
before, get that first through
[Kaggle Learn](learn/courses/ai-and-ml/kaggle-learn.md) (it teaches Python
hands-on in the browser) or the
[coding foundations](learn/courses/coding-foundations/index.md) group.

## How to pick

Every line here is a prerequisite read from the entry's own page; the
Short answer above still stands.

- **No maths, no code, and you want to know what AI is?**
  [Elements of AI](learn/courses/ai-and-ml/elements-of-ai.md). For a
  school-age learner, [CodeAI](learn/courses/ai-and-ml/codeai.md) — the
  nonprofit formerly called Code.org — assumes no coding at all.
- **Want to learn Python and machine learning at the same time, in the
  browser?** [Kaggle Learn](learn/courses/ai-and-ml/kaggle-learn.md): short
  micro-courses with free notebook compute, so there is nothing to install.
- **Already write Python and want to train models?**
  [fast.ai](learn/courses/ai-and-ml/fast-ai.md) is written for people who
  already code and starts from working models rather than theory. The
  [Google ML Crash Course](learn/courses/ai-and-ml/google-machine-learning-crash-course.md)
  is the shorter, exercise-driven survey; it expects basic algebra as well as
  Python.
- **Want a university course with a free certificate?**
  [CS50 AI](learn/courses/ai-and-ml/cs50-ai.md) teaches search, machine
  learning and neural networks in Python, and the projects are submitted
  through a free edX account.
  [MIT 6.S191](learn/courses/ai-and-ml/mit-6-s191-introduction-to-deep-learning.md)
  covers deep learning with labs that run in a browser notebook; it still
  assumes Python, and it offers no certificate.
- **Want to understand large language models specifically?** The
  [Hugging Face LLM Course](learn/courses/ai-and-ml/hugging-face-llm-course.md)
  assumes solid Python and a prior deep-learning course.
  [Stanford CS336](learn/courses/ai-and-ml/stanford-cs336-language-modeling-from-scratch.md)
  builds a language model end to end and is the deep end, honestly labelled:
  confident Python, and the compute-heavy assignments need paid cloud time.
- **Need hands-on GPU labs but own no GPU?** The
  [NVIDIA Deep Learning Institute](learn/courses/ai-and-ml/nvidia-deep-learning-institute.md)
  free self-paced courses run their labs on cloud GPUs, and MIT 6.S191's
  notebooks run in the browser.

## The complete courses shelf \{#the-complete-shelf-filtered-to-ai--machine-learning\}

The whole courses shelf, opened on this subject. The line above the list says
how many courses that is; clear the topic to see every course, or change it to
a neighbouring subject. With scripts off, it lists every course.

<ShelfLandscape data={coursesShelf} initialTopic="machine-learning" />
