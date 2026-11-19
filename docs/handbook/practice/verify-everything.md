---
title: Verify everything
sidebar_position: 3
description: The habit that turns AI output from a risk into a tool — treat every answer as a draft and check it yourself.
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
---

If you take one habit from this whole site, take this one:
**AI output is a draft, not a verdict.**

AI coding tools produce answers that look confident whether they are
right or wrong. The tone never changes. So the difference between
someone who merely uses AI and someone who works professionally with it
is not prompting skill — it is what they do *after* the answer arrives.
Professionals verify. Here is a ladder you can climb, from cheapest
check to most thorough.

## Step 1: Read it, and ask about what you don't understand

![An AI robot presents polished code as done while a learner's magnifying glass reveals a bug gremlin on one line: AI output is a draft, not a verdict.](/img/figures/verify-everything--draft-not-verdict.webp)

Before you run anything, read the code. For any line you cannot explain,
ask the AI: "Explain this line in plain words. Why is it here?" This
does two things at once — it catches mistakes, and it teaches you. Never
ship a line you could not explain to another person. If a whole answer
is too difficult to follow, that is a sign to ask for a simpler version, not to
paste and hope.

## Step 2: Run it

Reading is not enough, because code can look right and behave wrong.
Run it on a normal, expected input first and check the result against
something you already know is true — a calculation you can do by hand,
a small sample you can check by eye.

## Step 3: Test the edges

An *edge case* is an unusual input that breaks assumptions: an empty
list, a zero, a negative number, text where a number was expected, a
file ten times bigger than the example. AI-written code often
handles the happy path (the normal, expected input) and quietly fails at the edges. Try at least
three: empty input, wrong-type input, big input. Asking the AI itself
"What inputs would break this?" is a cheap way to collect candidate
edge cases — but it shares the blind spots of the code it just wrote.
Run the cases; the failures it doesn't mention are the ones to hunt.

<span id="active-code-reading-practice"></span>

## Paper trace and invariants

Passive reading is not verification. Use this six-move loop on code you did
not write:

1. **Name the shape:** inputs, outputs, and the two or three pieces between.
2. **Trace one concrete input on paper,** recording each variable as it changes.
3. **State an invariant:** something that must always remain true.
4. **Compare the change, not the whole file.** With [Git](start-here/glossary.md#git) use the [diff](start-here/glossary.md#diff); in the
   browser/manual lane compare the two dated whole-file versions.
5. **Run the case most likely to disprove your prediction:** zero, negative,
   empty, wrong type, or the boundary you identified.
6. **Explain it with the chat closed.** If you cannot name the input, output,
   invariant, and evidence, ask for a smaller piece.

Try the loop on this AI-written function:

```js
function applyDiscount(total, percent) {
  if (percent > 100) {
    percent = 100;
  }
  return total - total * percent / 100;
}
```

Its shape is a total and percentage in, reduced total out, with one cap and one
calculation. On paper,
`applyDiscount(200, 10)` becomes `200 - 200 * 10 / 100`, so predict `180`.
Now state the invariant: a discount must not make the result larger than the
original total. The cap protects values above 100, but no line protects a
negative percentage. The disproving run `applyDiscount(200, -10)` produces
`220`. A safety check existed; it simply did not cover the dangerous boundary.

### Three drills

1. **Paper trace.** Predict both results before running:

   ```js
   function average(numbers) {
     let sum = 0;
     for (let i = 0; i < numbers.length; i++) {
       sum = sum + numbers[i];
     }
     return sum / numbers.length;
   }
   ```

   Trace `[5, 0, 5]`, then `[]`.

   <details>
   <summary>Check your trace</summary>

   The first returns `10 / 3`. The empty list reaches `0 / 0` and returns
   `NaN`, not `0`. Writing the prediction first turns that surprise into
   evidence.

   </details>

2. **Comparison drill.** An assistant “cleans up” the loop by changing
   `<` to `<=`. Find the single-character difference and predict one input it
   breaks.

   <details>
   <summary>Check the comparison</summary>

   The extra pass reads beyond the end of the array. Adding that missing value
   makes the sum `NaN`, so every ordinary non-empty input now fails too. This
   is why the comparison, not fluent-looking surrounding code, is the
   deliverable.

   </details>

3. **Invariant hunt.** Take the last code change you accepted. Write one thing
   that must always remain true, point to the line that protects it—or record
   that none does—and run one input aimed at breaking it.

Keep the prediction, trace, invariant, comparison, result, and 1–5 confidence
rating together. The artifact is complete even when the code fails; a
discovered mismatch is the exercise working.

## Step 4: Check that invented things actually exist

AI tools sometimes hallucinate — invent functions, settings, and even
entire software packages (a *package*, or dependency, is someone else's
code your project installs);
[How AI coding models actually work](../understand/how-ai-coding-models-actually-work.md)
explains why. So before you install anything an AI suggests, look it up
on the official package registry for your language and confirm it
really exists.

This is a security step, not tidiness. In one large study across sixteen
models, 19.7% of the packages they recommended did not exist — and **43%
of the invented names were repeated in all ten** runs of the same prompt.
That repeatability is the attack: a name a model invents reliably is a
name someone can register first and then wait for. (Citation and the rest
of the figures are on the
[research page](handbook/understand/what-the-research-says.md), and what
the study cannot tell you is on its
[study record](learn/research-evidence/package-hallucinations.md); the
sixty-second registry check is in
[security basics](handbook/practice/security-basics-for-ai-coding.md).)

## Step 5: Get a second opinion

Open a fresh chat — or better, a different AI tool — paste only code you are
allowed to share, after removing secrets and personal data, and say: "Review
this code. What is wrong or risky about it?" A fresh
session has no memory of writing the code, which removes one source of
bias — but it can still share the habits and blind spots that produced
the bug, especially when it is the same model. So treat this as a
second hypothesis, not an independent judge: it regularly
surfaces real bugs, and every finding still needs checking against the
running code. It does not replace a human reviewer; it comes before one.

A related trick for any single answer you're unsure of: ask the same
question two or three times in fresh chats. The rule is asymmetric:
**disagreement is information; agreement is not.** If the answers contradict each other,
you have learned something real for thirty seconds of work — the model
is guessing, and you now know to slow down. If they agree, you have
learned almost nothing, because models repeat the same wrong answer for
the same underlying reason. Agreement moves you on to a real check; it
never replaces one.

## Step 6: Keep changes small

Verification only works when you can tell what changed. Accept AI
suggestions in small pieces, and test after each one. If you paste in
three hundred lines and something breaks, you are searching one huge pile of changes for one mistake.
Small steps mean any failure points at one suspect.

The AI now writes far faster than you can check, which makes you the
slow step in the loop.
Small pieces keep checking quick enough that you actually do it; a huge
piece quietly turns "review it" into "skim it and hope."

### A fair place to stop, for now

Steps 1 to 6 need nothing but the code in front of you, and together they
are the whole habit. The two steps below assume three things you may not
have met yet: version control, installing packages, and writing tests.
If those are still unfamiliar words, stop here, use "the quick confidence
check" further down, and come back to Steps 7 and 8 the first time you
let a tool edit files for you. Reading a checklist for work you have
never done teaches nothing except that the material is for other
people — and it isn't.

## Step 7: Make git your safety net

Everything above gets easier with one habit: **commit the tracked work
you want to preserve before an AI edits files.** Then let the tool work,
run `git status`, and use `git diff` to see exactly what changed — the
[line-by-line diff](start-here/glossary.md#diff) view. Stage only the named
files you reviewed—for example, `git add src/app.js`—and commit them only
after the checks pass.

[Git](start-here/glossary.md#git) is not a universal undo button. It does not reverse a database write,
an uploaded secret, a network request, or every untracked file. Commands
such as `git restore` also discard local tracked-file edits, so inspect
`git status` first and name the exact file you intend to restore. If git
is new to you,
[Preserve and compare a working version](tutorials/basics/your-first-git-commit.md)
teaches exactly this safety net in half an hour.

When you read an agent's diff, this is what "review" actually means:

- Start with `git status`: did it create, delete, or touch files outside
  the task?
- Read the diff file by file. For a large diff, review one file at a time
  rather than scrolling until everything looks familiar.
- Were any tests deleted or weakened to make things pass?
- Any new packages installed? Check them (see
  [security basics](./security-basics-for-ai-coding.md)).
- Any hardcoded values, keys, or URLs that should be settings?
- Look for generated files, configuration changes, and permission changes
  that are easy to miss in the main code.
- Then run the tests yourself — the agent saying "done" is a claim,
  not a result.

## Step 8: Make it prove itself

The strongest verification is a test the AI must satisfy. Before asking
for a fix, ask for the test: "Write a test that fails because of this
bug." Run it, watch it fail, then let the AI fix the code until the
test passes — and keep the test. This flips the relationship: instead
of you checking the AI's claim, the AI has to satisfy your check. The
[Testing with AI](skills/testing-with-ai.md) skill drills this.

## A passing test is not proof

A green checkmark is not the same as correct code — this is the trap
beginners fall into. Testing can show that bugs
are *present*; it can never show that none remain. Even one tiny
function has more possible inputs than you could ever check, so you are
always choosing a few cases that matter — not proving the whole thing.
Treat passing tests as good news, not a verdict, and be especially
careful asking the same AI to test the code it just wrote: it can write
a test that only repeats what the code does, or one that can never fail.

## The quick confidence check

When you can't run a full ladder, run this four-question check after any
AI change — it needs no tools and works on a phone:

1. Did it work — did I actually run it?
2. Do I understand *how* it works?
3. What could still break it — did I try one bad input?
4. How confident am I, from 1 to 5?

A low number is information, not failure. It tells you exactly where to
look next.

## On a team

Teams need shared norms: who verifies AI-assisted changes, what
reviewers should look for, and how to say "this was AI-drafted" without
stigma. Our notes on [AI in code review](skills/ai-assisted-code-review.md)
collect practical starting points.

Verification sounds slow. It is slower than blind trust — until the
first bad bug reaches real people. Then it is the fastest habit you own.

## Go deeper

These free sources explain the evidence behind the habit. Read them under the
site's [evidence policy](start-here/how-we-verify.md):

- **[Hallucinations in code are the least dangerous form of LLM mistakes](https://simonwillison.net/2025/Mar/2/hallucinations-in-code/)** — [Simon Willison](learn/media/simon-willison-weblog.md). Why the obvious errors are the easy ones, and why actually running and testing the code yourself is the only real safeguard.
- **[Best practices for using GitHub Copilot](https://docs.github.com/en/copilot/get-started/best-practices)** — GitHub. The vendor's own guidance, including a dedicated "check Copilot's work" section: understand suggestions before accepting them, then back review up with tests and scanning.
- **[Do Users Write More Insecure Code with AI Assistants?](https://arxiv.org/abs/2211.03622)** — Perry, Srivastava, Kumar, and Boneh (Stanford, CCS 2023). Participants with an AI assistant wrote less secure code and were more likely to believe they had written secure code. Read it with the study that disagrees: a comparable USENIX Security user study found no increase in critical bugs, and [what the research says](handbook/understand/what-the-research-says.md) sets the two side by side. Each has a study record here — [this one](learn/research-evidence/users-write-insecure-code.md) and [Lost at C](learn/research-evidence/lost-at-c.md) — naming the task, population and limits you need to compare them. The confidence half is the part neither study contradicts.
- **[How to do a code review](https://google.github.io/eng-practices/review/)** — Google. The canonical free guide to reviewing code — design, correctness, tests, readability — a skill that transfers directly to reviewing AI-written changes.

**Next optional Stage 3 step:** [Turn a real need into a project brief](tutorials/projects/write-a-project-brief.md)
— turn observable checks into a bounded specification.

**Optional skill practice:** [Prompting and context](skills/prompting-and-context.md)
turns the evidence you need into smaller requests.

**Next in the handbook:** [When you don't understand the code](handbook/practice/when-you-dont-understand-the-code.md)
