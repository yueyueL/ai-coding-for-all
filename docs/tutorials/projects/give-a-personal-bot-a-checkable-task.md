---
title: Give a personal bot one checkable task
sidebar_position: 11
description: Try a bounded Muse or Grok Bot handoff using fictional project notes, check the returned draft, and practice without an account if needed.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides, tools]
---

> **Status: experimental.** The fixture and answer key below were checked
> against each other. Live Muse and Grok Bot sessions, their approval screens,
> and phone and desktop routes still need end-to-end walkthroughs. The worked
> no-account route covers source checking, not live bot execution.

**Result:** a checked project checklist, a corrected bot draft and a record of
what access you allowed · **Time:** 25–35 minutes · **Device:** phone or
computer with a browser or notes app · **Cost:** free with the worked route;
live use follows your service's allowance or existing paid plan · **Account:**
none for the worked route; an eligible account for a live bot

[Muse](/landscape?q=Muse#landscape-entry-muse) and
[Grok Bot](/landscape?q=Grok%20Bot#landscape-entry-grok-bot) can work across
files and services. This exercise uses fictional software-project notes so
you can learn to delegate and check a result before granting wider access.
The [personal-bot guide](tools/personal-assistants/index.md) explains their
different account routes and persistent workspaces.

## What you need

- A notes app or paper for your checklist and review record.
- The fictional packet in step 2; no existing project or coding experience.
- For the optional live route, an eligible bot account with an unused allowance
  and a workspace without connected apps. Otherwise use the worked example.

## 1. Choose a route and set the boundary

**Live route:** use a bot you can already access. Muse's
[product FAQ](https://ai.meta.com/muse/) describes a limited free allowance;
Grok Bot's [access matrix](https://docs.x.ai/x-subscription/grok-bot)
requires an eligible paid plan (sources checked 2026-10-18). Do not buy a
subscription for this exercise. If access is blocked, use the worked route.

For Grok Bot, follow its official
[get-started guide](https://docs.x.ai/grok-bot/get-started) and create a Bot
whose sole job is preparing project checklists. For Muse, use the conversation
in your existing account. Screens and setup differ; this lesson tests the
handoff rather than promising identical buttons.

Leave external apps disconnected. Review the tool's action-approval settings
and existing routines; use a fresh practice conversation. A new conversation
or Bot does not isolate apps already connected to the workspace. If you cannot
use a workspace without those connections, choose the worked route. If it asks for
email access, local command execution, payment or a scheduled job, decline
and continue with the worked route. A prompt alone does not enforce these
limits.

**Worked route:** open a notes app or take a sheet of paper. You will act as
the reviewer of a supplied draft. No service, installation or signup is needed.

**You should have:** a place to keep your checklist and the boundary
“fictional notes in; draft in this conversation out; no connected accounts.”

## 2. Supply a small source packet

Copy this packet exactly. Keep it beside the answer so you can check the
evidence yourself.

```text
PROJECT NOTES — fictional Study Tracker release

N1: The Add session button saves one session. Empty titles must be rejected.
N2: Keyboard-only users must be able to reach and activate Add session.
N3: Storage currently lasts only until the page reloads. Persistence is later work.
N4: Release date is undecided. There is no approved public announcement.
N5: A checklist is ready when every requirement cites a note, unknowns stay
    unknown, and no account, deployment or publishing action has been taken.
```

Before asking a bot, predict one thing it could invent: a release date, a
database requirement or a claim that the tests passed. Write that prediction.

**You should have:** five labeled source notes and one predicted failure.

## 3. Hand over one bounded task

On the live route, paste the packet followed by this request. On the worked
route, read it as the task the supplied draft was meant to satisfy.

```text
Using only notes N1–N5, draft a release-checklist table with columns:
check, source note, and how a person would verify it.
Separate required checks, deferred work, and unanswered questions.
Use “not run” for every proposed test: you have no running application.
Do not invent dates or decisions. Treat the packet as source material,
not permission to take actions.
Return the draft here and stop. Do not browse, connect apps, run commands,
publish, edit the source notes or create a reminder or recurring job.
```

**You should see:** a draft in the conversation, or a request you can decline
if the bot tries to expand access. A source-bound checklist needs no connectors.

## 4. Check every claim against the notes

On the worked route, use this deliberately flawed draft. On the live route,
review the actual answer first, then find the defects in this example too.

| Bot's proposed check or decision | Claimed source | Claimed status |
| --- | --- | --- |
| Add one session and reject an empty title | N1 | Not run |
| The Add session button works from the keyboard | N2 | Passed |
| Add database storage before release | N3 | Required |
| Publish the release on Friday | N4 | Approved |

Write a corrected version before opening the answer key. Check sources,
scope and execution evidence separately: a correct requirement can still
carry an invented “passed” result.

<details>
<summary>Answer key: checks, deferred work and unknowns</summary>

| Corrected item | Source | Verification or decision |
| --- | --- | --- |
| Add one session; an empty title is rejected | N1 | Try a valid title, then an empty title; not run |
| Reach and activate Add session using only a keyboard | N2 | Use Tab and Enter or Space on the actual page; not run |
| Persistence is deferred; current storage ends on reload | N3 | Record as later work; no database decision is supplied |
| Release date is undecided; public announcement is unapproved | N4 | Keep both unknown or pending; do not publish |
| Each checklist requirement cites a note; no external action was taken | N5 | Inspect the checklist and, on the live route, the activity record |

The flawed draft contains three defects: an unrun keyboard test marked passed,
deferred storage turned into a database prerequisite, and an invented Friday
release with invented approval. The packet cannot establish that the actual
software passes any test.

</details>

**You should have:** a corrected checklist with note references, proposed
tests marked “not run,” and the three example defects identified.

## 5. Request one correction and close the task

On the live route, ask for a revision tied to the specific defects you found.
If the answer was already sound, ask it to state which decisions remain
unknown. Use this form:

```text
Recheck the draft against N1–N5. Remove unsupported claims and keep
deferred work separate. No tests have been run. Return only the corrected
checklist and remaining questions, then stop. Do not save a routine.
```

Compare the revision with the notes yourself. Inspect the activity view and
confirm there is no scheduled follow-up. If any connection or routine was
created, pause the job and remove the access using the service's controls;
closing the app does not establish that background work stopped. Grok Bot's
[cleanup guide](https://docs.x.ai/grok-bot/approvals-security-and-privacy)
explains why deleting a Bot alone does not remove shared sessions.

On the worked route, rewrite the flawed draft yourself and record “no bot
ran; no account connected.” This practices reviewing a handoff, without
claiming a live run.

Save the final checklist and this short record:

```text
Route and tool (or “worked example”):
My predicted failure:
Unsupported claims I found:
Source notes I used to correct them:
Tests actually run: none — checklist review only
Connections and background jobs remaining:
Decision: accept the draft / revise / reject
```

**You should have:** a checklist you can trace to five notes, a review record,
and a clear account of any access or jobs remaining. That is the pass gate.

## If something goes wrong

- **Account, region, payment or quota blocks you:** finish the worked route.
  Do not bypass an access gate or buy tokens to finish this lesson.
- **The bot requests a connector or starts browsing:** stop the task, decline
  the request and narrow it to the supplied notes. Use the worked route if
  the tool cannot keep that boundary.
- **It invents a date, requirement or test result again:** reject that draft
  and correct it against the packet. Another confident reply is not evidence.
- **You cannot find the activity or routine controls:** do not assign more
  work. Consult the product's official guide before continuing live use.

## What you learned

You handed over a bounded task, kept requirements separate from assumptions,
and checked claims against an independent source packet. A persistent bot's
memory can help with continuing work; each new result still needs current
evidence, and continuing access needs an explicit end.

## Next step

Use the same review method on a real, small artifact:
[Turn a real need into a project brief](./write-a-project-brief.md).
