---
title: How AI coding models actually work
sidebar_position: 2
description: Tokens, context windows, models that "think", and why the model sounds confident even when it is wrong.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

The generative engine inside modern AI coding tools is usually a large
language model, surrounded by prompts, retrieval, tools, and software that
manages the workflow. You do not need advanced math to form a useful first
model of it.

## One central training objective

A large language model (an LLM) is a program trained on a huge amount of
text and code. During its main training phase, it repeatedly practises this
task: given some [tokens](start-here/glossary.md#token), predict a likely next
token. The resulting neural
network can then generate an answer one token at a time.

Code is text. The training data included enormous amounts of public code,
so the model learned statistical structure in code as well as natural
language. Next-token prediction is the central objective, but not the whole
system: post-training shapes assistant behavior, and coding agents add an
outer loop that may read files, call tools, run the program, and inspect
the result. (What happens inside the network — tokens, embeddings,
attention — is the first link under "Go deeper" below.) A plain
model response is generated, not executed, unless that surrounding system
actually invokes an execution tool.

```mermaid
flowchart TB
accTitle: Training, generation, and optional tool execution
accDescr: Text and code shape a model through next-token training and post-training. At runtime the model generates a response from the prompt and selected context. Only an agent wrapper can invoke an outside tool and return its observation as new context.
    subgraph Training["Training"]
        D["Text and code"] --> N["Next-token training"] --> B["Base model"] --> P["Post-trained model"]
    end
    subgraph Runtime["Runtime"]
        C["Prompt + selected context"] --> G["Predict the next token<br/>again and again"] --> R["Generated response"]
        R -->|"optional action request"| A["Agent wrapper"]
        A -->|"explicitly invokes"| T["Tool executes<br/>outside the model"]
        T -->|"observation becomes context"| C
    end
    P -.->|"powers"| G
```

You don't have to take that on faith: in about an hour you can
[build a tiny text predictor](tutorials/basics/build-a-tiny-text-predictor.md)
yourself—forty typed lines that expose conditional next-step prediction.
The tutorial also marks exactly where the analogy stops.

## Tokens and the context window

Models don't read letters or whole words. They read **[tokens](start-here/glossary.md#token)** — small
chunks of text, roughly a short word or part of a word each.

The **[context window](start-here/glossary.md#context-window)** is how many tokens the model can look at in one go.
Think of it as working memory. Your whole conversation — your messages,
its replies, any code you pasted — has to fit inside it. When a chat grows
too long, the oldest parts fall out or get squeezed, and the model
"forgets" things you said earlier. It isn't being careless; the words are
simply no longer in front of it. That is why a fresh chat with a short,
clear summary often beats a long, tangled one — more on that in
[Prompting and context](../../skills/prompting-and-context.md#advanced-context).

## Tokens are the meter

Tokens are also a common unit for usage. Paid APIs generally meter input
and output tokens, sometimes with lower prices for cached input; subscription
products usually expose message or usage limits instead of a per-message
bill. Longer context and agent loops tend to process more tokens, so they can
cost more or exhaust a quota sooner. Three habits follow—start fresh chats
instead of stretching stale ones, point tools at the relevant files rather
than the whole project, and keep agent tasks small. The same moves often get
better answers while using fewer resources; the
[stay-free guidance](handbook/practice/what-ai-coding-costs.md#stay-free) builds on this.

## Same question, different answers

At each step, a model assigns scores to possible next tokens. Many tools
sample from those possibilities, while others use more deterministic
settings. Tool instructions, retrieved context, model updates, and sampling
can all make the same visible question produce different answers. Treat each
answer as a new claim to check, not an official result.

## Confident nonsense

Because the model produces *likely-looking* text, it sometimes produces
things that look right but aren't. This is called **hallucination**. In
code it has a specific shape: a function that doesn't exist, a package
name nobody ever published, a setting that sounds plausible but does
nothing. And it arrives in the same fluent, confident tone as a correct
answer, so you cannot hear the difference; model confidence is often
poorly calibrated.

Invented package names are the case somebody has actually counted. In
one large study across sixteen models, 19.7% of the packages they
recommended did not exist — and 43% of the invented names came back in
*all ten* repeats of the same prompt. That second number is the
important one: hallucination is not random noise you could average
away by asking again. It repeats, which is exactly what makes it worth
attacking. The
[research page](handbook/understand/what-the-research-says.md) has the
citation, the study's own
[record](learn/research-evidence/package-hallucinations.md) says what those
numbers cannot tell you, and
[security basics](handbook/practice/security-basics-for-ai-coding.md)
has the sixty-second check that defeats it.

Don't just read this—test an answer yourself. The
[try to catch the AI being wrong](tutorials/first-steps/catch-the-ai-being-wrong.md)
tutorial documents four browser experiments in half an hour; its device
route remains marked experimental until a maintainer completes the claimed
walk-through. One comparison against ground truth teaches more than any
paragraph here can, whether the model passes or fails.

## Jagged, not uniform

![The same confident AI robot holds a working web page and a sign wrongly calling CAKE three letters, showing that impressive success does not predict the next answer.](/img/figures/how-models-work--jagged.webp)

Human competence is uneven too — everyone has a subject that never
clicked — but it is roughly *predictable from the outside*. You can
usually guess what a colleague will find easy, because their skills grew
from experience you can ask about. Model skill is **jagged** in a way you
cannot guess: the same model that writes a working web page in one reply
can miscount the letters in a word, or confidently botch a change one
step simpler than the thing it just aced, and nothing in its manner
marks the boundary. So never infer "it nailed X, so it will handle Y."
Each answer earns trust on its own, which is exactly why the
[verify habit](../practice/verify-everything.md) applies to easy-looking
answers too — competence in the last reply is not evidence about the
next one. The measured version of this is on the
[research page](handbook/understand/what-the-research-says.md): the
developers in METR's trial were slowed down by 19% while estimating they
had been sped up by 20%. Being on the wrong side of the boundary does
not feel like anything.

## Two blind spots to expect

- **Character-level tasks.** The model works in tokens, so what it knows
  about individual letters is learned indirectly rather than read off
  the page. That makes counting letters, reversing strings, and precise
  character surgery *unreliable* rather than impossible: sometimes
  right, sometimes confidently wrong, and — the part that matters — you
  get no signal telling you which one you just got. A model that spells
  the word out first often gets it; the same model asked casually often
  does not. When it matters, have it write code that does the counting.
  (Plain arithmetic used to sit here too; modern tools mostly handle it
  by quietly writing and running a bit of code — the model still isn't
  calculating, its tools are.)
- **Current events.** Training stops at a cutoff date. The model doesn't
  know what happened after that unless the tool searches the web for it.
  When freshness matters — versions, prices, news — check the source.

## How it learned to follow instructions

A raw next-token predictor would just continue your text, not answer it.
So builders add extra rounds of training on top. First, **fine-tuning**
on examples of helpful question-and-answer exchanges teaches it to
behave like an assistant. Then comes trial-and-error training —
**reinforcement learning** — where answers people prefer get rewarded.
For coding models there is a twist: code can be *checked*. Have
the model attempt thousands of programming tasks, run the tests, and
reward the attempts that pass. Labs describe doing this, and our read is
that it explains a lot of the recent jump in coding ability — but note
that this is us reasoning from what labs say about their own products,
not a measured result, and nobody outside those labs can currently
separate its contribution from everything else that changed at the same
time. Underneath, it is still the same prediction engine.

**Do you need to do this yourself?** Almost certainly not. Three cheaper
moves usually get there first: write a sharper prompt
([prompting and context](skills/prompting-and-context.md)), put the right
material in front of the model rather than into it
([retrieval and grounded generation](learn/retrieval-and-grounded-generation.md)),
or switch models. Tuning your own changes how a model *behaves* — its
format, its tone, one task it keeps getting wrong — and it is a poor way to
give it new facts, because retrieval does that and shows you the source. If
the answer really is yes, the hub maps that layer as
[model customization and post-training](/landscape#tools-model-customization-training),
grouped by the job each tool does, from dataset tooling and fine-tuning
frameworks to reinforcement-learning training and quantisation. Two
questions decide whether it is worth starting — whether the weights' license
permits it
([can I actually use this model?](../practice/reading-a-model-license.md)),
and how you will know the tuned model beats the one you began with
([evals and observability](tools/evals-observability/index.md)). What comes
out is a set of weights like any other, and
[local and open-weight](tools/local-models/index.md) is where running them
gets chosen.

If you do go ahead, keep this order. Measure first: write the before/after
check before you tune ([build a tiny eval](tutorials/projects/build-a-tiny-eval.md)
shows how). Learn fine-tuning from the later chapters of the
[Hugging Face LLM Course](learn/courses/ai-and-ml/hugging-face-llm-course.md),
or from the [smol course](learn/courses/index.md#shelf-entry-hugging-face-smol-course),
which prefers GPU access and suggests the paid Hugging Face Pro plan as one
way to get it. Try it at $0 with
[Unsloth](/landscape?q=Unsloth#landscape-entry-unsloth)'s free Colab and
Kaggle notebooks. Unsloth's guide also says "Fine-tuning can replicate all of
RAG's capabilities"; that is the vendor's view, and the advice above stands.
Keep the tuned model only if it wins your check.

## Models that think before they answer

Newer models can spend time working a problem out before replying —
writing internal step-by-step notes you usually see summarized, if at
all. These are called **reasoning** (or "thinking") models, and most
major tools now offer the option: sometimes a toggle, sometimes a model
whose name hints at it.

The trade is simple: thinking costs time and tokens, and it noticeably
helps on multi-step work — debugging something subtle, planning a change
across several files, or the agent workflows in
[Understanding coding agents](../grow/understanding-agents.md). For
quick questions it's overkill. One habit covers it: simple question,
fast mode; tangled problem, thinking mode. And a reasoning model still
predicts tokens and still produces confident nonsense — the thinking
happens *before* the answer, it is not a fact-checker.

One caution about those notes. The visible trace is not a guaranteed
account of how the answer was actually produced. Researchers have shown
models giving clean step-by-step justifications while silently following
something they never mention — including cases where a hint planted in
the prompt drove the answer and the explanation rationalized it
afterwards. So a thinking trace is a hint about *where to check*, not an
explanation you can trust. It is a draft too. The Turpin paper in "Go
deeper" below is the standard reference if you want to see it
demonstrated rather than asserted.

## Plausible, not verified

The model produces **plausible** code — code shaped like code that
usually appears in situations like yours. It never runs it, tests it, or checks it against reality. That is
your job, and it is very learnable:
[verify everything](../practice/verify-everything.md) shows you how.

New words piling up? The [glossary](../../start-here/glossary.md) defines
them all in one place. And when you're ready to look deeper under the
hood, the free
[Hugging Face LLM course](learn/courses/ai-and-ml/hugging-face-llm-course.md)
goes as far as you want to take it.

## Go deeper

For more of the machinery, continue with these sources under the site's
[evidence policy](start-here/how-we-verify.md).

- **[But what is a GPT? A visual intro to transformers](https://www.3blue1brown.com/lessons/gpt)** — Grant Sanderson (3Blue1Brown). The clearest picture of what happens inside a model — tokens, embeddings, and attention animated step by step, with a written version on the same page. About an hour, and the one to do first. It sits inside a longer neural-network series; [our 3Blue1Brown page](learn/media/3blue1brown.md) says what the rest covers and how to watch it free.
- **[Language Models Don't Always Say What They Think](https://arxiv.org/abs/2305.04388)** — Turpin, Michael, Perez, Bowman (NeurIPS 2023). The demonstration behind the caution above: bias the input, and models "frequently generate CoT explanations rationalizing" the wrong answer "which models systematically fail to mention in their explanations." Read the abstract even if you skip the paper.
- **[The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/)** — Jay Alammar. The classic diagram-driven walkthrough of the architecture, assigned as reading by Stanford, MIT, and Harvard courses. An evening, if you want the picture in words rather than animation.
- **[Neural Networks: Zero to Hero](https://karpathy.ai/zero-to-hero.html)** — Andrej Karpathy. A free hands-on video course that builds and trains a small GPT in plain Python. This one is a real commitment — many hours over many weeks — and worth it only if building the thing is the point for you. Before you commit, [our Zero to Hero page](learn/media/karpathy-zero-to-hero.md) gives the prerequisites it assumes and how to work through it as a lab rather than a show.

**Recommended next reading:** [Where your code goes](../practice/where-your-code-goes.md)
— understand the data boundary before choosing a more capable tool.

**Next in the handbook:** [The tool landscape](handbook/understand/the-tool-landscape.md)
