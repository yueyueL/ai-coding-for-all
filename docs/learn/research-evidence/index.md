---
title: "Research, studies & benchmarks: overview"
sidebar_position: 1
description: Leaderboards, benchmarks and their critiques for choosing a tool, and primary studies, postmortems and surveys for understanding the field, paired so one result never has to stand for the whole field.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import researchBenchmarksShelf from '@generated/materials-index/default/shelf-research-benchmarks.json';

**This is the evidence shelf, not the verdict.** It holds scores and
benchmarks for someone choosing a model or an agent, and studies, postmortems
and surveys for someone asking what AI does to software work. Each entry
states what was actually measured and names what the result cannot establish.
The [Handbook synthesis](handbook/understand/what-the-research-says.md) puts
the findings together; this shelf lets you inspect the pieces.

If research language is new to you, begin with the short guide below. You do
not need statistics training to ask the most important questions: **Who did
the task? What task did they do? What was compared? What outcome was counted?**

## Short answer

**If you want the field's answer rather than one study's, read
[what the research actually says](handbook/understand/what-the-research-says.md)
— not this shelf.** That chapter is the synthesis, including the disagreements
and the widely-repeated number it refuses to use. Come back here when you need
to inspect one paper's design and limits before citing it. Use the question
table below to compare studies with different populations, tasks, tools, and
outcomes rather than asking one result to stand for the whole field. **If you
are choosing a model or a coding agent,** take the evaluator's routes below in
order: scores first, then how benchmarks mislead, then what a coding benchmark
actually tests, before any number goes into a decision. For an agent that
browses, calls tools or runs in your terminal, add the
[agent and security benchmarks](#shelf-group-research-benchmarks-agent-security-benchmarks).

## What kind of evidence are you after?

A leaderboard score, a study of real developers, and a paper archive answer different questions, and the first is the one most often quoted as though it answered the second.
Before you quote a benchmark row from this shelf,
[making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md)
explains what the common benchmark families measure and what their scores hide.

<ShelfRoutes data={researchBenchmarksShelf} />

Each route names where to start when it has a clear first step. To study the
field rather than
choose a tool, start from the question table below, which pairs studies that
disagree.

**Browse everything:** the complete shelf is below the table. On /learning,
[every research entry](/learning?kind=research-benchmarks) can be filtered by
cost, level and publisher — useful when you want to set vendor studies aside.

## Start from your question

| Your question | Read these together | Why they belong together |
| --- | --- | --- |
| Which model or agent codes best right now? | [HAL: Holistic Agent Leaderboard](#shelf-entry-hal-holistic-agent-leaderboard) · [SWE-bench](#shelf-entry-swe-bench) · [METR Task-Completion Time Horizons](#shelf-entry-metr-time-horizons) | A leaderboard ranks what was run, with the scaffold and budget that were used. Read them together: many benchmarks at once, one real-issue suite, and how long a task an agent can finish. |
| Can I trust this launch chart? | [The Leaderboard Illusion](#shelf-entry-the-leaderboard-illusion) · [Many SWE-bench-Passing PRs Would Not Be Merged into Main (METR)](#shelf-entry-metr-swe-bench-passing-prs-not-merged) · [Adding Error Bars to Evals](#shelf-entry-adding-error-bars-to-evals) | Private pre-release testing, patches that pass tests but would fail review, and scores reported without uncertainty all widen the gap between a chart and your repository. |
| How did a real team use agents on a large codebase? | [How is Google using AI for internal code migrations?](#shelf-entry-google-llm-code-migrations) · [Rewriting Bun in Rust](#shelf-entry-rewriting-bun-in-rust) | Each is one team's account of one codebase, with what they measured. It is evidence about that project, not a rate to expect on yours. |
| Does AI make developers faster? | [Early-2025 AI on experienced maintainers](learn/research-evidence/metr-developer-productivity-rct.md) · [Three enterprise field experiments](learn/research-evidence/enterprise-copilot-field-experiments.md) · [CLI coding agents in a Microsoft rollout](learn/research-evidence/cli-coding-agents-at-microsoft.md) | One found experienced maintainers slower on real repositories; another found more completed tasks across large companies; a vendor's own large deployment study estimates more merged pull requests. Population, task, tool, and who ran the study explain more than the headline. |
| What happens to code after the first author leaves? | [Echoes of AI](learn/research-evidence/echoes-of-ai-maintainability.md) | It separates initial coding speed from the next developer's maintenance work instead of treating “finished once” as the end. |
| Does AI help people learn programming? | [The GPT Surprise](learn/research-evidence/gpt-surprise-coding-class.md) · [How AI Impacts Skill Formation](learn/research-evidence/ai-skill-formation.md) · [CodeAid](learn/research-evidence/codeaid-classroom-deployment.md) | These distinguish access, use, engagement, task performance, later understanding, and the design of the assistant. “Learning” is not one number. |
| Does AI-assisted code become less secure? | [Do Users Write More Insecure Code?](learn/research-evidence/users-write-insecure-code.md) · [Lost at C](learn/research-evidence/lost-at-c.md) · [Security degradation in iterative generation](learn/research-evidence/security-degradation-iterative-generation.md) | Comparable user studies reached different conclusions in different languages and tasks, and a controlled experiment found "improve it again" loops adding critical vulnerabilities. Read the disagreement, not just your preferred result. |
| What changes when the model can use tools? | [InjecAgent](learn/research-evidence/injecagent.md) | A benchmark of indirect prompt injection against tool-using agents, where unsafe output can become an action. |
| Can an invented dependency become a real attack? | [Package hallucinations](learn/research-evidence/package-hallucinations.md) | A large peer-reviewed measurement of fabricated Python and JavaScript package names and mitigation attempts. |
| What goes wrong when an agent has write access? | [Awesome Agent Failures](#shelf-entry-awesome-agent-failures) | About 48 case studies of agents deleting data or being hijacked, each summarised from press and blog reports with mitigations; follow a case's sources before citing a figure. |
| How widely is AI used in real projects, and where? | [GitHub Octoverse](#shelf-entry-github-octoverse) · [Anthropic Economic Index](#shelf-entry-anthropic-economic-index) | Each vendor measures its own platform: GitHub counts public repositories and developers by country, Anthropic classifies its own users' conversations. Read them beside the independent surveys in the same group. |
| What do open-source projects allow? | [The Landscape of AI Policies in Popular Open Source Projects](#shelf-entry-landscape-of-ai-policies-open-source-2026) · [Open Source AI Contribution Policies](/landscape?q=Open%20Source%20AI%20Contribution%20Policies#landscape-entry-open-source-ai-contribution-policies) | A September 2026 preprint measures the AI policies of popular GitHub projects; the table links about 180 projects' own rules. Rates for the field on one side, the rule for the project you are about to contribute to on the other. |
| Where do I find the paper behind a claim? | [Hugging Face Daily Papers](#shelf-entry-hugging-face-daily-papers) · [Semantic Scholar](#shelf-entry-semantic-scholar) | A daily list of arXiv papers that users submit and upvote, and a cross-venue search that shows who cited a paper since. Neither judges whether a paper is right. |

## The complete shelf

Every entry on the shelf, in the same groups as the routes above. The filter
bar can regroup it by kind, topic, cost or level, or search it: names,
summaries, subjects and verified languages are all matched.

<ShelfLandscape
  data={researchBenchmarksShelf}
  intro={<p>Open an entry for its dated evidence and official links. Where we have written a guide, its card has an “Our guide” button; otherwise the entry itself is everything we have — a fact about our coverage, not about the entry.</p>}
/>

## Read one study in five passes

1. **Question:** What narrow claim did the study test?
2. **Design:** Was access randomly assigned, observed after adoption, or tested
   against a fixed benchmark? Random assignment helps causal claims; it does
   not make an artificial task realistic.
3. **Population:** A student new to C, a maintainer with five years in one
   repository, and an enterprise developer are not interchangeable.
4. **Outcome:** Time, merged pull requests, test coverage, exam participation,
   and understanding measure different things. A proxy is a stand-in, not the
   thing itself.
5. **Boundary:** Which model, interface, language, task, and year does the
   finding actually cover?

The metadata card on every study with a page here exposes the study design, publication status,
and population before the summary. **Peer-reviewed** means other researchers
reviewed the paper before publication; it does not mean the result is universal
or final. **Preprint** means the paper is public but has not passed that
publication process.

## Why these studies

Every study with a page on this site meets all four rules. They are the
reason those pages exist; the shelf above is wider, and carries benchmarks,
evaluation harnesses and paper archives that these rules were never about:

- the full paper is free to read;
- it reports original empirical work directly relevant to programming,
  software maintenance, learning to code, or coding-agent safety;
- its method and population can be stated in plain language;
- reading it changes a decision a learner, teacher, or engineer can make.

The shelf deliberately pairs supporting and conflicting evidence. Vendor
authorship is visible through the “Made by” catalog label, and a vendor study
does not count as independent confirmation of its own product.

## What is not here yet

This is a **guided core, not a complete literature database**. Surveys about
how productive people *feel*, model-only coding benchmarks, papers about
general office work, and studies with no free full text are not promoted into
the core table. They may still appear in the
[Handbook synthesis](handbook/understand/what-the-research-says.md) when they
answer a different question or provide important context, or on the
[Landscape](/landscape) without a dedicated page here.

**No current verified match covers disabled or Global South novice
programmers using coding agents with controlled outcome evidence.** The
student studies here cover narrower classrooms and assistant designs; the
agent studies largely cover experienced or enterprise developers. Accessible
tools and regionally available courses improve access, but they are not a
substitute for a study whose population, intervention, and outcomes match
that question.

**No study page here covers MCP tool poisoning or sandbox escape yet.** The
nearest evidence is in the complete shelf above, as entries without a study
page of their own. Benchmark suites where an agent attacks, injects or escapes
are in the
[agent and security benchmarks](#shelf-group-research-benchmarks-agent-security-benchmarks);
dated accounts and audits of real incidents are in the
[postmortems and incident reports](#shelf-group-research-benchmarks-field-reports).
Read each entry's card for what it measured before you cite it.

Research moves faster than this shelf. Each record carries a check date; if a
preprint is published, a replication lands, or a link changes, use
[Report a problem](help/report-a-problem.md). To propose a study, include the
primary paper, design, population, outcome, and the strongest limitation you
can find—not only its abstract.
