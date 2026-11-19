---
title: Hugging Face Community GPU Grants
sidebar_position: 15
description: "Not money: Hugging Face may upgrade a public demo (a Space) you have already built to GPU hardware at no cost. Ask from the Space's settings; Hugging Face chooses which Spaces get it."
level: advanced
language: English
cost: free
access: "Build a public Space first, then request a community GPU grant from its Settings tab; approval is discretionary. IMPORTANT change: creating a Gradio or Docker Space now needs a paid plan (PRO for a personal account) — the free routes are a static Space, or up to 2 Gradio Spaces on ZeroGPU for a free personal account in good standing. Billing setup is otherwise required for dedicated upgraded hardware."
source: "https://huggingface.co/docs/hub/en/spaces-gpus"
tags: [advanced, free, credits, tools, community, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Global"
access_status: open
access_account: application
last_checked: "2026-10-22"
---

Hugging Face Spaces runs public demos, and CPU Basic hardware has no hourly
cost. When a working demo genuinely needs more compute, its owner can request a
community GPU grant: "Do you have an awesome Space but need help covering the
GPU hardware upgrade costs? We love helping out those with an innovative Space
so please feel free to apply for a community GPU grant and see if yours makes
the cut!" (checked 2026-10-22)

**Read this before you plan around it (verified 2026-10-22).** The prerequisite
is no longer free for every Space type. The
[Spaces overview](https://huggingface.co/docs/hub/en/spaces-overview) warns:
"Static Spaces are free for everyone. Gradio and Docker Spaces run on compute
and require a paid plan to create: PRO for personal accounts, Team or
Enterprise for organizations. Free personal accounts in good standing can still
host up to 2 Gradio Spaces running on ZeroGPU." So the free routes to having a
live demo are a static Space, or up to two Gradio Spaces on ZeroGPU — and a
grant request starts from a Space you already have.

## Why it's here

GPU hosting is one of the biggest cost walls between a good idea and a public
demo people can actually try. A grant can remove that wall after you have built
something concrete enough to evaluate. It is an application, not a standing
free tier, so plan a version that still works on basic CPU hardware or can be
paused if the grant ends.

## Good to know

- Apply from your Space's settings: build the public Space first, then use the
  grant link in the Settings tab (the docs place the application "in your Space
  hardware repo settings in the lower left corner under 'sleep time
  settings'") (checked 2026-10-22).
- Grants are discretionary and competitive — not every request is
  approved.
- The official page does not promise an award size, hardware type, review
  time, or duration. Do not design a deadline around an unapproved request
  (checked 2026-10-22).
- Without a grant, dedicated upgraded hardware requires billing setup and is
  billed by the minute while the Space is starting or running. A Space on free
  hardware "will go to sleep if inactive for more than a set time (currently,
  48 hours)" and restarts when someone visits (checked 2026-10-22).
- Check the official hardware page again before applying; availability and
  prices can change.

## Related

- [Scholarships, grants & funding overview](opportunities/funding-grants/index.md)
- [Hugging Face Spaces](tools/hosting-deployment/hugging-face-spaces.md) —
  the Space you build first, before requesting a grant.
- [DigitalOcean Open Source Credits](opportunities/funding-grants/digitalocean-open-source-credits.md) —
  a historical compute-credit route whose intake is currently unavailable.
