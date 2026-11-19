---
title: Microsoft MCP for Beginners
sidebar_position: 41
description: Microsoft's free, open-source curriculum on the Model Context Protocol, with cross-language code samples and a hands-on lab path.
level: intermediate
language: English source; machine-translated into 50+ languages by a GitHub Action, including Spanish, Hindi, Chinese, Arabic and Portuguese; code samples in C#/.NET, Java, JavaScript, TypeScript, Rust, and Python
language_codes: [en, ar, bn, es, fr, hi, id, ja, ko, pt-BR, pt-PT, sw, tr, ur, vi, zh-Hans, zh-Hant]
cost: free
access: "Read the whole curriculum on GitHub with no account. To run the labs you fork and clone the repository and use the sample code in whichever language you prefer; some later modules use cloud services, so check each module's requirements first."
source: "https://github.com/microsoft/mcp-for-beginners"
format: reading
made_by: product-company
tags: [intermediate, free, courses, by-product-company, reading]
maturity: established
last_checked: "2026-09-20"
---

MCP for Beginners is an official Microsoft open-source curriculum on GitHub
that, in its own words, "introduces the fundamentals of Model Context
Protocol (MCP) through real-world, cross-language examples in .NET, Java,
TypeScript, JavaScript, Rust and Python." You can read all of it in a
browser with no account.

## Why it's here

MCP is the protocol that lets AI assistants and agents connect to your
tools and data, and it has become foundational to agent-era workflows.
This is the deepest free, cross-language treatment of it from a major
institution: about 12 modules plus a 13-lab hands-on path, MIT-licensed,
carrying you from fundamentals through security, OAuth2 authentication,
and production deployment.

## Good to know

- It is more production-oriented than a first course — expect real code
  in a language you already know rather than a gentle no-code tour. If MCP
  itself is new to you, start with the hub's own small lab below.
- Reading is completely free with no account. Running the labs means
  cloning the repo; some later modules deploy to cloud services (for
  example Azure Container Apps), which can require an account — check the
  module before you start.
- A protocol connects an agent to real tools, so the security modules are
  not optional reading. Pair them with the hub's
  [security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) skill.
- **It has caught up with the current specification.** Checked 2026-09-20: the
  curriculum's README now states "The current protocol revision is **MCP
  Specification 2026-07-28**" and adds a version note that it "teaches the
  current `2026-07-28` concepts, including stateless requests, the Extensions
  framework, and the deprecation of Roots, Sampling, and Logging." It is honest
  about the gap that remains — "Some hands-on examples remain explicitly
  versioned to `2025-11-25` while SDK support catches up" — so if a code sample
  looks older than the text around it, check that detail against the
  [specification itself](https://modelcontextprotocol.io/specification/latest)
  before you copy it.

## Related

- Overview: [AI-assisted development](learn/courses/ai-assisted-development/index.md)
- Understand the idea first: [understanding agents](handbook/grow/understanding-agents.md)
- Try it hands-on here: [connect a tool with MCP](tutorials/projects/connect-a-tool-with-mcp.md)
- The sibling course: [Microsoft AI Agents for Beginners](learn/courses/ai-assisted-development/microsoft-ai-agents-for-beginners.md)
