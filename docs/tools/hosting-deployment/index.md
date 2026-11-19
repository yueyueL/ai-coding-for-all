---
title: "Hosting & deployment: overview"
sidebar_position: 1
description: Which hosting route to start with among providers with a documented free path; the Landscape lists every host we cover.
---

import ShelfLandscape from '@site/src/components/ShelfLandscape';
import hostingDeploymentShelf from '@generated/materials-index/default/shelf-hosting-deployment.json';
import GuidedToolsTable from '@site/src/components/GuidedToolsTable';

Publishing gives a project a URL you can send to a friend, mentor, or
application form. This page focuses on providers with a documented
free route; it is not the field-wide inventory. Paid services and services
without a dedicated page here remain visible in the canonical [Landscape](/landscape).

Hosting makes your project *reachable*. It does not by itself give you
stored data that survives a redeploy, user accounts, backups, or any
warning when the site breaks. When you need those, see
[backend and data services](tools/backend-data/index.md) and
[keeping a project alive](tutorials/share/keep-your-project-alive.md).

## Short answer

**For a first static page, use [GitHub Pages](./github-pages.md)**, which keeps
the site beside its source and has a complete
[publishing walkthrough](tutorials/share/publish-with-github-pages.md).

<GuidedToolsTable />

## Choose by what has to run

| Project shape | Hosting shape | Check first |
| --- | --- | --- |
| Static HTML, CSS, and JavaScript | Repository-connected static hosting | Build rules, bandwidth, custom domains, and source visibility |
| Static frontend plus small server functions | Full-stack application host | Hard spending cap, function limits, sleep behavior, and logs |
| JavaScript or TypeScript endpoint | Serverless runtime | Regions, cold starts, request duration, and state limitations |
| Interactive AI or machine-learning demo | Model-demo host | Hardware queue, storage lifetime, model cost, and public visibility |
| Apps, databases and services on a server you rent or own | Self-hosted deploy platform | Server cost, who applies operating-system and platform security updates, backups |

The complete shelf below is grouped the same way: static site hosting, app and
function hosting (full-stack hosts and serverless runtimes together), AI demo
hosting, and self-hosted deploy platforms. If your repository already lives on
GitLab rather than GitHub, [GitLab Pages](./gitlab-pages.md) publishes static
artifacts through CI with optional access control. When a static frontend
outgrows HTML and needs framework routes, [Vercel](./vercel.md) adds serverless
preview deploys, whereas [Deno Deploy](./deno-deploy.md) and
[Val Town](./val-town.md) run small TypeScript endpoints or scheduled scripts
without a full frontend build.

Two routes on it are built for Python.
[PythonAnywhere](#shelf-entry-pythonanywhere) runs a Python web app you
edit and manage in the browser, with no Git step; its card records how long an unused
free web app lasts and which sites a free account can reach, which decides
whether an app that calls a model API will work there.
[Streamlit Community Cloud](#shelf-entry-streamlit-community-cloud) deploys
a Streamlit app from a GitHub repository; its card says when apps sleep and
how many can be private. If you would rather run the platform yourself on a
small server, [Coolify](#shelf-entry-coolify) is the self-hosted route, and
its card carries the first-login step that has to happen straight after
installation.

## Choose something else if...

If the project must preserve data, provide accounts, or survive a redeploy,
hosting alone is not the answer. Use
[Databases & sign-in](tools/backend-data/index.md). A bundled trial database that
expires is not a durable default; read the database lifecycle separately from
the web-hosting terms.

## The complete shelf

<ShelfLandscape
  data={hostingDeploymentShelf}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

Limits change fast — **verify on the official page** before you rely on a
number. Each entry carries its own checked source and date.
"Static" means HTML/CSS/JS only; "full-stack" means it can also run backend
code.

Cloud bills are the classic budget accident. Prefer a hard-capped free route,
then set alerts and caps anywhere billing can be enabled. Free hosts also differ on
sleep, regional coverage, private projects, and commercial-use rules.

## Check the operational boundary

Before publishing, answer four questions: what happens when quota is reached,
whether an idle project sleeps or expires, whether the free route permits your
intended use, and how to export both source and data. A hosting product can
remain available while an old dashboard, command, or plan retires. Lifecycle
notes belong on the dated cards so the overview does not become a second stale
status list.

### Good to know

If you built an app with AI, review it for security
before you publish — [verify everything](handbook/practice/verify-everything.md).
The [Share & advance tutorials](tutorials/share/index.md) walk through
publishing your first project step by step.
