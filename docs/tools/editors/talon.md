---
title: Talon
sidebar_position: 12
description: Hands-free computer control by voice, noise, and eye tracking that supports coding without keyboard input.
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "Download and install from talonvoice.com with no account. The docs state it ships with a free speech recognition engine, so you do not need to buy a separate recognizer to start. The home page links a Patreon offering early feature access and high-priority support, priced on its own membership page, so treat the core download as the free route and the Patreon as optional."
source: "https://talonvoice.com/"
tags: [intermediate, free, tools, accessibility, interactive, by-product-company]
format: interactive
made_by: product-company
maturity: established
last_checked: "2026-09-20"
---

Talon controls your computer without a keyboard or mouse. It runs on your own
machine and describes itself as "Powerful hands-free input", covering voice
("talk to your computer"), noise commands ("click with a back-beat"), and eye
tracking ("mouse where you look"), all scriptable in Python.

## Why it's here

Every other tool on this shelf assumes you can type. For people who cannot —
because of RSI, a motor disability, or an injury that turns out to be temporary
but lasts months — this is the layer underneath everything else, and without it
the rest of the site is unreachable rather than merely harder. It is also the
runtime that [Cursorless](./cursorless.md) needs, and the two together are the
established way to edit code by voice rather than by dictating characters.

Noise commands are the detail worth knowing about: a pop or a hiss can stand in
for a click, which matters when speaking every command all day is itself the
fatigue problem.

## How to access it

1. Open [talonvoice.com](https://talonvoice.com/) and download the build for
   your system — macOS, Windows, or Linux on X11 are the platforms listed.
2. Install and work through the official docs. The docs note it comes with a
   free speech recognition engine and is "compatible with Dragon with no
   additional setup", so an existing Dragon licence carries over but is not
   required.
3. Join the community Slack that the site links for help — voice setups are
   personal, and most of the practical knowledge is there rather than in the
   manual.

## Free and affordable access

The download is the free route and includes a speech engine, which is the part
that usually costs money elsewhere. The site links a
[Patreon](https://www.patreon.com/lunixbochs) whose stated benefits are early
feature access and high-priority support; **the price lives on that membership
page**, in your own currency (checked 2026-09-20), so read it there before
assuming you need it. Nothing we could find gates basic hands-free control
behind a payment.

## Good to know

- **Linux support is X11 only** at our 2026-09-20 check, which rules out a
  Wayland desktop: the docs say "Wayland compositors lack the APIs necessary for
  Talon and Wayland support is not planned". Check this first if you are on
  Linux — it is the constraint most likely to stop you.
- **This is not an AI coding tool** and does not write code for you. It is how
  you *reach* the tools that do, which is why it sits on this shelf rather than
  in a screen-reader guide.
- **Expect a real learning curve.** Voice coding is a different skill from
  dictation, and the first week is slower than typing. That is normal and not a
  sign it is misconfigured.
- **Eye tracking needs hardware** the site does not include. Voice and noise
  control do not.
- The page does not state who the software is designed for, so the
  accessibility framing here is ours, based on what it does rather than on a
  claim it makes.

## Related

- [Cursorless](./cursorless.md) — the structural voice-editing layer that runs
  on top of Talon.
- [Accessible AI coding](learn/collections/accessible-ai-coding.md) — the full
  routing by screen reader, keyboard, voice, low vision, and reduced motion.
- [Accessibility](skills/accessibility.md) — building software other people can
  use, which is a different skill from accessing your own tools.
- [Editors & IDE assistants](./index.md) — the rest of this shelf.
