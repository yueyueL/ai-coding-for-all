# Landscape review records

These are dated editorial screening decisions, not canonical catalogue facts or
raw research imports. Change requests remain the only path to catalogue changes.
Historical reviews retain the ids and placements they examined; a later move or
rename must not rewrite the evidence of an earlier decision.

Each review directory contains a baseline inventory and one ledger per pillar.
Every baseline id needs an individual decision and reason. A record moved to
another pillar remains in its original reviewer's ledger; coverage is aggregated
by id and its current placement. Removed records retain their baseline identity.

Depth is stated separately from disposition:

- `catalogue`: the record's description, classification, costs, prerequisites,
  access, relationships and prominence were screened. This does not assert that
  the external pages were read again.
- `official-source`: the reviewer read the official sources listed with the
  date, assessed the material claims and recorded a reason. A successful fetch
  alone does not count as this review.
- `unresolved-source`: a page was blocked, contradicted another source, or did
  not settle a material question. State that question and keep it unresolved.

Decisions distinguish `keep-directory`, `keep-highlight`, `updated`,
`reclassified`, `retired`, `removed` and `needs-verification`. Changed decisions
mean changes in this round; an existing retirement is retained historical
information. `requestFiles` lists the applied requests for substantive changes.

Run `npm run hub -- review-coverage <YYYY-MM-DD> --write`, naming a round's
directory, to regenerate its progress report. `--check` refuses missing ids, duplicate decisions, unreviewed categories
and unsupported source-review declarations. It checks accountability and exact
coverage, not the correctness of an editorial judgment. Unresolved source cases
remain visible in the report even when screening coverage is complete.
Add `--check-sources` to require a deeper review attempt for every baseline or
current Featured/starting-point entry and the recent research additions. An
actual blocked or conflicting source can remain explicitly unresolved; an
unattempted priority record cannot quietly count as a completed source review.

## What this repository keeps from 2026-11-02

Only `2026-11-02/baseline.json` is kept, because
`tests/e2e/catalogue-transitions.spec.ts` reads it as a fixture. The round's
decision ledgers (`tools.json`, `resources.json`, `opportunities.json`) and the
change requests they cite predate this repository and are not included. As a
result, `npm run hub -- review-coverage 2026-11-02` reports the round as not
yet screened.
