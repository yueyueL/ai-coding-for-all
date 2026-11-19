---
title: Your first conversation with an AI
sidebar_position: 1
description: A hands-on first session with a free AI chatbot, 30–40 minutes — no installs or prior experience needed.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides, prompting]
---

import draft480 from '@site/static/img/figures/first-conversation--draft-and-check-480.webp';
import draft960 from '@site/static/img/figures/first-conversation--draft-and-check-960.webp';
import draft1440 from '@site/static/img/figures/first-conversation--draft-and-check-1440.webp';

**Result:** a real back-and-forth with an AI that ends with a page you
made and changed · **Time:** 30–40 minutes · **Device:** any phone or
computer with a browser · **Cost:** no payment required · **Account:**
most chat tools need a free account and an email address; rules vary by
country, and a worked no-account fallback is at the end of this page.

The best way to understand AI assistants is to talk to one for half an
hour. Two things before you start:

- **You can write in your own language.** Describe what you want in the
  language you think in; keep any code or error text exactly as it
  appears. Clear beats English.
- **Don't want to compare tools?** Open
  [Gemini](tools/chat-assistants/gemini.md) or
  [ChatGPT](tools/chat-assistants/chatgpt.md): both have a free plan that
  works in a phone browser. Any other free option in our
  [chat-assistant directory](tools/chat-assistants/index.md) works for
  this lesson too. Access and registration rules change by country, so
  trust the entry's last-checked notes over anything this page could
  promise. You never need to enter payment details for this lesson: if
  a tool asks you to pay, pick another.

## Why start with a conversation

Reading about AI keeps it abstract. One real conversation makes it
concrete, and it costs nothing.

<figure className="hub-comic-frame">
  <img
    className="hub-comic"
    src={draft960}
    srcSet={`${draft480} 480w, ${draft960} 960w, ${draft1440} 1440w`}
    sizes="(max-width: 996px) calc(100vw - 2rem), 720px"
    width="1440"
    height="960"
    loading="lazy"
    decoding="async"
    fetchPriority="low"
    alt="A learner considers a web-page draft from an AI, then presses the button on the running page to see what actually happens."
  />
  <figcaption>
    Ask for a draft. Run it. Try the button yourself. What you observe is the check.
  </figcaption>
</figure>

## Try these, in order

1. **Ask it to explain something.** "Explain what happens when I type a web
   address and press enter. Assume I am completely new to this topic."
   If the answer is still confusing, reply: "simpler, please."
2. **Ask it to build something.** "Write one complete HTML file that says
   'Hello!' in big colorful letters. Keep any styling and JavaScript in
   that same file, and tell me how to see it on my phone." (A web page is
   written in **HTML**, the language that
   describes a page's headings, paragraphs, and buttons — the
   [glossary entry](start-here/glossary.md#html) is two sentences long.)
3. **Ask it to explain the result.** "Explain what each line of that code
   does, in plain words."
4. **See it run—complete one route here.**
   - **Any device, shortest route:** ask, “Can you show this as a live
     preview?” Open the preview if your chat offers one.
   - **Phone or computer browser:** open
     [W3Schools' HTML Tryit editor](https://www.w3schools.com/html/tryit.asp?filename=tryhtml_default),
     replace the example in the code pane with your complete HTML file,
     and select **Run**. The result is below the code on a phone and beside
     it on a wider screen. Select **Run** again after each edit. Running
     this example needs no account or payment; keep your own copy before
     closing the editor.
   - **Computer, no account:** paste the complete block into a plain-text
     editor, save it as `mypage.html` (not `.txt`), double-click the file, and
     refresh the browser after each save.

   You need only one route. Stuck copying on a phone, saving plain text in
   TextEdit, or looking at a blank page? The
   [save-and-run page](./save-and-run-your-first-page.md) helps with each. It
   is optional, not another step of the guided path.
5. **Change something.** "Now add a button labeled 'Change color' that
   changes the background color when it is used." Before you run it, write
   one line predicting what the button will do, for example "The background
   will change once." Then run it again, and try
   the button two ways: tap or click it, and — if you have a keyboard —
   press Tab until the button is outlined, then press Enter. In Safari on
   Mac, use [Option+Tab](https://support.apple.com/en-ie/guide/safari/cpsh003/27.0/mac/27)
   to reach buttons. A real button works both ways; that is your first
   accessibility check.

   In an online editor, tap or click the running page first so focus leaves
   the code pane. If you need to stay entirely on the keyboard, use the
   computer-file route in step 4.
6. **Record one check.** Write four lines, starting with the prediction
   you made in step 5:

   ```text
   Prediction:
   Assistant's claim:
   Ground truth I observed:
   How I established it:
   ```

   The running page is the ground truth for this behavior. Do not write
   "the assistant said so" on the last line; that would be the same claim,
   not an independent check. (Ground truth is what really happened,
   whatever anyone said would happen.)

You described, it built, you asked why, it taught, and you saw each
change with your own eyes. Describe, see, refine: that is the workflow
this site is about.

## If you cannot register for anything today

Registration walls are real: some tools are unavailable in some
countries, some need a phone number, and sometimes nothing works today.
That does not lock you out of this lesson — it changes the route:

1. **Check a documented no-account door.** The
   [ChatGPT entry](tools/chat-assistants/chatgpt.md) records that
   limited use is available without an account in supported regions,
   and the [Gemini entry](tools/chat-assistants/gemini.md) that some web
   features work without signing in — verify on each page, since access
   rules change.
2. **Or use the worked conversation below.** This is a *recording* of
   the kind of exchange you would have — not a live AI — so you can
   still do the important half of the lesson: run the code, change it,
   and see your change appear.

   > **You would send:** Write a complete web page that says "Hello!"
   > in big colorful letters.
   >
   > **A typical reply:** Here is a complete file. Save it as
   > `hello.html` and open it in any browser.

   ```html
   <!DOCTYPE html>
   <html>
     <head>
       <meta name="viewport" content="width=device-width, initial-scale=1">
     </head>
     <body style="background: navy; text-align: center;">
       <h1 style="color: gold; font-size: 3em; margin-top: 2em;">
         Hello!
       </h1>
       <button style="min-height: 44px; padding: .5em 1em; font: inherit;"
         onclick="document.body.style.background =
         document.body.style.background === 'navy' ? 'darkgreen' : 'navy'">
         Change color
       </button>
     </body>
   </html>
   ```

   Run it with any route in step 4 above, then change one thing yourself — the
   words, a color, the button
   label — and run it again. When a chat tool becomes available to you,
   return and do the live version; asking follow-up questions is the
   half you are postponing, not losing.
3. **Want more practice before continuing?** These two optional tutorials
   also carry no-account sections: the
   [tiny site](tutorials/first-steps/build-a-tiny-site-in-chat.md) has a
   "build it by hand" route, and
   [try to catch the AI being wrong](tutorials/first-steps/catch-the-ai-being-wrong.md)
   has an offline version of all four checking moves. Further on, the
   whole reading path and the
   [tiny text predictor](tutorials/basics/build-a-tiny-text-predictor.md)
   you build entirely yourself need no account at all.

## If something goes wrong

- **You cannot register or the service is unavailable.** Do not use a
  false age, location, or identity. Use the no-account routes above,
  or another option in the [directory](tools/chat-assistants/index.md).
- **The answer has no complete code block.** Reply: "Return one complete
  HTML file, starting with `<!DOCTYPE html>`."
- **The changed page no longer works.** Keep the last version that did
  work. Paste the broken version and describe exactly what changed on
  screen; do not ask for a total rewrite.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers install and account snags.

## What you learned

You completed the basic AI-development loop: describe a small goal,
inspect the answer, run it, ask for an explanation, and change one thing.
The running page—not the confident wording in the chat—is the evidence
that the code works.

## Good to know

No question is too basic, and your own language works in every later
lesson too. Do not paste passwords, private school work,
personal records, or someone else's code into a chat. Answers can
be wrong, so treat surprising claims with healthy doubt. Wording matters
— rephrasing a request often gets a better result, and that skill is
called [prompting](start-here/glossary.md#prompting).

## Next step

Use the page as unfamiliar code and make one bounded change:
[Change code you didn't write](../basics/change-code-you-didnt-write.md).

If you want another first-conversation exercise before continuing, the
[tiny-site tutorial](./build-a-tiny-site-in-chat.md) remains an optional
branch.
