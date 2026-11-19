---
title: "Prompting basics: how to ask AI for code"
sidebar_position: 2
description: Five simple habits that turn vague AI answers into useful ones — with a worked example, drills, and a self-check.
level: newcomer
language: English
cost: free
tags: [newcomer, free, prompting, guides]
---

A [prompt](start-here/glossary.md#prompt) is just the message you send an
AI tool. Give it the facts it needs, a small goal, and a way to check the
result. You can practise those habits in any coding assistant; the model,
its available tools, and the difficulty of the task also affect the answer.

**Before you share code, files, logs, or errors, remove
[API keys](start-here/glossary.md#api-key), tokens,
passwords, personal data, private file paths, and confidential code. Use the
smallest safe example, not a private project.**

## The core moves

- **Give context.** Say what you are working on and what level you are
  at. Leave it out and the AI has to guess your level; "I'm learning
  Python" replaces that guess with a fact.
- **State the real goal.** Not the task you think the AI wants, the
  thing you actually need, with its constraints.
- **Paste the complete relevant error after redacting it.** Error text looks
  scary, but it is often the single most useful safe thing you can share:
  with it the AI can point at the problem, without it the AI can only guess.
- **Ask for explanation, not just code.** Add "explain each step so I
  can learn from it." You get code you understand, not code you paste.
- **Iterate.** Treat the first answer as a draft. Reply with "shorter,"
  "explain in plain words," or "that gave this new error: ..." instead
  of starting over.

One caution as you learn to give context: **relevant beats complete.**
Paste the safe part that matters — the failing function and the redacted
error — not your whole project. Extra code gives the AI more chances to focus
on the wrong thing. The [advanced context section](#advanced-context) below
goes deeper on this.

## Ask in your own language

Most AI chat tools understand many languages. If English slows you
down, describe what you want in the language you think in — a clear
request in your own words beats a stiff one in English.
Keep the technical parts (error messages, file names, code) exactly as
they appear, and if the answers seem weaker in your language, try a
mix: your language for the goal, English for the technical terms. It
also helps to state your level plainly and ask for exact steps: "I
can't code yet. Tell me which line to change, how to save it, and how
to see the result." Clarity is the skill here; English is not.

## Worked example

![A vague "It doesn't work" prompt makes the AI guess with a wrench; a code-and-error card lets it point to the problem: it can only fix what it can see.](/img/figures/prompting--what-it-can-see.webp)

**Before:** "Why doesn't my code work?"

**After:** use a real input and the result you observed. This example uses
whole numbers, so you can follow the check without learning about currency
rounding. Copy the request into a chat tool you already use, or read it and
predict the faulty line yourself. No Python installation is needed to read it.

```text
I'm learning Python. add_prices should add up the numbers
in a list. It returns 0 for [3, 5, 2], but I expect 10.
There is no error message: the result is wrong.

Code:
def add_prices(prices):
    total = 0
    for price in prices:
        total + price
    return total

Checks the fix must pass:
assert add_prices([3, 5, 2]) == 10
assert add_prices([7]) == 7
assert add_prices([]) == 0

Explain the faulty line in plain words, then make the
smallest fix. Keep the function name and use no libraries.
```

The second request supplies the code, observed result, expected result and
checks. A useful answer must account for those facts. Its confidence or
length does not tell you whether the fix works.

<details>
<summary>Check your prediction and try the fix</summary>

`total + price` calculates a value and discards it. Assigning the sum back
to `total` keeps it for the next turn through the loop. One small fix is
`total += price`.

If you already have Python 3, run this complete example. All three checks
must pass; the original function fails the first two. The empty-list check
protects a case where there is nothing to add.

```python
def add_prices(prices):
    total = 0
    for price in prices:
        total += price
    return total

assert add_prices([3, 5, 2]) == 10
assert add_prices([7]) == 7
assert add_prices([]) == 0
print("All three checks passed.")
```

For a browser exercise with no installation, try
[your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md).
It uses a tiny page whose button you can test yourself.

</details>

## Make the answer checkable \{#four-tricks-that-reliably-help\}

- **Name the mismatch.** Say what you expected and what happened. Paste the
  relevant redacted error when there is one; for a wrong result, provide the
  input and actual output.
- **Show the shape you need.** If you want a table, a function with a fixed
  name, or a short explanation, say so. Add an example when the shape is
  hard to describe.
- **Ask for an explanation you can use.** "Explain the faulty line and why
  this change fixes it" gives you something to compare with the code.
  You can ask for a second review, but verify its claims yourself: the same
  assistant can repeat its original mistake.
- **Decide how you will check it.** Include small examples, a test command,
  or an observable result before requesting a change. Run those checks
  yourself, or inspect an agent's actual test output, before accepting it.

You do not need a special phrase to learn from an answer. For example,
OpenAI's [reasoning-model guidance](https://developers.openai.com/api/docs/guides/reasoning-best-practices#how-to-prompt-reasoning-models-effectively)
says its reasoning models already reason internally; asking them to
"think step by step" is unnecessary. Anthropic's
[prompting overview](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview#before-prompt-engineering)
starts with a definition of success and a way to test it. These are provider
recommendations, checked 2026-10-20; use the guidance for the model you are
actually using.

## Practice

1. Take the last question you asked an AI (or a friend) about code or
   tech. Rewrite it with the five moves. Send both versions in two
   separate chats and compare the answers.

   Keep all four pieces — both questions and both answers — in one
   file. That pair is the smallest artifact this skill can produce, and
   unlike a self-assessment, someone else could look at it and tell
   whether you have the skill.

   <details>
   <summary>What you should have noticed</summary>

   Usually the rewritten version gets a specific answer where the
   original got a generic one. If both answers look the same, your
   original was already good, which is also worth knowing. Write one
   sentence under the pair naming what actually changed in the answer —
   if you cannot name it, the rewrite changed the wording rather than
   the request.

   </details>
2. Ask an AI to build something tiny — "a page that shows a random
   quote when tapped" — then improve the result with three follow-up
   messages, one change each.

   <details>
   <summary>What you should have noticed</summary>

   Each one-change message comes back checkable in seconds, which is
   the whole argument for small asks.

   </details>
3. Next time an answer confuses you, don't nod along. Reply "explain it
   like I'm new to this."

   <details>
   <summary>What you should have noticed</summary>

   The second explanation is usually the one you actually remember —
   the first was words, the second was understanding.

   </details>

## Advanced context

A prompt is the message you send. **Context** is everything the tool can use
while answering: that message, pasted code, attached files, project
instructions, and earlier conversation turns. Prompting gets attention;
context determines what facts are available.

Do not assume the model remembers your project, last session, or
other files. Some products carry a summary between conversations and some
editor tools can read workspace files, but neither replaces deliberately
supplying the current facts.
[Context windows](start-here/glossary.md#context-window) are finite; as
they fill, old details can be summarized, displaced, or ignored.

For work beyond a quick question, include five parts:

- **Goal:** what should exist when the work succeeds.
- **Setup:** language, framework, relevant versions, and your current state.
- **Constraints:** what must remain true or out of scope.
- **Evidence:** smallest safe code, complete relevant redacted error text, and
  what you already tried.
- **Verification:** the command, example, or observation that will decide
  whether the answer works.

For example, “Python 3, no external libraries; keep the function signature;
these three tests must pass” prevents several otherwise plausible wrong
directions. For a multi-file change, ask for a plan before edits. Reject a plan
you cannot restate.

### Give the tool standing instructions

If you repeatedly explain the project, its test command, or a forbidden
library, record those facts once. Coding agents support different project
instruction files and scopes—`AGENTS.md` is one convention—so check the
tool's official documentation and confirm the instructions were actually
read.

Keep standing instructions short and factual: what the project is, how to run
it and its tests, and durable boundaries. Never put passwords, API keys,
personal data, or confidential material in an instruction file that might be
committed, indexed, or shared.

### Refresh a stale context

After several turns, write a short recap: “We changed X, ruled out Y, and Z is
the remaining failure.” Paste only current code you are allowed to share, not
every abandoned version.
If replies circle, contradict earlier facts, or revive rejected approaches,
open a fresh conversation with:

1. what you are building;
2. where it stands now;
3. the next bounded goal;
4. the current relevant code and evidence.

A fresh context is not starting the engineering work over; your saved versions,
brief, and test results carry the state.

### Advanced references

- [Anthropic's prompt engineering tutorial](learn/external-guides/anthropic-prompt-engineering-tutorial.md)
  provides hands-on structure exercises.
- [Prompt Engineering Guide](learn/courses/ai-assisted-development/prompt-engineering-guide.md)
  is a longer free reference.
- Anthropic's [context-engineering guide](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
  covers long-running agents.
- OpenAI's [GPT-4.1 prompting guide](https://developers.openai.com/cookbook/examples/gpt4-1_prompting_guide)
  gives worked planning, tool-use, and long-context examples. It was written
  for GPT-4.1 in April 2025 and has not been rewritten for later models: the
  structure transfers, the model-specific advice may not.
- [Agentic Engineering Patterns](https://simonwillison.net/guides/agentic-engineering-patterns/)
  collects annotated real-world agent prompts. Its author writes about
  coding agents on
  [Simon Willison's Weblog](learn/media/simon-willison-weblog.md), which is
  free to follow by newsletter or feed.

## Common mistakes

- Describing the code instead of pasting the smallest safe version.
- Trimming the error message down to the part you understood after redacting it.
- Asking for the whole project in one message, then trusting the
  300-line answer. Small asks keep every answer checkable.
- Starting a new chat for every follow-up — iteration is where the
  good answers live. (But when a *long* chat starts circling, a fresh
  start with a short summary wins.)

## Check yourself

You have this skill when you can say yes to these:

- My questions include what I'm trying to do, not just what broke.
- I paste the smallest safe code and complete relevant redacted errors, not
  vague descriptions of them.
- I ask "why" until I could explain the fix to someone else.
- I treat the first answer as a draft, not a verdict.

## Related

- [Your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md)
  — practice all five moves in one guided session.
- [Asking good technical questions](./asking-good-technical-questions.md)
  — the same skill, aimed at humans on forums.
- [Learn Prompting](learn/external-guides/learn-prompting.md) — prompting
  as a subject rather than one vendor's opinion of it: community-written,
  no programming needed, and no longer updated, so read it for the durable
  basics rather than current practice.
- [Anthropic's prompt engineering tutorial](learn/external-guides/anthropic-prompt-engineering-tutorial.md)
  — a free, readable course to go deeper once these five habits are
  second nature; the [OpenAI Cookbook](learn/external-guides/openai-cookbook.md)
  is the intermediate step after that.

## Next practice

[Plan before you build](./plan-before-you-build.md) — decide what success
means before asking for code.
