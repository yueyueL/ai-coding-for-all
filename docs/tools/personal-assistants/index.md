---
title: "Always-on personal agents"
sidebar_position: 1
description: "Understand Muse, Grok Bot and persistent personal agents: their cloud computers, memory, app access, recurring work and review boundaries."
---

import OptionsCompare from '@site/src/components/OptionsCompare';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import personalBotsShelf from '@generated/materials-index/default/shelf-personal-bots.json';

A personal bot can keep a workspace and context between tasks, use apps and
websites, and continue working after you close its client. For software work,
that can mean preparing a project brief, maintaining research notes, creating
a small tool, or checking documentation. The useful question is what access
one task needs and how you will check its result.

## Short answer

**Start with one document and one draft to review:** follow
[Give a personal bot one checkable task](tutorials/projects/give-a-personal-bot-a-checkable-task.md)
with an account you already have, or use its complete no-account exercise.

## How these tools differ

You do not need to connect email, a repository or a calendar to learn the
handoff. Check the cards below before choosing a service: a free chat account
does not necessarily include its bot product, and access varies by account
and region.

| Shape | What carries between tasks | A useful software task | What to review |
| --- | --- | --- | --- |
| [Browser chat](../chat-assistants/index.md) | Conversation history and any product-specific memory | Explain a function or draft a tiny page | The answer and the code you run |
| Personal bot | A continuing workspace, remembered context and any granted app sessions | Turn project notes into a sourced checklist or draft a small artifact | Sources, activity, saved context and permissions |
| [Cloud coding agent](../terminal-agents/index.md#or-hand-it-to-a-cloud-agent) | Repository task and its branch or sandbox | Implement an issue and return a pull request | The diff and independent tests |
| [Agent you operate yourself](../terminal-agents/index.md) | Files and state on the machine you operate | Work on a local project or run your own assistant | Commands, model bills and the host's access |

[Muse (personal agent)](/landscape?q=Muse#landscape-entry-muse) is Meta's
persistent assistant; [Muse Code](/landscape?q=Muse%20Code#landscape-entry-muse-code)
is its terminal coding agent.
[Grok Bot](/landscape?q=Grok%20Bot#landscape-entry-grok-bot) has named Bots
that can collaborate;
[Grok chat](/landscape?q=Grok#landscape-entry-grok) and
[Grok Build](/landscape?q=Grok%20Build#landscape-entry-grok-build) have
separate entries. Their dated cards carry the product and access evidence.

<OptionsCompare data={personalBotsShelf} ids={['muse', 'grok-bot']} />

For related assistants you operate yourself, see
[Hermes Agent](/landscape?q=Hermes#landscape-entry-hermes-agent) and
[OpenClaw](/landscape?q=OpenClaw#landscape-entry-openclaw) on the existing
agent shelf. Read their current lifecycle and model/hosting requirements;
installable software alone does not establish a free hosted service.

## The complete shelf

<ShelfLandscape
  data={personalBotsShelf}
  intro={<p>Open either entry for official sources, access evidence and check dates. Inclusion records coverage; it is not a recommendation to grant account access.</p>}
/>

## Evidence and important caveats

Persistent access lasts beyond a single reply. Record what you connected,
where working files are stored, which jobs can run unattended, and how to stop
them. Ask for a draft before any outward action, then review the concrete
destination and change in the product's permission controls. A sentence in a
prompt is a task instruction; it does not replace an access setting.

Grok Bot's documentation says Bots in your account share the computer's files
and logins. Deleting one Bot does not revoke those sessions. Its
[approval and cleanup guide](https://docs.x.ai/grok-bot/approvals-security-and-privacy)
explains the separate controls (checked 2026-10-18). Meta describes Muse's
credential and approval architecture in its
[security article](https://research.meta.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse)
(checked 2026-10-18). Provider descriptions establish the documented design,
not an independent audit or a guarantee of correct work.

Do a one-time handoff before considering a schedule. When you later automate
it, specify the timezone, input source, failure behavior, usage limit and
review point, then check the next run in the actual interface. Keep the
first exercise manual with the [personal-bot tutorial](tutorials/projects/give-a-personal-bot-a-checkable-task.md).
