---
title: Accessibility
sidebar_position: 14
description: "Build things everyone can use — the five checks that catch most barriers, why AI-generated UI needs them especially, and drills that take minutes, not a specialty."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, accessibility]
---

"It works" is not finished until it works for people using keyboards,
screen readers, zoom, or a phone in bright sunlight. Accessibility is
not a specialist add-on at the end — on this site it is part of the
definition of done (the [tracker project](tutorials/projects/build-a-study-session-tracker.md)
grades it), and this page drills the five checks that catch most
barriers in minutes.

## Why this is an AI-era skill

AI-generated UI *looks* polished, which hides the standard failures it
often ships: clickable `<div>`s instead of buttons, missing labels,
color-only signals, invisible focus. And AI review claiming "fully
accessible" is [a claim, not a result](handbook/practice/verify-everything.md) —
these checks are how you verify it.

## The core moves

- **The keyboard test.** Put the mouse away: Tab through everything,
  Enter/Space to activate. Everything reachable? Focus always visible?
  You did this the [first day](tutorials/first-steps/your-first-conversation-with-an-ai.md) —
  keep doing it on everything you build.
- **Real buttons, real labels.** Interactive things are `<button>` or
  `<a>` — never a styled `<div onclick>` — and every control has
  visible text or a real label. This one habit fixes several of the
  most common failures in AI-generated UI.
- **Never color alone.** Anything color signals (error, success,
  selected) also gets text or shape. Test: would it work printed in
  gray?
- **Headings are structure, not styling.** One h1, no skipped levels —
  screen-reader users navigate by them. Ask the AI for an outline of
  your page's headings and check it reads like a sensible table of
  contents.
- **Alt text that says the point.** Every meaningful image describes
  its *purpose*; decorative ones get `alt=""` — not a filename, not
  "image of."

## Worked example

The AI builds a signup form: looks clean, demo works. The keyboard test
fails in ten seconds — the "submit" is a styled `<div>`, unreachable by
Tab; the error state is a red border only; the fields have placeholder
text but no labels. Three asks fix it ("make that a real button" ·
"add an error message in text" · "give each field a visible label"),
and the *diff* is verified with the same keyboard test. Nothing here
required a specialist — it required running the checks.

## Practice

1. Run the keyboard test on the last page you built — but first write
   down which control you expect to be hardest to reach. Then put the
   mouse away and try the page with Tab, Enter, and the arrow keys
   alone.

   <details>
   <summary>What you should have noticed</summary>

   Either everything works — genuinely worth knowing — or the first
   failure names your exact next fix-ask. Then compare it with your
   guess: a failure somewhere you did not predict means your picture of
   the page and the page itself have drifted apart, which is worth more
   than the bug.

   </details>
2. Ask an AI to review a permitted, non-sensitive version of your page
   against the five moves above, then verify two claims in the browser.

   <details>
   <summary>What you should have noticed</summary>

   Probably at least one claim did not survive checking — and if every
   one of them held up, that is worth knowing too. Either way the
   review was a set of leads and your test was the evidence.

   </details>
3. Open your project on a phone at 200% zoom.

   <details>
   <summary>What you should have noticed</summary>

   What breaks first is usually a fixed width or a tap target — both
   quick asks to fix.

   </details>

## Common mistakes

- Treating accessibility as polish for later. Retrofits cost more
  than habits.
- Accepting "fully WCAG compliant" from an AI review as a result.
- Testing only with the mouse and your own good eyesight.
- Placeholder text as the only label — it vanishes the moment typing
  starts.
- Perfectionism as an excuse to skip the basics: five checks that
  catch most barriers beat an audit that never happens.

## Check yourself

- I run the keyboard test on everything before calling it done.
- My interactive elements are real buttons and links with labels.
- Nothing in my projects signals by color alone.
- My headings read as a sensible outline.
- I can say what each image's alt text is *for*.

## Related

- [W3C Digital Accessibility Foundations](learn/courses/coding-foundations/w3c-digital-accessibility-foundations.md) —
  the free course when you want the full picture.
- [Accessibility Insights](tools/quality/accessibility-insights.md) —
  automated checks that complement (not replace) the manual five.
- [Build a study-session tracker](tutorials/projects/build-a-study-session-tracker.md) —
  where these checks are part of the definition of done.
