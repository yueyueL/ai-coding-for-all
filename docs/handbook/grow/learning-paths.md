---
title: Long-term learning directions
sidebar_position: 1
description: Choose what to deepen after the core guided path — software foundations, connected software, AI-assisted engineering, model internals, or public project proof.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, courses, careers]
---

The hub has one short core curriculum:
[The full path](start-here/paths/the-full-path.md). It takes you from starting
safely to a small project you built, checked, explained, and showed to another
person. Finish that road first when you do not yet have a working project.

This page starts **after** the core. Its directions are longer and more
specialized. They take months, not days, and none guarantees a job. Pick one
because it matches what you want to become better at—not because you feel
obliged to collect every course.

## Choose by the capability you want

| I want to become better at... | Direction | First next action |
| --- | --- | --- |
| Reading, changing, and designing software without depending on AI | [Software foundations](#software-foundations) | Choose one structured coding course |
| Making a project keep its data and talk to a server | [Connected software](#connected-software) | Save your project's data in the browser |
| Using AI and coding agents in serious engineering work | [AI-assisted engineering](#ai-assisted-engineering) | Repeat one bounded project with tests and [Git](start-here/glossary.md#git) |
| Understanding and building the models themselves | [Model internals](#model-internals) | Rebuild the tiny predictor, then start Zero to Hero |
| Turning projects into visible evidence and relationships | [Public proof and opportunity](#public-proof-and-opportunity) | Improve and share the project you already finished |

If two directions pull you, choose one for the next six weeks. Keep the other
on a later list. Depth in one real project beats five abandoned beginnings.
If none pulls you yet, choose [Connected software](#connected-software): it
continues the project you already have.

## Software foundations

Choose this direction if you can make things with AI but still struggle to read
code, design a solution yourself, or explain why a program works.

1. Pick **one** course:
   - [freeCodeCamp](learn/courses/coding-foundations/freecodecamp.md) for
     browser-based, self-paced practice;
   - [The Odin Project](learn/courses/coding-foundations/the-odin-project.md)
     for a project-heavy web-development route;
   - [CS50x](learn/courses/coding-foundations/harvard-cs50x.md) for a rigorous
     computer-science introduction.
2. Keep your course syllabus as the main road. Use AI as a tutor: attempt the
   exercise, ask for a hint or explanation, close the chat, then solve it
   yourself. [Studying with AI](skills/studying-with-ai.md) gives the routine.
3. Once a week, take one idea from the course into a tiny project. Use
   [the project-studio loop](./project-studios.md): brief → boundary → build
   → check → reflect.
4. Add [The Missing Semester](https://missing.csail.mit.edu/) when terminals,
   editors, [Git](start-here/glossary.md#git), or [debugging](start-here/glossary.md#bug-and-debugging)—not programming concepts—are slowing you down.
   If the terminal you need is a server's, the
   [Linux Upskill Challenge](/landscape?q=Linux%20Upskill%20Challenge#landscape-entry-linux-upskill-challenge)
   runs 20 weekday lessons on a Linux server of your own, starting on the
   first Monday of each month.
5. When you want to know what sits under the code an agent writes, take one
   systems course whose labs check your work:
   [CMU 15-445](/landscape?q=15-445#landscape-entry-cmu-15-445-database-systems)
   builds parts of a database in C++,
   [MIT 6.1810](/landscape?q=6.1810#landscape-entry-mit-6-1810-operating-system-engineering)
   extends a small Unix kernel in C, and
   [MIT 6.5840](/landscape?q=6.5840#landscape-entry-mit-6-5840-distributed-systems)
   builds Raft and a sharded key/value store in Go. All three are advanced
   and assume you can already program in that language. In Chinese, the
   [开源操作系统训练营 (Open-Source OS Training Camp)](/landscape?q=%E5%BC%80%E6%BA%90%E6%93%8D%E4%BD%9C%E7%B3%BB%E7%BB%9F%E8%AE%AD%E7%BB%83%E8%90%A5#landscape-entry-opencamp-os-training-camp)
   is a free cohort that goes from Rust to a teaching kernel.

**Evidence of progress:** you can change an unfamiliar small program, predict
what a change will do before running it, explain the result, and recover from a
mistake without asking AI to rewrite everything.

## Connected software

Choose this direction if the project you finished forgets everything on
refresh, and you want it to keep its data, talk to a server, and survive bad
input.

1. Work through the [Data & APIs track](tutorials/data-and-apis/index.md) in
   order. Its first exercise,
   [saving your project data in the browser](tutorials/data-and-apis/save-data-in-the-browser.md),
   works on a phone; every later exercise needs a computer with Node.js.
2. If you want the whole zero-cost route past the data — putting the project
   online, keeping it alive, and recovering from a bad change —
   [build and run a real project for free](start-here/paths/build-and-run-a-real-project-for-free.md)
   puts it in order, with the Data & APIs track as one of its steps.

**Evidence of progress:** your project keeps its data across a refresh and you
know on which device that promise holds; your own server refuses bad requests
without crashing; and you can say why validation must live on the server even
when the page also checks.

## AI-assisted engineering

Choose this direction if you already code and want AI to improve real
engineering work without weakening review, tests, privacy, or ownership.

1. Complete [Steer a coding agent through one small change](tutorials/projects/steer-a-coding-agent-through-a-small-change.md)
   in a safe practice repository.
2. Then read [the AI-assisted development lifecycle](../understand/the-ai-assisted-development-lifecycle.md)
   when you want the whole picture, and turn one real task into a small
   specification with acceptance checks.
3. Train the three controls that matter across tools:
   [debugging with AI](skills/debugging-with-ai.md),
   [testing with AI](skills/testing-with-ai.md), and
   [AI-assisted code review](skills/ai-assisted-code-review.md).
4. Repeat on increasingly realistic—but still bounded—tasks: documentation,
   one test, one bug, one refactor. Commit first, inspect the [diff](start-here/glossary.md#diff), and keep
   independent evidence.
5. Read [Understanding coding agents](./understanding-agents.md) when you want
   the plan–act–observe and permission model behind the workflow.
6. **If the software you ship calls a model**, first
   [design its AI boundary](skills/designing-ai-boundaries.md): keep a
   non-model baseline, deterministic policy and state changes, bounded
   failure behavior, and an off switch. Implement that seam in
   [Call one model safely](tutorials/model-backed-apps/call-one-model-safely.md),
   where one real server-side request is minimized, timed, size-capped,
   validated, receipted, failed deliberately, and disabled again. If the
   runtime feature depends on documents or policies, complete
   [Ground one answer in checked evidence](tutorials/model-backed-apps/ground-one-answer-in-evidence.md)
   to test source, access, retrieval, abstention, and citation boundaries
   separately. Then add a second verification layer with the one-file
   [tiny eval](tutorials/projects/build-a-tiny-eval.md), then compare
   [AI evals & observability tools](tools/evals-observability/index.md) when
   you need real-provider trials, traces, or a release gate. This is not
   required merely because an AI helped write ordinary deterministic code.

**Evidence of progress:** before an agent starts, you can state its scope,
permissions, and proof of completion; afterward, you can explain every accepted
change and restore the previous state. If your product is model-backed, you can
also show its boundary map and baseline, one forced runtime fallback,
representative task set, grader checks, repeated results, and one trace or
failure example—not only a successful demo. If it uses retrieval, you can also
show the approved corpus/version, an access denial, a correct abstention, and
one known retrieval miss.

## Model internals

Choose this direction if you want to understand how language models are built,
not only how to use them.

1. Revisit the hub's
   [tiny text predictor](tutorials/basics/build-a-tiny-text-predictor.md).
   Change its training text and one rule, predict the effect, then run it.
2. Follow [Neural Networks: Zero to Hero](learn/media/karpathy-zero-to-hero.md)
   actively: predict shapes and outputs, type the smallest mechanism yourself,
   do the exercises, and change one variable at a time. If you would rather
   work through a set order with short assessments,
   [Google DeepMind: AI Research Foundations](/landscape?q=AI%20Research%20Foundations#landscape-entry-google-deepmind-ai-research-foundations)
   is a free curriculum of eight courses built with UCL, from n-gram models to
   fine-tuning, with its lab notebooks on GitHub; it expects Python and a free
   Google sign-in.
3. Use the [Hugging Face LLM course](learn/courses/ai-and-ml/hugging-face-llm-course.md)
   when you are ready to work with modern libraries and pretrained models.
4. Add mathematics and a university course such as
   [CS224N](https://web.stanford.edu/class/cs224n/) only when the code makes you
   curious about the theory. You do not need to front-load every prerequisite.

**Evidence of progress:** you can implement and debug a small model, explain
what its tensors represent, compare its output with a baseline, and describe
what an experiment did not prove.

## Public proof and opportunity

Choose this direction if you want projects to open conversations, mentorship,
collaboration, or work.

1. Improve the project from the full path using the feedback you recorded.
2. Repeat the [project studio](./project-studios.md) twice with different,
   genuinely small needs. Use the
   [safe file-automation project](tutorials/projects/automate-a-boring-file-task.md)
   when you need a non-web shape for the second repetition. Three finished and
   explained projects are more useful than twenty generated demos.
3. Give each project an honest README: what problem it addresses, how to run
   it, what you checked, what remains uncertain, and how AI was used.
4. Publish when your privacy and budget allow. Start with the verified
   [hosting and deployment options](tools/hosting-deployment/index.md).
5. Join a [community](/docs/opportunities/communities), then choose one concrete
   venue: a [documentation contribution](tutorials/share/your-first-open-source-contribution.md),
   a [competition or hackathon](opportunities/competitions-hackathons/index.md),
   or a [fellowship or mentorship](opportunities/fellowships-mentorships/index.md).
   Eligibility and selection vary; treat every application as a project, not a
   promise.
6. Before applying, complete the
   [honest opportunity application workbook](tutorials/share/prepare-an-honest-opportunity-application.md).
   It tests hard eligibility, actual weekly capacity, evidence for each claim,
   privacy, and the target program's AI rules.

**Evidence of progress:** another person can open your work, understand the
problem, reproduce the main result, see what you verified, and contact you
about a specific contribution.

## If your device, connection, or budget is the constraint

The direction does not change; the route does.

- Use the [limited-device path](start-here/paths/limited-device.md#phone-lane) to separate
  browser work from computer-only exercises.
- Use the [offline and low-bandwidth collection](learn/collections/offline-and-low-bandwidth.md)
  to download material when a connection is available.
- Use the [cost and free-tier guide](../practice/what-ai-coding-costs.md#stay-free)
  to choose a published $0 route and confirm its current quota, expiry, and
  billing behavior before you start.
- If code cannot leave your machine, compare
  [local models](tools/local-models/index.md) and read
  [Where your code goes](../practice/where-your-code-goes.md).

Constraints are design inputs, not evidence that you chose the wrong field.

## Complete free curricula

When you want a curriculum larger than this hub, these are strong, free
references:

- **[OSSU: Computer Science](https://github.com/ossu/computer-science)** — an
  open path through the equivalent of a computer-science degree.
- **[How to Learn to Code and Get a Developer Job](https://www.freecodecamp.org/news/learn-to-code-book/)** —
  Quincy Larson's free, project-first book on learning and career preparation.
- **[The Missing Semester of Your CS Education](https://missing.csail.mit.edu/)** —
  practical command-line, editor, version-control, and debugging tools.
- **[Teach Yourself Computer Science](https://teachyourselfcs.com/)** — an
  opinionated map of core computer-science subjects and a strong resource for
  each.
- **[roadmap.sh](learn/external-guides/roadmap-sh.md)** — interactive maps of
  what to learn next, per role. Our page says how to use one as a map rather
  than a checklist, and what its terms of use actually permit.

## Keep one weekly rhythm

Whichever direction you choose, use the same loop:

1. Name one capability to practise.
2. Make one small prediction or plan.
3. Build or change something real.
4. Check it against evidence.
5. Write what failed and what you will change next.

That loop is the durable skill. Tools and course names will keep changing.

**Next in the handbook:** [Run a project studio](handbook/grow/project-studios.md)
