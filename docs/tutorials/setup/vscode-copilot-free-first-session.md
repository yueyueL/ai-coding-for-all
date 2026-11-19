---
title: Your first safe session with VS Code and Copilot Free
sidebar_position: 2
description: Turn on the free Copilot route in VS Code, ask one read-only question, judge one suggestion, and check the result yourself.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides, tools, ai-free-tier]
last_checked: "2026-08-27"
---

> **Status: experimental.** Setup was checked in VS Code on macOS, and access
> and data-setting claims were checked against official documentation. Account
> sign-in and full Windows and Linux walkthroughs remain pending.

**Result:** Copilot working in VS Code, one explanation you checked against a
tiny page, and one suggestion you deliberately accepted or rejected ·
**Time:** 25–40 minutes · **Device:** Windows, macOS, or Linux computer ·
**Cost:** free tier · **Account:** free personal GitHub account

This is a first *controlled* session, not a race to let an agent rewrite a
project. You will give Copilot one small file, begin with a read-only question,
and keep the final decision.

```mermaid
flowchart TD
accTitle: Stay on the free Copilot path
accDescr: After sign-in, a paid-plan screen is a stop, not a next step. A read-only question does not change the file. A suggestion is applied only if you accept it, and you check the running page yourself either way.
    A[Open the scratch file] --> B{Asked to pick a paid plan?}
    B -->|yes| C[Stop. Return to the Free route]
    B -->|no| D[Ask a read-only question]
    D --> E[Receive a suggestion]
    E --> F{Accept it?}
    F -->|no| G[Leave the file unchanged]
    F -->|yes| H[Apply the suggestion]
    G --> I[Check the running page]
    H --> I
```

## What you need

- A computer on which you are allowed to install or update software.
- [Visual Studio Code](https://code.visualstudio.com/) and a personal GitHub
  account. Current VS Code releases include the Copilot experience.
- An internet connection for sign-in and model responses.
- No private code, personal data, password, or API key. Use only the scratch
  page below.

If you are on a school or work computer and installation is blocked, do not
try to bypass the policy. Use the [limited-device path](../../start-here/paths/limited-device.md)
instead.

## Before sign-in: know the free boundary

Copilot Free requires no subscription or payment method. The current free
allowance and the individual-plan training policy are on the
[Copilot entry](tools/editors/github-copilot.md), checked 2026-10-22.
The editor shows when the allowance resets. If a screen asks you to choose a
paid plan, stop and return to the Free-plan setup route; payment is not part of
this tutorial.

On GitHub, open **Settings → Copilot** and disable **Allow GitHub to use my
data for AI model training** if that is your choice. An opt-out is not
permission to paste secrets or other people's private data into a prompt.
VS Code's own usage telemetry is a separate switch, on by default; the
[VS Code entry](../../tools/editors/vs-code.md) shows where to turn it off.


**Phase — establish a page you understand**

## 1. Update VS Code and open a clean folder

In VS Code, use **Help → Check for Updates** on Windows or Linux, or
**Code → Check for Updates** on macOS. Then create an empty folder named
`copilot-first-session` and open that folder with **File → Open Folder**.

**You should see:** the empty folder in Explorer.

## 2. Create a page you can understand without AI

In the Explorer, create `index.html` and paste:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Small steps</title>
  </head>
  <body>
    <h1>Small steps</h1>
    <p id="message">One checked change at a time.</p>
  </body>
</html>
```

Save it. Before using Copilot, answer these yourself:

- What text should appear as the large heading?
- What sentence should appear below it?

**You should see:** `Small steps`, followed by
`One checked change at a time.`

**Phase — constrain the assistant**

## 3. Turn on the free AI features

Select the Copilot icon in VS Code's title bar or status area, choose
**Use AI Features**, and sign in with GitHub. If GitHub offers Copilot Free,
choose it; no payment method is needed.

Current VS Code already contains the Copilot integration. If the icon and
**Use AI Features** action are both missing after an update, open Extensions,
search for `GitHub Copilot`, check that the publisher is the verified
**GitHub**, and install it from there. Do not use a lookalike extension.

**You should see:** the Chat view opens without a purchase screen and shows
that Copilot is ready.

## 4. Ask a read-only question first

Open Chat and select the built-in **Ask** agent before sending the request.
Microsoft documents Ask as the choice for questions without changing code.
If Ask is unavailable, stop this chat step and
[check your page without AI](#6-check-the-real-page-not-only-the-chat).
Use the [official agent-picker guidance](https://code.visualstudio.com/docs/agents/run/agent-harnesses#choose-a-built-in-agent)
to investigate; do not substitute Agent or Autopilot for this first session.

Attach `index.html` with **Add Context → Files & Folders**, or type `#` and
select the file. Confirm that `index.html` appears in the chat's attached
context before sending. Opening a file or typing its name in a prompt does
not guarantee that its contents were included.

Then enter:

```text
Read index.html only. Do not edit files or run commands.
In three short bullets, tell me:
1. what visible text the page should show,
2. what the id="message" attribute is for, and
3. one thing this page does not do yet.
```

**You should see:** the predicted heading and sentence.
It should explain that `id="message"` identifies the paragraph for CSS or
JavaScript to find later. The final bullet may vary.

If it misreads the visible text, do not “fix” your understanding to match
the model. Point to the exact HTML and ask it to reconsider.

## 5. Request a suggestion, not an uncontrolled rewrite

Stay in **Ask** and request:

```text
Suggest one replacement sentence for the paragraph.
Keep the meaning friendly, use at most eight words, and do not edit the file.
```

Count the words yourself. Decide:

- **Accept:** manually replace only the sentence between `<p>` and `</p>`.
- **Reject:** leave the original sentence unchanged.

**You should see:** either one small text change you chose, or no file change
and a reason you can state. Both outcomes are successful.

**Phase — verify and record the decision**

## 6. Check the real page, not only the chat

Save `index.html`, then open it in a browser. You can usually right-click
the file in your system's file manager and choose a browser.

Check:

- the heading is still `Small steps`;
- the paragraph shows exactly the sentence you chose;
- there is no unexpected extra text.

The browser is the evidence. A confident chat response is not.

## 7. Record the boundary you just practiced

Complete this note without AI:

```text
Copilot read:
Copilot suggested:
I accepted/rejected it because:
I verified the result by:
```

**If you stopped before chat:** record `Copilot not used`. Keep your browser
check, and return to the Ask setup before starting the agent lesson below.

After the complete chat path, you have a small assisted-development loop:
**predict → ask → judge → change → verify**.

## If something goes wrong

- **There is no Copilot icon:** update VS Code. If it is still absent, install
  only the verified GitHub Copilot extension from VS Code's Extensions view.
- **Sign-in opens the wrong GitHub account:** cancel, sign out of GitHub in the
  browser, and retry with the personal account you intend to use.
- **You see a payment or upgrade screen:** do not enter a card. Return to
  GitHub's Copilot settings and choose Copilot Free. A usage-limit message may
  instead show the monthly reset date.
- **Chat cannot see `index.html`:** save it inside the open folder, attach it
  through **Add Context → Files & Folders**, and confirm the filename appears
  in the attached context before retrying.
- **The suggestion appears as faint inline text:** press `Esc` to reject it.
  Accept with `Tab` only after reading the entire suggestion.
- **A managed device blocks install or sign-in:** that is an account or device
  policy, not a coding failure. Use a browser route or ask the administrator.
- For network, PATH, and installer problems, use
  [common setup problems](../../help/common-setup-problems.md).

## What you learned

You chose a read-only agent, attached the practice file, checked its explanation
against known HTML, and kept the edit decision yourself. You then verified the
real page in the browser. The prompt asks for a limited task; it does not create
a filesystem sandbox. Those distinctions transfer to larger tools and projects.

## Next step

Use the same editor's agent on one bounded change:
[Steer a coding agent through one small change](../projects/steer-a-coding-agent-through-a-small-change.md).
It uses Git as the recovery control, so if you have not made a commit before,
do [Make your first Git commit](../basics/your-first-git-commit.md) first.

## Sources and verification

- [VS Code: Set up GitHub Copilot](https://code.visualstudio.com/docs/setup/copilot)
- [GitHub: Get started with a Copilot plan](https://docs.github.com/en/copilot/how-tos/manage-your-account/get-started-with-a-copilot-plan)
- [GitHub: Plans for GitHub Copilot](https://docs.github.com/en/copilot/get-started/plans)
- [GitHub: Manage Copilot policies and AI-model training](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies)
- [VS Code: Choose a built-in agent](https://code.visualstudio.com/docs/agents/run/agent-harnesses#choose-a-built-in-agent)
  — Ask's read-only role checked 2026-10-20.
- [VS Code: Add files as context](https://code.visualstudio.com/docs/chat/copilot-chat-context#add-files-as-context)
  — explicit file attachment checked 2026-10-20.
