---
title: "Build and run a real project for free"
sidebar_position: 8
description: "The end-to-end zero-cost route from an idea to something other people can open — brief, build, data, publish, keep alive, operate — as one ordered list of hub entries."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
last_checked: "2026-08-27"
---

Most people can build something. Far fewer get it to a URL a stranger
can open, and fewer still find it still working a month later. This is
that whole route, in order, at no cost — assembled from entries you can
also reach by browsing. Each linked entry carries the dated limits; this
page only puts them in sequence.

**Three honest warnings before you start.** **The device:** steps 1–3,
and the first exercise of step 4 work on a phone. So does step 5,
publishing, once you know that GitHub can create the file for you from a
paste — the [phone route](./limited-device.md#phone-lane) writes that route
out. The rest needs a computer with Node.js, [Git](start-here/glossary.md#git),
and a [terminal](start-here/glossary.md#terminal-command-line): the
server and database exercises, the automatic health check, and the
recovery drills. If a phone is what you have, the
[phone lane of the guided path](start-here/paths/limited-device.md) is
the route that fits, and this page will wait. **The level:** this page is
labeled for newcomers because that is where it starts, and it does not
stay there — four of step 4's exercises, all of step 6, and one step of
the Operate track are labeled `intermediate`. **The status:** steps 5 and
6 carry the site's **experimental** label, meaning a maintainer has not
re-walked them on current GitHub screens; read those tutorials' own
status banners and trust the dated entry when the two disagree.

## The route

1. **Decide what you are building:**
   [turn a real need into a project brief](tutorials/projects/write-a-project-brief.md) —
   one page, no code, so the AI cannot quietly invent half the product.
2. **Choose where AI belongs:**
   [design the AI boundary](skills/designing-ai-boundaries.md) — classify
   each job as ordinary code, stored data, a bounded model task, a human
   decision, or later; keep a non-model baseline.
3. **Build it:**
   [build a small project from a testable spec](tutorials/projects/build-a-study-session-tracker.md).
   If you would rather have the whole ordered course around it, follow
   [the full path](start-here/paths/the-full-path.md) instead and come
   back here at the end.
4. **Give it a memory:** the
   [Data & APIs track](tutorials/data-and-apis/index.md) — one read plus
   five exercises: browser storage, a small server you typed yourself,
   the wire between the page and that server, and a single-file SQLite
   database you attack with a SQL injection before you fix it. The last lab
   imports three official public-data records only after recording their
   source, permission, scope, and limits. Nothing here needs an account or a
   card, but only the browser-storage exercise runs on a phone; the other four
   need Node.js on a computer, and the public-data lab needs one live request.
5. **Put it online:**
   [GitHub Pages](tools/hosting-deployment/github-pages.md) is
   the free route for a static project; the walkthrough is
   [publish your page with GitHub Pages](tutorials/share/publish-with-github-pages.md)
   — **experimental**, meaning the steps are written but a maintainer
   has not re-walked them on today's GitHub screens, so trust the
   verified entry when the two disagree. Other free hosts are compared
   in [hosting & deployment](tools/hosting-deployment/index.md).
6. **Keep it alive:**
   [keep your project alive after you publish](tutorials/share/keep-your-project-alive.md) —
   the automatic check that notices your link died before a stranger
   does. Also **experimental**, and `intermediate`: it builds a scheduled
   GitHub Actions workflow.
7. **Learn to undo and recover:** the
   [Operate track](tutorials/operate/index.md) — rolling back a change
   you did not want, restoring from a backup, and writing down what
   happened. This track assumes Git and a terminal.
8. **Only if you genuinely need data made elsewhere:** choose it from
   [public data and APIs for projects](learn/collections/public-data-and-apis-for-projects.md),
   then follow the collection's source, license, privacy, validation, and
   snapshot checks. “Public” describes access, not permission or quality.
9. **Only if you genuinely need shared data:**
   [backend & data services](tools/backend-data/index.md). Skip
   this until the project actually needs more than one device or more
   than one person to see the same records. A server is the step that
   most often turns a free project into a paid one.
10. **Only if the running product genuinely needs a model:**
    [call one model safely](tutorials/model-backed-apps/call-one-model-safely.md)
    after the boundary map and ordinary project work. The exercise gives a
    Node process one bounded call with a baseline, private key, local checks,
    fallback, receipt, and off switch. It does **not** make a hosted browser
    feature: GitHub Pages cannot hide an API key. Keep the model call local, or
    put it behind a real authenticated backend with secrets, user quotas, and
    a spending limit. A changing free model tier is an experiment route, not a
    promise that a public service will run forever at $0.
    If the feature answers from your documents or policies, continue through
    [Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
    before generation: approve and version sources, enforce access, retrieve a
    few visible passages, abstain on gaps, and evaluate retrieval separately.

## What free actually costs you

Free is real, but it is not unconditional. A free plan can still
suspend an idle project, change its limits, or move a URL — which is
exactly why step 6 exists and why every entry above is dated.
[Static hosting](start-here/glossary.md#static-hosting) — files handed to
visitors as they are, with no program of yours running on a server — is
the cheapest and most durable shape available to a beginner;
reach for a backend only when step 9's test is met. And "free" never
means "unattended": the failures on a free tier are usually silent.

Two ownership habits keep the route reversible. Keep the project in
[Git](start-here/glossary.md#git)
so the whole thing is one `git clone` away from any other host — see
[git and version control](skills/git-and-version-control.md). And keep an
export of anything you would be sad to lose, because a platform's
snapshot is its own convenience, not your backup.

## You are done when

Someone else can open the URL, you can explain every part of what the AI
wrote — the standard in
[reading and verifying AI code](handbook/practice/verify-everything.md#paper-trace-and-invariants) —
you would notice within a day if it went down, and you could put it back
after breaking it.
