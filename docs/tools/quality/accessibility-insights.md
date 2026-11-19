---
title: Accessibility Insights
sidebar_position: 6
description: Microsoft's free open-source browser and Windows tools for finding and understanding accessibility problems before release.
level: intermediate
language: English
cost: free
access: Install the free web extension for Chrome or Edge, or the Windows app, from the official downloads page — it is free and open source, with no account and no paid tier. Start with the FastPass automated checks, then work through the guided manual assessment.
source: "https://accessibilityinsights.io/downloads/"
format: interactive
made_by: product-company
tags: [intermediate, free, tools, accessibility, interactive, by-product-company]
maturity: established
last_checked: "2026-09-20"
---

Accessibility Insights helps developers find and fix accessibility barriers in
websites and Windows applications. The web extension combines fast automated
checks with guided manual assessment, so it teaches more than a pass-or-fail
score.

## Why it's here

It is a practical next step after learning accessibility basics: a free,
open-source tool from Microsoft that finds real barriers — headings, tab order,
alt text, contrast — and explains them, so it teaches while it checks.
Microsoft's
[engineering guidance](https://microsoft.github.io/code-with-engineering-playbook/non-functional-requirements/accessibility/)
explains the kinds of issues it can expose.

## How to access it

1. Install from the
   [official downloads page](https://accessibilityinsights.io/downloads/) — the
   web extension for Chrome or Edge, or the Windows app. It is free and open
   source, with no account and no paid tier.
2. For a website, run **FastPass** for the fast automated checks, then fix the
   reported failures.
3. Work through the guided manual assessment for the checks automation cannot
   make.

## Free and affordable access

- The tools are free and open source, with no account and no paid tier —
  install only from the official downloads page or its linked browser stores.
  The downloads page's own heading is "Free and open source. Solve accessibility
  issues before they reach your customers." (checked 2026-09-20); it advertises
  no plan, no sign-in, and nothing to buy.
- The web extension runs on Chrome and Edge across Windows, macOS, and Linux; a
  separate app checks Windows desktop applications.

## Good to know

- The official FAQ says full assessment cannot be completely automated because
  many tests require human judgment.
- Web scan data is generally stored locally in the browser; anonymous
  telemetry is optional and can be disabled.
- A clean automated scan does not prove WCAG conformance. Test with a keyboard,
  zoom/reflow, and disabled users as well.

## Lower-risk starter configuration

- Install only from the official downloads page or its linked browser stores —
  nowhere else.
- Run FastPass on one page first, fix what it flags, then move to the guided
  assessment; automated checks are only the start.
- If you would rather send nothing at all, turn off the optional telemetry in
  settings before you scan.

## Related

- Category overview: [Review, test & secure code](tools/quality/index.md)
- Handbook: [Verify everything](handbook/practice/verify-everything.md)
- Skill: [Accessibility](skills/accessibility.md)
- Look up a failed criterion: [W3C accessibility resources (WAI)](learn/documentation/w3c-wai-accessibility.md) —
  the WCAG quick reference says what each success criterion requires, and the
  introduction is the accessibility basics this tool assumes.
- Budget: [understand free-tier and billing limits](/docs/handbook/practice/what-ai-coding-costs#stay-free)
