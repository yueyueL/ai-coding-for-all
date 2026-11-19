---
title: "Operating and maintaining what you build"
sidebar_position: 10
description: "Software is not done when it runs — the ways a free project dies, dependency drift, backups you have restored, and when to archive well."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-09-20"
---

Every tutorial ends the moment the thing works. Real projects begin
there. Software does not stay working on its own, because nothing around
it holds still: keys expire, free allowances run out, libraries move,
platforms retire the version you built on, and the URL in your portfolio
starts pointing at nothing. This chapter is about the part after "it
works" — what breaks, how you find out, how you get back, and the honest
question of whether you are willing to keep this alive at all.

## The ways a free project dies

Almost every quiet death of a hobby or portfolio project is one of a
short list, and the hands-on version — with a working watchman you can
build — is
[keep your project alive after you publish](tutorials/share/keep-your-project-alive.md).
Three of them are about the project itself.

1. **An expired or revoked key.** Anything your project calls needs a
   credential, and credentials get rotated, capped, or pulled. The page
   still loads; the feature behind the key just stops.
2. **An exhausted allowance.** Free hosting and free service levels have
   limits. Cross one and the host may pause the project or start
   returning errors. What those limits look like and how the billing
   works is [what AI coding costs](handbook/practice/what-ai-coding-costs.md);
   the dated numbers live in the catalog entries, not here.
3. **A moved or renamed URL.** You rename the repository, switch hosts,
   or restructure folders — and the link already sitting in your README,
   your CV, and someone's bookmark now returns an error.

Two more are about the account and the address rather than the code, and
they kill more portfolio links than exhausted allowances do:

4. **A domain that lapsed.** A renewal notice went to an address you no
   longer read, or the card on file expired. The project is fine; the
   name pointing at it is not, and the name is what is printed on your
   CV. Note the renewal date somewhere you will see it, and keep
   auto-renew on with a card that is current.
5. **Account access you lost.** You replaced the phone that held the
   two-factor codes and never saved the recovery codes; the school email
   the account was registered to was closed when you graduated. The
   project runs perfectly and you cannot change a line of it or turn it
   off. Save recovery codes somewhere offline, and register anything you
   want to keep to an address that outlives your institution.

And there is a sixth, more embarrassing one: **the check that was
watching also goes quiet.** GitHub's documentation on
[disabling and enabling a workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)
is explicit that "in a public repository, scheduled workflows are
automatically disabled when no repository activity has occurred in 60
days" (checked 2026-09-20). A scheduled health check on an untouched
project switches itself off at roughly the moment you stop looking.

What unites all of them is silence. Nothing errors on *your* screen. You
find out when a stranger tells you, or when you click your own link
during an interview.

## Yesterday's build worked; today's does not

Your code did not change. The ground under it did. A library you depend
on released a new version, and something it depends on released one too.
A platform retired the runtime version you built against. An API you
call deprecated a field. This is **dependency drift**, and it is why
"it worked on my machine last month" is not a defense.

The single highest-value habit against it is boring: **commit your
lockfile.** npm's official documentation for
[`package-lock.json`](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json)
describes it as a file that "describes the exact tree that was
generated, such that subsequent installs are able to generate identical
trees, regardless of intermediate dependency updates" — with it,
"teammates, deployments, and continuous integration are guaranteed to
install exactly the same dependencies" (checked 2026-09-20). Every ecosystem has an equivalent
file. Commit it, and a rebuild six months from now gives you what you
tested, not what the internet has become since.

A lockfile freezes drift; it does not remove it. You still have to
update, because unupdated dependencies accumulate known security
problems. Update *deliberately*: read what changed, one batch at a time,
run your tests after each, so that when something breaks you know which
change did it. This is a place where an AI is genuinely useful for
reading a changelog and explaining a breaking change — and also a place
where it will describe a version it has never seen with total
confidence. Check the project's own release notes —
[verify everything](handbook/practice/verify-everything.md) applies to
dependency advice exactly as it applies to code.

## Backups you have actually restored

An untested backup is a claim, not a backup. A real one has five facts
attached:

1. **What** is included — and this is where most fail. The database gets
   exported; the uploaded files, the configuration, the schema, and the
   secrets do not. A database restored into an app that no longer knows
   its own settings is not a recovered service.
2. **How often** it runs.
3. **Where** an independent copy lives — independent meaning a different
   account or provider from the thing it is protecting. A backup inside
   the account that gets suspended is not a backup.
4. **When** a restore was last actually performed.
5. **How long** that restore took, and what it produced.

Do it once, on purpose, into somewhere disposable, before you need it.
The first restore always surprises you, and it is much better to be
surprised on a Tuesday afternoon than during an outage. The hands-on
version is [back up and restore a SQLite database](tutorials/operate/back-up-and-restore-sqlite.md):
you lose a database on purpose, restore it, and check the row counts
agree before trusting it — using the data from
[Data & APIs](tutorials/data-and-apis/index.md).

## Knowing what changed

When something breaks, the first useful question is not "what is wrong"
— it is **"what changed?"** Version control converts that from an
exercise in memory into a command you can run, which is most of why
[git and version control](skills/git-and-version-control.md) is worth
the week it takes to internalize. Small commits with honest messages, a
record of which version is live, and the ability to return to the last
one that worked will resolve more incidents than any amount of clever
debugging.

This matters double with AI. An agent that edited twelve files in one
run is untraceable unless you committed *before* it started. The commit
is what makes "undo the last twenty minutes" a real option rather than a
wish, and going back cleanly is the first tutorial in
[the Operate track](tutorials/operate/index.md).

When something does go wrong, the order is: stop the damage first,
return to a known-good version second, understand the cause third.
Investigating a live failure before you have stopped it is how a small
problem becomes a long one — and this is precisely the wrong moment to
let an agent improvise commands against the only copy of your data.

## Logs that help without leaking

You cannot fix what you cannot see, so log enough to reconstruct events:
when it happened, what operation ran, whether it succeeded, and an
identifier you can follow across requests. Then stop. The
[OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
lists what should not be written down, including
"authentication passwords", "session identification values", "access
tokens", "encryption keys and other primary secrets", "bank account or
payment card holder data", and "sensitive personal data and some forms
of personally identifiable information (PII)" — such items should be
"removed, masked, sanitized, hashed, or encrypted" first (checked
2026-09-20).

Logs are a second store of other people's data. Every retention and
deletion promise you made about your database applies to them too, which
is the connection back to
[authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md).
Give the user a stable message and a reference; keep the technical
detail in the protected log.

## The honest maintenance question

At some point, ask yourself plainly: **am I willing to keep this alive?**
Both answers are respectable. The failure is refusing to choose.

**If yes**, it needs three things and not much more: a way for a
stranger to report that it is broken, somewhere you will actually see
that report, and a recurring glance at the dashboard, the key expiry
dates, and the live URL in an incognito window.

**If no, archive it well.** Say so in the README with a date. Turn off
anything that still collects data or spends money. Revoke the keys and
tokens it used. Remove third-party integrations. Delete or export user
data as you promised you would. Point to whatever replaced it, and leave
the code readable. An archived project with an honest note is a stronger
portfolio item than a live link that returns an error — it says you
finished something and closed it responsibly.

The bad outcome is neither: a form still quietly accepting submissions
nobody reads, backed by a key nobody rotates, on an account nobody logs
into.

## An operations note you can write in five minutes

Keep this in the repository, next to the README. It is the whole chapter
in a form you will actually maintain.

```text
Owner and contact:
The one user task that must keep working:
Live URL, and the version behind it:
How to go back to the last good version:
Where backups live, and the date I last restored one:
Keys in use, and when they expire or should rotate:
Domain and hosting accounts, renewal dates, and who can log in:
Where the recovery codes for those accounts are kept:
Where a stranger reports that it is broken:
Next review date — and what would make me archive this:
```

## Go deeper

- **[Google's SRE books](https://sre.google/books/)** — the professional
  version of this chapter, readable online: *Site Reliability
  Engineering*, *The Site Reliability Workbook*, and *Building Secure &
  Reliable Systems*.
- **[NIST Secure Software Development Framework](https://csrc.nist.gov/projects/ssdf)**
  — "a set of fundamental, sound, and secure software development
  practices", free to download.
- **[OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)**
  — the full list of what never belongs in a log.

## Related

- [Operate & recover](tutorials/operate/index.md) — the hands-on track:
  undoing an AI change you did not want, restoring a database from a
  backup you actually tested, and writing the incident note that keeps
  the lesson.
- [Keep your project alive after you publish](tutorials/share/keep-your-project-alive.md)
  — build the watchman that tells you first.
- [Write a small incident note](tutorials/operate/write-a-small-incident-note.md)
  — the one-page record that turns a bad hour into something reusable, and
  answers the interview question about a time something broke.
- [Git and version control](skills/git-and-version-control.md) — the
  skill that makes "what changed?" answerable.
- [Authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md)
  — the obligations that follow your data into backups and logs.

**Next in the handbook:** [Long-term learning directions](handbook/grow/learning-paths.md)
