---
title: "Early-2025 AI on experienced maintainers"
sidebar_position: 10
description: "A randomized trial found experienced open-source maintainers took longer with early-2025 AI tools, despite believing the tools made them faster; METR's February 2026 update estimated speedups with newer tools, but both confidence intervals cross zero."
level: intermediate
language: English
cost: free
access: "Read the abstract, full paper, appendices, and linked research artifacts on arXiv without an account or payment."
source: "https://arxiv.org/abs/2507.09089"
format: reading
made_by: nonprofit
tags: [intermediate, free, research, reading, by-nonprofit, for-developers]
maturity: experimental
last_checked: "2026-11-11"
study_design: randomized-trial
publication_status: preprint
study_population: "16 experienced open-source developers completing 246 real tasks in mature repositories they knew well."
---

This METR study is the clearest warning against turning one productivity
headline into a universal rule.

## Why it's here

It studies difficult maintenance work in real repositories, not a toy task.
It also measures the gap between perceived and observed speed—an unusually
important check when AI assistance feels fast.

## What it measured

For each repository issue, the researchers randomly allowed or disallowed AI.
The developers had worked in their projects for about five years on average.
When AI was allowed, they mainly used [Cursor](tools/editors/cursor.md) with Claude 3.5 or 3.7 Sonnet.
Completion time was the main outcome.

**Who ran it:** METR, a nonprofit research group.
[David Rein](/people#person-david-rein), one of the trial's co-authors, also
co-authors METR's later measurement studies of what coding agents can finish,
so his card is where to follow what the group measures next.

## What it found

AI-allowed tasks took 19% longer, with a confidence interval of +2% to
+39% as METR states it in the 2026 update linked below. Before working,
participants expected AI to save 24% of the time; afterward, they still
believed it had saved about 20%.
The paper also tests many possible explanations for the slowdown instead of
stopping at the headline.

The authors have since updated the picture themselves. METR's study page now
opens with a banner that these results are out of date, pointing to a
[February 2026 update](https://metr.org/blog/2026-02-24-uplift-update/) on
late-2025 tools: point estimates moved to the speedup side (−18% among
returning participants, −4% among new ones), but both intervals cross zero,
and METR warns the new round was weakened by selection effects — developers
who expected the most benefit were likelier to drop out or hold back tasks —
and announces a redesigned experiment.

## What it cannot tell you

Sixteen people is a small population, even with 246 randomized tasks. These
were experienced maintainers working in large codebases they already
understood, using early-2025 tools. The result does not estimate current-agent
performance, beginner projects, or greenfield work — and the authors' own 2026
update says exactly that, while being honest that its newer estimates are too
noisy and too selection-biased to replace this one cleanly. Treat the pair as
"direction unsettled, perception gap real," not as either number being final.

## Read next

Compare the [enterprise field experiments](learn/research-evidence/enterprise-copilot-field-experiments.md),
where a much larger population and a different outcome produced a gain, then
use the [research synthesis](handbook/understand/what-the-research-says.md) to
place both results in context. If what you actually want to know is whether a
tool helps with *your* work, neither of these estimates will tell you.
[Run the three-task comparison](handbook/grow/making-sense-of-benchmarks.md#how-to-actually-choose-a-tool)
on your own project instead, and because of the perception gap above, write
down how long each task took rather than trusting how fast it felt.
