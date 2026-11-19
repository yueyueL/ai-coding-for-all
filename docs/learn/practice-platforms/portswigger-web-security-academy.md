---
title: PortSwigger Web Security Academy
sidebar_position: 12
description: "The Burp Suite makers' web-security training center; its learning paths and browser labs are free, while the optional certification exam is paid."
level: advanced
language: English
cost: free
access: "Create a free account at portswigger.net/web-security and work through the learning paths; every lab runs in the browser at no cost. The optional Burp Suite Certified Practitioner exam is the only paid surface ($99 per attempt, plus it requires a paid Burp Suite Professional subscription) — ignore it and everything is free."
source: "https://portswigger.net/web-security"
tags: [advanced, free, practice, guides, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
last_checked: "2026-09-20"
---

The training arm of the company behind Burp Suite, and the standard
free reference for learning how web applications actually get
attacked: SQL injection, cross-site scripting, authentication flaws,
and — directly relevant here — the request-smuggling and injection
patterns that AI-built apps ship when nobody checks. The site's own
words, unchanged at our 2026-09-20 check: "The Web Security Academy is a
free online training center for web application security," and you can
"access everything (for free) and track your progress by creating an
account."

## Why it's here

When your AI-assisted project [goes public](tutorials/share/publish-with-github-pages.md)
and starts taking user input, the [OWASP reading](learn/external-guides/owasp-llm-top-10.md)
tells you what can go wrong — this is where you *practice* it, in
legal, purpose-built labs. It is the serious next step after the
[beginner CTF routes](learn/practice-platforms/picoctf-cylab-academy.md),
aimed at people heading toward pentesting, bug bounties, or just
shipping web apps they can defend.

## Good to know

- Web-security-specific and assumes web fundamentals — this is an
  advanced destination, not a first stop.
- The learning content and labs are free and unlimited; a free account
  is needed to launch labs and track progress.
- The certification is paid: "Get Burp Suite Certified for $99" (checked
  2026-09-20). It buys one attempt — "If you wish to retake the exam, you
  will need to purchase another exam and begin the process again" — and
  lasts "five years" ("Once acquired, your certification will last for five
  years"). It **also** requires a paid Burp Suite Professional subscription:
  "you'll also need access to an active subscription of Burp Suite
  Professional to be able to take the exam." A real cost, clearly optional —
  the free practice exam and all prep material cost nothing.
- Labs need a login each session; no offline mode.
- Beside the classic web material there is a **Web LLM attacks** topic
  (checked 2026-09-20) covering prompt injection, detecting LLM
  vulnerabilities, exploiting LLM APIs, functions and plugins, indirect
  prompt injection and training-data poisoning — the hands-on counterpart to
  the [OWASP LLM Top 10](learn/external-guides/owasp-llm-top-10.md) reading,
  with its own labs in the same browser.

## Related

- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md) —
  the defender's checklist these labs make concrete.
- [Gitleaks](tools/quality/gitleaks.md) — catch leaked secrets before
  an attacker practices on *you*.
