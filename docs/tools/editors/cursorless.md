---
title: Cursorless
sidebar_position: 13
description: "MIT-licensed structural editing by voice, with experimental keyboard control and a secondary Neovim route."
level: advanced
language: English
cost: free
cost_source: "https://github.com/cursorless-dev/cursorless/blob/main/LICENSE"
access: "The established voice setup uses VS Code, Talon, a speech engine, community Talon commands, the Cursorless extension, and Cursorless Talon files. Public project code is MIT-licensed and needs no Cursorless account or card. An experimental modal keyboard interface and a Neovim implementation also exist, but neither should be assumed to have full parity with the primary VS Code voice path."
source: "https://github.com/cursorless-dev/cursorless"
tags: [advanced, free, tools, accessibility, interactive, by-open-project]
format: interactive
made_by: open-project
maturity: established
access_region: "Public source has no project-specific country or institution gate; GitHub, extension marketplaces, Talon, speech engines, editor availability, export controls, and local law can vary by region."
access_region_source: "https://github.com/cursorless-dev/cursorless"
access_status: open
access_account: none
access_account_source: "https://github.com/cursorless-dev/cursorless"
last_checked: "2026-08-10"
---

Cursorless is a structural editing language. Instead of dictating punctuation
or moving a cursor one character at a time, you identify a visible target—a
token, argument, function, line, or other scope—and apply an action to it.

The main public setup is voice-driven in VS Code. The repository now also
contains an experimental modal keyboard interface and a Neovim implementation,
so “VS Code only” and “keyboard support is merely planned” are both too broad.
The alternatives are real, but the primary installation guide and most user
documentation still center the VS Code and Talon voice path.

## Access and cost

Cursorless project software is MIT-licensed. Reading the source, installing the
extension, or using the documented keyboard experiment needs no Cursorless
account, selection application, or subscription.

That licence does not turn every dependency into the same product. Voice use
depends on Talon, a selected speech engine, community Talon commands, VS Code,
the VS Code Talon extension pack, and Cursorless Talon files. Those projects,
marketplaces, downloads, speech models, and operating systems have their own
licences, compatibility, privacy, and availability rules.

Cursorless supplies no computer, cloud workspace, model API, speech service,
GPU, storage, or support SLA. Local hardware and any optional commercial speech
engine remain your responsibility.

## Established voice setup

The current public installation guide requires this stack:

1. Install [Talon](https://talonvoice.com/) and choose a speech engine.
2. Install the [community Talon commands](https://github.com/talonhub/community).
3. Install VS Code and the VS Code Talon extension pack.
4. Install the Cursorless VS Code extension.
5. Clone the Cursorless Talon files into the Talon user directory and restart
   Talon.

That is a multi-component installation, not a single extension that immediately
understands speech. Confirm basic Talon control first, then learn the Cursorless
targeting grammar in small sessions. Spoken forms and commands can change, so
keep the VS Code extension and Talon files in sync.

## Keyboard and Neovim boundaries

The project documents an **experimental modal keyboard interface** for VS Code.
It highlights a target and maps key sequences to scopes and actions, similar in
spirit to a modal editor. Experimental means the commands, configuration, and
coverage can change; it is not a promise of complete voice-feature parity.

The monorepo also contains `cursorless.nvim`, a Neovim plugin and command-server
path. That makes Neovim a working implementation rather than a future wish, but
the top-level user installation page remains VS Code-first and Neovim setup is
more involved. Verify editor-specific support before committing a workflow.

## Accessibility and privacy

Cursorless documents visual controls for larger target “hats,” disabling colors,
using shapes, and replacing color names with high-contrast spoken forms. These
settings can help low-vision and color-blind users, but they do not establish
compatibility with every theme, screen reader, magnifier, speech engine, or
operating system.

The project repository does not publish a universal telemetry or privacy
statement for the whole stack. Cursorless source can run locally, while Talon,
speech engines, VS Code, extension marketplaces, package downloads, updates,
and community integrations retain their own processing and network behavior.
Check the actual speech engine and editor configuration before using private or
regulated code.

## Lifecycle and security

The latest published narrative release notes checked were version 1.1.0,
published January 2, 2026. Cursorless uses continuous delivery, so merged fixes
and features can land before the next narrative release note. Pinning only the
release-note number does not fully describe the installed extension; check its
current version and compatible Talon files.

The security policy patches only the latest version and accepts private GitHub
security reports. It promises no backports, response deadline, bounty, warranty,
or security certification. Keep the input stack current, inspect extension
permissions, and test changes on non-critical files before relying on new
commands.

## Learning and community

The public documentation, tutorials, language scope visualizations, issues, and
discussions are self-directed resources. Cursorless is learnable, but it is a
language rather than a small shortcut list, so budget real practice time.

Community participation provides no assigned mentor, guaranteed response,
course assessment, certificate, academic credit, stipend, travel support, or
employment outcome.

## Lower-risk first session

- Use a disposable file or a clean Git branch and keep ordinary undo history.
- Install the primary voice stack one dependency at a time and test each layer.
- Keep the Cursorless extension and Talon files compatible.
- Increase hat size or switch from colors to shapes if visual targets are hard
  to distinguish.
- Treat experimental keyboard bindings and Neovim support as version-sensitive.
- Review every selected speech engine and editor extension before exposing
  confidential code.

## Related

- [Talon](./talon.md) — the runtime underneath the established voice route.
- [VS Code](./vs-code.md) — the editor used by the primary installation guide.
- [Accessible AI coding](learn/collections/accessible-ai-coding.md) — routes by
  screen reader, keyboard, voice, low vision, and reduced motion.
- [Editors & IDE assistants](./index.md) — the rest of this shelf.
