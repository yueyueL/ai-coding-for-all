---
title: Automate a boring file task safely
sidebar_position: 5
description: Build and verify a small Python batch renamer with AI help—dry-run first, limited to a marked practice folder, collision-safe, and tested before it can touch a file.
level: newcomer
language: English
cost: free
tutorial_status: experimental
tags: [newcomer, free, guides, prompting]
---

> **Status: experimental.** The reference script and its five tests run on
> macOS with Python 3.12, including dry-run, collision, Unicode filename, and
> repeat-run checks. A maintainer has not yet walked the complete tutorial on
> Windows and Linux. Stay inside the generated practice folder and
> [report a mismatch](/docs/help/report-a-problem#where-to-send-it).

**Result:** a small Python tool that previews clearer filenames, refuses
collisions, and renames only after you add `--apply` · **Time:** 60–90 minutes
· **Device:** a computer with Python 3.10 or newer · **Cost:** free; no paid
packages or API · **Account:** any AI chat or coding assistant
you can already use; the complete no-AI reference route is included

Most first projects on this site make a web page. Useful software is wider than
the web. A ten-line task you repeat every Friday—cleaning filenames, checking a
spreadsheet, sorting notes—can be a better first automation project than
another demo app.

The risk is also different. A broken page looks wrong; a careless file script
can overwrite real work. So the lesson is not “ask AI to rename my Downloads
folder.” It is:

```text
scope one copied folder → plan without writing → reject collisions
→ inspect the dry run → apply deliberately → prove the second run is harmless
```

## What you need

- Python 3.10 or newer. In a
  [terminal](start-here/glossary.md#terminal-command-line), try
  `python3 --version`. On Windows,
  try `py --version`, then replace `python3` with `py` below.
- A plain-text editor, or a coding agent working only in the practice folder.
- An AI assistant for the main route. If you cannot use one, copy the
  [tested reference script](pathname:///examples/safe-batch-renamer/safe_rename.py)
  and do every prediction, test, and review yourself.
- No real documents. The tutorial generates fake files with harmless text.

If folders and terminal commands are new, first do
[run and change a small program](tutorials/basics/run-and-change-a-small-program.md).
If you use an agent, keep it in normal approval mode or plan/read-only mode
until step 5. Do not grant it access to your home folder or real Downloads
directory.

**Phase — bound the task before code**

## 1. Write the task card before asking for code

Copy this into `task-card.md`. Read it once. These boundaries are the product,
not decoration around the product.

```text
Goal:
Normalize visible filenames in one explicitly chosen folder:
lowercase the stem and replace runs of spaces or punctuation with hyphens.
Preserve non-Latin letters and lowercase the final extension.

Scope:
Only direct child files inside a folder containing a .safe-renamer marker.

Must not:
- recurse into subfolders;
- touch hidden files or symbolic links;
- delete files, change contents, or move anything outside that folder;
- overwrite an existing name;
- install a package;
- rename anything unless I pass --apply.

Done when:
- the default command prints a plan and changes nothing;
- two sources that would produce one target stop the whole plan;
- --apply preserves file contents;
- a second run reports "No changes needed";
- automated tests prove those cases.
```

This is a useful agent prompt because it names the goal, context, boundaries,
and observable finish. “Clean these filenames” names only a wish.

## 2. Generate a disposable world

Create an empty folder named `safe-renamer-project`. Inside it, save this as
`make_practice_files.py`:

```python
from pathlib import Path

folder = Path("practice-files")
folder.mkdir()  # refuse to reuse or overwrite an existing folder
(folder / ".safe-renamer").write_text("practice folder\n", encoding="utf-8")

for name in [
    "Meeting Notes.TXT",
    "Trip Photo 01.JPG",
    "résumé FINAL.PDF",
    "旅行 写真.JPG",
    "already-clean.txt",
    ".private.txt",
]:
    (folder / name).write_text(f"contents of {name}\n", encoding="utf-8")

print("Created practice-files with six fake files and one safety marker.")
```

Open a terminal in `safe-renamer-project`, then run:

```bash
python3 make_practice_files.py
```

**You should see:** the creation message. Open
`practice-files` in your file browser. You should see five ordinary files;
`.private.txt` and `.safe-renamer` may be hidden by your operating system.
Running the generator again refuses with `FileExistsError` rather than
replacing anything already in that folder. Recreate this disposable world only
after you deliberately remove or rename the old `practice-files` folder.

Why the marker? A folder path is easy to mistype. Requiring a deliberately
created marker gives the program a second, independent reason to believe it is
inside a practice copy. The marker is not a universal security system; it is a
small blast-radius guard.

## 3. Ask for the mechanism, not the implementation

Give the AI `task-card.md`, then ask:

```text
Do not write code yet. Turn this task card into a five-part data flow:
input, pure filename transformation, complete-plan validation, preview,
and explicit apply. Name three ways a batch renamer could lose data and
which boundary prevents each one. Keep the answer under 250 words.
```

Before reading the answer, predict the five pieces. A sound plan should
separate:

1. turning one name into another, without touching the disk;
2. reading only eligible files;
3. checking the *whole* proposed plan for collisions;
4. printing that plan without changing anything;
5. applying an already-checked plan only when explicitly requested.

Reject a plan that renames each file as soon as it sees it. If the seventh file
collides, the first six would already have changed. Planning the complete batch
before the first write is the important mechanism.

**Phase — build inside the boundary**

## 4. Give the AI a bounded implementation prompt

Use a chat assistant to produce files you paste, or a coding agent that can edit
this practice project. Give it:

```text
Goal:
Implement task-card.md as safe_rename.py and test_safe_rename.py.

Context:
The generated practice-files folder is test data. Use only Python's
standard library. Use pathlib for paths and unittest with
tempfile.TemporaryDirectory for tests.

Constraints:
Follow every "Must not" rule. Dry-run is the default; --apply is the
only write gate. Compare proposed names case-insensitively so a plan
that is safe on Linux does not collide on Windows. Preserve Unicode
letters. Do not run --apply. Do not edit practice-files.

Done when:
Tests cover normalization, the required marker, dry-run changing
nothing, collision aborting before any rename, preserved contents,
and a harmless second run. Run the tests and report their exact output.
```

If it wants a third-party “slugify” package, reject that plan. Python already
has the small string and path operations this task needs; a dependency would
add supply-chain and setup risk without teaching a new mechanism.

If you have no AI assistant, copy the
[reference implementation](pathname:///examples/safe-batch-renamer/safe_rename.py)
and
[reference tests](pathname:///examples/safe-batch-renamer/test_safe_rename.py)
into the project. Your job is still to trace, challenge, and test them—not to
trust them because this page supplied them.

## 5. Run the tests independently

Do not accept a screenshot or the assistant's “all tests pass.” In your own
terminal, run:

```bash
python3 test_safe_rename.py -v
```

The reference suite reports five passing tests. Read their names. A test named
`test_dry_run_changes_nothing` is stronger evidence than a generic green dot
because it tells you which promise was exercised.

If your generated suite omits one of the six test behaviors named in the
implementation prompt, add that case before continuing. You can compare it
with the reference suite, but do not replace a failing expectation merely to
get green output.

**Phase — challenge the write path**

## 6. Inspect the dry run

Run the tool without its write flag:

```bash
python3 safe_rename.py practice-files
```

The order may differ, but you should see these four proposals:

```text
WOULD RENAME: 'Meeting Notes.TXT' -> 'meeting-notes.txt'
WOULD RENAME: 'résumé FINAL.PDF' -> 'résumé-final.pdf'
WOULD RENAME: 'Trip Photo 01.JPG' -> 'trip-photo-01.jpg'
WOULD RENAME: '旅行 写真.JPG' -> '旅行-写真.jpg'
Dry run only. Check every line, then add --apply if it is right.
```

Confirm in the file browser that the old names still exist. Also notice what
is absent:

- `already-clean.txt` needs no change;
- `.private.txt` is hidden and therefore outside scope;
- `.safe-renamer` is a guard, not input.

A dry run is useful only if you actually read it. The words “dry run” do not
make a bad plan safe.

## 7. Prove a collision stops the entire batch

Inside `practice-files`, create one more text file named
`meeting_notes.txt`. Now two inputs would both become
`meeting-notes.txt`.

Run the dry command again. **You should see:**

```text
Error: Collision: 'Meeting Notes.TXT' and 'meeting_notes.txt'
would both become 'meeting-notes.txt'
```

The exact order of the two source names can differ. What matters is the exit:
no proposed plan is applied and both originals still exist.

Delete only the fake `meeting_notes.txt` collision file, then run the dry
command again. The four-line plan should return.

This check matters across operating systems. Python documents that a rename to
an existing file may replace it silently on Unix, while Windows normally
raises an error. The program therefore rejects the collision itself instead of
letting the operating system choose the safety policy.

## 8. Apply once, then prove repetition is harmless

Read the dry plan one final time. Because every file is synthetic, apply it:

```bash
python3 safe_rename.py practice-files --apply
```

**You should see:** lines beginning `RENAME`, followed by:

```text
Renamed 4 file(s).
```

Open one renamed file and confirm its text is unchanged. Then run the same
apply command a second time:

```text
No changes needed.
```

That property is called **idempotence**: after the desired state exists,
repeating the operation has no further effect. It makes retries less scary.
It does not mean every possible filesystem failure is solved.

**Phase — inspect and transfer the method**

## 9. Trace the code with the AI closed

Open `safe_rename.py` and find these five mechanisms:

| Mechanism | Question you must answer |
| --- | --- |
| `clean_stem` / `normalized_name` | Why can these be tested without creating a file? |
| marker check in `build_plan` | Which folder mistake does it stop? |
| `existing_by_name` and `planned_targets` | What two different collisions do they detect? |
| `--apply` with `store_true` | Why is writing opt-in rather than opt-out? |
| preflight in `apply_plan` | What could have changed between planning and applying? |

Now name the limitation: another process could alter the directory after the
preflight check, and an operating-system error partway through the rename could
leave a partially changed batch. This is a learning tool for copied, quiet
folders—not a transactional production file manager. A trustworthy project
names that boundary instead of hiding it.

## 10. Review the AI's work against the card

Ask the AI one final, narrow question:

```text
Review safe_rename.py against task-card.md. Report only:
1. a violated boundary,
2. an untested acceptance condition,
3. a platform-dependent filesystem behavior, or
4. "none found" with the exact tests you checked.
Do not edit anything.
```

Verify each finding in the code or official documentation. An AI review is a
second hypothesis, not a verdict. Keep one accepted or rejected finding in
your evidence note and say why.

## Make it your own without risking originals

For the next attempt, copy **three to five non-private files** into a new
folder, add a new `.safe-renamer` marker, and change one normalization rule.
For example, preserve uppercase extensions or prefix dates. Add the expected
name to a test first, watch it fail, then change the function.

Do not point this learning script at a real Downloads, work, school, cloud-sync,
or photo-library folder. A copy is not wasted effort; it is the reversible
environment that makes experimentation appropriate.

Keep this evidence:

```text
Task I wanted to automate:
Boundary I set before asking AI:
Dry-run plan I inspected:
Collision test result:
Test I saw fail, then pass:
AI suggestion I accepted or rejected:
Known limitation:
```

## If something goes wrong

- **`python3` is not found.** Try `py` on Windows. Otherwise use the official
  [Python downloads page](https://www.python.org/downloads/) and restart the
  terminal after installation.
- **The marker error appears.** Confirm `.safe-renamer` is inside the target
  folder, including the leading dot. Do not remove the marker check.
- **The collision remains after you removed the fake file.** Look for both
  spaces and underscores in similar names, including files hidden by your file
  browser. Run the tests before editing the collision logic.
- **The AI rewrites the task into a larger organizer.** Re-send the task card
  and say “implement only the named acceptance conditions; no recursion,
  categories, dates, GUI, packages, or deletion.”
- **Some files changed before the command failed.** Stop. Do not run another
  generated repair. Compare the folder with your disposable source or recreate
  it with `make_practice_files.py`; this is why originals were never in scope.
- **Still stuck?** Use [common setup problems](help/common-setup-problems.md)
  or write a small [technical question](skills/asking-good-technical-questions.md)
  with the command, complete relevant redacted error, Python version, and what
  changed.

## Reflect without AI

1. Which safety property came from the prompt, and which came from a test?
2. Why must collision checking happen before the first rename?
3. What observation justified adding `--apply`?
4. Which part can you now explain without reading the AI transcript?
5. What would have to change before you trusted this with important files?

<details>
  <summary>What a strong answer names</summary>

- **On prompt versus test** — A strong answer pairs one specific "Must not" line
  from `task-card.md` — the `--apply` gate, the `.safe-renamer` marker, no
  recursion — with the named test that actually held it, such as
  `test_dry_run_changes_nothing`, and says which card promise no test in your
  suite ever exercised. *Thin:* "Safety came from being careful," or crediting
  the prompt and the tests together without naming one card line or one test
    name.
- **On whole-batch planning** — A strong answer describes the state a
  file-by-file renamer leaves behind — the seventh file collides after the first
  six have already moved, with no plan on disk to reverse them — and adds that
  `Path.rename` can silently replace on Unix while Windows raises, so the
  program must reject the collision instead of letting the operating system pick
  the policy. *Thin:* "So files don't overwrite each other," which is true but
  never says why the check must precede the first write rather than accompany
  each one.
- **On the write gate** — A strong answer cites something you actually saw on
  screen — a line in the four-proposal dry run, `.private.txt` and
  `already-clean.txt` correctly absent from it, or the step 7 collision error
  arriving before any file moved — and says what would have been unrecoverable
  if writing had been the default. *Thin:* "So I don't rename things by
  accident," which restates what the flag does instead of naming the observation
  that earned it.
- **On what you actually own** — A strong answer picks one row from the step 9
  table — `clean_stem`, the marker check in `build_plan`, `existing_by_name`
  versus `planned_targets`, `store_true` on `--apply`, the preflight in
  `apply_plan` — walks it in your own words, and is honest about which of the
  other four you would still have to reread. *Thin:* "I understand the script
  now," a claim of comprehension with no function name attached to it.
- **On the trust boundary** — A strong answer names a specific gap this build
  leaves open — another process changing the directory between the preflight and
  the rename, an operating-system error partway through leaving a half-renamed
  batch, no saved mapping to reverse the renames, only one operating system
  tested — and states the concrete addition that would close the one you named.
  *Thin:* "More testing," or "once I trust it more," which reports a feeling
  rather than a failure mode.

</details>

## What you learned

You automated a filesystem task without granting an unbounded side effect.
The blast radius, pure transformation, whole-batch collision check, explicit
write gate, independent tests, and named failure boundary make the delegation
observable and reversible.

## Next step

Turn the evidence note into a
[project README](tutorials/share/write-a-project-readme.md), then use
[Automate the Boring Stuff](learn/media/automate-the-boring-stuff.md) to
choose a read-only CSV, spreadsheet, or PDF task for your next automation.
When you have three differently shaped projects, add this one under
“Automated a real task” in the
[three-project portfolio](tutorials/share/the-three-project-portfolio.md).

## Teaching and engineering sources

- Python's [`pathlib.Path.rename`](https://docs.python.org/3/library/pathlib.html#pathlib.Path.rename)
  documentation names the Unix/Windows overwrite difference that motivates
  collision checks before execution.
- Python's [`tempfile`](https://docs.python.org/3/library/tempfile.html#tempfile.TemporaryDirectory)
  and [`unittest`](https://docs.python.org/3/library/unittest.html) documentation
  support disposable, automatically cleaned test folders and executable tests
  without third-party packages.
- OpenAI's current
  [Codex best practices](https://learn.chatgpt.com/guides/best-practices)
  recommend explicit goals, context, constraints, completion criteria, testing,
  and review.
- Anthropic's current
  [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
  similarly emphasize exploration, scoped implementation, permissions, and
  verifiable outcomes. Those are tool-agnostic engineering habits here.
