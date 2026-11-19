---
title: "Understand & maintain a codebase: overview"
sidebar_position: 1
description: Tools for a codebase you did not write — hand a whole repository to a chat assistant, give an agent current docs, read a generated explanation, change code across the project, and keep memory between sessions.
---

import ShelfRoutes from '@site/src/components/ShelfRoutes';
import ShelfLandscape from '@site/src/components/ShelfLandscape';
import codeKnowledgeMaintenanceShelf from '@generated/materials-index/default/shelf-code-knowledge-maintenance.json';

You inherited a project, cloned one to learn from, or an agent has written
more of your own code than you have read. The tools here help with that
codebase as a whole: getting all of it in front of an assistant, giving an
agent accurate context, explaining it to you, changing it everywhere at once,
and remembering where you left off. They do not decide whether the code is
correct; that is the [review, test & secure guide](tools/quality/index.md).

## Short answer

**To ask a chat assistant about a whole repository, package it into one file
first** with [Gitingest](/landscape?q=Gitingest#landscape-entry-gitingest),
which makes one text digest from a web page or a command line, works from a
phone and needs no coding agent.

## What do you need?

**If you already run an agent, give it current documentation instead of
letting it guess:**
[Context7](/landscape?q=Context7#landscape-entry-context7) serves
version-specific library docs over MCP, and
[GitMCP](/landscape?q=GitMCP#landscape-entry-gitmcp) does the same for any
public GitHub repository with no install. To see how real projects call an
API before trusting an agent's guess,
[Grep by Vercel](#shelf-entry-grep-by-vercel) searches public GitHub code
with regular expressions, in a browser or as a remote MCP server with no key.

Grouped by the job. Counts are live.

<ShelfRoutes data={codeKnowledgeMaintenanceShelf} />

## How the options differ

Compared by kind, from the dated entries, 2026-09-24. Where a code path or a
plan differs by product, the entry says which.

| Kind | Who uses the result | Where your code goes | Private repository? |
| --- | --- | --- | --- |
| Repository packager | You, pasting it into a chat assistant | Stays on your machine with the command line; the chat assistant then receives all of it | Yes, from the command line; never paste secrets |
| [Docs and code maps for agents](#shelf-group-code-knowledge-maintenance-context) | Your coding agent, over MCP | Library docs come from a hosted service; a local code index stays on your machine | Local servers read it; the no-install hosted route reads public repositories |
| [Generated explanation](#shelf-group-code-knowledge-maintenance-explain) | You, as a wiki or answers to questions | Most index the repository on their own servers; one runs locally | Often only on a paid plan — check the entry |
| [Change or clean up the whole codebase](#shelf-group-code-knowledge-maintenance-change) | Your codebase, as a diff you review | Mostly local command-line tools; one hosted migration workbench | Yes |
| [Memory across sessions](#shelf-group-code-knowledge-maintenance-memory) | You or your agent, next time | On your device or in a cloud service, per entry | Per entry |

Structural tools (rewrite rules, migration recipes, dead-code finders) change
code the same way every time, so a diff of hundreds of files can be reviewed as
one rule. An agent asked to make the same change by hand edits each file
separately; prefer the rule when one exists.

## Choose something else if...

If you want an agent to do the work rather than help you understand it, use
the [coding agents guide](tools/terminal-agents/index.md). To plug these same
abilities into a chat or editor assistant, the
[MCP servers guide](tools/mcp-servers/index.md) covers connecting and trusting
a server. To check what the code does — tests, linters, security scanners —
use the [review, test & secure guide](tools/quality/index.md).

## The complete shelf

<ShelfLandscape
  data={codeKnowledgeMaintenanceShelf}
  intro={<p>Open an entry for its dated evidence and official links. Fold a group you do not need — the written guidance follows below.</p>}
/>

## Evidence and important caveats

A packaged repository is the whole repository: configuration files, test
fixtures and any secret someone committed go with it. Scan for secrets before
you paste or upload one, and use only code you are allowed to share.

A generated explanation is a model's reading of the code, not documentation
its authors checked. Use it to find where to look, then read the code it
points to. The same holds for an agent's map of a repository: it can be out of
date the moment the code changes.
