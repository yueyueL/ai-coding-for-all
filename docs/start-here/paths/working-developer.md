---
title: Path for a working developer
sidebar_position: 6
description: Add AI assistance to an existing engineering workflow without surrendering scope, review, testing, security, or ownership of the result.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, careers]
---

Choose this path if you already build and debug software. The goal is not to
relearn programming through an AI interface. It is to make suitable work faster
while preserving the controls that make engineering dependable.

**Device:** development computer · **Hub content cost:** free ·
**Outcome:** a bounded AI-assisted change you reviewed and verified

## Follow these steps

Not chosen an agent yet? [Compare coding agents](../../tools/terminal-agents/index.md)
first: cost, account, and what each can see and change.

1. Commit, then do the [brownfield](../glossary.md#brownfield)
   [agent lab](../../tutorials/projects/agent-practice-on-existing-code.md)
   with the agent you would use at work (45–60 minutes). The lab supplies the
   fixture, so you do not need a practice repository. If committing is not
   automatic yet, use
   [preserve and compare a working version](../../tutorials/basics/your-first-git-commit.md).
2. Before pointing any tool at a real repository, read
   [where your code goes](../../handbook/practice/where-your-code-goes.md) and
   check your employer's policy.
3. Repeat the lab's task card on one small real issue in a repository you own
   or may use. [Prompting and context for code](../../skills/prompting-and-context.md#advanced-context)
   covers the goal, constraints, relevant files, and acceptance checks the card
   needs. Use the least powerful tool that can do the task.
4. If the agent's behavior surprised you, read
   [how coding agents work](../../handbook/grow/understanding-agents.md).
5. Review the [diff](../glossary.md#diff), run the relevant checks, and use
   [AI-assisted code review](../../skills/ai-assisted-code-review.md) as a
   second opinion—not as approval.
6. Revisit [security basics](../../handbook/practice/security-basics-for-ai-coding.md)
   before installing packages, exposing credentials, or shipping generated code.

## You are ready to expand the workflow when

- The task is small enough to review completely.
- You can state what evidence will prove it works before the AI starts.
- You inspect the diff and test the behavior, not only the generated explanation.
- You know how to restore the code and revoke any credential the tool used.

When the tool fails or its setup changes, start from
[Help](../../help/index.md) rather than repeatedly granting more permissions.

## If the product itself uses AI

The six steps above govern **AI-assisted development**: AI helps you change
ordinary software, whose tests should still be deterministic wherever possible.
If the software you ship calls a model at runtime, its behavior can vary across
tasks and runs. First use
[Design the AI boundary](../../skills/designing-ai-boundaries.md) to keep
authorization, important rules, state changes, fallback, and the non-model
baseline outside that call. Make that seam executable in
[Call one model safely](../../tutorials/model-backed-apps/call-one-model-safely.md):
one server-side call, minimized input, checked output, bounded time and bytes,
no retry, metadata-only receipt, fallback, and off switch. If the feature
answers from project documents or policies, insert
[Ground one answer in checked evidence](../../tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
to separate source approval, access, retrieval, abstention, citation, and
generation failures. Then build the one-file
[tiny eval](../../tutorials/projects/build-a-tiny-eval.md), and compare
[AI evals & observability tools](../../tools/evals-observability/index.md) when
you need real-provider trials, traces, or a regression gate.

## Continue on the full path

[The full path](./the-full-path.md) shows where this workflow sits in
the larger road. Enter at **optional Stage 3, Verify code and specify what
should exist**, if you need to sharpen acceptance checks and scope. Enter at
**Stage 4, Build in slices and document the evidence**, if you already
have a testable brief. Or skip straight to the post-path
[AI-assisted engineering](../../handbook/grow/learning-paths.md#ai-assisted-engineering)
branch (steering an agent through a bounded
change, with debugging and testing skills beside you). You do not need
to walk the beginner stages to earn that; the six steps above are the
condensed version of them.

When you want reading beyond these steps — one course, the vendor
engineering guides that survived our checks, and the productivity evidence
before you argue about it —
[Already a developer? The short list](../../learn/for-working-developers.md)
collects them without beginner material in the way.
