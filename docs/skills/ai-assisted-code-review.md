---
title: Using AI in code review
sidebar_position: 8
description: How to get a useful AI review of your own work — and where AI review helps or misleads on a team.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, tools]
last_checked: "2026-09-20"
---

AI review tools can read a change in seconds and comment on it. Used
well, they make review faster and sharper — starting with reviewing
your *own* work, which no one else is going to do for you while you
learn. Used lazily, they add noise and false confidence. Reviewing your
own work starts on day one with nothing but a free chat tool; only the
team-and-CI habits near the end of this page are advanced, so save those
for when you're reviewing changes other people wrote.

Before putting a diff, file, or before-and-after version into a chat, use only
material you can share. Remove API keys, tokens, passwords, personal data,
private file paths, and confidential code. If it cannot leave its environment,
use an approved local review route or a human reviewer instead.

## The core moves

**Reviewing your own work** (start here — it works even with a free
chat tool):

- Show the AI a small safe version of your *change*, not your whole
  project — the redacted [diff](start-here/glossary.md#diff) if you use
  [Git](start-here/glossary.md#git), otherwise the redacted before and
  after.
- Ask for severity, not vibes: "Review this change: bugs, missing edge
  cases, security problems. Rank by severity and say what you'd check
  first."
- Use a **fresh chat**, or a different tool — a session that helped
  write the code tends to stay consistent with its own choices. A fresh
  session removes that pull, though it can still share the model's
  blind spots; a second, different tool is the stronger second opinion.
- Confirm each finding against the code before acting, and expect to
  drop most of them: the AI review is a lead, not a verdict. When
  researchers read 31,073 CodeRabbit comments and what the developers
  did next, 36.4% were accepted, 7.3% started a discussion and 56.3%
  were rejected ([the CodeRabbit study](/landscape?q=Is%20Agentic%20Code%20Review%20Helpful%3F%20Mining%20Developers%27%20Feedback%20to%20CodeRabbit%20Reviews%20in%20the%20Wild#landscape-entry-agentic-code-review-developer-feedback)).
  So sort before you fix: each comment is *real*, *noise*, or *right
  about code we meant to write that way*. The third pile is why
  "rejected" does not mean "the bot was wrong" — and why a comment you
  reject is worth one sentence of reply, not silence.

**On a team** (the advanced half — reach for it once you're reviewing
changes other people wrote, inside a shared process):

- Let AI do the first pass — off-by-one errors, unhandled cases, test
  gaps — before a human looks.
- Ask "what does this change actually do?" for fast orientation in
  unfamiliar code.
- Keep a human accountable for every approval. "The AI approved it" is
  not a review — and on GitHub it can now be a setting rather than a
  figure of speech. Copilot code review leaves a *Comment* review by
  default, but an organization whose enterprise allows it can let
  Copilot approvals count toward merge requirements, a control GitHub
  labels public preview
  ([configuring Copilot code review](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review),
  checked 2026-09-20). Before you trust a green approval on someone
  else's pull request, know which way that switch is set.
- In CI (the automated checks that run on each change), keep AI
  comments advisory, not blocking, at least at first.
- A hosted review bot such as [CodeRabbit](tools/quality/coderabbit.md)
  or [Qodo](tools/quality/qodo.md) is software with access to your
  repository, and some bots also run tools on what a pull request
  contains. In
  [Kudelski Security's CodeRabbit write-up](/landscape?q=How%20We%20Exploited%20CodeRabbit%3A%20From%20a%20Simple%20PR%20to%20RCE%20and%20Write%20Access%20on%201M%20Repositories#landscape-entry-kudelski-coderabbit-rce),
  a pull request that carried a RuboCop config made the service run
  attacker-written code on its own servers and expose its secrets. The
  flaw has since been fixed, and the entry links the vendor's response.
  The lesson carries over to any bot you install: a pull request from a
  stranger is untrusted input to the bot as well as to you.
- Name the failure so you can look it up: **prompt injection**. A pull
  request's title, body, comments and config files are all text an
  attacker chose, so a bot that reads them as instructions is exposed to
  the same failure this site covers for agents, arriving through the
  pull request instead of a web page. GitHub names that route for its
  own cloud agent and says which parts it filters:
  [risks and mitigations for the Copilot cloud agent](/landscape?q=GitHub%3A%20risks%20and%20mitigations%20for%20Copilot%20cloud%20agent#landscape-entry-github-copilot-cloud-agent-risks).
  Before you install a bot, read what its vendor says it isolates when
  it runs tools on a pull request — the security link on its entry is
  where that answer lives.

## Four lenses to review through

The same code looks different depending on who is looking. Serious
courses teach reviewing through several roles in turn — you can do it
with four copy-paste prompts, each in a fresh chat:

- **As a beginner:** "Explain this code to me like it's my first
  project." If the explanation doesn't match what you thought it did,
  that gap is your first finding.
- **As a tester:** "What inputs would break this? What isn't covered?"
- **As a security reviewer:** "What does this code trust that it
  shouldn't — user input, a file, a network reply?"
- **As an architect:** "Is this the simplest way to do this, or is it
  more complicated than it needs to be?"

You don't need all four every time. For anything that matters, the
beginner and tester lenses are the two to never skip.

The security lens deserves a second check that fails differently from a
model: a static-analysis scanner. [Semgrep](tools/quality/semgrep.md)
runs rules you can read and edit, and [CodeQL](tools/quality/codeql.md)
traces untrusted input to where it is used. Their rules give repeatable
answers, whether or not a model happened to notice the problem — and no
finding still only means no rule matched.

## Worked example

You just finished a function with an AI's help:

```js
// Merge two lists of orders. Each list is already sorted by date,
// oldest first. Dates are written month/day/year, e.g. "9/23/2026".
function mergeByDate(a, b) {
  var result = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || a[i].date <= b[j].date) {
      result.push(a[i++]);
    } else {
      result.push(b[j++]);
    }
  }
  return result;
}
```

Open a *new* chat, paste the function, and ask:

> "Review this function. It should merge two sorted lists of orders by
> date. Rank problems by severity: bugs first, then edge cases, then
> style. For each, say how you'd verify it's real."

A ranked answer might flag: no handling for an empty list (severity:
bug — check it yourself with `[]`), dates compared as text (bug — test
two months that sort wrongly as strings), `var` instead of `const`
(style — your call). It may also flag something that is not wrong. You
run each suspected bug yourself, fix what breaks, and reject what does
not. That is AI review working: it found leads, you judged them.

<details>
<summary>Answer key: what is really wrong with this function</summary>

Two real bugs and one style note.

- **Bug: dates compared as text.** `"10/1/2026" <= "9/1/2026"` is true
  for strings, because `"1"` sorts before `"9"`. So
  `mergeByDate([{date: "9/1/2026"}], [{date: "10/1/2026"}])` returns
  October before September.
- **Bug: crash when `a` runs out first.** When `a` is empty, or finishes
  before `b`, `a[i]` is `undefined` and `a[i].date` throws a `TypeError`.
  Try `mergeByDate([], [{date: "1/5/2026"}])`.
- **Style only:** `var result` could be `const result`. It changes
  nothing about what the function returns.

Treat anything else the AI flags as a false positive unless you can write
an input that breaks the promise in the comment at the top.

</details>

## Practice

1. Run the worked example's prompt on `mergeByDate` in a fresh chat.
   Before you open the answer key, mark each finding as *probably real*
   or *probably noise*. Then score the review against the key: how many
   of the two bugs did it find, and what did it flag that is not there?
2. Take any code you wrote this week and do the same. Verify every
   finding yourself; there is no key this time.

   <details>
   <summary>What you should have noticed</summary>

   Usually at least one finding does not survive verification — a
   false positive — and rejecting it is the skill; auto-fixing it would
   have made the code worse. If every finding held up, you have learned
   something about this code rather than about the tool. Either way,
   compare the results against your *probably real* marks: guessing
   which findings are noise, and then finding out, is how you stop
   needing to check all of them one day.

   </details>
3. Run the same review in a second AI tool and compare.

   <details>
   <summary>What you should have noticed</summary>

   Where the two tools disagree is exactly where to look closely — when
   they agree, both may be right or both may share a blind spot, but a
   disagreement always marks something worth your own judgment.

   </details>
4. Before your next "it works, I'm done" moment, ask: "What inputs
   would break this?" Write down which of the suggestions you think are
   real, then test the top three.

   <details>
   <summary>What you should have noticed</summary>

   Often at least one is a real gap you would have shipped — "it works"
   only ever meant "it works on the input I happened to try." When none
   of them lands, you have earned the "done" rather than assumed it.

   </details>

## Common mistakes

- Asking the same chat that wrote the code to review it.
- Fixing everything the AI flags without confirming it — you can
  "fix" code into a worse state on a false positive.
- Treating AI review as a substitute for running the code. Review
  finds suspects; only [running and testing](handbook/practice/verify-everything.md)
  convicts.
- Expecting the AI to know your project's context — it judges the diff
  in front of it, not your product decisions, history, or the
  constraint that made "ugly" code correct.
- Reading a clean review as an all-clear. No findings means no findings,
  the same way a green test run means the cases someone chose passed —
  and GitHub says as much about its own reviewer, which is
  [not guaranteed to spot every problem](tools/editors/github-copilot.md).

## Check yourself

- I get an AI review of my changes before I consider them done.
- I use a fresh session to review, not the one that wrote the code.
- I verify findings against the code instead of auto-fixing.
- I can say which review findings I rejected, and why.

## Related

- [Open a pull request](tutorials/share/open-a-pull-request.md) — practice
  this skill on your own repository, where reviewing your own diff is the
  whole exercise.
- [Verify everything](handbook/practice/verify-everything.md) — the
  full verification ladder this skill plugs into, including what
  reviewing an agent's diff means.
- [Collaborating with AI and humans](skills/collaborating-with-ai-and-humans.md)
  — what happens after the review: handoffs, disclosure, and reviewing a
  teammate's AI-assisted work at the same depth as any other.
- [Quality & review tools](tools/quality/index.md) — the cataloged
  tools that automate parts of this.
- [Security basics](handbook/practice/security-basics-for-ai-coding.md)
  — what to look for when the stakes are security.
- [Security degradation in iterative AI code generation](learn/research-evidence/security-degradation-iterative-generation.md)
  — the measured reason not to loop "review and improve" with the same
  model: critical vulnerabilities rose over five rounds.
