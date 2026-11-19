---
title: Official Node.js documentation
sidebar_position: 7
description: "The official free reference for Node.js, including its LTS release model and per-version documentation."
level: intermediate
language: English
cost: free
access: "Read the full API reference and guides free at nodejs.org — no account, no payment. Read the docs for the version you actually run, and prefer a Long Term Support (LTS) release. Every published release ships the same docs as static HTML, so they can be read offline."
source: "https://nodejs.org/api/"
tags: [intermediate, free, documentation, low-bandwidth, reading, by-nonprofit]
format: reading
made_by: nonprofit
maturity: established
last_checked: "2026-08-27"
---

The official Node.js documentation is the canonical reference for how the
Node.js runtime and its built-in modules behave — HTTP servers, the file
system, streams, events, modules, and more — maintained alongside the
runtime itself.

## Why it's here

The hub's [Data & APIs track](tutorials/data-and-apis/build-a-tiny-json-api.md)
builds a small JSON API that runs on Node, so this is the reference you
return to when you need to confirm exactly how a built-in module works
rather than trusting an AI's guess. It is free, needs no account, and is
versioned so you can read the docs that match your setup.

## How to access it

Do not start at the API index and scroll — it is a wall of module names. Open
these instead:

1. **Set the version first.** The API docs land on the newest *Current*
   release, which is probably not what you installed. Use the **"Other
   versions"** list in the sidebar and pick the line marked **LTS** — the same
   line you should be running.
2. **[HTTP](https://nodejs.org/api/http.html)** is the page the Data & APIs
   track needs: `createServer`, the request and response objects, and what
   `res.end()` actually does. Read it before you accept AI-generated server
   code, because a plausible-looking handler that never ends the response is a
   classic.
3. **[About this documentation](https://nodejs.org/api/documentation.html)**
   explains the **stability index** — the labels that tell you whether an API is
   experimental, stable, or deprecated. This is the single most useful page on
   the site for AI-assisted work: assistants suggest experimental APIs with the
   same confidence as stable ones, and this is where you check which you were
   given.
4. **[View on single page](https://nodejs.org/api/all.html)** loads the entire
   reference as one document — better for browser search, and the fastest way
   to keep a copy on a slow connection.

## Free and affordable access

- Everything — the whole API reference and the guides — is free with no
  account.
- **Offline reading is practical, if not packaged.** There is no zip of the
  manual, but the whole reference is one static HTML page
  ([`all.html`](https://nodejs.org/api/all.html)) that your browser can save,
  and every published release serves its own copy of the same pages under
  `nodejs.org/dist/<release>/docs/api/`. Save the version you actually run,
  once, on a connection you trust.
- There is no paid tier to unlock anything; the reference is complete for
  free.

## Good to know

- **LTS vs Current.** Node ships two lines: even-numbered releases become
  **Long Term Support (LTS)** — more stable, maintained for longer — while
  "Current" carries the newest features and changes faster. For learning
  and for anything you deploy, install an LTS version and read its docs.
- **Version mismatch is the quiet failure.** APIs are added, changed, and
  deprecated between releases, so a snippet that works in a blog post can fail
  on your machine for no reason you can see. Check the version selector before
  you conclude the code is wrong.
- This is a reference, not a beginner tutorial. If JavaScript itself is
  new, use [MDN Web Docs](learn/documentation/mdn.md) for the language
  first, then use these docs for the runtime.

## Related

- Overview: [Official docs, standards & policy](learn/documentation/index.md)
- The track that uses it: [build a tiny JSON API](tutorials/data-and-apis/build-a-tiny-json-api.md)
- Verify what AI tells you: [verify everything](handbook/practice/verify-everything.md)
