---
title: Build a small project from a testable spec
sidebar_position: 3
description: Plan, build, and check a one-page study-session tracker using the same need-to-spec-to-test loop taught in university AI-software courses.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides, prompting, accessibility]
---

> **Status: experimental.** The specification, reference implementation,
> checks, and deliberate failure run in the repository test suite. Phone and
> online-editor walkthroughs still need device testing. If your screen differs,
> use the troubleshooting section and
> [report the mismatch](/docs/help/report-a-problem#where-to-send-it).

**Result:** a one-page study-session tracker that follows a specification
you can test · **Time:** 60–90 minutes · **Device:** phone or computer; a
computer is more comfortable · **Cost:** no payment required ·
**Account:** a browser chat/editor route you can open honestly, or the
complete recorded assistant route below · **Prerequisites:** a route from
[save and run your first page](../first-steps/save-and-run-your-first-page.md),
and [your first conversation](../first-steps/your-first-conversation-with-an-ai.md)
if code blocks are unfamiliar

This project is deliberately ordinary. The goal is not an impressive
app; it is practicing the full loop on something small enough to
understand: need → specification → plan → build → verify → reflect.

## What you need

- A browser chat tool you can access without payment, **or** the recorded
  assistant route below.
- A notes app or paper for your own decisions and reflection.

**Phase — plan**

## 1. Write the need yourself

Do not open the AI yet. Write one real sentence about the problem. You
can use this one or replace it with your own:

> When I study in short sessions, I lose track of how many I completed
> today.

**You should have:** one observed problem, not a list of features.

### Choose the supplied brief or your own

This tutorial supplies a ready-made need and specification so you can focus on
building. If you wrote your own brief in
[turn a real need into a project brief](./write-a-project-brief.md), you can
swap it in — but be honest with yourself about the price first.

**Bringing your own project takes more than swapping section 2.** Steps 4–7
teach this tracker's slice plan, check table, and deliberate break; your project
needs its own. Choose deliberately:

- **Do the tracker now, your project next.** Recommended first time through:
  use the worked table, then carry your brief to the
  [Data & APIs module](tutorials/data-and-apis/index.md) or the
  [adaptation guide](#adapting-the-table-to-your-own-project).
- **Bring your own now.** Replace section 2 with your user story, acceptance
  criteria, constraints, and out-of-scope list. Treat steps 4–7 as a pattern:
  one slice and table row per criterion, a boundary/keyboard row, and one
  deliberate break. In every chat, use only redacted safe brief or HTML — never
  secrets, personal data, private paths, or confidential code. It is slower and
  harder, but real.

Either way, do not skip the boundaries: they are what keep a small learning
project from becoming an unnecessary login, database, or paid service.

## 2. Make “done” testable

Use this small specification:

> **User story:** As a student, I want to record completed study sessions
> so that I can see my progress today.
>
> **Acceptance criteria:**
> 1. The page starts at 0 completed sessions.
> 2. “Add session” increases the count by exactly 1.
> 3. “Undo” removes exactly 1 but never goes below 0.
> 4. “Reset” returns the count to 0 only after confirmation.
> 5. All controls work with a keyboard and have visible text labels.
>
> **Constraints:** one HTML file; plain HTML, CSS, and JavaScript; no
> framework, login, analytics, network request, or personal data.
>
> **Out of scope:** accounts, streaks, reminders, sharing, and cloud
> storage.

Change any wording you dislike, but keep the criteria observable. Do not
let the AI quietly add an account or database to a one-person exercise.

**You should have:** a short list that lets another person answer yes or
no for “done.”

### Account-free recorded route

You can complete the same build-and-proof gate without registering. In this
route the assistant's contributions are a **recorded packet**: you still make
the product decisions, preserve versions, trace the code, write tests, cause a
failure, and record the evidence.

1. Do sections 1 and 2 yourself.
2. Before section 3, write your own four-step plan. Then compare it with this
   recorded response:

   > 1. Make the heading, count, and three real buttons; check the visible
   > structure. 2. Add one `count` variable, one `render` function, and only
   > the Add behavior; check that two presses show 2. 3. Add Undo with a
   > zero boundary and Reset with confirmation; check each criterion
   > separately. 4. Run the complete check table and accessibility review.
   > Assumption: progress lasts only until reload because storage is out of
   > scope.

   Record one difference between your plan and this one.
3. For section 4, open the
   [stable reference implementation](pathname:///examples/study-session-tracker.html),
   view its page source, and save a copy as `tracker-recorded-1.html`. To see
   the source, right-click the page and choose **View Page Source** (wording
   varies by browser); on a phone use the
   [phone route](start-here/paths/limited-device.md#phone-lane). Treat
   that source as the recorded assistant answer, not as code you wrote.
   Before running it, point to the heading, buttons, `count`, `render`, and
   three handlers. Write what you predict Add, Undo at zero, and a cancelled
   Reset will do.
4. Continue at section 5. Preserve another copy before every change. Do the
   manual Undo exercise by temporarily removing its handler from a disposable
   copy and rebuilding it from the pseudocode. If you get stuck, compare only
   that handler with `tracker-recorded-1.html`.
5. Complete sections 6–8 and the reflection exactly as written. In section 8,
   answer the five review questions yourself from the source and running page;
   a fresh chat is optional.

In your build log write `recorded assistant packet` rather than implying you
had a live conversation. The pass gate is unchanged: recorded checks, one
deliberate failure, and code you can explain.

## 3. Ask for a plan before code

Open a fresh chat and paste the specification with this request:

> Do not write code yet. Give me a four-step plan for building this as
> one HTML file. For each step, say what I will see and which acceptance
> criterion I can check. List any assumption you made.

Read the plan. Reject added features and ask questions about anything you
cannot explain. A useful four-step plan will separate the visible page,
the count behavior, undo/reset behavior, and final checks.

**You should have:** an ordered plan tied to the acceptance criteria.

**Phase — build in slices**

## 4. Build the smallest visible slice

Ask for only the first slice:

> Build step 1 only: the heading, count display, and three labeled
> buttons. Return one complete HTML file. Do not add the button behavior
> yet. Explain where the behavior will go later.

Run it. Confirm that you can see the heading, `0`, and the three buttons.
Nothing should happen when you press them yet. That is expected: this
slice proves the page structure before behavior is mixed in.

**You should see:** a clear but not-yet-interactive page.

## 5. Add one behavior at a time

**First, keep the last working code — here is how.** "Keep a working
copy" is advice everyone gives and nobody explains. Pick one:

- **Any device, no tools.** Save the file you have now under a second
  name — `tracker-step4.html` — and leave it alone. Do this again after
  every slice that works, numbering as you go. Crude, and it works.
- **Computer, if you did [preserve and compare a working version](tutorials/basics/your-first-git-commit.md).**
  Put your tracker file in a folder of its own first — create one and move the
  file in if it is loose in Downloads or on your Desktop. In that folder:
  `git init`, then `git add` your tracker file by its actual name and
  `git commit -m "static page works"` after each slice that works. Now
  `git diff` shows you exactly what the AI changed in the next one, which is
  strictly better than comparing by eye.

You need this before the next paragraph, not after: the recovery advice
lower down this page assumes a copy exists.

**Give the page one behavior first.** Ask:

> Implement only Add session. Keep everything else unchanged. Keep the count
> in one clearly named variable and update the visible number in one clearly
> named function so I can inspect and modify it next.

Run it twice and confirm the count shows 2. Read the new script until you can
point to the count variable, the Add click handler, and the line that updates
the page. If those pieces are tangled or hidden behind a framework, reject the
change and repeat the request: the next exercise depends on readable code.
Save this working version.

**Now write one behavior by hand, before asking for another.** Add already
created the state and display update that Undo needs, so you have something
real to trace. Close the chat and use the same pieces to make Undo:

```text
when Undo is clicked:
  if count is greater than 0, subtract 1
  update the displayed count
```

If you get it working, you proved the Stage 2 change-and-preserve habit stuck. If you get
stuck, write down the exact line where you stopped and *then* reopen the chat.
That sentence is worth more than a pasted solution because it names the gap.
This is the only place on the path that asks you to add behavior with the tool
closed, and it takes about fifteen minutes.

**Then ask, run, and check the remaining requests one at a time:**

1. “Implement only Undo. It must never make the count negative.” Compare its
   version against your attempt; differences are interesting in both
   directions.
2. “Implement only Reset, with a confirmation before changing the count.”

After each response, compare the new code with the last version and run
the page. If the AI rewrites unrelated styles or structure, reject the
change and ask for the smallest patch needed for that behavior.

**You should see:** each button gain exactly the behavior named in its
request.

After you have made your own attempt, the
[runnable reference implementation](pathname:///examples/study-session-tracker.html)
gives you one stable comparison target. It is not “the answer” your AI must
match: names and layout may differ. Open its page source — right-click the
page and choose **View Page Source** (wording varies by browser), or on a
phone use the [phone route](start-here/paths/limited-device.md#phone-lane)
— and trace the count, three click handlers, boundary guard, confirmation,
and `render` function.

**Phase — prove the result**

## 6. Test from the spec, not from the code

Close the chat for five minutes. Copy this table out, and **fill in the
confidence column before you run a single row** — 1 means "I expect this
to fail," 5 means "I would bet money this passes." Guessing is the
exercise; it only works if you commit before you look.

| Check | Action | Expected result | Confidence 1–5 (fill in first) | Result |
| --- | --- | --- | --- | --- |
| Starting state | Reload the page | Count is 0 | | |
| Normal case | Press Add session twice | Count is 2 | | |
| Boundary | Reload, then press Undo | Count stays 0 | | |
| Undo | Add twice, then Undo once | Count is 1 | | |
| Cancel reset | Add once, press Reset, cancel | Count stays 1 | | |
| Confirm reset | Press Reset and confirm | Count becomes 0 | | |
| Keyboard | Press Tab repeatedly, then Enter, then Space | See below | | |

**The keyboard row, specified properly**, because "can be reached and
used" is not something you can honestly mark Pass. Three observations,
and all three must hold:

1. Pressing Tab repeatedly moves a visible outline or ring onto each of
   the three buttons in turn. If you cannot *see* which control is
   focused, that is a fail — a focus style exists but is invisible.
2. With a button focused, Enter does the same thing clicking it does.
3. With a button focused, **Space** also does the same thing. If Space
   scrolls the page instead, that is a fail, and a specific one: a real
   `<button>` is activated by both Enter and Space, so something in your
   page is a clickable `<div>` wearing a button costume.

**On a phone, with no keyboard**, run the substitute rather than skipping the
row: use the screen reader the device already has — TalkBack on Android,
VoiceOver on iPhone — swipe through the three buttons, and check each one is
announced as a button and activates. Record what you actually did: "screen
reader, all three controls reachable and announced as buttons" or "not tested
with a hardware keyboard" are both honest. The
[limited-device lane](start-here/paths/limited-device.md) carries the same
substitution for the rest of this path.

**Add two rows of your own.** For each, name the acceptance criterion it
tests and say why the supplied table missed it. This is the part that
distinguishes someone who can *read* a test plan from someone who can
*write* one, and it is ten minutes. Candidates if you are stuck: what
happens on Add pressed twenty times; what happens if you press Reset and
confirm on a count of 0; what the page does after a reload halfway
through.

Write down every mismatch before asking the AI to fix anything. Then
give it one failing row at a time: what you did, what you expected, and
what happened instead.

**You should have:** at least nine recorded results, including any
failures. **No failures at all?** That usually means the checks were too
gentle, not that the code is perfect — step 7 is about to prove it one
way or the other.

### Adapting the table to your own project

If you swapped in your own brief, or when you build the next thing, the
table is not something you copy — it is something you derive, and the
recipe is short:

1. **One row per acceptance criterion.** If a criterion cannot become a
   row, it was not observable, and it needs rewriting before it needs
   testing.
2. **One boundary row per number or list in your project.** Empty,
   zero, one, and "the maximum you thought of" are where code breaks.
   The `-1` bug this tutorial keeps mentioning lives in exactly such a
   row.
3. **One keyboard row, as specified above.** It transfers unchanged to
   any page with controls.
4. **Write the "Expected result" column before you build**, not after.
   A table written after the fact tends to describe what the code
   does — which is a description, not a test.

## 7. Prove a check can fail

In a **disposable copy** of the file — never the real one — choose your
own sabotage, as small as you can make it. Good candidates: change the
Add increase from `1` to `2`; remove the guard that stops Undo going
below zero; change a `>=` to a `>`. Pick one.

**Before you run anything, predict.** Write down which of your rows you
expect to fail and which you expect to survive. Then run *every* row,
not just the one you sabotaged.

The prediction matters: changing Add from 1 to 2 breaks the normal, Undo, and
cancel-reset rows, but not start, boundary, or confirm-reset. A surprise tells
you something about your table, not the code:

- **A row you expected to fail but passed** is a row that is not really
  watching what you thought it watched.
- **A row you expected to survive but failed** means your checks overlap
  more than you realized — usually fine, occasionally a sign that one
  behavior is doing too much.

Delete the sabotaged copy and re-run the affected rows on the real file.

This small sabotage matters. A check you have seen fail for the right
reason gives stronger evidence than a green result you have never
challenged. Compare it against your confidence column from step 6: the
rows where you were confident *and* wrong are the most useful thing this
project will ever tell you about yourself.

## 8. Review accessibility and scope

Ask a fresh chat to review the final HTML against only these questions:

- Is there one clear page heading?
- Are the controls real `<button>` elements with visible labels?
- Is keyboard focus visible?
- Is status text understandable without color alone?
- Does the code make any network request or collect any data?

Verify each answer in the actual code and running page. Do not accept a
claim such as “fully WCAG compliant” from a quick AI review; accessibility
needs human and automated testing beyond this small checklist.

## If something goes wrong

- **The AI builds the whole app in step 3.** Start a fresh chat and put
  “Do not write code yet” on the first and last line of the request.
- **A later answer loses a working feature.** Return to your saved
  working copy and re-ask for only the missing behavior.
- **The generated code is too tangled for the manual Undo step.** Return to
  the Add-only version and ask for one count variable, one short Add handler,
  and one function that updates the displayed number. Compare it with the
  [runnable reference](pathname:///examples/study-session-tracker.html) only after you
  have tried to trace your own.
- **The page loads but nothing happens when you click.** Open the browser's
  developer console and read the first red line — not the last.
  [Read your first error message](tutorials/basics/read-your-first-error-message.md)
  walks through what the parts of it mean; the first error is usually the one
  that caused the rest.
- **The page shows code instead of the tracker.** Revisit
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md)
  and check the `.html` filename.
- **`git add` says `fatal: pathspec … did not match any files`.** You are
  either in the wrong folder or typing a different name than the file has.
  Run `ls` (or `dir` on Windows) to see the real filename and use that.
- **The result differs from the table.** Report one row with exact
  evidence. Do not ask “fix everything.”
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors.

## Reflect without AI

Close the chat and answer in your own words:

1. Which part of the specification prevented an unwanted feature?
2. Which check caught something you might otherwise miss?
3. What did the AI change that you rejected or corrected?
4. What would you specify more clearly next time?
5. **Where was your confidence highest and your result wrong?** Look at
   the column you filled in before running anything. What did you trust,
   and why did you trust it? This is the one question on the path that
   measures the thing this whole site is about — the gap between feeling
   sure and being right — and you cannot answer it by having followed
   instructions.

Save the answers beside the code. They are evidence that you learned the
method, not only that a tool produced a page.

**Keep the evidence packet, not just the counter.** Save the brief, filled
table with confidence guesses, deliberate failure, and your independent
reflection. That record demonstrates the method. To compare it with a
complete packet containing a failure and a rejected AI change, read
[Example: a finished evidence packet](./example-evidence-packet.md).

<details>
  <summary>What a strong answer names</summary>

- **On what the spec blocked** — A strong answer quotes the line that did the
  work — the out-of-scope list (accounts, streaks, reminders, sharing, cloud
  storage) or the "no framework, login, analytics, network request, or personal
  data" constraint — and names the feature it stopped and the slice request
  where it showed up. *Thin:* "The constraints kept it simple," with no feature
  named and no moment it was refused.
- **On the check that earned its row** — A strong answer names the row —
  Boundary (reload, then Undo), Cancel reset, the Space observation, or one of
  the two rows you added — says what it exposed, and says why you would not have
  tried that action unprompted. *Thin:* "The table was useful," or naming a row
  that passed without saying what it would have caught.
- **On the change you pushed back on** — A strong answer names the request that
  produced it, the exact overreach (Undo arriving with rewritten styles, the
  count buried where you could not point at it), how you spotted it via `git
  diff` or `tracker-step4.html`, and the smaller patch you asked for instead —
  or, on the recorded route, the difference you logged between your four-step
  plan and the recorded one. *Thin:* "It added extra things, so I asked again,"
  with no request quoted and no account of how you compared versions.
- **On the wording that slipped** — A strong answer picks one criterion that
  resisted becoming a table row with an observable expected result — the way
  criterion 5's "work with a keyboard" had to become three separate observations
  — and rewrites it so a stranger could mark it pass or fail without asking you.
  *Thin:* "I would be more detailed next time," with no criterion quoted and no
  rewritten sentence.
- **On confident and wrong** — A strong answer cites the row and the number you
  committed to before running ("Boundary, 5"), what happened instead, and the
  actual source of the trust — you had read the handler, or Add worked so you
  assumed Undo shared its state; if nothing was both confident and wrong, it
  names a step-7 prediction that missed and what that says about the row.
  *Thin:* "I was mostly right," restating results without naming a confidence
  number you wrote down beforehand.

</details>

## What you learned

You turned a need into acceptance criteria, made the AI plan before
coding, built in reviewable slices, tested from the specification, proved
a check could fail, and reflected on evidence. That process scales much
further than this tracker.

## Next step

Compare your work with
[a finished evidence packet](./example-evidence-packet.md), including its
recorded failure and rejected AI change. Do not make your results match the
example; use it to notice evidence your own packet may be missing.

Noticed that your tracker forgets everything on refresh? That is the
[Data & APIs module](tutorials/data-and-apis/index.md) — its final
lesson upgrades exactly this tracker with real persistence, in a
browser lane and a computer lane.

## Teaching source

This project adapts CMU's public progression from requirements and development
specifications to front-end implementation and testing. In particular, its
[front-end activity](https://ai-developer-tools.github.io/assets/pdfs/08-front-end-dev.pdf)
connects a user story, wireframe, and development specification to code, while
its [testing material](https://ai-developer-tools.github.io/assets/pdfs/17-software-testing.pdf)
starts from requirements and asks learners to run and review tests. The
one-file tracker, checks, and wording are the hub's own.
