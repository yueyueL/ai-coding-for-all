---
title: "Tutorials: learn by doing"
sidebar_position: 1
description: Free, hub-written walkthroughs with a visible result, expected evidence, and help when something goes wrong.
---

import Link from '@docusaurus/Link';
import SectionMap from '@site/src/components/SectionMap';

Everything in this section is written by this hub, and every tutorial
ends with something you can *see working* — a page on your screen, a
commit in your history, a site at a real URL. Each one states its time,
device, and cost up front and includes an "if this goes wrong" section,
because things go wrong for everyone. New lessons are marked
experimental until maintainers have walked through them on the devices
they claim to support.

## Short answer

**Open one tutorial, matched to what you can already do — not a track.**

- **Never coded:** do
  [your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md)
  (about 30 minutes, phone or computer, with a complete no-account route).
- **Can write a little code:** build the
  [study-session tracker](tutorials/projects/build-a-study-session-tracker.md)
  (60–90 minutes; it is the spine of the guided path).
- **Already use coding agents:** build the
  [tiny eval](tutorials/projects/build-a-tiny-eval.md) (60–90 minutes; a fake
  deterministic model, so no account is needed).
- **Curious about Muse, Grok Bot or personal assistants:**
  [give a personal bot one checkable task](./projects/give-a-personal-bot-a-checkable-task.md)
  (25–35 minutes; fictional project notes, a checked draft and a complete
  no-account exercise; live product walkthroughs pending).

If you want the whole ordered route rather than one lesson, take
[the full path](start-here/paths/the-full-path.md). If you would rather choose
by time and device, including practice platforms and hackathons from outside
this site, use [hands-on activities](learn/collections/hands-on-activities.md).
The eight tracks below are for comparing, and you do not have to read them
first.

## The tracks

The main route runs down the left; what you can add to a working project
branches off beside the step it grows from. Each track's lessons are marked
established or experimental (see [below](#how-tutorials-here-work)).

<SectionMap
  label="The eight tutorial tracks"
  steps={[
    {
      node: {
        title: 'First steps',
        href: '/docs/tutorials/first-steps',
        line: 'Your first hours with AI — no installs, with documented phone routes',
        note: '3 established, 1 experimental',
      },
    },
    {
      node: {
        title: 'Digital basics',
        href: '/docs/tutorials/basics',
        line: 'The bridge skills AI tutorials assume: own a project folder, read an error, make a commit, protect a key, change unfamiliar code',
        note: '4 established, 2 experimental',
      },
      branches: [
        {
          edge: 'Optional workspace',
          node: {
            title: 'Set up a tool',
            href: '/docs/tutorials/setup',
            line: <>Optional first sessions for an editor assistant or a local model, paired with current <Link to="/docs/tools">Tools entries</Link></>,
            note: '2 experimental; not required for the browser-based core path',
          },
          aside: 'Then on to Build a project.',
        },
      ],
    },
    {
      node: {
        title: 'Build a project',
        href: '/docs/tutorials/projects',
        line: 'A project studio: research a brief, build to a testable spec, then automate a safe file task or try the optional coding-agent and personal-bot activities',
        note: 'Brief and build are the spine; 1 established, 8 experimental, plus an evidence-packet exemplar',
      },
      branches: [
        {
          edge: 'Give it memory',
          node: {
            title: 'Data & APIs',
            href: '/docs/tutorials/data-and-apis',
            line: 'Give a finished project real persistence, then import public data with its permission and provenance intact: browser storage, a tiny server, fetch failure, SQLite, validation, and snapshots',
            note: '2 established, 3 experimental, plus a handbook chapter',
          },
        },
        {
          edge: 'A model earns one job',
          node: {
            title: 'Add one model call',
            href: '/docs/tutorials/model-backed-apps',
            line: 'Cross from AI-assisted development to one bounded runtime model feature, then—only when needed—retrieve checked project evidence before generation',
            note: '2 experimental',
          },
          aside: 'Also an optional extension of Data & APIs.',
        },
      ],
    },
    {
      node: {
        title: 'Share & advance',
        href: '/docs/tutorials/share',
        line: 'README, real feedback, publishing, your own pull request with a machine checking it, a first open-source contribution, the three-project portfolio, and keeping it alive',
        note: '4 established, 5 experimental',
      },
      branches: [
        {
          edge: 'When it breaks',
          node: {
            title: 'Operate & recover',
            href: '/docs/tutorials/operate',
            line: 'Undo an unwanted AI change at any stage — uncommitted, staged, committed, or apparently lost — restore a database from a backup you tested, and keep the lesson in a one-page note',
            note: '2 established, 1 experimental',
          },
        },
      ],
    },
  ]}
/>

[The full path](start-here/paths/the-full-path.md) sequences these tracks — with
the handbook chapters and skills placed at the moment you need them — into five
stages, each ending in artifacts you keep.

## How tutorials here work

Every tutorial follows the same contract:

- **Result stated first**, then time, device, cost, and account needs.
- **Numbered steps**, with the expected output after each important one.
- **What to do when it goes wrong.**
- **What you actually learned.**
- **One unambiguous next action**, or one choice between device lanes.

Longer projects also ask you to predict before running, record evidence, and
reflect once without AI. If a tutorial doesn't match what you see on screen,
the product probably changed —
[tell us](/docs/help/report-a-problem#where-to-send-it) and
check the entry's last-checked date.

**Written here or found elsewhere.** External tutorials from around the web
live separately, in
[How-to guides & code recipes](learn/external-guides/index.md) — those are
source-checked but not written by us. Source checking confirms the published
claims, not the guide's quality or end-to-end completion. Everything under
*this* section is written and maintained by the hub.

**Established or experimental.** The metadata card names every lesson
**Established** or **Experimental — testing incomplete**. An experimental
lesson also begins by saying exactly what ran and which device or tool route
still needs a maintainer walkthrough; it does not use one vague label to cast
doubt on the whole page.
