---
title: "App builders: overview"
sidebar_position: 1
description: Describe an app in the browser and get a hosted, working app back — with the export, backend, billing, and lock-in questions to answer before choosing one.
---

import ShelfLandscape from '@site/src/components/ShelfLandscape';
import appUiBuildersShelf from '@generated/materials-index/default/shelf-app-ui-builders.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

App builders are the purest form of
[vibe coding](handbook/practice/vibe-coding.md): you describe an app in
plain language in the browser, and get a working, hosted app back — no
editor, no setup, no deployment steps. They are the fastest way to a
real prototype that exists at a URL you can send to someone.

## Short answer

**Start with [Bolt](./bolt.md) when you need free publishing and source code
you can take elsewhere.**

<GuidedToolsTable />

Bolt's
[terms](https://stackblitz.com/terms-of-service) require you to be 18 or older
(checked 2026-10-22). If you are younger, [Replit](./replit.md)'s
[terms](https://replit.com/terms-of-service) allow age 13 and up with a
parent's or guardian's permission, but since November 2026 Replit has no free
plan for new builders: they get a 3-day trial of the paid Core plan, which
needs a payment method (checked 2026-11-28). Use a free route for one small
prototype, then export it before platform limits or lock-in become urgent.

## Choose by what must survive the prototype

| What you need | Choose this shape | Check before committing |
| --- | --- | --- |
| A hosted web prototype from a prompt | Hosted app builder | Whether publishing, custom domains, source export, backend use, and continued editing stay free |
| A design or screenshot turned into components | Design-to-code or UI builder | Whether the output is conventional source you can maintain without the generator |
| A builder you can run on your own infrastructure | Local or self-hosted builder | Model-provider costs, deployment work, updates, authentication, and backups |
| A backend language beyond the browser stack | A cloud development environment such as GitHub Codespaces, under [Cloud & compute](opportunities/cloud-compute/index.md#shelf-group-cloud-compute-gpu-dev-machine) | Runtime limits, sleep behavior, deployment pricing, and data persistence |

Among hosted builders alongside Bolt and Replit, [Lovable](./lovable.md) pairs
prompt-driven web apps with managed backend defaults, whereas [v0](./v0.md) is
narrowed to generating React UI components and Next.js routes you can export
into a repository you maintain yourself.

## Choose something else if...

Use an [editor](tools/editors/index.md) or
[terminal agent](tools/terminal-agents/index.md) when you already know what
you want to build, need control of the whole repository, or expect the project
to outlive a prototype.

## The complete shelf

<ShelfLandscape
  data={appUiBuildersShelf}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

You trade speed for control: platform limits and exports can make later
migration awkward. **Prototype here, learn what you want, then rebuild the
keeper** with an [editor](tools/editors/index.md) or
[agent](tools/terminal-agents/index.md) where you own the code. Prompts,
attached files, and hosted output leave your device; published URLs may be
public. Use only authorized, non-sensitive material — never secrets or
personal records.

Prices change fast in this category — treat every number as approximate
and check the official page. “Free” may meter prompts, build credits, published
apps, storage, or deployment separately. Read the dated entry rather than
treating the cost label as a complete plan comparison.

**No verified fit for a builder that runs natively on a phone, costs $0,
and exports a complete source project on that same plan.** A browser builder
may generate mobile source, but that is not the same as running natively on a
phone. Ordinary phone editors can modify source — see the
[phone route](start-here/paths/limited-device.md#phone-lane) — but they are
editors, not verified prompt-to-app AI builders. Those are partial routes,
not the requested all-in-one product.

### Test the exit before adding features

Export the project while it is still small. Confirm that the download contains
ordinary source, identify which authentication, database, deployment, and
generated services remain platform-specific, and run the export somewhere
else. A source button does not prove that the whole application is portable.
Lifecycle changes and migrations belong on the dated cards, where one data edit
updates this page and the Landscape together.

Whatever a builder ships for you, the rule stands: click through every
screen and
[verify it does what you think](handbook/practice/verify-everything.md)
before you share it.
