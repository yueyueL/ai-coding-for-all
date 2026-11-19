---
title: Run and change a small program
sidebar_position: 2
description: Create a real project folder, open it in a terminal, inspect where you are, and rerun one visible change without installing a coding tool.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides]
---

> **Status: experimental.** The macOS route has been walked through from a
> clean folder. The equivalent Windows PowerShell and Linux routes use built-in
> tools, but still need independent device walkthroughs.

**Result:** one project folder containing a page you can run and change, plus a
terminal that is looking at that same folder · **Time:** 20–30 minutes ·
**Device:** computer · **Cost:** free · **Account:** none

AI coding tools talk about files, folders, terminals, and “the current
directory” as though everybody already knows them. This tutorial makes those
words concrete. You will create one small program without AI, see it in two
different ways, change it, and run it again.

## The mental model

Your **project folder** is a container. It keeps the files for one piece of work
together. You can look inside that container in two ways:

- A file browser such as File Explorer or Finder shows icons you click.
- A [terminal](start-here/glossary.md#terminal-command-line) shows the same
  place as text and accepts typed commands.

The terminal is not a separate computer and it does not contain another copy
of your files. When both views show `index.html`, they are looking at the same
file.

```mermaid
flowchart TD
accTitle: One folder, two views, one current directory
accDescr: Finder or File Explorer and the terminal look at the same project folder. Commands only touch those files when the terminal's current directory is that folder. After a change you reload the same file; you do not create a second copy.
    A[Project folder on disk] --> B[File browser view]
    A --> C[Terminal view]
    C --> D{Current directory is the folder?}
    D -->|no| E[cd into the folder first]
    E --> C
    D -->|yes| F[Edit the file]
    F --> G[Reload the same path]
    B --> F
```

**Phase — create and run one file**

## 1. Create one project folder

In your normal file browser:

1. Go to your Desktop or Documents folder.
2. Create a new folder named exactly `ai-coding-practice`.
3. Open that folder. It should be empty.

The name uses hyphens instead of spaces so your first terminal commands stay
simple.

**You should have:** one empty folder called `ai-coding-practice`.

## 2. Put a small program inside it

Open a plain-text editor:

- **Windows:** Notepad.
- **macOS:** TextEdit, then choose **Format → Make Plain Text**.
- **Linux:** any plain-text editor already installed.

Paste this complete page:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>My practice project</title>
  </head>
  <body>
    <h1>My first project folder</h1>
    <p>I have run this page 1 time.</p>
  </body>
</html>
```

Save it **inside** `ai-coding-practice` with the name `index.html`. The
`.html` ending matters.

**You should have:** the folder contains one file named `index.html`, not
`index.html.txt`.

## 3. Run the program

Double-click `index.html`. Your browser should open a page that says:

> My first project folder  
> I have run this page 1 time.

The file is text; the browser is the program that reads that text and displays
the page. “Run the page” means asking the browser to do that job.

Keep the browser tab open.

**Phase — connect the terminal to that folder**

## 4. Open a terminal in the same folder

Choose the instructions for your computer.

### Windows PowerShell

1. Open `ai-coding-practice` in File Explorer.
2. Click the address bar, type `powershell`, and press Enter.

A blue or black PowerShell window should open at that folder.

### macOS

1. Open the Terminal app.
2. Type `cd ` — the letters `cd` followed by one space, but do not press
   Return yet.
3. Drag the `ai-coding-practice` folder from Finder into the Terminal window.
   Its full location appears after `cd `.
4. Press Return.

### Linux

Many file managers offer **Open in Terminal** when you right-click inside the
folder. If yours does not, use the macOS method above: type `cd `, drag the
folder into the terminal if your desktop supports it, then press Enter.

`cd` means **change directory**. A directory is another word for a folder.

## 5. Prove which folder the terminal can see

Run these commands one at a time:

```text
pwd
ls
```

`pwd` means **print working directory**: show the folder the terminal is
currently working in. Its output should end with `ai-coding-practice`.

`ls` means **list**: show what is inside that folder. Its output should include
`index.html`.

PowerShell may format the list as a table; macOS and Linux usually show a short
line. The appearance is not important. The folder name and file name are the
evidence.

**You should see:** both your file browser and terminal point to the same
folder and the same `index.html`.

## 6. Leave the folder and return

Move up to the folder that contains your project:

```text
cd ..
pwd
```

The output of `pwd` should no longer end with `ai-coding-practice`. Now return:

```text
cd ai-coding-practice
pwd
ls
```

You should see the project folder location and `index.html` again. You have
just navigated the file system using text instead of icons.

**Phase — change, rerun, and read one failure**

## 7. Change and rerun the program

Return to your text editor. Change:

```html
<p>I have run this page 1 time.</p>
```

to:

```html
<p>I changed this file and ran it again.</p>
```

Save the file, return to the browser, and refresh the page.

**You should see:** the new sentence. If the old sentence remains, check that
you saved the file inside `ai-coding-practice`, then refresh again.

## One useful failure

In the terminal, deliberately ask for a folder that does not exist:

```text
cd folder-that-does-not-exist
```

You should get an error such as “cannot find path” or “no such file or
directory.” Read it before doing anything else: it names the operation (`cd`)
and the missing folder. Now run `pwd`. You are still safely in
`ai-coding-practice`; a failed `cd` did not move or delete anything.

## If something goes wrong

- **`pwd` is not recognized.** You probably opened the older Windows Command
  Prompt instead of PowerShell. Close it and use the File Explorer address-bar
  route above.
- **`ls` does not show `index.html`.** Your terminal is looking at a different
  folder. Run `pwd`, compare it with the file browser, then repeat step 4.
- **You see `index.html.txt`.** In Notepad, save again with file type **All
  files** and the exact name `index.html`. On Windows, enable **View → Show →
  File name extensions** so the real ending stays visible.
- **The browser shows code as text.** The file is probably rich text or has the
  wrong ending. Reopen the plain-text instructions in step 2.
- **A path contains spaces and `cd` fails.** Put the full path inside quotation
  marks, or keep using the deliberately space-free `ai-coding-practice` name.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and terminal errors like these in one place.

## What you learned

You now know the bridge ideas many tutorials skip:

- a project is a folder containing related files;
- a file browser and terminal can show the same folder;
- the terminal always has a current working directory;
- `cd` changes that directory, while `pwd` and `ls` let you verify it;
- changing a file, saving it, and rerunning it are separate actions.

No AI was needed. When an assistant later says “open a terminal in the project
directory,” you can verify that location yourself.

## Next step

Break a tiny page on purpose and learn to use the evidence it gives you:
[Read your first error message](./read-your-first-error-message.md).
