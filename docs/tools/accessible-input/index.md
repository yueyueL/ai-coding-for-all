---
title: "Voice, screen readers & alternative input: overview"
sidebar_position: 1
description: Screen readers, voice control, dictation and eye-gaze or switch input for people who code with AI tools — what each kind replaces, where it runs, and where to start.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import accessibleInputShelf from '@generated/materials-index/default/shelf-accessible-input.json';

These are the tools a person uses to operate a computer when a mouse, a
keyboard or the screen does not work for them: screen readers, voice control,
dictation, and software driven by eye gaze or switches. If you use one, every
AI coding tool on this site sits on top of it, so this is the layer to get
working first. Tools that *check* whether your own product is accessible are a
different job; they are the page audits on the
[review, test & secure guide](tools/quality/index.md).

## Short answer

**Keep the assistive technology you already use, and make the editor work with
it before you add AI:** the step-by-step route, organised by how you use a
computer and with what to test before you pay for anything, is
[accessible AI coding](learn/collections/accessible-ai-coding.md).

## What do you need?

If you use no assistive technology yet, start with what the
system ships: a screen reader is built into Windows
([Narrator](#shelf-entry-windows-narrator)), macOS, ChromeOS and
Android, and voice control into macOS and Windows 11. On Windows,
[NVDA](/landscape?q=NVDA#landscape-entry-nvda) is a free, open-source screen
reader you can install beside it; [JAWS](#shelf-entry-jaws-screen-reader) is
the paid alternative, and its entry records the licence prices and the free
home access some US students and faculty may qualify for. To write code by voice,
[Talon](tools/editors/talon.md) with [Cursorless](tools/editors/cursorless.md)
is the established free stack.

Grouped by what the tool does for you. Counts are live.

<ShelfRoutes data={accessibleInputShelf} />

## How the kinds differ

Checked against the dated entries on this shelf, 2026-09-24. Cost and
platform are per entry; this table only compares the kinds.

| Kind | What it replaces | Where the speech or input runs | What to test with your AI tool |
| --- | --- | --- | --- |
| [Screen reader](#shelf-group-accessible-input-screen) | Reading the screen | On your device; braille needs a display | Streamed output, diffs and approval prompts are announced |
| [Voice control](#shelf-group-accessible-input-voice) | Mouse, keyboard and editing commands | On your device for the entries here; some add cloud speech | You can reach and answer every approval prompt by voice |
| [Dictation](#shelf-group-accessible-input-dictation) | Typing prose | Offline speech models for the entries here | Prompts come out as written, without extra editing |
| [Eye gaze or switches](#shelf-group-accessible-input-devices) | Keyboard and mouse | On your device, with hardware you supply | The editor and the tool's panels are reachable in order |

## Choose something else if...

If the barrier is reading, attention, captions, magnification or another
spoken language rather than input, the
[accessible AI coding route](learn/collections/accessible-ai-coding.md) covers
each of those separately. To check that what *you* build is accessible, use
the page audits on the [review, test & secure guide](tools/quality/index.md),
and follow the manual keyboard and screen-reader pass it describes. Training
and programmes whose eligibility names disabled people are on the
[disability eligibility route](opportunities/eligibility-routes/disability.md).

## The complete shelf

<ShelfLandscape
  data={accessibleInputShelf}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

A published accessibility guide is evidence that a maker tested a route, not a
promise that every combination of operating system, terminal, editor
extension and assistive technology works. Talon's Linux support is X11 only,
and Cursorless is a VS Code extension that still needs Talon underneath — the
entries carry these limits with their check dates.

Voice access should not make "run every command" the easiest button. Keep an
AI agent's approval prompts on, and practise answering them by voice or with
your screen reader before you let an agent change files.
