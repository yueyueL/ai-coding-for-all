---
title: Supercomputers & research computing
sidebar_label: Research computing
sidebar_position: 20
description: National supercomputers, shared research clouds and company compute grants for people at a university or research institute — free or subsidised, applied for with a project, and grouped by where you can apply.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-09-24"
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import researchComputingShelf from '@generated/materials-index/default/shelf-research-computing.json';

Every route on the [Cloud & compute](./index.md) shelf is something an
individual signs up for: generous, temporary, and usually designed to end in a
bill. This shelf holds the other kind. Many countries run a national
supercomputing centre that gives academic users compute at no charge, because
the facility was built with public money for that purpose. Beside them sit the
shared research clouds (EuroHPC, the U.S. national allocations) and the
compute that companies such as AWS, Google and Nebius give to named research
projects.

## Short answer

**If you study or work at a university or research institute, find your
country's group below before you pay for any GPU time.** In the EU or an
associated country, [EuroHPC](/landscape?q=EuroHPC#landscape-entry-eurohpc-ju-supercomputer-access)
runs one application that reaches machines in several countries; in the United
States, [NSF ACCESS](/landscape?q=ACCESS#landscape-entry-nsf-access-allocations)
has a small "Explore" route that a graduate student can lead with an advisor's
letter. The application is a project proposal the centre reviews; some calls
are competitive, and the card says which.

**If you have no affiliation, this shelf is mostly closed to you.** Start on
[Cloud & compute](./index.md) instead: [Google Colab](./google-colab.md) and
[Kaggle](./kaggle-notebooks.md) need nothing but an account.

## The catch, stated plainly

Nearly every route here requires an **institutional affiliation**: you apply as
a student, postgraduate or researcher at a recognised university or research
body, often with a supervisor as the lead. A few national systems also admit
registered companies. A self-learner without that affiliation generally cannot
apply, and that is a real limit, which is why this shelf is separate from the
sign-up routes rather than mixed into them. Some calls set a seniority bar as
well: Korea's
[KISTI call for national supercomputer No. 6](#shelf-entry-kisti-national-supercomputing-innovation-support),
which closed on 16 October 2026 at 18:00 KST, was for researchers employed in
Korea with a PhD or equivalent experience, and its industry program was for
small and mid-sized firms, not large companies.

Facility availability, hardware and terms change. Each entry carries the date
its page was read; check the centre's own page before planning around it.

## Where can you apply?

Grouped by where you apply: your own country's national system, a shared cloud
that crosses institutions or borders, or a company's research programme. The
eligibility line on each card says whether a student can lead a project or must
join a supervisor's.

<ShelfRoutes data={researchComputingShelf} />

## The complete shelf

Every research computing route, in the same groups as above. Search it for your
country or your centre's name, or regroup it by kind, cost or topic.

<ShelfLandscape
  data={researchComputingShelf}
  intro={<p>Open an entry for its dated evidence, eligibility and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the program.</p>}
/>

## What is different about these

- **Mostly no card and no billing risk.** Commercial free tiers stop being free
  at a boundary you have to watch. A public allocation stops when it stops, and
  the centre tells you. A few systems here charge companies, or everyone, at a
  subsidised rate; the cost label on each card says so.
- **Real hardware.** An allocation is usually measured in core-hours or
  node-hours, not in a monthly credit.
- **They expect a project.** You describe what you intend to run. That is a
  higher bar than clicking "sign up", and a much lower bar than paying.
- **They renew.** Allocations are periodic, and renewal usually means showing
  what you did with the last one. Some national categories also ask for a
  publication afterwards.

Two routes are unusually fast. EuroHPC's Development Access takes a cut-off on
the first of each month and states two to three weeks from submitting to having
the resources. Japan's [Fugaku trial](/landscape?q=Fugaku#landscape-entry-fugaku-trial-project)
takes applications on any day and answers in one to two weeks. The UK's
[AI Research Resource Gateway route](/landscape?q=Isambard#landscape-entry-uk-airr-isambard-ai-dawn-gateway)
is rolling as well: UKRI awards GPU hours on Isambard-AI or Dawn at
fortnightly batching dates and aims for access about a month after you
submit, and UK registered businesses and charities can apply alongside
researchers.

## How to apply, in general

1. **Find your national centre** in the region groups above. It is usually run
   by a science ministry, a research council, or a consortium of universities.
2. **Read the eligibility page first**, not the hardware page. The question
   that decides everything is whether you can apply as a student, or only
   through a supervisor.
3. **Write the project description before the account.** Most centres ask what
   you will run, roughly how much you need, and why. A few paragraphs is normal.
4. **Ask about training.** Several centres run free introductory courses on
   using the facility, which are worth taking before your first allocation.

## If your country has no centre, or you have no affiliation

That is common, and it is not a dead end. The
[Cloud & compute](./index.md) shelf — [notebooks](./google-colab.md),
[a browser dev machine](./github-codespaces.md) and
[cloud free tiers](./aws-free-tier.md) — needs nothing but an account. For
larger one-off needs,
[GPU grants](opportunities/funding-grants/hugging-face-community-gpu-grants.md)
are open to individuals in a way most national allocations are not. If you do
research at a lab and need model access or tool seats rather than compute, see
[the research group on Credits for startups & research labs](../credits/index.md#shelf-group-startup-research-credits-research).

## Next step

If you have an allocation, learn the machine before you need it:
[run and change a small program](tutorials/basics/run-and-change-a-small-program.md)
first, then move the same workflow onto the cluster.
