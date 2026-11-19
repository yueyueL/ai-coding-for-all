---
title: The AI-assisted development lifecycle
sidebar_position: 4
description: A stable map from a real problem to a small specification, reviewed code, tests, deployment, and reflection — with a route for each experience level.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, architecture]
---

AI-assisted software development is bigger than prompting. A prompt can
produce code; software engineering connects that code to a real need and
keeps checking it until people can rely on the result.

This chapter is a map of that work. You do not need to complete every
stage on your first project. You do need to know which stage you are in
and what evidence lets you move to the next one.

```mermaid
flowchart TD
accTitle: The seven-stage lifecycle
accDescr: Need, specify, plan, build, verify, ship, reflect - with reflection feeding new evidence back to need and a rollback route from ship to build.
    N["1. Need<br/>observe people"] --> S["2. Specify<br/>define done"]
    S --> P["3. Plan<br/>risks and slices"]
    P --> B["4. Build<br/>one slice"]
    B --> V["5. Verify<br/>review and test"]
    V --> H["6. Ship<br/>observe and recover"]
    H --> R["7. Reflect<br/>improve the process"]
    H -.roll back.-> B
    R -.new evidence.-> N
```

## 1. Start with a need, not a feature

Ask what a person is trying to accomplish, what they do now, and where
that process hurts. AI can help organize interview notes or suggest
follow-up questions. It cannot replace the people who live with the
problem: a model predicts plausible needs and may confidently invent one.

For a personal learning project, you can be the user. Write one concrete
moment: “When I study in short sessions, I lose count of what I finished.”
For a project other people will use, talk to them before deciding what to
build.

**Evidence to move on:** one observed problem in the user's own context.

## 2. Turn the need into a testable specification

A small specification prevents the model from making every product
decision for you. Include:

- a user story: who needs to do what, and why;
- acceptance criteria: visible examples of what must work;
- constraints: device, language, privacy, accessibility, and budget;
- out of scope: what this change must not add or touch;
- open questions: facts you still need to learn.

The [plan-before-you-build skill](skills/plan-before-you-build.md) gives
you a phone-friendly mini-spec. A production feature may also need data
flows, interfaces, failure recovery, security, and operational risks.

**Evidence to move on:** another person could read the specification and
tell whether the result is finished.

## 3. Plan the smallest useful slice

Do not ask an agent to build the entire specification at once. Draw the
few components involved, identify what information crosses between them,
and choose one **slice**: a single end-to-end result you can run. Before choosing technology,
classify each job as ordinary code, stored or retrieved data, a bounded
model task, a human decision, or later. Write the non-model baseline and
failure path first; the
[Design the AI boundary](skills/designing-ai-boundaries.md) skill supplies
the one-page map. Ask the AI to propose a
plan, but make it name assumptions, files to change, tests to run, and
risks. Correct the plan before granting edit permission.

For a new project, this limits unnecessary technology. For an existing
project, first map how the relevant code works and which tests already
protect it. [Brownfield](start-here/glossary.md#brownfield) work — changing
an existing system — is where most professional development happens.

**Evidence to move on:** a short ordered plan with a check after each
step and a list of files or components that should stay untouched.

## 4. Build one slice and keep it reviewable

Make one change, run it, and inspect the result before asking for the
next. Save the tracked work you want to preserve in Git first. Keep the
human responsible for decisions while the AI handles drafts and
repetition.

When an agent works, watch the task rather than every token: is it still
solving the agreed problem, using the agreed files, and running the agreed
checks? Stop when it changes scope or repeats a failed approach.

If the finished product itself calls a model, make that external dependency
one reviewable slice rather than burying it inside the feature. The
[Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md)
lab shows the minimum executable seam: non-model baseline, minimized input,
server-side key, timeout and response cap, local output checks, no retry,
visible fallback, metadata-only receipt, and off switch. A successful model
reply is only the normal case; force the unavailable case before moving on.

**Evidence to move on:** the small slice runs, the diff — the set of
changed lines — matches the plan, and
any runtime model boundary has a demonstrated fallback and off switch.

## 5. Verify against the specification

Review and testing answer different questions. Review asks whether the
change is understandable, secure, maintainable, and appropriately
scoped. Tests ask whether selected behaviors match expected results.

Derive tests from the acceptance criteria, not from whatever code the AI
happened to write. Include a normal case, an important boundary, and a
failure case. For a bug, first make a test fail because the bug exists;
then fix the code and watch the same test pass. Finally, deliberately
break the implementation once. If the test stays green, the test is not
protecting what you think it is.

Use [verify everything](../practice/verify-everything.md),
[AI-assisted code review](skills/ai-assisted-code-review.md), and
[testing with AI](skills/testing-with-ai.md) for the detailed routines.

**Evidence to move on:** you can explain the diff, the important tests
pass, and you have seen at least one relevant test fail for the right
reason.

## 6. Ship with a way back

Shipping may mean showing a file to a friend, merging a pull request, or
deploying a service. The scale changes; the questions do not:

- What automated checks run before the change is accepted?
- Who or what can access the result and its data?
- How will you notice a failure after release?
- Which tracked version can you restore, and what outside effects need a
  separate recovery plan?

Continuous integration (CI) runs repeatable checks on changes. Monitoring
shows what happens after deployment. Neither makes a weak specification
or weak test trustworthy; they make your chosen checks repeatable.

If your project so far is a single page, the step that makes this stage
concrete is giving it a back end you understand: the
[Data & APIs module](tutorials/data-and-apis/index.md) has you build
and attack a tiny server yourself, which turns "who can access the
result and its data" from an abstract question into one you can answer
about your own code.

**Evidence to move on:** the result is reachable by its intended user,
the checks ran, and you know how to detect and respond to a failure.

## 7. Reflect without the AI writing the reflection

Close the assistant and answer four questions yourself:

1. What did I expect to happen?
2. What surprised or failed, with one concrete example?
3. Which evidence changed my mind?
4. What will I do differently on the next task?

This is not paperwork. Reflection separates “the tool produced an
answer” from “I learned a method I can reuse.” Save the four answers next
to the project.

## Pick the lane that fits you

| If you are... | Use this version of the lifecycle |
| --- | --- |
| A complete beginner | Your own need → mini-spec → one-file page → manual checks → four-question reflection |
| A CS student | Real or class need → story and acceptance criteria → branch → unit tests → reviewed diff → reflection |
| A working developer | Discovery evidence → design and threat model → agent-scoped slices → tests and CI → deployment and monitoring → postmortem |

The stages stay the same as projects grow. The artifacts become more
detailed because the cost of being wrong becomes larger.

## Sources and further study

This lifecycle adapts the teaching sequence—not the wording or
assignments—of two public university courses:

- [CMU 17-316/616: AI Tools for Software Development](https://ai-developer-tools.github.io/)
  teaches AI use across requirements, development specifications, front
  end, back end, testing, deployment, and reflection.
- [Stanford CS146S: The Modern Software Developer](https://themodernsoftware.dev/)
  extends the path through coding-agent internals, AI IDEs, agent
  management, quality, security, code review, and post-deployment work.

The CMU [requirements project](https://ai-developer-tools.github.io/project/p1/),
[development-specification project](https://ai-developer-tools.github.io/project/p2),
and public testing slides are especially useful if you want the
university-sized version.

**Next in the handbook:** [Where data lives and how software talks](handbook/understand/where-data-lives.md) —
from a page that works to a system you understand.
