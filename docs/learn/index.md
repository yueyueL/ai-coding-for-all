---
title: Learning resources
sidebar_position: 1
description: Where to start learning, and every kind of material this site tracks — courses, class lectures, lessons, platforms, guides, docs, research, books, video, practice and forums — by kind, subject, situation and language.
---

import overview from '@generated/pillar-overviews/default/learn-overview.json';
import {
  LearnBrowse,
  LearnHowWeChose,
  LearnKinds,
  LearnLanguages,
  LearnScriptNote,
  LearnSituations,
  LearnStartHere,
  LearnTopics,
} from '@site/src/components/LearnOverview';
import {GuideComparison} from '@site/src/components/GuideChooser';

Everything here is something to learn from or look up, sorted by **what it
is**: a course, a class's lectures, a lesson, a platform, a guide, a
standard, a book. Whether you finish depends more on what a resource asks of
you than on its subject, so choose the kind before the subject.

## Short answer

<LearnStartHere picks={overview.startHere} shown={overview.limits.startHere}>

New to code? Follow the [free guided path](/docs/start-here/paths/the-full-path)
(a phone is enough, and no payment card is needed) or start with any of the
free picks for newcomers below; if you already write code, read
[the short list for working developers](./for-working-developers.md).

</LearnStartHere>

## Every kind of material \{#whats-here\}

The groups match the Resources pillar of the [Landscape](/landscape#resources).
Each kind's name opens its own page, where its entries are grouped by what
you want to do. Under the name are some of its entries, Featured ones first,
then ones marked "Widely used", each with its level, so not all of them are
for beginners. The links below
them open the whole kind on the [Learning map](/learning), or only the entries
that are free and made for newcomers.

<LearnScriptNote />

<LearnKinds groups={overview.kinds} />

## How the learning options differ

Five of the kinds above, side by side: what you get, whether anything checks
your work, the pace, and when to pick each.

<GuideComparison label="Compare the five kinds of material">

| Kind | What you get | Does anything check your work? | Pace | Pick it when |
| --- | --- | --- | --- | --- |
| [Full course](learn/courses/index.md) | An order to follow and work to do | Usually — quizzes, graders, a reviewer or a cohort | Yours, or the cohort's dates | You want to finish something and know you learned it |
| [University class materials](learn/university-ai-coding-courses.md) | A term's slides, recordings and often its assignments | No — the grading was for enrolled students | Yours; the schedule is only a guide | You want university depth and can keep yourself going |
| [Course platform or academy](learn/where-to-learn.md) | Many courses in the same place | Depends on the course | Yours | You want somewhere to keep coming back to |
| [Lesson, talk or essay](learn/external-guides/index.md#shelf-single-lessons-and-material) | A complete piece you can finish in a sitting | Rarely | A sitting | You have a gap to fill today |
| [Guide or cookbook](learn/external-guides/index.md) | Working methods and code to adapt | No | As needed | You are building something now |

</GuideComparison>

A certificate, if any, belongs to a course or a platform; many cost money even
when the teaching is free. [Proof of learning](./collections/proof-of-learning.md)
lists the certificate routes that cost nothing.

## By topic \{#by-subject\}

Each topic shows what the Learning map holds on it, our own guide to it when
we have written it, and its area guide: a page that gathers its tools,
courses, people and ways in.

<LearnTopics topics={overview.topics} />

For what the research says about coding with AI, read
[our summary](handbook/understand/what-the-research-says.md) or
[the studies themselves](./research-evidence/index.md).

## By situation \{#by-situation\}

Guides for when something decides for you — a device, a connection, privacy,
a language, an age, an access need — or for where you are now.
[By your situation](./collections/index.md) helps you choose between them.

<LearnSituations pages={overview.situations} />

Training you apply for, with an intake or a deadline, is under
[Opportunities](/docs/opportunities): see
[free and funded training](/docs/opportunities/free-training) and
[bootcamps and apprenticeships](/docs/opportunities/bootcamps).

## In your language \{#in-your-language\}

This site is written in English. These links find what you can learn from in
other languages, counted the way the Learning map counts them.

<LearnLanguages languages={overview.languages} shown={overview.limits.languages} />

The [Language Navigator](/language-navigator) finds courses and
lessons taught in your language, and
[Learn AI coding in your language](./collections/learn-in-your-language.md)
describes the free routes we verified, language by language.

## Browse the Learning map \{#browse-everything\}

The [Learning map](/learning) lists every entry above together and filters it
by subject, level, cost, language and who published it. The
[Landscape](/landscape#resources) shows the same entries as a map, beside the
tools they teach.

<LearnBrowse links={overview.browse} />

## What the labels promise

Each kind's page shows the same records as the Landscape, scoped to that
kind; this page shows some of each and links to the rest. Entries record
level, language, cost, publisher and a last-checked date where those facts
have been established from an official page, and an unsettled cost says
`unknown` rather than guessing. That supports access, price, prerequisites
and provenance — not a teaching-quality ranking;
[how we verify](start-here/how-we-verify.md) says what was checked.
[Tools](tools/index.md) is software for building and running the work, and
hub-written lessons live in the [Handbook](handbook/index.md). If a term
blocks the choice, the [glossary](start-here/glossary.md) defines it.

<LearnHowWeChose limits={overview.limits} />
