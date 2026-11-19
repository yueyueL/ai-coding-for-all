---
title: "Neural Networks: Zero to Hero (Karpathy)"
sidebar_position: 8
description: "Andrej Karpathy's free, ongoing video sequence that builds neural networks — through to a working GPT — from scratch in code, with notebooks, exercises, and associated code."
level: intermediate
language: English
cost: free
access: "Fully free, no account needed. The official course page at karpathy.ai/zero-to-hero.html lists eight YouTube lectures whose stated runtimes total over 14 hours and still labels the syllabus ongoing. The MIT-licensed nn-zero-to-hero repository holds notebooks for the first six lectures; later code, Colab, and exercise links live with the videos or in separately licensed resources."
source: https://karpathy.ai/zero-to-hero.html
tags: [intermediate, free, media, by-individual]
format: mixed
made_by: individual
maturity: established
last_checked: "2026-08-13"
---

A course of eight video lectures by
[Andrej Karpathy](/people#person-andrej-karpathy) that builds neural
networks from scratch, in code: backpropagation from first principles,
then language models of increasing power, up to building a GPT and its
tokenizer by hand. The first six lectures have companion notebooks in the
course repository; later lectures point to their own code or Colab, and each
video description carries its exercises and supporting links.

## Why it's here

Our handbook explains [how AI coding models work](handbook/understand/how-ai-coding-models-actually-work.md)
at the intuition level. This course is the concrete next step for a
reader who wants to *build* that intuition in code. It starts with a
tiny scalar calculation, exposes the gradient mechanism, and adds
tensors, language modeling, and Transformer components only after the
smaller pieces are visible.

## How to get it affordably

- Start from the official eight-lecture
  [syllabus](https://karpathy.ai/zero-to-hero.html) or its broader current
  [YouTube playlist](https://www.youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ).
  Clone the first six lectures' notebooks from
  [github.com/karpathy/nn-zero-to-hero](https://github.com/karpathy/nn-zero-to-hero)
  (MIT-licensed, checked 2026-08-13), then follow each video's description for
  exercises and later materials. Those linked resources may have different
  licences from the notebook repository.

## How to study it

- Treat each video as a lab, not a show. Pause before an important line,
  predict the output or tensor shape, then run it and explain any mismatch.
- Type the smallest mechanism yourself before comparing it with the
  notebook. Use the notebook as a reference, not a substitute for the
  exercise.
- Do the exercises. After each lecture, change one input, model size, or
  training setting and record what changed. One controlled variation
  builds more intuition than replaying the video.
- In the gradient lessons, use the numerical checks to test the analytic
  result. Agreement is evidence that the implementation matches the
  mental model.

## Good to know

- The official prerequisites are "solid programming (Python), intro-level
  math (e.g. derivative, gaussian)" — this is not a zero-experience
  course. Do a [Python foundations course](learn/courses/coding-foundations/index.md)
  first.
- The official karpathy.ai page (verified 2026-08-13) lists eight lectures,
  ends with "ongoing...", and stops at "Let's build the GPT Tokenizer". That
  sequence is coherent and usable, but it is not a publisher-declared complete
  course. The current YouTube playlist also contains later videos beyond the
  website syllabus.
- The course rewards active work. The same
  [retype-don't-paste rule](skills/studying-with-ai.md) applies here.

## Related

- [How AI coding models actually work](handbook/understand/how-ai-coding-models-actually-work.md) —
  the plain-words version to read first.
- [Hugging Face LLM course](learn/courses/ai-and-ml/hugging-face-llm-course.md) —
  the framework-based route to the same understanding.
- [3Blue1Brown](learn/media/3blue1brown.md) — animated lessons on gradient
  descent, backpropagation, and the calculus under them; watch them first if
  the official math prerequisite feels shaky.
- [Learn with AI, not through it](skills/studying-with-ai.md) — study
  habits that make a course like this stick.
- [microgpt](https://karpathy.github.io/2026/02/12/microgpt/) — an optional
  dependency-free, single-file capstone covering data, tokenization, autograd,
  a small Transformer, optimization, training, and inference. Its public gist
  does not publish a reusable-code licence, so read or run it without assuming
  MIT reuse rights.
- [nanochat](https://github.com/karpathy/nanochat) — the MIT-licensed,
  experimental end-to-end continuation. Its CPU/MPS route demonstrates the
  pipeline with a weak toy model; the reference GPT-2-capability run requires
  costly multi-GPU compute.
