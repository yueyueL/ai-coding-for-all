---
title: How AI helps you build software
sidebar_position: 1
description: The concrete picture of building with an AI assistant, one small example from first request to working page.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

Here is the whole idea in one sentence: you describe what you want in
your own words, and an AI assistant writes the code, answers your
questions, helps you fix errors, and takes over repetitive chores. You
do not need to memorize a programming language first. You need to know
what you want to build, and you need to check the result.

This chapter is the long answer, shown working on one example. The short
answer, with the words *prompt* and *hallucination* defined as they come up,
is [What is AI for software development?](start-here/what-is-ai-for-software-development.md)
in Start here.

## One small example, start to finish

Say you want a simple page to track your spending. You open a free AI
chatbot and type: "Make me a web page where I can enter an amount and a
category, and it shows my total spending for the month."

The assistant replies with code — the written instructions a computer
follows — and tells you to save it as a file ending in `.html` and open
it in your browser. (If you have never done that, the step-by-step guide
[save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md)
covers phones and computers.) You do. A form appears. You type in a few
expenses.

Then something breaks: the total shows `NaN` instead of a number. You
do not need to know what that means. You copy the strange result — or
the error message, the computer's note about what went wrong — after removing
any secrets or personal information, and paste it back into the chat: "I entered 250 and the total says NaN." The
assistant explains that the code read your entry as text instead of a
number, and gives you a corrected version. You replace the old code,
reload, and it works.

That loop — describe, receive, run, hit a problem, paste it back, get a
fix — is what building with AI feels like day to day. Nobody, including
professionals, gets it right on the first try. The loop is the method.
For a guided first session like this, see
[Your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md).

## The autonomy dial

AI coding help comes in three levels.

**Autocomplete** finishes lines as you type inside a code editor, like
predictive text for code. [GitHub Copilot](tools/editors/github-copilot.md)
is a well-known example — check its entry for how to access it, including
the free tier and the student route.

**Chat** is the conversation from the example above: you ask in plain
language, it answers with code and explanations. Free chatbots in your
browser are the easiest starting point.

**Agents** go further. A [coding agent](start-here/glossary.md#agent) is an AI that does not just
suggest — it edits your files and runs commands on your computer,
showing you each step and asking permission.
[Cline](tools/editors/cline.md) is a free, open-source example, and
[Understanding coding agents](../grow/understanding-agents.md) explains
how they work. Agents are powerful, which is exactly why you review what
they do.

Start with chat. Then choose per task: suggestions for lines, chat for advice,
an agent for verifiable chores. The same dial continues in
[The tool landscape](./the-tool-landscape.md), where those three settings
open into six and checking tools sit beside the dial rather than on it.

## Why this lowers the barrier

Three walls used to keep people out of software. Language: you had to
learn strict, unforgiving syntax before building anything — now you can
start in plain English, and often in your own language. Cost: real help
meant courses or a mentor — now capable chatbots have free versions.
Credentials: paths into tech assumed a degree — an AI assistant never
asks for one, and never thinks your question is too basic.

## What it does not remove

The assistant cannot know what you actually want, whether the result is
right for the people using it, or when its own answer is wrong — and it
is wrong regularly, sometimes confidently. Deciding, judging, and
double-checking stay with you. That is not a burden; it is the part
that makes the thing yours. So ask "explain what this code does, line
by line" as often as you ask for code. Understanding is what turns a
lucky result into a skill —
[Do I need to know how to code?](../../start-here/do-i-need-to-know-how-to-code.md)
goes deeper on this.

## Go deeper

These are the best free next steps we know — each one checked and genuinely free:

- **[Deep Dive into LLMs like ChatGPT](https://www.youtube.com/watch?v=7xTGNNLPyMI)** — Andrej Karpathy's current long-form, general-audience route through the under-the-hood fundamentals of language models.
- **[\[1hr Talk\] Intro to Large Language Models](https://www.youtube.com/watch?v=zjkBMFhNj_g)** — his shorter 2023 overview of what these models are, how they are trained, and where their limits appear.
- **[Here's how I use LLMs to help me write code](https://simonwillison.net/2025/Mar/11/using-llms-for-code/)** — [Simon Willison](learn/media/simon-willison-weblog.md). A veteran developer walks through his day-to-day AI workflow in plain language, so you learn realistic expectations and the habit of testing what the AI produces.
- **[Software Is Changing (Again)](https://www.youtube.com/watch?v=LCEmiRjPEtQ)** — Andrej Karpathy. The widely shared talk on why plain English is becoming a way to program computers — the big-picture "why this matters" behind this whole handbook.
- **[Generative AI for Beginners](https://github.com/microsoft/generative-ai-for-beginners)** — Microsoft. A free 21-lesson course that takes you from "what is generative AI" through prompting to building simple AI apps, translated into 50+ languages.

## Choose your next step

- **Computer lane:** [Run and change a small program](tutorials/basics/run-and-change-a-small-program.md)
  to make files, folders, running, and the terminal concrete before an AI
  tool starts editing them.
- **Phone/browser lane:** follow the [phone route](start-here/paths/limited-device.md#phone-lane),
  start with [Read your first error message](tutorials/basics/read-your-first-error-message.md),
  and keep the computer exercise banked until you have access.
