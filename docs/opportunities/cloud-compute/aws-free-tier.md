---
title: AWS Free Tier
sidebar_position: 17
description: "AWS's six-month Free plan for new customers includes starter credits, and most sign-ups need no payment method; some account actions automatically upgrade it to paid billing."
level: intermediate
language: English and AWS-localized editions
cost: free-tier
access: "Eligible new customers choose the Free plan at account creation. It provides $100 in credits immediately and opportunities to earn up to $100 more, and closes after six months or when credits run out. AWS says most new customers can sign up without a payment method, but it may ask for one to verify your identity."
source: "https://aws.amazon.com/free/"
tags: [intermediate, free-tier, credits, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_region: "Availability varies across commercial AWS regions; separately operated sovereign regions are excluded"
access_status: open
access_account: free
access_audience: [anyone]
last_checked: "2026-08-10"
---

AWS Free Tier now gives eligible new customers a protected six-month Free
plan for selected AWS services. It is a promotional cloud-credit route, not
cash, a transferable balance, a guaranteed GPU, or unrestricted access to the
whole AWS catalog.

## What the current plan includes

- The [official Free Tier page](https://aws.amazon.com/free/) and
  [FAQ](https://aws.amazon.com/free/free-tier-faqs/) say the Free plan starts
  with $100 of credits and offers activities that can earn up to $100 more.
- AWS's FAQ says a payment method "isn't required to sign up for most new
  customers", though AWS may ask for one to verify your identity (checked
  2026-11-28). AWS says it does not charge usage while the account remains on
  the Free plan.
- The plan ends after six months or when its credits are exhausted, whichever
  happens first. Eligible services, quotas, credit-earning activities, and
  always-free limits remain service- and Region-specific.

## Billing and closure boundaries

The [AWS account-plan documentation](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)
is essential reading before creating resources:

- Some actions automatically convert the account to Paid, including joining
  AWS Organizations or Control Tower and certain partner, business, HIPAA, or
  training workflows. Ordinary paid billing then applies, and the account
  cannot return to the Free plan.
- When the Free plan closes, its resources become inaccessible. AWS says it
  retains the account content for 90 days; recovering it during that window
  requires upgrading to Paid. Content is then scheduled for deletion.
- Hardware, Savings Plans, Reserved Instances, certain Marketplace offers,
  and resources likely to consume credits rapidly are excluded from the Free
  plan. Paid-plan service overages and taxes are separate.

Accounts created before July 15, 2025 keep the legacy free-tier model rather
than this six-month plan. The current credit plan is available in commercial
AWS Regions except AWS GovCloud (US) and China Regions, according to the
[launch announcement](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan/).

## Before you start

Record the six-month closing date, monitor credits in Billing and Cost
Management, avoid any action that converts the account unless you intend to
pay, and remove unneeded resources. Do not use sensitive data in an experiment
unless you have reviewed the relevant service, security, retention, and
privacy terms.
