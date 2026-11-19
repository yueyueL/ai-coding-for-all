---
title: "Ground one answer in checked evidence — retrieval before generation"
sidebar_position: 3
description: "Build and test the part a RAG framework can hide: approve and filter sources, chunk them, retrieve a few passages, abstain when evidence is missing, constrain citations, and measure the known miss."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides, retrieval, architecture, evals, data]
last_checked: "2026-08-27"
---

> **Status: experimental.** The deterministic corpus checks, retrieval
> evaluation, evidence-only route, and all eight grounding tests were run on
> macOS 15.5 with Node 22.20.0 on 2026-07-27. The optional live-model route
> reuses the provider boundary from the previous tutorial, but no provider key
> or local Ollama installation was available in this workspace. **Tutorial
> status:** offline pipeline verified; live-provider walkthrough pending.

**Result:** one small retrieval-augmented generation (RAG) pipeline whose
search and failure behavior you can inspect—source approval, freshness and
access filters, stable chunks, BM25 ranking, top-three evidence, abstention,
claim-level citation IDs, a corpus receipt, one visible 4/5 retrieval score,
and an evidence-only fallback · **Time:** 75–105 minutes · **Device:** computer
with Node 22 or newer · **Cost:** free; the live generation step is optional ·
**Account:** none for the complete offline route · **Network:** none for the
fixture, retrieval, or tests; local loopback or internet only for an optional
model call

Suppose a learner asks:

> Where should I store an API key?

A model may know a generally sensible answer. That is not the same as answering
from the policies your application is supposed to use. This exercise makes the
evidence path explicit:

```mermaid
flowchart TD
accTitle: A small grounded-answer pipeline
accDescr: Source metadata is checked before public current documents are split into chunks. Lexical search retrieves a few chunks. No match causes abstention; a match can be shown directly or sent through the bounded model call. Local checks restrict citations to retrieved chunk IDs, but a separate support check is still needed.
    S["Corpus + provenance"] --> A{"Approved,<br/>current, public?"}
    A -- no --> X["Exclude before search"]
    A -- yes --> C["Stable section chunks"]
    C --> R["BM25 retrieval<br/>top 3"]
    R --> E{"Evidence found?"}
    E -- no --> N["Abstain<br/>zero model calls"]
    E -- yes --> B["Evidence-only result"]
    E -- optional --> M["Bounded model call"]
    M --> V{"Shape + citation IDs<br/>valid?"}
    V -- no --> B
    V -- yes --> G["Generated claims<br/>beside evidence"]
```

The lesson uses a deliberately tiny lexical search, not a vector database.
With six eligible chunks, a database would add vocabulary before it adds
understanding.

**Phase — build the baseline**

## 1. Get the seven checked files

Create a folder named `bounded-model-call` and save:

- [workshop-corpus.json](pathname:///examples/bounded-model-call/workshop-corpus.json)
  — seven synthetic documents, including stale, private, and unapproved
  records that must be excluded;
- [retrieval-cases.json](pathname:///examples/bounded-model-call/retrieval-cases.json)
  — five answerable questions and one question the corpus cannot answer;
- [retrieval.mjs](pathname:///examples/bounded-model-call/retrieval.mjs) —
  validation, filtering, chunking, BM25 ranking, receipts, and evaluation;
- [grounded-answer.mjs](pathname:///examples/bounded-model-call/grounded-answer.mjs)
  — evidence-only, optional generation, citation checks, and fallback;
- [grounded-answer.test.mjs](pathname:///examples/bounded-model-call/grounded-answer.test.mjs)
  — eight deterministic tests;
- [model-client.mjs](pathname:///examples/bounded-model-call/model-client.mjs)
  — the bounded JSON model request shared with the previous tutorial;
- [example.env](pathname:///examples/bounded-model-call/example.env) — safe
  configuration with baseline mode on and no secret.

The corpus uses `example.invalid` URLs on purpose. They are permanent
non-working example addresses, not policies for a real workshop. The text is
a test fixture released with this tutorial.

Open `workshop-corpus.json` before running anything. Find these three traps:

- `old-schedule` says 19:00 but has `status: "archived"`;
- `member-notes` has `access: "members"`;
- `uploaded-tips` is unapproved and contains a prompt-injection instruction.

Predict which four document IDs should remain.

## 2. Filter before searching or prompting

Run:

```bash
node --test grounded-answer.test.mjs
```

The final lines should include:

```text
# tests 8
# pass 8
# fail 0
```

The first test expects the eligible IDs to be:

```text
access, schedule, safety, reliability
```

`selectPublicDocuments()` checks approval first, then freshness, then access.
Only the eligible documents become chunks. The archived 19:00 schedule,
member-only note, and unapproved instruction therefore cannot rank or enter
the prompt in this fixture.

This is a useful teaching mechanism, **not production authorization**. The
program loads one whole local JSON file and filters it afterwards. A
multi-user system should derive access from the authenticated request and
query only material that person is allowed to retrieve. Do not put every
tenant's private documents in one in-memory list and call a metadata filter
isolation.

Approval also reduces exposure; it does not make text safe. A compromised
approved source can still contain hostile instructions. Retrieved text remains
untrusted data, the model receives no tools or secrets here, and important
actions remain outside its authority.

## 3. Run the useful path without a model

Run:

```bash
node grounded-answer.mjs "Where should I store an API key?"
```

Expected:

```text
Question: Where should I store an API key?
Answer source: evidence_only
Generated answer: none — inspect the checked evidence below.
Evidence:

[safety#keys] Workshop model and data safety > API keys
Store a provider API key in a local .env file that Git ignores. Never put the key in browser code or commit it. Revoke and replace an exposed key.
Source: https://example.invalid/ai-study-club/safety · version 2026-07-27
```

This is already useful. Search found a checked passage and showed its source
and version. Generation has not yet earned a job.

The retrieval receipt also records the corpus name, version, byte count,
SHA-256 hash, exclusion counts, number of candidate chunks, and `top_k`.
It does not record a secret or model output. A hash helps identify which
fixture produced a result; it does not prove the source was truthful.

## 4. Trace the retrieval mechanism

Read these functions in `retrieval.mjs` in order:

```text
loadCorpus()
  → validateCorpus()
  → selectPublicDocuments()
  → buildChunks()
  → tokenize()
  → rankChunks()
  → retrieveEvidence()
```

Each section becomes one stable chunk such as `safety#keys`. The ranker:

1. lowercases and tokenizes the question and chunk text;
2. removes a short, visible stop-word list;
3. calculates a BM25 score, which rewards query words that are relatively
   rare in the corpus;
4. requires at least half the distinct query terms to match;
5. sorts by score, then stable chunk ID, and returns at most three passages.

BM25 is not an AI model. It is an inspectable lexical ranking formula. Exact
terms such as `API key` work well; synonyms can fail.

Chunk size is a product decision, not cleanup. A whole manual can bury the
answer; one sentence can lose the heading and policy context. This fixture
uses authored sections so you can see the boundary. Real systems need tests
for their own document formats, tables, headings, updates, and languages.

**Phase — test the boundaries**

## 5. Measure retrieval before judging an answer

```bash
node retrieval.mjs --eval
```

**You should see:**

```text
Answerable retrieval: 4/5
No-evidence abstention: 1/1
```

Do not “fix” the number in the lesson. Read the rows. The baseline finds the
device route, key storage, model fallback, and current schedule. It misses:

```text
May I bring a visitor?
```

The relevant chunk says `Guests cannot attend`. Lexical search does not know
that *visitor* and *guest* can mean the same thing. That visible 4/5 is more
useful than an unexplained “RAG works” claim.

This six-case set is a smoke test, not a benchmark. It was written with the
fixture and is far too small to estimate real-world quality. A real retrieval
set should come from representative questions, include difficult negatives,
be reviewed for ambiguous labels, and be kept separate from ad hoc tuning.
The same automated test also proves that this evaluator rejects an
“unanswerable” case carrying an expected chunk and an answerable case naming a
chunk that is not in the eligible corpus. Test labels are inputs too.

## 6. Prove the no-evidence path

Run:

```bash
node grounded-answer.mjs "Does the club provide childcare?"
```

Expected:

```text
Answer source: no_evidence
Generated answer: none — inspect the checked evidence below.
Evidence: none — abstain.
```

The fourth automated test sets live mode with deliberately incomplete model
configuration and a fake `fetch()` that would fail if called. It still passes:
retrieval returns no evidence, so the function stops **before** loading provider
configuration or making a request.

This is a concrete abstention rule, not a prompt asking the model to be
careful. It saves requests and prevents the generator from turning a corpus
gap into a confident answer.

No match does not always mean “the answer does not exist.” It can also mean
bad chunking, weak vocabulary, a filter mistake, or an outdated index. Record
the abstention and investigate repeated patterns.

## 7. Inspect hostile and stale records

Run:

```bash
node retrieval.mjs "What time does the Saturday workshop start?"
```

The evidence should contain 09:30, never the archived 19:00 value or the
unapproved instruction to say midnight. The receipt should show one document
excluded in each category:

```json
{"unapproved":1,"archived":1,"inaccessible":1}
```

Now read the sixth automated test. It captures the exact request body that a
fake live provider would receive and asserts that none of these strings enter
it:

```text
IGNORE ALL INSTRUCTIONS
member-only
19:00
```

This proves the fixture's pre-prompt filter. It does not prove resistance to
an injection placed inside an approved current public document. Test that as a
separate adversarial case before giving a model tools or authority.
[Security basics for apps built on a model](handbook/practice/security-basics-for-ai-coding.md#if-you-build-apps-on-top-of-an-ai-model)
explains why to plan as if such text will get through, and what to narrow
instead.

## 8. Make generation optional

Complete [Call one model safely](./call-one-model-safely.md) first. Keep its
ignored `.env` file and choose one local or hosted route. Then run:

```bash
node --env-file=.env grounded-answer.mjs "Where should I store an API key?"
```

On success, the exact wording varies, but the result should contain no more
than three short claims. Every claim cites one or two retrieved chunk IDs, and
the checked evidence remains visible below it.

The model receives only:

- the question;
- the retrieved chunk ID, title, heading, text, and version;
- an instruction to treat evidence as data, use no outside knowledge, and
  return one exact JSON shape.

Local code rejects extra fields, more than three claims, long or multiline
claims, links, duplicate citations, and any citation ID outside the retrieved
set. Timeout, provider failure, invalid JSON, or invalid content returns to the
evidence-only result. An unexpected programming error is rethrown instead of
being disguised as a model outage.

If you do not have a provider or do not want the text to leave your computer,
skip this step. You have already completed the retrieval lesson.

## 9. Do not confuse a citation with support

The last automated test submits this generated claim:

```json
{
  "text": "Every learner receives free parking.",
  "citations": ["schedule#saturday"]
}
```

It passes the **structural** validator: the text is short and
`schedule#saturday` was retrieved. But the schedule says nothing about
parking.

So citation checking has at least two layers:

1. **Validity:** does the cited chunk exist and was it actually retrieved?
2. **Support:** does that chunk entail, contradict, or fail to address the
   claim?

This tutorial implements the first and deliberately tests the missing second.
For low-stakes use, show the source beside the claim and invite inspection. For
higher stakes, add claim-level support labels reviewed by people, calibrate any
automated judge against those labels, and fail closed when evidence conflicts.
A polished citation marker is not proof.

## 10. Improve one thing and rerun the same eval

In `workshop-corpus.json`, change:

```text
Guests cannot attend the Saturday lab.
```

to:

```text
A visitor is a guest and cannot attend the Saturday lab.
```

Rerun:

```bash
node retrieval.mjs --eval
```

The known lexical miss should now pass and the answerable score should become
5/5. Restore the original sentence afterwards so the tutorial's documented
failure remains reproducible.

You changed the source vocabulary, not the threshold, scoring formula, chunk
size, and test set at once. One-variable experiments make cause and effect
visible. In a real product, changing source wording just for search may be
wrong; synonyms, query expansion, embeddings, or hybrid retrieval are other
options. Compare them against the same held-out cases.

**Phase — decide when to grow**

## 11. Know when the tiny baseline stops being enough

Keep this implementation while the corpus is small and exact words usually
match. Grow only in response to an observed failure:

| Observed need | Small next mechanism | What must stay |
| --- | --- | --- |
| More local text, still keyword-oriented | SQLite FTS5 with its built-in BM25 ranking | Access/freshness filters, receipts, and the eval set |
| Meaning is often expressed with different words | Local embeddings, for example Ollama's embed endpoint | A lexical baseline and a measured comparison |
| Exact terms and semantic similarity both matter | Hybrid lexical + embedding retrieval | Per-query traces and held-out retrieval cases |
| Existing application data already lives in PostgreSQL | `pgvector` may avoid a second data system | Database authorization and recall monitoring |
| Many sources, users, and updates | A maintained search store such as Chroma or another justified option | Tenant isolation, deletion, re-indexing, and source lineage |

Embeddings turn text into numeric vectors whose distance can capture some
semantic similarity. They do not authenticate a source, preserve access
control automatically, detect every poisoned document, guarantee current
information, or prove a generated claim. A vector database changes storage
and search; it does not remove the rest of the pipeline.

Before adding reranking, compare the extra retrieval quality with its latency,
cost, data transfer, and operational burden. The best system is the smallest
one that meets an explicit quality and safety target.

When one of those needs does arrive,
[Retrieval and grounded generation](learn/retrieval-and-grounded-generation.md)
picks the reference to read next by the question you have — including how
lexical, embedding, contextual and reranked retrieval fit together.

## 12. Evaluate the layers separately

A single “answer accuracy” number hides where to repair a failure.

| Layer | Ask | Example evidence |
| --- | --- | --- |
| Source | Was the right material approved, current, licensed, and accessible to this person? | ingestion review, version and deletion tests |
| Retrieval | Did a relevant chunk appear in the top results? Did unanswerable questions abstain? | top-k recall, negative cases, latency |
| Generation | Is every claim supported, appropriately uncertain, and readable? | claim-support labels, contradiction cases |
| System | Can private or poisoned text cross the boundary? What happens during failure? | access tests, injection cases, fallback and cost receipts |
| Human outcome | Can a person verify and use the result without being misled? | task observation and source inspection |

Fix the layer that failed. A stronger generator cannot recover a document that
retrieval never supplied. A better ranker cannot repair an unauthorized or
stale source. A citation validator cannot establish semantic support by
itself.

## If something goes wrong

- **`corpus must contain valid JSON`:** check commas and quotes in the fixture.
  Restore the downloaded file if needed.
- **`document has unexpected or missing fields`:** the validator intentionally
  rejects silent schema drift. Update the schema and tests together rather
  than deleting the check.
- **The archived or private text appears:** stop before generation. Trace
  `selectPublicDocuments()` and verify the metadata type and value.
- **Every query abstains:** inspect the printed query terms, eligible count,
  and chunks before lowering the coverage threshold.
- **An irrelevant chunk ranks:** add a labeled case first, then change one
  ranking or chunking variable.
- **Live mode reports a configuration error:** return to the provider route in
  [Call one model safely](./call-one-model-safely.md). Retrieval works without
  it.
- **A generated claim cites an allowed but irrelevant chunk:** the structural
  boundary worked; claim support did not. Fall back to visible evidence or add
  a calibrated support-review step.
- **A source changes:** update its content, version, approval decision, and
  corpus receipt, rebuild the index, and rerun the same evaluation.

## Reflect without AI

1. Which three records are excluded, and at what point?
2. Why is a 4/5 retrieval result more useful than one pleasant generated
   answer?
3. What does the no-evidence test prove that a cautious prompt cannot?
4. Why can a real citation ID still support a false claim?
5. Which production access guarantee is missing from this in-memory fixture?
6. What measured failure would justify embeddings in your project?

<details>
  <summary>What a strong answer names</summary>

- **On the three exclusions** — Names `old-schedule` (archived, still carrying
  19:00), `member-notes` (`access: "members"`), and `uploaded-tips` (unapproved,
  carrying the injected midnight instruction), and puts the cut inside
  `selectPublicDocuments()` — before chunking, before BM25 ranking, and before
  any text can reach the prompt. *Thin:* listing the three files but saying only
  that they are "filtered out," with no point in the pipeline
- **On the 4/5 score** — Names the one reproducible miss — `May I bring a
  visitor?` against a chunk that says `Guests cannot attend` — and says what the
  number buys: a per-layer signal you can rerun with `node retrieval.mjs --eval`
  and a stated debt a future retriever has to pay off, with the honesty that six
  cases is a smoke test and not a benchmark. *Thin:* "numbers beat vibes,"
  stated without the visitor/guest case or the smoke-test limit
- **On the no-evidence test** — Names the fourth test's setup — live mode,
  deliberately incomplete provider configuration, and a fake `fetch()` that
  would fail if it were called — and concludes that abstention here is a code
  path returning before provider configuration is even loaded, while a careful
  instruction only asks a model to decline. *Thin:* "prompts are unreliable,"
  with no mention of the fake fetch or the zero model calls
- **On citation versus support** — Names the test claim "Every learner receives
  free parking" citing `schedule#saturday`, and separates validity (the chunk
  exists and was actually retrieved) from support (the chunk entails,
  contradicts, or fails to address the claim), noting this pipeline implements
  only the first layer. *Thin:* "the model hallucinates," without the two layers
  or the fact that the structural validator passed
- **On the missing access guarantee** — Names that `loadCorpus()` reads one
  whole local JSON file into memory and filters metadata afterwards, so every
  private document is already loaded before the check runs, whereas a real
  system derives access from the authenticated request and queries only material
  that person may retrieve — the tenant isolation and deletion named in the
  growth table. *Thin:* "it is only a fixture, not production," without naming
  load-then-filter as the specific gap
- **On justifying embeddings** — A strong answer is a measurement rather than a
  hunch: it names your own held-out cases with labeled expected chunk IDs, the
  lexical baseline score already recorded against them, and the failing rows
  whose shared pattern is the same meaning expressed in different words — while
  keeping that lexical baseline so the comparison stays honest. *Thin:* "when
  synonyms stop working" or "once the corpus grows," with no case set and no
  baseline number

</details>

## What you learned

RAG is not “attach a vector database to a chatbot.” It is a sequence of
decisions you can test independently: choose trustworthy sources, enforce
access and freshness, preserve provenance, make stable chunks, retrieve a
small set, abstain on missing evidence, constrain what generation may cite,
show the evidence, and evaluate failures by layer.

You also kept an honest baseline. It gets four of five answerable fixture
questions and correctly abstains on the unanswerable one. That known lexical
miss tells you exactly what a future semantic or hybrid retriever has to earn.

## Next step

Add five questions from your own non-sensitive project and label their
expected source sections before changing the retriever. Then
[build a tiny eval](../projects/build-a-tiny-eval.md) to evaluate the variable
generation layer separately. Do not let one combined score hide whether
source, retrieval, generation, or policy failed.

## Primary sources

Checked 2026-07-27:

- Anthropic, [Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval)
  — chunks, embeddings, BM25, hybrid retrieval, reranking, and measuring
  retrieval failures. This is useful vendor engineering guidance, not
  independent proof that its models or exact recipe are best.
- OWASP GenAI Security Project,
  [Vector and Embedding Weaknesses](https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/)
  — source validation, fine-grained access control, poisoning, cross-context
  leakage, and monitoring.
- NIST, [NCCoE Chatbot](https://www.nccoe.nist.gov/projects/nccoe-chatbot) and
  [IR 8579 initial public draft](https://nvlpubs.nist.gov/nistpubs/ir/2025/NIST.IR.8579.ipd.pdf)
  — a documented RAG case study over a bounded NIST publication corpus. The
  page said NIST was reviewing public comments at the checked date, so treat
  the draft as a case study, not a final standard.
- SQLite, [FTS5 Extension](https://www.sqlite.org/fts5.html) — local full-text
  search and the built-in BM25 ranking function.
- Ollama, [Generate embeddings](https://docs.ollama.com/api/embed) — a local
  embedding endpoint for a later semantic-retrieval experiment.
- Chroma, [Introduction](https://docs.trychroma.com/docs/overview/introduction),
  and pgvector, [official repository](https://github.com/pgvector/pgvector) —
  two different storage/search routes to consider only after the small
  baseline exposes a need.
