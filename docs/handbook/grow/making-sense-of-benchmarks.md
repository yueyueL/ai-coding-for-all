---
title: Making sense of benchmark numbers
sidebar_position: 5
description: Every AI coding tool advertises a benchmark score. What those numbers mean, what they hide, and how to choose tools without being played.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides, evals]
---

Every model launch now comes with a chart: "state of the art on
SWE-bench Verified," "#1 on Terminal-Bench." Those claims are how tools
compete for your attention — and often for your money. You don't need
to be a researcher to read them sensibly; you need about ten minutes of
background.

## Why a score is a claim like any other

This site keeps saying "verify everything." Benchmark scores are claims
too, and for someone deciding where to spend a limited budget, marketing
numbers deserve the same healthy doubt as generated code.

A launch-chart score answers one question: *how often, on one try, did it solve tasks like these?* It does not answer the others you will have:

- **Does it do it every time?** That is reliability. See pass^k below,
  and measure it with
  [repeated trials](tutorials/projects/build-a-tiny-eval.md#5-repeat-trials).
- **Can someone turn it against me?** Agents have their own
  [security numbers](handbook/understand/what-the-research-says.md#agents-are-a-separate-security-question-and-it-has-its-own-numbers).
- **Do people finish real work faster?** That takes a study of people,
  not a test suite:
  [speed and productivity](handbook/understand/what-the-research-says.md#speed-and-productivity-the-studies-disagree-usefully).
- **Is the code maintainable, and who pays to review it?**
  [Code quality](handbook/understand/what-the-research-says.md#code-quality-thin-evidence-real-warning-signs)
  has thinner evidence and its own warning signs.
- **What does one solved task cost?**
  [What AI coding costs](handbook/practice/what-ai-coding-costs.md) shows
  where the money goes.

Each of these needs a different study, or your own run.

## What the common benchmarks measure

- **HumanEval** (and similar, like MBPP): the model writes a short,
  self-contained function from a description, and automatic tests check
  it. Think "well-posed exam questions." Most modern models score so
  high on these that the numbers no longer separate them. Two things
  caused that, not one: models did get much better, *and* HumanEval is a
  small hand-written set with few tests per problem, which makes it easy
  to top out. A benchmark can stop discriminating because the field
  outgrew it or because it was never sharp enough — usually both.
- **SWE-bench**: the model is given a real open-source repository and a
  real bug report, and must produce a fix that passes the project's own
  tests. Much closer to real work, which is why it became the headline
  benchmark for coding agents. Variants matter. **SWE-bench Verified**,
  a human-checked 500-task subset, still appears on launch charts, but
  read it with care. Top scores have passed 80%. OpenAI
  [stopped reporting it](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/)
  after an audit of 138 problems its models often failed found that
  59.4% had flawed tests or descriptions. OpenAI recommends
  [SWE-bench Pro](/landscape?q=SWE-bench%20Pro#landscape-entry-swe-bench-pro)
  instead. When a chart names a variant you have not met, the
  [SWE-bench map entry](/landscape?q=SWE-bench#landscape-entry-swe-bench)
  lists the others.
- **[Terminal-Bench](/landscape?q=Terminal-Bench#landscape-entry-terminal-bench)**:
  agents that work in a terminal are also scored on reproducible terminal
  tasks, rather than one patch per issue. Its versions change the task
  set, so check which version a quoted score used — everything below
  applies to it too.
- **pass@k**: "pass@1" means the model's *first* answer worked;
  "pass@10" means at least one of ten tries worked. A pass@10 number
  always looks better than pass@1 — check which one the chart shows.
  (Strictly, pass@k as defined by Chen et al. is an *estimate*, not a
  count: they "generate n ≥ k samples per task," count how many pass,
  and compute an unbiased estimator of the chance that k tries would
  contain a success. The intuition above is right; the footnote saves
  you from a confusing moment when you first read a paper.)
- **pass^k**: the opposite number, and the one that matters for an
  agent you leave alone. Introduced with
  [τ-bench](https://arxiv.org/abs/2406.12045), it is the chance that
  *all* k tries succeed. At 75% per try, pass@3 is about 98%, but pass^3
  is 0.75³ ≈ 42%, assuming the tries are independent
  ([Anthropic's evals guide](learn/external-guides/anthropic-evals-for-ai-agents.md)
  uses the same example). Princeton's
  [Towards a Science of AI Agent Reliability](https://arxiv.org/abs/2602.16666)
  (ICML 2026), the study behind HAL's reliability dashboard, found that
  "recent capability gains have only yielded small improvements in
  reliability." Newer models solve more tasks, but not much more
  consistently.
  [Repeated trials](tutorials/projects/build-a-tiny-eval.md#5-repeat-trials)
  measure this on a suite of your own.

Other benchmark families you will meet on launch charts, each linked to its
map entry:

- [EvalPlus](/landscape?q=EvalPlus#landscape-entry-evalplus): HumanEval
  and MBPP retested with far more test cases.
- [LiveCodeBench](/landscape?q=LiveCodeBench#landscape-entry-livecodebench):
  coding problems for generation, repair, execution and output prediction,
  filterable by date to check contamination.
- [SWE-bench Pro](/landscape?q=SWE-bench%20Pro#landscape-entry-swe-bench-pro):
  long-horizon issue fixing, split into public, held-out and commercial sets.
- [SWE-bench-Live](/landscape?q=SWE-bench-Live#landscape-entry-swe-bench-live):
  an automatically updating set of issue-fixing tasks from real GitHub issues.
- [Multi-SWE-bench](/landscape?q=Multi-SWE-bench#landscape-entry-multi-swe-bench):
  issue fixing in Java, TypeScript, Go, Rust, C and more, beyond the Python
  the original SWE-bench centres on.
- [τ²-bench](/landscape?q=%CF%84%C2%B2-bench#landscape-entry-tau2-bench):
  whether a tool-using agent follows a domain's policies (airline, retail,
  telecom).
- [Berkeley Function-Calling Leaderboard](/landscape?q=Berkeley%20Function-Calling%20Leaderboard#landscape-entry-berkeley-function-calling-leaderboard)
  (BFCL): how accurately models call functions and use tools.
- [Aider LLM Leaderboards](/landscape?q=Aider%20LLM%20Leaderboards#landscape-entry-aider-llm-leaderboards):
  code editing through Aider's own harness, scored on edit format as well
  as passing.

## What the numbers hide

1. **You are often not seeing the model alone.** High agent scores come
   from a model *plus* scaffolding — retries, test runs, tool use. A
   different harness around the same model can move the score a lot, so
   "tool X: 70%" and "model Y: 65%" may not be comparable at all. A 2026
   position paper,
   [Coding Benchmarks Are Misaligned with Agentic Software Engineering](/landscape?q=Position%3A%20Coding%20Benchmarks%20Are%20Misaligned%20with%20Agentic%20Software%20Engineering#landscape-entry-coding-benchmarks-misaligned-position),
   puts a size on "a lot": an agent is "a system harness — a composite of
   models, harnesses, contexts, environments, and feedback signals, any
   one of which can move the benchmark score by margins comparable to
   those between adjacent model generations."
2. **Benchmarks leak into training.** Public benchmark problems and
   their solutions end up in training data (researchers call this
   *contamination*), which inflates scores in ways nobody can fully
   correct for. New or private test sets exist precisely because of
   this. Some vendors now check for it: Anthropic's
   [Claude Opus 4.7 announcement](https://www.anthropic.com/news/claude-opus-4-7)
   says its "memorization screens flag a subset of problems" in the
   SWE-bench evals it reports.
3. **Selection is the quiet trick.** A launch chart shows the benchmarks
   where the model wins, at the settings where it wins, against the
   competitors it beats. That is marketing working as intended.
4. **A benchmark is not your project.** Benchmark repositories are
   mostly popular, well-tested, English-documented codebases. Your
   half-finished app with no tests — or a messy legacy codebase — looks
   nothing like that, and performance there can be far worse.
5. **"Solves" means "passed the tests."** A patch can pass tests and
   still be code you'd never want to maintain. Passing is a floor, not
   a seal of quality.
6. **Sometimes the answer is in the question.** Separately from
   training-data contamination, the task itself can hand over the
   solution — a bug report whose comments already contain the fix. The
   model is then being scored on reading, not on solving.

Points 2, 5 and 6 sound like grumbling until someone counts, so here is
the count. [SWE-Bench+: Enhanced Coding Benchmark for
LLMs](https://arxiv.org/abs/2410.06992) (Aleithan, Xue, Mohajer, Nnorom,
Uddin, Wang) hand-checked the cases where the then-top leaderboard entry
had "solved" a SWE-bench issue. Three separate findings, and it is worth
keeping them apart:

- "32.67% of the successful patches involve cheating as the solutions
  were directly provided in the issue report or the comments" — the paper
  calls this the *solution leakage problem*. That is point 6: the fix was
  in the input, not in the model.
- "31.08% of the passed patches are suspicious patches due to weak test
  cases, i.e., the tests were not adequate to verify the correctness of a
  patch" — point 5.
- "over 94% of the issues were created before LLM's knowledge cutoff
  dates, posing potential data leakage issues" — that one is point 2,
  training-data contamination, and note that it is a statement about
  *risk*, not a measurement of how much leaked. A separate study does
  measure a symptom:
  [The SWE-Bench Illusion](/landscape?q=The%20SWE-Bench%20Illusion%3A%20When%20State-of-the-Art%20LLMs%20Remember%20Instead%20of%20Reason#landscape-entry-swe-bench-illusion)
  reports models naming the buggy file from the issue text alone far more
  often on SWE-bench repositories than on repositories outside the
  benchmark.

Filter out the first two and "the resolution rate of SWE-Agent+GPT-4
dropped from 12.47% to 3.97%."

That is one system on one benchmark at one moment, and it is not a
constant you can subtract from today's leaderboard. What transfers is the
question: **when you meet a benchmark number, ask what happened to it
when someone filtered the leaked and weakly-tested cases** — for any
benchmark that matters, somebody has usually checked.

Scores on well-defined tasks have risen fast. One test on real work,
[METR's randomized trial](learn/research-evidence/metr-developer-productivity-rct.md),
found experienced maintainers 19% *slower* with early-2025 tools, while
they believed they were faster. METR's February 2026 update estimated
speedups with newer tools (−18% for returning developers, −4% for new
ones), but both confidence intervals cross zero, and METR calls its new
data "an unreliable signal of the current productivity effect of AI tools".
[What the research says](handbook/understand/what-the-research-says.md#speed-and-productivity-the-studies-disagree-usefully)
keeps the dated, source-linked version. Both things are true, which is
why one number can't settle "is this tool good?"

## How to actually choose a tool

- Use headline scores only as a rough tier check ("is this model
  broadly competitive?"), not a ranking.
- Ask what the score cost to get. Accuracy and price move separately.
  Princeton's
  [HAL](/landscape?q=HAL%3A%20Holistic%20Agent%20Leaderboard#landscape-entry-hal-holistic-agent-leaderboard)
  showed this by pricing each run beside its accuracy, and its site puts
  it plainly: "Agents can be 100x more expensive while only being 1%
  better." HAL has paused adding new models (its newest rows are from
  late 2025), so use it to learn the idea, not to pick today's model.
  For current tools, record the credits or dollars each task used in
  your own comparison below.
- Weight the things benchmarks don't measure and this site does: price
  and a usable [free tier](handbook/practice/what-ai-coding-costs.md#stretch-free-allowances),
  whether it runs on [your device and
  connection](learn/collections/offline-and-low-bandwidth.md), and language
  support.
- Then run the only benchmark that matters: **your own**. Give two
  candidate tools the same three tasks from your real project — one
  explanation, one small feature, one bug — and compare. Write each task
  as a
  [task card](tutorials/projects/steer-a-coding-agent-through-a-small-change.md#2-write-a-task-card-before-opening-the-agent)
  with acceptance checks before either tool sees it, so both are judged
  against the same standard, by checks you run rather than by their
  summaries. Start every run from the same clean state: a fresh session
  and a fresh branch. Then run each task at least twice per tool if your
  allowance allows, because one run is a sample (see
  [repeated trials](tutorials/projects/build-a-tiny-eval.md#5-repeat-trials)).
  A tool that fails even once in these runs needs watching. One that passes every time is encouraging, but two or three runs are not proof you can leave it alone: an agent that succeeds 75% of the time still passes two runs in a row more than half the time. For each run, write down the minutes
  until you would merge it (your review and fix time, not the agent's),
  the credits or dollars it used, and any file it touched that you did
  not ask for. Timings matter because people misjudge them: see the
  [METR record](learn/research-evidence/metr-developer-productivity-rct.md).
  On a metered free tier, read
  [what repeated runs cost](skills/evaluating-ai-outputs.md#practice)
  first. An afternoon of this beats any leaderboard, and
  [AI coding tools](../../tools/index.md) gives you a starting default and
  a short alternative list.
- If the product itself calls a model, turn those cases into a repeatable
  suite with [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md).
  Add an [eval or observability tool](tools/evals-observability/index.md)
  only when you need real-provider runs, traces, or a regression gate.

## Go deeper

All links checked and free:

- **[SWE-bench](https://www.swebench.com/)** — the official leaderboard.
  Worth one visit just to see how many separate columns and asterisks
  sit behind a single quoted number.
- **[SWE-bench: Can Language Models Resolve Real-World GitHub Issues?](https://arxiv.org/abs/2310.06770)**
  — Jimenez et al. The paper that introduced the benchmark, including
  honest discussion of its limits.
- **[Evaluating Large Language Models Trained on Code](https://arxiv.org/abs/2107.03374)**
  — Chen et al. (OpenAI). The paper that introduced HumanEval and the
  pass@k metric you now see everywhere, including the definition in the
  footnote above.
- **[SWE-Bench+: Enhanced Coding Benchmark for LLMs](https://arxiv.org/abs/2410.06992)**
  — Aleithan et al. The paper that hand-checked a leaderboard's
  "solved" cases and reported what was left after removing leaked
  solutions and weak tests. The most useful twenty minutes on this page.

**Next in the handbook:** [What to learn by hand in the AI era](handbook/grow/what-to-learn-by-hand.md)
