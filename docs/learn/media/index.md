---
title: "Books, video, podcasts & newsletters: overview"
sidebar_position: 1
description: Books to learn from or build along with, teaching channels, explainers and podcasts, and blogs and newsletters worth following, each with its cost checked and a clear place to start.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import videoPodcastsShelf from '@generated/materials-index/default/shelf-video-podcasts.json';
import booksShelf from '@generated/materials-index/default/shelf-books.json';
import blogsNewslettersShelf from '@generated/materials-index/default/shelf-blogs-newsletters.json';

Not everything worth learning from is a course. This page holds the
**Books**, **Video channels & podcasts** and **Practitioner blogs &
newsletters** shelves. Each entry checks its cost — "free" is never assumed —
and names a place to start. They are split by what you will be doing, because
a book you work through, a podcast you listen to on a commute and a newsletter
that arrives every week are used in different ways.

## Short answer

**Choose the format that fits the time you have, then take its route below.
Each route names where to start when it has a clear first step.** Read a book
to learn a subject properly;
watch a teaching channel to learn one in order, or an explainer for one idea;
listen when you cannot look at a screen; follow a blog or newsletter to keep
up.

**Nothing on this page is evidence.** When you need studies rather than
somebody's read of the field, go to
[what the research actually says](handbook/understand/what-the-research-says.md).

## Read, watch, listen or follow?

- **Read a [book](#books)** to learn a subject properly, or to build
  something chapter by chapter. Expect weeks, a chapter at a time.
- **Watch a [teaching channel](#video-channels-and-podcasts)** to learn a
  subject playlist by playlist, often in your own language; that takes hours
  per playlist. An explainer for one idea, or a build-along where you code
  with someone, takes 10–60 minutes. A recorded conference talk or research
  seminar takes 30–60 minutes.
- **Listen** to practitioners talk about their work: 30–90 minutes an
  episode, and no screen needed. A commentary show, one host's take on the
  news or on papers, takes 10–30 minutes. For audio-only routes, see
  [Listen without watching](learn/collections/listening-only.md).
- **Follow a [blog or newsletter](#blogs-and-newsletters)** to keep up
  without searching. It takes minutes a week.

**Browse everything:** the complete shelves are at the bottom of this page,
under one filter bar. On /learning,
[video and podcasts grouped by language](/learning?kind=video-podcasts&by=language),
[books grouped by language](/learning?kind=books&by=language) and
[blogs and newsletters](/learning?kind=blogs-newsletters) can also be filtered
by cost and publisher.

## The shelves, and the ways into each \{#three-shelves-and-the-ways-into-each\}

### Books

<ShelfRoutes data={booksShelf} />

### Video channels and podcasts

<ShelfRoutes data={videoPodcastsShelf} />

### Blogs and newsletters

<ShelfRoutes data={blogsNewslettersShelf} />

**Browse the same split across the whole site:**
[everything to read](/docs/tags/reading) and
[everything to watch](/docs/tags/video). Those routes also reach the
documentation and external-guides shelves, so they are wider than this page.
Material that is both, for example video lectures *and* notebooks you work
through, is filed as mixed rather than forced into one box, so it appears on
neither.

## How to choose

- **Wanting evidence rather than commentary:** none of the above. Everything
  on these shelves is somebody's read of the field. When you need the studies
  themselves — with effect sizes, sample sizes, and one widely-repeated
  number the page refuses to use — go to
  [what the research actually says](handbook/understand/what-the-research-says.md).
- **Following a person rather than a publication:** the
  [one-engineer blogs](#shelf-group-blogs-newsletters-individuals) are a
  start; [People](/people) lists who is worth following across blogs,
  channels, podcasts and code, with each person's platform and language.
- **Paid books:** several strong books here are paid. The card says so, and
  records a free companion when one exists (sample chapters, a code
  repository or an earlier edition online); a paid title is not a lesser one.
- **Learning in a sign language:** read
  [the sign-language part of Accessible AI coding](learn/collections/accessible-ai-coding.md#if-you-need-captions-transcripts-or-sign-language-support).
  It names the material we found that teaches in a sign language, and what to
  pair it with.

## The complete shelves

Every entry on these shelves, under one filter bar, in the same groups as the
routes above.

<ShelfLandscape
  data={[booksShelf, videoPodcastsShelf, blogsNewslettersShelf]}
  intro={<p>One filter bar covers every shelf on this page. Open an entry for its dated evidence and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the entry.</p>}
/>
