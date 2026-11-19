---
title: "How-to guides & code recipes: overview"
sidebar_position: 1
description: Source-checked guides, cookbooks and playbooks from around the web for working with a coding agent, building an LLM feature and checking your work, and where tutorials and single lessons live instead.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import guidesCookbooksShelf from '@generated/materials-index/default/shelf-guides-cookbooks.json';
import singleLessonsShelf from '@generated/materials-index/default/shelf-single-lessons-and-material.json';

A guide is practitioner material about doing the work: a method for working
with a coding agent, a design for an agent or LLM feature, a cookbook of code
to copy, a checklist to review against, or a long guide to read once. Almost
everything here was written *elsewhere*, and its published claims were checked
against first-party sources *here*. Each entry says what the material
delivers, what it assumes, and when we last checked its sources. That check
confirms published facts and currency, not a quality rating or an end-to-end
teaching review.

## Short answer

Start from where you are. Most links below lead to a group on the shelf at the
bottom of this page; the [routes](#guide-routes) also name where to start when
a group has a clear first step.

- **New to AI coding.** Learn prompting first: it is the one skill every guide
  here assumes, and this site's
  [prompting basics](skills/prompting-and-context.md) is a short start. Then
  read one guide on
  [working well with a coding agent](#shelf-group-guides-cookbooks-coding-agent-method)
  that comes from outside the tool vendors, for the discipline a vendor guide
  has no reason to teach.
- **Already steering a coding agent every day.** In the same
  [coding-agent group](#shelf-group-guides-cookbooks-coding-agent-method), read
  one vendor's account of its own tool, then a tool-neutral view of the setup
  around an agent.
- **Building an LLM feature.** Start with the guides on
  [designing an agent or LLM feature](#shelf-group-guides-cookbooks-design-llm-feature)
  to decide whether you need an agent at all. Copy from the cookbook for your
  API, or one for open models, in
  [copy working code](#shelf-group-guides-cookbooks-copy-and-adapt), and build
  the hub's [tiny eval](tutorials/projects/build-a-tiny-eval.md) before you
  trust the output.
- **Shipping to the public.** Keep a security checklist and an accessibility
  checklist open while you review: both kinds are in
  [check before shipping](#shelf-group-guides-cookbooks-check-before-shipping).
  The risk lists for LLM applications are standards and sit on the
  [standards page](learn/documentation/index.md#shelf-group-specifications-references-security-standards).

## Tutorial, course, lesson, cookbook or guide: which do you need?

"Tutorial" means three different things on the web. On this site each has
its own place.

| You want | Go to | Why there |
| --- | --- | --- |
| A walkthrough this hub wrote | [Hub tutorials](tutorials/index.md) | We wrote it; each tutorial's status line says what we ran and what is still untested. |
| An order to follow, with work to do | [Courses](learn/courses/index.md) | A first step, a last step and exercises is a course. |
| One lesson, notebook or talk | [Single lessons, on this page](#single-lessons-and-course-material) | One artifact that finishes on its own. |
| A method, code to copy, a design, a checklist, or something to read and understand | [Guide routes, on this page](#guide-routes) | Each route says what its guides are for and names where to start. |

**Browse everything:** the complete shelves are at the bottom of this page. On
/learning, [every guide and cookbook](/learning?kind=guides-cookbooks) can be
filtered by cost, level and publisher, and
[grouped by language](/learning?kind=guides-cookbooks&by=language).

## What are you trying to do with a guide? \{#guide-routes\}

A guide is not a course, and the things people come here for want different
shapes. A method changes how you work; a cookbook gives you code; a checklist
is something to hold your work against; an explainer is read once and
understood.

<ShelfRoutes data={guidesCookbooksShelf} />

Reading is not practice. When the goal is to ship, evaluate, or design a
model-backed feature, do the relevant [Hub tutorial](tutorials/index.md) as
well as reading a guide. The tutorial gives you a checked workflow to perform;
the guide supplies a perspective, recipe, or checklist to compare against it.
If you are evaluating a model-backed app, first build the Hub's
[tiny eval](tutorials/projects/build-a-tiny-eval.md); for an app that answers
from documents, also type the
[grounded-answer pipeline](tutorials/model-backed-apps/ground-one-answer-in-evidence.md).
Then use [the review and checklist group](#shelf-group-guides-cookbooks-check-before-shipping)
to choose a guide that checks the work.

## Single lessons, talks & essays \{#single-lessons-and-course-material\}

Reach for these when you have one specific gap rather than a subject to learn:
one written explanation, runnable notebook, lecture handout, talk, or teaching
kit. They live here because the question that leads to them — "is there
something short that just explains this?" — is the same question that leads to
the guides above.

<ShelfRoutes data={singleLessonsShelf} />

## The complete shelves

Guides and single lessons share one filter bar. Each shelf keeps the groups of
its routes above, and the search covers them together.

<ShelfLandscape
  data={[guidesCookbooksShelf, singleLessonsShelf]}
  intro={<p>Open an entry for its dated evidence and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the entry.</p>}
/>

## How to read the shelf critically

This is not a “best guides” ranking. A vendor guide is often the most accurate
account of its own tool and still has a commercial incentive to present that
tool's workflow as the workflow. Treat several guides from one vendor as one
perspective, not independent corroboration. Every card says who made it, and
the filter bar can group the complete shelf by "Published by".

For a deliberately critical counter-route, open the group for
[understanding an idea before you use it](#shelf-group-guides-cookbooks-understand-first):
beside explainers of single ideas, it holds critical pieces on weak AI-coding
evidence and on learning avoidance.
When you need studies rather than instruction, use the
[research page](handbook/understand/what-the-research-says.md).

The Landscape is the comprehensive inventory. A dedicated page exists only
where this site has useful explanation to add; that coverage difference does
not affect order or imply that an entry without a local page is less useful.
