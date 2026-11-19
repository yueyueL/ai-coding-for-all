// CHECK — the data behind the category-page blocks (src/lib/pageTemplates.ts):
// <StartHere>'s fact line and <OptionsCompare>'s table.
//
// Both blocks exist so that a fact printed beside a recommendation is the
// catalogue's, not a copy typed into prose. The ways that could quietly fail,
// each pinned below:
//
//   1. a mistyped id renders an empty card instead of stopping the build;
//   2. a missing fact renders blank, which on an eligibility column reads as
//      "no restriction";
//   3. the rows drift out of the order the editor named them in;
//   4. the default columns fill with facts only one entry carries, so most
//      cells say "Not recorded" and the table teaches nothing;
//   5. English — the page's language and nine rows in ten — is printed as if
//      it were news.
//
// It runs on fixtures AND on the real generated shelves, because a comparison
// that works on fixtures and produces one column on the actual fellowships
// shelf is useless. The generated modules exist after a build (or `start`).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  compareTable,
  costText,
  requireRow,
  startFacts,
} from '../src/lib/pageTemplates.ts';
import {ACCOUNT_TEXT} from '../src/lib/atlasNavigator.ts';

const LANGUAGES = {en: 'English', ko: 'Korean', es: 'Spanish'};

const shelf = {
  key: 'fixture',
  items: [
    {
      id: 'a',
      name: 'Alpha',
      cost: 'free',
      costNote: 'Free to read; the exercises need a paid API key.',
      level: 'newcomer',
      languageCodes: ['en', 'ko'],
      lastChecked: '2026-09-01',
      facts: [
        {kind: 'eligibility', value: 'Anyone 18+'},
        {kind: 'deadline', value: '2026-10-01'},
        {kind: 'license', value: 'MIT'},
      ],
    },
    {
      id: 'b',
      name: 'Beta',
      cost: 'paid',
      lastChecked: '2026-08-01',
      facts: [
        {kind: 'eligibility', value: 'Students'},
        {kind: 'commitment', value: '10 h a week'},
      ],
    },
    {id: 'c', name: 'Gamma', languageCodes: ['en']},
  ],
};

// 1. A wrong id stops the build, and says how to fix it.
assert.throws(
  () => requireRow('StartHere', [shelf], 'missing'),
  /StartHere: no entry "missing" on the shelf passed as data \(fixture\)/,
);
assert.equal(requireRow('StartHere', [shelf], 'b').row.name, 'Beta');

// The cost cell carries what the label means in practice.
assert.equal(costText(shelf.items[0]), 'Free — Free to read; the exercises need a paid API key.');
assert.equal(costText(shelf.items[1]), 'Paid');
assert.equal(costText(shelf.items[2]), null);

// 5. The start line prints a language only when it is not English.
assert.deepEqual(
  startFacts(shelf.items[0], LANGUAGES).map((fact) => [fact.key, fact.value]),
  [
    ['cost', 'Free — Free to read; the exercises need a paid API key.'],
    ['level', 'Newcomer'],
    ['language', 'Korean'],
    ['checked', '2026-09-01'],
  ],
);
assert.deepEqual(startFacts(shelf.items[2], LANGUAGES), []);

// 2 + 3. Missing values are null (rendered "Not recorded"), rows keep the
// editor's order, and cost comes first and the check date last.
const table = compareTable([shelf.items[1], shelf.items[0]]);
assert.deepEqual(
  table.columns.map((column) => column.key),
  ['cost', 'eligibility', 'checked'],
  'default columns: cost, what BOTH named entries record, checked',
);
assert.deepEqual(table.rows.map(({row}) => row.id), ['b', 'a']);
assert.deepEqual(table.rows[0].cells, ['Paid', 'Students', '2026-08-01']);

// 4. A column only one entry fills is not a default column — level and the
// deadline are Alpha's alone…
assert.ok(!table.columns.some((column) => ['level', 'deadline'].includes(column.key)));
// …but an editor may ask for one, and the other entry reads "Not recorded".
const asked = compareTable([shelf.items[0], shelf.items[1]], ['level', 'deadline']);
assert.deepEqual(asked.columns.map((column) => column.key), ['cost', 'level', 'deadline', 'checked']);
assert.deepEqual(asked.rows.map(({cells}) => cells[2]), ['2026-10-01', null]);
assert.deepEqual(asked.rows.map(({cells}) => cells[1]), ['Newcomer', null]);
// A key nobody knows stops the build rather than drawing an empty column.
assert.throws(() => compareTable([shelf.items[0]], ['price']), /unknown column "price"/);

// Tools compare on where they run; opportunities on account and intake —
// structured fields, drawn in the site's words.
const tools = compareTable([
  {id: 't1', name: 'T1', cost: 'free', deployment: 'local', inferenceLocation: 'your-choice'},
  {id: 't2', name: 'T2', cost: 'paid', deployment: 'hybrid', inferenceLocation: 'vendor-cloud'},
]);
assert.deepEqual(tools.columns.map((column) => column.label), ['Cost', 'Runs as', 'Model runs']);
assert.deepEqual(tools.rows[1].cells, ['Paid', 'Hosted or local', 'Vendor cloud']);
const programmes = compareTable([
  {id: 'p1', name: 'P1', cost: 'free', access: {account: 'application', status: 'deadline', deadline: '2026-10-01'}},
  {id: 'p2', name: 'P2', cost: 'free', access: {account: 'free', status: 'open'}, facts: [{kind: 'deadline', value: 'None'}]},
]);
assert.deepEqual(programmes.columns.map((column) => column.key), ['cost', 'account', 'intake', 'deadline']);
// …in the words the map's cards say them (2026-10-17): the cards' account
// words, and the Landscape's Availability filter and tile chips, which until
// then this table spelled "Registration or application", "Intake: Fixed
// deadline" and "Start anytime".
assert.deepEqual(programmes.columns.map((column) => column.label), ['Cost', 'Account', 'Availability', 'Deadline']);
assert.deepEqual(
  programmes.rows.map(({cells}) => cells.slice(1, 3)),
  [
    [ACCOUNT_TEXT.application, 'Has a deadline'],
    [ACCOUNT_TEXT.free, 'Open any time'],
  ],
);
assert.deepEqual(
  programmes.rows.map(({cells}) => cells[3]),
  ['2026-10-01', 'None'],
  'a deadline comes from the dated fact, or else from the access block',
);

// Against the real shelves, when a build has produced them.
const generated = path.join(import.meta.dirname, '..', '.docusaurus', 'materials-index', 'default');
const fellowships = path.join(generated, 'shelf-fellowships-mentorships.json');
if (fs.existsSync(fellowships)) {
  const data = JSON.parse(fs.readFileSync(fellowships, 'utf8'));
  const rich = data.items.filter((item) => (item.facts ?? []).length >= 4).slice(0, 3);
  assert.equal(rich.length, 3, 'the fellowships shelf should hold three entries with four or more facts');
  const real = compareTable(rich);
  const middle = real.columns.filter((column) => !['cost', 'checked'].includes(column.key));
  assert.ok(
    middle.length >= 2,
    `three well-documented fellowships compare on only ${middle.length} columns`,
  );
  assert.ok(middle.length <= 5, 'at most five columns between cost and checked by default');
  for (const {cells} of real.rows) {
    assert.equal(cells.length, real.columns.length);
  }
  console.log(
    `  real shelf: ${rich.map((item) => item.id).join(', ')} compare on ${real.columns
      .map((column) => column.label)
      .join(' · ')}`,
  );
} else {
  console.log('  (no generated shelves — run a build to check the real catalogue too)');
}

console.log('page templates: start facts and option comparisons OK');
