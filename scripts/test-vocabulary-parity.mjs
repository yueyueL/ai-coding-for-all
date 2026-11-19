// CHECK — two closed vocabularies in scripts/validate-landscape.mjs agree with
// the places a reader actually sees them.
//
//   SKILLS  == the competence pages, docs/skills/*.md (index excluded)
//   TRACKS ∪ {unclassified} == the keys of TRACK_LABELS in
//             src/lib/trackLabels.ts (moved there from
//             src/components/ShelfLandscape on 2026-09-29, which imports it;
//             a second copy anywhere under src/ fails below)
//
// WHY A TEST AND NOT THE VALIDATOR. The validator's job is the data: is this
// row's skill in the set. Whether the set itself matches the site is a
// property of the code, and it changes when a page is added or a label is
// written, not when a row is. Until 2026-09-18 nothing checked it at all: the
// SKILLS message claimed "is not a page under docs/skills/" while the check
// read a hand-kept list, and the TRACKS comment said the two lists "must stay
// in sync" with no line of code making them. A key with no label renders as a
// raw slug; a page with no SKILLS entry can never be tagged.
//
// Both sets are parsed from source text, because neither file can be imported
// here (the validator runs on import; the labels are TypeScript). A parse that
// found nothing would make two empty sets "equal", so each parse must also
// find a plausible number of keys, and the comparator is shown catching a
// planted difference before its verdict on the real files is trusted.
//
//   node scripts/test-vocabulary-parity.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = path.join(import.meta.dirname, '..');
const validatorSource = fs.readFileSync(
  path.join(projectRoot, 'scripts', 'validate-landscape.mjs'),
  'utf8',
);
const trackLabelsSource = fs.readFileSync(
  path.join(projectRoot, 'src', 'lib', 'trackLabels.ts'),
  'utf8',
);

/** Line comments out, so an apostrophe in "someone else's event" or a quoted
 * example in a comment is never read as a key. */
function withoutLineComments(text) {
  return text
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/, ''))
    .join('\n');
}

/** The string members of `const NAME = new Set([...]);`. */
function setMembers(source, name) {
  const block = source.match(new RegExp(`const ${name} = new Set\\(\\[([\\s\\S]*?)\\]\\);`));
  assert.ok(block, `${name} = new Set([...]) not found in scripts/validate-landscape.mjs — the parse is broken, not the data`);
  return new Set(
    [...withoutLineComments(block[1]).matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]),
  );
}

/** The keys of `const TRACK_LABELS: Record<string, string> = {...};`, quoted
 * ('agent-frameworks') or bare (unclassified). */
function objectKeys(source, name) {
  const block = source.match(new RegExp(`const ${name}[^=]*=\\s*\\{([\\s\\S]*?)\\n\\};`));
  assert.ok(block, `${name} = {...} not found in src/lib/trackLabels.ts — the parse is broken, not the data`);
  return new Set(
    [...withoutLineComments(block[1]).matchAll(/^\s*(?:'([a-z0-9-]+)'|([a-z][a-z0-9]*))\s*:/gm)].map(
      (match) => match[1] ?? match[2],
    ),
  );
}

function difference(a, b) {
  return [...a].filter((key) => !b.has(key)).sort();
}

/** Both directions, named, so a failure says which file to edit. */
function parityProblems(left, leftName, right, rightName) {
  const problems = [];
  const missing = difference(left, right);
  const extra = difference(right, left);
  if (missing.length) problems.push(`in ${leftName} but not ${rightName}: ${missing.join(', ')}`);
  if (extra.length) problems.push(`in ${rightName} but not ${leftName}: ${extra.join(', ')}`);
  return problems;
}

// ---- the parses find what is there ----
const skills = setMembers(validatorSource, 'SKILLS');
const tracks = setMembers(validatorSource, 'TRACKS');
const trackLabels = objectKeys(trackLabelsSource, 'TRACK_LABELS');
const skillPages = new Set(
  fs
    .readdirSync(path.join(projectRoot, 'docs', 'skills'))
    .filter((file) => /\.mdx?$/.test(file) && !file.startsWith('index.'))
    .map((file) => file.replace(/\.mdx?$/, '')),
);
assert.ok(skills.size >= 10, `only ${skills.size} SKILLS parsed — expected the thirteen competences`);
assert.ok(skillPages.size >= 10, `only ${skillPages.size} pages found under docs/skills/`);
assert.ok(tracks.size >= 100, `only ${tracks.size} TRACKS parsed — expected over two hundred`);
assert.ok(trackLabels.size >= 100, `only ${trackLabels.size} TRACK_LABELS keys parsed — expected over two hundred`);
assert.ok(trackLabels.has('unclassified'), 'the bare `unclassified` key was not parsed from TRACK_LABELS');

// ---- the comparator catches a planted difference, in both directions ----
{
  const planted = new Set([...skills, 'made-up-skill']);
  const problems = parityProblems(planted, 'SKILLS', skillPages, 'docs/skills/');
  assert.ok(
    problems.some((line) => line.includes('made-up-skill')),
    'a SKILLS key with no page must be reported',
  );
  const dropped = new Set([...trackLabels].filter((key) => key !== 'agent-frameworks'));
  const trackProblems = parityProblems(new Set([...tracks, 'unclassified']), 'TRACKS', dropped, 'TRACK_LABELS');
  assert.ok(
    trackProblems.some((line) => line.includes('agent-frameworks')),
    'a TRACKS key with no label must be reported',
  );
}

// ---- one copy of the labels ----
// The labels were a private const in ShelfLandscape until 2026-09-29. A page
// that needs them imports src/lib/trackLabels.ts; a second definition would be
// a copy that drifts, so any other file under src/ defining TRACK_LABELS fails.
{
  const walk = (dir) =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return /\.(?:[cm]?js|tsx?)$/.test(entry.name) ? [full] : [];
    });
  const definers = walk(path.join(projectRoot, 'src'))
    .filter((file) => /\bconst\s+TRACK_LABELS\b/.test(fs.readFileSync(file, 'utf8')))
    .map((file) => path.relative(projectRoot, file).split(path.sep).join('/'));
  assert.deepEqual(definers, ['src/lib/trackLabels.ts'], `TRACK_LABELS is defined in ${definers.join(', ')} — import it from src/lib/trackLabels.ts instead`);
  const shelf = fs.readFileSync(path.join(projectRoot, 'src', 'components', 'ShelfLandscape', 'index.tsx'), 'utf8');
  assert.match(shelf, /import \{TRACK_LABELS\} from '@site\/src\/lib\/trackLabels';/, 'ShelfLandscape no longer imports TRACK_LABELS from src/lib/trackLabels.ts');
}

// ---- the real files ----
const failures = [
  ...parityProblems(skills, 'SKILLS (scripts/validate-landscape.mjs)', skillPages, 'docs/skills/*.md'),
  ...parityProblems(
    new Set([...tracks, 'unclassified']),
    'TRACKS ∪ {unclassified} (scripts/validate-landscape.mjs)',
    trackLabels,
    'TRACK_LABELS (src/lib/trackLabels.ts)',
  ),
];
if (failures.length > 0) {
  console.error('Vocabulary parity failed:');
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error(
    'A skill needs both a page and a SKILLS entry; a track needs both a TRACKS entry and a label.',
  );
  process.exit(1);
}
console.log(
  `Vocabulary parity passed: ${skills.size} skills match docs/skills/, ${tracks.size} tracks (+ unclassified) match TRACK_LABELS.`,
);
