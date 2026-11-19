---
title: Oracle Cloud Free Tier
sidebar_position: 7
description: "Oracle Cloud's 'Always Free' VM and storage allowances plus a $300 trial — signup requires identity and billing verification."
level: intermediate
language: English
cost: free-tier
access: "Sign up at oracle.com/cloud/free for Always Free resources (Oracle's docs say these offers never expire) plus a one-time US$300 trial credit valid for up to 30 days. Oracle says most users need a mobile phone number and a credit card to create the account, and that the card is not charged unless you upgrade."
source: "https://www.oracle.com/cloud/free/"
tags: [intermediate, free-tier, credits, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Regions where commercial Oracle Cloud Infrastructure is available; the US$300 credit is limited to select countries"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-09-20"
---

Oracle Cloud Free Tier is an entry point to Oracle Cloud Infrastructure that
combines **Always Free** services (which never expire) with a one-time $300
trial credit. It is notable for a genuinely generous always-free compute
allowance.

## Why it's here

Among cloud free tiers, Oracle's Always Free compute is unusually generous —
enough to run real always-on VMs, a small database, and storage at no ongoing
cost. That is valuable for learners who want a persistent server to practice
on without a monthly bill.

## How to get it

1. Sign up at [oracle.com/cloud/free](https://www.oracle.com/cloud/free/).
2. Provide an email, a phone number (SMS verification), and an accepted
   payment method for identity verification.
3. Use the Always Free resources indefinitely, and the US$300 trial credits on
   paid services for up to 30 days.

## Free and affordable access

- **Always Free** — offers that "never expire," per Oracle's
  [Free Tier docs](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm):
  Arm-based (Ampere A1) compute drawn from a monthly pool of **1,500 OCPU hours
  and 9,000 GB hours** — "For Always Free tenancies, this is equivalent to 2
  OCPUs and 12 GB of memory," per Oracle's docs. Plus up to **two AMD micro
  VMs** (VM.Standard.E2.1.Micro: "1/8th of an OCPU" and "Memory: 1 GB" each),
  **200 GB** of total Block Volume storage with five volume backups, **20 GB**
  of Object Storage, and **two** Always Free autonomous databases (Oracle now
  calls them Autonomous AI Databases). Every number here was re-read on the
  [Always Free docs](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
  (checked 2026-09-20); confirm them there before you plan around them.
- **US$300 trial**: one-time credits — "The Free Trial provides you with $300
  of cloud credits that are valid for up to 30 days," per the Free Tier docs —
  ending when the credit or the 30 days runs out, whichever comes first.

## Good to know

- **A phone number and a card are required at signup.** The Free Tier docs say
  "most users need a mobile phone number and a credit card to create an
  account," and that "Your credit card will not be charged unless you upgrade
  your account" — expect a temporary authorization hold rather than a charge.
  If you want simpler account setup, prefer
  [Kaggle](opportunities/cloud-compute/kaggle-notebooks.md) or
  [Google Colab](opportunities/cloud-compute/google-colab.md).
- **The credit is not available everywhere:** "The US$300 cloud credit is
  available in select countries." Free Tier itself follows "all regions where
  commercial Oracle Cloud Infrastructure service is available." (Both quotes
  come from oracle.com's own Free Tier pages, last verified 2026-07-25 — the
  2026-09-20 re-check covered the documentation site only.)
- **Don't park a dormant account.** Oracle allows one free account per person
  and warns that "Accounts left idle for 30 days or more may be deemed
  abandoned and become eligible for suspension or termination." (Last verified
  2026-07-25.)
- **The Arm (A1) capacity is often unavailable** in popular home regions —
  new accounts frequently hit "Out of capacity" when trying to launch an A1
  instance, sometimes for a while. Your home region is fixed at signup and
  cannot be changed later, so this can be a real blocker.
- **Idle Always Free instances can be reclaimed.** Oracle may reclaim a
  compute instance that stays idle over a 7-day window (roughly under 20% CPU,
  network, and — for A1 — memory use). Keep a genuinely-used workload on it,
  or expect it to be stopped.
- After the trial ends, paid resources you created are reclaimed unless you
  upgrade; Always Free resources continue.
- Set billing alerts before using any trial credit.

## Related

- Overview: [Cloud & compute](opportunities/cloud-compute/index.md)
- Free notebook alternatives:
  [Kaggle](opportunities/cloud-compute/kaggle-notebooks.md) ·
  [Google Colab](opportunities/cloud-compute/google-colab.md)
