---
title: "Microsoft Web Dev for Beginners"
sidebar_position: 41
description: A 24-lesson introductory web-development curriculum, MIT-licensed, machine-translated into 50+ languages, with an AI-agent challenge built into most chapters.
level: newcomer
language: English source; machine-translated by Microsoft's Co-op Translator into 50+ languages including Hindi, Arabic, Bengali, Chinese, French, Japanese, Korean, Spanish
language_codes: [en, ar, bn, es, fr, hi, id, ja, ko, pt-BR, sw, tr, ur, vi, zh-Hans, zh-Hant]
cost: free
access: "Read it on GitHub with no account, or clone the repository. MIT licensed, so a teacher can copy and adapt the whole thing. There is no sign-up or certificate — the projects are what you leave with."
source: "https://github.com/microsoft/Web-Dev-For-Beginners"
format: interactive
made_by: product-company
tags: [newcomer, free, courses, interactive, by-product-company, low-bandwidth]
maturity: established
last_checked: "2026-08-05"
---

A twelve-week beginner web curriculum — its own heading reads "24 Lessons, 12
Weeks, Get Started as a Web Developer" — covering HTML, CSS and JavaScript through
small projects, with quizzes and assignments per lesson.

## Why it's here

Three reasons, and the first is the one that changed this shelf.

**It is the first zero-to-code course here that is not English-first.** Everything
else on this shelf is taught in English with community translations of varying
coverage. This one publishes 50+ translations, and **Hindi is among them** — a
language named in six other entries' translation lists and the primary language of
none of them until now. If English is the barrier rather than the subject, this is
the entry to start from.

**It builds AI practice into a beginners' curriculum**, which almost nothing does.
The repository notes: "New Challenge added, look for 'GitHub Copilot Agent
Challenge 🚀' in most chapters." Most beginner curricula either ignore AI tools or
treat them as cheating; this one asks you to use one and then check the result,
which is the habit this whole site is built around.

**It is MIT-licensed**, so a teacher can fork it, cut it down, and translate it
without asking anyone — see [teach with this site](handbook/grow/teach-with-this-site.md).

## How to get it

1. Open the [repository](https://github.com/microsoft/Web-Dev-For-Beginners) and
   read the language list in the README; pick your language if it is there.
2. Work the lessons in order — each has a pre-lesson quiz, a written lesson, and
   an assignment.
3. When you reach a "Copilot Agent Challenge", do it with whatever free tool you
   have. [Chat assistants](tools/chat-assistants/index.md) are the simplest route.

## Free and affordable access

Free in the strong sense: MIT-licensed, no account, nothing to expire, and it
works offline once cloned — which also makes it usable on a metered connection.
There is no certificate at all, so nothing here is upsold; if you need proof of
learning, [that page](learn/collections/proof-of-learning.md) covers what actually
counts.

The repository also links a 195-page lesson PDF, a local `docsify serve` route,
and sparse-checkout instructions that avoid downloading its large translation
tree. The PDF was last generated in 2021 and therefore predates the newer
Copilot Agent challenges; use the repository when you want the current course.

For devices without a local toolchain, the included dev-container can run in a
GitHub Codespace. GitHub Free accounts include a finite monthly allowance and
do not need a card to start; when that allowance is used, an account without a
payment method is blocked until reset. Codespaces also requires a reliable
connection, so it is not the low-bandwidth route.

## Good to know

- **It teaches web development, not AI.** The AI challenges are practice folded
  into a general curriculum. For courses about AI itself see
  [AI & machine learning](learn/courses/ai-and-ml/index.md).
- **The lesson count is stated as 24 and the table runs longer** — the repository
  has grown past its own headline. Treat 24 as the shape, not a promise.
- **Translation quality varies** and Microsoft generates many of these
  automatically. Read the code and commands in the original English if a
  translated instruction looks wrong — that advice applies to every translated
  course here.
- **The final AI project no longer runs as written.** Lesson 26, the
  chat-assistant project, is built end to end on GitHub Models, which GitHub
  retired on 2026-07-30. Its quick start still says to visit the GitHub Models
  Playground for a token, and its code points at
  `https://models.github.ai/inference`, an inference API that GitHub's
  documentation says is no longer available. Checked 2026-11-28. Everything
  before it is unaffected — this is the last lesson of
  twenty-six, and the rest of the curriculum does not depend on it. Substitute
  any provider you already have a key for, or finish at lesson 25.
- **No certificate, no instructor, no grading.** These are published materials for
  independent study.
- Vendor-made, and the vendor sells the assistant the challenges use. The
  curriculum itself is MIT and does not require it — any free tool works.
- The final “Other Courses” shelf links public MIT-licensed AI Agents, MCP,
  generative-AI, and Copilot curricula. Courseware is free, but some Copilot
  exercises require an active Copilot subscription; Copilot Free satisfies
  that prerequisite. Translation depth varies substantially between siblings.

## Related

- [freeCodeCamp](./freecodecamp.md) — the other big interactive beginner route,
  English-first with separate Spanish, Portuguese and Chinese editions.
- [Learn AI coding in your language](learn/collections/learn-in-your-language.md)
  — the rest of the non-English routes.
- [Coding foundations](./index.md) — the whole shelf, compared by commitment and
  what you get at the end.
