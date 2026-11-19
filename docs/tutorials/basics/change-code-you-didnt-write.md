---
title: Change code you didn't write
sidebar_position: 5
description: Take a small program someone else wrote, understand it first, make one safe change, and prove the change worked.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides]
---

**Result:** you take a small program you did NOT write, understand it, make one change to it, and prove the change worked · **Time:** ~30 minutes · **Device:** phone or computer · **Cost:** free · **Account:** a free chat AI for the main route; [a no-account route](#if-you-cannot-register-for-anything-today) is at the end, and the code you need is already on this page

Most real software work is not writing new code from a blank page. It is
opening code someone else wrote, working out what it does, and changing
one part without breaking the rest. This tutorial gives you a tiny
program to treat as "not yours" — so you practice the order that matters:
understand first, then change, then verify.

The first run is a baseline, not setup. A broken second run goes back
to that baseline, not to a larger edit.

```mermaid
flowchart TD
accTitle: Change unknown code against a baseline
accDescr: Run the foreign program first so you have a working baseline. Understand it, change one visible thing, and run it again. If the new run matches the baseline plus that one change, stop. If it is worse, go back to the first run instead of stacking more edits.
    A[Run the program unchanged] --> B[Baseline: you saw it work]
    B --> C[Explain it in your own words]
    C --> D[Change one visible thing]
    D --> E[Run it again]
    E --> F{Baseline plus that one change?}
    F -->|yes| G[Keep the change]
    F -->|no| A
```

## What you need

- Any free chat AI — the assistant. It plays one role here, and it is
  worth naming: **explainer, not author.** If you cannot get one today,
  the [no-account route](#if-you-cannot-register-for-anything-today)
  below swaps that role out and keeps the lesson.
- A way to run a small web page — any route from
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md)
  works on a phone or a computer.


## 1. Meet the code

Here is a small page someone else wrote. Do not
study it yet — just paste it into the assistant, ask "run this and
show me the page", or save and run it the way the save-and-run
tutorial showed. You should see a button. Click it a few times: it
counts your clicks, and every fifth click it shows a short message.
Running it before touching it matters: now you have seen it work,
so if something breaks later, you know your change caused it.

```html
<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
  </head>
  <body>
    <button id="tapBtn" style="min-height: 44px; padding: .5em 1em; font: inherit;">
      Tap me
    </button>
    <p id="output">Clicks: 0</p>
    <script>
      let count = 0;
      const btn = document.getElementById("tapBtn");
      const out = document.getElementById("output");
      btn.addEventListener("click", function () {
        count = count + 1;
        if (count % 5 === 0) {
          out.textContent = "Nice! " + count + " taps. Keep going!";
        } else {
          out.textContent = "Clicks: " + count;
        }
      });
    </script>
  </body>
</html>
```

## 2. Understand before you touch

Paste the code again and ask: "Explain
what this code does, part by part, like it's my first project." Read
the reply. Then do the teach-back check: explain it back in your OWN
words — out loud, or to a friend. Where you stumble, ask the assistant
about only that part: "explain just the line with the % sign." You
understand it when you can explain it without looking.

## 3. Plan one small change

Choose a single, visible change. For
example: show the message every 3rd click instead of every 5th, or
change the message words, or change the button text. Keep it small and
visible on purpose — small so it is easy, visible so you can tell
whether it worked. Before any edit, ask one locating question:
"Which part of the code controls the message?" If the answer does
not match what you understood in step 2, ask again before changing
anything.

## 4. Make the change with the assistant

Paste the current code, then
ask for only your one change: "Change this so the message appears every
3rd click. Keep everything else exactly the same." Pasting the real
code matters — now the assistant edits the actual program, not a guess
of it. You should get back the same page with one small difference.

## 5. Verify

Run the new version. Confirm two things: your change
happened (the message now appears every 3rd click), AND nothing else
broke (the counter still counts, the button still works). This is why
a small visible change is worth it — you can check it in seconds. If
something broke, that is normal — that loop is
[debugging](start-here/glossary.md#bug-and-debugging). Say exactly what you
see and paste the relevant error only after checking it contains no secrets
or personal data.

## 6. The quick confidence check

Four questions, no tools, works on a
phone. Answer honestly: *Did it work — did I actually run it? Do I
understand how it works? What could still break it — did I try one bad
input? How confident am I, from 1 to 5?* A low number is information, not
failure — it tells you which part to ask about next.

## Two moves that turn "it ran" into "I checked it"

Running the page proves it did not crash. These two moves are what make the
difference between that and knowing why it works. Both take a few minutes and
need no tools.

**Trace one input on paper.** Pick one concrete value — click 3, say — and write
down what each variable holds as the code runs, line by line. Do it before you
run anything. Where your paper and the screen disagree, one of them is wrong, and
finding out which is the whole exercise. This is also the fastest way to discover
that you did not actually understand a line you had read three times.

**State an invariant.** An invariant is something that must *always* be true, no
matter what happens. In the program above, one is: *the count never goes down.*
Another is: *the message only ever appears when the count is an exact multiple of
the number in the code.* Write yours down, then deliberately run the case most
likely to disprove it — zero, an empty value, a rapid double-click, the boundary
you just identified. A prediction that could have been wrong and survived is
evidence. A prediction that could not have been wrong is not.

Keep both, in your own words: item 10 of the guided path asks for exactly this
kind of record, and the full six-move version — with a worked example and the
diff-reading step — is in
[verify everything](handbook/practice/verify-everything.md), which is the
optional depth branch that goes deeper on the same idea.

## If you cannot register for anything today

Steps 1, 3, 5, and 6 need no account at all — the program is printed
above, and running it, planning a change, verifying it, and rating your
own confidence are all yours. Only steps 2 and 4 use the assistant.
Replace them with these:

**Instead of step 2 (understand before you touch).** Read the code with
a pen. For every line inside `<script>` that does something, write one
short sentence saying what it does — not what it is called, what it
*does*. Two you will have to reason out rather than recognize:

- `count % 5 === 0` — `%` gives the **remainder** after division. `7 %
  5` is 2; `10 % 5` is 0. So this line asks "is the count an exact
  multiple of 5?"
- `addEventListener("click", function () { ... })` — "from now on, every
  time this button is clicked, run the steps between the braces."

Then do the teach-back out loud anyway. Explaining to an empty room
still finds the gap; the gap is the point, not the audience.

**Instead of step 4 (make the change).** Make it yourself. Find the one
character that decides how often the message appears, change `5` to
`3`, save, and run. That is the whole edit. You have just discovered
something the main route hides: once you genuinely understand a small
program, asking an assistant to change it costs *more* keystrokes than
changing it does.

Everything you postpone here is the explaining, not the understanding.
Come back and run steps 2 and 4 with an assistant when you can — and
compare its explanation against the sentences you wrote. That
comparison is worth more than the explanation was.

## If something goes wrong

- **Saving or editing the HTML on a phone feels awkward.** Use the
  [phone route](start-here/paths/limited-device.md#phone-lane) editors —
  Acode, Spck Editor,
  or vscode.dev when you have a connection — or
  the online-editor route from
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md).
- **The assistant rewrote the whole thing.** Ask again, narrowly: "Change
  only X, keep everything else exactly the same." Then compare its answer
  to your original.
- **You don't understand the explanation.** Ask for a smaller piece:
  "Explain just this one line." One line at a time is always allowed.
  If one line at a time still leaves you lost,
  [When you don't understand the code](handbook/practice/when-you-dont-understand-the-code.md)
  has the full sequence of questions to try, and says when to stop asking
  the AI.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and environment
  errors.

## What you learned

Understanding unfamiliar code, then changing it safely, is most of real
software work — and you just did the whole loop on a real (if tiny)
program. The order is the lesson: understand, then change, then verify.

## Next step

Preserve the working version and compare exactly what changed:
[Your first Git commit — or the browser version-pair lane](./your-first-git-commit.md).

Building a [tiny text predictor](./build-a-tiny-text-predictor.md) remains an
optional model-internals branch after the core path.
