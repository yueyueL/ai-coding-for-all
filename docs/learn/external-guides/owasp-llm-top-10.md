---
title: OWASP Top 10 for LLM Applications (2026 edition)
sidebar_position: 9
description: OWASP's free list of ten security-risk categories for LLM applications, with examples and mitigations.
level: advanced
language: English (2026 edition); the 2025 edition also has ten translated PDFs
cost: free
access: "Read the 2026 overview and download its 122-page PDF without signup (download checked 2026-09-23); the 2025 risk pages and translated PDFs remain public."
source: "https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/"
tags: [advanced, free, guides, tools, retrieval, reading, by-nonprofit]
format: reading
made_by: nonprofit
maturity: established
last_checked: "2026-09-23"
---

The OWASP Top 10 for LLM Applications is a community-built starting point for
the biggest security risks in software built on large language models. The
2026 edition adds updated rankings, broader threat coverage, attack scenarios,
mitigations, and mappings to NIST, MITRE ATLAS, CWE, and OWASP's separate
Agentic Applications Top 10. It is maintained by the OWASP nonprofit's Gen AI
Security Project.

## Why it's here

If you build anything on top of an LLM — a chatbot, an agent, a coding
tool — these are the failure modes attackers try first. This is the
reference security teams and employers expect working developers to know.
The landing page is public, and the 2026 PDF itself states a CC BY-SA 4.0
licence.

## Good to know

- OWASP published the 2026 edition on 3 August 2026. On 2026-09-23 its
  Download button returned the full 122-page PDF without signup; the PDF's
  title page still reads "[Publication date to be set]". An earlier check on
  2026-08-08 had found the download redirecting to a no-access page.
- Ten translated PDFs remain available for the 2025 edition (Spanish,
  Portuguese, Hindi, Simplified and Traditional Chinese, Japanese, Korean,
  German, Russian, and Greek). No equivalent 2026 translation set was listed
  at this check.
- It assumes you already develop LLM applications. If you are new to AI
  tools, start with the newcomer course guides and come back to
  this once you are building things.
- The project's free [learning library](https://genai.owasp.org/learning-video/)
  adds recorded training, webinars, CTF demonstrations, and a seven-part
  agentic-security workshop. It needs no account or payment, but is English-only
  and mixes structured lessons with lower-signal meeting recordings; despite
  the page mentioning certifications, none was listed when checked.
- Anyone may contribute to GenAI Security Project assets without OWASP
  membership or a separate contributor agreement. Significant contributions
  may receive published credit, but the work is unpaid and the contribution
  grants OWASP an enduring right to distribute it; confirm that an employer's
  IP terms allow this before contributing.
- [Local OWASP chapters](https://owasp.org/chapters/) run free talks, training,
  and networking open to members and non-members. The directory listed 329
  chapters at this check, but volunteer-run activity varies and many chapter
  pages have no current Meetup link.
- Low-cost event routes have included the free virtual 25th Anniversary
  Conference (held 22 September 2026) and the free browser-based FinBot Agentic
  AI CTF; the CTF was not re-checked on 2026-09-23. Flagship Global AppSec
  events are paid; membership may discount them, but OWASP does not publish the
  discount amount on the event page.
- The project's two publicly listed remote leadership roles are unpaid
  marketing/events volunteer posts requiring about 5–10 hours weekly and a CV
  plus LinkedIn profile. Both date from February 2025, so confirm that they are
  still recruiting before investing in an application.

**Last tested:** re-verified 2026-09-23. The 2026 landing page is public and
dated 3 August, its Download button returns the 122-page PDF, and the PDF's
licence page states Creative Commons Attribution-ShareAlike 4.0. The chapter
count and volunteer roles above were last checked on 2026-08-08.

## Related

- [Security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) — the skill this
  reference feeds.
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md) —
  the beginner-level chapter to start from before this list.
- [Retrieval and grounded generation](learn/retrieval-and-grounded-generation.md)
  — an executable route into the source, access, poisoning, and
  cross-context boundaries behind LLM08.
- [Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
  — one harmless prompt-injection case you run offline, with a plain
  statement of what passing it does not prove.
- [PortSwigger Web Security Academy](learn/practice-platforms/portswigger-web-security-academy.md)
  — its Web LLM attacks topic is where this list stops being a ranking and
  becomes labs you run against a deliberately vulnerable application. Knowing
  the category is not the same as having made the attack work once.
- [Promptfoo](tools/evals-observability/promptfoo.md),
  [garak](/landscape?q=garak#landscape-entry-garak) and
  [PyRIT](/landscape?q=PyRIT#landscape-entry-pyrit) — for turning single
  cases into a repeatable red-team run against your own application or
  model; test only systems you are authorized to test.
- [Application guardrails](/landscape#tools-ai-application-safety-guardrails)
  — guardrail frameworks, safety classifiers and privacy filters that sit
  around a model at run time.
  [NVIDIA NeMo Guardrails](/landscape?q=NVIDIA%20NeMo%20Guardrails#landscape-entry-nemo-guardrails)
  puts programmable checks on inputs, outputs, retrieval and tool calls;
  [LlamaFirewall](/landscape?q=LlamaFirewall#landscape-entry-llamafirewall)
  adds prompt-injection, agent-alignment and code scanners for agents. A
  filter lowers exposure; it does not replace narrowing what the model is
  allowed to do.
