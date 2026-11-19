---
title: Collaborating with AI and humans
sidebar_position: 17
description: "The handoff discipline: explain before you ship, disclose AI use plainly, review a teammate's AI-assisted work, handle two agents touching one file, and ask for help well."
level: newcomer
language: English
cost: free
tags: [newcomer, free, guides]
---

An assistant can produce more code in one evening than your group can
read in a week. That is the whole shape of collaboration now: the
bottleneck moved from writing to *understanding*, and understanding is
the thing a team actually shares. This skill is the handoff discipline —
what you owe the people who have to read, question, merge, and later fix
your work, whether that is three classmates on a course project or a
maintainer you have never met.

## The core moves

- **Ship nothing you cannot explain out loud.** Before you ask anyone to
  look at a change, close the chat and say it back in your own words:
  what it does, why this shape and not another, what you checked. If a
  sentence comes out fuzzy, that is the code to go and read —
  [when you don't understand the code](handbook/practice/when-you-dont-understand-the-code.md)
  is the way through. "The AI wrote it" is not something a teammate can
  build on.
- **Keep one change to one decision.** A branch that fixes a bug,
  renames four files, and reformats the stylesheet cannot be reviewed;
  it can only be approved or refused whole. Split it, and each half
  gets a title, a reason, and a way to check it.
- **Write the [pull request](start-here/glossary.md#pull-request-pr) for a
  person, not for the log.** A reviewer needs the why, the what, how you
  verified it, and what you left alone. Give them that and the review
  takes ten minutes; withhold it and they reconstruct it from the
  [diff](start-here/glossary.md#diff), badly.
- **Say where the AI helped, in one plain line.** Not a confession and
  not a boast — a fact about provenance, the way you would name a
  library you used. One line in the pull request or the README is
  usually enough:
  [whose code is it?](handbook/practice/whose-code-is-it-licensing-and-attribution.md)
  covers what to write and why. Then follow whatever policy actually
  applies to you — the project's CONTRIBUTING file, your employer's
  rules, your course's rules.
- **Review the work, not the tool.** When a teammate's change looks
  AI-assisted, the useful question is never "did you use AI?" It is
  "walk me through this part" and "what did you check?" — questions you
  would ask about any code. Review at the same depth either way. The
  risk was never that a machine wrote it; the risk is that nobody read
  it.
- **Ask for help before you burn a day.** A question a teammate can
  answer without asking you three things back is a gift to both of you,
  and it is a trainable skill:
  [asking good technical questions](skills/asking-good-technical-questions.md).
  The same message works in a group chat, in an issue, and in a prompt.
- **Pair with the assistant in the room, not instead of the room.** Two
  people, one screen, the assistant as a third voice you both read
  before anything is accepted — that works, and it spreads
  understanding as you go. Two people silently accepting suggestions in
  separate windows does not. Whoever accepts a suggestion owns it.
- **Leave the decision where the team can find it.** A chat transcript
  is not documentation: it is private, unsearchable by everyone else,
  and mostly noise. When a change alters how the project works, the
  README, the issue, or a short note in the repo has to say so.

## When two agents touch the same files

This is the collision your group will actually hit, and it is new. Two
teammates each spend an evening with an assistant. Neither writes much
by hand, so neither is slowed down by the size of what they produce.
Both agents decide the tidiest fix involves the same shared file — a
helper module, the styles, the schema. By morning you have two large
diffs, in the same places, that nobody has read.

The old advice ("communicate, pull often") is still right and is no
longer sufficient, because the volume changed while the coordination did
not. Three things help:

- **Claim the file before the evening, not after.** A one-line message —
  "I'm taking the auth module tonight" — costs nothing and is the entire
  fix for most of these. Agents do not negotiate; people do.
- **Give the agent a boundary, not just a goal.** "Change only files
  under `payments/`" is a constraint you can state up front and check
  afterwards, and it converts a shared-file collision into two separate
  reviews.
- **Resolve conflicts yourself, at the smallest possible size.** A merge
  conflict is two people's *intentions* disagreeing, and neither agent
  knows what either of you meant. Rebase or merge early and often, so
  the conflict you resolve is ten lines while you still remember why you
  wrote them — [git and version control](skills/git-and-version-control.md)
  is the mechanics.

If it has already happened: do not ask an assistant to merge the two.
Pick the smaller change, land it alone, and re-run the other task
against the updated code. Regenerating is usually cheaper than
reconciling, and it is always more honest than approving a resolution
nobody understands.

## A pull-request body a reviewer can use

```text
Why this change:
What changed:
What I deliberately did not touch:
How I verified it (commands run, tests, what I clicked):
What I am unsure about:
AI assistance: one line - what it drafted, what I checked
One question for the reviewer:
```

The last line does more work than all the others. "Thoughts?" gets you
silence. "I wasn't sure whether this belongs in the shared helper or
stays local — which fits the project?" gets you an answer, and often a
better change.

## Worked example

Four students, one course project, one shared repository. Two days
before the deadline a teammate opens a pull request titled
"improvements": nine hundred changed lines, an agent's summary pasted in
as the description, touching the login screen, the database file, and
the styling. It might be excellent work. Nobody can tell, and nobody has
time to find out, so it sits there until the deadline forces someone to
approve it unread.

The reviewable version of the same evening is three pull requests. The
first fixes the login bug — about twenty lines, with the steps to
reproduce it and the steps to check the fix. The second updates the
README, alone, because documentation changes are easy to review and easy
to lose inside a big diff. The third, the styling rewrite the agent
produced, never opens at all: the author read the diff, could not
explain half of it, and turned it into a question in the group chat
instead — "the assistant wants to restructure our CSS, here is what it
proposes, do we want that two days out?" The group settles that in four
minutes.

Same person, same assistant, the same amount of generated code. The only
difference is that the second version can be handed to someone else.

## Practice

1. Take a change you already pushed and write the pull-request body for
   it after the fact. Before you start, guess which line will be
   hardest.

   <details>
   <summary>What you should have noticed</summary>

   There is usually one line you cannot fill in honestly — often "how I
   verified it" — and that is the line your reviewer was quietly
   guessing at. If you filled every line without strain, you were
   already working the way this page is trying to teach.

   </details>
2. Explain your most recent AI-assisted change out loud, with the chat
   closed, to a classmate or to an empty room.

   <details>
   <summary>What you should have noticed</summary>

   The exact sentence where you slow down marks the exact code you have
   not actually read.

   </details>
3. On a teammate's pull request — or one of your own from last month —
   write one specific question instead of approving.

   <details>
   <summary>What you should have noticed</summary>

   A specific question produces a real answer and often a real fix,
   while "looks good to me" ends the conversation without adding
   anything to it.

   </details>
4. Split one mixed branch into two coherent ones.

   <details>
   <summary>What you should have noticed</summary>

   Each half acquires an obvious title and an obvious test story; what
   made the original hard to review was never its size.

   </details>

## Common mistakes

- Treating the chat transcript as the project's documentation. No
  teammate can read it, and in three weeks neither can you.
- Pasting the assistant's summary as the description without checking it
  against the diff. It describes intent; a reviewer needs what the code
  actually does.
- Hiding AI involvement where it genuinely matters — a graded
  assignment, a project whose CONTRIBUTING file sets a policy, work code.
- Offering AI involvement as an excuse. Disclosure is about provenance;
  it does not transfer responsibility for something you merged.
- Accepting every review comment just to end the conversation — or
  having the assistant argue back on your behalf.
- Letting an AI resolve a merge conflict you do not understand. You are
  choosing between two people's intentions, and only you know them.

## Check yourself

- I can explain any change I ask someone to review, without opening the
  chat.
- Each of my branches carries one decision.
- My pull requests say how I verified the change and what I did not
  check.
- I disclose AI assistance plainly, and I follow the policy of the
  project or course I am in.
- I review a teammate's work at the same depth whether or not an AI
  helped write it.
- I say which files I am working on before I set an agent loose on
  them, and I resolve merge conflicts myself.
- When I am stuck, I ask a question someone can answer without a
  round trip.
- A teammate could continue my work without reading my chat history.

## Related

- [Asking good technical questions](skills/asking-good-technical-questions.md)
  — the message format that works on teammates, maintainers, and AI
  tools alike.
- [Whose code is it? Licensing and attribution](handbook/practice/whose-code-is-it-licensing-and-attribution.md)
  — what honest disclosure looks like in a README and a pull request.
- [Using AI in code review](skills/ai-assisted-code-review.md) — where an
  AI reviewer helps a team and where it misleads one.
- [Git & version control](skills/git-and-version-control.md) — branches,
  diffs, and the undo that makes small pull requests cheap.
- [Your first open-source contribution](tutorials/share/your-first-open-source-contribution.md)
  — this skill exercised for real, with a stranger as the reviewer.
- [Open a pull request](tutorials/share/open-a-pull-request.md) — the same
  review loop on your own repository first, before the one with a stranger
  in it.
- [Mentored open-source programmes](opportunities/fellowships-mentorships/index.md#shelf-group-fellowships-mentorships-oss-mentoring)
  — this skill under someone else's deadline: you contribute to a real
  project with a mentor assigned to you, and every handoff is read by
  people who were not in your chat.
