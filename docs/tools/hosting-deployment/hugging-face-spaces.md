---
title: Hugging Face Spaces
sidebar_position: 8
description: "Free hosting for static demo pages, plus up to two shared-GPU Gradio demos on an established free account — creating regular compute Spaces now needs a paid plan."
level: intermediate
language: English
cost: free-tier
access: "Create a free account. Static Spaces are free for everyone. Creating a Gradio or Docker Space on compute requires a paid plan — the one free exception: personal accounts in good standing (verified email, older than 30 days) can host up to 2 Gradio Spaces on shared ZeroGPU hardware. ZeroGPU usage is metered per USER (each visitor spends their own daily GPU minutes — about 5 for free accounts), not per Space. CPU Basic's $0/hour in the pricing table is a hardware price, not a free-account entitlement. The terms of service require a personal account holder to be at least 13 (checked 2026-10-22)."
source: "https://huggingface.co/docs/hub/spaces-overview"
format: interactive
made_by: product-company
tags: [intermediate, free-tier, tools, ai-free-tier, interactive, by-product-company]
maturity: established
access_region: "Global"
access_status: open
access_account: free
last_checked: "2026-10-22"
---

Spaces is Hugging Face's app-hosting service and the de facto standard
place to share a machine-learning demo: each Space is a git repository
that rebuilds and redeploys when you push, serving a static page, a
Gradio app, or a Docker container at a public URL.

## Why it's here

When your project is an AI demo, ordinary static hosting isn't enough —
you need somewhere the model code can run. Spaces is where the ML
community expects to find demos, and a working Space is a portfolio
piece that recruiters and collaborators can actually try.

## How to access it

1. Create a free account at huggingface.co and verify your email. The
   [terms of service](https://huggingface.co/terms-of-service) require a
   personal account holder to be at least 13 (checked 2026-10-22).
2. Create a **static** Space right away — or, once your account is more
   than 30 days old, a **Gradio** Space on shared ZeroGPU hardware
   (up to 2 on a free account).
3. Push your files with git, or edit in the browser; the Space builds
   and serves automatically.

## Free and affordable access

The free tier narrowed in 2025–26; older guides overstate it. Verified
against the official docs (checked 2026-10-22):

- **Static Spaces:** free for everyone, immediately — suitable for
  HTML/JavaScript pages and client-side demos.
- **ZeroGPU Gradio Spaces:** the docs state "Free personal accounts:
  accounts in good standing (verified email, account older than 30
  days) can host up to 2 ZeroGPU Spaces for free", built with the
  Gradio SDK only ("ZeroGPU Spaces are exclusively compatible with the
  Gradio SDK").
- **The GPU quota is per *user*, not per Space** — the single most
  misread fact here. The docs' usage table gives an included **daily**
  quota of **2 minutes** unauthenticated, **5 minutes** on a free
  account, 40 minutes on PRO or as a Team member, and 60 minutes as an
  Enterprise member, and it "resets exactly 24 hours after your first
  GPU usage". Each visitor spends their own
  allowance, so your demo is not capped at 5 minutes of total traffic —
  but a signed-out visitor gets the smallest budget of anyone, which is
  worth knowing before you send the link to a class.
- **Everything else needs a paid plan.** Creating a regular Gradio or
  Docker Space on compute — including "CPU Basic" — requires PRO, which
  the [pricing page](https://huggingface.co/pricing) lists at "$9 /month",
  or a Team or Enterprise plan for an organization (checked 2026-10-22).
  The pricing table's "CPU Basic … FREE" row is the hourly
  hardware price ($0/hour), not permission for free accounts to create
  one; the docs now state this explicitly.
- A selected
  [community grant](opportunities/funding-grants/hugging-face-community-gpu-grants.md)
  can cover upgraded hardware for a notable public project without a
  subscription.
- **Teaching a class?** [Hugging Face Classrooms](opportunities/educators.md#shelf-entry-hugging-face-classrooms)
  groups students' models, datasets and demos in a shared workspace. Its
  classroom collaboration does not remove the hardware and account limits
  described here.
- Spaces on free hardware sleep: "On free hardware, your Space will 'go
  to sleep' and stop executing after a period of time if unused." The
  [GPU upgrades page](https://huggingface.co/docs/hub/spaces-gpus) puts
  that period at 48 hours of inactivity on the default CPU Basic hardware
  (checked 2026-10-22). It restarts on the next visit, so budget for a
  cold start when you demo.

## Good to know

- Public Spaces expose their full source code. Private Spaces are
  available on free accounts; only **Protected** visibility (private
  source code, with the running app public at its embed URL or custom
  domain) is part of paid plans (checked 2026-10-22).
- A brand-new account's only free route is a static Space for its
  first 30 days — plan demo timing around that if a deadline matters.
- For plain websites without any ML component,
  [GitHub Pages](./github-pages.md) or
  [Cloudflare Pages](./cloudflare-pages.md) are simpler and less
  restricted.

## Related

- [ZeroGPU access](opportunities/cloud-compute/index.md#shelf-entry-hugging-face-zerogpu)
  — the canonical shared-GPU card keeps user quotas separate from Space
  hosting eligibility.
- [Hugging Face community GPU grants](opportunities/funding-grants/hugging-face-community-gpu-grants.md)
- [Kaggle Notebooks](opportunities/cloud-compute/kaggle-notebooks.md) —
  free GPU time for training rather than serving.
- [Hosting & deployment overview](./index.md)
