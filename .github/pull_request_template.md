<!-- Small PRs get reviewed fastest — one entry is perfect.
     A content change made with a change request: replace this whole template
     with the `body` of the receipt that `npm run hub -- apply <request.json>
     --fetch --receipt receipt.json` wrote, plus one line with the exit code of
     the `npm run check` you ran before committing; commit the request itself
     as maintenance/requests/<id>.json. Exception: a request that removes
     personal data (an income, a health detail, a family member, an address)
     holds that data in its `expect`, and the receipt repeats it. Do not commit
     it or paste the receipt; describe the change yourself without repeating
     what was removed (AGENTS.md, step 5).
     A bug fix: say what was wrong, the cause, the fix, and the test that now
     proves it (maintenance/playbooks/fix.md). -->

## What changed and why

<!-- One or two sentences: which pages, and why the change fits the mission. -->

## Landscape impact

- **Landscape card(s) changed:** <!-- ids/permalinks, or "none" -->
- **Card path:** <!-- map-only / hub / n/a -->
- **Identity changed (id, name, homepage or shelf):** <!-- paste the added/removed/moved/renamed/idRenamed lines from `npm run landscape:diff`, or "none" -->
- **Left out or unsettled:** <!-- anything deliberately excluded, or a fact the official source did not settle, and why — or "none" -->

## Verification

- **Official source(s) checked per changed fact/link:** <!-- link(s), or "n/a — no external claim changed" -->
- **Date(s) checked:** <!-- YYYY-MM-DD, matching evidence/last_checked fields -->
- **Full gate command:** `npm run check`
- **Actual exit code:** <!-- number copied from the run immediately before this commit -->

- [ ] The full `npm run check` was run immediately before this commit, with no tracked edits afterward.
- [ ] Every new or changed fact has its own provider-controlled source and checked date — nothing from memory, and no quotation I did not fetch.
- [ ] `last_checked` moved only on entries whose cited pages were re-read that day.
- [ ] Typed landscape links were content-checked and their labels match the rendered destination.
- [ ] Any unsettled official fact is omitted or marked `unknown` where allowed, and the open question is written in this PR.
- [ ] If an id was renamed or a row removed: the old id is in `data/retired-ids.json` with `replacedBy`, and `npm run landscape:find -- <old id> --refs` was run BEFORE the change and every file it listed was updated.

## Accessibility

- [ ] All images have meaningful alt text (or empty `alt=""` if purely decorative).
- [ ] Heading levels are in order — no skipping from `##` to `####`, and no custom `{#id}`.
- [ ] Link text is descriptive — never "click here" or a bare URL.
- [ ] Text and UI colors have sufficient contrast (WCAG AA) in light and dark mode.
- [ ] Any audio or video has captions or a transcript.

## Scope

- [ ] Internal doc links are bare content-root paths (`skills/prompting-and-context.md`).
- [ ] No drive-by normalization: link style, heading style, and copy outside this change are untouched.
- [ ] A local explanatory page was added only when it adds useful context; a map-only card is sufficient for landscape coverage.
- [ ] If this publishes a hub-written tutorial: a maintainer walked it end to end on a real device, from a clean state.
