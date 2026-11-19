---
title: Evaluating AI outputs
sidebar_position: 15
description: "Judging AI outputs beyond a single passing test: task suites, graders, goal-versus-scope grading, repeated trials, and grading the grader itself."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, evals]
---

Testing asks whether one function returns the value you expect.
Evaluating asks a bigger question: is this *output* actually good —
across cases you didn't hand-pick, runs you didn't watch, and answers a
unit test can't score at all? An **eval** is that judgment written down
as a repeatable check. It is the
[verify-everything habit](handbook/practice/verify-everything.md) scaled
up from one glance to many, and it is what separates "it worked when I
tried it" from "I know how often it works."

## The core moves

- **Decide what a good answer is before you look.** The model's "done,
  looks good" counts for nothing — it grades itself generously every
  time. Write down what a right answer must contain first; that written
  standard, not the output's confidence, is your truth.
- **Build a small suite, not one example.** Collect five tasks and
  make two of them ones you expect the AI to fail. A set that
  holds only tasks it passes is a mirror, not an instrument — the
  failures mark the honest edge of what it can do, and the edge is the
  information.
- **Grade the goal and the scope separately.** An output can hit the
  goal and still do something you didn't ask for — touch an extra file,
  change a setting, answer a wider question than you posed. Check "did
  it do the thing?" and "did it do *only* the thing?" as two results;
  a clean-looking win can hide a scope problem.
- **When there's no single right answer, write a rubric.** For prose,
  explanations, designs, plans — anything a unit test can't check — list
  the three or four things a good answer must have and grade each one
  pass or fail. A rubric turns "seems fine" into a checklist you, or a
  second tool, can apply the same way twice.
- **Run it more than once.** Models are not deterministic: the same
  prompt can pass at breakfast and fail at lunch. For anything that
  involves a model, a single pass is a *sample*, not a verdict — run it
  three times and record the pass rate before you call it reliable.
- **Grade the grader.** Your grader or rubric defines truth, so a flaw
  in it silently corrupts every score above it. Feed it one answer you
  know is good and one you know is bad; if it can't tell them apart, fix
  the grader before you trust a single number it produced. If the grader
  is a model, test it harder. Model judges agree with people most of the
  time but lean toward the answer shown first, the longer answer, and, some evidence suggests, their own writing
  ([Zheng et al.](https://arxiv.org/abs/2306.05685)). Swap the order of
  the answers, never let a model grade its own output, and check it
  against a handful of answers you graded by hand.

## When a rubric beats a test

A test is best when the answer is exact — a number, a specific string, a
clean pass or fail. Reach for a rubric when the output is open-ended and
more than one answer could be right: a summary, a code explanation, an
email, a design proposal, a refactor plan. The discipline is the same
either way — decide the standard first, then apply it identically every
time — but a rubric lets you grade *quality* where a test can only check
*equality*. If you ever catch yourself arguing with a green checkmark —
"it passed, but the answer is still bad" — that is the signal you needed
a rubric, not a test.

## When the standard emerges from the work

Exploratory tasks—such as finding themes in interviews or agent traces—may not
have a complete rubric at the start. Do not let an agent turn that uncertainty
into tidy categories too early. Track which records it actually examined,
preserve examples behind every category, compare plausible alternative
groupings, and let a domain reviewer revise the vocabulary as evidence changes.
Shreya Shankar's documented
[agent-assisted qualitative-analysis experiments](https://www.sh-reya.com/blog/ai-qual-analysis/)
show why coverage and provenance matter: a coherent report can hide skipped
records, unstable categories, and feedback the agent stopped following.

## Worked example

You use ten synthetic or fully de-identified, authorized support-email
examples — never real customer mail in a chat. There is no unit test for
"good summary," so you write a three-point rubric:
names the product, states the actual problem, and invents nothing the
email didn't say. You grade five by hand. Three read beautifully — and
one of those three quietly adds a detail the email never mentioned, the
exact failure a fluent skim waves past. Then you run the same prompt
again on the same five emails: two summaries that passed the first time
now fail the third rubric point. Same prompt, same model, different runs.
The rubric caught the substance the polish was hiding; the repeat caught
the model's variance. Neither a single read nor a single run would have
told you what this summarizer actually does.

## Practice

The worked example above already showed you a rubric and a repeat run.
These three drills open ground it did not.

1. Build a five-task suite for something you actually ask an AI to do —
   and make two of the five tasks ones you expect it to fail. Write down
   the score you expect before you run anything. Then run all five and
   record a pass rate, not a verdict.

   <details>
   <summary>What you should have noticed</summary>

   The two you expected to fail tell you more than the three that
   passed — whether they failed or not. A "failure" task that passes
   means your model of the tool's limits is out of date, which is the
   most valuable thing a suite can tell you. And the number you write
   down ("3/5") is a claim you can compare against next month's model,
   which a verdict never is.

   </details>
2. Take one AI-made change to a project and grade it twice on one page:
   once for *did it do the thing*, once for *did it do only the thing*.
   List every file, setting, or behavior it touched that you did not
   ask about.

   <details>
   <summary>What you should have noticed</summary>

   A change that passes the goal column can still lose the scope
   column, and nothing in a green test run would have told you.

   </details>
3. Grade your grader. Write one answer you *know* is good and one you
   *know* is wrong, and check that your rubric passes the first and fails
   the second.

   <details>
   <summary>What you should have noticed</summary>

   If the rubric passes the known-bad answer, it was measuring the
   wrong thing — a grader that has never failed anything has never been
   tested.

   </details>

One practical note, because this site runs at $0: repeated trials
multiply usage, and a daily-capped or metered free tier is exactly where
"run it five times" turns into "the tool stopped working." Keep suites
small, run them deliberately, and know which billing shape you are in —
[what AI coding costs](handbook/practice/what-ai-coding-costs.md) is the
map. Five tasks run three times is enough to see variance; fifty is a
research budget.

## Common mistakes

- **Grading style, not substance.** A fluent, well-formatted answer that
  is wrong scores higher than it should — in the worked example, the
  summary that invented a detail was one of the three that read
  beautifully. Judge whether it is *correct*, not whether it reads well.
- **Trusting a single run.** One pass is a sample. "It worked when I
  tried it" is the most common false verdict in AI work.
- **Treating agreement as proof.** Two tools — or the same model twice —
  agreeing means they agree, not that they're right. Shared training
  produces shared blind spots.
- **A rubric so loose it passes everything.** If your grader has never
  failed an answer, you haven't tested the grader, only flattered it.
- **A suite of only wins.** Drop in tasks the AI fails on purpose;
  without them the suite can't show you where its real edge is.

## Check yourself

- I decide what a good answer is before I look at the output.
- I can write a rubric for an output no unit test could score.
- I grade the goal and the scope as two separate results.
- I run a model more than once before calling it reliable.
- I test my grader with a known-good and a known-bad answer.
- I don't treat two answers agreeing as proof that either is right.

## Related

- [AI evals & observability](tools/evals-observability/index.md) — compare
  free and open tools only after the task, grader, and known-bad fixture are
  clear. When your suite outgrows one script,
  [Inspect AI](tools/evals-observability/inspect-ai.md) keeps each task and
  scorer as Python you can read and logs every transcript, and
  [Arize Phoenix](tools/evals-observability/phoenix.md) runs locally to
  record a model-backed app's real calls and score them.
- [Machine-learning competitions](opportunities/competitions-hackathons/index.md#shelf-group-competitions-hackathons-ml-task)
  — this skill under someone else's deadline: a dataset, a metric and a
  leaderboard fixed before you start, so you cannot move the standard to
  fit your output.
- [Demystifying evals for AI agents](learn/external-guides/anthropic-evals-for-ai-agents.md)
  — an advanced vendor guide to trials, harnesses, isolation, and suite
  maintenance, with its commercial perspective labeled.
- [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) — the
  hands-on lab that exercises every move here: ten tasks, graders, a
  scope check, repeated trials, and a grader-of-graders, typed from an
  empty file.
- After the tiny eval, three practitioner resources take these moves
  further:
  [The LLM Evaluation Guidebook](/landscape?q=The%20LLM%20Evaluation%20Guidebook%20%28Hugging%20Face%29#landscape-entry-llm-evaluation-guidebook-hugging-face)
  (free, on benchmarks, human annotation, LLM-as-a-judge and
  reproducibility),
  [Applied LLMs](/landscape?q=Applied%20LLMs%3A%20What%20We%27ve%20Learned%20From%20A%20Year%20of%20Building%20with%20LLMs#landscape-entry-applied-llms-what-we-ve-learned-from-a-year-of-building-with)
  (free, with a section on evaluation and monitoring) and
  [AI Evals For Engineers & PMs](/landscape?q=AI%20Evals%20For%20Engineers%20%26%20PMs#landscape-entry-ai-evals-for-engineers-and-pms)
  (a paid live course on error analysis, trusted evaluators and
  monitoring).
- [Testing with AI](skills/testing-with-ai.md) — the unit-test half this
  skill extends when one exact answer is enough.
- [Reading and verifying AI code](handbook/practice/verify-everything.md#paper-trace-and-invariants)
  — verifying a single output by hand; this scales that instinct to many.
- [Making sense of benchmarks](handbook/grow/making-sense-of-benchmarks.md)
  — public benchmark scores are exactly this machinery run at scale, and
  the same traps apply.
- [Verify everything](handbook/practice/verify-everything.md) — the habit
  this skill industrializes.
