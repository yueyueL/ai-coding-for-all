---
title: Read your first error message
sidebar_position: 3
description: Break a small program on purpose, find the error message in the browser console, and learn to read it before asking the AI for help.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides]
---

**Result:** you will break a small program on purpose, read the error, and fix it — twice · **Time:** ~20 minutes · **Device:** anything with a browser · **Cost:** free · **Account:** none for steps 1–6; only step 7 uses a chat assistant, and it is optional

An error message is not the computer judging you. It is the computer
telling you, as precisely as it can, what went wrong and where. Read
that message before you ask for help — that is what experienced
developers do.

The page can stay silent while the real report lives in the console.
The line number it names is often one below the missing quote.

```mermaid
flowchart TD
accTitle: Find a silent page failure in the console
accDescr: After a change, a page that looks unchanged is not healthy until the console is checked. The top error names a line, the real mistake is often the line above, and a fix is only done when the page is run again and the console is quiet.
    A[Change the code and reload] --> B{Does the page still behave?}
    B -->|yes| C[You are done]
    B -->|silent or wrong| D[Open the browser console]
    D --> E[Read the top error line]
    E --> F[Look at that line and the line above]
    F --> G[Fix the mark you removed]
    G --> A
```

## What you need

- A way to run a small web page — any route from
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md)
  works.
- Optional, and only for the last step: any AI chat assistant, free tier
  is fine. The first six steps are yours alone, and they are the ones
  that teach the skill.


## 1. Get a small page with a button

If you still have a page with a
button that shows a message, reuse it. If you have a page from the
earlier tutorials that does something *else* — changes a color, for
instance — use the one below instead, because the break in step 2
needs a message in quotes. You can also ask an assistant for one:
"Write a tiny HTML page with one button that shows a message when
clicked. One file, HTML and JavaScript together." Either way, run it
the way the save-and-run tutorial showed. You should see the button
work — click it, the message appears.

```html
<!DOCTYPE html>
<html>
  <body>
    <button onclick="showMessage()">Show the message</button>
    <p id="out"></p>
    <script>
      function showMessage() {
        document.getElementById("out").textContent = "Hello from the button!";
      }
    </script>
  </body>
</html>
```
## 2. Break it on purpose

In the code, find the text the message shows
and delete one of the quote marks around it. Run the page again. You
should see the button do nothing at all, or the page look wrong. It
fails silently — no popup, no explanation. This silence is why the
next step matters.
## 3. Open the browser console

This is where errors actually live.
On a computer: right-click the page, choose **Inspect**, then the
**Console** tab — or find "developer tools" in the browser menu. On a
phone, use the online-editor route from save-and-run: online editors
show a console panel of their own. You should see a new line marked
as an error — usually red, always separated from normal output. Read
it slowly. It names a problem and a line number.
## 4. Learn the anatomy

Every error has three parts: **what** went
wrong (the message itself), **where** (a file name and line number),
and often a trail of "called from" lines below. Read the top line
first. Find the line number in your code. Look at that line — and one
line above it too, because a missing quote or bracket often makes the
*next* line fail.
## 5. Fix it yourself

Put the quote back and run again. You should see
the button working and the red line gone from the console. You found
and fixed the problem yourself — that is called
[debugging](start-here/glossary.md#bug-and-debugging).
## 6. Break it a different way

Find the name of the function — the
named block of code — that the button calls, and change it in one
place only. For example, rename
`showMessage` to `showMesage` where the button calls it. Run, click,
open the console. You should see a different error, something like
"showMesage is not defined". Notice the message literally tells you
the missing name. Fix it and confirm the button works.
## 7. Now bring in the AI — the professional way

Break the page once
more, any way you like. Read the error yourself first and form one
guess about the cause. Then copy the complete relevant error after removing
API keys, tokens, passwords, personal data, private file paths, and
confidential code. Paste it into your AI assistant and ask: "Explain this
error, then help me fix it." Compare its explanation with your guess. That comparison —
not the fix — is where the learning happens.

## If something goes wrong

- **No console on your device.** Some phone browsers hide it. Use the
  online-editor route from
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md) —
  online editors show their own console panel in the browser, which
  removes the phone-browser problem. On a phone, the
  [phone route](start-here/paths/limited-device.md#phone-lane) also lists
  Spck Editor,
  Acode, and
  vscode.dev — each can show errors in an
  editor panel rather than the mobile browser menu (layouts vary; if yours
  shows no console panel, tell us).
- **Your error is worded differently.** Browsers phrase things
  differently, and that is normal. The line number still points to the
  right place — start there.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors.

## What you learned

Errors are directions, not verdicts. The console is where they live.
And when you read the error yourself before you ask for help, you
learn from every error instead of just clearing it.

## Choose your next step

- **Computer lane:** put a safety net under the files you are about to change
  with [preserve and compare a working version](./your-first-git-commit.md).
- **Phone/browser lane:** [change code you did not write](./change-code-you-didnt-write.md)
  and keep the Git exercise banked until you have computer access.
- **When there is no error but the answer is still wrong:** Google's
  [Debug JavaScript](/landscape?q=Debug%20JavaScript#landscape-entry-chrome-devtools-debug-javascript)
  tutorial pauses a broken demo calculator on breakpoints in the same
  DevTools you opened here, so you can watch the values go wrong. It is
  on the map; this site read the tutorial but did not work through it.
