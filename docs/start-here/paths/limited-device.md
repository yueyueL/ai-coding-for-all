---
title: Path for a limited device or connection
sidebar_position: 5
description: How to follow the free guided path on a phone, a shared computer or an older laptop — what changes at each step, editors that work there, offline practice, and plain answers where nothing fits yet.
level: newcomer
language: English
cost: free
tags: [newcomer, free, low-bandwidth, guides]
---

**Short answer:** yes — the free guided path is a course you can do on a
phone. Every core step works in a phone browser and costs nothing. Start with
step 1, [Safety before you start](../safety-before-starting.md), about ten
minutes; then follow the [full path](./the-full-path.md) the phone way, below.
Want to make something today? [Build a tiny site, entirely in
chat](../../tutorials/first-steps/build-a-tiny-site-in-chat.md) takes about 45
minutes on a phone, with nothing to install.

**That is all you need to begin.** The rest of this page is reference. Come
back to it when a step asks you to save a version, read a page's source or
install an editor.

On a phone, keep each working version as its own dated copy of the whole
file. You can complete the five-stage core on a phone, shared computer, or
older laptop. A phone is slower for long edits, and it will not show that you
can use Git or a desktop terminal, but nothing the path asks you to make is
blocked by that.

**Device:** phone, shared computer, or older laptop · **Cost:** $0 ·
**Outcome:** the same checked project and evidence index as the main path, with
a note saying which route you took.

## Phone route \{#phone-lane\}

Follow the [full path](./the-full-path.md) in order — eight core steps plus two
optional ones. On a phone or in a browser, do them this way:

1. **Chat and page preview:** a phone browser works. Every core activity that
   uses chat also has a recorded or no-account way to do it. If
   your chat cannot preview HTML, follow the [online-editor steps](../../tutorials/first-steps/save-and-run-your-first-page.md#the-online-editor-way-phone-or-computer)
   to replace a complete example and select **Run**.
2. **Preserving a version:** save the complete code in a notes app or local
   editor, add the date and what works, and never overwrite it. Step 4 of the
   path asks for two named versions and a line-by-line comparison. Doing that
   by hand is a complete answer; just do not describe it as using Git.
3. **Keyboard accessibility check:** if you have no keyboard, use the screen
   reader already available on the device and record the exact check you ran.
   Android includes TalkBack; iPhone includes VoiceOver. “Screen reader,
   controls reachable” or “not tested with a hardware keyboard” is honest.
4. **README and evidence:** keep plain text beside the source or in your notes.
   Publishing is optional.
5. **If you publish later:** GitHub can create `index.html` from a paste in the
   browser through **Add file → Create new file**. GitHub documents
   [creating a file in a browser](https://docs.github.com/en/repositories/working-with-files/managing-files/creating-new-files);
   phone layouts can differ, so report a mismatch rather than assuming the
   screen will match.
6. **Reading a page's source:** when a step asks you to open a page's source
   and your phone browser offers no View Source option, long-press the link to
   that page — the
   [reference tracker](pathname:///examples/study-session-tracker.html), for
   example — and choose Download or Save link. Open the saved `.html` file in
   one of the local editors in the table below; that file is the same text the
   step means.

[Save and run your first page](../../tutorials/first-steps/save-and-run-your-first-page.md)
and [Read your first error message](../../tutorials/basics/read-your-first-error-message.md)
are there if you want more practice. The path does not require them.

## A repeatable offline phone practice

This recipe is deliberately small and works without an AI after installation:

1. While connected, install one local editor or shell from the
   table below and save the
   [reference tracker](pathname:///examples/study-session-tracker.html) as a
   local file. Also save this page or copy the seven tracker checks into a
   note.
2. Disconnect. Open the tracker locally and predict one change, such as making
   Add increase by 2.
3. Save `tracker-1-working.html`, then make the change in
   `tracker-2-change.html`. Never overwrite the first file.
4. Run both versions. Record the exact changed line, expected behavior, actual
   behavior, and one boundary check.
5. Reopen the first version to prove recovery. Repeat later with a different
   one-line change.

**What this proves:** local editing, comparison, execution, testing, and
recovery. **What it does not prove:** offline AI assistance, desktop Git,
cross-device compatibility, or that every app/store combination works on your
specific phone. The recipe rests on what each app's own documentation says it
can do. We have not yet walked it ourselves on a range of phones, so a screen
may differ from yours: [tell us](../../help/report-a-problem.md) if a step
does not match.

## Which local phone tool fits?

**What to do first:** follow the [phone route](#phone-lane) steps above, then
pick one editor here — you do not need every app in the table.

- **Shared computer or library PC:** [vscode.dev](/landscape?q=vscode.dev#landscape-entry-vscode-dev) in
  a browser for editing files. For a first HTML page with live preview and no
  signup, use [Playcode's HTML editor](https://playcode.io/html)
  ([Playcode](/landscape?q=Playcode#landscape-entry-playcode)) — preferred over CodePen on
  networks that hit Cloudflare challenges (checked 2026-08-27).
- **Older Windows laptop (non-AI):** [Notepad++](/landscape?q=Notepad%2B%2B#landscape-entry-notepad-plus-plus)
  for a light local editor, and winget on modern
  Windows 10/11 to install tools without noisy GUI wizards. Confirm your OS
  version against each download page before installing.
- **Android phone:** [Acode](/landscape?q=Acode#landscape-entry-acode) for the simplest local editor;
  [Spck Editor](/landscape?q=Spck%20Editor#landscape-entry-spck-editor) if you also want Git on the phone.
  Prefer F-Droid when installing FOSS apps (including
  Termux) without Google Play. If you have a computer nearby,
  scrcpy can mirror and control the phone from the
  desktop over USB without root.
- **iPhone or iPad:** [Spck Editor](/landscape?q=Spck%20Editor#landscape-entry-spck-editor) for editing.
  [a-Shell](/landscape?q=a-Shell#landscape-entry-a-shell) only if you already want a command line.
- **Advanced (skip until the simpler editors work):** [Termux](/landscape?q=Termux#landscape-entry-termux)
  on Android, or [a-Shell](/landscape?q=a-Shell#landscape-entry-a-shell) on iPhone/iPad, for a full local shell.

Listing an app here is not a recommendation. Check its official page and what
your phone and app store currently require before installing.

{/* Maintenance: the rows of this table are re-read against their sources every 90 days (Spck: mobile and privacy; Acode: Android tools; Termux: Android and safety). */}

| Need | App | Important limits | Sources |
| --- | --- | --- | --- |
| Android or iOS source editing plus Git | **[Spck Editor](/landscape?q=Spck%20Editor#landscape-entry-spck-editor)** | The phone app edits ordinary source and can use Git. Its AI-agent path depends on a separate remote/desktop CLI, so it is not offline phone AI. Store privacy declarations are developer claims, not independent audits. | [Official editor documentation](https://docs.spck.io/en/editor), [iOS listing](https://apps.apple.com/us/app/spck-editor/id1507309511) |
| Android visual source editing and preview | **[Acode](/landscape?q=Acode#landscape-entry-acode)** | Local, open-source, **non-AI** editor. Plugins and storage permissions add their own risk; source availability is not proof of zero telemetry. | [Official repository](https://github.com/Acode-Foundation/Acode) |
| Advanced Android local/offline shell | **[Termux](/landscape?q=Termux#landscape-entry-termux)** | A real shell with powerful file, package, and network capabilities; not beginner-simple and not an AI agent. Follow the supported distribution/signing guidance—debug APKs from GitHub use a public test key. | [Official app repository](https://github.com/termux/termux-app), [privacy policy](https://privacy-policy.termux.com/) |

The a-Shell store declaration names VoiceOver, larger text, dark interface, and
contrast support. That is scoped developer-declared evidence for those modes,
not proof of Switch Control, reduced-motion support, or end-to-end
accessibility. vscode.dev, Acode, Spck, Termux, and a-Shell all preserve
ordinary source files; none is presented here as a private offline AI editor.

## Where nothing fits yet

Three questions people ask, where the honest answer is that we have not
verified anything that fits.

### Which AI editor works fully offline on Android?

**None that we have verified.** vscode.dev is a browser editor that needs
the network. Acode and Spck are local phone editors; Termux (Android) and
a-Shell (iPhone/iPad) are local shells. None of them is an offline AI editor —
Spck’s AI-agent path still needs a separate host. A local editor plus checking
by hand gets you part of the way. The words “code editor” do not mean an app
has AI in it.

### Which AI editor supports Windows 7 or a 32-bit computer?

**None that we have verified.** We have not found a current AI editor whose
requirements include Windows 7 or a 32-bit system. Use a browser on a currently supported
device, a library/shared computer, or a non-AI editor that explicitly supports
your exact system. Running code in a browser is a workaround; it does not make
an unsupported operating system safe.

### Which free native-mobile AI builder exports its source?

**No product we have verified does all three: native-mobile building,
built-in AI, and free source export.** Spck goes part of the way, for native
source editing and Git; its AI runs remotely, as a separate part. A browser app
builder may generate code, but that is a different route with different export
and privacy terms.

## Before downloading or registering

- **Age:** service and store rules differ. Never enter a false age. Check
  [under-18 sign-up routes](../../learn/collections/under-18-and-signing-up.md).
- **Free-message limits:** save working code and the current step before a chat
  quota stops the session.
- **Connection:** use
  [slow-internet tactics](../../learn/collections/offline-and-low-bandwidth.md)
  to download references while a reliable connection is available.
- **Computer access:** a public library may provide a supported browser,
  keyboard, and licensed software. See
  [your library card may be a free tier](../../opportunities/smart-budget/your-library-card-is-a-free-tier.md).
  [Cloud compute](../../opportunities/cloud-compute/index.md) can run code
  elsewhere, but still needs a supported browser, an account, and a connection.

## Complete when

You have a running project, dated recoverable versions, a filled check table,
a README, feedback or the named day-away substitute, and the five-row evidence
audit. In the completion note write **browser/manual lane** unless you actually
performed the Git activity on a computer.
