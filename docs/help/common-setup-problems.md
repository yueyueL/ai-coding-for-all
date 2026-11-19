---
title: Common setup problems
sidebar_position: 2
description: The handful of environment problems behind most "it doesn't work" moments — what they mean and the calm way through each.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

Most setup failures are one of a small set of problems wearing
different error messages. Find the shape of yours.

Before sharing a command, error, or code with a chat, remove API keys, tokens,
passwords, personal data, private file paths, and confidential code. Keep the
command, generic filename, line number, and smallest safe example instead of
uploading a private project.

## "Command not found"

You typed `python`, `node`, or `git` and the terminal says it doesn't
exist. Either the program isn't installed, or it's installed somewhere
your terminal doesn't look (its **PATH**). Two universal moves: close
and reopen the terminal after any install, and paste the command plus the
redacted error into an AI chat — "I ran X on Windows and got Y,
what's happening?" is a question AI answers well.

## Node and npm

Many tutorials assume **Node** (which runs JavaScript outside the
browser) and **npm** (its package installer, which comes bundled with
Node). If `node` or `npm` reports "command not found," install Node.

Install it one way: download the **LTS** ("long-term support") build
straight from the official site, [nodejs.org](https://nodejs.org). That
installer includes npm. Avoid third-party "easy installer" sites and
random download mirrors — they are a common source of broken or tampered
setups. After installing, close and reopen the terminal, then confirm
both are present:

- `node --version`
- `npm --version`

Each should print a version number. If they do, the tools are installed
and on your PATH. If not, reopen the terminal once more, and only then
paste the redacted error into an AI chat.

## "Permission denied"

The system is protecting a file or folder. On your own machine this
usually means the file is somewhere protected — move your project to
your own user folder (Documents, Desktop) rather than forcing
permissions. Be suspicious of any advice that starts with `sudo` —
that prefix runs a command with full control of your machine, so
understand what the command does before giving it that power, per
[security basics](handbook/practice/security-basics-for-ai-coding.md).

## "Port already in use"

Your app tried to listen where another program is already listening —
usually an old copy of your own app still running. Close other terminal
windows, or ask the AI "how do I find and stop what's using port 3000
on macOS/Windows?"

## Versions don't match

The tutorial says one version; your machine has another; things
disagree. Tell the AI both versions and paste the redacted error — version
translation is one of its most reliable skills. When installing fresh,
prefer the version an official site recommends, not the newest number.
Then check the answer against the documentation for the version you
actually run: for Node, the
[official Node.js documentation](learn/documentation/nodejs-docs.md) entry
shows where to switch the docs to your release and why LTS is the line
to install.

## Package installs that stall or fail on the network

`npm install` or `pip install` that hangs, times out, or ends in
`ETIMEDOUT`, `ECONNRESET`, or proxy errors is usually the network, not
your code — common on campus, office, and metered connections. Try, in
order:

- **Run it again.** A half-finished install often completes on a second
  or third try.
- **Switch networks** if you can — a phone hotspot frequently succeeds
  where a filtered campus or office network blocks the package registry.
- **Stay on the official registry.** Install only from the default public
  registry (npm's or PyPI's). Don't paste in a "faster mirror" a forum
  suggests unless it is the tool's own documented one — unofficial
  registries can serve tampered packages.
- If your network requires a proxy, ask whoever runs it for the correct
  setting rather than guessing.

## Your computer blocked the download

You downloaded an installer and the operating system refuses to open it:

- **macOS** says the app "cannot be opened because it is from an
  unidentified developer" (Gatekeeper).
- **Windows** shows a blue "Windows protected your PC" box (SmartScreen).

Do **not** treat this warning as a routine “click through.” An official
download address is necessary, but it does not by itself prove that the file
is intact. Reopen the vendor's official download page yourself, check the
publisher or signature named by the operating system, and compare a checksum
when the vendor publishes one. Current signed installers from a known vendor
should normally identify that vendor; an unexpected “unidentified” warning is
a reason to stop and investigate.

Never bypass the warning when the file came from a chat link, ad, email,
unfamiliar mirror, or search result you are unsure about. Delete that copy and
start again from the vendor's official documentation. On a managed device,
ask the administrator rather than using **Open anyway** or **Run anyway** to
work around policy.

## On a school or work computer

If the machine is managed by your school or employer, you may simply not
be allowed to install anything: installs fail with a policy or
administrator message that no fix on your side will clear. That is a
permission decision, not a broken setup. Ask your IT team whether they
can install the tool or grant permission, and meanwhile stay on the
browser-only routes — a
[browser chat](tools/chat-assistants/index.md) and the
online-editor steps in the
[limited-device path](start-here/paths/limited-device.md) need nothing
installed.

## API key problems

"Invalid key", "unauthorized", "quota exceeded": check, in order — did
you copy the whole key, is it in the right place (an environment
variable or settings field, never pasted into code), has its free quota
run out today, and did you leave it visible anywhere public? If a key
ever leaks, revoke it on the provider's site and make a new one; if it
reached a commit, [Gitleaks](tools/quality/gitleaks.md) finds the copies
still sitting in your Git history.

The concrete pattern most projects use: put the key in a file named
`.env` in your project folder (one line: `MY_API_KEY=...`), and add
`.env` to a file named `.gitignore` **before your first commit** so git
never uploads it. Ask your AI tool to set this up — "store my API key
in a .env file and make sure git ignores it" — and check both files
exist afterwards.

One honest limit: this pattern protects the key **from git**. It does
not make a key safe inside a web page — any key placed in
browser-delivered code (an HTML or JavaScript file people download) is
visible to every visitor, `.env` or not. Keys belong on a server or in
a tool that runs on your machine; the
[protect an API key tutorial](tutorials/basics/protect-an-api-key.md)
walks the whole boundary.

A second limit, if a coding agent works in that folder: `.gitignore` keeps
`.env` out of Git, not out of the agent, which can read the file like any
other. [What to keep out](handbook/understand/how-tools-see-your-codebase.md#what-to-keep-out)
shows the two ways to close that gap and how to test them.

## On a phone

The problems above assume a computer. The failures phones actually hit:

- **Copying a code block.** Press and hold inside the block, choose
  **Select all**, then **Copy** — many chat tools also put a copy
  button on the block. Losing the first or last line during copying is
  the most common phone bug: check both.
- **No console.** Phone browsers usually hide the developer console.
  Use an online editor's built-in console panel instead — the route in
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md).
- **An online editor demands an account.** Decide if you are
  comfortable registering; if not, use your chat tool's live preview if
  it has one, or save the code for a computer session.
- **You cannot register for any chat service.** Not a dead end — the two
  chat-dependent activities at the start of the core path carry complete
  no-account routes:
  [your first conversation](tutorials/first-steps/your-first-conversation-with-an-ai.md#if-you-cannot-register-for-anything-today),
  and [change code you didn't write](tutorials/basics/change-code-you-didnt-write.md).
  The later project build also has a complete recorded-agent packet. You can
  therefore finish the five-stage path without inventing an account or
  pretending you used a live assistant.
  If you are under 18 and that is *why* you cannot register, read
  [what you can actually sign up for](learn/collections/under-18-and-signing-up.md)
  rather than entering a false age.

## If you type Japanese, Korean, Chinese or Vietnamese

Terminal coding agents draw their own input box in raw mode, and that box
frequently does not cooperate with an input method editor. This is not your
setup. Counted on 2026-09-15 from the projects' own public trackers, searching
issue titles for "IME": **32 open in OpenAI Codex, 24 open in Claude Code, 1 open
in Gemini CLI** — across Windows, Linux with Fcitx5, and macOS.

The failures readers actually hit, each taken from a current issue:

- **Characters go missing or double while composing.** Japanese input delay
  causing 誤入力・文字欠落, and Korean Hangul composition inserting stray
  characters such as `?`, are both open reports against the CLI input box.
- **Jamo do not compose at all** in the terminal UI on Windows — the letters
  arrive separately instead of forming a syllable.
- **Escape cancels your work.** Pressing Escape to close the IME candidate
  window can be read by the agent as "cancel the running task".
- **The first character after a language switch is lost**, or the switch lags a
  keystroke behind.
- **Chinese input breaks after relaunching** in the same terminal session.

What actually works today, in rough order of how much it costs you:

1. **Compose somewhere else and paste.** Write the prompt in an editor or a
   note, then paste it in one action. This sidesteps composition entirely and is
   the workaround most of the open issues converge on.
2. **Use the editor extension rather than the terminal.** The VS Code and
   JetBrains surfaces use the host's normal text input, so composition behaves.
   [Editor assistants](tools/editors/index.md) lists them.
3. **Try a different terminal.** Several reports are terminal-specific rather
   than agent-specific, so the same agent may behave in a different emulator.
4. **Check whether it is already fixed.** These move quickly; search your
   agent's tracker for `IME` before assuming it is permanent.

Two things worth knowing. Writing your *prompt* in English while keeping your
*code and comments* in your own language is a normal working style and costs you
nothing in answer quality. And nothing here affects the web and chat interfaces —
this is specifically the terminal input box.

## Asking for help well

Whether you ask an AI or a human, the same message works. Include: what
you're trying to do · what you expected · what happened instead · the
complete relevant redacted error · the smallest safe code · what you already
tried. Use the redaction boundary above. One honest, complete question usually
beats an hour of guessing — the full skill, with
drills, is in
[Asking good technical questions](skills/asking-good-technical-questions.md).
If what you have is not a setup problem at all,
[when you're stuck](learn/when-you-are-stuck.md) gives the order to try
help in: the error, the official docs, the right forum, then people.
