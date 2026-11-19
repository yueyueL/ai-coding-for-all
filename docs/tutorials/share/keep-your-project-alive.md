---
title: "Keep your project alive after you publish"
sidebar_position: 8
description: "Publishing isn't the end — free projects rot silently. Build a scheduled GitHub Actions check that pings your page and fails loudly when it's down, learn to read deploy logs, and run a two-minute monthly health check."
level: intermediate
language: English
cost: free
tutorial_status: experimental
tags: [intermediate, free, guides]
---

> **Status: experimental.** The health check, failure path, shell logic, and
> YAML syntax were verified locally. A full scheduled run on GitHub's current
> Actions screens remains untested. If a step differs,
> [report it](/docs/help/report-a-problem#where-to-send-it).

**Result:** an automatic daily check that pings your published page and
turns red — with an email to you — the day it goes down, plus a
two-minute monthly ritual so a dead project never surprises you ·
**Time:** 30–45 minutes · **Device:** computer or phone browser; the
local command practice wants a computer · **Cost:** free · **Account:**
the same free GitHub account · **Prerequisites:**
[publish the page](./publish-with-github-pages.md)

You [published a page](./publish-with-github-pages.md). Here is the part
no one tells beginners: **a free project does not stay up on its own.**
Keys expire, free tiers run out, URLs move — and the failure is silent.
The link in your portfolio still looks fine to *you* (your browser
cached it) while a stranger sees an error. This tutorial gives you a
watchman that notices before they do, and the habit to keep it honest.

## The three ways a free project dies

Almost every quiet death is one of these. Name them now so you recognize
the symptom later:

1. **An expired or revoked key.** If your project calls any API, the key
   behind it can be rotated, hit its cap, or be pulled — and the feature
   that needs it starts failing while the page still loads. What that
   costs and how caps work is the subject of
   [what AI coding costs](handbook/practice/what-ai-coding-costs.md).
2. **An exhausted free tier.** Free hosting and free API tiers have
   limits — build minutes, bandwidth, monthly requests. Cross one and
   the host may pause the site or start returning errors.
3. **A moved or renamed URL.** You rename the repo, change the host, or
   restructure folders, and the old link — the one already in your
   README and your applications — now 404s.

A watchman can't stop these, but it can make sure *you* find out first,
instead of an interviewer clicking a dead link. Your own browser cache
is not evidence that the public page still works.

Those three are about the project itself. Two more are about the account and
the address — a domain that lapsed, account access you lost — and
[operating and maintaining what you build](handbook/practice/operating-and-maintaining-what-you-build.md)
covers them, along with backups you have actually restored and when to
archive a project instead of keeping it alive.

```mermaid
flowchart TD
accTitle: A daily ping notices a dead page before a stranger does
accDescr: A scheduled check requests the published URL. A 200 stays silent. Any other status or a timeout fails the check and emails you. Waiting until the next day and checking again is the whole loop.
    A[Scheduled check] --> B[Request the published URL]
    B --> C{Status 200?}
    C -->|yes| D[Stay silent]
    C -->|no or timeout| E[Fail the check and email you]
    D --> F[Wait until tomorrow]
    E --> F
    F --> A
```

**Phase — prove the signal locally**

## 1. Run the health check by hand

The whole idea reduces to one question a computer can ask: *does the URL
return a healthy response?* `curl` answers it. Run this against your own
published URL (swap in yours), on macOS or Linux:

```bash
curl --silent --output /dev/null --max-time 20 \
  --write-out '%{http_code}\n' https://YOURNAME.github.io/YOURREPO/
```

It prints the HTTP status code and nothing else. **You should see:**
`200` for a healthy page. Here is the exact command run against two real
pages — a live one and a deliberately wrong path — so you can see both
outcomes it distinguishes:

```text
$ curl --silent --output /dev/null --max-time 20 --write-out '%{http_code}\n' https://pages.github.com/
200
$ curl --silent --output /dev/null --max-time 20 --write-out '%{http_code}\n' https://pages.github.com/nope-xyz
404
```

`200` means the page answered. Anything else — `404` gone, `403`
forbidden, `500` server error, or a timeout — means a human should look.
That single distinction is the entire watchman.

**Phase — automate and challenge the signal**

## 2. Make a robot run it every day

You will not remember to run that command daily. **GitHub Actions** will
— it runs workflows on a schedule, free for public repositories. In your
published project's repo, create the file
`.github/workflows/uptime.yml`:

```yaml
name: uptime check
on:
  schedule:
    - cron: "17 8 * * *"
  workflow_dispatch:
permissions:
  contents: read
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Ping the published page
        run: |
          code=$(curl --silent --output /dev/null --max-time 20 \
            --write-out '%{http_code}' "$SITE_URL")
          echo "HTTP status: $code"
          if [ "$code" != "200" ]; then
            echo "Site is DOWN (status $code)"
            exit 1
          fi
          echo "Site is up."
        env:
          SITE_URL: https://YOURNAME.github.io/YOURREPO/
```

Two lines do the real work. `cron: "17 8 * * *"` means "08:17 UTC every
day" — a robot alarm clock. And `exit 1` is the point of the whole file:
when the status is not `200`, the step exits non-zero, which **fails the
workflow** — and GitHub emails you about failed workflows on your own
repos. A green check every morning is silence that means "still up"; a
red X with an email is the watchman tapping your shoulder.

**Why `17` and not `0`?** Scheduled runs queue behind everyone else's,
and GitHub's own documentation names the crowd: "High load times include
the start of every hour", with the advice to "schedule your workflow to
run at a different time of the hour" to decrease the chance of delay.
Any minute that is not `0` will do; the exact number does not matter.

`workflow_dispatch:` also lets you run it by hand from the repo's
**Actions** tab, so you never wait until the next morning to test it.

`permissions: contents: read` gives the job's automatic token the
narrowest access that still works — this job only runs `curl`, so it
never needs to write anything.
[Add a basic CI check](./add-a-basic-ci-check.md) explains why that line
is here, and why it is the one beginners skip.

**What was executed for this page, and what GitHub does:** the shell
logic above was run locally against real pages — it printed `HTTP
status: 200` / `Site is up.` and exited `0` on a healthy URL, and `HTTP
status: 404` / `Site is DOWN (status 404)` and exited `1` on a broken
one. The YAML itself was parsed and validated. What we did *not* run is
the GitHub side — the scheduler firing at 08:17 and the failure email.
That part is GitHub's documented behavior, described here honestly rather
than demonstrated. The YAML above is the exact file that was parsed.

## 3. Turn it on and prove it fails

1. Commit `.github/workflows/uptime.yml` to your repo (through the
   browser: **Add file → Create new file**, paste, commit).
2. Open the **Actions** tab. **You should see:** "uptime check" listed.
   Use **Run workflow** (the `workflow_dispatch` button) to trigger it
   now.
3. **You should see:** a green check, and in the run's log the line
   `Site is up.`

Now prove the alarm actually rings — an untested alarm is not an alarm.
Temporarily change `SITE_URL` to a URL you know is broken (add
`/definitely-not-a-page` to the end), commit, and run it once. **You
should see** the run go red, the log show `Site is DOWN`, and — within a
few minutes — a workflow-failure email from GitHub. Then change the URL
back. You have now seen both states with your own eyes.

**Phase — diagnose and maintain**

## 4. Read the deploy logs when it goes red

A red check tells you *that* it broke; the host's logs tell you *why*.
Every host the hub vets keeps a build-and-deploy log you can open in the
dashboard — that is the first place to look before you change any code:

- [GitHub Pages](tools/hosting-deployment/github-pages.md) — the
  **Actions** tab (and the Pages section of Settings) shows each
  deploy's success or failure.
- [Netlify](tools/hosting-deployment/netlify.md) — the deploy log
  per build, with the reason a build failed.
- [Render](tools/hosting-deployment/render.md) — build and
  runtime logs, useful when a server (not just a static page) is what
  died.

The full set of free hosts, each with its own log view, lives in
[Hosting & deployment](tools/hosting-deployment/index.md). Read
the log top to bottom for the first red line — the cause is usually
above the first error, not at it, the same way you'd
[read an error message](tutorials/basics/read-your-first-error-message.md).

## 5. The two-minute monthly check

Automation catches the sudden death. A slow one — a free tier creeping
toward its limit, a key with an expiry date, a dependency warning — needs
a human glance. And one of the slow deaths is the watchman's own: a
public repository with no activity for 60 days has its schedule switched
off, so the human check has to cover the robot too. Once a month, spend
two minutes:

- **Open your live URL in a private/incognito window** (so you see what a
  stranger sees, not your cached view). Does the page load? Do the
  buttons work?
- **Confirm the uptime workflow is still enabled and still running.**
  Open the **Actions** tab and look at "uptime check": there should be
  runs from the last few days. If GitHub shows it as disabled, turn it
  back on — after 60 quiet days it switches itself off, and that is the
  single most likely way your watchman dies.
- **Glance at your host's dashboard** for any usage warning or a tier
  approaching its cap.
- **If your project uses an API key,** check whether it has an expiry and
  roughly where its usage sits against the cap — see
  [what AI coding costs](handbook/practice/what-ai-coding-costs.md).
- **Confirm the link in your README and portfolio still matches** the
  live URL. Moved URLs are the most preventable death.

Put it on a real calendar. Two minutes a month is the difference between
a portfolio that quietly rots and one that is still true a year later.

> Dedicated uptime-monitoring services exist and some advertise free
> tiers, but their limits change — if you add one, verify its current
> free tier on the provider's own pricing page before relying on it. The
> GitHub Actions check above needs no third-party service.

## If something goes wrong

- **A scheduled run was late, or did not happen at all.** Scheduled runs
  compete for GitHub's capacity: "The `schedule` event can be delayed
  during periods of high loads of GitHub Actions workflow runs", and
  "If the load is sufficiently high enough, some queued jobs may be
  dropped." That is about load, not about your repository. An
  off-the-hour minute helps; treat the schedule as approximate, and
  remember cron is UTC, not your local time. Use the **Run workflow**
  button to confirm the logic itself works.
- **The workflow stopped running weeks ago and nothing failed.** This is
  the one that catches people, and it is a completely separate rule from
  the delays above: "In a public repository, scheduled workflows are
  automatically disabled when no repository activity has occurred in 60
  days." A finished portfolio project is, by definition, a repository
  with no recent commits — so the watchman is switched off, permanently,
  exactly when you have stopped looking. There is no failed run, so
  nothing turns red and no failure email arrives: the silence looks
  exactly like a healthy month. Re-enable it in the
  repository's **Actions** tab: select the workflow in the left sidebar,
  then use **Enable workflow**. The rule is about repository activity,
  so a project you still commit to never reaches it — a finished one
  does, which is exactly why the monthly check in step 5 includes this.
- **No failure email arrived.** Check your GitHub notification settings
  allow email for Actions, and that the run actually went red (a typo
  that makes the *step* error out can look different from a clean
  `exit 1`). The [Help page](help/index.md) covers stuck loops.
- **`curl` says the page is down but my browser shows it.** Your browser
  is likely showing a cached copy. Trust the incognito window and the
  status code over the tab you've had open all week.
- **The status is `200` but the page is visibly broken.** An uptime ping
  only proves the page *answered*, not that it's *correct* — that's what
  the monthly human glance in step 5 is for.

## What this leaves running, and how to stop it

This tutorial starts something that keeps going after you close the tab.
Three things exist afterwards that did not before:

- **A scheduled workflow that runs every day, on your account.** It uses
  GitHub Actions minutes. Public repositories get them at no cost, so on a
  public repo this stays free — but if you ever make the repository
  **private**, the same schedule starts drawing on your account's included
  minutes. Check the limits on
  [GitHub's own billing page](https://docs.github.com/en/billing/managing-billing-for-your-products/about-billing-for-github-actions)
  before you flip that switch.
- **A file in your repository**, `.github/workflows/uptime.yml`. It is
  ordinary source: anyone who can read the repo can read it, including the
  URL you put in `SITE_URL`.
- **A run history in the Actions tab**, and a failed run sends you a
  notification email by default.

To stop it, pick the level you want:

- **Pause it for now** — Actions tab, select "uptime check", then the `···`
  menu and **Disable workflow**. The file stays; nothing runs.
- **Stop the emails but keep the check** — your GitHub notification
  settings, under Actions, turn off failed-workflow notifications.
- **Remove it entirely** — delete `.github/workflows/uptime.yml` and commit.
  Past run logs stay in the Actions tab until GitHub's retention expires;
  there is nothing to uninstall and no account to close.

Nothing here creates a paid subscription, a third-party account, or anything
that can bill you by surprise. The one thing to remember is the private-repo
case above.

## What you learned

You can check a URL with one command, automate the check, prove its failure
path, and start diagnosis from the host's deploy log. You also know that the
watchman itself can stop, so the human check includes its recent runs as well
as the project.

## Next step

Now that each project can stay alive, assemble them:
[the three-project portfolio](./the-three-project-portfolio.md) turns
three finished, still-working projects into one honest page — and a live
uptime check beside each link is exactly the kind of evidence it rewards.
