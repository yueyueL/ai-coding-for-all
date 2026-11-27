---
title: Report a problem
sidebar_position: 3
description: How to write the smallest report that proves something here is wrong, what must never go in it, and how to handle a security problem responsibly.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

A step doesn't match your screen, a price or sign-up route changed, a
program has closed, a link is dead. Writing that up well takes about two
minutes, and the shape you learn here works for any project's bug
tracker — not just ours.

## The smallest report that proves a problem

A report is useful when someone else can act on it without asking you a
follow-up question. Six lines usually do it:

```text
Page: title or URL
What it says: the exact claim, copied
What I found: what the provider's page or my screen actually showed
Date you checked (and, optionally, your country): when you looked
Official source: link to the provider's own page
Impact: does this block learning, cost money, or create a risk? Why?
```

Each line earns its place. The first two put the contradiction side by
side. **Date you checked** matters because free tiers and program
availability change weekly. Your **country** helps too, because they also
differ by country, but it is optional: an issue is public beside your
GitHub account, so leave it out if you prefer. **Official source** is
what makes the note checkable — the provider's own pricing, docs, or
application page, not a search result or a news article. **Impact**
decides what gets fixed first.

Two accurate lines beat a long complaint. If all you have is "the price
on this page is wrong, the real one is here", send that.

## What never goes in a report

- **Secrets.** API keys, tokens, passwords, recovery codes, session
  cookies. If you have already posted one anywhere public, treat it as
  compromised: revoke it and issue a new one.
  [Protect an API key](tutorials/basics/protect-an-api-key.md) shows the
  habit that prevents this.
- **Your personal data.** Home address, national ID or student number,
  application reference, bank details, full email headers.
- **Anyone else's information.** A classmate's name in a screenshot, a
  private group's messages, a colleague's code.
- **Things you were trusted with.** Private repository contents, paid
  course files, unreleased material.

Screenshots are welcome — crop them to the claim and blank out account
names, keys, and personal details first.

## If the problem is a security one

Security findings go private first, and the detail waits. GitHub's
guidance on coordinated disclosure tells finders to
["first check if there is a security policy for the related repository"](https://docs.github.com/en/code-security/concepts/vulnerability-reporting-and-management/coordinated-disclosure)
and warns against "disclosing the vulnerability before a fixed version of
the code is available".

- **For a project listed here,** find its security policy — projects on
  GitHub keep it in a `SECURITY.md` file, which normally states which
  versions are supported and how the maintainers want vulnerabilities
  reported — and follow the route it gives you.
- **If no policy exists,** GitHub's guidance is to open an issue asking
  for a preferred security contact. Ask for the contact; do not put the
  finding in that issue.
- **Never post** working exploit steps, credentials, or another person's
  data in a public thread, chat room, or social post.

None of this is secrecy for its own sake. It gives the people who can fix
a thing a chance to fix it before it is used against someone. It is also
not a permanent gag: the same GitHub guidance says a reporter may
disclose publicly after a period of time if they tried to reach the
maintainers and got no response, or were asked to wait too long.

### A security problem on this site

Report it privately on GitHub: open the repository's
[**Report a vulnerability**](https://github.com/yueyueL/ai-coding-for-all/security/advisories/new)
form (the **Security** tab, then **Report a vulnerability**). Only the
maintainers can read it, and you need a GitHub account.

1. **Hold the detail everywhere else.** Do not describe the finding in an
   issue, a public thread, or to a teacher, a librarian, or whoever shared
   the link with you. The relay described under
   [Where to send it](#where-to-send-it) is for ordinary reports only;
   passing a security finding through people who cannot fix it is the
   opposite of going private first.
2. **Write your dated note first.** The six lines above, plus what you did
   to observe the problem. Written now, it is accurate; written from memory
   in a month, it is not.
3. **Send it through the private form.** The repository's `SECURITY.md`
   gives the same route and what you can expect after reporting.

If the finding is in **a third-party tool or service listed here** rather
than in these pages, use the provider's own security policy, and tell us
afterward — without the exploit detail — so the entry can carry a warning.

## Where to send it

**Open an issue** in the project's repository:
[choose a form](https://github.com/yueyueL/ai-coding-for-all/issues/new/choose)
for a stale or wrong entry, an accessibility problem, or a resource to
suggest. The form for something wrong or out of date asks for the six lines
above. You need a free GitHub account, and an issue is public the moment you
press the button, so leave out anything from
[the list above](#what-never-goes-in-a-report).

**Without a GitHub account,** send the same six lines to whoever pointed
you here — a teacher, a librarian, a community moderator, the person who
shared the link — and ask them to open the issue for you. Keep your own
dated copy either way: it stops the wrong page from misleading you again
until the fix is published.

**Security findings never go in an issue.** See
[a security problem on this site](#a-security-problem-on-this-site)
above.

**About a person on [People to follow](/people),** your own entry included:
a correction can go in an issue like anything else. To ask privately, for
example to have your entry or your picture removed, use the repository's
[private reporting form](https://github.com/yueyueL/ai-coding-for-all/security/advisories/new)
instead; only the maintainers can read what you send there. GitHub labels the
form for security reports, so start its title with "Listing".

Writing the six lines is worth it either way — that is what turns "this
seems off" into something anyone can act on.

## What a good report causes

The claim gets re-checked against the provider's own page, the entry is
corrected, and its last-checked date moves. Programs that have closed leave
the apply-now catalog and follow the
[closed-opportunity policy](/docs/opportunities#when-an-opportunity-is-closed)
rather than being presented as open, because old links keep sending people to
them.
[How we verify what's here](start-here/how-we-verify.md) is the full
editorial promise you are holding us to.

## Related

- [Suggest a resource](help/suggest-a-resource.md) — for something
  missing rather than something wrong.
- [Asking good technical questions](skills/asking-good-technical-questions.md)
  — the same evidence-first habit, aimed at people who can help you.
- [Security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) — keeping secrets out of
  the places these notes get written.
