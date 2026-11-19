---
title: "Finish the path: audit your evidence"
sidebar_position: 7
description: Put the five guided-path artifacts in one honest index, open and challenge them, name the lane you completed, and choose one optional direction.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

**Result:** one evidence index that points to work you actually did ·
**Time:** 10–20 minutes · **Device:** phone or computer · **Cost:** free ·
**Account:** none

This is item 10 and the last required activity. It is not a quiz, certificate,
or request for five polished portfolio pieces. It asks one question: can you
open the evidence behind each thing you now say you can do?

Do not reconstruct a missing artifact from memory. Mark it **missing**, follow
the repair link, and return. If you used dated files instead of
[Git](../glossary.md#git), say **browser/manual lane**. That is a completed
[lane](../glossary.md#lane), not a claim of Git skill.

## 1. Make one index

Create a note named `path-evidence.md`, or use paper if that is what you can
keep. Copy this table:

```markdown
| Stage | Evidence I opened | Status | What it proves |
| --- | --- | --- | --- |
| 1. Start safely and establish ground truth |  | missing |  |
| 2. Change and preserve |  | missing |  |
| 3. Verify and specify |  | missing |  |
| 4. Build and document |  | missing |  |
| 5. Observe and audit |  | missing |  |
```

Use **present** or **missing** for the core stages. Stage 3 (optional): list
whichever of the two you did, or write "skipped". “I remember doing it” is not
a status.

## 2. Fill and challenge the five rows

### Stage 1 — Start safely

**Find:** your four-line note covering private data, payment, verification,
and where code may go; then the page you ran and changed and its four-line
prediction/answer/ground-truth/source record.

**Challenge it:** explain why the source of ground truth is independent of the
assistant's claim.

**If missing:** revisit [Safety before you start](../safety-before-starting.md)
and [your first conversation](../../tutorials/first-steps/your-first-conversation-with-an-ai.md).
Use the recorded exchange if there is no account you can open honestly.

### Stage 2 — Change and preserve

**Find:** the unfamiliar page before and after your bounded change. Open the
known-good version, then the changed one. Find the sentence where you recorded
the exact difference.

**Challenge it:** recover or reopen the known-good version now. In the
computer lane, show the [commit](../glossary.md#commit) and
[diff](../glossary.md#diff). In the browser/manual lane, show the
two dated whole-file versions — see the
[phone route](./limited-device.md#phone-lane) if that is how you worked. Write the lane in the evidence row.

**If missing:** redo only [Change code you didn't write](../../tutorials/basics/change-code-you-didnt-write.md)
or [Preserve and compare a working version](../../tutorials/basics/your-first-git-commit.md).

### Stage 3 — Verify and specify

Stage 3 (optional): list whichever of the two you did, or write "skipped". An
invented trace is a failure; skipping is not.

**Find only what you took:**

- **Verify everything:** prediction, paper trace, invariant, diff comparison,
  hostile test, and confidence note.
- **Project brief:** observation, user story, acceptance criteria, constraints,
  out-of-scope list, and explicit runtime-model decision.

**Challenge each artifact you opened:** for verification, point to the test most
likely to prove your prediction wrong. For a brief, ask whether every criterion
is observable and every model call has a non-model baseline and failure behavior.

**If a named activity is missing:** use the embedded examples in
[Verify everything](../../handbook/practice/verify-everything.md), or repair the
[project brief](../../tutorials/projects/write-a-project-brief.md). `No model
call` is a complete boundary decision when ordinary code is enough.

### Stage 4 — Build and document

**Find:** the working project, saved slices, filled check table, two checks you
wrote, the deliberate break, reflection, and README. The README must include
run steps, checks, limits, and “How AI was used.”

**Challenge it:** run one important check now. If it differs from the packet,
record today's result; an old green row is history, not a current guarantee.
Follow only the README's instructions once. Repair the first assumption they
leave unstated.

**If missing:** compare your folder with the
[finished evidence packet](../../tutorials/projects/example-evidence-packet.md),
then repair the [build](../../tutorials/projects/build-a-study-session-tracker.md)
or [README](../../tutorials/share/write-a-project-readme.md). Do not copy the
example's observations into your own packet.

### Stage 5 — Observe and audit

**Find:** the feedback note: task, actions you observed, quote or uncertainty,
your interpretation, and one chosen improvement.

If no person was available, find the honest substitute: a dated attempt after
a day away, the assumptions it exposed, and `feedback from another person`
still named as an open gap. This route is weaker evidence about other people
and complete evidence that you did not invent a session.

**Challenge it:** underline observations and circle interpretations. If every
sentence is circled, you did not record what happened.

**If missing:** use [Get first feedback](../../tutorials/share/get-first-user-feedback.md).
Publishing is optional; observing and recording are not.

## 3. Run the evidence safety check

Before marking any row present, ask:

1. **Can I open it?** A filename, chat memory, or dead link is not enough.
2. **Does it record an observation?** “The AI said it works” is a claim.
3. **Is it safe to show?** Remove private names, personal data, unnecessary
   chat history, and secret-looking strings. Revoke any real credential that
   ever appeared; deleting the text does not make the old credential safe.
4. **Is the limitation visible?** Keep failed checks, the browser/manual lane,
   untested platforms, and missing outside feedback named.

## Complete when

The core path is complete when:

- all five rows are filled: required core rows say **present**, and the Stage 3
  row lists what you did or says "skipped";
- Stage 1 includes an independent ground-truth record;
- Stage 2 names `browser/manual` or `computer/Git` accurately;
- Stage 3 claims only the artifact(s) it opens;
- Stage 4's current re-run has a recorded result;
- Stage 5 separates observation from interpretation;
- the index contains no secret, private detail, or invented observation.

Completing this audit can reveal one missing row. That is the audit working.
Use its exact repair action and return; do not restart the path.

## Write the honest completion note

Finish `path-evidence.md` with four sentences:

```text
I completed the [computer/Git or browser/manual] lane of the core path.
The strongest evidence that I can verify AI-assisted work is:
The important skill I still need to practice is:
My next optional direction is:
```

Choose the last line from the
[long-term learning directions](../../handbook/grow/learning-paths.md#choose-by-the-capability-you-want).
If you do not know, choose
[Connected software](../../tutorials/data-and-apis/index.md). A reversible
default beats waiting for a perfect plan.

This note is not a credential. It is an inspectable claim whose limits another
person can see.
