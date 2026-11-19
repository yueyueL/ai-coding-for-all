---
title: Publish your page with GitHub Pages
sidebar_position: 4
description: "Put one HTML page at a real, shareable URL using GitHub's free hosting — through the browser only, with the privacy decisions made before anything goes public."
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides, tools]
---

> **Status: experimental.** The public-history boundary, filename, and
> incognito verification are checked. GitHub's current menus still need a
> maintainer walkthrough. If a publishing screen differs, stop and check the
> [verified GitHub Pages entry](tools/hosting-deployment/github-pages.md),
> which tracks the official documentation; then
> [reports help everyone](/docs/help/report-a-problem#where-to-send-it).

**Result:** your project page at a real URL anyone can open · **Time:**
30–45 minutes, plus a few minutes of waiting · **Device:** computer or
phone browser (a computer is more comfortable) · **Cost:** free, no
card · **Account:** a free GitHub account, which means an email you can
verify and, if GitHub asks, two-factor authentication — see step 1 ·
**Prerequisite:** one
finished HTML page, like the
[study-session tracker](tutorials/projects/build-a-study-session-tracker.md)
or your [tiny site](tutorials/first-steps/build-a-tiny-site-in-chat.md)

Publishing is optional. A project on your device is already real — but
a URL lets a friend, a mentor, or an application form actually see it.
This tutorial uses only the browser: no terminal, no installs.

## Before anything goes public — the two decisions

**Public means public.** On the free plan, GitHub Pages requires a
public repository: your code *and its whole change history* become
visible to anyone on the internet. So decide now, while it is still
private to you:

1. **Is there anything personal in the files?** Your evidence packet
   and reflection notes can stay on your device — publish the page,
   not your notebook. Real names, locations, and school details in the
   page text are your call to make deliberately.
2. **Is there any secret in the code?** A page that contains an API
   key must not be published — the
   [protect an API key tutorial](tutorials/basics/protect-an-api-key.md)
   explains why removing it later is not enough (history keeps it).
   Our tracker and tiny-site projects contain no keys by design.

```mermaid
flowchart TD
accTitle: Publishing sends both the page and its committed history across a public boundary
accDescr: Files begin only on your device. Uploading and committing them puts the current files and their earlier committed versions in a public GitHub repository, and GitHub Pages publishes the selected current version at a public URL. Deleting the file later can change or remove the site, but it does not reverse the earlier publication or erase the repository's existing history.
    L["Files on your device<br/>private until upload"]
    R["Public GitHub repository<br/>current files"]
    H["Public commit history<br/>earlier versions"]
    P["Public Pages URL<br/>current published page"]
    D["Later deletion<br/>changes or removes site"]
    L -- "upload and commit" --> R
    R -- "Pages publishes branch" --> P
    R -- "commits preserve versions" --> H
    P -. "delete the file later" .-> D
    D -. "does not erase" .-> H
```

**You should have:** a folder with the page you want public and
nothing else.

**Phase — publish deliberately**

## 1. Create the account and repository

1. Create a free account at github.com if you don't have one.
   Two things the sign-up will ask for that no other step on this site
   does, so that they are not a surprise:

   - **An email address you can check now.** GitHub verifies it before
     the account is usable.
   - **Two-factor authentication.** Since March 2023 GitHub has
     required 2FA from accounts that show contributor activity; if you
     are asked, you get an enrollment window with banners asking you to
     enroll, and letting
     it run out means "you will not be able to access GitHub.com until
     you enable 2FA," in GitHub's own words. A free authenticator app
     on your phone (a **TOTP app** — GitHub's recommended primary
     method) is enough; SMS works in supported regions. **Save the
     recovery codes somewhere you will still have them if you lose the
     phone.** This costs no money, and it is the one identity
     requirement on this path.

   If that is more identity than you want to give today, stop here
   without guilt: publishing is optional, your project is already real,
   and [other hosting routes](tools/hosting-deployment/index.md)
   have different trade-offs.
2. Choose **New repository**, name it something simple like
   `study-tracker` (lowercase, no spaces), set it to **Public**, and
   create it.

**You should see:** an empty repository page with your username and
the repository name at the top.

## 2. Upload your page

1. Rename your HTML file to exactly `index.html` — lowercase. This
   name is what makes it open automatically at your URL.
2. **Your README now names a file that no longer exists.** Open it
   before you upload anything: the "How do I run it?" section almost
   certainly says `tracker.html` or `mypage.html`, and that is the
   first thing a stranger reads. Change it to `index.html`, or better,
   to the URL once you have one. Renaming a file and forgetting the
   document that points at it is one of the most common ways a working
   project stops being usable by anyone else.
3. On the repository page, use **Add file → Upload files**, choose
   your `index.html`, and commit the upload with the suggested message.
4. If you wrote a [README](./write-a-project-readme.md), upload
   `README.md` the same way — it becomes the text shown on the
   repository page itself.

**You should see:** `index.html` listed in the repository's file list.

## 3. Turn on Pages

1. Open the repository's **Settings**, then find the **Pages**
   section.
2. Under the source options, choose deployment from a branch, select
   your default branch (usually `main`) and the root folder, and save.
3. Wait a few minutes — this step is genuinely not instant — then
   refresh the Pages settings. GitHub shows the live URL there, shaped
   like `https://yourusername.github.io/study-tracker/`.

**You should see:** the settings page announcing your site's URL.

**Phase — inspect the public result**

## 4. Verify the public result

Open the URL in a **private/incognito browser window** (so you see
what a stranger sees, not what your logged-in session sees):

| Check | Expected |
| --- | --- |
| The URL opens | Your page, not an error |
| The buttons work | Same behavior as on your device |
| On a phone | Readable without sideways scrolling |
| The repository page | Shows only files you intended to publish |

Send the URL to one other person or device before you share it widely —
that is your independent check, and it is the moment the project stops
being a claim and becomes a link.

## If something goes wrong

- **A "404" page (not found).** The three usual causes, in order:
  the file is not named exactly `index.html` (check for `Index.html`
  or `index.html.txt`); Pages is enabled on the wrong branch or
  folder — recheck step 3; or it simply has not finished deploying —
  wait five minutes and refresh. Fix, re-upload if needed, and wait
  again; every save redeploys.
- **The page opens but looks broken.** If your project is more than
  one file, upload all of them, keeping the same folder layout the
  code expects.
- **You published something you shouldn't have.** Deleting the file
  helps but history remains; if a secret went public, treat it as
  leaked — revoke it at the provider, as
  [protect an API key](tutorials/basics/protect-an-api-key.md)
  explains. For personal information, delete the repository entirely
  (Settings, bottom section) and start a clean one.
- **The screens don't match these steps.** Products change under
  tutorials. The
  [GitHub Pages entry](tools/hosting-deployment/github-pages.md)
  links the official, current documentation.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and account
  snags.

## What you learned

You published a real URL only after checking the files and history boundary,
then verified it as a stranger. That inspect-before-publish and verify-after
loop transfers to any hosting service.

## Next step

Add the URL to the top of your [README](./write-a-project-readme.md),
then let it do its real job:
[get first feedback on the project](./get-first-user-feedback.md) from
someone who only has the link.
