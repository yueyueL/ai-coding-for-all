---
title: Save and run your first page
sidebar_position: 2
description: You asked an AI for a web page and got code back. Here is how to actually see it — on a phone or on a computer, free, in a few minutes.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides]
---

**Result:** the page an AI wrote for you, running where you can see and
tap it · **Time:** about 10 minutes · **Device:** phone or computer ·
**Cost:** no payment required · **Account:** none for the computer-file
route or for running HTML in the linked Tryit editor; saving or publishing
online is a separate choice.

You asked an AI to build a small web page, and it answered with a block of
code. This page shows how to turn that block into something you can
actually see and tap. Every route here is free and takes a few minutes.

:::note[Where you are]
This is a ten-minute detour, not a new chapter. Most people arrive from
step 4 of [your first conversation with an AI](tutorials/first-steps/your-first-conversation-with-an-ai.md),
which is item 2 of Stage 1 on the
[full path](start-here/paths/the-full-path.md#stage-1).
The guided-path progress panel does not follow you onto this page — you
have not fallen off the road. Pick one route below, get your page
running, then go back and finish the step you left.
:::

## Why this step gets skipped

"Save it as an HTML file and open it" is easy to say and surprisingly
hard to do the first time — especially on a phone. This is the missing
step between *the AI wrote code* and *I built something*.

The three routes below are alternatives, not a sequence. A working
preview ends the page; only a missing preview sends you on.

```mermaid
flowchart TD
accTitle: Pick one route that shows the page
accDescr: If the chat can preview the HTML, stop there. If not, a computer can save a local file and open it with no account, while a phone without a preview uses an online editor, and any route that asks for payment is abandoned for another free path.
    A[AI returned HTML] --> B{Chat preview works?}
    B -->|yes| C[Use the preview and stop]
    B -->|no| D{On a computer?}
    D -->|yes| E[Save as .html and open the file]
    D -->|no| F[Online editor if it stays free]
    F --> G{Asks for payment?}
    G -->|yes| I[Leave it; try preview or a computer]
    G -->|no| H[Replace the example and select Run]
```

## The zero-file way (try this first)

Some chat tools show runnable HTML beside the conversation. The feature
name and availability change, so treat this as the shortest route when
you can see it—not as a requirement.

1. After the AI writes the code, ask: **"Can you show this page as a live
   preview?"**
2. If your tool offers a preview, open it and tap or click around. You
   should see the heading and any button or color change you requested.

If the preview appears, you are done — skip the rest of this guide. If
your tool cannot preview, use one of the routes below.

## The online-editor way (phone or computer)

An online code editor runs the page in your browser, without an install.
Provider rules can change; this lesson never requires you to enter
payment details.

1. Open [W3Schools' HTML Tryit editor](https://www.w3schools.com/html/tryit.asp?filename=tryhtml_default).
   It starts with an example and a **Run** button. You need no account or
   payment to edit and run this practice page; saving or publishing it
   online is optional.
2. Ask for **one complete HTML file** if the AI gave separate HTML, CSS,
   and JavaScript blocks: "Return one complete HTML file, starting with
   `<!DOCTYPE html>`, with the styling and JavaScript inside it."
3. Copy that complete file. Use the chat's copy button if it has one, or
   your device's text-selection controls. Copy the code itself, from
   `<!DOCTYPE html>` through `</html>`, without the surrounding backticks.
4. Select all the existing example **inside the code pane** and replace it
   with your copied code. Do not add it after the example.
5. Select **Run**. Find your page below the code on a phone or beside it
   on a wider screen, then try its button. After changing the code, select
   **Run** again — editing alone does not refresh this preview.
6. Keep a copy of your working HTML in a note or text file before closing
   the tab. A running preview does not mean your code has been saved.

Editor route checked 2026-10-20. W3Schools'
[editor guide](https://www.w3schools.com/html/html_editors.asp) explains its
free HTML editor. If its layout does not match these steps,
[tell us](/docs/help/report-a-problem#where-to-send-it) and use another route
on this page. For a computer keyboard route, use the plain-text file steps
below; an online code editor's keyboard behavior can differ from the page
you are testing.

## The real-file way (computer)

This route teaches the important relationship between a file on your
computer and the page your browser displays.

1. Open a plain-text editor. **Windows:** Notepad. **Mac:** TextEdit — but
   first open **Format → Make Plain Text**, or the file will silently be
   saved in the wrong format. Any code editor, like VS Code, also works.
2. Paste the AI's code.
3. Save the file as `mypage.html` — the name doesn't matter, the `.html`
   ending does. Choose an easy place to find, like your Desktop or
   Downloads folder.
4. Find the file and double-click it. It opens in your browser as a real
   page.
5. To change it: edit the file, save, and refresh the browser tab. Before
   asking the AI for another change, save the working version under a
   second name — that copy is what you return to if the next change
   breaks it.

## The real-file way (phone, optional)

Honest answer: working with files on a phone is clumsy, which is why the
preview and online-editor routes above are usually better. If you want to
try anyway:

- If your phone already has a trusted plain-text editor, save the code as
  `mypage.html` and try opening it from the phone's Files app. The hub's
  [phone route](start-here/paths/limited-device.md#phone-lane) names vetted
  options — Acode and
  Spck Editor for local files;
  vscode.dev in a browser when you have a
  connection.
- Do not install the first unknown "HTML editor" an AI suggests. Check
  the publisher, permissions, and reviews—or stay with the online-editor
  route.

## If something goes wrong

If you ask a chat to inspect code or an error, use only practice code or code
you are allowed to share. Remove API keys, tokens, passwords, personal data,
private file paths, and confidential code first.

- **You see code instead of a page.** Confirm the filename ends in
  `.html`, not `.txt` or `.html.txt`, and that the editor saved plain text.
- **The page is blank.** Return to the original complete code block and
  copy it again from the opening `<!DOCTYPE html>` through the final
  `</html>`.
- **A button does nothing.** In Tryit, select **Run** after replacing or
  changing code. For a local file, save it and refresh the browser. If it
  still fails, paste the smallest safe version of the code
  into the chat and say what you expected and what happened.
- **The online editor is uncomfortable on your phone.** Stop there. You
  have not failed; use the preview route now and return to files when you
  have access to a larger screen.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and the phone-specific snags.

## What you learned

HTML code is text until a browser or preview runs it. A filename ending,
a save, and a refresh are separate steps. You also learned to keep a
known-working copy before asking for another change.

## Good to know

Whatever route you choose, close the loop the way
[your first conversation](tutorials/first-steps/your-first-conversation-with-an-ai.md)
showed: ask the AI to explain what each part of the code does, then
change one small thing and look at the result. If the page doesn't work,
paste a redacted error message back into the chat and ask — fixing it is part
of the lesson, not a failure.

## Next step

If you came here from
[your first conversation](tutorials/first-steps/your-first-conversation-with-an-ai.md),
return to it and make the one small change in step 5 — that loop is the
lesson. If you arrived some other way, continue to
[build a tiny site about something you care about](./build-a-tiny-site-in-chat.md).
