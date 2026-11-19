---
title: "Forums, Q&A & chat communities: overview"
sidebar_position: 1
description: Where to ask when you're stuck and an AI answer isn't enough — and how to ask so humans actually answer.
---

import Link from '@docusaurus/Link';
import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import forumsQaShelf from '@generated/materials-index/default/shelf-forums-qa.json';

Forums solve a different problem than courses: **"I am stuck, and I need a
person."** AI assistants answer instantly, but humans catch things models
miss — especially "you're solving the wrong problem."

## Short answer

**Search an [answer archive](#shelf-group-forums-qa-search-first) for your
error first, with any secrets removed. If you still need to ask and you are
new, post in a forum for newcomers.** On the
[complete shelf](#the-complete-shelf) below, their cards say **Newcomer**, and
the Learning map can
[list only those](/learning?kind=forums-qa&level=newcomer). Each route below
names where to start when it has a clear first step. For other situations:

- **Stuck on one tool, library or language:** ask in its own forum; the
  [tool and language forums](#shelf-group-forums-qa-ask-about-a-tool) are
  where its maintainers and heaviest users read.
- **Happier asking in your own language:** forums in other languages sit in
  the same routes as English ones;
  [the language view](/learning?kind=forums-qa&by=language) lists the forums
  by their recorded language.
- **Wanting quick help and company while you work:** a
  [chat server or mailing list](#shelf-group-forums-qa-chat) answers small
  questions fast, but most keep no archive to search later.
- **Wanting to know what changed this week:** follow a
  [feed](#shelf-group-forums-qa-follow-whats-changing), but do not ask a
  durable question there (see below). To follow particular people instead,
  the [People](/people) directory lists each person's platform and language.

<noscript>

The Learning map links on this page need JavaScript to apply their filter.
Without it, the map opens unfiltered. The shelf on this page lists every forum.
Each card gives its level, and its language where we recorded one.

</noscript>

## What are you actually trying to do?

Asking and following are different jobs, and the places that do one well
usually do the other badly. The routes separate searchable answer archives,
product- and language-specific communities, chat servers and mailing lists,
and feeds for following rather than asking. A forum's language is not a route of its own: forums in every
language sit in the group that matches what you do there.

<ShelfRoutes
  data={forumsQaShelf}
  footer={<p><Link to="/learning?kind=forums-qa&by=language">Ask in your own language: the forums grouped by language →</Link></p>}
/>

## Choose something else if...

Use [Communities](/docs/opportunities/communities) for ongoing peers or mentorship,
and [Help](help/index.md) when the problem is with a route on this site.

## The complete shelf

Everything on the shelf, in the same groups as the routes above. Regroup it by kind, topic, cost or level with the
controls, or search it — names, summaries, subjects and verified
languages are all matched.

<ShelfLandscape
  data={forumsQaShelf}
  intro={<p>Open an entry for its dated evidence and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the entry.</p>}
/>

## Following the discussion is not the same as asking

Fast-moving social feeds surface tool announcements and experiments early.
They are poor places to ask a durable technical question: replies are ordered
by engagement, there may be no accepted solution, and the thread can be hard
to find later. Use a feed to notice what changed, then verify the claim on the
provider's own page. Use a searchable archive or product forum from the shelf
above when you need an answer another person can find again.

## Evidence and important caveats

One skill helps on every forum: include what you're trying to do, what you
expected, what happened, the complete relevant error after redacting it, the
smallest safe code, and what you already tried. The full
[asking good technical questions](skills/asking-good-technical-questions.md)
skill has the checklist and drills; the
[short version lives in Help](help/common-setup-problems.md#asking-for-help-well)
when you're in a hurry.

Never post secrets, private repository content or paths, or personal data.
Each forum entry records its audience, moderation shape, and join route; none
can guarantee that every reply is correct.
