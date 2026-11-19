// CHECK — the side-by-side comparison on a shelf page.
//
// This replaced a hand-written table, so the property that matters is that it
// says only what the catalogue records and says so honestly. Three ways it
// could quietly lie, each pinned below:
//
//   1. a fact one entry has and another lacks renders blank, which reads as
//      "no restriction" on an eligibility row;
//   2. a row appears for a fact nobody selected carries, filling the table with
//      "Not recorded" and teaching nothing;
//   3. the columns drift out of the reader's selection order, so the cell under
//      a name belongs to a different programme.
//
// It also runs against the REAL catalogue, because a comparison that works on
// fixtures and produces one row on the actual fellowships shelf is useless.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {shelfCompareRows, shelfCompareColumns, SHELF_COMPARE_FACT_ORDER} from '../src/lib/shelfCompare.ts';
import {toolCompareRows} from '../src/lib/toolCompareRows.ts';
import {ACCOUNT_TEXT} from '../src/lib/atlasNavigator.ts';

const FACT_LABELS = {
  eligibility: 'Who can take it',
  commitment: 'What it asks of you',
  benefit: 'What you get',
  deadline: 'Deadline',
};
const COST_LABELS = {free: 'Free', paid: 'Paid', unknown: 'Cost unknown'};

// 1. A fact missing on one entry is null, not an empty string.
{
  const rows = shelfCompareRows(
    [
      {id: 'a', name: 'A', cost: 'free', facts: [{kind: 'eligibility', value: 'Anyone'}]},
      {id: 'b', name: 'B', cost: 'paid', facts: []},
    ],
    FACT_LABELS,
    COST_LABELS,
  );
  const eligibility = rows.find((row) => row.key === 'eligibility');
  assert.ok(eligibility, 'eligibility row should exist when one entry has it');
  assert.deepEqual(
    eligibility.values,
    ['Anyone', null],
    'a missing fact must be null so the renderer can say "Not recorded" — a blank cell reads as "no restriction"',
  );
}

// 2. No row for a kind nobody carries.
{
  const rows = shelfCompareRows(
    [{id: 'a', name: 'A', cost: 'free', facts: [{kind: 'benefit', value: 'A thing'}]}],
    FACT_LABELS,
    COST_LABELS,
  );
  assert.ok(
    !rows.some((row) => row.key === 'deadline'),
    'a fact kind no selected entry carries must produce no row',
  );
  assert.ok(rows.some((row) => row.key === 'benefit'));
}

// 3. Column order is selection order, and stays that way.
{
  const items = [
    {id: 'z', name: 'Zeta', cost: 'free', facts: [{kind: 'benefit', value: 'zeta-benefit'}]},
    {id: 'a', name: 'Alpha', cost: 'paid', facts: [{kind: 'benefit', value: 'alpha-benefit'}]},
  ];
  const rows = shelfCompareRows(items, FACT_LABELS, COST_LABELS);
  const benefit = rows.find((row) => row.key === 'benefit');
  assert.deepEqual(
    benefit.values,
    ['zeta-benefit', 'alpha-benefit'],
    'columns must follow the reader’s selection order, not alphabetical order',
  );
  assert.deepEqual(rows.find((row) => row.key === 'cost').values, [
    'Free',
    'Paid',
  ]);
}

// 4. A cost note qualifies the label rather than replacing it.
{
  const rows = shelfCompareRows(
    [{id: 'a', name: 'A', cost: 'unknown', costNote: 'The page states no fee.'}],
    FACT_LABELS,
    COST_LABELS,
  );
  assert.equal(
    rows.find((row) => row.key === 'cost').values[0],
    'Cost unknown — The page states no fee.',
  );
}

// 5. An unknown fact kind still renders rather than disappearing.
{
  const rows = shelfCompareRows(
    [{id: 'a', name: 'A', facts: [{kind: 'future-kind', value: 'v'}]}],
    FACT_LABELS,
    COST_LABELS,
  );
  const row = rows.find((r) => r.key === 'future-kind');
  assert.ok(row, 'a fact kind added to the schema later must not be dropped');
  assert.equal(row.label, 'future kind', 'and it gets a humanised fallback label');
}

// 6. Against the real catalogue: comparing four fellowships must produce a
//    table a reader can act on, not one row.
{
  const landscape = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'data', 'landscape.json'), 'utf8'),
  );
  let shelf = null;
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      if (sub.key === 'fellowships-mentorships') shelf = sub;
    }
  }
  assert.ok(shelf, 'fellowships-mentorships shelf not found');
  const withFacts = shelf.items.filter((item) => (item.facts ?? []).length > 0).slice(0, 4);
  assert.equal(withFacts.length, 4, 'expected at least four fellowship entries carrying facts');

  const rows = shelfCompareRows(withFacts, FACT_LABELS, COST_LABELS);
  assert.ok(
    rows.length >= 4,
    `comparing four real fellowships produced only ${rows.length} rows; the fact kinds are not reaching the table`,
  );
  for (const row of rows) {
    assert.equal(
      row.values.length,
      4,
      `row ${row.key} has ${row.values.length} cells for 4 entries`,
    );
  }
  const kinds = rows.map((row) => row.key);
  assert.ok(
    kinds.includes('eligibility') || kinds.includes('benefit'),
    'the real comparison should surface at least eligibility or benefit',
  );
  console.log(
    `  real fellowships sample: ${rows.length} rows over 4 entries — ${kinds.join(', ')}`,
  );
}

// 7. Against the shelves a build generated, when there is one: the account
//    fact plugins/materials-index.js writes from an entry's access_account
//    says what the card's strip says for the same field, so the card, its
//    facts and this table read one state one way. Until 2026-10-17 the plugin
//    had words of its own, and 53 cards and this table printed
//    "Registration/application required" under "Sign-up or application
//    needed". Only rows with a page of ours carry a written fact; a map-only
//    row's "How to get it" is an editor's sentence and is left alone.
{
  const generated = path.join(process.cwd(), '.docusaurus', 'materials-index', 'default');
  if (fs.existsSync(generated)) {
    const written = [];
    for (const file of fs.readdirSync(generated).filter((name) => /^shelf-.+\.json$/.test(name))) {
      for (const item of JSON.parse(fs.readFileSync(path.join(generated, file), 'utf8')).items ?? []) {
        if (item.external || !item.access?.account) continue;
        for (const fact of item.facts ?? []) {
          if (fact.kind === 'application') written.push({file, item, fact});
        }
      }
    }
    assert.ok(
      written.length >= 50,
      `only ${written.length} written account facts found in ${generated} — the plugin stopped writing them, or this parse is broken`,
    );
    const astray = written.filter(({item, fact}) => fact.value !== ACCOUNT_TEXT[item.access.account]);
    assert.deepEqual(
      astray.map(({file, item, fact}) => `${file} ${item.id}: "${fact.value}" under "${ACCOUNT_TEXT[item.access.account]}"`),
      [],
      'a written account fact must say what the card says for the same access_account',
    );
    // And the comparison prints it as the card does.
    const pair = [written.find(({item}) => item.access.account === 'application'), written.find(({item}) => item.access.account === 'free')]
      .filter(Boolean)
      .map(({item}) => item);
    const application = shelfCompareRows(pair, FACT_LABELS, COST_LABELS).find((row) => row.key === 'application');
    assert.deepEqual(application?.values, pair.map((item) => ACCOUNT_TEXT[item.access.account]));
    console.log(`  generated shelves: ${written.length} written account facts, each in the card's words`);
  } else {
    console.log('  generated shelves: not checked (no build in .docusaurus yet)');
  }
}

// 8. (2026-11-11) A Tools shelf compares tools in tool words, through the
//    same row builder as a tool page's Compare tab: catalogue facts first
//    (cost, account, where it runs, where the AI runs, what it can see and
//    change), never the opportunity schema; dates in the site's words; the
//    column heads carry the logo and our guide.
{
  const editor = {id: 'cursor', name: 'Cursor', cost: 'freemium', access: {account: 'free'}, deployment: 'local', inferenceLocation: 'vendor-cloud',
    track: 'ai-native-ides', recommendedFor: 'Agent edits', lastChecked: '2026-10-22', links: {privacy: 'https://cursor.com/privacy'}, logo: 'cursor.svg',
    onSite: [{permalink: '/docs/tools/editors/cursor'}], facts: [{kind: 'application', value: 'Free account'}]};
  const plugin = {id: 'tabnine', name: 'Tabnine', cost: 'paid', track: 'ide-plugins', lastChecked: '2026-09-01', facts: [{kind: 'license', value: 'Proprietary'}, {kind: 'eligibility', value: 'Anyone'}]};
  const rows = shelfCompareRows([editor, plugin], FACT_LABELS, COST_LABELS, {pillar: 'tools'});
  const keys = rows.map((row) => row.key);
  assert.deepEqual(keys.slice(0, 6), ['cost', 'account', 'deployment', 'inference', 'see', 'change'], 'catalogue facts lead, in the reader\'s order');
  assert.ok(!rows.some((row) => row.label === 'Who can take it'), 'no opportunity wording on a tools shelf');
  assert.equal(rows.find((row) => row.key === 'fact-eligibility').label, 'Who can use it');
  assert.equal(rows.find((row) => row.key === 'fact-license').label, 'License');
  assert.ok(!rows.some((row) => row.key === 'fact-application'), '"How to get it" that repeats the Account row is said once');
  assert.deepEqual(rows.find((row) => row.key === 'checked').values, ['22 Oct 2026', '1 Sep 2026'], 'dates in the site\'s words');
  assert.deepEqual(rows.find((row) => row.key === 'privacy').links, ['https://cursor.com/privacy', null], 'privacy terms are a link, absent as null');
  assert.match(rows.find((row) => row.key === 'see').values[0], /as an AI-first editor/, 'what it can see is said for its kind');
  assert.deepEqual(shelfCompareColumns([editor, plugin]).map((column) => [column.logo, column.guide]), [['cursor.svg', '/docs/tools/editors/cursor'], [null, null]]);
  // The tool page's builder is the same function.
  assert.deepEqual(toolCompareRows([{id: 'a', name: 'A', cost: 'free', checked: '2026-10-22'}], COST_LABELS).map((row) => [row.key, row.values[0]]), [['cost', 'Free'], ['checked', '22 Oct 2026']]);
  // (Review round 1) A guided tool's own account and age, as its page
  // states them, reach the dialog: the same rows as its Compare tab.
  const guided = {id: 'chatgpt', name: 'ChatGPT', cost: 'freemium', track: 'chat-assistants', accessAccount: 'none', age: ['Users must be at least 13.']};
  const guidedRows = shelfCompareRows([guided, plugin], FACT_LABELS, COST_LABELS, {pillar: 'tools'});
  assert.deepEqual(guidedRows.find((row) => row.key === 'age')?.values, ['Users must be at least 13.', null], 'a guide\'s age is a row in the dialog');
  assert.equal(guidedRows.find((row) => row.key === 'account')?.values[0], 'No account needed', 'a guide\'s account without a region still reaches the dialog');
  // Other shelves print their Checked row in the same words now.
  assert.deepEqual(shelfCompareRows([{id: 'a', name: 'A', lastChecked: '2026-10-22'}], FACT_LABELS, COST_LABELS).find((row) => row.key === 'checked').values, ['22 Oct 2026']);
}

console.log(
  `Shelf compare passed: missing facts stay null, empty kinds produce no row, selection order holds, and ${SHELF_COMPARE_FACT_ORDER.length} declared fact kinds are ordered for the reader.`,
);
