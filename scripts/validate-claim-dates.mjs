// CHECK 4 — `last_checked` may not outrun the prose it is supposed to date.
//
// docs/start-here/how-we-verify.md promises: "Every factual claim ... is traced
// to the provider's own page on a dated check." The front-matter field
// `last_checked` was validated for SHAPE — a real calendar date, not in the
// future — and never against the dated claims in the page it stamps. So a page
// could be re-stamped 2026-07-28 while every sentence on it still says "at our
// 2026-07-25 check", and the reader is told the whole page was verified on a
// day on which nothing on it was.
//
// This is the check that catches the Cerebras class of failure: a page stamped
// with today's date over a body whose own note records that the source
// returned no readable content.
//
// The assertion, per markdown file that has `last_checked`:
//
//   collect every date written as a VERIFICATION CLAIM in the rendered text —
//   "at our YYYY-MM-DD check" / "at our YYYY-MM-DD re-check", and any
//   YYYY-MM-DD inside a parenthetical such as "(checked YYYY-MM-DD)",
//   "(as of YYYY-MM-DD)", "(verified YYYY-MM-DD)", "(YYYY-MM-DD)" —
//   and fail when the NEWEST of them is older than front-matter last_checked.
//
// Scope is deliberately narrow. It reads the body plus the `access:` front
// matter field, which renders as visible prose; it ignores fenced and inline
// code (a sample dataset legitimately contains "2026-07-25"), and it ignores
// dates inside URLs (metr.org/blog/2026-07-10-... is a citation, not a check).
// A bare date in a sentence is NOT counted: deadlines, cohort dates and
// publication dates are all bare dates and none of them is a verification
// claim.
//
// GATING RATIONALE — and why this differs from `npm run freshness`.
// The freshness report is deliberately non-gating because it becomes true
// through time passing: a 90-day-old check ages into a warning with no one
// touching the repo. This check cannot do that. Both dates it compares are
// literals in the same file, so time passing moves neither. It can only go red
// when someone re-stamps a page without re-writing what the page claims — an
// authoring act, in the diff, attributable, and fixable in the same commit.
// It therefore GATES.

import fs from 'node:fs';
import path from 'node:path';
// The rule itself lives in scripts/lib/claim-dates.mjs, so the change-request
// planner asks it of a page before `apply` does.
import {claimDateProblem, claimDates} from './lib/claim-dates.mjs';

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');

const errors = [];

function walkMarkdownFiles(directory) {
  const files = [];
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(fullPath));
    } else if (/\.mdx?$/.test(item.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

const files = walkMarkdownFiles(docsRoot).sort();
let stamped = 0;
let withClaims = 0;
let claimInstances = 0;

for (const file of files) {
  const relative = path.relative(projectRoot, file);
  const source = fs.readFileSync(file, 'utf8');
  const page = claimDates(source);
  if (!page) {
    continue;
  }
  stamped += 1;
  if (page.dates.size === 0) {
    continue;
  }
  withClaims += 1;
  claimInstances += page.dates.size;

  const problem = claimDateProblem(relative, source);
  if (problem) {
    errors.push(problem);
  }
}

console.log(
  `claim dates — ${withClaims} of ${stamped} dated pages carry ${claimInstances} dated verification claim(s) in their prose`,
);

if (errors.length > 0) {
  console.error(
    `Claim-date validation failed with ${errors.length} error(s) — a page may not be stamped newer than anything it actually claims to have checked:`,
  );
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    'Claim-date validation passed: no page is stamped later than the newest dated check written on it.',
  );
}
