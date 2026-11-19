---
title: OpenAI Cookbook
sidebar_position: 15
description: "OpenAI API and GPT examples and guides with public MIT-licensed code; reading is free, while running notebooks needs model access and compute."
level: intermediate
language: English
cost: free
cost_note: "Free to read. API calls and hosted services follow account billing or credit limits; local open-weight examples require suitable hardware."
access: "Read the public Cookbook or repository without an account. API examples need an OpenAI account, API key and usable credits/billing; some examples instead run open-weight models locally. Review the chosen notebook and current account limits before running it."
source: https://github.com/openai/openai-cookbook
tags: [intermediate, free, guides, prompting, reading, by-product-company]
format: reading
made_by: product-company
maturity: established
last_checked: "2026-11-11"
---

The Cookbook is OpenAI's official collection of worked examples and
guides for its API — mostly runnable Python notebooks covering
prompting patterns, tool use, retrieval, evaluation, and agent
workflows, maintained actively and MIT-licensed.

## Why it's here

The external-guides shelf should carry more than one frontier lab's
practice. Like [Anthropic's tutorial](./anthropic-prompt-engineering-tutorial.md),
this is vendor-written and vendor-specific, but the patterns — show
examples, structure output, evaluate results — transfer to any tool,
and reading the notebooks costs nothing.

## How to get it affordably

- **Read free:** every notebook renders on cookbook.openai.com and
  GitHub without an account. Most of the value — the patterns and the
  reasoning — is in the prose and code you can read.
- **Run selectively:** API examples need an account, key and usable billing
  or credits. Check your account limits and the services used by the chosen
  notebook before running it. Other providers have their own
  [API access routes](opportunities/model-apis/index.md); adapting an example
  may require code and model changes.
- **Use the text export:** every entry has a plain-Markdown twin, and the
  [single-file export](https://developers.openai.com/cookbook/llms-full.txt)
  packages the collection as roughly 4 MB of text. This is much lighter than
  rendered pages on a metered connection.
- **Run gpt-oss locally:** the Cookbook now includes guides for
  [Ollama](tools/local-models/ollama.md),
  [LM Studio](tools/local-models/lm-studio.md), vLLM, and Transformers. Compatible local hardware lets you run those
  open-weight examples without an OpenAI account or API bill; the hardware and
  electricity are still your responsibility.

## Good to know

- Examples are OpenAI-specific; expect small code changes when adapting
  them to other providers.
- It assumes working Python and comfort with notebooks.
- Check dates on individual notebooks — a large, fast-moving collection
  always has some older corners.
- OpenAI API access is restricted to its published supported-country list.
  Reading the public Cookbook remains available without an API account, but a
  reader outside a supported territory cannot follow the API route. Recheck
  the live list because it carries no visible update date.
- Separate current support programs include
  [Codex for Students](opportunities/students/openai-codex-for-students.md),
  [Codex for Open Source](opportunities/funding-grants/openai-codex-for-open-source.md),
  [Codex Ambassadors](opportunities/fellowships-mentorships/openai-codex-ambassadors.md),
  and [hackathon support](opportunities/competitions-hackathons/openai-hackathon-support.md).
  These are selective or eligibility-gated benefits, not part of ordinary
  Cookbook access.

**Last tested:** links and structure re-verified 2026-08-05 — the repository is
public and MIT-licensed, still renders at cookbook.openai.com, and still says
"To run these examples, you'll need an OpenAI account and associated API key".
The notebooks were not re-run. Access wording was corrected on 2026-11-02:
the [billing guide](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing)
distinguishes purchased and free credits; the local examples have separate
hardware requirements. Confirm current account access and pricing before running code.

## Related

- [Free model APIs & trial credit](opportunities/model-apis/index.md) — compare
  current account, credit and eligibility conditions.
- [Anthropic's prompt engineering tutorial](./anthropic-prompt-engineering-tutorial.md) —
  the structured-course counterpart.
- [Prompting and context](skills/prompting-and-context.md#advanced-context) —
  the tool-neutral chapter these patterns plug into.
