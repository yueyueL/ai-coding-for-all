---
title: Google Colab
sidebar_position: 2
description: Free browser-based Python notebooks with free (if limited) GPU access — no installation and no powerful computer needed.
level: newcomer
language: English (UI localized in several languages)
cost: free-tier
cost_source: "https://research.google.com/colaboratory/faq.html"
access: Open colab.research.google.com in any browser, sign in with a free Google account, and create or open a notebook. To request a GPU, use Runtime > Change runtime type; free-tier availability varies and is not guaranteed.
source: "https://colab.research.google.com/"
tags: [newcomer, free-tier, tools, low-bandwidth, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "No country list is published for free use; Google AI plan benefits for Colab apply only in countries where Colab offers its paid option"
access_region_source: "https://research.google.com/colaboratory/faq.html"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://colab.research.google.com/"
last_checked: "2026-11-28"
---

Google Colab gives you Jupyter notebooks — interactive pages that mix code,
text, and results — running Python in your browser on Google's servers.
There is nothing to install, and you can request a free GPU, so a cheap
laptop is enough for real machine learning exercises.

## Why it's here

Colab removes the hardware barrier. The code runs on Google's machines,
not yours, which also helps on slow connections — only the notebook text
travels over your link. It is the zero-install entry point that many intro
courses assume, so learning it early pays off.

## How to get it affordably

- Sign in with a free Google account and open a notebook — that's it.
- To get a GPU, choose Runtime > Change runtime type and select GPU.
- Paid tiers buy more and faster compute but are entirely optional for
  learning; per the FAQ, "Colab Pro, Pro+, and Pay As You Go offer you
  increased compute availability based on your compute unit balance."

## Good to know

- **Free GPU access is restricted and never guaranteed**, in Google's own
  words: "In the version of Colab that is free of charge, access to expensive
  resources like GPUs is heavily restricted," and Colab works "by not providing
  guaranteed or unlimited resources."
- **Don't plan around a specific GPU.** The
  [official FAQ](https://research.google.com/colaboratory/faq.html) says only
  that "The types of GPUs and TPUs that are available in Colab vary over time."
  It names no model for the free tier, so neither do we.
- **Session length, per the FAQ:** "In the version of Colab that is free of
  charge notebooks can run for at most 12 hours, depending on availability and
  your usage patterns." Idle notebooks are cut sooner — "Runtimes will time out
  if you are idle." Save your work as you go rather than trusting a long run.
- The limits themselves are deliberately unpublished: "Colab does not publish
  these limits, in part because they can vary over time."
- A Google account is required.
- The checked official FAQ confirms a free-of-charge tier. Account and quota
  conditions can still change, so verify them before relying on Colab for a deadline.
