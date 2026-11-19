---
title: Opportunity guides
sidebar_position: 1
description: Free and low-cost ways in — model APIs, computing, student and teacher offers, tool plans, credits, training, fellowships, funding and communities — starting from who you are and what you need.
---

import overview from '@generated/pillar-overviews/default/opportunities-overview.json';
import watchlist from '@site/data/watchlist.json';
import {
  EveryShelf,
  FindYourWay,
  HowWeChose,
  NavigatorNote,
  StartNow,
} from '@site/src/components/OpportunitiesOverview';
import StartHere from '@site/src/components/ShelfIndex/StartHere';

## Short answer

<StartHere>

Start from who you are, not from what you know: most routes here are gated by your situation, not your skill. If you want somewhere to start now at no cost: where the Opportunity Navigator’s first suggested starting point for a need is free and open any time, it is below, with the need it answers, who it is for and where ([how we choose](/docs/start-here/how-we-verify#navigator-starts)).

<StartNow data={overview} />

<NavigatorNote />

- Looking for something to apply to before a deadline? See [Closing soon](/closing-soon).

</StartHere>

## Find your way in \{#find-your-way-in\}

The [Opportunity Navigator](/opportunity-navigator) asks who you are and what you need, and answers with every offer for it; [Closing soon](/closing-soon) lists them by date.

<FindYourWay data={overview} />

## Guides for your situation \{#situation-guides\}

- [What can student status unlock?](./students/index.md), starting with how to [verify your student status](./students/verify-your-student-status.md).
- [What can educator status unlock?](./educators.md)
- [What can an open-source project unlock?](./open-source-maintainers.md)
- [Who pays for a master's or PhD in AI?](./who-pays-for-a-postgraduate-degree.md)
- [Find a paid technology apprenticeship](./find-a-paid-tech-apprenticeship.md)
- [Eligibility routes](./eligibility-routes/index.md): programmes whose eligibility names women and girls, disabled people, LGBTQ+ people, or refugees and displaced people.

## Every shelf \{#every-shelf\}

Every Opportunities shelf, in the groups the [Landscape](/landscape) uses, with how many routes its page lists.

<EveryShelf data={overview} />

## Choose something else if...

- **You want something free to show for your learning:** use
  [proof of learning](../learn/collections/proof-of-learning.md) — genuinely
  free certificates, and the evidence that beats them.
- **You need someone to pay for a master's or a PhD:** use
  [who pays for a postgraduate degree](./who-pays-for-a-postgraduate-degree.md).
- **You need to publish or store data:** use
  [Hosting & deployment](tools/hosting-deployment/index.md) or
  [Databases & sign-in](tools/backend-data/index.md) in Tools.
- **You want a deadline or team:** use
  [Competitions & hackathons](./competitions-hackathons/index.md).
- **An existing public project needs money or compute:** use
  [Scholarships, grants & funding](./funding-grants/index.md).
- **Budget or billing uncertainty is the barrier:** use the
  [cost and free-tier guide](../handbook/practice/what-ai-coding-costs.md#stay-free)
  to compare allowances, expiry, and spending controls before signing up.
- **Paid training your library may already cover:** use
  [Your library card may be a free learning tier](./smart-budget/your-library-card-is-a-free-tier.md).
- **You want a paid job-with-training:** use the
  [technology-apprenticeship guide](./find-a-paid-tech-apprenticeship.md).

## Evidence and important caveats

**Opportunities is the access and participation pillar: things you qualify
for, apply to, claim, or join rather than simply download.** An API key,
compute, a student offer, a funded place, or a community. The canonical
field-wide inventory is the **[Landscape](/landscape)**. Its cards show the
available official evidence and check date. An unsettled cost can say
`unknown`; other unresolved claims are omitted and tracked for human review.

- **"Free" means free to you, not unpaid.** Whether a fellowship pays you is
  a separate question: the
  [fellowships overview](./fellowships-mentorships/index.md#how-the-routes-differ)
  says which kinds usually pay, and each entry gives an amount where the programme
  publishes it. It also does not mean enrollment or applications are open
  today — check the dated entry and its Landscape card.
- **"Status unclear" is not "closed."** It means we could not confirm the
  current intake window; read the entry before you apply. **Closed** means the verified
  round has ended — do not submit to an old form (see
  [when an opportunity is closed](#when-an-opportunity-is-closed)).
- **Some routes work today; others require an application and a wait.** The
  [Opportunity Navigator](/opportunity-navigator) can filter by what you need,
  who you are, country, application shape, and account, but a filtered list is
  not a recommendation.
- **Application fit includes time and rules.** Use the
  [honest application workbook](tutorials/share/prepare-an-honest-opportunity-application.md)
  to check eligibility, weekly capacity, evidence, privacy, and AI-use rules
  before investing in an application.

Single company internship postings are not listed, and the
[fellowship overview](./fellowships-mentorships/index.md) explains why: we have
nothing to add to an employer's own posting that would survive a month. Internships
are not absent from the catalogue, though. Several employers' standing
early-careers pages and recurring internship programs are on
[Fellowships, internships & mentoring](./fellowships-mentorships/index.md#shelf-group-fellowships-mentorships-first-job),
because a standing hub is worth knowing about even when the individual roles
change too fast to track.

## When an opportunity is closed

**Closed is an answer, not an invitation to submit anyway.** The Opportunity
Navigator never suggests a route that needs a current-intake check as the place
to start. If a program is legitimate and recurring, maintainers keep
watching its official page, and the list below shows what they are watching, so
a closed program does not simply disappear. It mixes programs between rounds
with a few that have reopened since their last check, so open the official page
rather than assume either; the list does not predict when anything will return.

<details>
  <summary>Browse the {watchlist.items.length} recurring programs being watched</summary>
  <ul>
    {watchlist.items.map((item) => (
      <li key={item.name}>
        <a href={item.url}>{item.name}</a>
      </li>
    ))}
  </ul>
</details>

For a closed route:

- do not send documents to an old form or unofficial intermediary;
- save only the official page;
- prepare reusable evidence without claiming a future window is guaranteed;
- choose a currently open alternative in the meantime.

A program returns to the learner catalog only after its current official
window and gates are verified.

## Field inventory and local filters

Open the field map when you want coverage rather than a recommendation:

- **[Landscape](/landscape)** — the canonical Opportunities inventory,
  including credits, programmes, funding, memberships, communities, and
  entries with no dedicated page here.
- **[Opportunity Navigator](/opportunity-navigator)** — filter programs with
  structured provider-backed metadata by country, intake shape, and account requirement.
  This is the right door
  when *eligibility* is the question for entries with structured
  metadata on this site.
- **[Browse pages by tag](/materials)** — the labelled inventory of pages in this
  repository, Opportunities included; it is not the field boundary.

Somewhere to **put** what you build — hosting, or a hosted database — is under
[Tools](tools/index.md), not here. Those are work surfaces you use to
build and ship, not programs you qualify for.

Application windows open and close. The
[closed-route explanation](#when-an-opportunity-is-closed) says what happens
next, and [how we verify](../start-here/how-we-verify.md) explains the promise
behind every label here.

<HowWeChose data={overview} />
