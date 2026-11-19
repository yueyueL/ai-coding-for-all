---
title: "Chat assistants: overview"
sidebar_position: 1
description: Which browser chat assistant to start with, and how to check its cost, account and region rules; the Landscape lists every assistant we cover.
---

import ShelfLandscape from '@site/src/components/ShelfLandscape';
import generalAssistantsShelf from '@generated/materials-index/default/shelf-general-assistants.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

A chat assistant is the zero-setup way in: a website where you describe a
problem, paste code you are allowed to share, and get code and explanations
back. These are browser tools, so they can work on phones as well as computers (screen
layouts vary). The pages below each document a free route, and chat
teaches the core skill — describing what you want clearly — that other tool
categories build on. For a guided first session, use
[your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md).

## Short answer

**Use the assistant your existing account already unlocks:**
[Gemini](./gemini.md) if you are signed into Google, otherwise
[ChatGPT](./chatgpt.md), whose entry documents limited no-account use in
supported regions.

<GuidedToolsTable />

## Check before you start

- **Account and age:** use an account you are allowed to hold; never work
  around an age or region gate.
- **Data use:** do not paste secrets, private repositories, personal data, or
  work material you are not allowed to share.
- **Limits:** free access can change by model, message quota, attachment size,
  and verification requirement. Check the dated entry before depending on it.
- **Documents:** if long files are the reason you are choosing, compare file
  limits, retention, and whether the free route supports attachments at all.
- **Switching:** starting with one assistant does not tie you to it; switching
  later costs nothing.

## Which can you open right now?

Start from what you already have. Taken from the dated entries (2026-09-24;
Gemini row updated 2026-10-17); each entry's region line decides whether it
works where you are.

| What you have | What opens | Where your prompts go |
| --- | --- | --- |
| No account, in a supported country | ChatGPT's signed-out web chat, or Gemini's web features that need no sign-in | The provider that answers; an account adds history and uploads |
| No account, and you would rather not be identified | A privacy relay such as Duck.ai | The relay removes your IP address and personal metadata, then sends the prompt to a third-party model |
| A Google account you already use | Gemini with saved activity and uploads; on the free plan, most prompts go to its Flash-Lite model | Google, under that account's activity settings |
| An email address, and for some a phone that receives texts | The free plan of most other assistants on the shelf | That provider, under its own data settings — read the entry before pasting anything |

The shelf also holds multi-model relays, which put several providers' models
behind one sign-in, and assistants built for one task, such as a study
notebook or a product-spec writer. They are grouped separately below because
they answer a narrower question than "which assistant should I start with".

## Choose something else if...

If you mean a bot that keeps a workspace, uses apps and carries on between
conversations, compare [always-on personal agents](../personal-assistants/index.md).
That guide covers Muse and Grok Bot, with a first task you can check before
connecting other accounts.

Chat is enough for learning, explanations, small scripts, single-file
pages, and debugging by copy-paste. You'll outgrow it when the
back-and-forth of pasting files gets tedious — that is the signal to
move to an [editor assistant](../editors/index.md) or a
[coding agent](../terminal-agents/index.md), not a sign you were doing it wrong.
On a phone, start from the
[phone route](start-here/paths/limited-device.md#phone-lane) before forcing a
desktop editor install.

## The complete shelf

<ShelfLandscape
  data={generalAssistantsShelf}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

Several assistants have a usable free route, and some document limited
no-account access in supported regions. Free message limits change and may
interrupt a session; switching providers or waiting for reset is normal. Never
paste secrets or private code, and use only official domains—lookalike sites
are common.

The entries carry their own evidence and check metadata. Some provider chat
domains block automated checks, so an entry retains its last successful source
review instead of claiming a check that did not happen. The complete set of
chat tools, including products without a dedicated page here, is in the
[Landscape](/landscape); inclusion there records coverage, not a rating.

**If a national block is your problem, start with the region line on each
entry.** Entries that record a region and an account rule
also appear in the
[Opportunity Navigator's](/opportunity-navigator) region filter alongside the
Opportunities shelf. Provider evidence is uneven: some publish readable country
lists, some expose a page that requires JavaScript, and some state only that
supported jurisdictions apply. **There is no verified answer to “which
assistant is guaranteed to work in my country.”** Check the official region
source on the dated entry, try only an account route you are permitted to use,
and do not evade a block with a VPN or a false country at sign-up.

### Two questions the catalog cannot rank \{#two-questions-the-catalog-cannot-honestly-rank\}

- **Which free assistant is most accurate at coding? No independently evidenced winner exists.**
  Accuracy changes with the task, model selected,
  date, language, prompt, and whether the answer can run. Use the account you
  already have, then compare candidates on a small test set drawn from your
  own work; never turn a provider benchmark into a universal winner.
- **Which entire free plan promises never to train on every chat? No verified fit.**
  Settings, feedback review, safety review, service retention, and prior
  review are separate questions. Choose the product, plan, and setting for the
  session; remove sensitive data; and read the dated entry rather than treating
  “free” as one privacy policy.

The [Landscape](/landscape) is the authoritative list of assistants and
self-hosted chat interfaces. A product does not need a dedicated page here to
appear there. Self-hosting changes who operates the interface, but you still
need to verify the model provider, network path, authentication, updates, and
logs.

### Safety and source notes

- **Unofficial mirrors** can copy a brand and route your prompts through their
  own servers. Use
  only the official domain shown on the Landscape card or the page on this site, and
  never enter a password on a copy.
- **Why source coverage differs.** Some official chat domains return HTTP 403
  to automated checks, so those entries keep the last successful verification
  rather than inventing a fresh one. Where a maker publishes prices or limits
  on a reachable page, the corresponding entry cites that claim directly.

For ways to stretch free limits without evading provider terms, use the
[free-allowance strategy](handbook/practice/what-ai-coding-costs.md#stretch-free-allowances).
