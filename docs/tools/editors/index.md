---
title: "Editors & IDE assistants: overview"
sidebar_position: 1
description: AI inside your code editor — choose between autocomplete, chat, in-editor agents, extensions, and AI-first editors, with free routes made explicit.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import aiNativeEditorsShelf from '@generated/materials-index/default/shelf-ai-native-editors.json';
import editorAssistantsShelf from '@generated/materials-index/default/shelf-editor-assistants.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

This category puts AI where the code already is: inside an existing editor or
a whole editor rebuilt around AI. It spans three
levels of help — **autocomplete** (suggests the next lines as you
type), **chat** (a side panel that sees your files), and **in-editor
agents** (multi-file edits from one request, with your approval).

## Short answer

**Already using VS Code? Add
[GitHub Copilot Free](tools/editors/github-copilot.md)** to keep your editor
and add autocomplete and chat at no cost.

<GuidedToolsTable />

## Where should the assistant live?

The assistants shelf splits by where the assistant runs: a plugin in the IDE
you already have, an editor agent that edits and runs, the assistant bundled
with a cloud platform, a server you control, or a lightweight plugin that talks
to a model you choose. Counts are live. The AI-first editors are one kind of
thing — a whole editor built around a model — and sit in the complete shelf
below; the next section chooses by how much control to hand over.

<ShelfRoutes data={editorAssistantsShelf} />

Building a phone or Mac app? The platform IDE already ships an assistant.
[Gemini in Android Studio](#shelf-entry-gemini-in-android-studio) has a
no-cost edition for individuals; its card records that chat in that edition
may be used to train Gemini and that Agent Mode cannot use stdio MCP servers.
[Xcode coding intelligence](#shelf-entry-xcode-coding-intelligence) connects
ChatGPT, Claude, coding agents or a local model; its card records the macOS
version the current Xcode needs. For a cross-platform app, the framework's own
docs set a coding agent up. Flutter's
[Get started developing with AI](/landscape?q=Flutter%20docs#landscape-entry-flutter-ai-get-started)
connects Claude Code, Codex, Cursor or Copilot to the Dart and Flutter MCP
server and official agent skills.
[Expo's docs on AI agents](/landscape?q=Expo%20docs#landscape-entry-expo-ai-agents-docs)
install Expo Skills and the Expo MCP server for React Native; the server needs
an Expo account, and its documentation search a paid EAS plan.

## Choose by how much control to hand over

| Your situation | Choose this shape | Check first |
| --- | --- | --- |
| Keep the editor and workflow you know | Editor extension or IDE plugin | Which features and monthly allowances are actually free |
| Make multi-file changes inside the editor | In-editor agent | Approval controls, command execution, context selection, and rollback |
| Replace the editor with an AI-first workflow | AI-first editor | Import/migration, offline behavior, exportability, and what the free plan omits |
| Bring your own API or local model | Provider-flexible or self-hosted assistant | Separate model cost, setup, data path, and compatibility |

When you want an AI-first editor instead of an extension, compare
[Cursor](./cursor.md) (mature VS Code fork with capped free completions and
agent requests), [Zed](./zed.md) (open-source editor where you can bring your
own model key or external CLI agent), [Kiro](./kiro.md) (spec-driven workflow),
and [Trae](./trae.md) (verify regional and privacy terms first).

## Choose something else if...

Most of these are extensions rather than editors, so they assume you already
have somewhere to install them. If you have no editor yet, first choose a free,
widely documented host that your course or project instructions support.

If you cannot yet read the code well enough to judge a suggestion, use a
[chat assistant](tools/chat-assistants/index.md) or the
[complete-beginner path](start-here/paths/the-full-path.md#complete-beginner-start) first. If
voice, screen reader, or keyboard access decides the choice, use the
[accessible AI coding route](learn/collections/accessible-ai-coding.md) and the
[voice, screen readers & alternative input](tools/accessible-input/index.md)
guide.

## The complete shelf

<ShelfLandscape
  data={[
    editorAssistantsShelf,
    aiNativeEditorsShelf,
  ]}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

The recommendation assumes a laptop that can run an editor; hosted assistants
run the model on the provider's computers. The editor and extensions still add
memory and disk use, so a published minimum is a compatibility floor rather
than a comfortable target.

**If you cannot install an editor at all**, start with
a browser-based development environment from the shelf. For a phone or a
metered connection, the fuller answer is
[slow internet or a cheap device](learn/collections/offline-and-low-bandwidth.md)
plus the [limited-device path](start-here/paths/limited-device.md#phone-lane),
which separates browser editors, local phone editors, and shells without
treating all of them as AI IDEs.

Each tool page carries its own cost, data, quota, and source evidence. “Free”
can mean a monthly cap, a bring-your-own-key tool, or a local model; those
routes are not interchangeable. Review data terms and keep approval prompts on
before an editor agent changes several files.

**Two requests have no current verified fit.** We found no maintained AI
editor that documents support for Windows 7 or a 32-bit-only machine; use a
browser chat plus a plain-text editor, or the limited-device phone tools above,
instead of installing an abandoned binary. We also found no hosted “privacy-first”
editor whose label proves zero code egress, zero training, and safe agent
permissions. For a private route, assemble and verify the whole boundary:
ordinary local editor, local model, network controls, and no cloud tools.

## Terms that decide the route

The table uses category shorthand. None of it is a compliment or a
warning by itself; it is just what kind of thing each row is. The
[glossary](start-here/glossary.md) covers the rest of the site's terms.

- **IDE** — an editor with the extras built in (running, debugging,
  project navigation). "Editor" and "IDE" are used loosely; treat them as
  the same thing here.
- **VS Code fork** — a separate editor built from VS Code's open-source
  code. Your extensions and key bindings mostly carry over; your account
  and billing do not.
- **Agentic editing** — the tool can change several files from one
  request, and run commands, instead of only suggesting the next line.
- **Bring-your-own-model** — the tool itself is free, and you supply the
  intelligence by pasting in an [API key](opportunities/model-apis/index.md)
  from a provider. Your bill, if any, is the provider's, not the tool's.
- **Open-core** — the published source is real, but some features are
  kept in a proprietary edition.
- **Self-hosted** — you operate the software on hardware you control. Verify
  model providers, extensions, telemetry, and network tools separately before
  claiming that nothing leaves the machine.
- **Quota** — the cap a free tier gives you, usually per month: so many
  completions, so many chat requests. Hitting it means waiting, not being
  billed unless separate model or provider terms say otherwise.

This category changes names, owners, plans, and lifecycle quickly. Those facts
belong on the generated cards and deeper entries, where a data update reaches
every view. A retired or renamed tool can remain discoverable without becoming
a recommendation.

### About the level badge

Most tools here carry no level badge at all. Where you do see Intermediate, it
is not a quality judgment or a reason to wait: on a
tool entry, the level tag describes *what the tool assumes is already
installed and readable*, which for anything in this category is a code
editor and code you can follow well enough to judge a suggestion. If you
do not have that yet, the first stop is a
[chat assistant](tools/chat-assistants/index.md) or the
[complete-beginner path](start-here/paths/the-full-path.md#complete-beginner-start) — not a
different editor plugin. If you do have it, "Intermediate" is not telling
you to wait.

Whichever you pick, the habits are identical and transfer completely:
[prompting](skills/prompting-and-context.md),
[working with agents](handbook/grow/understanding-agents.md#manage-one-safely),
[verification](handbook/practice/verify-everything.md), and
[security basics](handbook/practice/security-basics-for-ai-coding.md).
