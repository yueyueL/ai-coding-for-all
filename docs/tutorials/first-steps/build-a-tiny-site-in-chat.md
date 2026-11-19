---
title: Build a tiny site, entirely in chat
sidebar_position: 3
description: Make a real one-page site about something you care about — described, seen, and improved in conversation, with nothing to install.
level: newcomer
language: English
cost: free
tutorial_status: established
tags: [newcomer, free, guides, low-bandwidth]
---

**Result:** a real one-page site about something you care about — made, seen, and improved without installing anything · **Time:** about 45 minutes · **Device:** phone or computer · **Cost:** free · **Account:** a free chat tool for the main route; a no-account route is at the end of this page

## What you need

- A free AI chat tool, the same one you used in
  [your first conversation](tutorials/first-steps/your-first-conversation-with-an-ai.md).
  **If you took the no-account route there, use
  [the no-account route below](#if-you-cannot-register-for-anything-today)
  instead** — you keep the whole lesson, and you type more of it.
- A way to see a page running. Any route from
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md) works.
- A subject. That's the next step.


## 1. Pick something you actually care about

A hobby, your town, your
family's recipes, a team you follow. This matters more than it sounds:
a real, safe subject makes flaws obvious. If you send content to chat, use
only material you own and are comfortable sharing; omit names, contact
details, private stories, and school/work material. **You should have:** one
subject and three things you want to say about it.
## 2. Ask for the whole page in one message

Say what the page is, name
your three sections, and add the constraints. For example:

> Build a one-page website about my grandmother's dumpling recipes.
> I want three sections: a short welcome, the three recipes with
> ingredients, and a note about where the recipes come from. Keep it
> one file, no frameworks, mobile-friendly, with a warm and simple
> design.

("No [frameworks](start-here/glossary.md#framework)" means no large bundles
of pre-made code — just a plain page you can read and carry anywhere.)
**You should see:** one complete block of code, starting with
something like `<!DOCTYPE html>`.
## 3. See it run

Use whichever route worked for you last time — a live
preview in the chat, an online editor, or a saved file. **You should
see:** your page, with your three sections, in roughly the design you
asked for. Made-up example text is fine for now.
## 4. Improve it in small steps — one change per message

Try, in order:
"change the colors to blues and grays", then "add a fourth section
with a short list of tips", then "make the main heading bigger on
phones". After *each* message, look at the running page before sending
the next. **You should see:** exactly one thing different each time.
That's the point of small steps — when something breaks, you know
which change did it.
## 5. Make it yours

The AI filled your sections with invented text.
Replace it: paste your real recipes, your real words about your town,
your real tips. You can edit the code directly or tell the chat "here
is the real text for section two, use it word for word". **You should
see:** a page that only you could have made. The AI builds the
structure; the substance has to come from you.
## 6. Stretch (optional)

Ask: "make one thing on this page
interactive, and explain what you added". Read the explanation before
admiring the result — the explanation is the lesson.

## If you cannot register for anything today

Some tools are unavailable in some countries, some want a phone number,
and some days nothing works. You are not skipping this tutorial — you
are doing the version where you write the page instead of asking for it.
Keep the worked page from the "if you cannot register" section of
[your first conversation](tutorials/first-steps/your-first-conversation-with-an-ai.md)
open for reference, work through steps 1 and 5 above exactly as
written, and replace steps 2, 3, and 4 with these:

1. **Type the skeleton yourself.** In your editor or online editor,
   start from this and fill in your own subject and three section
   titles:

   ```html
   <!DOCTYPE html>
   <html>
     <head>
       <meta name="viewport" content="width=device-width, initial-scale=1">
     </head>
     <body style="font-family: sans-serif; max-width: 40em; margin: 2em auto; padding: 0 1em;">
       <h1>My subject</h1>
       <h2>Section one</h2>
       <p>Write here.</p>
       <h2>Section two</h2>
       <p>Write here.</p>
       <h2>Section three</h2>
       <p>Write here.</p>
     </body>
   </html>
   ```

   **You should see:** a plain page with your heading and three
   sections. Plain is fine. Plain is a page.
2. **Make one change per save.** In this order, and running the page
   after *each* one: change `sans-serif` to `serif`; change
   `max-width: 40em` to `max-width: 25em` and watch the text column
   narrow; then change `<h1>` to
   `<h1 style="color: darkslateblue">`. **You should see:** exactly one difference each
   time. That is the same discipline as one-change-per-message, and it
   is the actual lesson of step 4 — the AI was never the point.
3. **Break it on purpose, then fix it.** Delete the `<` from one
   `</h2>`, save, and reload. Something will look wrong. Put it back.
   You have now seen that a page is text, and text can be wrong in
   ways nothing warns you about.

Everything you skip here is the *conversation*, not the building. When
a chat tool becomes available, come back and do the live version — the
half you are postponing is asking for changes in words, and it is
easier once you know what the words have to produce.

## If something goes wrong

- **The page came back broken or half-blank.** Tell the AI exactly what
  you see — "the page is blank below the heading" — and paste any error
  message after removing API keys, tokens, passwords, personal data, private
  file paths, and confidential code. Vague reports get vague fixes.
- **You asked for one change and it rewrote everything.** Say: "change
  only the header, keep the rest exactly the same". AI tools sometimes
  regenerate the whole page unless you say exactly what must stay the same.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and environment
  errors.

## What you learned

You ran the describe → see → refine loop on something real, not an
exercise. You made changes one at a time, so you could always tell what
each one did. And you saw where the AI's part ends: it is fast at
structure and style, but the content that makes the page worth reading
came from you.

## Next step

You can now make things with an AI. Before you go further, learn how to
check it when it may be wrong:
[try to catch the AI being wrong](tutorials/first-steps/catch-the-ai-being-wrong.md).
