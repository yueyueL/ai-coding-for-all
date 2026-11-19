---
title: "Can I actually use this model? Reading a model license"
sidebar_position: 11
description: Open weights are not open source. Four questions to ask of any model license, where the answers live, and worked examples from models this site catalogs.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-08-17"
---

The chapter before this one is about the license on *code*. This one is about
the license on *weights*, and they are not the same problem. A model you can
download is not automatically a model you can use — several of the models in
this site's own catalog are free to download, free to run, and forbidden in the
one situation a reader is most likely to be in.

This is **not legal advice**. It is the mechanical check: four questions, and
where to find each answer. Every example below comes from this site's own
records, with the page it was read on and the date.

## Open weights is not open source

The phrase you will see most often is "open source model," and it is usually
wrong. Three different things get called that:

- **Open weights.** You can download the numbers and run them. Nothing is
  promised about *what you may do next* — that is what the license decides.
- **Open-source AI.** Weights *plus* the training code and enough about the
  data to reproduce the work. Rare.
- **An OSI-approved license** (Apache-2.0, MIT) applied to the weights. This is
  the only case where "open source" means what a developer expects it to mean.

This site keeps those apart deliberately — an entry's openness is recorded as
`open-weights`, `open-source-ai`, or `proprietary`, never collapsed into one
word. When a download page says "open source" and the LICENSE file says
something else, the LICENSE file is the one that governs.

## The four questions

Ask these in order. The first "no" is the one that matters.

1. **May I use it commercially?** Includes a paid product, client work, and
   often anything with ads. Some licenses say research and education only.
2. **May I redistribute the weights, or a model I fine-tuned from them?** And
   if so, must I ship the license text with it?
3. **Must I credit it, or name it something in particular?** Several licenses
   require a visible "Powered by…" string, or that a derivative model's *name*
   carries a required prefix.
4. **Are there limits on who, where, or how many?** User-count ceilings,
   excluded regions, an acceptable-use policy, or a carve-out for offering the
   model as a hosted service.

If you cannot answer all four from the provider's own pages, treat that as a
"no" for anything you intend to publish.

## Where the answers live

Three files, and they say different things. Read all three; a permissive answer
in one is routinely narrowed by another.

- **The model card** — the front page of the model on its hub. It names the
  license and usually links it. It is a summary, not the terms.
- **The LICENSE file** — the terms themselves, in the repository. This is the
  one that governs. If the hub's license tag says `other`, there is no standard
  license and you must read the file.
- **The acceptable-use policy** — often a *separate* document, and often where
  the regional and use-case restrictions actually live.

## Worked examples, from this site's own catalog

Every one of these is a model a reader could reasonably download this week.

**Research and education only.** LG AI Research's
[EXAONE](/landscape?q=EXAONE#landscape-entry-exaone-lg-ai-research) is downloadable with no gate. Its EXAONE AI Model
License Agreement 1.2-NC permits use "solely for research and educational
purposes," and section 3.1 says the licensee "is expressly prohibited from
using the Model, Derivatives, or Output for any commercial purposes"
([model card](https://huggingface.co/LGAI-EXAONE/EXAONE-4.5-33B), checked
2026-08-16). A portfolio project is usually fine; the freelance job you take
using it is not.

**A user-count ceiling, and a naming duty.** NAVER Cloud's
[HyperCLOVA X SEED](/landscape?q=HyperCLOVA#landscape-entry-hyperclova-x-seed) grants a royalty-free right to
use, modify and distribute — then section 4 requires a separate NAVER license
if your product passes 10 million monthly active users or "directly competes
with any product and service provided by NAVER." Products built on it must
display "Powered by HyperCLOVA X"
([model card](https://huggingface.co/naver-hyperclovax/HyperCLOVAX-SEED-Think-14B),
checked 2026-08-16). Question 3 and question 4, in one license.

**A region you might live in.** Meta's [Llama](/landscape?q=Llama%202%E2%80%934%20checkpoints#landscape-entry-llama-model) 4 uses a
custom, non-OSI Community License. Redistribution requires carrying the
license, a "Built with Llama" notice, and a Llama-prefixed *name* for
distributed derivative models; licensees above 700 million monthly active users
need Meta's approval
([LICENSE](https://github.com/meta-llama/llama-models/blob/main/models/llama4/LICENSE),
checked 2026-08-10). And in the separate Use Policy, verbatim: "With respect to any
multimodal models included in Llama 4, the rights granted under Section 1(a) of
the Llama 4 Community License Agreement are not being granted to you if you are
an individual domiciled in, or a company with a principal place of business in,
the European Union. This restriction does not apply to end users of a product
or service that incorporates any such multimodal models."
([USE_POLICY](https://github.com/meta-llama/llama-models/blob/main/models/llama4/USE_POLICY.md),
checked 2026-08-17). Read the second sentence as carefully as the first: it is
*you*, the builder in the EU, who is restricted — not the people who later use
what you built. And the restriction is not in the LICENSE file at all, which is
why you read all three documents.

**The license travels downstream.** Several excellent regional models are
built on Llama and inherit its terms:
[Sahabat-AI](/landscape?q=Sahabat#landscape-entry-sahabat-ai-goto) (Indonesian, Llama 3.1 Community License)
and [Llama-Breeze2](/landscape?q=Breeze2#landscape-entry-llama-breeze2-mediatek-research) (Traditional Chinese, Llama 3.2
Community License) each carry their publisher's terms *and* Meta's. Read both.

**A license with no standard name.** [OpenCoder](/landscape?q=OpenCoder#landscape-entry-opencoder-inf-technology) ships
under a bespoke INF agreement — the hub tag is literally `license: other` — and
its grant is "perpetual, global, non-exclusive, free of charge, and royalty-free,
and are subject to revocation"
([LICENSE](https://huggingface.co/infly/OpenCoder-8B-Instruct/blob/main/LICENSE),
checked 2026-08-16). A revocable grant is a different kind of promise from
Apache-2.0, whatever the download button looks like.

**A hosting carve-out.** TII's [Falcon](/landscape?q=Falcon#landscape-entry-falcon-tii) license is
royalty-free and requires attribution to TII in public statements about a
derivative — and Falcon 180B specifically adds "You are not licensed to use the
Work or Derivative Work under this license for Hosting Use" without separate
permission
([terms](https://falconllm.tii.ae/falcon-terms-and-conditions.html), checked
2026-08-16). Fine for your laptop; not fine for the SaaS you were going to
build on it.

**Restrictions written into an otherwise-open license.**
[StarCoder2](/landscape?q=StarCoder2#landscape-entry-starcoder2) is under BigCode OpenRAIL-M — an open
license with *use restrictions* attached, which is why this site's record says
plainly that it "is not an unrestricted open-source software licence"
([model card](https://huggingface.co/bigcode/starcoder2-15b), checked
2026-08-12).

**And the straightforward case, so the pattern is clear.** Devstral Small 2,
Qwen3-Coder, IBM Granite 4.1 and the Qwen2.5-Coder sizes the shortlist names
(1.5B, 7B, 14B) are Apache-2.0: commercial use, redistribution and fine-tuning
are all permitted, keep the notice. That is what an OSI-approved license buys
you, and it is why the
[model shortlist](tools/local-models/choosing-an-open-coding-model.md) leads
with them.

Even here, check the size you are pulling rather than the family. Within that
same Qwen2.5-Coder family the **3B** is not Apache-2.0 — Hugging Face reports
its license as `other`, a Qwen research license (checked 2026-08-17). A family
name is not a license, which is question one all over again.

## When the answer is "no"

You have three honest options, and one dishonest one that is not on the list.

- **Pick a different model.** For coding, an Apache-2.0 model at the same size
  is almost always available — that is the point of the shortlist above.
- **Keep the project in the permitted use.** A research-and-education license
  covers coursework and a portfolio piece you do not sell. Say which model you
  used, and under which license, in the README.
- **Ask.** Several of these licenses exist precisely so you can ask; EXAONE
  publishes a contact address, and Meta's 700M-MAU clause is an approval
  process rather than a prohibition.

The option that is not on the list is using it anyway because nobody will
check. This site's [guided path](start-here/paths/the-full-path.md) asks you
not to fake access, and this is the same rule one step later: the license is a
condition you accepted when you downloaded the weights.

## Before you publish

A four-line note in your README costs nothing and answers the question a
reviewer, a teacher, or an employer will ask:

- which model, and which exact version or checkpoint;
- its license, by name, with a link;
- whether your use is commercial;
- the date you read the license.

That last line matters more than it looks. Model licenses change between
generations — Gemma's newer checkpoints are Apache-2.0 while older ones can
retain different terms
([Gemma docs](https://ai.google.dev/gemma/docs/get_started), checked
2026-08-10) — so "Gemma is Apache" is not a fact about Gemma, it is a fact
about one checkpoint on one date.

## Related

- [Whose code is it? Licensing and attribution](./whose-code-is-it-licensing-and-attribution.md) — the same questions for source code
- [Choosing an open coding model](tools/local-models/choosing-an-open-coding-model.md) — the shortlist, with the License column
- [Where your code goes](./where-your-code-goes.md) — what a tool does with what you type
- [Local models](tools/local-models/index.md) — running weights on your own machine
