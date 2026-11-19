# Playbook: fix — a bug, a broken page or a failing check

For a reader's report, an issue, a red CI run, or something a check found. The goal is the smallest change that fixes the cause and that the checks can prove.

1. **Reproduce it first.** Find the check that fails, or write the smallest test that does:
   - a script test in `scripts/test-*.mjs`, wired into `npm run check` through `package.json`;
   - or a browser test in `tests/e2e/` (behaviour assertions only, no screenshot diffs; see the house rules at the top of `playwright.config.ts`).

   Make sure the new test fails before the fix. A fix without a failing test is a guess.
2. **Fix the source, not the symptom.** Pages derive from data. A wrong fact, price or date on a page is a content change made with a change request (the [verify playbook](verify.md)), not a code fix. Never fix anything in a generated file (`data/landscape.json`, `data/mention-index.json`, `src/data/*Counts*.json`).
3. **Change as little as you can.** Keep the existing design, wording and structure. Do not redesign, refactor, rename, reformat or add a dependency the bug does not need. Never weaken or delete a test to make it pass; if a test is wrong, say why in the pull request.
4. **Prove it.**
   - The new test passes.
   - `npm run check` passes (about 16 minutes; it deletes `build/` first).
   - For UI, routing, search or catalogue-structure changes, run the browser tests that cover them while you work (`CI=1 npx playwright test tests/e2e/<spec>.spec.ts` against a fresh `npm run build`), and the whole suite (`CI=1 npm run test:e2e`) before you call the branch ready.
5. **Report it** in the pull request: the symptom, the cause, the fix, and every command you ran with its result. Say plainly what you did not run.

## Failures that are not the code

- **A browser shard times out on "Install WebKit's system libraries".** The runner's Ubuntu mirror is slow. Re-run the failed jobs (`gh run rerun <run id> --failed`) instead of changing code. On a pull request's run, re-run freely; on a Deploy run on `main`, a successful re-run publishes the site, so ask the owner first.
- **A browser test fails on macOS but passed in CI.** Font metrics differ between macOS and the Linux runners. Check the last deploy run on `main` (`gh run list --workflow deploy.yml`) before chasing it.
- **The daily Deadlines job is red, or the Freshness step "Report stale entries and probe canonical URLs".** Read the run summary. Passed deadlines, stale verifications and due watch items are content going stale with time, not a regression: work them through the worklist (`npm run hub -- worklist --area verify`). The report's other sections (prose that contradicts a record's status, missing access details, a dead canonical URL, the Updates feed's cadence) are not worklist tasks: leave them for a person, or handle them when a person directs you.
- **Freshness's "Is the public site serving main?" is red.** A deploy did not publish: open the last Deploy run on `main`, find what stopped it, and tell the owner (re-running it publishes).
- **Freshness's "Prove the auditors can still fail" is red.** That is a code regression in an auditor script: fix it like any other bug.
- **Many browser tests time out locally, mostly on the Landscape pages.** The machine is busy. Re-run the failed ones alone (`CI=1 npx playwright test --last-failed --workers=2`) before you treat them as real.
- **A check you cannot explain.** Leave it failing and describe it. A person decides.

The build and the browser suite are heavy: on a laptop, run one full browser suite at a time.
