// A `checked` date that a script types for you is decoration, not evidence.
//
// Measured 2026-09-10: `crawl-country-opportunities.mjs` fetched every source
// and then stamped `checked: '2026-08-05'`, and
// `merge-people-candidates.mjs` rewrote the people file's own `checked` to
// '2026-09-07' on every run. Neither date had any relationship to when anything
// was read. 996 people carried 5 distinct check dates, one of them 83.8% of the
// file, and 411 rows carried a date predating the commit that created them.
//
// Fixtures are exempt and must be: a test asserting that a stale date is
// rejected has to contain a stale date. The exemption is by path, so it cannot
// be claimed by a script that writes to data/.
import fs from 'node:fs';
import path from 'node:path';

// Three holes, all found by an adversarial review of this gate on the day it
// shipped, each proven with a throwaway probe file rather than argued:
//   {checked: "2026-08-05"}   double quotes — not seen
//   {checked: `2026-08-05`}   a template literal — not seen
//   plugins/x.js              the directory was never walked
// The pass line said "no script assigns a hardcoded check date outside
// fixtures", which the check could not deliver. A gate whose success message
// promises more than it inspects is the failure mode this repo keeps meeting.
const ROOTS = ['scripts', 'plugins', 'src'];
const EXEMPT = /^scripts\/(test-|fixtures\/)/;
const LITERAL =
  /\b(checked|lastChecked|linksChecked|avatarChecked)\b\s*[:=]\s*['"`](\d{4}-\d{2}-\d{2})['"`]/g;

// The fourth hole, found by a completeness pass after three others were closed.
// Matching only at the assignment site misses one indirection, and a live file
// was using it: scripts/build-country-review-C001-v2.mjs held
// `const CHECKED = '2026-08-10';` and then stamped `checked: CHECKED` twice and
// printed it into evidence prose, writing all of it to a review shard that
// fed a (since deleted) validator — exactly what this gate exists to stop, passing
// green. So also flag a date literal bound to a name that is then used as a
// check date. Two names, not one regex: the binding and the use must both be
// present, or every date constant in a fixture-shaped script trips it.
const DATE_CONST = /\bconst\s+([A-Z_][A-Z0-9_]*)\s*=\s*['"`](\d{4}-\d{2}-\d{2})['"`]/g;
const CHECK_FIELD = /\b(checked|lastChecked|linksChecked|avatarChecked)\b\s*:\s*([A-Z_][A-Z0-9_]*)\b/g;

const failures = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(mjs|js|cjs)$/.test(entry.name)) continue;
    if (EXEMPT.test(full)) continue;
    const source = fs.readFileSync(full, 'utf8');
    for (const match of source.matchAll(LITERAL)) {
      const line = source.slice(0, match.index).split('\n').length;
      failures.push(`${full}:${line}: ${match[1]} is set to the literal '${match[2]}'`);
    }
    const bound = new Map();
    for (const match of source.matchAll(DATE_CONST)) {
      bound.set(match[1], {date: match[2], index: match.index});
    }
    for (const match of source.matchAll(CHECK_FIELD)) {
      const constant = bound.get(match[2]);
      if (!constant) continue;
      const line = source.slice(0, constant.index).split('\n').length;
      const useLine = source.slice(0, match.index).split('\n').length;
      failures.push(
        `${full}:${line}: ${match[2]} is the literal '${constant.date}' and is used as ${match[1]} on line ${useLine}`,
      );
    }
  }
};
for (const root of ROOTS) walk(root);

if (failures.length > 0) {
  console.error('Hardcoded check dates found. A date a script types for you is');
  console.error('decoration, not evidence — use the run date, or carry the date');
  console.error('forward from the row that was actually read:\n');
  for (const failure of failures) console.error(`  ${failure}`);
  console.error(
    `\n${failures.length} literal(s) across ${ROOTS.join(' and ')}. Fixtures` +
      ' under scripts/test-* and scripts/fixtures/ are exempt by path.',
  );
  process.exitCode = 1;
} else {
  console.log(
    `Date literals: no file under ${ROOTS.join(', ')} assigns a hardcoded ` +
      'check date — directly in single quotes, double quotes or a template ' +
      'literal, or through a named constant — outside scripts/test-* and ' +
      'scripts/fixtures/.',
  );
}
