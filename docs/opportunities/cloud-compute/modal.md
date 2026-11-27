---
title: Modal
sidebar_position: 19
description: "Serverless CPU and GPU compute with a $0 Starter base plan and $30 in monthly credits; a payment method is required and usage beyond credits is charged automatically."
level: intermediate
language: English
language_codes: [en]
cost: free-tier
cost_source: "https://modal.com/pricing"
access: "Create a Modal workspace, put a payment method on file, install and authenticate the client, and run supported workloads. Credits offset usage but do not establish a hard spending cap."
homepage: "https://modal.com/"
source: "https://modal.com/pricing"
tags: [intermediate, free-tier, credits, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "No complete public country list is published. Service, hardware and legal availability vary, and selecting a compute region is a separately priced platform feature."
access_region_source: "https://modal.com/pricing"
access_status: open
access_account: free
access_audience: [anyone]
access_account_source: "https://modal.com/docs/guide/billing"
last_checked: "2026-11-28"
---

Modal is a hosted serverless compute platform. You write Python, declare the
functions or containers to run, and Modal provisions CPU or GPU resources on
demand. It also offers training, inference, notebooks, batch jobs, storage and
isolated Sandboxes. These are metered cloud services, not local compute.

## Why it's here

The current [pricing page](https://modal.com/pricing) lists the Starter plan at
**$0 + compute per month** and includes **$30 in monthly credits**. Starter also
lists 3 workspace seats, 250 containers, 10-GPU concurrency, 200 deployed apps,
5 deployed cron jobs and one-day log retention.

That recurring balance can fund short CPU or GPU jobs, but it is not unlimited
free compute, cash, reserved hardware or a guaranteed amount of training. The
workload has to fit both the credit and the current resource and concurrency
limits. The credit does not cover Modal's Model APIs, which are billed per
token: the pricing FAQ says "Token usage is always billed, starting from your
first request", a change that took effect on September 1, 2026 (checked
2026-11-28).

## Account, payment and automatic charges

Modal's current [billing documentation](https://modal.com/docs/guide/billing)
is explicit: **a payment method must be on file to use Modal**.

Billing works as follows:

- workspaces are billed monthly;
- credits are deducted from usage before the remaining amount is charged;
- Modal automatically charges the workspace for usage and any plan fee at the
  end of the billing cycle; and
- Modal can also make incremental automatic charges during a cycle after
  usage crosses its billing thresholds.

Workspace and environment budgets are available, but a displayed credit or
budget should not be treated as proof that a job cannot create a charge. Check
the current budget behavior and set conservative limits before running a GPU,
autoscaling endpoint, scheduled job or untrusted workload.

The public pricing page describes the Starter allowance as monthly. It does
not state a rollover rule on the checked page, so do not plan around saved
unused credits without confirming that in the dashboard or current terms.

## How to access it

1. Create a workspace at [modal.com](https://modal.com) and add the required
   payment method.
2. Install and authenticate the Modal client.
3. Start with a small CPU function and inspect the usage dashboard.
4. Set workspace or environment budgets before selecting a GPU or increasing
   concurrency.
5. Stop, scale down or remove scheduled work you no longer need.

The account, payment method, code, data rights, secrets, workload authorization
and spend controls are the user's responsibility. The Starter credit does not
include another cloud provider, a local machine, a model licence or permission
to process data you do not control.

## What is metered

The pricing page publishes resource rates per second. CPU, memory, GPUs,
storage and selected networking or execution options can all contribute to
cost. Modal also lists surcharges for features such as region selection and
non-preemptible execution.

Capacity is not an entitlement. A 10-GPU concurrency limit says how many GPU
containers the plan may run concurrently; it does not reserve ten GPUs, promise
a specific accelerator at a specific time, or establish that a $30 balance can
pay for a ten-GPU job of any duration.

The separate [Modal Sandboxes](https://modal.com/docs/guide/sandboxes) product
uses its own CPU and memory rates and executes arbitrary or agent-generated
code in hosted isolated containers. Treat its network, secret, dependency,
persistence and output handling as a security boundary, not merely a billing
choice.

## Data, retention and security boundaries

Modal's current [security and privacy
guide](https://modal.com/docs/guide/security) says user data is encrypted in
transit and at rest and that compute jobs use gVisor isolation. It also states
a shared-responsibility model: users remain responsible for backups, recovery,
availability and appropriate security controls.

Retention differs by product and plan:

- Function inputs and outputs can be stored encrypted for up to 7 days.
- Server and Modal Inference endpoint request and response payloads are
  proxied to the user's container rather than stored as payloads by Modal.
- App and container logs are retained for 1 day on Starter and 30 days on
  Team, with Enterprise behavior governed separately.
- Volume and image files persist until the user deletes them.
- Function and Server memory snapshots are retained for 30 days after
  creation and Sandbox memory snapshots for 7 days; Sandbox filesystem and
  directory snapshots are retained for 30 days (filesystem snapshots are
  configurable).
- App, Function and container metadata can remain for the lifetime of the
  account.

An inference endpoint's zero-payload-retention statement does not apply to
Function calls, logs, volumes, snapshots, metadata, support exchanges or an
external service called by the workload. Likewise, gVisor and SOC 2 do not
certify user code, dependencies, generated commands or data handling.

## Separate credit programs

Modal currently publishes separate reviewed programs for
[startups](https://modal.com/startups) and
[academics](https://modal.com/academics). The academic page advertises up to
$10,000 in credits; the startup program uses funding-stage rules and a
one-time grant. Applying does not guarantee acceptance, the maximum award or
hardware capacity. The rendered public pages do not disclose every grant's
expiry or reinstatement terms, and the normal payment-method requirement still
applies to use of the platform.

## Related

- Overview: [Cloud & compute](opportunities/cloud-compute/index.md)
- Hosted code execution: [Modal Sandboxes](https://modal.com/docs/guide/sandboxes)
- Spending controls: [Modal billing and budgets](https://modal.com/docs/guide/billing)
