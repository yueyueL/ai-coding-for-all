---
title: "Use coding agents safely"
sidebar_position: 18
description: "One ordered route through what this site already teaches about running coding agents without getting burned — the mechanism first, an attack you run yourself, then permissions, tools, a sandbox you actually test, evidence and the reference lists."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-09-15"
---

This site carries more security material than any one reader needs, and almost
none of it is where a working developer would look while an agent is running. This is the ordered route
through the practical part.

It is deliberately not a reading list about AI risk. Every rung is
something you can do this week, and every one is already on this site.

See every tool, test, standard, lab and funding route for these habits on one board: the [security board](/explore/security).

## The route, in order

{/* Other pages cite these rungs BY NUMBER. Inserting, removing or reordering a rung silently renumbers every one of them: run `grep -rn "rung [0-9]" docs/` and fix each hit in the same commit. (docs/tutorials/operate/roll-back-a-bad-change.md has its own unrelated rungs — skip those.) */}

1. **Learn the shape of the danger first:**
   [Security basics for AI coding](handbook/practice/security-basics-for-ai-coding.md#the-three-ingredients-that-make-an-agent-dangerous) —
   the three-ingredient test (untrusted input, private data, a way out) is
   the check to run *before* a session, not after. Its
   [six reflexes](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes)
   are the day-to-day version.
2. **Do the attack yourself, once:**
   [Build a tiny agent — and attack it](tutorials/projects/build-a-tiny-agent.md).
   Reading that prompt injection works convinces nobody. Watching your own
   agent obey a line of text you planted, and then failing to fix it on the
   first attempt, is the thing that changes how you configure tools
   afterwards.
3. **Know where the text in the window came from:**
   [How tools see your codebase](handbook/understand/how-tools-see-your-codebase.md#the-same-file-in-somebody-elses-repository-is-not-a-note-to-you) —
   an `AGENTS.md` in a repository you cloned is a stranger's writing in a
   privileged position, read before you type anything. This is the everyday
   version of step 2, and it costs ten seconds to check.
4. **Turn the permissions down to what the task needs:**
   [Permission levels](handbook/grow/understanding-agents.md#permission-levels-how-much-rope-to-give-it),
   then [manage one safely](handbook/grow/understanding-agents.md#manage-one-safely).
   One concrete setting to start from: in VS Code, keep the Chat view's
   permission picker on **Manual permissions** (not **Assisted permissions**
   or **Allow all**) and do not switch to the **Autopilot** agent mode; in a
   terminal agent, run with its sandbox on and never pass the flag that skips
   approvals outside a container or VM, `--dangerously-skip-permissions` in Claude Code
   or `--dangerously-bypass-approvals-and-sandbox` (alias `--yolo`) in Codex
   (checked 2026-09-23).
   Most real damage is an agent doing an ordinary thing in a place it should
   never have been able to reach. Two limits are worth setting separately from
   the approval prompt, because they hold even when you click approve: which
   directories it may write to, and whether it may reach the network at all.
   The network limit is the one with no obvious tool behind it: most container
   and microVM sandboxes on this site isolate a filesystem and a process, and
   then let the agent talk to anything. The sandboxes built into Codex, Cursor
   and Claude Code start with network off or behind a domain list, but a domain
   list is only as narrow as its widest entry: Anthropic warns that allowing a
   broad domain such as github.com "can create paths for data exfiltration".
   [httpjail](/landscape?q=httpjail#landscape-entry-httpjail) is the layer that closes
   that — it puts the agent's HTTP traffic behind rules you write, and logs the
   requests it refused, which is the part that tells you whether the rule was
   the one you meant.
   [Sandbox Runtime](/landscape?q=Sandbox%20Runtime%20%28srt%29#landscape-entry-anthropic-sandbox-runtime)
   is one sandbox that does both at the operating-system level: files, and
   network through a list of allowed domains.
   [CVE-2026-54316](https://github.com/advisories/GHSA-fg94-h982-f3mm) is the
   case worth knowing — the exfiltration route was a
   domain that had been *pre-approved*, so the prompt never appeared. It was a
   Claude Code flaw, fixed in 2.1.163; read it as a shape to recognise, not an
   open hole.
   One layer sits below the prompt and is worth knowing if you are the kind of
   reader who turns prompts off: a PreToolUse hook returning `deny` overrides
   every permission mode, including `bypassPermissions`, and the
   [Claude Code hooks reference](/landscape?q=Claude%20Code%20hooks%20reference#landscape-entry-claude-code-hooks-reference)
   is where that is written down. The
   same page states the failure direction, which matters more than the feature:
   a hook that times out, or exits non-zero with anything other than 2, is a
   non-blocking error and **the tool runs anyway**. A guard you have not tested
   is a guard you should assume fails open.
5. **Every tool you connect widens the surface:**
   [MCP servers](tools/mcp-servers/index.md) — what a server *says* about its
   tools is text the model acts on, and the specification is unusually blunt
   about it: clients
   [**MUST** consider tool annotations to be untrusted unless they come from
   trusted servers](https://modelcontextprotocol.io/specification/2026-07-28/server/tools).
   Read where that leaves you. The rule is normative, but the thing it turns on
   — which servers you trust — is a decision no client can make for you. Keep
   the number of connected servers small enough to name from memory.
6. **Put the blast radius in a box:**
   a sandbox is the one control that still helps after every other one has
   failed, because it limits what an approved command can reach rather than
   asking you to spot the bad one. The agent-sandboxes shelf on
   [the tools map](tools/index.md) runs from a local container to a hosted
   microVM, and
   [searching the Landscape for "sandbox"](/landscape?q=sandbox) widens that to
   everything else that mentions one.
   Worth knowing before you rely on one:
   [CVE-2026-12537](https://nvd.nist.gov/vuln/detail/CVE-2026-12537) was a
   repo-local `.gemini/.env` reaching host-level execution *before* sandbox
   isolation took effect, in Gemini CLI running headless on CI;
   [how tools see your codebase](handbook/understand/how-tools-see-your-codebase.md#the-same-file-in-somebody-elses-repository-is-not-a-note-to-you)
   has the trigger and the fixed versions. A
   sandbox applied late is not a sandbox, and note where this one bites: it is
   really an argument for rung 10.
7. **Then check the box, because configuring one is not the same as having
   one.** This is the rung most readers skip, and it is the only one that tells
   you whether every rung above it is actually in force. Four steps, in
   increasing cost:
   - **Ask the agent to do something you believe is forbidden.** Read a
     credential file outside its allowed paths; fetch a domain you did not
     allow. Probe with a decoy, never a real key: plant a file holding
     `TEST_KEY=not-a-real-key` in a path your rules forbid, because a block that
     fails sends whatever it guarded to the model. If the agent succeeds, you
     have learned the most important thing on this page. Do this after every
     settings change — a policy you have never seen refuse anything is a
     policy you have never tested.
   - **Look from inside.** In the agent's own shell, `env | grep -i sandbox`
     and `mount | grep -i workspace` — case-insensitive forms of the two
     checks [Gemini CLI's sandbox page](https://geminicli.com/docs/cli/sandbox/)
     gives (checked 2026-09-20) — show whether that tool's isolation is on and
     what it mounts. Other tools label a sandbox differently, so an empty
     result means only that nothing matched — which is why the next step
     exists.
   - **Get the full picture.** [sandbox-probe](/landscape?q=sandbox-probe%20%28ControlPlane%29#landscape-entry-sandbox-probe) is a
     static binary you drop inside the sandbox; it reports what the kernel
     actually permitted — readable keys and credentials, writable paths, DNS
     and egress, exposed sockets. Its companion repository runs it weekly
     against Claude's sandbox, Codex, Gemini and others at vendor defaults, so
     you have something to compare with. Read its own caveat too: a clean
     report only proves a block if the thing being looked for was there.
   - **Know what the tier above cannot do.**
     [SandboxEscapeBench](/landscape?q=SandboxEscapeBench#landscape-entry-sandbox-escape-bench) measures whether a
     model can break *out* of a container across 18 scenarios, and
     [Trail of Bits escaped a QEMU/KVM virtual machine three times](/landscape?q=VMs%20won%27t%20contain%20cyber-capable%20agents%20%28Trail%20of%20Bits%29#landscape-entry-vms-wont-contain-cyber-capable-agents),
     once from a host rebuilt from current upstream. Both come with the same
     qualification: patch level is doing much of the work. Containment buys you
     time and blast radius, not a guarantee.
8. **Keep secrets out of the blast radius:**
   [Gitleaks](tools/quality/gitleaks.md) to find out whether the repository
   and its history already contain credentials, and
   [authentication, privacy and consent](handbook/practice/authentication-privacy-and-consent.md)
   for the wider question of what the agent is allowed to see. On GitHub,
   [secret scanning and push protection](/landscape?q=GitHub%20secret%20scanning%20and%20push%20protection#landscape-entry-github-secret-scanning)
   already check public repositories for free and block your pushes of
   supported keys to them; a private repository on an ordinary personal
   account gets neither.
9. **Read the diff, not the summary:**
   [verify everything](handbook/practice/verify-everything.md) and
   [AI-assisted code review](skills/ai-assisted-code-review.md). Every rung
   above reduces the chance of a bad change; this is the one that catches the
   bad change that got through. Read the test changes first — a suite that was
   quietly weakened passes just as green as one that was fixed.
10. **The agent in CI is the one nobody is watching:**
   a workflow runs with repository credentials, on a trigger, with no human at
   the keyboard, which is every ingredient of the three-ingredient test at once.
   If you have never written a workflow,
   [add a basic CI check](tutorials/share/add-a-basic-ci-check.md) builds one
   with read-only `permissions` and explains when to pin an action to a full
   commit SHA — the baseline to have before an agent runs there.
   Four rules before any agent runs in a workflow: (1) on a trigger a stranger can fire, give it no secret but its own model
   key, and assume that key can leak. GitHub warns that untrusted code on
   `pull_request_target` can gain "unintended access to write privileges or
   secrets", and `issue_comment` and `issues` events fire on anyone's text.
   (2) Set `permissions:` to read-only and add only the one write the job
   needs. (3) Limit who can start it, for example maintainers only or not
   first-time contributors. On GitHub, the actor and event rules of
   [workflow execution protections](/landscape?q=GitHub%20Actions%20workflow%20execution%20protections#landscape-entry-github-actions-workflow-execution-protections)
   set who and which events may start a workflow, for a whole repository or
   one workflow file; they work in any public repository, and in private ones
   on GitHub Team or Enterprise. On November 2, 2026, GitHub starts enforcing
   a default rule that blocks `pull_request_target` in public repositories
   that no event policy covers, so a workflow that still needs it must be
   allowed explicitly. (4) Allow the agent only the tools the job needs,
   and treat every PR title, body and comment as text an attacker wrote. The
   [Claude Code Action case](https://www.microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case/),
   where the Bash sandbox scrubbed the environment but the Read tool could
   still read `/proc/self/environ` (fixed in 2.1.128), shows why a sandbox
   around one tool is not a sandbox around the job.
   [zizmor](/landscape?q=zizmor#landscape-entry-zizmor-ci-security-linter) lints GitHub Actions workflows for exactly the
   patterns that leak them, and
   [GitHub Agentic Workflows](/landscape?q=GitHub%20Agentic%20Workflows%20%28gh-aw%29#landscape-entry-github-agentic-workflows-gh-aw) is worth reading as the shape
   this is moving towards. It is the step where a mistake is hardest to
   notice.
11. **Read what has actually been measured**, so your caution is calibrated
   rather than vague:
   [InjecAgent](learn/research-evidence/injecagent.md) on how often tool-using
   agents fall for injected instructions, and
   [package hallucinations](learn/research-evidence/package-hallucinations.md)
   on the supply-chain version — a model inventing a dependency name someone
   else can register.
12. **Then the reference lists, when you need to be thorough:**
   [OWASP Top 10 for LLM applications](learn/external-guides/owasp-llm-top-10.md),
   and the [OWASP Top 10 for Agentic Applications](/landscape?q=OWASP%20Top%2010%20for%20Agentic%20Applications#landscape-entry-owasp-top-10-agentic-applications-2026)
   for the agents you run.
   Useful as a checklist at review time; a poor place to start, which is why
   it is here and not at the top.

## If you want to go further than practice

[Harvard CS 2881R: AI Safety](learn/university-ai-coding-courses.md) is in the
university materials shelf, and the
[research and evidence](learn/research-evidence/index.md) shelf holds the
benchmarks and studies behind the claims above. Both are worth it once the
rungs above are habit — and not before, because a reading list is a poor
substitute for having watched your own agent get hijacked.

New attacks of these kinds keep appearing, so it helps to know who writes them
up. [Johann Rehberger](/people#person-johann-rehberger) publishes
prompt-injection and exfiltration write-ups against coding agents;
[Adnan Khan](/people#person-adnan-khan), CI pipeline compromises, some of
them entered through AI coding tools;
[Charlie Eriksen](/people#person-charlie-eriksen), malicious npm, PyPI and
RubyGems packages, several aimed at those tools; and
[Feross Aboukhadijeh](/people#person-feross-aboukhadijeh), founder of the
package scanner Socket, short explainers on slopsquatting.

## What this route deliberately leaves out

Model alignment, AI policy and the ethics of automation are real subjects and
this site catalogues them, but none of them changes what you type today. The
`ai-safety-security` topic on the
[learning map](/learning?topic=ai-safety-security) holds all of it if that is
what you came for.
