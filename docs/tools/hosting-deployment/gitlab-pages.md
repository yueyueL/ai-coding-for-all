---
title: GitLab Pages
sidebar_position: 7
description: "Static hosting from a GitLab repository with HTTPS and support for a domain you already control; publishing needs a CI/CD pipeline."
level: intermediate
language: English
cost: free-tier
access: "Add a CI/CD pipeline file to a GitLab project to build and publish a static site. Pages is included in GitLab Free, Premium, and Ultimate, but GitLab.com projects share their plan's compute and storage quotas."
source: "https://docs.gitlab.com/user/project/pages/"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, interactive, by-product-company]
maturity: established
access_region: "GitLab.com-supported jurisdictions, or a separately operated self-managed instance"
access_status: open
access_account: free
last_checked: "2026-08-11"
---

GitLab Pages publishes a **static** website from a GitLab repository, built
and deployed automatically through GitLab's CI/CD pipelines. It suits people
already working in GitLab who want their site alongside their repo.

## Why it's here

It gives static hosting on a GitLab-provided domain, automatic HTTPS, and the
option to connect a domain you already control. The trade-off versus one-click
hosts is real setup friction — you write a small CI/CD file — so it is a
better fit once you are comfortable with Git.

## How to access it

1. Create a free GitLab.com account (email; verify).
2. Add your static files plus a `.gitlab-ci.yml` that outputs the site to a
   `public/` folder in a `pages` job (GitLab has example templates).
3. Push — the pipeline runs and deploys automatically.
4. The site is live on its GitLab Pages URL; if you already control a domain,
   you can connect it and use GitLab's Let's Encrypt integration.

## Free and affordable access

- GitLab.com Free currently includes 400 compute minutes each month and 10 GiB
  of project storage. Publishing a Pages site draws on compute minutes because
  it runs as a pipeline; self-managed instances set their own runner capacity.
- The GitLab.com settings page adds the Pages numbers: "Maximum site size: 1 GB"
  and "Number of custom domains for each GitLab Pages website: 150", with free
  Let's Encrypt HTTPS.
- The pricing page also notes the Free tier is "5 licensed users" for private
  top-level groups — not a limit a solo learner will meet, but worth knowing
  before you invite a study group into a private group.

## Good to know

- **Static only** — no backend, database, or serverless functions.
- Publishing depends on a CI/CD pipeline, so it needs a `.gitlab-ci.yml` and
  consumes the monthly compute minutes — more friction than click-to-deploy
  hosts.
- A custom domain is not supplied by GitLab Pages: you must already own or
  otherwise control it and configure its DNS records.
- Private projects can use Pages access control, while public sites are visible
  to anyone who can reach their URL. Treat the published directory as public
  unless you have deliberately configured access restrictions.
- Site content is portable; the pipeline config is GitLab-specific.

## Related

- Publish your project: [Share & advance tutorials](tutorials/share/index.md)
- Overview: [Hosting & deployment](tools/hosting-deployment/index.md)
