---
title: Where your code goes
sidebar_position: 6
description: What happens to code you paste into an AI tool — servers, storage, training — and how to check before you share anything sensitive.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

When you paste code into an AI tool, it leaves your machine. That is not a scandal — it is how these tools work. But most people never think about where the code goes next, and that is worth five minutes of your attention.

```mermaid
flowchart TD
accTitle: Where code you paste into an AI tool goes
accDescr: Before anything is sent, remove what is on your never-paste list, which is secrets such as API keys and passwords, other people's personal data, and confidential work or school code. Then the first question is whether you run a local model. If yes, inference stays on your computer, though local software can still store prompts and logs on your own disk. If no, your code always travels to the provider's servers to generate the answer. From the servers it may go to storage, where retention varies by tool and plan, and sometimes on to training data, which varies most and is where the opt-out setting applies. Separately, an agent with web access can forward parts of your conversation onward to the tools and websites it calls, which is the arrow most people miss.
    You["Your code"] --> NP["Remove the never-paste list:<br/>secrets · other people's data ·<br/>confidential work"]
    NP --> L{"Local model?"}
    L -->|Yes| D["Stays on your computer<br/>(prompts and logs may still<br/>be stored on your own disk)"]
    L -->|No| S["Provider's servers —<br/>every time, to generate<br/>the answer"]
    S --> St["Storage<br/>(how long: varies by<br/>tool and plan)"]
    St -.->|"sometimes — the<br/>opt-out applies here"| T["Training data"]
    S -.->|"agents forward context"| W["Tools and websites<br/>the agent calls"]
```

## The three destinations

Code you send to an AI tool can end up in three places:

1. **The provider's servers, to generate the answer.** This happens every time, unless you run a local model. The model that writes your reply does not live on your laptop; your code travels to it.
2. **Storage.** Many providers keep your conversations for some period — for abuse detection, for your own chat history, or for support. How long, and who can see them, differs by tool and by plan.
3. **Training data, sometimes.** Some tools use what you type to improve future models. Others promise they never do. This is the destination people worry about most, and the one that varies most.

As a rough pattern, free consumer tiers are more likely to use your inputs for training than paid API or enterprise tiers — providers often treat "you pay" as "we don't train on you." But it is only a pattern, not a rule, and policies change. Check the entry for your specific tool rather than trusting the pattern.

## What this means in practice

A few habits cover most of the risk:

- **Keep a never-paste list.** Secrets — API keys, passwords, access tokens (the credentials programs use to log in). Other people's personal data — names, emails, records. Code your school or employer treats as confidential. None of these belong in a chat, ever, on any plan. Once sent, you cannot take them back.
- **Find the training opt-out on day one.** Many tools have a setting that says something like "do not use my data to improve the model." Whether it starts on or off differs by tool and by plan. Find it before you paste anything you would mind a model learning from.
- **Know about temporary modes.** Many chat tools offer a temporary or incognito mode that skips history. Whether it also skips training is a per-tool question — check before you rely on it. Useful when you must discuss something you would rather not have stored — though the code still travels to the servers to be answered.
- **Remember that agents forward your context.** An AI agent with web access or other tools does not just receive your code — it can *send* parts of your conversation to every tool and website it calls. When an agent searches the web for you, your question — and sometimes your code — is sent along with the search.

## When code must stay private

Sometimes the code should not leave the machine at all.

- **A downloaded model in a local-only runtime** can keep inference on your
  computer. But “supports local models” is not enough: some runners also offer
  cloud models, web search, extensions, or telemetry. Choose an explicitly
  local model, disable cloud features when the runner supports that control,
  and do not expose its local API. Local software can still store prompts and
  logs on your disk. See [local models](tools/local-models/index.md).
- **Employers and universities may have rules.** Some organizations forbid pasting work code into AI tools; others provide an approved tool. The safe move is to ask before you paste, not after — [is using AI allowed at my school?](start-here/is-using-ai-allowed-at-my-school.md) covers how to find out.

## How to check a specific tool

Where it matters — especially the [model APIs](opportunities/model-apis/index.md) and [tools](tools/index.md) catalogs — our entries record what we found about two questions: does this tool train on your inputs, and how long does it keep them? We check these when we write each entry — but policies change, so the provider's official privacy page is always the source of truth. If our entry and the official page disagree, trust the official page, and [tell us](start-here/how-we-verify.md).

## Go deeper

- [Safety before starting](start-here/safety-before-starting.md) — the newcomer safety basics, before your first paste.
- [Security basics for AI-assisted coding](handbook/practice/security-basics-for-ai-coding.md) — the habits for working safely once you are coding daily.

**Recommended next reading:** [Vibe coding: what it is, when it works, when it bites](./vibe-coding.md)

**Next in the handbook:** [What AI coding costs](handbook/practice/what-ai-coding-costs.md) — the money side, once you know where your code goes.
