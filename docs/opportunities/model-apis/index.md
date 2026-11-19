---
title: "Free model APIs & trial credit: overview"
sidebar_position: 1
description: What an API key is, how token pricing works, and which providers give real free access — the backbone of every bring-your-own-model tool.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import modelApiAccessShelf from '@generated/materials-index/default/shelf-model-api-access.json';

An **API key** is a password that lets software — a coding agent in your
[editor](tools/editors/index.md) or [terminal](tools/terminal-agents/index.md),
a script, your own app — send prompts directly to a model provider.
Instead of a monthly subscription you pay **per token** (see the
[glossary](start-here/glossary.md)) — or pay nothing, on a free tier.
This is the backbone of the cheapest serious setups on this site:
free-tier key + free open-source agent = a real coding agent at $0.

## Short answer

**If you want a real free API key today, start with
[the standing free tiers](#shelf-group-model-api-access-free-tier):** the
route below names where to start. Limits and data-use terms differ sharply
between providers, so open the entry and read both before you choose. Check
what a provider may do with free-tier prompts before you send anything you
would not publish.

**Age gate before signup:** some providers require the account holder to be
at least 18 under their current terms. If you are under 18—or cannot verify
that a provider permits your age and region—do not enter a false birth date.
Use the guided path's complete recorded/no-account activities or a local
model with a responsible adult and your school/organization rules instead.

## How do you want to get a key?

What separates these is not model quality — it is what you have to hand over to start. An account, a payment card, an institutional affiliation, or nothing at all.

<ShelfRoutes data={modelApiAccessShelf} />

[Pay-as-you-go providers](#shelf-group-model-api-access-prepaid) are not
free. They are prepaid: you buy credit before regular use, though a new
account may start with a small test or promotional balance. They are listed
because many tutorials use them; each card gives its provider's terms,
including a minimum purchase where one is published. If your university or
research institute runs its own model service,
[the institution route](#shelf-group-model-api-access-institution) is often
the most generous free route of all, but only members can sign in.

## Choose something else if...

**If you are new, this is not your first stop, and that is deliberate.** An API
key only becomes useful once you have something to point it at. Start with a
[chat assistant](tools/chat-assistants/index.md) — free and requiring no API key — and
come back here when you want a tool running on your own machine instead of a
website. Nothing on this page is a prerequisite for learning to code with AI.

For sensitive inputs, a free route may be the wrong default. Compare retention,
training use, region, and paid privacy controls on the entries; never send
secrets to any provider.

## The complete shelf

Everything on the shelf, in the same groups as the routes above. Regroup it by kind, topic, cost or level with the
controls, or search it — names, summaries, subjects and verified
languages are all matched.

<ShelfLandscape
  data={modelApiAccessShelf}
  intro={<p>Open an entry for its dated evidence, eligibility and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the program.</p>}
/>

## Evidence and important caveats

Prices, quotas, regions, retention, and training terms change quickly. Each
entry gives the date its figures were last checked against official
documentation, and says when a sign-in page blocked direct verification.
A free key is rate-limited, not a promise of production capacity.

Two common questions have explicit negative answers:

- **No verified fit guarantees that a new free API account will never request
  a phone number.** Provider risk checks and account requirements can change;
  do not plan around an undocumented absence.
- **No current verified match includes an unconditional, provider-documented
  right to run any production or commercial workload for free.** Some keys are
  evaluation-only; others add age, region, data-use, model, rate, or
  customer-location restrictions. “The API answered” is not production
  permission.

Read the exact provider terms for your planned users and workload.

Treat a key like a password, keep it server-side, and set a spending cap before
adding billing. The [protect-an-API-key tutorial](tutorials/basics/protect-an-api-key.md)
shows the minimum safe habit.

## Where your key and your data actually go

```mermaid
flowchart LR
accTitle: Where a model API key and data cross boundaries
accDescr: A browser or caller sends a request to a trusted local or server-side tool. The tool reads the secret API key at runtime, sends the key with selected prompt context to the provider, receives a response and metered usage, validates the result, and returns it without exposing the key.
    subgraph Y["Your side"]
        C["Browser or caller"] -->|"request"| T["Trusted server-side tool<br/>or local agent"]
        K["Secret store or environment<br/>(API key)"] -->|"read at runtime"| T
        T -->|"validated result"| C
    end
    subgraph V["Provider side"]
        P["Model API"] -->|"metered against"| A["Account quota<br/>or billing"]
    end
    T -->|"API key + selected prompt context"| P
    P -->|"response + usage metadata"| T
```

## You have a key. Now what?

Getting a key and designing a dependable product boundary are different jobs.
Use the provider quickstart to prove the credential, network, account, and
current model work. Then use the hub's
[Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md)
to put one call behind a useful baseline, minimized input, server-side key,
timeout, size cap, checked output, visible fallback, metadata-only receipt,
and off switch.

Provider quickstarts have the same basic shape: set your key as an
[environment variable](start-here/glossary.md), then send one request in
`curl` or Python. Run their smallest request first: a reply isolates account
setup from your application. A successful reply does **not** prove that the
output is correct, the data was appropriate to send, or your product handles a
rate limit or outage. Open the provider's dated card for the official
quickstart, current model identifier, region, limits, and terms.

Set that variable the safe way rather than pasting the key into a file:
[protect an API key](tutorials/basics/protect-an-api-key.md) is the
twenty-minute habit that stops your first key becoming your first
incident.

**You do not have to hunt for a walkthrough.** The hub walkthrough
uses one dependency-free, compatible Node client across local and hosted
routes. Its ten offline tests execute success, invalid JSON,
semantically invalid output, HTTP 429, timeout, oversized response, wrong
content type, unsafe configuration, baseline-with-no-request, and a seeded
internal exception. That last case must surface rather than masquerade as an
outage. The deterministic tests were run on 2026-07-27; its real-provider routes remain
marked experimental until maintainers repeat all three live walkthroughs.
Provider pages remain the authority for authentication, current model IDs,
limits, regions, and terms.

After one bounded call works, [build a tiny eval](tutorials/projects/build-a-tiny-eval.md)
to test many cases and repeated runs. That lab deliberately starts with a fake
model so evaluation concepts stay free, deterministic, and inspectable. Do not
paste a real call into its agent loop until you can already force and explain
the call's failure path.

### Good to know

- **Treat keys like passwords.** Never paste one into code you share or
  commit — [security basics](handbook/practice/security-basics-for-ai-coding.md)
  covers the habit.
- **Set limits before you build.** If a provider bills per use, configure a
  spending cap first, not after the surprise.
- **“Free” has several shapes.** A route may be a standing rate-limited plan,
  expiring credits, an eligibility-gated grant, or a label with no supported
  free model inference. Check the exact model, account, region, and current
  limits before planning around it, as
  [how we verify](start-here/how-we-verify.md) advises.
