---
title: Your first open-source contribution
sidebar_position: 5
description: "Make a real, welcomed contribution to someone else's project — a small documentation fix, proposed through GitHub in the browser — and treat the review that follows as the actual lesson."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides, careers]
---

> **Status: experimental.** The method is intentionally screen-agnostic;
> GitHub's current browser-editing UI still needs a maintainer walkthrough.
> If a step no longer matches,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** a real pull request to a real project — most likely a
small documentation improvement — plus your first experience of code
review from a stranger · **Time:** 60–90 minutes (plus days of
waiting, which is normal) · **Device:** anything with a browser ·
**Cost:** free · **Account:** a free GitHub account

Contribution is how strangers end up trusting your work, and it is
the engine the [fellowship programs](opportunities/fellowships-mentorships/index.md)
in our catalog all build on. Your first one should be **small and
almost boring**: a documentation fix. Not because you can't do more —
because docs fixes are genuinely wanted, reviewable in minutes, and
teach the entire contribution machinery with the lowest stakes.

The wait is part of the work. A huge first change or a silent
repository stops you; a change request sends you back to the same
file.

```mermaid
flowchart TD
accTitle: A first contribution is a small change plus a wait
accDescr: You pick a living project that wants help and keep the change to one file and one concern. After you open the pull request, waiting is normal. Change requests send you back to the same file; a merge or a closed request both count as the review lesson.
    A[Find a living project that wants help] --> B{One file, one concern?}
    B -->|no| C[Open an issue instead]
    B -->|yes| D[Edit in the browser]
    D --> E[Open the pull request]
    E --> F[Wait for review]
    F --> G{Maintainer replies?}
    G -->|changes requested| D
    G -->|merged or closed| H[The review was the lesson]
```

**Phase — choose a welcome, bounded change**

## 1. Set your privacy first

Two things are public forever once you contribute: your GitHub
username and the commit's author email.

- Decide **now** whether your account shows your real name — either
  choice is respectable and common.
- In GitHub's email settings, turn on **keep my email address
  private** (GitHub then uses a generated noreply address in
  commits). Do this before your first commit, not after.

## 2. Find a project where contributions are wanted

Not every open repository wants help, and learning to read the signals
*is* the skill:

1. Start from something you actually use or read — a tool from
   [our catalog](tools/index.md), a tutorial you followed, a library
   from a project of yours.
2. Check for a **CONTRIBUTING** file (welcome mat and house rules)
   and a code of conduct. Read both; they tell you how this community
   wants to be approached.
3. Check the pulse: were pull requests merged in recent weeks? Do
   maintainers reply in issues? A repository with 40 open PRs and no
   maintainer replies since last year will swallow your work silently
   — pick somewhere alive.
4. Look at labels like **good first issue** or **documentation** —
   these are explicit invitations. The
   [Good First Issue](/landscape?q=Good%20First%20Issue#landscape-entry-good-first-issue) directory collects
   newcomer-labelled issues across many projects in one place.

## 3. Choose a change you can defend

The best first contributions fix something you *personally hit*: a
command that didn't work as written, a broken link, a confusing
sentence you had to read three times, a typo. That gives your PR the
one thing maintainers value most — a reason. "This confused me; here
is the sentence that would not have" beats any cosmetic sweep.

**Scope check before you touch anything:** one file, one concern. If
your idea needs changes in three places, it is an issue to open, not
a first PR. And if the fix is bigger than a few lines, search the
issues first — someone may have discussed it already, and commenting
"I'd like to fix this" on an existing issue is a perfectly good
opening move.

**Phase — propose one reviewable change**

## 4. Make the change in the browser

GitHub's browser flow handles the machinery you learned in
[git basics](tutorials/basics/your-first-git-commit.md) for you:

1. Open the file on GitHub and choose **edit** (the pencil). GitHub
   automatically creates your own copy of the project — a **fork** —
   because you can't write to someone else's repository directly.
2. Make the edit. Keep it exactly as scoped.
3. **Review your own diff before proposing** — the same
   [read-the-diff habit](handbook/practice/verify-everything.md#paper-trace-and-invariants) you
   use on AI output. Whitespace churn, accidental deletions, and
   editor artifacts are how tiny PRs get rejected.
4. Write the commit message and open the **pull request**. In the PR
   description: what was wrong, what you changed, and why — two or
   three sentences. If an issue exists, link it.

## 5. Disclose AI honestly

If an AI tool wrote or shaped the change, say so plainly in the PR:
*"Drafted with AI assistance; I verified the command runs / the link
resolves / the sentence matches the code."* Some projects restrict
AI-generated contributions — that is their right, and the CONTRIBUTING
file is where they say it. To see the range before you pick a project,
[Open Source AI Contribution Policies (map)](/landscape?q=Open%20Source%20AI%20Contribution%20Policies#landscape-entry-open-source-ai-contribution-policies)
tables about 180 projects' rules, each linked to the project's own text; its
author warns the yes/no columns are a guide, so read the linked policy itself.
Two examples of how far apart they sit:
[LLVM (map)](/landscape?q=LLVM%20AI%20Tool%20Use%20Policy#landscape-entry-llvm-ai-tool-use-policy)
allows AI help but forbids it on issues labelled good first issue, and
[QEMU (map)](/landscape?q=QEMU#landscape-entry-qemu-ai-generated-content-policy)
declines contributions that include AI-generated content. Undisclosed AI text that a maintainer later
recognizes costs you the only currency a newcomer has: trust. The
verification you did is yours; claim *that*.

For code contributions, **do not submit code you have not read and seen run.**
An unread generated patch transfers verification work to a volunteer. You
should be able to explain every changed line and name the check you ran.
Review communities now write this down:
[pyOpenSci (map)](/landscape?q=pyOpenSci#landscape-entry-pyopensci), which
peer-reviews scientific Python packages, asks you not to submit when your own
effort is less than the effort it takes to review, and
[JOSS (map)](/landscape?q=Journal%20of%20Open%20Source%20Software#landscape-entry-joss-reviewers)
judges the human work in a submission — its problem framing and design
decisions.

**Phase — learn from the review**

## 6. Treat the review as the tutorial

What happens next is the part no solo project teaches:

- **Silence for days is normal.** Maintainers are mostly volunteers.
  One polite nudge after a week or two is fine; pestering is not.
- **Change requests are the good outcome.** A stranger read your work
  and told you exactly what a more experienced person would do
  differently — apply the feedback, push the update, say thanks. That
  exchange is the skill being trained.
- **Rejection happens and is information**, not humiliation: wrong
  repo to propose it in, duplicate of existing work, style the
  project doesn't want. Every experienced contributor has closed PRs.
  Read the reason, keep the lesson, keep the fork.
- Assume good faith, write like a guest, and thank the reviewer — the
  [asking-good-questions skill](skills/asking-good-technical-questions.md)
  applies verbatim to PR threads.

## If something goes wrong

- **You can't find the edit button.** The repository may disallow
  browser edits or be archived — pick another target rather than
  fighting the UI.
- **The PR shows changes you didn't intend.** Close it without shame,
  fix your fork, open a fresh one. Nobody is bothered by this.
- **A bot immediately asks you to sign something.** Many projects use
  a contributor license agreement (CLA) — read it; signing is normal
  for large projects, and declining just means choosing a different
  project.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures across every tutorial, and [common setup
  problems](help/common-setup-problems.md) covers installs and account
  snags.

## Reflect without AI

1. What did the maintainer's response (or the silence) teach you about
   this project that its README didn't?
2. Would you contribute there again? Write one sentence on why — that
   judgment is what you are actually building.

<details>
  <summary>What a strong answer names</summary>

- **On what the reply revealed** — A strong answer names something only the
  exchange could show — the actual number of days before a human replied, a CLA
  bot answering first, or a change request citing a house rule that the
  CONTRIBUTING file never mentioned — and says whether the pulse you read in
  step 2 turned out to be accurate. *Thin:* "The maintainers seemed friendly,"
  or a restatement of what the README already said.
- **On going back** — A strong answer prices the loop in concrete terms — how
  long the wait actually was, whether the feedback was specific enough to act
  on, and whether one file and one concern was a scope this project could review
  — rather than reporting whether the PR was merged. *Thin:* A bare yes or no
  attached to how the experience felt.

</details>

## What you learned

You set commit privacy, found an inviting repository, scoped a defensible
change, reviewed the diff, and disclosed AI assistance. Whether the result is
merged, revised, or rejected, the review gives evidence and a loop to repeat.

## Next step

One merged PR — even one honest rejection — is real evidence for
[the three-project portfolio](./the-three-project-portfolio.md). For
the paid, mentored version of this loop, see
[GSoC](opportunities/fellowships-mentorships/google-summer-of-code.md),
[Outreachy](opportunities/fellowships-mentorships/outreachy.md), and
[LFX](opportunities/fellowships-mentorships/lfx-mentorship-linux-foundation.md).
For a free, community-run season that lists no cash prize,
[Social Winter of Code](/landscape?q=Social%20Winter%20of%20Code#landscape-entry-social-winter-of-code)
takes registrations until 31 December 2026 (IST), runs its coding period from
January to March 2027, and gives a certificate for two merged pull requests;
its registration form asks for a phone number and which role you were approved
for.
