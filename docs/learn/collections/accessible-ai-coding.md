---
title: "Accessible AI coding: choose a route that works with you"
sidebar_position: 7
sidebar_label: "Accessible AI coding"
description: "Documented screen-reader, keyboard, voice, low-vision, reduced-motion, and reading/attention/memory routes for learning and building with AI coding tools."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, accessibility, inclusion]
last_checked: "2026-07-28"
---

Accessibility is not one setting and disabled people are not one user
group. This collection starts with the way you interact with a computer,
then points to tools whose makers publish concrete instructions. A published
guide is evidence of support, not a promise that every operating-system,
terminal, extension, and assistive-technology combination will work.

Every tool link below opens a hub entry with its cost, access route, caveats,
official source, and check date. In particular, Talon's Linux support is X11
only, while Cursorless's established setup is VS Code with Talon underneath;
its keyboard control and Neovim route are experimental.

This page is about tools. Training, scholarships, and programmes whose
published eligibility names disabled people are listed on the
[disability eligibility route](opportunities/eligibility-routes/disability.md).

## If you use a screen reader

Start with [VS Code](tools/editors/vs-code.md). Its official
[accessibility documentation](https://code.visualstudio.com/docs/configure/accessibility/accessibility)
covers NVDA, JAWS, VoiceOver, and Orca; keyboard navigation; Accessible
View; terminal accessibility; and audio signals. On an Android phone, start
with the built-in [TalkBack](/landscape?q=TalkBack#landscape-entry-talkback) screen reader before you
layer on an AI coding app.

Add AI only after the editor works:

- [GitHub Copilot](tools/editors/github-copilot.md) has an official
  screen-reader guide for VS Code and a documented free tier.
- [Gemini CLI](tools/terminal-agents/gemini-cli.md) supports
  `--screen-reader` and a persistent screen-reader setting. Consumer Google
  login ended on 2026-06-18. Google now names a paid Gemini API key (18+) or an
  existing organization Standard/Enterprise license, and it stopped selling new
  Code Assist subscriptions on 2026-10-09.
- [Claude Code](tools/terminal-agents/claude-code.md) has a documented,
  opt-in screen-reader mode — turn it on with `claude --ax-screen-reader`
  (or a persistent `axScreenReader` setting). Its
  [dated access routes](tools/terminal-agents/claude-code.md#free-and-affordable-access)
  distinguish ordinary paid plans from targeted free programs. Read
  Anthropic's official
  [screen-reader guide](https://code.claude.com/docs/en/accessibility) first:
  it spells out what the mode reads (labeled `you:`, `claude:`, `tool:`, and
  `Permission Required:` lines, numbered permission menus, and a terminal
  bell when it needs you) so you know what to check with your own setup.
- GitHub's official
  [command-line guide](https://accessibility.github.com/documentation/guide/cli/)
  covers Git, GitHub CLI, and Copilot CLI with screen readers.

Do not buy a subscription before testing navigation, streamed output, diffs,
and approval prompts with your exact setup.

To ask other blind programmers how a tool behaves first, the
[NFB in Computer Science mailing list (map)](/landscape?q=NFBCS#landscape-entry-nfb-computer-science-mailing-list),
run by the National Federation of the Blind's computer science division, is
plain-text email; its 2026 threads include accessible AI agents, local AI and
a JAWS problem with GitHub Codespaces. The archive is public, subscribing takes
an email address, and the list also carries the division's own US business.

## If you code by voice or with limited dexterity

VS Code's free
[voice support](https://code.visualstudio.com/docs/configure/accessibility/voice)
can dictate editor content and control chat by voice. Microsoft says speech
processing is local and recordings are not sent online. For a programmable
hands-free workflow, [Talon](tools/editors/talon.md) with the MIT-licensed
[Cursorless](tools/editors/cursorless.md) extension is the established stack —
Talon handles voice, noise, and eye-tracking input, and Cursorless adds a spoken
grammar for editing code by structure instead of by character. Both are free.
These tools take setup and practice; they are not instant voice control, and
Cursorless in particular is a language you learn rather than a shortcut set.

In the terminal, [GitHub Copilot CLI](tools/terminal-agents/github-copilot-cli.md)
has a `/voice` mode for dictating prompts: hold Space for a short one, or press
Ctrl+X then V for a longer one. GitHub says transcription runs entirely on your
own machine and the audio is not sent over the network. Voice input does not
work on Intel Macs, and the CLI is available on every Copilot plan, including
the no-payment Copilot Free (checked 2026-10-16).

Keep agent approval prompts on. Voice access should not turn "run every
command" into the easiest button.

## If you need captions, transcripts, or sign-language support

For an ASL-first introduction to programming concepts, Apple's
[Coding Concepts in American Sign Language](https://developer.apple.com/asl-videos/)
([Landscape entry](/landscape?q=Coding%20Concepts%20in%20American%20Sign%20Language#landscape-entry-apple-coding-concepts-asl))
has seven short lessons taught in ASL, each with a complete English
transcript. It covers commands, debugging, functions, loops, and conditional
logic. It is a primer rather than a full course: there are no exercises,
assessment, or certificate, so pair it with a practice route after learning
the vocabulary.

The clearest documented platform lead in this catalog is
[Mahara-Tech](learn/courses/career-and-regional/mahara-tech-egypt-iti.md).
Egypt's government ITI platform states that it offers Arabic and English
learning with sign-language content, free self-paced courses, and completion
certificates. That is provider-documented platform support—not a guarantee
that every course has captions, a transcript, or sign-language coverage.
Open the exact course and confirm the modality before committing. We found no
catalog-wide route whose provider guarantees captions, transcripts, and sign
language across every lesson.

## If you use magnification, high contrast, or reduced motion

VS Code documents zoom, high-contrast themes, custom contrast, reduced
motion, and accessibility signals. Claude Code documents terminal
magnification, reduced motion, and color-vision-friendly themes. Test the
specific theme in both the editor and terminal: an accessible editor with an
unreadable terminal is still a blocked workflow.

## If reading, attention, or working memory is the barrier

Dyslexia, ADHD, autism, a brain injury, long COVID, chronic pain, or plain
exhaustion all change the same three things: how much text you can process at
once, how long you can hold a thread, and how much a page's own jargon costs you.
Nothing on this route is a diagnosis or a therapy. It is four existing hub routes
assembled in one place, because until now they were filed under *device*,
*bandwidth*, and *pacing* rather than here.

- **Take one item per session, and write down where you stopped.** The guided
  path publishes a
  [30-to-60-minute lane](../../start-here/paths/the-full-path.md#thirty-to-sixty-minutes)
  that is built for this: one activity per sitting, each one ending in something
  finished, and a closing note saying where the artifact is, what works, and the
  exact next action. Starting the next session from that note is the whole point
  — it means you never have to reconstruct the previous conversation from memory.
- **Read instead of watch, when reading is the cheaper channel.** Four courses on
  the [coding-foundations shelf](learn/courses/coding-foundations/index.md) are
  text you read at your own speed rather than video you keep pace with, and the
  site-wide [everything to read](/docs/tags/reading) filter finds the rest. Video
  is not the accessible default it is often assumed to be: it sets the tempo, and
  you cannot skim it.
- **Look words up before you push through them.** The
  [glossary](start-here/glossary.md) defines every term this site uses, including
  the words it invented for its own path, and
  [software basics](handbook/understand/software-basics.md) is written to be read
  a word at a time rather than straight through. Keeping one of them open beside
  a tutorial is a normal way to work here, not a sign of falling behind.
- **Let a chat assistant re-explain, then check it.** Asking "explain that
  paragraph in three short sentences" is one of the things these tools are
  reliably good at. It is also one of the things they get confidently wrong, so
  pair it with [verify everything](handbook/practice/verify-everything.md) and
  treat the re-explanation as a lead, not evidence.

**No verified fit, checked 2026-07-28.** No AI coding tool in this catalog has a
maker-published guide for dyslexia, ADHD, autism, or any other
cognitive-accessibility need, in the way VS Code publishes one for screen readers
and Talon publishes one for voice. That is an absence of documentation, not a
judgment that the tools do not work — and this hub does not rate how well a
product suits a mind it has not tested with. The four routes above are the
hub's own material, which it can stand behind.

## If you need another spoken language

Prefer learning material written in that language from the start: use the
[Learning Language Navigator](/language-navigator), choose your language, and
begin with its lowest-barrier match. Browser translation can leave this site's
page language marked as English, which may make a screen reader pronounce the
translated words incorrectly. If that happens, use your screen reader's
language or voice control when one is available, or follow the provider-native
material instead of treating the translated hub page as verified accessible.

## Learn to build accessible software

Using an accessible tool and making accessible software are different
skills. Pair this route with:

- the hub's [accessibility skill](skills/accessibility.md);
- [W3C Digital Accessibility Foundations](learn/courses/coding-foundations/w3c-digital-accessibility-foundations.md);
- the official [W3C WAI references](learn/documentation/w3c-wai-accessibility.md);
- [Accessibility Insights](tools/quality/accessibility-insights.md) for
  checks that complement, but never replace, testing with people;
- [Inclusive Design 24 (map)](/landscape?q=Inclusive%20Design%2024#landscape-entry-inclusive-design-24),
  a free 24-hour online event with no registration and hand-edited captions,
  whose 2026 edition included a talk on building for people in the age of AI
  agents;
- the [European Accessibility Act and EN 301 549 (map)](/landscape?q=European%20Accessibility%20Act#landscape-entry-european-accessibility-act-en-301-549)
  for products and services offered in the EU: the Act has applied since
  28 June 2025, and EN 301
  549 V4.1.1 (September 2026) adopts WCAG 2.2, though V3.2.1 stays the
  reference until the new version is cited in the Official Journal.

Two current, first-party learning routes fill different jobs:

| Route | What it teaches | Free proof | Scope and limits |
| --- | --- | --- | --- |
| [Learn Accessibility](https://web.dev/learn/accessibility/) | Beginner web accessibility: semantics, keyboard and focus, color and contrast, motion, forms, ARIA, and manual/automated testing | Public lessons need no account; a Google account is only for quiz/badge progress | The badge is not a professional certificate, and course coverage is not evidence that a particular AI tool conforms |
| [Section 508 Trusted Tester Training](https://www.section508.gov/test/trusted-tester/) | Advanced, repeatable manual testing for keyboard, forms, structure, images, tables, and related requirements | Free public self-enrollment; account required; successful completion yields an official Trusted Tester certificate | U.S. federal Section 508 and Windows-oriented tools; do not generalize it to every jurisdiction, platform, or assistive technology |

**No verified fit for two narrower requests:** we found no free terminal AI
agent whose maker documents both reduced-motion behavior and color-vision
themes, and no coding-agent route tested end to end here with switch access.
Learn Accessibility and Trusted Tester teach relevant checks; they do not
turn missing product-conformance evidence into a product claim. The a-Shell
row in the [limited-device route](../../start-here/paths/limited-device.md#phone-lane)
has developer-declared VoiceOver, larger-text, dark-interface, and contrast
support, but it is a shell rather than an AI agent and does not establish
Switch Control or reduced-motion support.

## A five-minute fit check

Before committing time or money, try one real task: open a repository, find a
file, ask for a small change, inspect the diff, reject one command, and read
the final status. Record the first point where you lose context. That is the
support question to take to the tool's accessibility channel or issue
tracker.
