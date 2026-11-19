---
title: Learn with AI, not through it
sidebar_position: 3
description: How to use AI so the skills end up in your head, not just in your chat history — habits, drills, and a self-check.
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides, careers]
---

Use AI to explain something, then check what you can predict, change or
explain yourself. Finishing an exercise and understanding it are different
outcomes; a small independent check helps you tell them apart.

You can use dictation, a screen reader, switch input or other access tools
throughout. Choose a way to show your understanding that works for you:
words, a diagram, a selected answer with a reason, or a working change.

Start with the [worked example](#worked-example), or use the habits below
with a small task you already have.

## The core moves

- **Predict before asking.** Choose one small question and record what you
  expect. A wrong prediction gives you something specific to investigate.
- **Choose the amount of help.** Ask for one hint or one concept first. If
  you need a complete example, use it, then explain or change one part.
- **Ask why, then check.** A clear explanation can still be incorrect. Use
  a test, the running page or the course's reference answer to check it.
- **Use your usual input method.** Retyping is optional. You can paste code,
  dictate, or use another accessible editor; pause to inspect what it does.
- **Hide the answer for a small variation.** Keep your access tools and
  references for syntax. Change an input or requirement without reading the
  generated solution, then compare your prediction with the result.
- **Keep one useful note.** Record the concept you can now explain and the
  next thing to check. A note, audio recording or diagram is enough.
- **Use permitted practice material.** Follow your course's AI rules, and
  keep private or graded work out of a public chat.

## Worked example

<figure className="learning-cycle">
  <ol role="list">
    <li><strong>Predict</strong><span>What should happen?</span></li>
    <li><strong>Choose support</strong><span>A hint, example or your usual tools.</span></li>
    <li><strong>Check</strong><span>Compare with a test or reference.</span></li>
    <li><strong>Try a new case</strong><span>Change one input or requirement.</span></li>
  </ol>
  <figcaption>Repeat with a smaller question or different support when you get stuck.</figcaption>
</figure>

You do not need a current course or an AI account for this practice. Open the
[complete debugging example](./prompting-and-context.md#worked-example),
which includes a short function, its actual result and three checks. Keep
its optional answer closed at first; reading and tracing it needs no Python
installation.

1. **Predict:** which line should change the running total? What result
   should the function produce for the list `[3, 5, 2]`?
2. **Choose a hint:** if you have a chat tool, ask a conceptual question
   instead of requesting the finished function:

   ```text
   I'm learning Python variables. Explain the difference between calculating
   x + 1 and storing a new value in x, using a small example. Then ask me one
   question about the difference and wait for my answer.
   ```

   You can also read the example's explanation without using a chat.
3. **Check:** explain which line you would change, then inspect the supplied
   fix and its three checks. If you can run Python, run them too. Compare
   the behavior with your prediction.
4. **Transfer:** hide the fix. Predict the corrected function's result for
   `[4, 1]`, then trace or run that case. Explain why the empty list still
   returns zero.

<details>
<summary>Check the new case</summary>

The corrected function returns `5` for `[4, 1]`: its total starts at zero,
then stores four, then five. For an empty list, the loop has no items and
returns the starting zero. Knowing this one answer is a starting check;
try another input to see whether you can apply the idea again.

</details>

Prefer a web page? Use the
[first-conversation example](tutorials/first-steps/your-first-conversation-with-an-ai.md#if-you-cannot-register-for-anything-today)
and predict the background after pressing its Change color button twice.

## Practice

1. **Pick one bounded task.** Use the worked example above or a small,
   permitted exercise. Record your approach before looking at an answer.

   <details>
   <summary>What you should have noticed</summary>

   Name one difference between your approach and the example. Check which
   approach works for a new input; the difference is a question to study.

   </details>
2. **Make one change with the solution hidden.** Use your normal editor and
   access tools. On a phone, the
   [limited-device route](start-here/paths/limited-device.md#phone-lane)
   explains browser previews and keeping a working copy.

   <details>
   <summary>If you get stuck</summary>

   Look up one detail or request a smaller explanation, then try that part
   again. Difficulty does not diagnose your ability; it helps you choose
   the next example or kind of support.

   </details>
3. **Return later with a different case.** Ask for one practice question,
   or choose one from your course. Answer in a format that works for you
   before comparing with a checked answer.

   <details>
   <summary>What this checks</summary>

   A new case helps distinguish applying an idea from recognizing the
   example you just read. Keep the question small enough to check.

   </details>

## Common mistakes

- Accepting the assistant's own confidence as the check on its answer.
- Finishing many exercises without checking what you can change or explain.
- Treating copying, typing speed or speaking aloud as a measure of understanding.
- Assuming that a helpful learning mode always gives correct feedback.
- Continuing with an example that needs a smaller explanation or a different
  accessible format. Change the support before increasing the task.

## Check yourself

- I can state the small question I am trying to understand.
- I make a prediction before comparing with the answer.
- I can explain or demonstrate one change using my usual access tools.
- I check a new case against a test, reference or observed result.
- I know what I still need help with.

<details>
<summary>What evidence supports this approach?</summary>

The [learning research overview](handbook/understand/what-the-research-says.md#learning-outcomes-novices-gain-speed-and-can-lose-understanding)
reports mixed outcomes across settings. In
[How AI Impacts Skill Formation](learn/research-evidence/ai-skill-formation.md),
AI access reduced immediate quiz performance in one experiment, while engaged
interaction patterns were associated with stronger scores. Those patterns
were observed, not randomly assigned. They support trying and checking a
learning routine; they do not guarantee that one habit works for everyone.

</details>

## Related

- [Verify everything](handbook/practice/verify-everything.md) — check the code
  and the claims behind it.
- [Courses](learn/courses/index.md) — find structured practice.
- [Am I ready for the next step?](start-here/am-i-ready.md) — use a small
  can-do checkpoint.
- [Accessible AI coding](learn/collections/accessible-ai-coding.md) — find
  input, reading and pacing support.
- [ChatGPT](tools/chat-assistants/chatgpt.md#good-to-know) — use Study mode
  with its account, privacy and accuracy limits in view.
