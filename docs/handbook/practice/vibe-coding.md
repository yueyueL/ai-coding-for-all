---
title: "Vibe coding: what it is, when it works, when it bites"
sidebar_position: 1
description: An honest look at building software by describing what you want and trusting the AI — where that works brilliantly, and where it fails.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

"[Vibe coding](start-here/glossary.md#vibe-coding)" is a working style with a simple recipe: describe what you want in plain language, accept the code the AI writes, run it, and iterate by feel. Something breaks? Paste the redacted error back and ask for a fix. You barely read the code at all. The name was popularized in 2025 by the AI researcher Andrej Karpathy, who described giving in to the vibes and forgetting the code exists — and who, in the same post, drew the boundary himself: "not too bad for throwaway weekend projects." The enthusiasm and the limit arrived together.

Vibe coding is genuinely wonderful for some things and genuinely dangerous for others. Knowing which is which is the skill.

## Where it shines

Vibe coding is the fastest on-ramp to building software that has ever existed. It works beautifully for:

- **Prototypes.** A rough first version of an idea, built to see if it makes sense. Speed matters; polish does not.
- **Personal tools.** A page that counts something for you, a practice-data organizer, a small game. The safe shape: it works on a *copy* of things you can afford to lose, and it holds nothing sensitive. (A tool that renames real files or reads real financial data is exactly where vibe coding stops being harmless — for those, read the code first.)
- **Learning by building.** Making something real is far more motivating than exercises, and watching working code appear teaches you what is possible.
- **Demos.** Something to show a friend, a teacher, or a hackathon judge.

If you have never coded before, this is your invitation. Start small, describe what you want, and see what happens.

## Where it bites

![A learner and AI speed toward a finish while unseen bug gremlins fill a growing patch tower and a wall blocks the last stretch: late-stage rework ends the easy momentum.](/img/figures/vibe-coding--last-20-percent.webp)

**Code you do not understand is code you cannot fix.** Everything else follows from that.

- **Hidden bugs.** AI-generated code often looks right and mostly works. The bug that surfaces in week three, on input you never tested, is yours to find — inside code you never read.
- **Security holes.** AI tools produce code with real vulnerabilities: passwords stored carelessly, user input trusted blindly. In one study that measured the tool rather than the user, about 40% of programs generated in deliberately security-relevant situations were vulnerable. Whether an assistant makes a *person's* code less secure than working alone is genuinely disputed — [what the research says](handbook/understand/what-the-research-says.md) sets the two sides out rather than picking one. What is not disputed is the part that lands here: people working with an assistant were more likely to *believe* their code was secure. You will not spot flaws in code you did not look at, and you will not feel their absence either.
- **Surprise costs.** Vibe-coded projects can quietly call paid services or run wasteful loops. Bills arrive whether or not you understood the code that caused them.
- **Unmaintainable piles.** Each "just fix it" round adds patches on patches. Eventually the AI gets confused by its own tangle, and so do you.
- **The 80% wall.** This one is our framing rather than a measured finding, and we would rather say so than let it borrow the authority of the sourced claims around it: in our experience and in a lot of practitioner writing, a vibe-coded project races ahead and then slows near the end — each new feature takes longer, and fixes start breaking things that already worked. Nobody has measured "the 80% wall" as such. The nearest evidence is adjacent and worth knowing: an observational study of 6,000 real coding-agent sessions found users pushing back on agent output in 44% of turns, and only 44% of agent-written code surviving into commits, which is at least the shape of accumulating rework ([the research page](handbook/understand/what-the-research-says.md) has it). Either way, when the slowdown arrives it is the tool's limit rather than your failure, and it is the clearest signal to switch to the structured mode described below.

## The line to draw

**Vibe coding is fine for things only you use, holding nothing sensitive. It is not fine — without real review — for other people's data, other people's money, or anything public-facing.**

The moment strangers can reach your project, or it touches passwords, payments, or personal information, someone must actually understand the code. That someone can eventually be you.

## Two modes, not one

Courses that teach this well name two working modes. **Vibe coding** is what this chapter describes: rely on the AI, move by feel, don't read much. **Structured AI coding** is the other gear: you decide what you want first, understand each piece, and check as you go. Neither is "the right one" — the skill is switching between them. Vibe first to build intuition and see if an idea is worth pursuing; shift to structured the moment the thing starts to matter. The turn toward structured begins with one habit: [plan before you build](skills/plan-before-you-build.md) — a few lines saying what you want before you ask for it.

## Vibe responsibly

You do not have to choose between pure vibes and reading every line. A middle path:

- **Keep projects small.** Small projects fail small. Start a fresh one rather than growing a tangle.
- **Ask the AI to explain.** After it writes something, ask: "Explain this like I'm new. What could go wrong?" You learn, and you often surface problems.
- **Test what matters.** Try wrong inputs, empty inputs, weird inputs — not just the happy path. [Verify everything](./verify-everything.md) shows how to check work you did not write.
- **Know when to slow down.** When a project starts to matter, shift from having the AI do the thinking to learning through it — [Learn with AI, not through it](skills/studying-with-ai.md) shows how.
- **Watch for the moment you lose the map of your own project.** This is the failure that catches people who are otherwise doing fine, and it is not about bad code — the code may work perfectly. It is that feature by feature, you stop being able to say where anything lives or why it was done that way, until you can no longer decide what to do *next*. The warning signs are specific: you cannot name the file a change belongs in; every request means re-explaining the whole project from scratch; you avoid touching parts of it because you are not sure what they do. That is a debt, and it comes due as a project you own but cannot steer. The repayment is small and boring: read one part properly, or rebuild one piece by hand, until the map is yours again. It is the same trade this site makes everywhere — the work you skip is the understanding you do not get.

Vibe coding is a great way to start. It is a risky way to finish. Enjoy the on-ramp — and know when you have merged onto the real road.

## Go deeper

These free reads and talks sharpen the picture from both directions. Read them
under the site's [evidence policy](start-here/how-we-verify.md):

- **[Not all AI-assisted programming is vibe coding (but vibe coding rocks)](https://simonwillison.net/2025/Mar/19/vibe-coding/)** — [Simon Willison](learn/media/simon-willison-weblog.md). The clearest short explanation of what the term actually means, quoting Karpathy's original definition in full.
- **[Software Is Changing (Again)](https://www.youtube.com/watch?v=LCEmiRjPEtQ)** — Andrej Karpathy. The coiner of the term explains the bigger picture in his own words — programming in English, and why you keep the AI "on the leash".
- **[Vibe coding is not the same as AI-assisted engineering](https://addyo.substack.com/p/vibe-coding-is-not-the-same-as-ai)** — Addy Osmani. A practitioner synthesis of where vibe coding may help and where production work needs specifications, review, tests, security, and accountable ownership.
- **[Vibe engineering](https://simonwillison.net/2025/Oct/7/vibe-engineering/)** — Simon Willison. What lies beyond the vibes — the testing, planning, and review habits professionals add — for when you're ready to merge onto the real road.

Prefer a full course shape, or reading in Chinese? Two free community
courses teach vibe coding project-first:
[Easy-Vibe](/landscape?q=Easy-Vibe#landscape-entry-easy-vibe) (ten languages) and
[Vibe-Vibe](/landscape?q=Vibe-Vibe#landscape-entry-vibe-vibe) (Chinese + English).
Pair either with the verification habits above — that is the part they
go light on.

**Optional Stage 3 depth:** [Verify everything](./verify-everything.md)
— keep the speed, then add evidence.

**Next in the handbook:** [Prompting and context for code](skills/prompting-and-context.md#advanced-context)
— the concept chapter. (The similarly named
[Prompting basics skill](skills/prompting-and-context.md) is the drill
version, and is where the guided path sends you.)
