---
title: "The full path: zero to a shared project"
sidebar_position: 2
description: Five stages, eight core steps and two optional ones, from a safe first conversation to a built, checked, documented, and reviewed project.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, architecture]
# Its ten steps are h4 headings, and "On this page" stopped at h3, so a
# keyboard reader had no way to reach one by its link (icons judge D9).
toc_max_heading_level: 4
---

import GuidedPathOverview from '@site/src/components/GuidedPathOverview';

If you do not want to compare hundreds of resources, follow this route.

<GuidedPathOverview />

## What it asks of you

- **Cost:** $0. Nothing on this path asks for a card.
- **Device:** a phone and a browser are enough. There is a computer route too,
  and every core step works on either.
- **Time:** about 5–7 hours of listed activity; 10–15 hours realistically, with
  retries and breaks. The first figure adds up the ten step times below (last
  counted 2026-07-28).
- **Account:** a free chat account you can open honestly — real age, real
  country, no invented identity — where one is available. Which one:
  [chat assistants](tools/chat-assistants/index.md) answers that in a line —
  use the one your existing account already unlocks, and if you are signed into
  Google that is Gemini. Every step that uses chat also has a complete
  recorded or no-account route, so you can start this path with no account at
  all.

How it is built:

- **Five stages, ten steps.** Eight are core. The two in Stage 3 go deeper
  and are optional — take them now, later, or not at all.
- **Every step ends in something you can open or inspect.**
- **Every stage ends in a check you can fail**, so you know you are ready
  before you move on.

The path is not a degree, credential, job guarantee, production-security
course, or complete computer-science curriculum. It is one full first loop,
with something to show at every step: decide what is safe, ask an AI, change
code, keep a working version, verify it, plan a project, build it, document
it, get feedback, and check what you can honestly claim.

## Complete beginner start

No coding, mathematics, command line, paid tool, or English-only writing is
required at the entrance. Begin with step 1 even if words such as *HTML*,
*Git*, and *README* are new. Each step explains the word when it first
matters.

If you have already built something, use each stage's **Pass the stage when**
statement as a placement check. Open what you made rather than relying on
memory. If you can show it and explain it, skip ahead. If not, do the two
steps in that stage.

For a phone, shared computer, older laptop, or unreliable connection, read the
[phone route](./limited-device.md#phone-lane) once. It uses the same ten steps
and the same checks; only the way you save versions differs.

## How to use the path

- **Numbered items are the whole route**, and the two marked *(optional branch)*
  are the only ones you can skip and still finish. Supporting links inside an item
  are references, recovery routes, or optional depth.
- **Something you made counts; a page you read does not.** Reading a page
  does not finish a step. A saved note, running page, version pair, test
  record, brief, project, README, or observation does — an
  [artifact](start-here/glossary.md#artifact).
- **A failure can be evidence.** A recorded mismatch is stronger than an
  unrecorded success.
- **Never fake access.** Do not enter a false age, country, student status, or
  identity. Use the documented recorded/no-account route.
- **Stop after any stage.** You keep a complete artifact, not an abandoned
  course percentage.
- **The fold-out under each stage is the fine print.** For each of its two
  steps it lists the same things: what you make and how long it takes,
  what you need first, the cost, what to keep, how you know you passed, what
  to do if you get stuck, a safety rule, and what the next step will use. You
  can start without reading them: each step's own page tells you what to do.

## Thirty to sixty minutes

With 30–60 minutes on an evening, do one item per session. End by writing:
where the artifact is, what currently works, and the exact next action. Start
the next session from that note or from your own README rather than reconstructing
the previous chat.

Two items may take two sessions:

- **Item 7:** split after the first working slice.
- **Item 9:** split between observation and the improvement decision.

At one item per evening, most learners will finish in two to four weeks without
needing a lost weekend. The schedule is not a deadline.

## Stage 1

### Start safely and establish ground truth

<details className="guided-stage-details" open>
<summary>What the two steps ask and leave you with</summary>

#### 1. [Safety before you start](../safety-before-starting.md)

- **Result / time:** a four-line preflight note · about 10 minutes.
- **Prerequisite / lane:** none · phone or computer.
- **Cost / account:** free · none.
- **Artifact:** name what you will not paste, why this path needs no payment,
  how you will check confident output, and whether your code may leave your
  device.
- **Pass:** explain all four decisions without copying the page.
- **Recovery:** use the examples on the page; write in your own language.
- **Safety:** if data ownership is unclear, do not paste or upload it.
- **Next dependency:** a decision: what you will not paste. Apply it in every
  chat from item 2 on.

#### 2. [Your first conversation with an AI](../../tutorials/first-steps/your-first-conversation-with-an-ai.md)

- **Result / time:** a page you ran and changed, plus one four-line checking
  record · 30–40 minutes.
- **Prerequisite / lane:** item 1's note · phone or computer browser.
- **Cost / account:** free · an honestly opened chat account or the complete
  recorded exchange on the page.
- **Artifact:** the running page, your change, and four lines: prediction,
  answer, ground truth, and how you established it.
- **Pass:** point to your change and explain why the check is independent of
  the assistant's confidence.
- **Recovery:** use the supplied HTML and recorded exchange if registration,
  region, age, phone verification, or a service outage blocks chat.
- **Safety:** use invented content; no private school/work data or secrets.
- **Next dependency:** a skill: you can run a page and check a claim against
  something other than the assistant. Keep the four-line record for item 10.

</details>

**Pass Stage 1 when:** the safety note and running page both open, and your
checking record names a real source of ground truth.

## Stage 2

### Change code and preserve a working version

<details className="guided-stage-details">
<summary>What the two steps ask and leave you with</summary>

#### 3. [Change code you didn't write](../../tutorials/basics/change-code-you-didnt-write.md)

- **Result / time:** one bounded, understood, verified change · 30 minutes.
- **Prerequisite / lane:** the ability to run item 2's page · phone/browser or
  computer.
- **Cost / account:** free · chat account or complete no-account route.
- **Artifact:** before-and-after code and the confidence check.
- **Pass:** explain the changed line and show that the original behavior still
  works.
- **Recovery:** return to the supplied original and use the documented
  one-character edit.
- **Safety:** reject unrelated rewrites; use only practice code.
- **Next dependency:** preserve both versions in item 4.

#### 4. [Preserve and compare a working version](../../tutorials/basics/your-first-git-commit.md)

- **Result / time:** a recoverable version history and exact comparison ·
  20–30 minutes.
- **Prerequisite:** the before-and-after page from item 3.
- **Phone/browser lane:** save two dated, clearly named whole-file versions and
  compare them line by line.
- **Computer lane:** make [Git](start-here/glossary.md#git) commits, inspect
  `git diff` ([diff](start-here/glossary.md#diff)), and restore the
  tracked practice file.
- **Cost / account:** free · none.
- **Artifact:** two named versions and a recorded comparison; the computer lane
  also has commits and a diff.
- **Pass:** identify the exact change and restore or reopen the known-good
  version.
- **Recovery:** use the whole-file lane whenever [Git](start-here/glossary.md#git)
  or a [terminal](start-here/glossary.md#terminal-command-line) is
  unavailable.
- **Safety:** never overwrite the known-good copy; never commit a secret.
- **Next dependency:** keep the versions. **Item 7 is what really consumes
  them** — it has you save a copy of each working slice and return to the last
  good one when a change goes wrong. If you take the Stage 3 branch, item 5 uses
  them once, for the diff-reading move.

</details>

**Pass Stage 2 when:** you can show what changed and recover the last working
version. The browser lane proves manual version preservation, not Git
proficiency; record that distinction honestly.

## Stage 3

### Verify code and specify what should exist

<details className="guided-stage-details">
<summary>What the two optional steps ask and leave you with</summary>

Optional. Take it now if you want the verification vocabulary before
building, or after item 10; nothing in the core needs its artifacts.

#### 5. [Verify everything](../../handbook/practice/verify-everything.md) *(optional branch)*

- **Result / time:** one paper trace, invariant, diff review, and test designed
  to disprove your prediction · 35–45 minutes.
- **Prerequisite / lane:** item 4's versions · phone or computer.
- **Cost / account:** free · none required.
- **Artifact:** written prediction, trace, invariant, comparison, test result,
  and confidence note.
- **Pass:** explain why the hostile case could prove the code wrong.
- **Recovery:** use the embedded discount and average examples if your own code
  is too large.
- **Safety:** use supplied or disposable data; an AI explanation is a lead,
  not evidence.
- **Next dependency:** a habit, not a file. Item 6 does not read your trace or
  your invariant; it asks for observable acceptance criteria, and having written
  an invariant is what makes those criteria testable rather than aspirational.
  Item 10 is the only activity that reads this artifact directly.

#### 6. [Turn a real need into a project brief](../../tutorials/projects/write-a-project-brief.md) *(optional branch)*

- **Result / time:** a testable brief with an explicit runtime-model boundary ·
  35–60 minutes.
- **Prerequisite / lane:** one small real problem of your own · phone or
  computer. Item 5's verification habit helps here but is not required.
- **Cost / account:** free · none until the optional critique.
- **Artifact:** observation, user story, acceptance criteria, constraints,
  out-of-scope list, `no model` or justified bounded-model decision, risks, and
  checks.
- **Pass:** a stranger can decide whether version one is done and why any model
  call is necessary.
- **Recovery:** use the study-session example or the linked five-minute pocket
  brief.
- **Safety:** anonymize notes; exclude personal data, analytics, accounts, and
  unnecessary model calls.
- **Next dependency:** optional. Item 7 supplies a complete need, specification,
  and five acceptance criteria of its own, and explicitly recommends using them
  the first time through. If you wrote a brief, swap it in at item 7's section 2;
  if you did not, nothing downstream is missing. Item 9 accepts either your
  brief's criteria or item 7's five.

</details>

**Pass Stage 3 when:** you can point at one acceptance criterion — yours or item
7's five supplied ones — and say what result would prove it false.

Stage 3 (optional): list whichever of the two you did, or write "skipped".

## Stage 4

### Build in slices and document the evidence

<details className="guided-stage-details">
<summary>What the two steps ask and leave you with</summary>

#### 7. [Build a small project from a testable spec](../../tutorials/projects/build-a-study-session-tracker.md)

- **Result / time:** a working page and evidence packet · 60–90 minutes.
- **Prerequisite / lane:** the supplied tracker spec, or item 6's brief if you
  took that branch · phone/browser or computer.
- **Status:** experimental; phone and online-editor routes are not yet
  walked. On a phone, the [limited-device lane](./limited-device.md) covers
  viewing page source and the keyboard check, which have no phone route on the
  tutorial itself.
- **Cost / account:** free · an honestly opened chat route or complete
  recorded-agent packet.
- **Artifact:** saved slices, filled check table, two checks you wrote, one
  deliberate break, and reflection.
- **Pass:** every check has a result, one catches your deliberate break, and
  you can explain every accepted change.
- **Recovery:** return to the last working slice or use the recorded-agent
  packet and reference implementation.
- **Safety:** invented data only; no login, analytics, network request, or
  personal data.
- **Next dependency:** item 8 turns the packet into an explanation.

#### 8. [Write a project README](../../tutorials/share/write-a-project-readme.md)

- **Result / time:** a README a stranger can use · about 40 minutes.
- **Prerequisite / lane:** item 7's project and packet · phone or computer.
- **Cost / account:** free · none.
- **Artifact:** run steps, checks, limits, next work, and an honest AI-use
  disclosure.
- **Pass:** someone can run the project from the README and see what remains
  unverified.
- **Recovery:** use the five-section skeleton and test it yourself after a day
  away.
- **Safety:** remove private data and secrets; never claim production readiness
  you did not establish.
- **Next dependency:** the project, not the README. Item 9 has a person use the
  running project and then writes its findings *into* the README's limits and
  next-work sections; it never reads the README first. Keep it open so you have
  somewhere to record what the session teaches you.

</details>

**Pass Stage 4 when:** the project runs, its packet contains a deliberately
failed check, and its README lets a stranger see both evidence and limits.

## Stage 5

### Observe use and audit what you can honestly claim

<details className="guided-stage-details">
<summary>What the two steps ask and leave you with</summary>

#### 9. [Get first feedback on a small project](../../tutorials/share/get-first-user-feedback.md)

- **Result / time:** an observation-based note and one bounded improvement ·
  30–45 minutes.
- **Prerequisite / lane:** item 8's README and runnable project · phone or
  computer.
- **Cost / account:** free · none.
- **Artifact:** task, observations, quote or uncertainty, interpretation, and
  chosen next change.
- **Pass:** separate what happened from what you inferred.
- **Recovery:** if nobody is available, do the documented day-away self-test
  and leave outside feedback as a named open gap.
- **Safety:** get consent, collect no unnecessary identity data, and never
  invent a session.
- **Next dependency:** bring the core artifacts from items 1–4 and 7–9 to
  item 10, plus any Stage 3 evidence you chose to make.

#### 10. [Audit your path evidence](./finish-your-path.md)

- **Result / time:** one truthful evidence index and next-direction note ·
  10–20 minutes.
- **Prerequisite / lane:** core artifacts from items 1–4 and 7–9, plus Stage 3
  evidence you chose to make · phone or computer.
- **Cost / account:** free · none.
- **Artifact:** five-row index and four-sentence completion note.
- **Pass:** every required core row opens or names an exact repair; the Stage 3
  row lists what you did or says "skipped"; no required artifact is hidden,
  invented, or mislabeled.
- **Recovery:** repair only the missing stage instead of restarting.
- **Safety:** remove sensitive details and leave limitations visible.
- **Next dependency:** choose one optional direction below; none is required
  for completion.

</details>

**Path complete when:** all five rows in the audit are present, the current
project check still passes, and your completion note names the browser/manual
or computer/Git lane accurately.

## After the core path — choose one optional direction

You are done with the core. Choose only when a real need pulls you. Each
direction, with its first next action and the evidence that shows progress,
is set out in
[Long-term learning directions](../../handbook/grow/learning-paths.md). If you
do not know which to take, choose
[Connected software](../../handbook/grow/learning-paths.md#connected-software):
it makes the project you just finished remember its data.

To put that same project online and keep it working at no cost,
[build and run a real project for free](./build-and-run-a-real-project-for-free.md)
orders the route from data through publishing to recovery.
