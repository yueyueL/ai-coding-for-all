---
title: Google TPU Research Cloud (TRC)
sidebar_position: 17
description: "Application-based temporary Cloud TPU quota for research; the live form is currently oversubscribed and other Google Cloud services remain billable."
level: advanced
language: English
cost: free
cost_source: "https://sites.research.google/trc/faq/"
access: "Sign in to the linked Google Form and describe your project, timeline, and publication plan. The form currently says TRC is oversubscribed and accepts interest only for potential future placement; approval and timing are not guaranteed. Accepted participants receive temporary Cloud TPU quota at no charge, but VM, storage, and other Google Cloud services remain billable."
source: "https://sites.research.google/trc/about/"
tags: [advanced, free, research, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Global interest form; TPU deployment is zone-limited"
access_region_source: "https://docs.cloud.google.com/tpu/docs/regions-zones"
access_status: check
access_account: application
access_account_source: "https://forms.gle/uwWjUewyxZ5okL3W7"
last_checked: "2026-11-11"
---

Google Research's TPU Research Cloud gives accepted machine-learning
researchers temporary Cloud TPU quota on a Google Cloud project at no charge.
Google says the wider TRC cluster contains more than 1,000 TPU devices and
supports TensorFlow, PyTorch, Julia, and JAX. It does not publish the quota
size, TPU generation, award duration, or renewal rule for an individual
participant.

**Availability check (verified 2026-11-11).** The expression-of-interest form
is live, but it says the program is currently oversubscribed and asks people to
register only for potential future placement. Treat the form as an interest
list, not as immediate access or a promised review timeline.

## Why it's here

TRC is an application route to research compute rather than a general free
cloud tier. Accepted participants can use TPU capacity for work that would
otherwise be difficult to run, while agreeing to share the resulting research
publicly and give Google detailed feedback.

## How to apply

1. Sign in to the [official interest form](https://forms.gle/uwWjUewyxZ5okL3W7).
2. Provide your name, affiliation, role, country, and a project description
   that includes timelines and publication plans where applicable.
3. Wait for Google to contact you if placement becomes possible. The FAQ says
   approved applicants are invited on a rolling basis, but the current form
   makes no response or placement promise.
4. If invited, accept the program terms and attach the temporary quota to the
   relevant Google Cloud project.

The FAQ says anyone may express interest and the form does not require a
university affiliation or student status. That does not guarantee acceptance
or availability in every jurisdiction.

## Costs and account boundaries

- The awarded **Cloud TPU quota is free**. Compute Engine VMs that drive the
  TPUs, Cloud Storage, and other Google Cloud services are not included.
- Standard Cloud TPU setup requires a Google Cloud project with billing
  enabled, the Compute Engine API, and suitable project and service-account
  roles. Billing can belong to an institution, so confirm the project's funding
  and administration route with your organization.
- TPU hardware is available only in listed Google Cloud zones, and larger
  configurations can have limited capacity. An applicant's country is not a
  promise of a nearby zone or a particular TPU type.
- TRC quota is not compatible with CMLE, CAIP, or Vertex-based workflows; the
  official FAQ directs participants to Compute Engine tutorials instead.

## Participant commitments

Participants are expected to share TRC-supported work through peer-reviewed
publications, open-source code, blog posts, or another public route; provide
detailed program and platform feedback; follow Google's AI Principles; and
accept Google's terms and privacy handling. This is not a cash grant,
credential, fellowship, employment route, or staffed mentoring program.

## Related

- [Cloud & compute overview](opportunities/cloud-compute/index.md)
- [Google Colab](opportunities/cloud-compute/google-colab.md) — the separate,
  immediate browser-notebook route whose free capacity is limited and not
  guaranteed.
- [Hugging Face community GPU grants](./hugging-face-community-gpu-grants.md) —
  a separate application route for public demo hosting.
