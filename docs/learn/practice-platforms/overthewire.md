---
title: OverTheWire wargames
sidebar_position: 11
description: "Community-run terminal security games with zero signup — the Bandit game teaches Unix/Linux basics to absolute beginners one SSH level at a time."
level: intermediate
language: English
cost: free
access: "No account, no form, nothing: open a terminal and connect with the published credentials (Bandit level 0: ssh to bandit.labs.overthewire.org, port 2220, username and password both 'bandit0'). Each level's page tells you what to learn; solving it reveals the password to the next."
source: "https://overthewire.org/wargames/"
tags: [intermediate, free, practice, guides, interactive, by-open-project]
maturity: established
format: interactive
made_by: open-project
last_checked: "2026-09-20"
---

A long-running community project of security "wargames" you play
entirely in a terminal. The entry game, Bandit, is — in the site's own
words — "aimed at absolute beginners," and it doubles as a command-line
course: every level teaches one real Unix
skill (reading files, searching, permissions, pipes) with a puzzle as
the reward.

## Why it's here

It is the rare resource with literally zero gate: no account or email —
publicly published credentials and an SSH client are
the whole entry requirement. For a learner who just finished
[the terminal-facing basics](tutorials/basics/run-and-change-a-small-program.md),
Bandit turns command-line practice from homework into a game — and
command-line comfort is exactly what
[agent-style tools](handbook/grow/understanding-agents.md) assume.

## Good to know

- **You need a terminal and SSH** — there is no browser mode. On a
  phone this is not the right tool; start with our
  [browser-based routes](start-here/paths/the-full-path.md) instead.
- Start with Bandit specifically. The site suggests an order, and the
  later games (Narnia, Behemoth...) are genuinely hard — they are
  destinations, not the door.
- Community-run and donation-funded: no certificates, no support desk,
  occasionally a rough edge. At our 2026-09-20 check the wargames pages were
  live and Bandit's own level-0 page still published the same way in — "The
  host to which you need to connect is bandit.labs.overthewire.org, on port
  2220. The username is bandit0 and the password is bandit0" — though we
  verify the page, not the SSH server itself.
- Rule of the genre: only attack the game servers provided for it.
  The [security habits skill](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) covers the
  ethics.

## Related

- [picoCTF / CyLab Security Academy](learn/practice-platforms/picoctf-cylab-academy.md) —
  the browser-first, gentler entry to the same genre.
- [Preserve and compare a working version](tutorials/basics/your-first-git-commit.md) —
  the other terminal habit worth building early.
