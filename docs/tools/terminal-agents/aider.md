---
title: Aider
sidebar_position: 5
description: Open-source command-line AI pair programmer that edits files and auto-commits each change to git; bring your own key, or $0 with a local model.
level: intermediate
language: English (works with prompts in many languages)
cost: free
access: "Aider is free and open-source (Apache-2.0) with no account for the tool itself. You bring your own model: pay only your chosen provider, or drop to $0 by pointing it at a free API tier or a local model. The documented install is `python -m pip install aider-install` followed by `aider-install`; set an API-key environment variable, then run it in your git repository."
source: "https://aider.chat"
tags: [intermediate, free, tools, ai-free-tier, interactive, by-individual]
maturity: established
format: interactive
made_by: individual
access_account: none
access_account_source: "https://aider.chat/docs/llms/ollama.html"
access_region: "Open-source CLI with no project-specific country gate; model provider, package registry, and local law govern hosted inference"
access_region_source: "https://github.com/Aider-AI/aider"
access_status: open
last_checked: "2026-10-22"
---

Aider is an open-source command-line AI pair programmer. You run it inside a
git repository, point it at files, and it reads and edits them — then
auto-commits each change to git with a generated message. It is pure
terminal: no browser, no editor plugin.

## Why it's here

It is free (Apache-2.0) and works with any model, so the only cost is the model
provider you choose, and that cost drops to $0 if you use a free API tier or a
local model. Note first: the repository has had no push since 22 May 2026 (see
"Good to know"). The automatic
git commits make everything it does undoable — but note they invert the
review-then-commit habit this site teaches: the change is committed
*before* you review it, so your review step becomes inspecting the last
commit (`git show`) and reverting what you reject, rather than approving
a diff first. Practice on a disposable branch until that feels routine.

## How to access it

1. Install it. The documented route is `python -m pip install aider-install`
   followed by running `aider-install`; the docs also list a one-line install
   script, [uv](/landscape?q=uv%20Python#landscape-entry-uv), `pipx`, and plain `pip install aider-chat` (the pip routes are
   documented for Python 3.9–3.12). There is no Homebrew route in the official
   install guide, whatever older write-ups say. No account with Aider, no credit
   card for the tool.
2. Set an API-key environment variable for your chosen provider (or point
   it at a local model).
3. Run `aider` inside your git repository.

## Free and affordable access

- **The tool:** free and open-source under Apache-2.0 (checked 2026-10-22).
- **Bring-your-own-key:** you pay only your chosen provider — no
  subscription and no markup.
- **$0 route:** use a free API tier or a local model (via a local runner
  or any compatible endpoint) and pay nothing for inference.
- Quality depends heavily on the model you connect, so a stronger model
  costs more but works better. Aider's own
  [LLM leaderboards](/landscape?q=Aider%20LLM%20Leaderboards#landscape-entry-aider-llm-leaderboards)
  score models through its harness with a cost per run; the entry says how
  dated those rows are.

## Good to know

- **Development has been quiet since May 2026, and that is worth knowing
  before you build a habit on it.** Re-checked 2026-11-12: the repository's last
  push is still 2026-05-22. There is no archive notice. The newest PyPI release
  is aider-chat 0.86.2, uploaded 12 February 2026, before that last push. A
  mature tool does not need weekly commits to keep working. But almost six
  months without a commit is past the point where "slowdown" covers it: if you
  want a project that is visibly tracking a fast-moving field, compare against
  [OpenCode](./opencode.md) and [Cline](tools/editors/cline.md) first. Source:
  [repository](https://github.com/Aider-AI/aider) and
  [PyPI](https://pypi.org/project/aider-chat/) (both checked 2026-11-12).
- **Training and retention.** Aider sends your prompts and code only to the
  model provider whose API key you supply, so that provider's policy governs
  training and retention; its own docs say Aider "never collects your code,
  prompts, chats, keys or any personal info", and its privacy policy sets no
  retention period. Source:
  [privacy](https://aider.chat/docs/more/analytics.html) (checked 2026-10-22).
- **Default approvals.** Aider's options page lists `--auto-commits` as `True`
  by default and `--auto-lint` as `True`, so every edit is committed and your
  linter runs on the edited files with no prompt; `--auto-test` is `False`, so
  your test suite is not run unless you ask. Source:
  [options](https://aider.chat/docs/config/options.html) (checked 2026-10-22).
  A shell command the *model* suggests is handled differently: that prompt
  requires an explicit yes, and a `--yes-always` run answers it **no** rather
  than yes, so the blanket-approval flag fails safe on the riskiest step.
  Source: aider's own
  [io.py](https://github.com/Aider-AI/aider/blob/main/aider/io.py) and
  [base_coder.py](https://github.com/Aider-AI/aider/blob/main/aider/coders/base_coder.py)
  (both checked 2026-09-20).
- **Sandbox: there is none, and there is no security policy either.** Aider's
  repository security page reads "This project has not set up a SECURITY.md file
  yet", and the documentation has no sandboxing, permissions or threat-model
  page. Source:
  [security policy](https://github.com/Aider-AI/aider/security/policy)
  (checked 2026-10-22). By
  [security basics](handbook/practice/security-basics-for-ai-coding.md#where-the-dials-actually-are)
  that absence is itself the finding: the limit has to come from outside the
  tool. Note what is in reach — aider looks for a `.env` in "Your home
  directory. The root of your git repo. The current directory", so a key in
  `~/.env` is readable from every Aider session on the machine, not just this
  project's. Source: [dotenv](https://aider.chat/docs/config/dotenv.html)
  (checked 2026-10-22).
- No graphical interface — it is terminal-first.
- Because every change is a git commit, rolling back a bad edit is
  straightforward.

## Lower-risk starter configuration

- Practice on a disposable branch — because it auto-commits, your review step
  is inspecting the last commit (`git show`) and reverting what you reject.
- Start with a free API tier or a local model so there's no bill.
- Review each command it proposes before letting it run tests or lint.
- Keep secrets out of the repo and prompts; API keys live in environment
  variables, not files.
- With a paid provider, set a spending cap.

## Related

- Category overview: [terminal and coding agents](tools/terminal-agents/index.md)
- Practice: [Steer a coding agent through one small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
  — tool-neutral, and there is no Aider walkthrough here yet. Its
  [plan step](tutorials/projects/steer-a-coding-agent-through-a-small-change.md#3-ask-for-a-plan-in-read-only-mode)
  is Aider's [ask mode](https://aider.chat/docs/usage/modes.html), which will
  "never make changes"; its review step is the `git show` habit above, plus
  `/undo` for a change you reject (checked 2026-10-22).
- Who maintains it: [Paul Gauthier](/people#person-paul-gauthier), who created
  Aider — his card on the people page records his recent release cadence,
  the thing to watch given the slowdown noted above.
- Skill: [Working with agents](handbook/grow/understanding-agents.md#manage-one-safely)
- Skill: [Git and version control](skills/git-and-version-control.md)
- [Understanding coding agents](handbook/grow/understanding-agents.md)
- [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md)
- [Run a local model with Ollama](tools/local-models/ollama.md)
- [Google AI Studio (free API key)](opportunities/model-apis/google-ai-studio.md)
