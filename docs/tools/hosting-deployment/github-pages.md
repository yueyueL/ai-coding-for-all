---
title: GitHub Pages
sidebar_position: 2
description: "Free static-site hosting from a GitHub repository, with a custom domain and HTTPS."
level: newcomer
language: English
cost: free
access: "Push static files to a public GitHub repository and turn on Pages in the repo settings. It is free with a GitHub account and includes a custom domain with automatic HTTPS."
source: "https://pages.github.com/"
format: interactive
made_by: product-company
tags: [newcomer, free, tools, interactive, by-product-company]
maturity: established
access_region: "Global"
access_status: open
access_account: free
last_checked: "2026-09-20"
---

GitHub Pages publishes a **static** website — HTML, CSS, and JavaScript, or
the output of a site generator — straight from a GitHub repository. It is the
simplest way for a beginner to get a first project onto a real, public URL.

## Why it's here

Finishing a project is only half the value; the other half is a link you can
send to a mentor or paste into an application. GitHub Pages gives you that
link for free, and it teaches version control at the
same time — you edit, push, and your change is live.

## How to access it

1. Create a free GitHub account.
2. Put your static files in a **public** repository — named
   `yourname.github.io` for a personal site, or any repo for a project site.
3. In the repo, open **Settings → Pages** and choose a publishing source.
4. Your site goes live at `https://yourname.github.io` (or `/repo`).
5. Optional: add a custom domain in Settings → Pages and enable "Enforce
   HTTPS."

## Free and affordable access

- Free for **public** repositories on the free GitHub plan. Free custom
  domains and automatic HTTPS are included.
- Limits, quoted from
  [GitHub's own page](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
  (checked 2026-09-20): "GitHub Pages
  sites have a *soft* bandwidth limit of 100 GB per month" and "a *soft* limit
  of 10 builds per hour"; "Published GitHub Pages sites may be no larger than
  1 GB", with "a recommended limit of 1 GB" on the source repository. Soft means
  GitHub may contact you rather than cut you off — generous for a personal site.
- Publishing from a **private** repo needs a paid GitHub plan.

## Good to know

- **Static only** — no server, database, or backend code runs on Pages.
  Dynamic features must call an external API from client-side JavaScript.
- On the free plan the repo must stay public; making it private unpublishes
  the site.
- Not for commercial storefronts. GitHub's limits page states Pages "is not
  intended for or allowed to be used as a free web-hosting service to run your
  online business, e-commerce site, or any other website that is primarily
  directed at either facilitating commercial transactions or providing
  commercial software as a service (SaaS)." A portfolio is fine; a shop is not.
- Low lock-in: your files live in a standard Git repo you can move anywhere.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
- Step by step: [publish with GitHub Pages](tutorials/share/publish-with-github-pages.md) —
  the hub's own walkthrough of these five steps, screen by screen.
- GitHub's own instructions: [GitHub Docs](learn/documentation/github-docs.md) —
  which of its pages to open for the Pages quickstart, readable without an
  account.
