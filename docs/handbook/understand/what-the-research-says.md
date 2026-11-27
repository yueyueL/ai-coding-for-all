---
title: What the research actually says
sidebar_position: 6
description: The vetted evidence on AI-assisted development — speed, agents, quality, security, learning, and trust — with every claim linked to its source and honest gaps marked.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
last_checked: "2026-08-27"
---

Does AI coding actually make people faster, or better, or worse? The
honest answer is: the studies disagree, and the disagreements are
informative. This chapter reports what carefully-run studies found, with
the exact citation for every claim. **Each claim was checked at its
source; where the check date matters, it is shown beside the claim.**
Nothing here comes from headlines or secondhand summaries — and where we
could not verify a widely repeated number, we say so instead of
repeating it.

**Want to inspect one study rather than read the synthesis?** The
[Research, studies & benchmarks shelf](learn/research-evidence/index.md) gives selected
primary papers their own records, exposing study design, publication status,
population, finding, and limits before you open the full text. Where a study
cited below has one, a **study record** link sits beside its citation — the
quickest way to see what that one result cannot tell you before you repeat it.

## Speed and productivity: the studies disagree, usefully

- **Pooled across the literature: a moderate gain, and it shrinks in
  real workplaces.** The one synthesis on this page is
  [A meta-analysis of the effect of generative AI on productivity and
  learning in programming](https://arxiv.org/abs/2605.04779) (Maier,
  Gunzenhäuser, Schweisthal, Schneider, Feuerriegel; arXiv preprint,
  May 2026), which pooled 23 studies reporting 27 effect sizes published
  between 2019 and 2025. It reports "a statistically significant, but
  moderate positive effect of GenAI assistance on developer
  productivity" — Hedges' *g* = 0.33, 95% CI [0.09, 0.58] — "yet with
  substantial heterogeneity across settings," with gains "larger in
  controlled experimental settings, while effects are smaller in
  open-source and enterprise contexts." Note that this paper pools *two*
  outcomes, not one: the second is learning, it came out null, and it is
  reported in the learning section below rather than left out. Two
  honest limits: its search window ends in 2025, so it covers
  completion- and chat-style assistance rather than agents, and it is a
  preprint with no stated journal venue. Read the rest of this section
  as the spread that average is hiding.
- **Experienced developers on their own projects were slower, not
  faster.** METR's randomized controlled trial,
  [Measuring the Impact of Early-2025 AI on Experienced Open-Source
  Developer Productivity](https://arxiv.org/abs/2507.09089) (Becker,
  Rush, Barnes, Rein; METR, 2025;
  [study record](learn/research-evidence/metr-developer-productivity-rct.md)),
  had 16 experienced open-source
  maintainers work 246 real issues on their own large repositories, with
  AI allowed or disallowed per issue. With AI allowed, tasks took 19%
  *longer* (confidence interval +2% to +39%, as METR states in its
  [2026 update](https://metr.org/blog/2026-02-24-uplift-update/)) — yet
  the developers believed AI had sped them up by about 20%. Which tools
  matters for reading this: "when AI tools are allowed, developers
  primarily use Cursor Pro, a popular code editor, and Claude
  3.5/3.7 Sonnet." So the result is about one 2025 editor and one 2025
  model family, not "AI" in general. The obvious objection — that these
  were not expert users of the editor under test — is real ("while 93%
  of developers have previously used LLMs, only 44% have prior
  experience using the Cursor IDE"), and the authors checked it:
  developers with prior Cursor experience were slowed down about as much
  as developers without it. More broadly, they "collect and evaluate
  evidence for 20 properties of our setting that a priori could
  contribute to the observed slowdown effect" and conclude the slowdown
  is "unlikely to primarily be a function of our experimental design."
  That robustness work is the reason to take a 16-person study
  seriously. Scope still limits it: elite maintainers on mature
  codebases they knew deeply are not most software work, and the authors
  say so themselves.
- **The slowdown did not replicate with late-2025 agents — but METR
  calls its own follow-up data weak.** In
  [We are Changing our Developer Productivity Experiment
  Design](https://metr.org/blog/2026-02-24-uplift-update/) (METR,
  2026), point estimates flipped to an 18% speedup for returning
  developers (confidence interval -38% to +9% on time) and 4% for newly
  recruited ones (-15% to +9%). METR itself says that "because of the
  selection effects in our experiment, our data is only very weak
  evidence for the size of this increase," partly because developers
  increasingly declined to work without AI and withheld tasks they
  expected AI to do well.
- **On a well-specified greenfield task, AI help was much faster.** In
  [The Impact of AI on Developer Productivity: Evidence from GitHub
  Copilot](https://arxiv.org/abs/2302.06590) (Peng, Kalliamvakou,
  Cihon, Demirer, 2023), recruited developers building an HTTP server
  from scratch finished 55.8% faster with an AI assistant. One clean,
  well-defined task — it says nothing about maintenance work on real
  codebases, which is where the METR result lives.
- **The largest field experiments landed in between.** [The Effects of
  Generative AI on High-Skilled Work: Evidence from Three Field
  Experiments with Software
  Developers](https://pubsonline.informs.org/doi/10.1287/mnsc.2025.00535)
  (Cui, Demirer, Jaffe, Musolff, Peng, Salz; *Management Science*,
  2026;
  [study record](learn/research-evidence/enterprise-copilot-field-experiments.md))
  ran randomized trials with 4,867 developers at Microsoft,
  Accenture, and a Fortune 100 firm: a 26.08% increase in completed
  tasks (standard error 10.3%), with less experienced developers
  adopting more and gaining more. The outcome was task throughput, not
  code quality, using completion-style tools from before the agent era.
- **Self-reports overshoot measured effects.** In METR's own RCT,
  participants overestimated AI's effect on their task time by 40
  percentage points on average, and METR's
  [self-report survey](https://metr.org/blog/2026-05-11-ai-usage-survey/)
  (Becker, 2026) notes that "public estimates of productivity impacts
  from surveys have tended to be greater than those from field
  experiments or quasi-experiments." Earlier,
  [Productivity Assessment of Neural Code
  Completion](https://arxiv.org/abs/2205.06537) (Ziegler et al.,
  GitHub, MAPS 2022) found that how often developers *accept*
  suggestions — not whether the code survives — drives how productive
  they feel. Treat "I feel faster" (including your own) as a weak
  signal.

## What agents change

Most of the studies above measure autocomplete and chat. Agents — tools
that plan, edit files, and run commands on their own — arrived later,
and their evidence base is newer, thinner, and mostly observational
rather than randomized. Read it as early description, not settled fact.

- **Fewer than half the lines an agent writes survive.**
  [SWE-chat: Coding Agent Interactions From Real Users in the
  Wild](https://arxiv.org/abs/2604.20779) (Baumann, Padmakumar, Li,
  J. Yang, D. Yang, Koyejo; arXiv preprint, April 2026) assembled 6,000 real
  agent sessions from public repositories — over 63,000 user prompts and
  355,000 tool calls. It reports that "just 44% of all agent-produced
  code survives into user commits, and agent-written code introduces
  more security vulnerabilities than code authored by humans," and that
  users push back on agent output — corrections, failure reports,
  interruptions — "in 44% of all turns." Descriptive only: no control
  group, no productivity measurement, and the sessions come from
  developers who chose to publish their traces. The security sentence
  carries no effect size, so treat it as a direction, not a magnitude.
- **Agents succeed at chores and fail at the hard parts.**
  [Where Do AI Coding Agents Fail? An Empirical Study of Failed Agentic
  Pull Requests in GitHub](https://arxiv.org/abs/2601.15195) (Ehsani,
  Pathak, Rawal, Al Mujahid, Imran, Chatterjee) — the one peer-reviewed
  agentic study here, its arXiv page marked "Accepted at International
  Mining Software Repositories Conference (MSR 2026)" — mined 33,000
  agent-authored pull requests from five coding agents and read 600 of
  them closely. Documentation, CI, and build-update tasks merged most
  often; performance work and bug fixes did worst. Pull requests that
  were not merged tended to be larger, touch more files, and fail the
  project's CI checks. Merge success is not the same as code quality,
  and open-source maintainers are not enterprise reviewers — but the
  practical lesson transfers: give an agent a small, bounded,
  automatically checkable task.
- **The speed gain fades; the complexity does not.**
  [AI IDEs or Autonomous Agents? Measuring the Impact of Coding Agents
  on Software Development](https://arxiv.org/abs/2601.13597) (Agarwal,
  He, Vasilescu; arXiv preprint, January 2026) tracked open-source
  repositories before and after their first agent-generated pull
  request, using staggered difference-in-differences with matched
  controls. Velocity gains were "large, front-loaded" and only appeared
  where agents were the first AI tool in the project, while "quality
  risks are persistent across settings, with static-analysis warnings
  and cognitive complexity rising by roughly 18% and 39%, indicating
  sustained agent-induced technical debt even when velocity advantages
  fade." Observational, not randomized, and warnings and complexity are
  proxies — nobody counted defects or outages.
- **The largest reported field gain comes with a reviewing bill.**
  [AI Writes Faster Than Humans Can Review: A Longitudinal Study of an
  Enterprise 2x Mandate](https://arxiv.org/abs/2607.01904) (He,
  Agarwal, Denisov-Blanch, Azaletskiy, Koyejo, Vasilescu; arXiv
  preprint, July 2026) followed 802 developers and 196,212 pull
  requests at one company that set out to double merged pull requests
  per engineer. Throughput "eventually doubled, reaching 2.09x the
  pre-mandate baseline in April 2026" — and alongside it, "per-reviewer
  load roughly doubled and automated review overtook human review,
  while merge and revert rates held steady." The authors are careful:
  "because adoption and usage intensity were not randomly assigned, we
  read this evidence as strongly implicating an adoption-and-use channel
  rather than as exact causal attribution." One self-described
  AI-forward company, under a mandate to move the exact number being
  measured, with merged pull requests standing in for value delivered.

## Code quality: thin evidence, real warning signs

- **The vendor's own trial found modest quality gains.** GitHub's
  [code quality RCT](https://github.blog/news-insights/research/does-github-copilot-improve-code-quality-heres-what-the-data-says/)
  (Bauer, GitHub, 2024) — 202 experienced developers, one web-server
  API task — reported a 53.2% greater likelihood of passing all ten
  unit tests with AI access, but the measured quality improvements were
  small (readability +3.62%, maintainability +2.47%). It is GitHub
  research on a single synthetic task; read it with that in mind.
- **An observational counterpoint found more bugs.** Uplevel's
  [analysis of ~800 developers'
  telemetry](https://uplevelteam.com/blog/ai-for-developer-productivity)
  reported no significant change in efficiency metrics and 41% more bugs
  introduced by the group with AI access. The study was reported in
  2024; the page carrying it has since been rewritten and now shows a
  2026 date, so check what you are reading when you click through. This
  is a dev-analytics vendor's comparison with no randomization and no
  peer review — a widely cited caution, not a settled result.
- **The duplication numbers, now that we can read them.** GitClear's
  [AI Copilot Code Quality](https://gitclear-public.s3.us-west-2.amazonaws.com/GitClear-AI-Copilot-Code-Quality-2025.pdf)
  report (Harding, published February 2025) analyzed "211 million
  changed lines of code, authored between January 2020 and December
  2024." It reports that "2024 marked the first year GitClear has ever
  measured where the number of 'Copy/Pasted' lines exceeded the count of
  'Moved' lines" — moved lines being their proxy for refactoring — and
  that alongside it "we recorded an 8-fold increase in the frequency of
  code blocks with 5+ duplicated lines during 2024." On rework, taking
  2021 as the pre-AI baseline, they measure "a 20-25% increase in the
  percent of new lines that get revised within a month." Read the
  limits with the figures: this is a commercial code-analytics vendor,
  not peer review; it never identifies *which* commits were
  AI-authored and runs no control group, so it is an era-level
  correlation between repository metrics and the years AI adoption
  climbed. Their separate 2026 report is not on this page — see below.

Independent corroboration for the direction, from a completely different
method, is the 18%/39% warnings-and-complexity result in the agents
section above. Two vendors and one academic group finding the same shape
is worth more than any one of them alone; none of them establishes cause.

## Security: two studies, one disagreement

Security is at once the best-evidenced and least settled corner of this
literature. Two peer-reviewed user studies ran comparable experiments
and reached different conclusions — and that disagreement is more useful
to you than either result on its own, because it shows what "the field
disputes this" actually looks like from the inside.

- **The study that found worse security.**
  [Do Users Write More Insecure Code with AI
  Assistants?](https://arxiv.org/abs/2211.03622) (Perry, Srivastava,
  Kumar, Boneh; Stanford, published at ACM CCS 2023;
  [study record](learn/research-evidence/users-write-insecure-code.md))
  ran "the first
  large-scale user study examining how users interact with an AI Code
  assistant to solve a variety of security related tasks across
  different programming languages." After exclusions it analyzed 47
  participants across five tasks, and reports that "participants who had
  access to an AI assistant based on OpenAI's codex-davinci-002 model
  wrote significantly less secure code than those without access," and
  that they "were more likely to believe they wrote secure code."
- **The study that did not.** [Lost at C: A User Study on the Security
  Implications of Large Language Model Code
  Assistants](https://arxiv.org/abs/2208.09727) (Sandoval, Pearce, Nys,
  Karri, Garg, Dolan-Gavitt; USENIX Security 2023;
  [study record](learn/research-evidence/lost-at-c.md)) ran a study with
  N = 58 student programmers "implementing a singly-linked 'shopping
  list' structure in C" and concluded that "the security impact in this
  setting (low-level C with pointer and array manipulations) is small:
  AI-assisted users produce critical security bugs at a rate no greater
  than 10% more than the control, indicating the use of LLMs does not
  introduce new security risks."
- **What separates them is the whole lesson.** Different languages,
  different tasks, different assistants, different populations,
  different definitions of the bugs being counted. Neither study is
  sloppy and neither refutes the other. The honest position today is
  that AI assistance *can* lead people to ship insecure code, and
  whether it does so in your setting is not something the literature can
  yet tell you — which is an argument for checking, not for relaxing.
- **What both sides leave standing: the confidence gap.** The Perry
  result that has not been contradicted is the one about belief, not
  code — people with an assistant were more likely to *think* their code
  was secure. Note which half of that finding is easy to feel from the
  inside, and which is not.
- **Measuring the tool instead of the user.** [Asleep at the Keyboard?
  Assessing the Security of GitHub Copilot's Code
  Contributions](https://arxiv.org/abs/2108.09293) (Pearce, Ahmad, Tan,
  Dolan-Gavitt, Karri; IEEE Symposium on Security and Privacy 2022)
  built 89 scenarios around high-risk weakness classes, produced 1,689
  programs, and "found approximately 40% to be vulnerable." That is a
  2021-era model, deliberately prompted in security-relevant situations
  — not a prediction about your next completion. Read it as the reason
  the reviewing habit exists, not as a hit rate.
- **The supply-chain number, and the statistic that explains the
  attack.** [We Have a Package for You! A Comprehensive Analysis of
  Package Hallucinations by Code Generating
  LLMs](https://arxiv.org/abs/2406.10279) (Spracklen, Wijewickrama,
  Sakib, Maiti, Viswanath, Jadliwala; USENIX Security 2025;
  [study record](learn/research-evidence/package-hallucinations.md)) ran 16
  models over "576,000 code samples in two programming languages" and
  reports that "the average percentage of hallucinated packages is at
  least 5.2% for commercial models and 21.7% for open-source models,"
  amounting to "205,474 unique examples of hallucinated package names."
  Counting package *references* rather than samples, their tests
  "generated a total of 2.23 million packages in response to our
  prompts, of which 440,445 (19.7%) were determined to be
  hallucinations." Then the statistic that turns an annoyance into an
  attack surface: "43% of hallucinated packages were repeated in all 10
  queries, while 39% did not repeat at all across the 10 queries." Read
  both halves. Many invented names are one-offs — but a name a model
  invents *reliably* is a name someone can register in advance and wait
  beside.

### Agents are a separate security question, and it has its own numbers

Everything above measures code *generation*. Once a tool can act — read
files, fetch pages, call other tools — the question changes from "is this
code safe" to "can a stranger make this tool work against me".
Peer-reviewed benchmarks measure that directly, and they matter for the
[three-ingredient rule](handbook/practice/security-basics-for-ai-coding.md)
this site teaches.

- **How often the attack works.**
  [InjecAgent: Benchmarking Indirect Prompt Injections in Tool-Integrated
  Large Language Model Agents](https://arxiv.org/abs/2403.02691) (Zhan,
  Liang, Ying, Kang; ACL 2024 Findings;
  [study record](learn/research-evidence/injecagent.md)) built 1,054 test
  cases across 17
  user tools and 62 attacker tools, and found that "agents are vulnerable
  to IPI attacks", with a leading model of the time "vulnerable to attacks
  24% of the time" — and success rates nearly doubling when the attacker's
  instructions were reinforced with hacking prompts. Note what that
  number is and is not: roughly one in four is not a rare edge case, and
  it is also not a solved problem you can prompt your way out of, since
  trying harder as an attacker worked.
- **The split we teach is the split they measure.** That paper sorts
  attacks into two categories — **direct user harm** and **private data
  exfiltration**. Our rule makes the same cut for the same reason: the
  three-ingredient check is about data being *stolen*, and an agent that
  can delete, send, or spend is a different problem that needs no private
  data at all. Useful to know that a peer-reviewed benchmark arrived at
  the same two-way division independently.
- **The other half of a tool is what it says about itself.** InjecAgent
  measures instructions arriving in what a tool *returns*. The second channel
  is the tool's own name, description and schema — text the model reads before
  you have typed anything.
  [MCPTox](/landscape?q=MCPTox#landscape-entry-mcptox) (Wang, Gao, Wang, Liu,
  Sun, Cheng, Shi, Du, Li; AAAI-26, published 14 March 2026) built poisoned
  descriptions from 353 authentic tools on 45 live MCP servers and ran them
  past 20 agent settings: average attack success **36.5%**, highest **72.8%**
  (o1-mini), and "agents rarely refuse these attacks, with the highest refused
  rate (Claude-3.7-Sonnet) less than 3%" (checked 2026-09-20). Read it with the
  second measurement beside it:
  [MCP Security Bench](https://iclr.cc/virtual/2026/poster/10007929) (Zhang,
  Li, Luo, Liu, Li, Xu; ICLR 2026 poster) ran twelve MCP attacks through real
  tools and scored the description-embedded one at **20.21%** — below its own
  worst channel, out-of-scope parameter requests, at **76.5%**
  ([paper](https://arxiv.org/abs/2510.15994), checked 2026-09-20). The
  disagreement is the useful half: the rate moves with the setup, and the
  description is not even the worst thing a tool's metadata can do to you.
  Read either as a floor on attention, not a probability for your own setup —
  each card records the study's own limits.
- **Whether the model can even tell.**
  [R-Judge: Benchmarking Safety Risk Awareness for LLM
  Agents](https://arxiv.org/abs/2401.10019) (Yuan, He, Dong, Wang, Zhao,
  Xia, Xu, Zhou, Li, Zhang, Wang, Liu; EMNLP 2024 Findings) tested
  whether models recognize risk in "569 records of multi-turn agent
  interaction, encompassing 27 key risk scenarios among 5 application
  categories and 10 risk types". The result is the one to carry: the
  best-performing model reached **74.42%**, and the paper reports that "no
  other models significantly exceed the random." This is the evidence
  behind a claim the practice pages make on judgment alone — that asking
  the tool to police itself is not a control. A model that spots risk
  three times in four, with the rest of the field at chance, is not a
  safety mechanism.

## Learning outcomes: novices gain speed and can lose understanding

- **Pooled across the literature, the learning effect cannot be
  distinguished from zero.** The meta-analysis that opens this page
  ([Maier et al.](https://arxiv.org/abs/2605.04779)) pooled learning
  outcomes separately from productivity and found "no statistically
  significant effect of GenAI assistance on learning outcomes (g = 0.14,
  95% CI: [-0.18, 0.47])." Read the interval rather than the point
  estimate: it spans meaningful harm and meaningful benefit, which is
  what a young and heterogeneous literature looks like before it
  settles. The individual studies below are the spread inside that
  interval, and they are the more useful reading, because they show
  the tasks, interventions and later checks behind each result rather than
  averaging over all of them.
- **The largest study on this page found that offering AI *reduced*
  engagement — and reversed that for the poorest countries.**
  [The GPT Surprise: Offering Large Language Model Chat in a Massive
  Coding Class Reduced Engagement but Increased Adopters Exam
  Performances](https://arxiv.org/abs/2407.09975) (Nie, Chandak, Suzara,
  Malik, Woodrow, Peng, Sahami, Brunskill, Piech; published at L@S 2025;
  [study record](learn/research-evidence/gpt-surprise-coding-class.md))
  is a randomized controlled trial across "5,831 students from 146
  countries in an online coding class" — more than a hundred times the
  sample of most studies here. It reports "positive benefits on exam
  performance for adopters, the students who used the tool," and, in the
  same breath, that "the advertisement of GPT-4 led to a significant
  average decrease in exam participation," with "similar decreases in
  other forms of course engagement."
  **Then the finding that matters most for this site:** "Offering access
  to LLMs to students from low human development index countries
  increased their exam participation rate on average." The average effect
  and the effect on the students this hub is built for point in opposite
  directions. Two honest limits: the abstract gives no numeric effect
  size, so none is quoted here, and the intervention was *advertising*
  access rather than requiring use — which is closer to how this site
  works than to a classroom mandate.
- **Observed approaches accompanied different outcomes.**
  [How Novices Use LLM-Based Code Generators to Solve CS1 Coding Tasks in
  a Self-Paced Learning Environment](https://arxiv.org/abs/2309.14049)
  (Kazemitabaar, Hou, Henley, Ericson, Weintrop, Grossman; Koli Calling
  2023) analyzed 33 learners aged 10–17 across 45 Python tasks. The authors
  identified single-prompt, step-by-step, hybrid and manual approaches.
  The whole-solution, single-prompt approach had the strongest code-authoring
  scores and the weakest subsequent code-modification scores during training.
  Learners were not randomly assigned to these approaches, so this association
  does not establish that requesting a complete answer caused lower learning.
  It gives a useful reason to check whether you can change a working example,
  as the [Studying with AI](skills/studying-with-ai.md) routine does.
  Source reopened 2026-10-20.
- [The Widening Gap: The Benefits and Harms of Generative AI for Novice
  Programmers](https://arxiv.org/abs/2405.17739) (Prather et al., ICER
  2024) — 21 lab sessions of observation, interview, and eye tracking,
  not an effect-size claim — found struggling novices "finished with an
  illusion of competence" and thought they performed better than they
  did; AI can compound existing metacognitive difficulties and introduce
  new ones.
- **Completing a task can leave gaps in understanding.**
  [How AI Impacts Skill Formation](https://arxiv.org/abs/2601.20245)
  (Shen & Tamkin, 2026; [study record](learn/research-evidence/ai-skill-formation.md))
  randomized AI access for 52 developers learning Trio. The GPT-4o sidebar
  group scored lower on an immediate quiz (*d* = 0.738, *p* = 0.010), with
  no significant average speed gain. The study record distinguishes the
  paper's scoring presentation from the authors' summary and records the
  sample and duration limits. Some engaged interaction patterns accompanied
  stronger scores, but those styles were **observed, not randomly assigned**;
  they do not establish which habit caused a learning benefit. Use
  [Studying with AI](skills/studying-with-ai.md) for a small routine you can
  try and check, with your usual input and access tools.
- [Studying the effect of AI Code Generators on Supporting Novice
  Learners in Introductory Programming](https://arxiv.org/abs/2302.07427)
  (Kazemitabaar et al., CHI 2023) — 69 novices aged 10–17, 45 Python
  tasks — found AI help significantly increased code-authoring
  performance (1.15x completion, 1.8x scores) without hurting manual
  skills, but the retention advantage a week later was not
  statistically significant, and learners with stronger pre-test scores
  benefited most: the prepared gain more.
- [CodeAid](https://arxiv.org/abs/2401.11314) (Kazemitabaar et al., CHI
  2024; [study record](learn/research-evidence/codeaid-classroom-deployment.md))
  deployed a guardrailed assistant — helpful answers "without
  revealing code solutions" — in a 700-student class for 12 weeks:
  showing how a learning-oriented assistant was used at classroom scale.
  This qualitative deployment does not estimate a causal improvement in exam
  scores; its [study record](learn/research-evidence/codeaid-classroom-deployment.md)
  separates observed use from learning-effect claims.
- [The Effects of GitHub Copilot on Computing Students' Programming
  Effectiveness, Efficiency, and Processes in Brownfield Programming
  Tasks](https://arxiv.org/abs/2506.10051) (Shihab et al., 2025)
  found students 35% faster on existing-codebase tasks, but they
  "reported concerns about not understanding how or why Copilot
  suggestions work." Only 10 participants — suggestive, not a headline.

## Adoption and trust: usage up, trust down

- The [Stack Overflow Developer Survey
  2025](https://survey.stackoverflow.co/2025/ai) (49,000+ respondents,
  self-selected online sample): 84% use or plan to use AI tools, yet
  only 3.1% highly trust the output, 46% actively distrust it, and the
  top frustration (66%) is "AI solutions that are almost right, but not
  quite." The
  [2026 survey](https://survey.stackoverflow.co/2026/ai/data)
  ([results published 6 October 2026](https://stackoverflow.blog/2026/10/06/the-results-of-the-2026-developer-survey-are-here/);
  [30,903 responses from 169 countries](https://survey.stackoverflow.co/2026/methodology))
  asked about trust with different answer options, so do not set the two
  years side by side: 48.0% chose "I trust it when I can easily verify
  the output" and 6.6% "I trust it for many tasks, including important
  work decisions" (checked 2026-10-18).
- [DORA: State of AI-assisted Software Development
  2025](https://dora.dev/research/2025/dora-report/) (Google Cloud,
  survey correlations rather than causal evidence). The landing page
  carries the report and its framing but not its figures; those are in
  the
  [official announcement](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report),
  which reports "survey responses from nearly 5,000 technology
  professionals from around the world," that "90% of survey respondents
  report using AI at work," that "more than 80% believe it has increased
  their productivity," and that "30% report little or no trust in the
  code generated by AI." Unlike [DORA
  2024](https://dora.dev/research/2024/dora-report/) — which associated
  AI adoption with *reduced* delivery throughput and stability — 2025
  found a positive relationship with throughput, but stability still
  suffers. The much-quoted line "AI doesn't fix a team; it amplifies
  what's already there" is Google Cloud's announcement wording, not a
  sentence in the report itself; the report's own version is that AI is
  an amplifier that magnifies an organization's existing strengths and
  weaknesses.
- **A framework, not a finding: DORA's ROI report.**
  [The ROI of AI-assisted Software
  Development](https://dora.dev/ai/roi/report/) (DORA and Google Cloud)
  exists, and its landing page is public — but the report body is behind
  a form, so **we do not quote it here**. That matters more than the
  inconvenience: a business-case guide is exactly the kind of document
  whose numbers get repeated as if they were measurements. What can be
  said from the public page is that it is a framework for making an
  adoption case, not new empirical evidence; its research content leans
  on the 2025 DORA report cited above. If you find its figures quoted
  somewhere, check whether they are findings or inputs to a worked
  example before you repeat them. Re-checked 2026-11-28: the landing
  page still sends you to a Google Cloud form (on 2026-09-23 the PDF
  itself also opened from a direct link). We have not yet read it in full for this page, so no finding from it is quoted here; the one figure we traced from it is rejected below.

## Field reports: one project at a time

Everything above is a study — a population, a comparison, an effect size. A
different kind of evidence is a single named project, told by the people who
did it, with the numbers and the failures. Neither substitutes for the other,
and the field reports are often more use when you are deciding what to try
tomorrow, because they say what the work actually looked like.

Four that disclose enough to be checkable:

- [Rewriting Bun in Rust](/landscape?q=Rewriting%20Bun%20in%20Rust#landscape-entry-rewriting-bun-in-rust) — 535,496
  lines of Zig ported in eleven days by about 64 concurrent agents, with the
  cost, the adversarial review scheme, and the regressions that shipped.
- [How is Google using AI for internal code migrations?](/landscape?q=How%20is%20Google%20using%20AI%20for%20internal%20code%20migrations#landscape-entry-google-llm-code-migrations)
  — four migrations inside a 500-million-line codebase, and the finding that
  the limiting factor became human review speed rather than generation.
- [Accelerating Large-Scale Test Migration with LLMs](/landscape?q=Accelerating%20Large-Scale%20Test%20Migration%20with%20LLMs#landscape-entry-airbnb-test-migration-llm)
  — 3,500 test files, and the validated state machine that made an unattended
  loop over them safe to run.
- [The end of the curl bug-bounty](/landscape?q=The%20end%20of%20the%20curl%20bug-bounty#landscape-entry-curl-bug-bounty-end)
  — the other direction: what unreviewed AI-generated security reports did to
  one maintainer's triage queue.

Read them the way you would read any first-party account. Three of the four are
written by the organisation that did the work, so the schedule and the cost are
reported rather than audited. The reason they are here anyway is that each one
says what did not work, which is the part a case study leaves out.

## How to use this page

Every claim above links its source; if a sentence has no link, treat it
as our editorial framing, not evidence. "We could not verify" means we
tried to fetch the official source on the date shown and could not
confirm the numbers there — it does not mean the claim is false. Two
items are deferred and one number is rejected:

- **GitClear's 2026 report, *The Maintainability Gap*** — its page on
  gitclear.com summarizes it, but the report itself is behind a form that
  asks for a business email, so we have not read it and none of the
  figures circulating from it appear here. The 2025 report above *was*
  reachable and is cited. Re-checked 2026-11-28: the page, which returned
  HTTP 403 to us on 2026-09-23, now loads; the report is still behind the
  form.
- **Dell'Acqua et al., *Navigating the Jagged Technological
  Frontier*** — the field experiment with BCG consultants that gave the
  field the phrase "jagged frontier," and the natural citation for the
  jaggedness idea this site teaches in
  [how AI coding models actually work](handbook/understand/how-ai-coding-models-actually-work.md).
  Both hosts we can reach for it — hbs.edu and SSRN — refuse automated
  fetches, so we have not read the paper at the source and quote no
  figure from it. It is knowledge work, not software engineering, in any
  case. Re-checked 2026-11-28: still unavailable.
- **Rejected, not deferred: "35–40% on greenfield, 10% or less on
  brownfield."** This split is quoted inside the DORA ROI report as
  "research analyzing tens of thousands of engineers," and its footnote
  points only at Stanford's
  [Software Engineering Productivity Research](https://softwareengineeringproductivity.stanford.edu)
  site — which publishes no such figure and no paper containing one. It
  would have been the neatest bridge between the METR and Peng results
  on this page, and we are not using it. A number can be laundered into
  respectability by the publication that quotes it.

One inoculation: the MIT Media Lab preprint
[Your Brain on ChatGPT](https://arxiv.org/abs/2506.08872) (Kosmyna et
al., 2025) is often cited as proof that AI coding erodes your brain. It
is a small EEG study of *essay writing*, not programming — cite it for
what it is or not at all.

The pattern across all of it: AI assistance reliably changes how work
*feels* and often changes throughput, while quality, security,
stability, and understanding are where the costs hide — and where the
studies stop agreeing. That is why this site keeps
saying [verify everything](handbook/practice/verify-everything.md) —
and for reading vendors' own numbers, see
[making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md).

**Next in the handbook:** [How tools see your codebase](handbook/understand/how-tools-see-your-codebase.md)
