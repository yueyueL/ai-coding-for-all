---
title: "Retrieval and grounded generation: learn RAG without the magic"
sidebar_position: 17
description: "An ordered, free route from codebase search to a tested retrieval pipeline, source and access controls, optional embeddings, grounded-answer evaluation, and larger RAG systems."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, retrieval]
last_checked: "2026-07-27"
---

Retrieval-augmented generation (RAG) means finding a small set of relevant
material and placing it beside a model's question. The acronym is short; the
real system has many independently fallible parts:

```text
source → permission → version → extract → chunk → index → retrieve → generate → cite → review
```

Extraction is the step a tidy example skips. The tutorial below starts from
text; PDFs, Office files and scanned pages have to be turned into it first,
and reading order, tables and columns are where a corpus quietly loses the
passage you will later fail to retrieve. The hub maps that layer as
[context ingestion and parsing](/landscape#tools-context-ingestion-parsing);
[Docling](/landscape?q=Docling#landscape-entry-docling) is the one to look at
first when your sources are PDFs.

This collection keeps those parts visible. It combines one hub-written
executable route with a small set of primary or official references that add
a distinct next step.

**If you want one default:** complete
[Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md).
It needs no account or model for the main route. You will filter a synthetic
corpus, inspect BM25 search, keep one known miss visible, abstain when evidence
is absent, test prompt-injection and access boundaries, and learn why a valid
citation does not prove support.

## Choose by the question you have

| Your question | Use this | What it adds |
| --- | --- | --- |
| How does an AI coding tool choose a few files from a large repository? | [How tools see your codebase](handbook/understand/how-tools-see-your-codebase.md) | The newcomer mental model for context windows, indexing, retrieval, and agent exploration |
| How do I build the mechanism rather than install a framework? | [Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md) | Executable filtering, chunks, BM25, top-k evidence, abstention, citations, receipts, and eight offline tests |
| Where did “retrieval-augmented generation” come from? | [Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401) | The 2020 research paper that introduced the term and evaluated retrieval with a generator; useful history, not a current application safety guide |
| What does a bounded institutional RAG case study look like? | [NIST NCCoE Chatbot](https://www.nccoe.nist.gov/projects/nccoe-chatbot) and [IR 8579 initial public draft](https://nvlpubs.nist.gov/nistpubs/ir/2025/NIST.IR.8579.ipd.pdf) | A system grounded in a defined NIST publication corpus, with architecture and evaluation discussion; the project page still described comment review at the checked date |
| How can lexical, embedding, contextual, and reranked retrieval fit together? | [Anthropic: Contextual Retrieval](learn/external-guides/anthropic-contextual-retrieval.md) | A detailed vendor engineering recipe and retrieval-failure measurements |
| What security problems arrive with vectors and shared knowledge bases? | [OWASP LLM Top 10](learn/external-guides/owasp-llm-top-10.md), especially LLM08 | Source validation, access control, poisoning, cross-context leakage, and monitoring |
| How do I try embeddings without sending text to a hosted embedding API? | [Ollama embed API](https://docs.ollama.com/api/embed) after the hub's [first local model setup](tutorials/setup/ollama-first-local-model.md) | A local numeric embedding route; hardware and model download still matter |
| How does RAG appear inside a larger agent curriculum? | [Microsoft AI Agents for Beginners](learn/courses/ai-assisted-development/microsoft-ai-agents-for-beginners.md) | An official multilingual agentic-RAG lesson; reading is free, while running its main samples usually needs Microsoft Foundry/Azure |
| How can an agent explore beyond one top-k result list? | Jason Liu's [Beyond Chunks](https://jxnl.co/writing/2025/08/27/facets-context-engineering/) | A practitioner argument for returning source metadata, counts, categories, and useful refinement paths so a later tool call can search more deliberately |
| Is there a hosted free experiment for embedding and reranking? | [Cohere](opportunities/model-apis/cohere.md) | A free evaluation key with documented Embed and Rerank limits; it is not permitted for production, and trial inputs are not a private-data route |

No single row is “the RAG stack.” Choose the row that answers the next
engineering question, then keep the tutorial's tests while changing one
component.

That agent-facing row is a design hypothesis to test, not a reason to make
every search response larger. Start with source IDs and headings. Add counts,
facets, or a separate refinement tool only when a held-out task shows that the
agent cannot discover material beyond the first result set; metadata that does
not improve a later decision is context noise.

## What RAG can and cannot establish

Retrieval can give a model narrower, more current, or project-specific
evidence. It can make sources visible and help separate corpus gaps from
generation failures.

It does **not** automatically establish that:

- a source is authentic, licensed, current, or appropriate;
- the requester is allowed to see the retrieved document;
- the top-ranked chunk is relevant or complete;
- text inside a document is safe to follow as an instruction;
- a generated claim is supported merely because it carries a citation;
- the answer covers every important source or perspective;
- deleting a source removed it from caches, indexes, traces, and backups;
- a vector database is necessary or sufficient.

Treat the model's answer as a view over evidence, not a replacement for it.
For consequential decisions, preserve the source passage, version, and human
review path.

## Start smaller than a vector database

Choose storage from the measured problem:

| Situation | Small credible route | Why |
| --- | --- | --- |
| Tens of authored sections and exact terms | The tutorial's in-memory BM25 baseline | Nothing to install; ranking and failures fit on one screen |
| A larger local document set with keyword search | [SQLite FTS5](https://www.sqlite.org/fts5.html) | Official full-text extension with BM25 ranking in a single local database |
| Existing application data in PostgreSQL plus semantic similarity | [pgvector](https://github.com/pgvector/pgvector) | Keeps vector search near existing relational filters; authorization still belongs in the query |
| A local or self-hosted retrieval experiment | [Chroma](https://docs.trychroma.com/docs/overview/introduction) | Open-source storage/search with local, self-hosted, and hosted routes |
| Private text needs local embeddings | [Ollama embed API](https://docs.ollama.com/api/embed) | Text can stay on the machine during embedding; verify every other network and telemetry path separately |

These are starting options, not a leaderboard, and they are not the whole
layer: if a measured problem sends you past the four rows above, the hub maps
[retrieval and vector stores](/landscape#tools-retrieval-vector-stores) with
the official evidence and check date available for each entry. SQLite FTS5 is
enough for many
small documentation tools. Chroma is not automatically simpler than a
database your application already operates. `pgvector` is not automatically
the right choice if you do not otherwise need PostgreSQL. Local embedding
models use storage, memory, compute, and electricity even when their API price
is zero.

For a six-chunk tutorial corpus, adding all three would teach installation,
not retrieval.

## Use a source-and-access gate

Before indexing a source, record:

```text
Publisher and exact URL:
Owner or reviewer:
Purpose for including it:
License or permission:
Version / last updated:
Who may retrieve it:
Sensitive or personal data:
Untrusted contributor content:
Deletion / expiry rule:
Date this approval was checked:
```

Then enforce access at query time from an authenticated identity. Metadata
such as `access: members` inside one shared JSON file is a useful fixture but
not tenant isolation. A production test should prove that user A cannot
retrieve user B's chunk even when the wording is a perfect match.

For changing sources, define how updates, tombstones, and permission changes
reach every index and cache. “The page was deleted” is not the same as “all
derived embeddings and traces were deleted.”

## Evaluate retrieval before generation

Build a small labeled set with:

- representative answerable questions;
- paraphrases and synonyms, not only copied source phrases;
- questions with several plausible passages;
- stale and conflicting sources;
- questions this corpus should refuse;
- authorization cases where a relevant document must remain invisible;
- hostile text inside both unapproved and approved sources;
- multilingual questions if the product claims multilingual support.

For each question, record the expected source section and whether abstention
is correct. Measure at least:

```text
top-k retrieval hit rate
no-evidence abstention accuracy
access-control violations (target: zero)
stale-source retrievals (target: zero)
retrieval latency
```

Only after retrieval is understood should generation be graded for claim
support, contradictions, uncertainty, readability, and task outcome.
[AI evals & observability](tools/evals-observability/index.md) explains when a
one-file suite has earned a runner or tracing system.

## Compare improvements honestly

When the baseline misses synonyms:

1. freeze a held-out set before tuning;
2. add one candidate—synonyms, embeddings, hybrid search, more context, or a
   reranker;
3. hold source filters, chunks, `top_k`, and generator constant where possible;
4. compare retrieval quality, abstention, latency, cost, and data movement;
5. inspect the changed passes and regressions, not only the average;
6. keep the simpler route unless the gain matters for the actual task.

Anthropic's Contextual Retrieval article is helpful because it reports
retrieval failures under multiple combinations. It is still a vendor's
recipe, developed around that vendor's models and caching. Reproduce the
comparison on your corpus before adopting its stack.

## What this collection intentionally leaves out

- **Generic “best vector database” lists:** they go stale and compare feature
  counts before a learner has a storage problem.
- **Large orchestration frameworks:** useful after the pipeline is understood;
  poor first explanations of where evidence or permissions were lost.
- **Unverified RAG demo repositories:** a successful screenshot rarely names
  source rights, corpus version, authorization, abstention, or evaluation.
- **A long embedding-model leaderboard:** language, domain, chunking, query
  distribution, hardware, and license all change the result. Use a task-specific
  evaluation.

The collection can grow when a resource adds a tested learner route this page
does not already cover—not merely another product name.

## A safe project brief

Start with public, non-sensitive material you own or may reuse:

```text
Question type:
Approved source set:
Who may ask:
Lexical baseline:
Correct abstention example:
Known retrieval miss:
What generation may add:
What generation may never decide:
Citation-support review:
Failure fallback:
Retrieval and generation evals:
Deletion / refresh rule:
```

Keep the evidence-only route working. If generation does not measurably help
people interpret or use the retrieved material, remove it.

## Verification notes

The official pages linked here were checked on 2026-07-27. NIST IR 8579 is
explicitly an initial public draft, not a final standard. Anthropic, Cohere,
Microsoft, Ollama, and Chroma are vendors or vendor projects; their
documentation is useful for their own systems and not independent product
comparison. OWASP, SQLite, the RAG paper, and NIST provide different kinds of
evidence, but none can validate your corpus, permissions, or users for you.
