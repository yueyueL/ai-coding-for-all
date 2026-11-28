---
title: "Whose code is it? Licensing and attribution"
sidebar_position: 8
description: What a software license is, how to put one on your own project, who owns AI-assisted code, how public-code matching works, and how to disclose AI honestly before you publish.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
last_checked: "2026-09-20"
---

The moment you publish code — a portfolio project, an open-source pull request, anything with your name on it — three quiet questions arrive: what license does it carry, who owns it, and do you owe anyone credit? AI assistance makes each one a little less obvious. This chapter is the plain-language map. It is **not legal advice** — the honest state of some of this is *unsettled*, and where it is, this page says so rather than inventing certainty. What it gives you is enough to act carefully and disclose honestly.

## What a software license is

A license is the permission slip attached to code: it tells you what you are allowed to do with someone else's work. Two broad families cover most of what you will meet:

- **Permissive** licenses (MIT, Apache, BSD are common names) say roughly "use it, change it, ship it, even in a paid product — just keep the copyright notice." Low-friction, few strings.
- **Copyleft** licenses (the GPL family) say "you may use and change it, but if you distribute your version, it must carry the same freedoms" — which can mean your whole project inherits the license. Not worse, just stickier; it has conditions you must honor.

The practical point: **code without a clear license is not automatically free to reuse.** No license usually means all rights reserved, not public domain. Before you copy anything into your project, know its license.

## Now license your own project

That last paragraph has a mirror image most beginners never turn around: it applies to *your* repository too. GitHub's documentation states it plainly — "without a license, the default copyright laws apply, meaning that you retain all rights to your source code and no one may reproduce, distribute, or create derivative works from your work" (checked 2026-09-20). A public portfolio project with no license is public to *read* and closed to everything else. That is a legal default you fell into, not a decision you made — and it is the opposite of what most people putting a project on GitHub actually want.

A **LICENSE file** is the fix, and it is exactly what it sounds like: a plain text file at the top of your repository containing the full text of a standard license. GitHub notes that "most people place their license text in a file named LICENSE.txt (or LICENSE.md or LICENSE.rst) in the root of the repository" (checked 2026-09-20). You do not write it yourself and you should not edit the wording — you copy a standard one, because standard licenses are the ones other people already understand.

**Which one, for a first project?** One honest paragraph, and then go read the real thing. A permissive license (MIT is the common first choice — short, widely recognized, few conditions) says anyone may use your code for anything as long as they keep your copyright notice. A copyleft license (GPL is the common name) says the same *plus* a condition: if someone distributes a modified version, their version must carry the same freedoms. Neither is more ethical than the other; they answer different questions. If your goal is "I want this on my CV and I would be pleased if anyone found it useful," permissive fits and MIT is a defensible default. If your goal is "improvements to this should stay open," that is what copyleft is for. If your project builds on someone else's copyleft code, you may not have a free choice — their conditions travel into your work, which is the stickiness described above.

**How to add one**, in the order that costs least:

1. Read [choosealicense.com](https://choosealicense.com/) — a short, plain-language chooser curated by GitHub, free, no account. It asks what you want and shows you the license text.
2. When you create a repository on GitHub, the new-repository form includes a license picker; choosing there writes the file for you. GitHub's own documentation notes that this picker is only available when you create a new project.
3. For a repository that already exists, add the file by hand: create `LICENSE` in the root, paste the full license text, fill in the year and your name where the text asks for them, and commit it. Then say which license it is in one line of your README.

Two cautions. First, an AI will happily generate "a license" for you — do not let it. Paste the official text; a paraphrased license is a license nobody can rely on. Second, if the project is coursework or work code, the choice may not be yours to make; ask before you publish.

## Who owns AI-assisted code

Here is where honesty matters more than confidence. When an AI helps write your code, ownership and copyright are **genuinely unsettled in places**, and the answer can depend on where you live, how much of the work was the machine's, and terms that are still being tested. So rather than guess, hold to what *is* documented:

- **Your tool's terms say what the vendor claims.** Read your own tool's terms — they usually address output ownership directly, and that answer is a contract fact you can read today rather than a guess. We do not summarize "what most tools say" here, because a survey claim about vendors is exactly the kind of thing that goes stale without anyone noticing.
- **Purely machine-generated work may not be copyrightable the way human work is** in some jurisdictions — an area courts and copyright offices are still working through. The more your own judgment shaped the result, the less this bites.

You do not need to resolve the open questions to publish safely. You need to read your tool's terms, keep a record of what the AI did (see disclosure below), and avoid claiming a certainty that does not yet exist.

## When the AI hands you someone else's code

Models learned from public code, and once in a while a suggestion closely resembles code that already exists — sometimes under a license with conditions. You want to catch that before it ships.

GitHub Copilot builds in a check worth understanding, because it is a mainstream, documented example of the whole problem. It offers two different answers to the same question, and they are alternatives rather than a pair:

- **Block.** A setting — often called **"suggestions matching public code"** — that stops completions matching publicly available code from being shown at all.
- **Code referencing.** When a suggestion *does* match public code, it shows you the matching file's location on GitHub and "the license type for the matching code—or `NOASSERTION` if no license was found."

You do not get both at once. GitHub's [documentation on finding public code that matches suggestions](https://docs.github.com/en/copilot/how-tos/get-code-suggestions/find-matching-code) is explicit: "references to matching code are only generated if you use a product that does not support 'Block' mode, or if Copilot is configured to allow suggestions that match publicly available code" (checked 2026-09-20). So it is a real choice. Blocking is the safer default if you are shipping something you cannot audit line by line; allowing plus referencing is better if you want the evidence trail — a record of what matched and under which license. Either way the lesson is the same: a suggestion that reproduces a long, distinctive block from somewhere else is a flag, not a gift. Decide which mode your project wants, check that your tool actually supports it, and treat large verbatim matches with care.

## Attribution when AI wrote most of it

Norms here are still forming, and they differ by context. Two things are widely reasonable:

- **You do not "credit the AI" as a co-author** the way you would a human collaborator — it is a tool, like a compiler. But you can and should be transparent that you used one.
- **You do keep honoring the licenses of any real code, libraries, or snippets** that ended up in your project, AI-suggested or not. The obligation to preserve a copyright notice does not disappear because a model surfaced the code.

The wording is easier once you have seen it. Three contexts, three shapes — adapt, do not copy blindly, and never claim a check you did not run:

- **A portfolio README:** *"Built with AI assistance. The AI drafted the initial data-loading module and most of the tests; I designed the schema, rewrote the error handling, and read and ran every line before committing."*
- **A CV or application project entry:** *"Personal project, built with AI assistance. My contribution: the problem framing, the data model, and the verification — I can walk through any part of it."* The second half is the part that survives an interview, so only write it if it is true.
- **A course submission:** whatever your institution's form asks for, in its words, plus the same two facts: what the AI produced and what you checked. If the course has no form, one line at the top of the file is enough — and if the course forbids AI use, none of this applies, because [the permission question comes first](start-here/is-using-ai-allowed-at-my-school.md).

## Disclose it, plainly

Disclosure is the part fully in your control, and the site already teaches it in two places:

- **In a README**, add a short "How AI was used" note — what the AI drafted and, more importantly, what you verified, plus one line naming the license you chose above. [Write a project README](tutorials/share/write-a-project-readme.md) walks through it; the honesty is a strength, not a confession.
- **In a pull request**, say so in one line — *"Drafted with AI assistance; I verified the tests pass and read every diff."* [Your first open-source contribution](tutorials/share/your-first-open-source-contribution.md) covers this, including that many projects' CONTRIBUTING files now state their own AI policy. Read it; follow it. A September 2026 preprint that read 281 such policies in popular GitHub projects found 48.8% require disclosure ([map](/landscape?q=We%20Permit%20the%20Use%20of%20AI#landscape-entry-landscape-of-ai-policies-open-source-2026)), and the Apache Software Foundation's guidance for all its projects recommends a `Generated-by:` commit token naming the tool ([map](/landscape?q=ASF%20Generative%20Tooling%20Guidance#landscape-entry-asf-generative-tooling-guidance)).

Outside school, disclosure is mostly a norm rather than a rule — but *inside* school it is often a graded requirement. Whether AI use is allowed at all is a separate question your institution answers: [is using AI allowed at my school?](start-here/is-using-ai-allowed-at-my-school.md).

## The training-data question, neutrally

You will hear a background argument that models were trained on public code without every author's permission, and that this is contested. It is — legally and ethically, and the cases are ongoing. This chapter takes no side; it points you at the facts you can act on. The privacy mirror of the same question — what happens to *your* code when you send it to a model, and whether it trains future ones — is covered in [where your code goes](handbook/practice/where-your-code-goes.md).

## Before you publish — the order of the questions

The checklist below is a list, but the questions are not equal and they are not
parallel. Two things the list cannot show: the permission question comes
*first*, because a "no" there makes every later step irrelevant; and blocking
matched code and reading code references are **alternatives**, not a pair.

```mermaid
flowchart TD
accTitle: The order to settle questions in before publishing AI-assisted code
accDescr: Start by asking whether AI use is permitted where you are. If a school or employer forbids it, stop and follow that policy, because nothing later applies. Otherwise check that your tool's terms let you publish the output, reading the terms if that is unclear. Then handle code that matches public code by choosing one of two alternatives, never both, either blocking matching suggestions or allowing them and reading the code references that name the file and its licence. Then honour the licence of every dependency and snippet, give your own repository a licence you can justify, and finally disclose what the AI drafted and what you verified.
    S["You want to publish<br/>AI-assisted code"] --> P{"Is AI use permitted<br/>where you are?"}
    P -->|"School or employer says no"| Stop["Follow that policy.<br/>Nothing below applies."]
    P -->|Yes| T{"Do your tool's terms let<br/>you publish the output?"}
    T -->|Unclear| R["Read your tool's terms.<br/>A contract fact, not a guess."]
    R --> T
    T -->|Yes| M["Code matching public code —<br/>choose ONE, you cannot have both"]
    M --> B["Block matching suggestions"]
    M --> C["Allow, and read the code reference:<br/>matching file and its licence,<br/>or NOASSERTION"]
    B --> L["Honour the licence of every<br/>dependency and copied snippet"]
    C --> L
    L --> O["Give your own repository a LICENSE<br/>you can justify in one sentence"]
    O --> D["Disclose: what the AI drafted,<br/>and what you checked"]
```

## Before you publish — a checklist

- **My own repository has a LICENSE file**, and I can say in one sentence why I chose that license.
- Every dependency and copied snippet has a license I have read and can comply with.
- No long, distinctive block was reproduced verbatim from unknown-license public code (I have the block setting on, or I checked the code references).
- My tool's terms confirm I can use and publish this output.
- My README notes how AI was used and what I verified.
- My PR (if any) discloses AI assistance and follows the project's CONTRIBUTING policy.
- For schoolwork or work code, I followed the institution's or employer's policy.

## Go deeper

- **[choosealicense.com](https://choosealicense.com/)** — the plain-language chooser, curated by GitHub: pick a license by answering what you want, then copy the official text.
- **[Licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)** — GitHub's own documentation on what no license means and where the file goes.
- [Security basics for AI-assisted coding](handbook/practice/security-basics-for-ai-coding.md#licenses-and-provenance) — its "Licenses and provenance" section is the short version of this page.
- [Security habits](handbook/practice/security-basics-for-ai-coding.md#practice-the-six-reflexes) — the recurring practice that keeps provenance and secrets in check.
- [Dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md) — the drill behind the checklist item about other people's packages, including reading a package's license on the registry.

**Next in the handbook:** [Authentication, privacy, and consent](handbook/practice/authentication-privacy-and-consent.md)
