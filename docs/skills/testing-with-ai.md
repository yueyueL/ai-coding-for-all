---
title: Testing with AI
sidebar_position: 9
description: "How to get an AI to write tests for a small function, run them, and read the result honestly — without mistaking a green checkmark for correct code."
level: intermediate
language: English
cost: free
tags: [intermediate, free, guides]
---

A test is a small piece of code that checks another piece of code does
what you expect. AI can write tests fast, which is useful and also a
trap: it will happily write a test that always passes. This skill is
about writing tests that could actually fail — and reading the result
honestly.

## The core moves

- **Choose expected behavior before seeing the implementation.** Start
  from the mini-spec or acceptance criteria and write a normal case, a
  boundary, and a failure case in plain language. If you derive every
  expectation from AI-written code after it exists, the tests can simply
  repeat the same mistake.

- **One test for one small function.** Pick the smallest safe function you
  may share. Ask for a single test: "Write one test for this function." Then ask, "How do I
  run this test?" — you may not have a test framework installed, so ask
  for a way that runs in a free browser or by hand. Then actually run
  it and read the result: pass or fail. One at a time, not a giant blob
  of twenty tests you cannot follow.
- **Test the cases that matter.** Start with a normal input. Then try
  the edges: empty input, zero, a negative number, a very long input,
  weird characters. Ask the AI directly, "What inputs would break this
  function?" — it is good at listing the cases you forgot.
- **Red-green, in plain words.** When there is a bug, ask the AI to
  write a test that *fails* because of the bug. Run it and watch it
  fail — that failure proves the test can catch something. Then let the
  AI fix the code until the test passes, and keep the test. This is
  step 8 of the
  [verification ladder](handbook/practice/verify-everything.md).
- **Keep tests and code in sync.** When you change the function, tell
  the AI to update the matching test too. A test written for the old
  behavior gives you a false pass or a confusing fail.
- **Prove an important test can fail.** Save a working copy, deliberately
  break the behavior the test claims to protect, and run it again. The
  test should fail for the expected reason. Restore the code afterward.
  This mutation check is not needed for every line, but for a critical or
  suspicious test it settles the one question that matters: you have now
  watched the test fail, so you know it can.

## A passing test is not proof

This is the honest part. Testing can show that a defect *is* there. It
can never show there are none. Even a tiny function has far too many
possible inputs to check them all — every number, every string, every
length. You cannot test them all, so you choose the ones that matter.
That means a green checkmark says "the cases I picked passed," not "this
code is correct." Do not let the tick mark end your thinking.

There is a sharper trap when AI tests AI-written code: the mistakes can
compound. The assistant may write a test that only asserts what the code
already does — so a bug in the code becomes the "expected" answer in the
test, and both agree while both are wrong. Watch for tests that can
never fail: no clear expected value, or an expected value copied
straight from running the buggy code.

## Worked example

You have a tiny function that splits a bill between people:

```js
function splitBill(total, people) {
  return total / people;
}
```

To check it with no install on a computer, open your browser's console
([how](tutorials/basics/read-your-first-error-message.md#3-open-the-browser-console)),
then paste the function and these two lines (if the browser asks, type
`allow pasting` first):

```js
console.assert(splitBill(100, 4) === 25, "four people");
console.assert(Number.isFinite(splitBill(100, 0)), "zero people");
```

The first assertion prints nothing, because it passes. The second prints
`Assertion failed: zero people`.

You open a chat and ask for one test:

> "Write one test for this splitBill function, and tell me how to run
> it without installing anything."

The AI gives you a test for `splitBill(100, 4)` expecting `25`, and
shows you how to run it in a free online code runner (a website that
runs code, no install). You run it. It passes.
Easy — done?

Not yet. You ask the real question: "What inputs would break this?" The
AI answers: zero people. `splitBill(100, 0)` divides by zero and returns
`Infinity`, which is nonsense for a bill. Your one passing test never
covered that case. You add a test for zero people, watch it fail, then
let the AI fix the function to handle it — and you keep both tests. The
green checkmark from before was true and useless; the failing test was
the one that taught you something.

## Practice

1. Ask a free chat AI for a tiny function plus one test for it. Ask how
   to run both with no install. Predict whether the test will pass, then
   run them and read the result.

   <details>
   <summary>What you should have noticed</summary>

   The one test almost always passes on the first run — which tells you
   the happy path works and nothing else has been checked yet. A test
   written by the same model that wrote the code is a description of
   that code, not an independent check of it.

   </details>
2. Take that same function and ask, "What inputs would break this?" Add
   a test for the top answer. Write down whether you expect it to pass.

   <details>
   <summary>What you should have noticed</summary>

   The edge-case test often fails where the happy-path test passed —
   that failure is the test earning its place, and the reason one green
   check is not enough. When it passes instead, you have converted a
   worry into a recorded, re-runnable fact, which is also the job.

   </details>
3. Find one AI-written test that only repeats what the code does — same
   value in, same value out, no independent check. Rewrite it so the
   expected value comes from *you* working the answer out, not from the
   code.

   <details>
   <summary>What you should have noticed</summary>

   Sooner or later your hand-computed value and the code's output
   disagree — and that disagreement is what a real test looks like. It
   may not happen on the first function you try; a test whose expected
   value came from your head is worth keeping either way, because it
   can fail in the future. A test copied from the output cannot.

   </details>

## Common mistakes

- Asking for twenty tests at once, so you cannot tell which one matters
  or why any of them passed.
- Reading "all tests passed" as "the code is correct." It means only
  the cases you chose passed.
- Letting the AI copy the expected value from the code's own output, so
  the test can never disagree with the code.
- Changing the function and leaving the old test — then trusting a pass
  that is testing behavior you no longer have.
- Testing only the happy path (the normal, expected input) and never
  the edges, where important bugs often hide.

## Check yourself

- I can ask for one test, run it, and read the pass or fail result.
- I test a normal input and at least one edge case, not just the happy
  path.
- I can write a test that fails first, then keep it after the fix.
- I can explain why a passing test is not proof the code is correct.
- I can spot a test that only repeats the code and cannot fail.
- I can trace an important test back to a requirement and prove it fails
  when that behavior is broken.

## Related

- [Verify everything](handbook/practice/verify-everything.md) — the full
  verification ladder; testing is step 8, "make it prove itself."
- [Using AI in code review](skills/ai-assisted-code-review.md) — the
  other half of checking work: review finds suspects, tests convict.
- [Plan before you build](skills/plan-before-you-build.md) — deciding
  what a function should do before you ask AI to test whether it does.
- [Evaluating AI outputs](skills/evaluating-ai-outputs.md) — where this
  skill goes when one exact answer is not enough: rubrics for
  open-ended output, pass rates across repeated runs, and grading the
  grader.
- [Build a tiny eval](tutorials/projects/build-a-tiny-eval.md) — the
  hands-on lab that exercises this skill, scaling one test into a whole
  suite with graders and repeated trials.
- [Add a basic CI check](tutorials/share/add-a-basic-ci-check.md) — make a
  machine run these tests on every change, and learn what green does not prove.

## Teaching source

This lesson adapts the test-first and reflection habits in CMU's public
[Software Testing](https://ai-developer-tools.github.io/assets/pdfs/17-software-testing.pdf),
[TDD and CI](https://ai-developer-tools.github.io/assets/pdfs/18-tdd-and-ci.pdf),
and [testing discussion](https://ai-developer-tools.github.io/assets/pdfs/19-testing-discussion.pdf)
materials. The bill-splitting example and wording here are the hub's own.
