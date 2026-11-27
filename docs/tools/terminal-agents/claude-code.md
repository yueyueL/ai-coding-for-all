---
title: Claude Code
sidebar_position: 2
description: Anthropic's coding agent reads a project, edits files, and runs commands; compare paid access and targeted free programs before starting.
level: advanced
language: English interface; official documentation also in German, Spanish, French, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, and Simplified and Traditional Chinese
language_codes: [en, de, es, fr, id, it, ja, ko, pt, ru, zh-Hans, zh-Hant]
cost: paid
paid_reference: true
access: Install the tool for free, then sign in with a qualifying subscription, prepaid Console account, or approved sponsored access. Pro includes Claude Code at $20/month or $200 billed annually; the ordinary Free plan does not include it (checked 2026-10-22). Before paying, check the targeted Claude for Teachers and Claude for Open Source programs linked below; eligibility and time limits apply.
source: "https://claude.com/product/claude-code"
cost_source: "https://claude.com/pricing"
tags: [advanced, paid, tools, interactive, by-product-company]
maturity: established
format: interactive
made_by: product-company
access_account: application
access_account_source: "https://code.claude.com/docs/en/overview"
access_region: "Anthropic-supported countries and regions"
access_region_source: "https://www.anthropic.com/legal/supported-regions"
access_status: open
last_checked: "2026-10-22"
---

Claude Code is an agentic coding tool from Anthropic. It reads your
codebase, edits files, runs commands, and integrates with your development
tools. It runs in the terminal, and also as editor extensions, a desktop
app, and on the web.

## Start here

- **Checking whether you can use it for free?** Start with
  [free and affordable access](#free-and-affordable-access). The ordinary
  free Claude account and an approved access program are different routes.
- **Already have access?** Read the
  [official quickstart](https://code.claude.com/docs/en/quickstart), then use
  [Steer a coding agent through one small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
  to practice planning, diff review, and independent checks. Allow 45–75
  minutes on a computer. That Hub tutorial is **experimental**: its
  individual tool routes still need device walkthroughs, including Claude
  Code; it is a method to follow, not a tested Claude Code setup guide.
- **New to code or working on a phone?** Start with
  [Change code you didn't write](tutorials/basics/change-code-you-didnt-write.md)
  instead: about 30 minutes, with a no-account route. Return when you can
  explain a small change and check its result.

## Why a paid reference is included

It is a reference point for whole-task coding agents — "refactor this
module", "find why this test fails and fix it". Omitting a
category-defining tool would make the comparison less useful, but inclusion
is not a recommendation to pay: Claude Code is not required anywhere on the
free guided path. Its general-purpose access is paid; the targeted programs
below can cover access for people who qualify.

**Free alternative:** use [OpenCode](tools/terminal-agents/opencode.md) or
[Cline](tools/editors/cline.md) with a local model when keeping both code and
inference on your machine matters ([Aider](tools/terminal-agents/aider.md) also
works, but its repository has had no push since May 2026), or compare
the current hosted account gates in the
[terminal-agent overview](tools/terminal-agents/index.md).
For an individual who does not qualify for a sponsored program, the entry
paid subscription is Pro;
[Free and affordable access](#free-and-affordable-access) below carries its
price and the date that price was checked. Running it through a cloud provider
instead bills through that provider — see
[how to access it](#how-to-access-it).

## How to access it

1. Install with the native installer (a shell command on macOS/Linux,
   PowerShell on Windows), Homebrew, or WinGet, then run `claude` in your
   project. Installation itself is free.
2. Sign in with a qualifying subscription, including one granted through an
   approved access program, **or** an API (Console) account. The
   [Anthropic API entry](opportunities/model-apis/anthropic-api.md) covers the
   Console route: prepaid, metered, and billed separately from any
   subscription.
3. **Or through a cloud provider.** Anthropic's deployment documentation lists
   Amazon Bedrock, Claude Platform on AWS, Google Cloud's Agent Platform, and
   Microsoft Foundry, and says that for Bedrock and Vertex you can "run `claude`
   and select 3rd-party platform at the login prompt to launch an interactive
   setup wizard" in its
   [third-party integrations doc](https://code.claude.com/docs/en/third-party-integrations)
   (checked 2026-10-22). This bills through your cloud account at token rates
   rather than a subscription, so it is an infrastructure and compliance route
   for organizations — not a way to pay less.

There is no guided Claude Code first session on this site; the
[steer tutorial](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)'s
method transfers.

## Free and affordable access

- **US K-12 teachers can get a free year that includes Claude Code.**
  [Anthropic's teacher terms guide](https://support.claude.com/en/articles/15926041-claude-for-teachers-your-data-and-our-terms)
  confirms that verified US K-12 educators receive Claude Code with the
  teacher offering. Sign up by June 30, 2027 for a full year of access;
  this is for educators, not students. A school or district can also
  [set up a free organization](https://support.claude.com/en/articles/16559896-set-up-claude-for-teachers-for-your-school-or-district)
  whose administrators choose which features staff may use. The
  [Claude for Teachers entry](opportunities/educators.md#shelf-entry-anthropic-claude-for-teachers)
  keeps the eligibility, application, and deadline together (sources checked
  2026-10-22).
- **Three narrower programs include it too.** Each has its own dated entry
  with the eligibility rules:
  [Claude for Open Source](opportunities/memberships/index.md#shelf-entry-anthropic-claude-for-open-source)
  offers approved open-source contributors six months of Claude Ultra at no
  cost ([official application](https://claude.com/contact-sales/claude-for-oss),
  checked 2026-11-19);
  [Claude for Nonprofits](opportunities/memberships/index.md#shelf-entry-anthropic-claude-for-nonprofits)
  sells discounted Team seats to verified nonprofits and schools; and
  [Claude Team for scientists](opportunities/credits/index.md#shelf-entry-anthropic-claude-team-research-labs)
  has limited promotional Standard seats at $0 for verified research groups,
  with payment details and later renewal required. The scientist promotion
  lasts 12 months, has 1–25 seats per group, and is subject to availability
  and confirmation after verification (checked 2026-10-22). Nonprofit seats
  remain paid. Everything else this site lists from the same maker is on
  the [Anthropic and Claude maker page](/made-by/anthropic-and-claude).

- **No general free tier.** The ordinary Claude Free plan excludes Claude
  Code; this does not exclude the targeted free programs above. See the
  [official plan comparison](https://claude.com/pricing) (checked 2026-10-22).
- **Entry paid subscription:** Pro includes Claude Code at $20/month billed
  monthly, or $200 paid up front for a year. The product page displays the
  annual rate as $17/month; that is not a monthly payment option. Taxes and
  usage limits apply (checked 2026-10-22).
- **Higher tiers:** the next plan up starts at $100/month with a $200/month
  option above it; team seats include the tool; or pay per token through a
  developer console account, where the page says usage "consumes API tokens at
  standard API pricing".

## Good to know

- **Training and retention.** Claude Code's entry tier is the Pro plan, under
  consumer terms: Anthropic trains on Free/Pro/Max data "when this setting is
  on (including when you use Claude Code from these accounts)" — 5-year
  retention if on, 30 days if off. Turn Model Improvement off at
  claude.ai/settings/data-privacy-controls. Source: [data
  usage](https://code.claude.com/docs/en/data-usage) (checked 2026-10-22).
- **Safety:** it runs commands and edits files. Review its diffs, check which
  permission mode the session started in, and use a sandbox and watch what
  access you grant.
  Claude Code's own permission and sandboxing pages are linked, with a
  check date, under
  [where the dials actually are](handbook/practice/security-basics-for-ai-coding.md#where-the-dials-actually-are).
- **Billing watch-out:** if an `ANTHROPIC_API_KEY` is set in your shell,
  Claude Code asks once whether to use it. Approve it, or run `claude -p`,
  and it bills at API rates instead of your subscription
  ([authentication docs](https://code.claude.com/docs/en/authentication),
  checked 2026-10-22). Check `/status` if costs look wrong.
- **Accessibility:** version 2.1.181 and later supports
  `claude --ax-screen-reader`. Anthropic also documents persistent
  screen-reader settings, reduced motion, terminal magnification, and
  color-vision-friendly themes in its
  [accessibility guide](https://code.claude.com/docs/en/accessibility).
- **Region:** the Simplified Chinese overview
  ([code.claude.com/docs/zh-CN/overview](https://code.claude.com/docs/zh-CN/overview))
  says Claude Code must reach claude.ai and the Anthropic API by default,
  which may not be directly reachable from mainland China (checked
  2026-10-22).
- Costs scale with codebase size and how many agents you run.
- It can over-edit — read the changes before accepting them.

## Lower-risk starter configuration

- **Check which mode the session actually started in before you trust it.** It
  is no longer the same for everyone: it depends on your plan, the surface you
  start from and your settings, and your first session after an install is not
  always the same as the next one. In the terminal the status bar names the
  active mode, and `claude --permission-mode plan` to explore (it blocks
  edits; set `useAutoModeDuringPlan` off if you want shell commands to prompt
  too) or `--permission-mode default` to approve each step yourself are how
  you override it; keep a sandbox on whichever you pick.
  [Where the dials actually are](handbook/practice/security-basics-for-ai-coding.md#where-the-dials-actually-are)
  carries the table and the dated links. For a sandbox outside the tool, the tools map
  lists Anthropic's
  [Sandbox Runtime](tools/ai-stack/building-blocks.md#shelf-entry-anthropic-sandbox-runtime) and
  Trail of Bits'
  [claude-code-devcontainer](tools/ai-stack/building-blocks.md#shelf-entry-trailofbits-claude-code-devcontainer).
  The second turns permission prompts off inside its container, so read its
  threat model first: it states what the container does not stop.
- Know which way its guards fail. A hook that errors or times out lets the
  tool run anyway; a hook that returns `deny` blocks it in every permission
  mode, including `bypassPermissions`. The table under
  [which way does it fail?](handbook/practice/security-basics-for-ai-coding.md#which-way-does-it-fail)
  and the
  [Claude Code hooks reference](learn/documentation/index.md#shelf-entry-claude-code-hooks-reference)
  are where that is written down.
- Keep the list of pre-approved domains short, and leave off any domain where
  anyone can host content (github.com, huggingface.co, pastebins).
  [CVE-2026-54316](https://github.com/advisories/GHSA-fg94-h982-f3mm), fixed in
  2.1.163 (checked 2026-09-19), sent data out through a domain that had been
  pre-approved, so no prompt appeared;
  [use coding agents safely](learn/use-coding-agents-safely.md) explains why
  that case matters, and its rung 7 shows how to check that your sandbox
  actually refuses.
- Check whether `ANTHROPIC_API_KEY` is set in your shell so you don't
  accidentally bill at API rates instead of drawing on your subscription.
- Point it at a throwaway repo or a fresh branch first.
- Review its diffs before accepting them — it can over-edit.
- Keep secrets out of files and prompts it can read; set an API spending cap if
  you pay per token.

## Learn it

Anthropic's own material is free, so you can learn the workflow before
deciding whether the plan is worth paying for:

- [Best practices for Claude Code](learn/external-guides/claude-code-best-practices.md)
  — Anthropic's own guide, readable with no account. Most of its planning,
  context and verification habits carry over to a free agent such as Aider.
- [Claude Code 101](learn/courses/index.md#shelf-entry-anthropic-claude-code-101)
  — Anthropic's beginner course; its card states the prerequisites and separate
  product access needed for practice. Continue with
  [Claude Code in Action](learn/courses/index.md#shelf-entry-anthropic-claude-code-in-action)
  when you already use single prompts and want longer sessions, configuration,
  automation and verification. For other courses, browse
  [Anthropic Academy](learn/courses/ai-assisted-development/anthropic-academy.md).
- A shorter video, a third-party course, or a book in Japanese or Korean:
  [Mastering Claude Code in 30 minutes](learn/external-guides/index.md#shelf-entry-mastering-claude-code-in-30-minutes),
  a 2025 Anthropic livestream, so some names have changed since; the free
  [Master.dev course](learn/courses/index.md#shelf-entry-master-dev-free-claude-code-course);
  a paid Japanese book,
  [実践Claude Code入門](learn/media/index.md#shelf-entry-jissen-claude-code-nyumon);
  and a free Korean one,
  [Claude Code 마스터하기](learn/media/index.md#shelf-entry-claude-code-mastering-ko).
- Free guides written in another language, each checked against its own
  pages rather than tried end to end: in Japanese,
  [0から分かる Claude Code 完全ガイド](learn/media/index.md#shelf-entry-zenn-claude-code-complete-guide),
  a 21-chapter Zenn book; in Korean,
  [Claude Code 플레이북](learn/external-guides/index.md#shelf-entry-claude-code-playbook-ko),
  five levels that follow the official docs closely; in Simplified Chinese,
  [AI-Coding-Guide-Zh](learn/external-guides/index.md#shelf-entry-ai-coding-guide-zh),
  50 tutorials with practice files.
- Anthropic's own documentation in your language: the overview, quickstart,
  setup, CLAUDE.md, skills, hooks, MCP and CLI reference pages are also
  published in German, Spanish, French, Indonesian, Italian, Japanese, Korean,
  Portuguese, Russian, and Simplified and Traditional Chinese. Swap `en` in an
  address such as `code.claude.com/docs/en/quickstart` for `de`, `es`, `fr`,
  `id`, `it`, `ja`, `ko`, `pt`, `ru`, `zh-CN` or `zh-TW` (checked 2026-10-16).

Despite its name,
[Learn Claude Code](learn/courses/ai-assisted-development/learn-claude-code.md)
teaches how to build an agent harness like this one, not how to use it.

## Does it work?

The studies on this site that measured work done with Claude Code count
different things. For output,
[CLI coding agents in a Microsoft rollout](learn/research-evidence/cli-coding-agents-at-microsoft.md)
followed tens of thousands of engineers using it and GitHub Copilot CLI over
four months; the authors estimate adopters merged roughly 24% more pull
requests. Read that with its own limits: one company studying its own
rollout, covering a tool it also sells, and merged pull requests count output,
not quality. [Early-2025 AI on experienced maintainers](learn/research-evidence/metr-developer-productivity-rct.md)
points the other way — a randomized trial in which AI-allowed tasks took 19%
longer — but its developers mainly used Cursor with Claude 3.5 or 3.7 Sonnet,
not Claude Code. METR's February 2026 update estimated speedups with newer
tools (−18% for returning developers, −4% for new ones), but both confidence
intervals cross zero, and METR calls its new data "an unreliable signal of the
current productivity effect of AI tools".

For what gets shipped,
[Understanding the (In)Security of Vibe-Coded Applications](/landscape?q=Understanding%20the%20%28In%29Security%20of%20Vibe-Coded%20Applications#landscape-entry-vibe-coded-applications-insecurity)
audited a random sample of deployed open-source apps built with Claude Code or
Lovable and found at least one exploitable vulnerability in the great majority
of them. Its own limits: it is a preprint, and the apps were found by tool
fingerprints in public GitHub repositories only. Claude Code was also one of
the auditors, a possible bias the authors say they checked against two
independent auditors. They report the rate as similarly high for both tools,
so read it as evidence about what people deploy, not a ranking of the two.
Before you deploy what it builds,
[review AI code like a stranger's code](handbook/practice/security-basics-for-ai-coding.md#review-ai-code-like-a-strangers-code).

When a score is quoted instead of a study,
[making sense of benchmark numbers](handbook/grow/making-sense-of-benchmarks.md)
says how much a score can carry, and
[Terminal-Bench](learn/research-evidence/index.md#shelf-entry-terminal-bench)
is a benchmark built from reproducible terminal tasks, the kind of work this
tool does.

## Who to follow

For what changed in the tool and why,
[Boris Cherny](/people#person-boris-cherny), who created it, posts as
features ship. [Cat Wu](/people#person-cat-wu) and
[Thariq Shihipar](/people#person-thariq-shihipar) did the same until they left
Anthropic in October 2026; their posts are a dated record of how features and
usage limits worked at launch. For how agents like it get attacked,
[Johann Rehberger](/people#person-johann-rehberger) publishes exploit
write-ups with the full attack chain, each disclosed to the vendor first, and
[Simon Willison](/people#person-simon-willison) covers prompt injection on
[his near-daily blog](learn/media/simon-willison-weblog.md).

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- Practice: [Steer a coding agent through a small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
- [Model APIs and access routes](opportunities/model-apis/index.md)
