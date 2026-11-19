---
title: "Glossary: the words you'll keep seeing"
sidebar_position: 10
description: Plain-language definitions of the technical words used across this site and the wider AI world.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

Every field has its jargon, and AI has more than most. Here are the words
you'll meet again and again on this site, each explained in plain language.
Don't memorize them — just come back whenever a word is in your way.

## Why the words matter

Jargon is one of the quietest ways people get excluded — not because
the ideas are hard, but because nobody stopped to explain the words.
This page stops to explain the words.

Each term below is its own heading, so a link can drop you on the exact
word instead of the top of the page. If you arrived from somewhere else
and landed here at the top, use your browser's find-on-page.

## The terms

### AI (artificial intelligence)

Software that does tasks that normally need human thinking, like
understanding language or writing text. On this site, "AI" almost always
means the chat-style assistants below.

### Generative AI

AI that makes something new — text, code, images or sound — from what you
ask for, instead of only sorting or scoring what already exists. ChatGPT,
Claude and Gemini are generative AI, and so is every coding assistant on
this site. [Microsoft's Generative AI for Beginners](learn/courses/ai-assisted-development/microsoft-generative-ai-for-beginners.md)
is a free course that starts from here.

### Model

The trained "brain" behind an AI tool. Different models (with names like
GPT, Gemini, or Claude) have different strengths, speeds, and costs.

### LLM (large language model)

A model trained on huge amounts of text so it can read and write language
— including programming languages. Most AI coding tools are built on LLMs.

### Chatbot

A website or app where you talk with an AI model by typing messages, like
a messaging app. [ChatGPT](tools/chat-assistants/chatgpt.md), Gemini, and [Claude](tools/chat-assistants/claude.md) are chatbots.

### Prompt

The message or instruction you give an AI. "Write a web page that shows
today's date" is a prompt.

### Prompting

The skill of writing prompts that get useful results — being clear about
what you want, giving examples, and asking follow-up questions.

### Few-shot (and zero-shot)

Prompting jargon you will meet in guides and model docs. "Zero-shot" means
asking with no example; "few-shot" means pasting one or more examples of
the answer you want first. This site teaches the same move in plain words:
[show one example and say "match this"](skills/prompting-and-context.md).

### Chain-of-thought

Asking a model to reason through a problem step by step before answering,
instead of jumping to a result. Guides use this phrase a lot; on this site
the same advice appears as
[say "think step by step"](skills/prompting-and-context.md).

### System prompt

Standing instructions a tool sends to the model before your message —
setting its role, rules, and tone. You usually cannot see it, but it shapes
every answer. Most tools also let you add standing instructions of your
own through settings or rule files; how each tool applies them differs.

### Vibe coding

Building software by describing what you want in plain language and
letting the AI write the code, checking the result instead of reading
every line. Great for starting; risky for finishing — see the
[Handbook chapter](../handbook/practice/vibe-coding.md).

### Token

The small chunks of text (roughly parts of words) that models read and
write. Prices and limits for AI services are usually counted in tokens.

### Context window

How much text a model can keep "in mind" at once — your conversation plus
anything you've shared. In very long chats, the model starts losing track
of the beginning.

### Context engineering

Deciding what a model gets to see for a task: the instructions, the files, the
examples and the tool results that fill its context window. Many coding agents
read a project file of standing instructions, such as `AGENTS.md` or
`CLAUDE.md`, for the same reason. A model can only use what it is shown, so
this matters more than clever wording.

### Neural network

The kind of program most modern AI models are: a very large pile of
numbers ("weights") arranged in stacked stages called **layers**, where
each layer transforms the numbers the previous one produced. Nobody
writes those numbers by hand — training adjusts them until the model
predicts its data well. This is why nobody can point at the line of code
that made a model say a particular thing.

### Transformer

The neural-network design behind today's chat and coding models. Its
defining move is that it is built on attention rather than on the
older recurrent or convolutional designs it replaced — that is the
claim in its 2017 introduction, ["Attention Is All You Need"](https://arxiv.org/abs/1706.03762).
The optional [text predictor](tutorials/basics/build-a-tiny-text-predictor.md)
is *not* one; it is the much older idea a transformer improves on.

### Attention

The mechanism that lets a model weigh every earlier token when it
chooses the next one, instead of only the token immediately before.
It is the reason a model can connect a variable name in line 3 to its
use in line 90 — and the reason a longer conversation costs more to
process.

### Post-training

The training that happens after a model has learned language from raw
text: the stage that teaches it to follow instructions, answer in a
useful shape, and refuse some requests. A model's "personality" and
much of its assistant behavior come from here, not from the raw
prediction ability underneath.

### Reasoning model

A model that "thinks" through a problem step by step before answering,
instead of replying immediately. Slower and sometimes costlier, but
noticeably better at multi-step work like debugging. Many tools let you
switch this thinking on or off.

### Fine-tuning

Extra training that adapts an existing model to a purpose — for example,
teaching a general model to behave like a helpful assistant. You'll meet
this word in course descriptions; you don't need to do it yourself.
[How it learned to follow instructions](handbook/understand/how-ai-coding-models-actually-work.md#how-it-learned-to-follow-instructions)
says why, and what to check if you ever decide otherwise.

### Hallucination

When an AI states something false with full confidence, like a made-up
fact or a feature that doesn't exist. It's why you always double-check
important answers.

### Bug and debugging

A bug is a mistake in code that makes it behave wrongly or stop working.
Debugging is the patient work of finding and fixing that mistake — often
the largest part of programming. AI can speed it up, but you still
confirm the fix yourself. See
[debugging with AI](skills/debugging-with-ai.md).

### Programming language

A language for writing instructions a computer can run. On this site
you'll mostly meet **HTML** (page structure), **CSS** (page appearance),
**JavaScript** (page behavior), and **Python** (general-purpose,
beginner-friendly).

### Python

A programming language known for short, readable code, and the usual
language for AI, data work and small automation scripts. It is a common
first language: [Harvard CS50P](learn/courses/coding-foundations/harvard-cs50p.md)
teaches it free from zero, and the
[official documentation](learn/documentation/python-docs.md) is the
reference once you can read code.

### JavaScript

The programming language that runs inside every web browser, which is how
a page responds when you click or type. It also runs servers, through
Node.js. [The Modern JavaScript Tutorial](learn/external-guides/modern-javascript-tutorial.md)
teaches it free; learn a little HTML first if you are building a page.

### HTML

The language a web page's structure is written in: headings,
paragraphs, buttons, and the text inside them. A file ending in `.html`
is text until a browser reads it — that is the whole trick behind
[save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md).
CSS controls how it looks; JavaScript makes it do things.

### Markdown

A plain-text way of marking up writing: `#` starts a big heading, `##`
a smaller one, `-` starts a list item, and `**bold**` is bold. Files
end in `.md`. The point is that it stays readable as plain text and
*also* renders as formatted text wherever something knows how — GitHub,
this site, and most note apps do; a bare text editor does not, so
seeing literal `#` characters in your editor means it is working, not
broken.

### Coding assistant

An AI tool built specifically for programming. It writes code from
plain-language descriptions, explains existing code, and helps fix errors.

### Code completion (autocomplete)

Suggestions that appear in your editor as you type — the rest of a line, or a
whole function — which you accept with a key such as Tab. It was the first
common kind of AI coding help; chat and agents came later.

### Agent

An AI set up to take several steps on its own toward a goal — for example,
editing files and testing the result — instead of answering one message at
a time. The machinery that makes that possible is often called the
**outer loop**: software wrapped around the model that lets it call
tools, read what came back, and decide what to do next, over and over,
until it thinks it is done.
[Understanding coding agents](../handbook/grow/understanding-agents.md)
explains that loop and the decisions it leaves to you.

### Subagent

An agent your agent starts, with its own context and its own loop, to
handle one piece of a larger task and return a result. When that split
helps — and when it just gives you more diffs to read — is in
[Understanding coding agents](../handbook/grow/understanding-agents.md#several-agents-at-once).

### Browser agent

An agent that operates a web browser the way you do — clicking, typing,
and reading pages — instead of only writing code. Tool lists also call
this "browser use". A "computer-use agent" is the broader version that
operates the whole desktop, not just a browser. As with any agent, review
what it did before you rely on it.

### Prompt injection

An attack where instructions hidden in something an AI reads — a web page,
a file, a code comment, an issue thread — get treated as if you had typed
them. It is the main reason an agent's tools and permissions matter more
than how well-behaved it seems, and you run one against your own agent in
[build a tiny agent](tutorials/projects/build-a-tiny-agent.md). Whether
one can steal your data is a ten-second check, the
[three-ingredient test](handbook/practice/security-basics-for-ai-coding.md#the-three-ingredients-that-make-an-agent-dangerous)
in security basics. Not the same thing as jailbreaking, below.

### Jailbreaking

Getting a model to say something its makers trained it to refuse — the
trick screenshots that circulate online. It is worth knowing the word
mainly so you do not confuse it with prompt injection, because the two
have different victims. Jailbreaking is someone pushing past the limits
on their *own* conversation, and the usual damage is embarrassment.
Prompt injection is a stranger putting instructions into *your* session
to make your tools act against you, and the damage is your data or your
files. Advice written for one does not protect against the other, and
treating them as the same problem is a common way people conclude that
injection is not their concern.

### Brownfield

Working inside a codebase that already exists, with its own history,
conventions, and reasons — as opposed to *greenfield*, starting from an
empty folder. Most real work is brownfield, and it is harder for AI tools
because so much of the context is unwritten.

### Greenfield

The opposite of brownfield: starting from an empty folder, with no existing
code, history, or conventions to respect. Easier for AI tools, and rarer
than tutorials imply — most work you will be paid for is brownfield.

### MCP (Model Context Protocol)

An open standard that lets AI tools connect to outside things — files,
databases, other services — the way USB lets any device plug into any
computer. You'll see the name in agent-tool settings. It gets one paragraph
in [Understanding coding agents](handbook/grow/understanding-agents.md#mcp-in-one-paragraph),
you write a server yourself in
[MCP: give your AI tool one new ability](tutorials/projects/connect-a-tool-with-mcp.md),
and [MCP servers & registries](tools/mcp-servers/index.md#evidence-and-important-caveats)
says what to check before you plug in someone else's.

### Tool calling (function calling)

When a model, instead of only writing text, asks the program around it to run a
named tool — search the web, read a file, call an API — with inputs it chooses,
then reads the result and carries on. Agents are built on it, and MCP is a
common way to offer tools to a model.

### Sandbox

A restricted place to run something, where the protection comes from the
settings you choose — calling something a sandbox doesn't make it safe. Three
limits matter and they are independent: which files the process can read,
which it can write, and whether it can reach the network. No tool turns all
three on for you. A container on
your laptop normally shares your project folder and keeps full internet access
unless you say otherwise; a hosted throwaway machine normally carries a
repository credential of its own. So read the tool's filesystem and network
lines before you rely on one — Claude Code's sandboxed Bash tool, Codex's
`read-only`, `workspace-write` and `danger-full-access` modes — and say out loud
what it blocks. A sandbox you have configured is the one control that still
helps after you have already approved a bad command. An unconfigured one mostly limits nothing.
The ones we list are under
[Sandboxes for agents & generated code](/landscape#tools-agent-sandboxes-code-execution)
on the Landscape; how to prove yours refuses what you think it refuses is the
"then check the box" step of
[use coding agents safely](learn/use-coding-agents-safely.md#the-route-in-order).

### Harness

The program around the model that actually does the work: it decides which
tools the model may call, feeds it the files, runs the commands and loops until
the job is done. Two products using the same model can behave very differently
because their harnesses differ. You will see the word in tool descriptions and
in benchmark papers.

### Eval (evaluation)

A repeatable test of what an AI system produces, run the same way every time so
two versions can be compared. "Evals" as a plural usually means a whole suite.
The point is to replace "it felt better" with a number you can check — and to
notice when a change made things worse.

### Benchmark

A fixed set of tasks with known answers, used to compare models or tools on the
same work — for coding, for example, fixing real bug reports from open-source
projects. A score says how a system did on those tasks, not how it will do on
yours; [Making sense of benchmarks](handbook/grow/making-sense-of-benchmarks.md)
explains how to read one.

### RAG (retrieval-augmented generation)

Looking things up first, then answering. The tool searches a set of documents —
your codebase, your notes, a manual — pulls in the passages that seem relevant,
and puts them in front of the model with your question. It is how a tool answers
about material the model was never trained on.

### Retrieval

The looking-up half of RAG, on its own. Anything that finds relevant text before
the model writes: a plain keyword search, a vector search over embeddings, or
both. When a shelf here is labelled retrieval, it holds the tools that do that
step.

### Embedding

A list of numbers that stands for a piece of text, so that passages with
similar meaning get similar numbers. Retrieval tools compare embeddings to find
passages that mean the same thing in different words, and a vector database
stores them for that search.

### IDE and code editor

The program developers write code in — a word processor for programs. VS
Code is a popular free one, and many coding assistants plug into it.

### Terminal (command line)

A window where you type text commands to your computer instead of
clicking. Many developer tools, including some AI agents, are used from
the terminal. It looks intimidating; it's just typing.

### RAM (memory)

Your computer's short-term working space, measured in gigabytes (GB). It
matters here because running an AI model on your own machine needs a
certain amount — entries on this site say how much.

### GPU

A chip designed for the heavy math AI models need. You don't need one to
*use* AI tools (the provider's computers do the work), but free GPU time
from services like Google Colab helps when training or running models
yourself.

### Open source

Software whose full source code is public, so anyone can use it, study it,
and improve it. Usually free.

### Open-weight model

An AI model whose trained "brain" (its weights) is free to download and
run on your own computer. Not quite the same as open source — the training
data and recipe usually stay private. “Open weight” describes access to the
weights, not privacy by itself: your code stays on your machine only when you
run those weights in a local-only tool without cloud or external-tool calls. Meta's
[Llama](/docs/tools/ai-stack/models#shelf-entry-llama-model), Alibaba's
[Qwen](/docs/tools/ai-stack/models#shelf-entry-qwen-model) and OpenAI's
[gpt-oss](/docs/tools/ai-stack/models#shelf-entry-gpt-oss-openai-open-weight-models)
are open-weight models.

### 7B-class model

A model with roughly seven billion parameters — small enough to run on an
ordinary laptop, and clearly weaker than the big hosted models at hard
reasoning and long context. "B" means billions of parameters. Bigger is
not automatically better, but at this size the gap is real, and entries
here say so rather than pretending otherwise.

### Egress (data egress)

Data leaving your machine or network — for example, your code traveling
to a company's servers so a model can answer. "Zero egress" is the reason
some people accept a weaker local model. It is a property to verify: cloud
fallbacks, web search, agent tools, telemetry, and a network-exposed local API
can all create egress even when the model itself is downloaded.

### Repository (repo)

A project's files together with the information Git uses to track their
history. A repository can be private or public.

### Git

A tool that records changes to tracked files. It helps you compare
versions and return tracked files to an earlier state, but it cannot undo
outside effects such as a leaked key or changed database.

### Tracked and untracked files

Git watches a file only after you have added it with `git add`; that
file is **tracked**. Anything else sitting in the folder is
**untracked** — Git's own wording is "paths in the working tree that
are not tracked by Git," and `git status` marks them `??`. The
distinction matters, with one condition attached: `git add .` will
happily stage an untracked file, so what actually keeps a `.env` full
of secrets out of your history is the matching line in `.gitignore`.
Untracked *and* ignored is the safe combination, and `git check-ignore
-v .env` is how you confirm it. Neither stops a program — or an agent —
in that folder from reading the file.

### Commit

A named checkpoint in a Git repository's tracked history — Git's
glossary calls it "a single point in the Git history."
[Preserve and compare a working version](tutorials/basics/your-first-git-commit.md)
teaches it hands-on.

### Diff

A line-by-line view of what changed between two versions. Read the diff
before accepting an AI-generated change.

### Branch

A separate line of work in Git, useful for trying a change without mixing
it into the main version immediately.

### Pull request (PR)

A request on a code-hosting site to review and merge one branch into
another. The discussion and automated checks are part of the review—not
proof that the change is correct.

### Package

Ready-made code someone else published so you can reuse it, installed by
name from a public registry. AI tools sometimes invent package names that
don't exist — one reason to
[verify everything](../handbook/practice/verify-everything.md). The check
to run before you install one is in
[security basics](handbook/practice/security-basics-for-ai-coding.md#check-packages-before-you-install-them),
and the
[dependency and supply-chain safety](skills/dependency-and-supply-chain-safety.md)
skill turns it into practice.

### Framework

A large, ready-made package that shapes how a whole app is built (the "no
frameworks" in a beginner prompt means: plain code, no extra machinery to
learn first).

### Database

An organized store for a program's data — users, notes, orders — that
stays there after the program closes. "What is a database?" is exactly the
kind of question an AI assistant answers well.

### Row-level security

A database rule that decides which *rows* each person is allowed to see or
change, enforced by the database rather than by your code. It matters
because the alternative — remembering to filter by user in every query you
write — fails the first time you or an AI forgets one.

### Server

A program, often running on a computer you never see, that waits for
requests and sends back data or pages. When a tutorial has you "run a
server," your own machine plays that role while you build.

### Serverless

A hosting arrangement where you upload a function instead of running a
machine, and the provider starts it when a request arrives and stops it
after. There is still a server; you just never manage it. The appeal for
learners is that the idle cost is usually nothing, which is why several
free tiers in this catalog are serverless.

### localhost

The name your computer uses for itself. When you're told to open
`http://localhost:3000`, it means "the app running on this machine" —
visible only to you until you deploy it.

### GitHub

A website for hosting repositories. It's where many developers collaborate,
and where many free student offers live.

### Deploy and hosting

Deploying means putting your finished project on the internet so other
people can open it; a host is the service that keeps it there. See
[hosting and deployment](tools/hosting-deployment/index.md).

### Static hosting

Handing visitors your files — HTML, CSS, JavaScript, images — exactly as
they are, with no program of yours running on the server. It is the
cheapest and most durable way to publish a beginner project, and the
reason a service like GitHub Pages can be free. Anything that has to
remember something for everybody needs a server instead.

### API (application programming interface)

A way for programs to talk to each other. Using an AI "through the API"
means software sends prompts straight to the model, usually paying per
token.

### API key

The password-like code that proves it's your account when a program uses
an API. Treat it exactly like a password: never paste it into code or a
chat, and revoke it if it leaks.

### Environment variable

A named value that lives *outside* your code, in the environment the
program runs in, and that the program reads when it starts —
`DEMO_API_KEY=not-a-real-key` is one. Secrets are kept this way so the
value can differ on your laptop and on a server, and so the code you
share contains the *name* of the secret but never the secret itself.
[Protect an API key](tutorials/basics/protect-an-api-key.md) has you
build the pattern with a fake value.

### Coordinated disclosure

Telling a project's maintainers about a security flaw privately, and
giving them a reasonable chance to fix it before it is described in
public. [Report a problem](help/report-a-problem.md) walks through what
that means in practice, including what never goes in a public thread.

### `SECURITY.md`

A file in a project's repository that states how its maintainers want
vulnerabilities reported and which versions they support. Look for it
before reporting anything security-related. This project keeps one at the
root of its repository, and the same position is on
[Report a problem](help/report-a-problem.md).

### Free tier

The no-cost level of a paid service — genuinely usable, but with limits
such as daily message caps. Most major chatbots have one. On this site it
is a specific label, distinct from *freemium* below.

### Freemium

Free to start, but the part you actually wanted costs money. The difference
from a free tier is whether the free level is useful on its own: a free
tier is a smaller version of the product, freemium is a demonstration of
it. Both appear as cost labels on entries here, and the entry says which
limits you will hit.

### MOOC (massive open online course)

A university-style course published online for anyone to enroll in,
usually free to read and watch. The certificate is sometimes the part that
costs money — entries here say which. Many of the courses in
[Resources](learn/index.md) are MOOCs.

### Accessibility

Building software so that people with disabilities — using screen readers,
keyboards, captions, or high contrast — can use it too. It's a skill you
can practice from your very first project; see
[accessibility](skills/accessibility.md).

## Words this site uses about its own path

These are not standard industry terms — they are how the
[guided path](./paths/the-full-path.md) talks about itself. They are listed
separately so you can tell that not knowing them means you have not read a
particular page yet, rather than that you are missing something about
software.

### Atlas

The word this site once used for the whole collection of things it has
checked, seen as one picture rather than as separate lists. The site retired
it in favour of "Landscape", the name now shared by its three views of that
collection — what exists, what to learn from, and who to follow.

### Landscape

The page that shows what exists: `/landscape`. One filterable view of every
entry, so you can narrow by cost, level, topic or language instead of reading
the whole thing. Nothing on it is ranked, and the order is not a verdict.

### Tile

One entry on the landscape — a single tool, course, or opportunity, with what
it costs, who it is for, and the date we last checked its official page.

### Shelf

A group of tiles that answer the same kind of question — "courses you can
finish", "cloud compute", "fellowships". A shelf is where an entry lives.

### Pillar

The three broadest divisions the shelves sit under: **tools** (things you use),
**resources** (things you learn from), and **opportunities** (things you can
apply for). If you only remember one distinction, remember this one.

### Track

What kind of thing a tile is *within* its shelf — on the media shelf, whether
something is a course series, an interview show, or a build-along. It is not a
judgement of quality and not the topic; it answers "what is this, exactly",
so you can skip a whole group that is not what you came for.

### Featured

An entry our editors highlight, with the reason and the reader it suits
("Recommended for"), and the date they last judged it. On the maps a Featured
entry is the larger, ringed tile; nothing else makes a tile larger. Nobody can
pay to be featured. [How we choose](./how-we-verify.md#larger-tiles-our-picks)

### Suggested starting point

An entry we recommend for a particular need: one question a shelf answers, one
group of readers, or one language. It is shown beside that need — "Suggested
starting point for “…”" — rather than by size, and it says what it is
suggested for. [How we choose](./how-we-verify.md#navigator-starts)

### Widely used

An entry whose provider published a usage number above our floor (such as
20,000 repository stars or a million monthly downloads), which we checked on
the date shown. The number and its source are on the entry. It is not a
judgment of quality, it never makes a tile larger, and an entry with no
published number is unmeasured, not unused. [Widely used](./how-we-verify.md#widely-used)

### Artifact

The thing you have at the end of a stage, rather than the feeling that you
finished it. Every stage of the guided path names one: a note in your own
words, a page you changed, a working project. If you cannot point at the
artifact, the stage is not done — which is the whole reason we name them.

### Lane

Two ways to produce the same core evidence: the **phone/browser lane** and
the **computer lane**. Every core activity works on either. In Stage 2, the
phone/browser lane preserves two dated whole-file versions, while the
computer lane uses Git commits and a diff. Both prove recovery; only the
computer lane claims Git practice.

### Gate

The check at the end of a stage that decides whether you are ready for the
next one. The rule that makes a gate worth anything: it has to be something
you can fail. A gate you passed because the model happened to behave well
measured the model, not you.

### Evidence packet

What you keep so that someone else — or you in six months — can believe a
project works: the brief, the build, the checks you ran **including the ones
that failed**, and a short reflection. The failures are the part that makes
it evidence rather than a claim. There is a
[worked example](tutorials/projects/example-evidence-packet.md).

### User story

One bounded sentence naming who needs something and why, written before you
build. It is a real industry term, used here in its plain sense: it keeps a
project small enough to finish and specific enough to test.

### Acceptance criteria

Visible examples of what must work, written *before* the code exists. They
matter most with AI assistance for one reason: you derive your tests from
these, not from whatever the AI happened to produce — otherwise the tests
only confirm that the code does what it does.

## Good to know

Definitions here are simplified on purpose. When you're ready for more
depth, any chatbot will happily expand on these — try "explain tokens
twice: first assume I am completely new to this, then assume I am a
developer."
