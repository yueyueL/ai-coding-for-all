---
title: Build a tiny text predictor
sidebar_position: 6
description: "Type a 40-line page that learns one-step word transitions and generates new sentences — a concrete first rung toward understanding next-token prediction."
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides]
---

> **Status: experimental.** The JavaScript snippets are extracted from this
> page and executed by the repository's test suite. A maintainer still needs
> to walk through the complete typing exercise on the devices named below. If
> your result differs, use the troubleshooting section and
> [report the mismatch](/docs/help/report-a-problem#where-to-send-it).

**Result:** a one-page "text predictor" you typed yourself, that learns
from any text you give it and generates new, almost-sensible sentences ·
**Time:** 45–75 minutes · **Device:** computer is comfortable; a phone
works via an online editor · **Cost:** free · **Account:** none
required

A central objective used to train language models is *predict what text
comes next from patterns in training data*. You can read that sentence—or
build a deliberately tiny version and inspect every part. This page does
that in about forty lines you type yourself. It is the first rung of the
mental model, not a miniature LLM.

One rule for this tutorial: **type the code; do not paste it or ask AI to
write it.** The AI sits out the first round so you inspect every line while
building the mechanism.

## What you need

- A way to run one HTML file — any route from
  [save and run your first page](tutorials/first-steps/save-and-run-your-first-page.md).
- A paragraph of text you like: a favorite story opening, song lyrics
  you know, a page of your own writing. The more it sounds like *you*,
  the funnier the result.

**Phase — build the mechanism**

## 1. Work the idea on paper

Take the sentence "the cat sat on the mat" and make a table: after each
word, what words follow it?

| word | followed by |
| --- | --- |
| the | cat, mat |
| cat | sat |
| sat | on |
| on | the |

```mermaid
flowchart LR
accTitle: The tiny predictor's branch, cycle, and dead end
accDescr: From the word the, the predictor randomly branches to cat or mat. Cat continues to sat, then on, then back to the, forming a cycle that can generate more words. Mat has no recorded follower, so that route reaches a dead end and generation stops.
    T(["the"])
    C(["cat"])
    S(["sat"])
    O(["on"])
    M(["mat"])
    D["no follower<br/>stop"]
    T -- "random choice" --> C --> S --> O --> T
    T -- "random choice" --> M --> D
```

Now generate: start at "the", pick a follower at random, repeat.
"the cat sat on the mat" — or "the mat"… and it stops. That whole
table-then-chain move is the entire program you are about to build.

**You should have:** the idea in your head, from working one example by
hand.

## 2. The page skeleton

Type this into a new file called `predictor.html` and run it:

```html
<!DOCTYPE html>
<html>
<body>
  <h1>Tiny text predictor</h1>
  <textarea id="training" rows="6" cols="40">Paste your training text here.</textarea>
  <p>
    <button id="learnBtn">Learn</button>
    <button id="genBtn">Generate</button>
  </p>
  <p id="table"></p>
  <p id="output"></p>
  <script>
    // the program goes here in the next two steps
  </script>
</body>
</html>
```

**You should see:** a text box and two buttons that do nothing yet.
Structure first, behavior next — the same slice-by-slice habit as every
project on this site.

### Keep a pocket dictionary for the next two steps

You are about to type code containing symbols you may never have seen.
You do not need to master them — you need to recognize what each one is
doing as you type it. Keep this table beside you:

| When you type... | It means... |
| --- | --- |
| `{}` | an empty table of "word → what follows it" pairs |
| `[]` | an empty list |
| `document.getElementById("training")` | "find the part of the page whose id is `training`" |
| `.addEventListener("click", function () {...})` | "when this is clicked, run the steps between the braces" |
| `.split(/\s+/)` | "cut this text into separate words wherever there is space" |
| `.push(next)` | "add this item to the end of the list" |
| `Math.random()` | "give me a random number between 0 and 1" — the only source of surprise in the whole machine |
| `for (let i = 0; ...)` | "repeat these steps, counting `i` up as we go" |

These eight carry the ideas. You will also meet smaller pieces that are
not worth a table row yet — `let` and `const` name a value, `.value`
reads what is in a box on the page, `.toLowerCase()` makes text
lowercase so `The` and `the` count as the same word, and `[0]` takes
the first item of a list. When a line confuses you while typing, find
its piece here, then keep going — full understanding arrives in step 5,
when you watch the machine run.

## 3. Teach it to learn

Replace the comment inside `<script>` with:

```js
let followers = {};
const trainBox = document.getElementById("training");
const tableOut = document.getElementById("table");
const output = document.getElementById("output");

document.getElementById("learnBtn").addEventListener("click", function () {
  followers = {};
  const words = trainBox.value.toLowerCase().split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length - 1; i++) {
    const w = words[i];
    const next = words[i + 1];
    if (!followers[w]) {
      followers[w] = [];
    }
    followers[w].push(next);
  }
  const sample = Object.keys(followers).slice(0, 8)
    .map(w => w + " → " + followers[w].join(", "));
  tableOut.textContent = "Learned! Part of my table: " + sample.join(" | ");
});
```

Paste your training text into the box. **Predict before you press:**
which word of your text will appear in the table with the most
followers? Write your guess down, then press **Learn** and read what
appears: it is the same follower table you made on paper, built from
*your* text — check it against your guess. That table is this program's entire memory. Real model
training does not build a larger word table: optimization changes
billions of numerical weights so a neural network becomes better at
predicting tokens across many contexts.

**You should see:** a line starting "Learned! Part of my table:" with
words from your own text.

## 4. Teach it to generate

Add below the code from step 3, still inside `<script>`:

```js
document.getElementById("genBtn").addEventListener("click", function () {
  const starts = Object.keys(followers);
  if (starts.length === 0) {
    output.textContent = "Press Learn first.";
    return;
  }
  let word = starts[Math.floor(Math.random() * starts.length)];
  const result = [word];
  for (let i = 0; i < 25; i++) {
    const options = followers[word];
    if (!options) {
      break;
    }
    word = options[Math.floor(Math.random() * options.length)];
    result.push(word);
  }
  output.textContent = result.join(" ");
});
```

Press **Generate**. Your machine walks the table: random start, then
"pick any word that ever followed this one," 25 times.

**You should see:** a new almost-sentence in the flavor of your
training text — locally sensible, globally nonsense.

**Phase — experiment before explaining**

## 5. Run four experiments

This toy is small enough to *experiment on*, which is the point.
Before each experiment, say your prediction out loud — the gap between
prediction and result is where the understanding forms.

1. **Press Generate five times.** Predict first, out loud or on paper:
   same output every time, or different? Then press.

   <details>
   <summary>What you should have noticed</summary>

   Outputs may differ even though the trained table did not change, and
   repeats are possible too. Randomness does not promise uniqueness.
   Your predictor uses `Math.random()` both to choose its first word and
   to sample observed followers—the only source of surprise in the whole
   machine, and you typed it yourself. Language-model tools can also
   sample among possible next tokens, which is why asking the same
   question twice can give different answers or repeat one.

   </details>

2. **Train on two sentences, then on two paragraphs.** Predict which
   will produce better output, and why, before you run either.

   <details>
   <summary>What you should have noticed</summary>

   The table gains more observed transitions with more text, so the
   generated line wanders further before it dead-ends. More data gives
   this toy more routes; it does not make the output true or useful.
   Notice that "better" turned out to mean "longer and more varied,"
   not "more correct" — the machine has no notion of correct.

   </details>

3. **Change one number yourself.** In the generate code, find the `25`
   in `for (let i = 0; i < 25; i++)` — the number of words generated.
   Predict exactly what will change if you make it `8`, then change it,
   save, run, and check. Congratulations: you just modified a program's
   behavior by hand, on purpose, with a prediction — which is the whole
   editing loop this site teaches, in miniature. Put it back to 25 (or
   keep 8 if you prefer; it is your machine).
4. **Notice what it can never do.** Your machine looks at exactly one
   word before choosing the next, so it loses the thread immediately.
   Real models do not. Three words for what they have instead, because
   you are about to meet all three in the handbook:

   - a **[neural network](start-here/glossary.md#neural-network)** — a
     large pile of numbers, arranged in stacked stages called
     **layers**, adjusted by training rather than written by hand;
   - **[attention](start-here/glossary.md#attention)** — the mechanism
     that lets it weigh *every* earlier word when choosing the next,
     not just the one immediately before;
   - a **[transformer](start-here/glossary.md#transformer)** — the
     design that puts those together, and the dominant design behind
     modern chat and coding models.

   The span it can look back over is the **context window** you keep
   meeting. Your toy's context window is one word wide. That single
   difference explains most of what your toy cannot do.

**Phase — compare the toy with real models**

## 6. Bring the AI back in

The build is done; the AI's proper role resumes — explainer, not
ghostwriter. Paste your finished file into a chat and try: "Explain the
followers table like I'm new," then the stretch: "Help me change this
to use the last TWO words to pick the next one. Change only the
learning and generating logic." Run it — the output gets noticeably
more coherent, and you have just discovered *why bigger context helps*
by building it.

## Honest scoping

What you built is a first-order Markov chain—an idea older than the
internet—and **not** a neural network. The shared idea is narrow but useful:
both systems can generate sequences by repeatedly predicting a next piece
conditioned on what came before.

Real LLM systems add several mechanisms this toy does not have:

- subword tokens instead of whole words;
- learned numerical representations,
  [attention](start-here/glossary.md#attention), and many
  [neural-network](start-here/glossary.md#neural-network) layers
  instead of a follower table;
- huge datasets, optimization, and compute;
- [post-training](start-here/glossary.md#post-training) that teaches
  instruction following and preferred behavior;
- for coding agents, an [outer loop](start-here/glossary.md#agent) with
  tools that can read files, run code, inspect results, and try again.

So this exercise explains a central prediction objective, not an entire
model or coding tool. Its durable lesson is that fluent continuation alone
does not guarantee truth, grounding, or successful execution.

## If something goes wrong

- **You stalled partway through typing.** Complete steps 2 and 3, press
  **Learn**, and stop with a working follower table. Generation is not wired
  yet, but the core idea is visible. Return to step 4 later; a partial machine
  you understand beats a complete one you pasted.
- **Nothing happens on Learn.** Open the browser console
  ([read your first error message](./read-your-first-error-message.md)
  shows how) — a typo in typed code is normal and finding it is the
  skill. On a phone, the
  [phone route](start-here/paths/limited-device.md#phone-lane) also lists
  Spck Editor,
  Acode, and
  vscode.dev — each can show errors in an
  editor panel rather than the mobile browser menu. Check quotes and
  brackets on the line the error names.
- **Generate says "Press Learn first."** exactly as designed — learn,
  then generate.
- **Output is one word.** Your training text is too short; give it
  more.
- **Still stuck?** The [Help section](help/index.md) routes the common
  failures, and [common setup problems](help/common-setup-problems.md)
  covers installs and environment errors.

## What you learned

You built a transparent next-word predictor from an empty file, watched
data become conditional transitions, and generated locally plausible
nonsense. You can now explain one foundational objective behind LLMs,
name what this analogy leaves out, and see why plausible output still
needs evidence.

## Choose your next step

- **Computer lane:** before connecting code to a real model, practice the
  boundary that keeps credentials out of source control:
  [protect an API key](./protect-an-api-key.md).
- **Phone/browser lane:** continue to
  [how AI coding models actually work](handbook/understand/how-ai-coding-models-actually-work.md)
  and keep the API-key exercise banked until you have computer access.
