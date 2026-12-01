---
title: "Slow internet or a cheap device: what still works"
sidebar_position: 2
sidebar_label: "Slow internet or cheap device"
description: "Tactics for slow, metered, or unreliable connections and low-spec hardware, plus free resources you can download once and use offline."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, low-bandwidth]
last_checked: "2026-08-27"
---

Slow internet and an old laptop do not stop you from learning to code with
AI. They change which tools make sense — and they reward downloading the
right things while you have signal. This page holds both halves: the
habits, and the free resources built for exactly this situation.

## Tactics that actually help

Much advice online assumes fast wifi and a new machine. These do not:

- **Decide which is the bottleneck — your device or your connection.**
  If the device is the problem, editors that run in a browser tab often
  work better than heavy desktop IDEs (full-featured code editors) and
  need no installation:
  [GitHub Codespaces](opportunities/cloud-compute/github-codespaces.md) gives
  every free GitHub account a real dev machine in the browser, and
  [Google Colab](opportunities/cloud-compute/google-colab.md) runs Python
  notebooks the same way.   Browser editors need a live connection, though —
  if your internet is the bottleneck, a small installed editor that works
  offline is the safer choice. On a phone, the
  [limited-device path](start-here/paths/limited-device.md#phone-lane) names
  vscode.dev for no-install browser editing on a shared computer, plus
  qualified local options (Acode and Spck for editing; Termux and a-Shell for
  a real shell) — browser or local and non-AI, not offline coding agents.
- **Prefer lighter AI interfaces.** Plain chat pages load far less than
  full AI workspaces. If a tool feels sluggish, try its simplest web
  version. Text-based AI chat is genuinely low-bandwidth; the expensive
  parts are video tutorials and big downloads — plan those for wifi.
- **Download while you can.** When you reach fast wifi, save course
  videos, PDFs, and docs for offline study later. The lists below are the
  things most worth saving.
- **Take this whole site with you.** Every guide here is published as one
  plain-text file of about 3 MB at
  [llms-full.txt](https://yueyuel.github.io/ai-coding-for-all/llms-full.txt)
  — save it while you are on wifi and read it offline in any text editor.
  Guides appear in full; catalogue-only entries appear as a name, one line,
  and the official link, with the full dated evidence on the live site.
- **Turn on data saving.** A few browsers built for low bandwidth —
  notably Opera Mini — compress pages before sending them. In mainstream
  browsers, the practical savings come from blocking images, autoplay
  video, and background tabs. A free filter-list blocker such as
  uBlock Origin can cut page weight on metered
  links while you read docs (install only from the project’s listed stores).

## Reference you can keep offline

- **[DevDocs](learn/documentation/devdocs.md)** — download whole documentation
  sets into your browser and search them offline, so reference reading
  costs no data.
- **[Official Python docs](learn/documentation/python-docs.md)** — free HTML,
  EPUB, and text bundles to download.
- **KOReader** — read downloaded EPUB/PDF course packs on phones and e-readers
  offline.
- **[Pro Git](learn/documentation/pro-git.md)** — free PDF and EPUB of the
  whole book.

## Books you can download

- **[Automate the Boring Stuff](learn/media/automate-the-boring-stuff.md)** —
  a downloadable zip of the whole book.
- **[Eloquent JavaScript](learn/media/eloquent-javascript.md)** — free PDF,
  EPUB, and Kindle downloads.
- **[Security Engineering, 3rd edition (map)](/landscape?q=Security%20Engineering#landscape-entry-security-engineering-anderson)** —
  Ross Anderson's security textbook, each chapter a separate free PDF of a few
  hundred kilobytes, or the whole book as one 9 MB file.

## Practice and courses you can work offline

- **[Thonny](/landscape?q=Thonny#landscape-entry-thonny)** — a local Python IDE you install once;
  after that, editing and running Python does not need the network.
- **[Inkscape](/landscape?q=Inkscape#landscape-entry-inkscape)** — a local SVG editor you install once;
  diagrams and figures then live in files on your machine.
- **[Blender](/landscape?q=Blender#landscape-entry-blender)** — a local 3D editor; the project's license
  page states official builds need no internet connection to run.
- **[Exercism](learn/practice-platforms/exercism.md)** — its optional
  command-line workflow lets you download exercises and solve them offline,
  syncing when you next have a connection.
- **[media.ccc.de (map)](/landscape?q=media.ccc.de#landscape-entry-media-ccc-de)** —
  the Chaos Computer Club's free archive of security and community conference
  talks; recordings download for offline viewing, often with PDF slides and
  subtitles, and one podcast feed is audio only. Many talks are in German.
- **[MIT: The Missing Semester](learn/courses/coding-foundations/mit-missing-semester.md)** —
  the whole course source is on GitHub, so you can clone it once and read the
  lecture notes locally.

## Run models without the cloud

- **[Local & open-weight models](tools/local-models/index.md)** — after a
  one-time download, tools like [Ollama](tools/local-models/ollama.md) run
  entirely offline on your own machine. Check the model's size and memory
  needs against your device honestly before downloading.

## Good to know

This site is deliberately built as light, mostly-text pages, so it should
load on slow connections. That is a design choice, not an accident.
