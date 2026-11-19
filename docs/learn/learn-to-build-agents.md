---
title: "Learn to build coding agents"
sidebar_position: 16
description: "One ordered route from using agents to building them — the hub's own labs first, then the free courses and references that take it as far as you want."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-07-27"
---

Building an agent means writing the loop that chooses tools, runs them,
and checks what happened. This route starts with small local labs, then
connects them to courses, frameworks, and evaluation methods already in
the catalogue.

## Choose your starting point

- **I want to use an agent, not build one:** start with
  [Understanding coding agents](handbook/grow/understanding-agents.md#start-with-one-small-task)
  and its practice route. You can stop there; no framework is required.
- **I can change a small web page and want to see how an agent works:**
  start with the
  [tiny-agent lab](tutorials/projects/build-a-tiny-agent.md) at rung 3 below. Its
  fake model needs no account, API key, or paid service. If running code
  is new to you, first do
  [Change code you didn't write](tutorials/basics/change-code-you-didnt-write.md).
- **I already built the loop:** continue with the MCP and evaluation labs,
  then choose one real-model course. Use the
  [language routes](#if-you-write-java-kotlin-go-c-ruby-php-or-rust) if
  Python or JavaScript is not your usual language.

**Plan for the first lab:** the tiny agent takes 60–90 minutes and works
as a web page. Use a computer with a text editor and browser to assemble it;
the resulting page also fits a phone preview. The MCP lab takes 45–60 minutes on
a computer with Node.js. Both are **experimental**: the tiny-agent lab
has maintainer tests but no recorded device walkthrough, and the MCP lab
has verified message exchanges but no live-assistant UI walkthrough.
Their status notes name those limits before the steps.

Reading a course for free does not always mean its model calls are free.
Check the course entry's access and runtime-cost notes before supplying
an API key or payment details.

## The route, in order

1. **The mental model:**
   [Understanding coding agents](handbook/grow/understanding-agents.md) —
   loop, tools, permissions, context.
2. **Use one with discipline:**
   [Steer a coding agent](tutorials/projects/steer-a-coding-agent-through-a-small-change.md),
   then the [brownfield lab](tutorials/projects/agent-practice-on-existing-code.md),
   with the [working-with-agents skill](handbook/grow/understanding-agents.md#manage-one-safely)
   as your checklist.
3. **Build one from nothing:**
   [Build a tiny agent — and attack it](tutorials/projects/build-a-tiny-agent.md) —
   the whole machine in ~100 typed lines with a fake model, including a
   [prompt injection](start-here/glossary.md#prompt-injection) you run
   against yourself and fix twice.
4. **Reach a tool that lives outside the agent:**
   [MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md) —
   the protocol real agents use for that. You write the server side in one
   file of plain Node, with no SDK and no model, and drive it by hand with
   the messages a client sends. You play the part step 3's loop played,
   calling a tool that now runs as its own program.
5. **Evaluate the tiny agent:**
   [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) — turn one
   watched success into ten tasks, separate goal from scope, repeat trials,
   and catch a broken grader.
6. **Build one with a real model:**
   [Hugging Face AI Agents course](learn/courses/ai-assisted-development/hugging-face-ai-agents-course.md)
   is free to study, with a free certificate. Its entry explains the
   Python prerequisite and the difference between paid hosted inference
   and a local-model route; choose that route before running the
   notebooks. Then explore
   [OpenHands](tools/terminal-agents/openhands.md) — the open-source
   reference agent whose source you can now actually read, because
   step 3 taught you its shape. The platform is MIT-licensed with one
   exception the entry records: its `enterprise/` directory carries a
   different license.
7. **The serious discipline:**
   [The Vibe Coding Guide](/landscape?q=The%20Vibe%20Coding%20Guide#landscape-entry-vibe-coding-guide)
   for agent workflows at professional scale. Use
   [Demystifying evals for AI agents](learn/external-guides/anthropic-evals-for-ai-agents.md)
   for the method, then compare
   [AI evals & observability tools](tools/evals-observability/index.md) only
   when your one-file suite needs real-provider runs, traces, or regression
   gates. Finish with
   [security basics](handbook/practice/security-basics-for-ai-coding.md)
   and the [OWASP LLM Top 10](learn/external-guides/owasp-llm-top-10.md)
   for the threat model.

## If you prefer a Chinese, code-first course

[Deep Agents 实战](learn/courses/index.md#shelf-entry-datawhale-deep-agents-in-action)
connects the loop to LangChain and LangGraph. Read the saved notebook output
first, then use its **Python 3.12** environment for the minimal template and
chapters 1–2. Default **offline** mode scripts the model's replies while
real tools and assertions run; it needs no model key. It checks the mechanism,
not a live model's judgment. Continue to live models or search only after
checking the selected chapter's provider, service and cost requirements.

## When you want university depth

After the labs and a first course, compare these advanced routes. Their
dated cards separate public materials from enrolled-student services and
the cost of running assignments:

- [CMU 11-768: AI Agents](learn/university-ai-coding-courses.md#shelf-entry-cmu-11-768-ai-agents)
  connects agent harnesses, evaluation and training. Check the prior
  language-model training experience it expects before starting.
- [Stanford CS329Z: Engineering AI Agents](learn/university-ai-coding-courses.md#shelf-entry-stanford-cs329z-engineering-ai-agents)
  connects tool-using systems to data, evaluation and safety. Its public
  assignment distinguishes deterministic checks from paid live-model runs.

The checked public pages do not announce a self-study certificate or
academic-credit route; campus enrollment and grading are separate.
Use each card's prerequisites and runtime notes to decide
whether the course fits; do not add an API key just to browse the slides.

<details>
<summary>Try Stanford's retrieval component without a model key</summary>

For **Problem 3 (BM25 keyword retrieval)**, skip the `.env`/API-key step in the
assignment's general setup. This component makes no model calls. Use a computer,
Python 3.11 or newer and the
[official starter's `uv` setup](https://github.com/cs329z/assignment1-harness).
Installing dependencies needs a connection; the component itself runs offline
with its bundled data.

1. From the cloned repository, unpack and verify the archive:
   `uv run python data/download.py`.
2. Read section 4.3 of the
   [handout](https://github.com/cs329z/assignment1-harness/blob/main/cs329z_assignment1_harness.pdf)
   and the two BM25 adapter contracts. Run
   `uv run pytest tests/test_bm25.py -k toy --maxfail=1`.
   The untouched starter's `NotImplementedError` is expected. Implement the
   adapters yourself, following the
   [course collaboration rules](https://cs329z.stanford.edu/logistics.html).
3. Check the component with `uv run pytest tests/test_bm25.py`, then inspect
   retrieval with `uv run python -m cs329z_hw1.show bm25 "larchfield audit" --k 3`.

Explain which results answer the query and which merely share a word. Passing
these checks covers retrieval, not the complete agent assignment. Model-backed
pipelines and live tests retain separate access and costs.

Official sources and this component route checked **20 October 2026**.

</details>

The [project studios guide](handbook/grow/project-studios.md) offers longer
project ideas when you are ready to combine these skills.

## If you write Java, Kotlin, Go, C#, Ruby, PHP or Rust

Every rung above lands on Python or JavaScript, and that is a fact about how
this material is written rather than about what is possible. The route is the
same; only the tools change. All of this is already in the catalogue.

**Go.** The build-it-yourself rung is unusually good here — the two best
worked examples on this whole site are in Go.
[How to Build an Agent](/landscape?q=How%20to%20Build%20an%20Agent#landscape-entry-ampcode-how-to-build-an-agent) walks a
working agent in about four hundred lines, and
[Build Your Own Coding Agent](/landscape?q=Build%20Your%20Own%20Coding%20Agent#landscape-entry-ghuntley-build-your-own-coding-agent)
is a six-stage workshop from a chat loop through file, shell, editing and
code-search tools. When you want a framework afterwards,
[Google's Agent Development Kit](/landscape?q=Agent%20Development%20Kit#landscape-entry-google-adk) and
[Genkit](/landscape?q=Genkit#landscape-entry-genkit) both ship Go SDKs, and Genkit's local developer
UI for running and tracing a flow is the closest thing to the notebook
experience the Python rungs assume. [Eino](/landscape?q=Eino#landscape-entry-eino) is the
Go-native option if you would rather not reach for a port of a Python
framework — it is written for Go's type system rather than around it.

**JVM.** Start from [LangChain4j](/landscape?q=LangChain4j#landscape-entry-langchain4j) or
[Spring AI](/landscape?q=Spring%20AI#landscape-entry-spring-ai) — the second is the natural choice if the
application is already a Spring Boot service, and its evaluator runs inside an
ordinary JUnit test, which makes the evaluation rung above concrete rather than
aspirational. The Agent Development Kit covers Java and Kotlin too, and
[Koog](/landscape?q=Koog#landscape-entry-koog) is the Kotlin-native one, built on coroutines and
targeting Kotlin Multiplatform rather than the JVM alone. When the
problem is genuinely a planning problem rather than a chain,
[Embabel](/landscape?q=Embabel#landscape-entry-embabel) is the one JVM framework that derives the flow
from a planner instead of asking you to write it. If you would rather follow
a course than a framework's documentation, the
[Quarkus LangChain4j Workshop](/landscape?q=Quarkus%20LangChain4j%20Workshop#landscape-entry-quarkus-langchain4j-workshop)
builds one support chatbot step by step, from a first model call through
RAG, guardrails and MCP to multi-agent workflows, and keeps each step's
finished code in the repository to check against. It needs your own OpenAI
key unless an event hands one out.

**C# and .NET.** Microsoft's
[Generative AI for Beginners .NET](/landscape?q=Generative%20AI%20for%20Beginners%20.NET#landscape-entry-microsoft-generative-ai-for-beginners-dotnet)
is written for C# developers: five lessons, each with a 5–10 minute video,
from chat, embeddings and RAG to agents on
[Microsoft Agent Framework](/landscape?q=Microsoft%20Agent%20Framework#landscape-entry-microsoft-agent-framework)
and MCP. Its Azure samples bill per token after any free credit, and
Ollama or Foundry Local is the route that keeps the model on your machine.

**Ruby, PHP and Rust.** [RubyLLM](/landscape?q=RubyLLM#landscape-entry-rubyllm)
gives Ruby and Rails one API across 19 providers, with tools that call your
Ruby methods, reusable agents and human approval of tool calls; version 2.0
(September 2026) left its 1.x documentation online for older code. For PHP,
the [Laravel AI SDK](/landscape?q=Laravel%20AI%20SDK#landscape-entry-laravel-ai-sdk)
reached 1.0 on 23 September 2026, needs PHP 8.3 and Laravel 12 or 13, and
has conversation memory, human approval of tool calls and testing fakes built
in.
[Rig](/landscape?q=Rig#landscape-entry-rig-rust) is the Rust library, one
interface over 20-plus providers and 10-plus vector stores; it is still before
1.0 and warns of breaking changes, so pin its version.

Two honest notes. A JVM, Go, .NET, Ruby, PHP or Rust reader has fewer tutorials to choose from
than a Python one, and that is a real cost, not a thing to talk around. And the lab
habit below matters more, not less, when the framework is doing more for you.

## Keep the lab habit

At every rung, the tiny-agent lab's lesson holds: an agent is a model,
a loop, tools, and boundaries — and safety needs the boundaries *and*
the model discipline. When a framework obscures that, rebuild the
mental picture from your 100 lines.
