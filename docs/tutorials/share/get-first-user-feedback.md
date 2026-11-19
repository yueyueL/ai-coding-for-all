---
title: "Get first feedback on a small project"
sidebar_position: 3
description: "Show a working project to one or two people, observe one real task without leading them, turn feedback into one bounded improvement, and record the evidence honestly."
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides, careers]
---

**Result:** one or two short, consent-based feedback sessions, a small evidence
note, and one reasoned decision about what to improve · **Time:** 30–45
minutes · **Device:** the device that runs your project; a phone is enough for
a one-page site · **Cost:** free · **Account:** none

Your project working once on your own screen is an important milestone. It is
not yet evidence that another person can understand or use it. This tutorial
shows you how to get an early signal without pretending that one friendly
comment proves people want a product.

Use it after a project has one clear task and basic checks. The
[study-session tracker](tutorials/projects/build-a-study-session-tracker.md)
works and ships five acceptance criteria you can use as they stand, but any small
page or tool is fine. If you do not yet have a clear task and did not build the
tracker, start by
[writing a project brief](tutorials/projects/write-a-project-brief.md).

## What you need

- A working project with one task someone can try in a few minutes.
- One or two people who could plausibly use it. For a personal project, one
  person is enough to practice the method.
- A notes app or paper. Do not record someone without asking first.

Keep this first session small and safe. Do not ask people to enter passwords,
personal records, or real payment details. If your project handles private or
high-stakes information, get expert guidance before showing it to anyone.

## 1. Choose one question the session can answer

Do not ask, “Do you like my app?” It produces encouragement, not useful
evidence. Instead, take **one acceptance criterion** and turn it into a task.
Take it from your own brief if you wrote one; if you built the tracker from the
supplied specification, take one of
[its five acceptance criteria](tutorials/projects/build-a-study-session-tracker.md)
instead. Either works — this step needs one testable statement, not a document.

For the tracker, the question could be:

> Can a student add two completed sessions, undo one, and see a final count of
> 1 without my help?

Write down three things before you invite anyone:

```text
Person or role I am learning from:

Task I will ask them to try:

What I will count as evidence of success or confusion:
```

For example, success might mean “they reach a count of 1 without asking what a
button means.” Confusion might mean “they pause at Undo, choose Reset by
mistake, or ask what will happen.”

**You should have:** one task and a concrete definition of what you will
observe — not a list of feature ideas.

## 2. Invite them honestly and ask consent

Use plain words and the language the person is most comfortable using. You can
say:

> I made a small practice project. Would you spend five minutes trying one task
> while I watch and take notes without your name? I am testing the project, not
> you. You can stop or skip any question.

Do not pressure friends, classmates, or people you have power over. Do not
claim the project is secure, finished, or ready for real data unless you have
evidence for that claim.

**You should have:** a willing participant who knows this is a rough learning
project, or a decision to wait. A refusal is not a failure and should not be
argued with.

## 3. Let them try before you explain

Open the project and give only the task from step 1. Then stay quiet while they
try it. Watch what they do, not only what they say.

If they get stuck, do not point at the answer. Ask one neutral question:

> What are you looking for right now?

When they finish, ask these three questions:

1. What did you think this page would let you do?
2. What felt clear, unclear, or surprising while you tried the task?
3. If you could change one thing, what would you change first?

Thank them. Do not defend a design choice or turn the session into a debate.
The goal is to learn what the current version communicates.

**You should have:** observed behavior plus the person's words. “They pressed
Reset first” is stronger than “they found it confusing.”

## 4. Write an evidence note, separating facts from ideas

Write the note immediately, while you remember what happened. Do not put a
person's name, contact details, or private story in the project folder.

```text
Task:

What I observed:
-

What the person said (short paraphrase or approved quote):
-

What this may mean:
-

My decision: fix now / keep as is / put in later list

Why this is the smallest responsible decision:
```

One session can reveal a confusing label or broken flow. It cannot prove demand,
represent everyone, or justify adding every requested feature. Look for a
repeated barrier across participants, or a problem that prevents the core task,
before making a larger change.

**You should have:** a note that another person could read and distinguish what
happened from your interpretation.

## 5. Make one bounded improvement — or deliberately make none

Use the same discipline as an AI-assisted code change:

- **A core task failed.** Write the failure as an acceptance criterion, then
  make the smallest change that addresses it.
- **Someone was mildly confused but completed the task.** Consider a small
  wording or layout change; do not rebuild the project.
- **They requested a new feature.** Put it in a later list unless it is needed
  for the original task. A request is an idea, not an instruction.
- **The evidence is mixed or too thin.** Keep the version as is and test again
  later. “I do not know yet” is an honest result.

If you change the project, re-run every check that it could affect. Update the
brief or README with the decision and what remains untested. See
[verify everything](handbook/practice/verify-everything.md) for the larger
routine.

## If something goes wrong

- **The person asks you to explain how it works.** Say you will explain after
  the task. Record where they needed help; that is useful evidence.
- **They do not finish the task.** Thank them and stop the task. Do not call
  this a user mistake. Record the point where the project stopped making sense.
- **They praise the project but give no details.** Ask which exact moment felt
  useful or confusing, then write only the answer they give.
- **You cannot find a participant.** Do not invent a feedback session. Repeat
  the task yourself after a day away, record your assumptions, and leave
  “feedback from another person” as an open question.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and environment
  errors.

## Reflect without AI

Answer in your own words:

1. What did the person *do* that surprised you?
2. Which observation changed, confirmed, or challenged your brief?
3. What did you decide not to change yet, and why?
4. What would you test with a second person?

<details>
  <summary>What a strong answer names</summary>

- **On the surprise** — A strong answer records an action and its timing — which
  control they reached for first, where they paused before Undo, what order they
  tried the steps in — and says how that differed from the success-or-confusion
  definition you wrote down in step 1. *Thin:* a feeling reported as an
  observation, such as "they seemed confused," with no moment attached
- **On the brief** — A strong answer names one acceptance criterion — your own,
  or one of the tracker's five, such as reaching a final count of 1 after an
  undo — and says which single observation touched it and whether it changed,
  confirmed, or challenged it. *Thin:* a verdict on the whole brief, usually "it
  confirmed my brief was right"
- **On what you left alone** — A strong answer names the specific thing you left
  alone and the step 5 reason for leaving it — a request parked on the later
  list because the original task did not need it, or a version kept as is
  because one session cannot prove demand. *Thin:* "I will fix it later," with
  no item named and no reason it can wait
- **On the second session** — A strong answer states the next single task and
  what you would count as success or confusion before inviting anyone, plus the
  one barrier from this session you want to see repeat, so you can tell a
  pattern from a one-person quirk. *Thin:* "show it to more people," with no
  task and no observation defined in advance

</details>

## What you learned

You practiced a small form of user research: state a question, observe a real
task without leading, separate evidence from a feature request, and make a
proportionate decision. This is how a project becomes more useful without
letting an AI, a single comment, or your own enthusiasm invent the next step.

## Next step

Add the observation and decision to the README, then
[audit all five stage artifacts](../../start-here/paths/finish-your-path.md).

Publishing is optional after the core path. When privacy and budget permit,
[publish with GitHub Pages](./publish-with-github-pages.md) is the browser
route.
