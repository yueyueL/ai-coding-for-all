---
title: "Official docs, standards & policy: overview"
sidebar_position: 1
description: The maker's own documentation you keep open while you work, and the standards, specifications and policy that others implement, comply with or cite.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import officialDocsShelf from '@generated/materials-index/default/shelf-official-docs.json';
import specificationsReferencesShelf from '@generated/materials-index/default/shelf-specifications-references.json';

A course teaches in order; the documents here answer a question in the middle
of work. They sit on separate shelves on this page, because they are read in
different ways. **Official docs & quick references** is the maker's own
documentation: how a tool, model API, language or platform behaves, and the
lookups you keep open in another tab. **Standards, specifications & policy** is
what other people implement, comply with or cite by name: the protocols AI
tools share, software standards, security risk lists, law, rules for AI use in
a class or project, and definitions of "open".

## Short answer

Start from what you are doing. Most links below lead to a group on the shelves
at the bottom of this page; the
[ways into each shelf](#ways-into-each-shelf) also name where to start when a
group has a clear first step.

- **Learning a language.** Use its upstream manual, with the version selector
  set to the version you run. The
  [language and platform docs](#shelf-group-official-docs-language-platform-docs)
  hold the manuals, and some can be downloaded for offline reading; to check
  one fact quickly, use the [lookups](#shelf-group-official-docs-look-it-up).
- **Using an AI coding tool.** Read the tool's own documentation, then its
  permissions page before you let it run commands: see
  [what an agent may do on your machine](#shelf-group-official-docs-agent-permissions).
  Every tool card on the [Landscape](/landscape) also links that tool's
  documentation.
- **Building an MCP integration.** Read the specification for the version you
  target, then the project's security guidance, then the specification's
  authorization chapter before you add sign-in. The specification is among the
  [protocols AI tools share](#shelf-group-specifications-references-agent-protocols);
  the security guidance is among the
  [security standards and risk lists](#shelf-group-specifications-references-security-standards).
- **Using an agent in an existing web project.** Open the framework's own AI
  guidance. You will find it in the
  [AI tool docs](#shelf-group-official-docs-ai-tool-docs). Choose the
  documentation for the framework your project already uses; you
  do not need to learn a second framework to add context for an agent.
- **Teaching a class or maintaining a project.** Use an assessment scale to say
  how much AI an assignment allows, and read one project's rule for AI coding
  assistants as a worked example of a policy. Both kinds are in the
  [rules for AI use](#shelf-group-specifications-references-ai-use-rules).

## Ways into each shelf

### Official docs & quick references

The maker's own documentation, grouped by what you are doing when you open it.

<ShelfRoutes data={officialDocsShelf} />

### Standards, specifications & policy

Product docs answer "how does this behave"; a specification answers "what did
the implementations agree"; a standard or a law answers "what am I obliged to
do".

<ShelfRoutes data={specificationsReferencesShelf} />

**Browse everything:** the complete shelves are at the bottom of this page,
under one filter bar. On /learning,
[all official docs](/learning?kind=official-docs) and
[all standards and policy](/learning?kind=specifications-references) can be
filtered by cost, level and publisher, and
[grouped by language](/learning?kind=official-docs&by=language).

## Choose something else if...

Use a [course](learn/courses/index.md) when you need teaching in order, a
[guide or cookbook](learn/external-guides/index.md) when you want a method or
working code rather than a reference, or a [forum](learn/forums-qa/index.md)
when the official documentation does not answer the concrete problem. For any
version-specific behaviour, prefer the upstream documentation and its version
selector over a community summary.

## The complete shelves

Every entry from the shelves above, in the same groups as the routes. The
filter bar can regroup them by kind, topic, cost, level or publisher, or search
them: names, summaries, subjects and verified languages are all matched.

<ShelfLandscape
  data={[officialDocsShelf, specificationsReferencesShelf]}
  intro={<p>Open an entry for its dated evidence and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the entry.</p>}
/>

## Evidence and important caveats

Most entries are official or primary references, not simplified verdicts.
Community-maintained mirrors are useful for multi-language or offline lookup;
confirm version-sensitive or safety-critical behaviour against the upstream
documentation. A vendor's documentation is the most accurate account of its
own product and is still written by the vendor. Offline bundles can become
stale, so record the version and refresh them when connectivity allows.

## How to use a reference without getting lost

Search for the exact API, error, or rule, then check the version and the scope
of the page you found. When an AI tells you how something works, confirm it
against the official docs — that habit is exactly what
[verify everything](handbook/practice/verify-everything.md) teaches. On an
unreliable connection, choose an entry whose card offers an offline download;
record the downloaded version and refresh it when connectivity allows.

Each kind of document is read in its own way:

- **Docs for an AI tool or model API:** search for the feature, then check the
  page's date and the product version.
- **An agent's permission or sandbox page:** read it before the first run, and
  again after an update.
- **A manual for a language, database or platform:** set the version selector
  to the version you run.
- **A lookup or glossary:** search, read the answer, close the tab.
- **A protocol or file format that AI tools share:** read the dated version you
  implement, and follow its changelog.
- **A software standard or language specification:** this is normative text;
  use it to settle a question, not to learn from.
- **A risk list or security standard:** cite items by their ID in reviews and
  tickets.
- **A law or a regulator's guidance:** read the official text and its dates; a
  summary is not the rule.
- **Rules for AI use in a class or project:** adopt or adapt one, and say which
  level applies.
- **A definition of "open" for a model, dataset or licence:** check each part
  (code, weights, data) separately.
