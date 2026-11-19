---
title: "Credits for startups & research labs: overview"
sidebar_position: 1
description: Credit programmes for startups, research labs and nonprofits — grouped by who applies, then by the bill the credit pays — with what each one asks of you.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import startupResearchCreditsShelf from '@generated/materials-index/default/shelf-startup-research-credits.json';

These are for people **building or researching**, not learning. Nearly all of
them ask for something a learner does not have: a registered company, an
institutional affiliation, a named research project, or an accelerator that
vouches for you. If you are learning, the routes with no such gate are
[model APIs and free tiers](../model-apis/index.md),
[cloud and compute](../cloud-compute/index.md) and
[student programmes](../students/index.md).

## Short answer

**If you are a student or a hobbyist, this is the wrong shelf** — start at
[model APIs and free tiers](../model-apis/index.md), which has standing free
tiers that ask only for an account, at 18 or older. Come back here once there is an entity
behind the work: a registered company, a lab, or a funded project. Then the
first question is not which programme is largest, but which resource you will
actually exhaust first, because the kinds below are not interchangeable
and most programmes cover exactly one.

**Many startup programmes need an investor, accelerator or partner referral.**
The eligibility line on each card says which; a few also have a route for
self-funded founders. Each route below names where to start when it has a
clear first step.

## Who is applying, and for which bill?

Who you are decides eligibility: a startup, a research lab and a nonprofit
never qualify for the same programme, so the startup groups come first and the
research and nonprofit groups follow. Then credit is granted against a specific
bill. A cloud programme will not pay your inference costs, and a model-credit
programme will not pay for a database. Work out which line item is going to
hurt, then apply for that one.

<ShelfRoutes data={startupResearchCreditsShelf} />

## The complete shelf

Everything on the shelf, in the same groups as the routes above. Regroup it by
kind, topic or cost with the controls, or search it.

<ShelfLandscape
  data={startupResearchCreditsShelf}
  intro={<p>Open an entry for its dated evidence, eligibility and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the program.</p>}
/>

## Before you apply

1. **What triggers the clock?** Many credits start expiring on approval, not on
   first use. A twelve-month grant you claim six months early is a six-month
   grant.
2. **What happens at the end?** Assume list price on the day after, and check
   whether the workload can be moved. Credits are a good way to start and a bad
   reason to choose an architecture.
3. **Can you cap the spend?** Set the hard limit before the first call, not
   after the first surprise. The [cost and free-tier
   guide](../../handbook/practice/what-ai-coding-costs.md#stay-free) covers the
   controls each provider actually offers.
4. **What are you agreeing to?** Some programmes attach logo use, a case study,
   or data terms that differ from the paid product's. Read that clause.

Because the clock can start on approval, have the work ready before you claim.
For model credit, wire the key handling, size cap and off switch first with
[call one model safely](tutorials/model-backed-apps/call-one-model-safely.md).
For anything else, prove the project on free tiers with
[build and run a real project for free](start-here/paths/build-and-run-a-real-project-for-free.md).

## Choose something else if...

- **You are funding a public open-source project rather than a company:**
  [Scholarships, grants & funding](../funding-grants/index.md) carries the grants that do not
  require an entity, including routes individuals can apply to.
- **You want compute for research specifically:**
  [Supercomputers & research computing](../cloud-compute/public-national-computing.md)
  carries national supercomputers, shared research clouds and the cloud and GPU
  credit that companies give to research projects. Those give far more than a
  startup programme and ask for a research case instead of a company.
- **You want free tooling because your project is open source, or plans for
  your nonprofit:**
  [Free plans for open source & nonprofits](../memberships/index.md) is the shelf for
  standing access that is not a time-limited credit.

## Evidence and important caveats

Amounts, eligibility and expiry are recorded as each programme stated them at
the check date on its entry, and all three change without notice. **Free** on a
card means no cost at the checked terms, not that the programme is open today.
Approval by one programme implies nothing about another, and nothing here is an
assessment of whether the product is a good fit for your work — only of what
the provider published about getting access to it.
