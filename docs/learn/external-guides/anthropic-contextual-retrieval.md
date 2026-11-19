---
title: "Anthropic's Contextual Retrieval"
sidebar_position: 22
description: "A free vendor engineering guide that compares embeddings, BM25, chunk-specific context, prompt caching, reranking, and retrieval-failure measurement for RAG systems."
level: intermediate
language: English
cost: free
cost_note: "Free to read; reproducing the method uses paid model, embedding or reranking APIs."
access: "Read the complete Anthropic Engineering article in a browser with no account. Its method can be understood for free; reproducing the model-generated chunk context, hosted embeddings, or reranking can consume model/API credits."
source: "https://www.anthropic.com/engineering/contextual-retrieval"
format: reading
made_by: product-company
tags: [intermediate, free, guides, retrieval, evals, reading, by-product-company, for-developers]
maturity: experimental
last_checked: "2026-08-05"
---

Anthropic's Contextual Retrieval article explains one approach to improving
retrieval when small chunks lose the document context that gives their words
meaning. It prepends a short, document-specific explanation to each chunk
before embedding and lexical indexing, combines embedding and BM25 results,
and optionally reranks the candidates.

The article is valuable here because it does more than present an architecture.
It defines a retrieval-failure measure and compares combinations rather than
judging the system from one pleasant generated answer.

## Why it's here

Complete the hub's
[grounded-answer tutorial](tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
first. Its known lexical miss—*visitor* versus *guest*—gives a concrete reason
to explore semantic or hybrid retrieval. This guide then adds:

- the difference between semantic embeddings and exact-term BM25 search;
- why a chunk can become ambiguous when removed from its document;
- a hybrid route that keeps both signals;
- reranking as a separate, later stage rather than a synonym for retrieval;
- retrieval evaluation before generation evaluation;
- explicit latency, storage, and inference-cost tradeoffs.

Those concepts transfer across providers even if you do not use Claude.

For structured follow-on learning, [Anthropic Academy](learn/courses/ai-assisted-development/anthropic-academy.md)
has free Skilljar courses on the Claude API, MCP, Claude Code, skills, and
subagents. A Skilljar account is required, but an Anthropic account, API key,
paid plan, and card are not; free completion certificates are distinct from the
separate US$125 Claude Certified Architect exam.

## What to question

- Anthropic makes Claude and sells the API used for its contextualization
  examples. Its reported experiments are useful vendor engineering evidence,
  not an independent comparison of providers.
- The corpus and metric in the article are not your users or documents. A
  percentage improvement there does not predict the same gain for a codebase,
  policy library, or multilingual support collection.
- Generating context for every chunk adds ingestion work, cost, and another
  model-controlled artifact that can be wrong.
- Reranking adds latency and inference cost. It should answer a measured
  retrieval failure, not arrive because the architecture diagram has room.
- Better ranking does not authenticate sources, enforce per-user access,
  remove poisoned text, or prove generated claims are supported.

## A practical reading route

Before reading the reported results, write down:

```text
My corpus:
My lexical baseline:
One known miss:
Held-out retrieval cases:
Top-k metric:
Abstention metric:
Latency and cost budget:
```

Then read the sections on embeddings plus BM25, contextualized chunks, and
reranking. Choose **one** addition to test against the same cases. Keep source
approval, access filters, chunks, and generator fixed where possible so you
can explain what changed.

If you have only a few dozen clear sections and exact terms work, the correct
conclusion may be to keep BM25.

## Related

- [Retrieval and grounded generation](learn/retrieval-and-grounded-generation.md)
  — the complete route and tool choices.
- [Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
  — the dependency-free executable baseline.
- [AI evals & observability](tools/evals-observability/index.md) — separate
  retrieval, generation, and system evidence before choosing a platform.
- [OWASP LLM Top 10](learn/external-guides/owasp-llm-top-10.md) — the access,
  poisoning, and cross-context risks that ranking quality does not solve.
