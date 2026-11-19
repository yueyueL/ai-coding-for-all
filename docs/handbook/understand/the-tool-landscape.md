---
title: The tool landscape
sidebar_position: 3
description: A mental model for AI coding interfaces and autonomy — what changes as a tool receives more context and permission, and what never stops needing verification.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, tools]
---

There are many AI coding products, but their interaction patterns repeat.
Once you recognize the pattern, a new product name becomes easier to place:
what context can it see, where does it run, and what can it change? This
chapter teaches that mental model. The canonical, field-wide inventory is the
**[Landscape](/landscape)**; it is where product coverage, typed official links,
and check dates live. Every tool can make mistakes, so in every pattern you
stay the one who checks the work.

## Chatbots in the browser

A chat page where you type questions and paste code you are allowed to share.
It needs no coding tool installation and can work on a phone — start from the
[phone route](start-here/paths/limited-device.md#phone-lane) if that is your
device. This is where most people should start because it teaches the core
skill of describing a problem clearly. Account, region, data use, and free
access vary; compare the dated [chat-assistant entries](tools/chat-assistants/index.md).

## Personal bots that keep working between conversations

Some assistants have a continuing workspace, memory, a browser and access to
apps you connect. They can prepare research, create small tools and carry on
with background work. [Muse (personal agent)](/landscape?q=Muse#landscape-entry-muse)
and [Grok Bot](/landscape?q=Grok%20Bot#landscape-entry-grok-bot) are examples;
they have separate entries from Muse Code, Grok chat and Grok Build.

The [personal-bot guide](tools/personal-assistants/index.md) compares this
shape with chat and coding agents. Begin with
[one checkable task](tutorials/projects/give-a-personal-bot-a-checkable-task.md):
supplied project notes in, a draft checklist out. Persistent app sessions and
scheduled work need their own review and a way to stop them.

## Autocomplete inside your editor

An editor is the program you write code in, like VS Code. Autocomplete
assistants sit inside it and suggest the next few lines as you type — you
accept, edit, or ignore each suggestion.
[GitHub Copilot](tools/editors/github-copilot.md) is one example. This
category fits people who already write some code and want suggestions
they can accept or reject, rather than a tool changing the project by
itself. Check the entry for current access.

## AI-first editors

Whole editors rebuilt around AI include Cursor and Devin Desktop (the editor
formerly called Windsurf). The AI
can see your whole project and edit many files
at once, which feels powerful. Be honest with yourself about cost: these
products change quickly. Compare their dated
[editor entries](tools/editors/index.md) instead of relying on a feature
or price mentioned in a general handbook chapter.

## Open-source agents in your editor

A coding agent is an AI that works in steps on its own: reading files,
editing them, asking before it acts —
[Understanding coding agents](../grow/understanding-agents.md) explains
the machinery. [Cline](tools/editors/cline.md) is one example that lets
you connect a model separately. "Open source" describes the agent
software; the model behind it may still have a price, usage limit,
licence, or hardware cost. Treat those as two separate choices.

## Terminal agents

The [terminal](start-here/glossary.md#terminal-command-line) is the text window where you type commands to your computer.
Terminal agents such as [Claude Code](tools/terminal-agents/claude-code.md) live there,
and can run commands, not just write code: installing things, running
tests, and reacting to failures. This extra power makes permissions and
[Git](start-here/glossary.md#git) habits as important as model quality. The
[terminal-agents overview](tools/terminal-agents/index.md) tracks current
access paths; always check what the agent can run and what its model bills
before you connect it to a real project.

## Cloud agents that hand back a pull request

The agents above run where you are — in your editor or terminal, with you
watching each step. There is a second place agents run: on a provider's
computers, on their own time. You hand one a task or an issue in plain
language; a hosted agent then works in a sandboxed copy of your project
and comes back with a **[pull request](start-here/glossary.md#pull-request-pr)** — a proposed set of changes for
you to review, not code already applied. GitHub's
[Copilot cloud agent](/landscape?q=GitHub%20Copilot%20cloud%20agent#landscape-entry-copilot-cloud-agent),
OpenAI's [Codex](tools/terminal-agents/openai-codex.md) cloud tasks, and
Google's [Jules](tools/terminal-agents/jules.md) work this way. Because you
did not watch the work happen, reviewing the diff *is* the whole
interface — the same [read-the-diff habit](handbook/practice/verify-everything.md)
matters even more here. [Understanding coding agents](handbook/grow/understanding-agents.md)
covers both speeds; compare current cloud-agent products and access in the
dated [coding agents chooser](tools/terminal-agents/index.md).

## Builders in the browser

Websites where you describe an app in plain language and get a working
app back, hosted for you. No editor, no setup. Great for a quick
prototype or a personal tool; limiting when you outgrow what the builder
allows. Before choosing one, check export options, hosting limits, data
handling, and what stops working if you stop paying. Current routes live
under [app builders](tools/app-builders/index.md).

## Local models

Tools like [Ollama](tools/local-models/ollama.md) run a model on your own
computer instead of sending each prompt to a hosted model. That can help
with offline work and data control, but it is not automatically zero-cost
or private: hardware, electricity, licences, downloads, logging, and any
connected tools still matter. Model size and speed must fit your device.
Use the [local-model entries](tools/local-models/index.md) for current
requirements rather than a universal RAM rule.

## Notebooks and access to compute

A notebook is a document that mixes text with runnable code.
Hosted notebook services run code on a provider's computers, which can make
learning possible on a less powerful device. The notebook is a tool; a free
quota, student credit, or sponsored allocation is an opportunity for access.
Sessions, storage, accelerators, accounts, and no-cost quotas change. Compare
the dated [cloud-compute opportunities](opportunities/cloud-compute/index.md)
and use the [Landscape](/landscape) for the wider field.

## Tools that check the work

The patterns above help *produce* code. This family inspects it — and its value
grows as other tools produce more output, because additional code creates
additional checking work. Several different jobs hide under one heading, and
they are not interchangeable:

- **AI code review** reads a pull request and comments on what looks
  wrong, the way a reviewer would. Useful as a second pair of eyes and a
  prompt for your own reading; it is another language model, so it
  misses things and invents things, and it does not know your project's
  intent. [Using AI in code review](skills/ai-assisted-code-review.md)
  covers where it helps a team and where it misleads one.
- **Static analysis and security scanning** runs fixed rules over your
  code — no model, no guessing — and flags patterns known to be
  dangerous. Deterministic, and it finds a different class of problem
  than an AI reviewer does.
- **Dependency and secret scanning** checks what you installed against
  published advisories, and checks whether a key ended up in your
  history. This is the shelf that catches the AI-specific failure of a
  confidently suggested package that should never have been installed;
  the habit behind it is
  [dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md).
- **Accessibility and test generation** check whether real people can
  use the thing, and whether the behavior you claim is actually pinned
  down by a test.
- **Evals and observability** answer a different question again — not
  "is this code wrong?" but "does the model-backed feature still
  behave?" Task suites, repeated trials, graders, and traces, for
  software whose output changes when the model does. The dated routes
  are on the [AI evals & observability shelf](tools/evals-observability/index.md).

Several of these are free for public repositories or run locally with no
account at all, which makes this the cheapest category to adopt. Current
routes, free tiers, and what each tool actually checks live in the dated
[review, test and security entries](tools/quality/index.md). A neighbouring
job is understanding a codebase you did not write — packing it for a chat
assistant, giving an agent current docs, or changing it in one reviewable
sweep — and it has [its own guide](tools/codebase/index.md). One caution
carries across all five: a clean report means nothing matched the rules
that exist, not that the code is correct — the same reason the rest of
this site keeps saying [verify everything](handbook/practice/verify-everything.md).

## MCP servers and registries

A chat, editor, or agent only sees what you paste or what it can already
reach. An **[MCP](start-here/glossary.md#mcp-model-context-protocol) server** is extra software you plug in so that same
assistant can use a new ability — a browser, a [repository](start-here/glossary.md#repository-repo), a memory file —
through one protocol. A **registry** lists those servers. This is not a
new setting on the autonomy dial: it is how the settings you already use
grow extra hands. Support and configuration differ by client. Dated
routes live in the
[MCP servers and registries guide](tools/mcp-servers/index.md). Treat
every server as software with real permissions — run the
[prompt-injection check](handbook/practice/security-basics-for-ai-coding.md#the-three-ingredients-that-make-an-agent-dangerous)
before you connect one. The hands-on start is
[MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md),
which builds a tiny server yourself and scopes live-client wiring out on
purpose.

## One dial behind the categories

Strip away the branding and many production-oriented categories differ in
**how much autonomy you hand the tool per task**: autocomplete suggests
a line, chat drafts a file you paste, an in-editor agent changes files
with your approval, a terminal agent also runs commands, a cloud agent
goes off and returns a finished pull request, a builder ships the whole
app. More autonomy means less checking per step for you — and more
trust required. Treat it as a dial you set for each task, not a ladder
to climb once: the same developer uses autocomplete for delicate code,
chat for explanations, and an agent for routine chores, all in one day.
Whatever the setting, the checking work never disappears; it just moves
— from each line to each diff to each finished result.

Checking tools do not sit on that dial. They apply to the output of every
production pattern, and the further you turn the dial toward autonomy, the
more systematic your checking needs to become.

MCP servers also sit off the dial. They give whichever setting you are on
extra reach without being a seventh production pattern.

```mermaid
flowchart LR
accTitle: The autonomy dial, with what you check at each setting
accDescr: Six settings in order of how much autonomy you hand the tool per task. Autocomplete suggests a line, and you check that line. Chat drafts a file you paste, and you check the file. An in-editor agent changes files with your approval, and you check each diff. A terminal agent also runs commands, and you check the command log. A cloud agent returns a finished pull request, and you check the whole PR. A builder ships the whole app, and you check the whole app. Checking tools such as tests, review and scanners sit below the dial and apply at every setting; the further right the dial, the more systematic they must become. It is a dial you set per task, not a ladder you climb once.
    A["Autocomplete"] --> B["Chat"] --> C["In-editor<br/>agent"] --> D["Terminal<br/>agent"] --> E["Cloud<br/>agent"] --> F["App<br/>builder"]
    A -.- a2["you check:<br/>a line"]
    B -.- b2["you check:<br/>a file"]
    C -.- c2["you check:<br/>each diff"]
    D -.- d2["you check:<br/>the command log"]
    E -.- e2["you check:<br/>the whole PR"]
    F -.- f2["you check:<br/>the whole app"]
```

The arrows read left to right, but you will move both ways along them in a
single day — that is what makes it a dial and not a ladder.

## How to choose

You do not need to pick the "best" category. You need the one that fits
your device, your budget, and what you want to build this month. Our
[AI coding tools](../../tools/index.md) page applies that model to the
guides on this site. It is not a second copy of the eleven headings above: it keeps
twelve guides because some patterns share a guide (the three editor
patterns; terminal agents and cloud pull-request agents), because
checking work is split across
[review, test and security](../../tools/quality/index.md) and
[evals](../../tools/evals-observability/index.md), and because two jobs sit
beside every pattern rather than on the dial:
[understanding a codebase](../../tools/codebase/index.md) and
[working by voice, screen reader or switch](../../tools/accessible-input/index.md). Notebooks live with
[cloud-compute opportunities](../../opportunities/cloud-compute/index.md),
where the scarce thing is a quota. Hosting and backend appear on that
page as infrastructure a first project needs, not as kinds of AI
coding tool. MCP servers get a matching guide because they are how those
other kinds grow extra abilities, not a new setting on the dial. Use the
[Landscape](/landscape) when you need the complete field rather than a
starting route. Start free, and upgrade only when you hit a limit you
can name.

## Go deeper

These explanations add perspectives on how the interaction patterns work.
They are learning resources, not the source of current product prices or
availability; use each product's dated Landscape card for those facts:

- **[The difference between coding agent and agent mode in GitHub Copilot](https://github.blog/developer-skills/github/less-todo-more-done-the-difference-between-coding-agent-and-agent-mode-in-github-copilot/)** — Andrea Griffiths (GitHub Blog). A beginner-friendly official walkthrough of autocomplete, chat, in-editor agents, and cloud agents, with plain analogies for when to use each.
- **[Here's how I use LLMs to help me write code](https://simonwillison.net/2025/Mar/11/using-llms-for-code/)** — Simon Willison. Shows what each kind of tool is actually good for — research, production code, quick exploration — with honest notes on where they fail.
- **[2025: The Year in LLMs](https://simonwillison.net/2025/Dec/31/the-year-in-llms/)** — Simon Willison. An annual review covering coding agents, CLI tools, and reasoning models.
- **[The ai-assisted-programming archive](https://simonwillison.net/tags/ai-assisted-programming/)** — Simon Willison. An archive of articles about AI-assisted programming tools and techniques.

The last three come from one blog. If you want to keep reading it,
[Simon Willison's Weblog](learn/media/simon-willison-weblog.md) says how to
follow it without checking daily and how to weigh one practitioner's voice.

**Next in the handbook:** [The AI-assisted development lifecycle](handbook/understand/the-ai-assisted-development-lifecycle.md)
