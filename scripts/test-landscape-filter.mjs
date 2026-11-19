// CHECK — the /landscape text filter answers multi-word queries.
//
// This is the first script ever to execute that filter. The function it tests
// replaced one that matched the whole query as a single substring, so every
// natural phrase a learner types — "free python course", "learn to code" —
// returned zero, while single words worked, which is exactly why nobody
// noticed. The site's search benchmark could not catch it either: its queries
// all target site routes, never landscape tiles. A reader-facing control with
// no test is how that survived; this closes it.
//
// Floors, not exact counts: the catalogue changes nightly and an exact-count
// gate would rot into a gate people re-stamp without reading. Each floor is
// well below the value measured on 2026-08-03 (in parentheses), so tripping
// one means the FILTER regressed, not that the data moved.
//
//   node --experimental-strip-types scripts/test-landscape-filter.mjs

import fs from 'node:fs';
import './test-landscape-overview.mjs';
import path from 'node:path';
import {datePassed} from '../src/lib/datePassed.ts';
import {
  FREE_TO_START,
  TOPIC_LABELS,
  compareRenderOrder,
  costMatches,
  isMark,
  isWidelyUsed,
  nameMatches,
  exactNameMatches,
  shelfMatches,
  splitTiers,
  mapListOrder,
  previewAvailable,
  renderOrderTier,
  itemHaystack,
  madeByMatches,
  makerFromParam,
  matchesQuery,
  selectLandscapeQuery,
} from '../src/lib/landscapeFilter.ts';
import {createRequire} from 'node:module';

const {MADE_BY_VALUES} = createRequire(import.meta.url)('../plugins/lib/made-by.js');

const projectRoot = process.cwd();
const data = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'data', 'landscape.json'), 'utf8'),
);

let failed = false;
const fail = (message) => {
  failed = true;
  console.error(`landscape filter: ${message}`);
};

const haystacks = [];
const records = [];
for (const category of data.categories) {
  for (const sub of category.subcategories) {
    for (const item of sub.items) {
      if (item.status === 'retired') continue;
      const haystack = itemHaystack(item, sub.label);
      haystacks.push(haystack);
      records.push({key: item.id ?? item.permalink, item, shelfLabel: sub.label});
    }
  }
}

// Keep the reader's real query covered as the catalogue grows. Grok Bot is
// now a literal match, so this must not assume synonym recovery starts from
// zero matches. Pin that mechanism independently with fixed records below.
{
  const selection = selectLandscapeQuery(records, 'grok bot');
  const strictRecords = records.filter(({item, shelfLabel}) =>
    matchesQuery(itemHaystack(item, shelfLabel), 'grok bot'),
  );
  const selectedNames = records
    .filter((record) => selection.keys.has(record.key))
    .map((record) => record.item.name ?? record.key);
  if (!selectedNames.some((name) => /^Grok(?:\b|$)/i.test(name))) {
    fail(
      `"grok bot" must retain the named Grok family; got ${JSON.stringify(selectedNames)}`,
    );
  }
  if (
    selection.strictCount !== strictRecords.length ||
    strictRecords.some(({key}) => !selection.keys.has(key))
  ) {
    fail('"grok bot" must retain every literal AND match');
  }
  if (selection.keys.size > Math.max(10, strictRecords.length)) {
    fail(`"grok bot" related recovery must stay bounded; got ${selection.keys.size}`);
  }
}

// A product name plus "bot" recovers "assistant", but neither a name alone
// nor an unrelated assistant qualifies. More than ten relevant records make
// the bound observable. Exercise both empty and partly filled literal sets.
for (const includeLiteral of [false, true]) {
  const relatedRecords = [
    ...Array.from({length: 12}, (_, index) => ({
      key: `orbit-assistant-${index}`,
      item: {name: `Orbit assistant ${index + 1}`},
      shelfLabel: 'Control',
    })),
    {key: 'name-only', item: {name: 'Orbit model'}, shelfLabel: 'Control'},
    {key: 'synonym-only', item: {name: 'Unrelated assistant'}, shelfLabel: 'Control'},
    ...(includeLiteral ? [{key: 'literal', item: {name: 'Orbit Bot'}, shelfLabel: 'Control'}] : []),
  ];
  const selection = selectLandscapeQuery(relatedRecords, 'orbit bot');
  if (
    !selection.relatedUsed ||
    selection.strictCount !== Number(includeLiteral) ||
    selection.keys.size !== 10 ||
    selection.keys.has('name-only') ||
    selection.keys.has('synonym-only') ||
    (includeLiteral && !selection.keys.has('literal'))
  ) {
    fail(`synonym recovery must stay bounded and retain literal matches (literal=${includeLiteral})`);
  }
}

const count = (query) =>
  haystacks.filter((haystack) => matchesQuery(haystack, query)).length;

// Visible metadata must participate in strict matching, rather than being
// trapped in the ten-result partial recovery. Summary wording is independent.
{
  const metadataRows = Array.from({length: 14}, (_, n) => ({
    key: `metadata-${n}`,
    item: {name: `Resource ${n}`, summary: 'Work through exercises.', cost: 'free', level: 'newcomer', skills: ['git-and-version-control']},
    shelfLabel: 'Practice',
  }));
  const answer = selectLandscapeQuery(metadataRows, 'free newcomer');
  if (answer.strictCount !== 14 || answer.keys.size !== 14 || answer.relatedUsed) fail('all matching cost/level metadata must be strict results');
  if (!matchesQuery(itemHaystack(metadataRows[0].item, 'Practice'), 'git version control')) fail('visible skill labels must be searchable');
  if (matchesQuery(itemHaystack({name: 'Paid', cost: 'paid', level: 'advanced'}, 'Practice'), 'free newcomer')) fail('metadata indexing must not invent constraints');
}

// Synthetic negative controls stay stable as the live catalogue grows. A
// generic-word deletion shortcut would turn each one from one strict match
// into two, destroying the filter's documented AND semantics.
for (const [query, partialName, completeName] of [
  ['python website', 'Python', 'Python website'],
  ['free tool', 'Free plan', 'Free tool'],
  ['local app', 'Local runtime', 'Local app'],
]) {
  const strictIntent = selectLandscapeQuery([
    {key: 'partial', item: {name: partialName}, shelfLabel: 'Control'},
    {key: 'complete', item: {name: completeName}, shelfLabel: 'Control'},
  ], query);
  if (strictIntent.strictCount !== 1 || !strictIntent.keys.has('complete')) {
    fail(`${JSON.stringify(query)} must preserve literal AND intent`);
  }
}

// Multi-word queries — the class the old filter always answered with zero.
// Every query here must be answerable ONLY by tokenization: the premise check
// below asserts each matches nothing as a whole string. "places to learn" was
// originally in this list and the premise check rejected it on the first run —
// it is a literal substring of the new shelf label, so it cannot tell the old
// filter from the new one. It moved to the coverage floors instead. The
// control worked on its author before it worked on anyone else.
const MULTI_WORD_FLOORS = [
  ['free python course', 2], //  (3)
  ['learn to code', 8], //  (13)
  // Floor 2 since 2026-10-18: the October pass added "AI Python for Beginners",
  // so the phrase now matches 1 entry as a whole string (the old filter's
  // answer) and 3 by tokens; a floor of 2 still fails the old filter.
  ['python for beginners', 2], //  (3)
  ['prompt engineering course', 10], //  (20)
];
for (const [query, floor] of MULTI_WORD_FLOORS) {
  const n = count(query);
  console.log(`  ${String(n).padStart(4)}  ${JSON.stringify(query)}`);
  if (n < floor) {
    fail(`${JSON.stringify(query)} returned ${n}, floor ${floor}`);
  }
  // The old implementation's answer to every one of these was 0. If a future
  // "simplification" restores whole-string matching, the floor above fails —
  // that is this test's built-in negative control. Assert the premise too, so
  // the control cannot rot silently: as ONE substring these must match nothing.
  const wholeString = haystacks.filter((h) => h.includes(query)).length;
  if (wholeString >= floor) {
    fail(
      `${JSON.stringify(query)} now matches ${wholeString} entries as a whole ` +
        `string — the negative control no longer distinguishes the old bug, ` +
        `so this test needs a new control query`,
    );
  }
}

// The platforms shelf's own label, typed as a query. Read from the shelf by
// its key, because the label is a name and has changed four times ("Places to
// learn — you browse inside them" until 2026-09-24, "Platforms, academies &
// catalogs", "Sites with many courses" from 2026-10-22, "Course platforms &
// academies" from 2026-11-11) while the check never did: a reader who types
// the shelf's name gets the shelf's rows.
const platformsLabel = data.categories
  .flatMap((category) => category.subcategories)
  .find((shelf) => shelf.key === 'learning-platforms').label.toLowerCase();

// Single-word regression — the part that always worked must keep working.
for (const [query, floor] of [
  ['python', 40], //  (51)
  ['cursor', 3], //  (5)
  // Coverage floor only, not a discriminating control: it matches the shelf
  // label even as a whole string.
  [platformsLabel, 40],
]) {
  const n = count(query);
  console.log(`  ${String(n).padStart(4)}  ${JSON.stringify(query)}`);
  if (n < floor) fail(`${JSON.stringify(query)} returned ${n}, floor ${floor}`);
}

// A small literal set is filled with bounded related entries. This control is
// deliberately NOT from the findability fixture — the fixture remains a
// measurement holdout rather than a list this gate can teach to.
{
  const query = 'nonprofit git hosting berlin';
  const strictSet = haystacks.filter((h) => matchesQuery(h, query)).length;
  const records = haystacks.map((hay, index) => ({
    key: String(index),
    item: {summary: hay},
    shelfLabel: '',
  }));
  const relatedSet = selectLandscapeQuery(records, query);
  console.log(`  ${String(relatedSet.keys.size).padStart(4)}  ${JSON.stringify(query)}  (related fill; strict=${strictSet})`);
  if (strictSet !== 0) {
    fail(`related control ${JSON.stringify(query)}: strict now matches ${strictSet} — replace the control`);
  }
  if (relatedSet.keys.size < 1 || relatedSet.keys.size > 10) {
    fail(`related control ${JSON.stringify(query)}: expected a bounded non-empty set, got ${relatedSet.keys.size}`);
  }
}

// Unit-level controls: empty query admits everything; garbage admits nothing.
if (!matchesQuery('anything at all', '')) fail('empty query must match');
if (matchesQuery('abc def', 'xyz')) fail("'xyz' must not match 'abc def'");
if (matchesQuery('abc def', 'abc xyz')) {
  fail('AND semantics broken: one missing token must reject');
}
if (
  !matchesQuery(
    'Código Fácilito in Zürich and São Paulo',
    'codigo facilito zurich sao paulo',
  )
) {
  fail('unaccented input must match equivalent accented landscape text');
}
if (
  !matchesQuery(
    itemHaystack({name: 'Códex', summary: 'Aprendizaje en español'}, 'Cursos'),
    'codex aprendizaje espanol',
  )
) {
  fail('haystack normalization must fold accents in names and summaries');
}

// Known miss, printed so progress is visible, deliberately not gated:
// "intro to machine learning" needs an entry carrying both "intro*" and the
// topic; today none does. If this number moves above zero, the data got
// better — nothing here should punish that.
console.log(
  `  ${String(count('intro to machine learning')).padStart(4)}  "intro to machine learning"  (known miss, non-gating)`,
);

// The vocabulary the haystack depends on must not silently empty.
if (Object.keys(TOPIC_LABELS).length < 15) {
  fail('TOPIC_LABELS shrank below 15 — haystacks are losing topic text');
}

// Render order: a starting point this site names, then a verified mark, then
// the rest. Names inside a tier, engine-independently.
//
// The assertion that matters most is the LAST one: having a local page on this
// site must not move an entry up. That used to be tier 0, which floated 277
// rows to the top of their shelves for a reason that is a fact about our
// writing schedule rather than about the entry.
{
  const mixed = [
    {name: 'Zed Monogram', logo: null},
    {name: 'Alpha Logo', logo: '/logos/a.png'},
    {name: 'Start Z', logo: null, routeStart: true},
    {name: 'Start A', logo: '/logos/g.png', routeStart: true},
    {name: 'Beta Logo', logo: '/logos/b.png'},
    {name: 'Yed Monogram', logo: ''},
  ];
  const ordered = [...mixed].sort(compareRenderOrder).map((item) => item.name);
  const expected = [
    'Start A',
    'Start Z',
    'Alpha Logo',
    'Beta Logo',
    'Yed Monogram',
    'Zed Monogram',
  ];
  if (ordered.join('|') !== expected.join('|')) {
    fail(
      `render order was ${JSON.stringify(ordered)}, expected ${JSON.stringify(expected)}`,
    );
  }
  if (renderOrderTier({name: 'x'}) !== 2) {
    fail('no mark and no starting point is the last tier');
  }
  if (renderOrderTier({name: 'x', logo: '/logos/x.png'}) !== 1) {
    fail('a verified mark without a starting point is tier 1');
  }
  if (renderOrderTier({name: 'x', routeStart: true}) !== 0) {
    fail('a named starting point is tier 0');
  }
  // The regression this replaced: onSite must be inert. It is not in the
  // parameter type, so this also documents that passing it changes nothing.
  const withPage = {name: 'Same', logo: null, onSite: [{permalink: '/docs/x'}]};
  const withoutPage = {name: 'Same', logo: null};
  if (renderOrderTier(withPage) !== renderOrderTier(withoutPage)) {
    fail('having a local page on this site must not change render order');
  }
}

// A task-oriented list keeps its own starting points ahead of ordinary names,
// without the order or size of an imported batch displacing that guidance.
// The caller applies the same availability rule to every pillar and keeps
// withheld references in the complete native fold.
{
  const rows = [
    {id: 'import', name: 'AAA new experimental import'},
    {id: 'start', name: 'Z useful specialist', routeStart: true},
    {id: 'featured', name: 'Featured', landmark: 'why'},
    {id: 'retired', name: 'Retired', lifecycle: 'retired', routeStart: true},
    {id: 'uncertain', name: 'Uncertain', lifecycle: 'check', routeStart: true},
  ];
  const {names} = splitTiers(mapListOrder(rows));
  const available = names.filter((row) => previewAvailable(row));
  if (available.map((row) => row.id).join() !== 'start,import') {
    fail('task lists must preserve their own starts-first order and availability rules');
  }
  if (names.length !== 4) fail('preview eligibility must not remove references from the complete list');
  if (previewAvailable({lifecycle: 'cohort'})) fail('a scheduled cohort does not establish an open application route');
  if (previewAvailable({lifecycle: 'deadline', lifecycleDate: '2026-10-31'}, '2026-11-02')) fail('passed deadlines must not be suggested');
  if (previewAvailable({lifecycle: 'deadline', lifecycleDate: '2026-11-30'})) fail('SSR cannot decide a dated window is open');
  if (!previewAvailable({lifecycle: 'deadline', lifecycleDate: '2026-11-30'}, '2026-11-02')) fail('an available dated window remains eligible');
  if (!previewAvailable({lifecycle: 'deadline', lifecycleDate: '2026-11-01', lifecycleNote: 'Submit by 23:59 Anywhere on Earth.'}, '2026-11-02')) fail('an AoE window must not be removed a calendar day early');
  // A tool's 'check' that records version churn is as available as an open
  // row; a quiet or ending project, and every other pillar's 'check', is not.
  if (!previewAvailable({lifecycle: 'check', lifecycleNote: 'v0.26.0 was current; pin a version.'}, null, 'tools')) fail('a tool with version churn stays previewable');
  if (previewAvailable({lifecycle: 'check', lifecycleNote: 'The public repository was archived in March 2026.'}, null, 'tools')) fail('an archived tool is withheld from previews');
  if (previewAvailable({lifecycle: 'check', lifecycleNote: 'No push since 2025-05-27.'}, null, 'tools')) fail('a quiet tool is withheld from previews');
  if (previewAvailable({lifecycle: 'check', lifecycleNote: 'v2 is current.'}, null, 'resources')) fail('on resources a check keeps its plain meaning');
  if (previewAvailable({lifecycle: 'check', lifecycleNote: 'v2 is current.'})) fail('without a pillar a check is uncertain availability');
  if (datePassed({lifecycle: 'deadline', lifecycleDate: '2026-11-01', region: 'Anywhere on Earth', facts: {cost: 'free'}}, '2026-11-02')) fail('connected guide offers share the AoE rule without treating comparable facts as an array');
  if (!datePassed({lifecycle: 'deadline', lifecycleDate: '2026-11-01', facts: {cost: 'free'}}, '2026-11-02')) fail('ordinary connected offers still close on the recorded date');
}

// The maps' list order (2026-09-24): picks first — those this list also names
// as a start leading them — then the list's starts, then everything else, by
// name within each tier. A brand mark no longer moves anything, and neither
// does a page on this site.
{
  const rows = [
    {id: 'z', name: 'Zed Monogram', logo: null},
    {id: 'a', name: 'Alpha Logo', logo: '/logos/a.png'},
    {id: 'sz', name: 'Start Z', routeStart: true},
    {id: 'pb', name: 'Pick B', landmark: 'why'},
    {id: 'pa', name: 'Pick A (a start too)', landmark: 'why', routeStart: true},
    {id: 'y', name: 'Yed Monogram', onSite: [{permalink: '/docs/x'}]},
  ];
  const byFlag = mapListOrder(rows).map((row) => row.name);
  const expected = ['Pick A (a start too)', 'Pick B', 'Start Z', 'Alpha Logo', 'Yed Monogram', 'Zed Monogram'];
  if (byFlag.join('|') !== expected.join('|')) {
    fail(`map list order was ${JSON.stringify(byFlag)}, expected ${JSON.stringify(expected)}`);
  }
  // A route's own starts replace the shelf-wide flag.
  const byRoute = mapListOrder(rows, (row) => row.id === 'z').map((row) => row.name);
  if (byRoute.slice(0, 3).join('|') !== 'Pick A (a start too)|Pick B|Zed Monogram') {
    fail(`a route's starts must follow its picks: ${JSON.stringify(byRoute)}`);
  }
  if (mapListOrder(rows) === rows) fail('mapListOrder must not sort in place');
}

{
  const landscapePage = fs.readFileSync(
    path.join(projectRoot, 'src/pages/landscape.tsx'),
    'utf8',
  );
  if (!landscapePage.includes('mapOverviewOrder(')) fail('the category overview must use its independent selection order');
  const shelfPage = fs.readFileSync(path.join(projectRoot, 'src/components/ShelfLandscape/index.tsx'), 'utf8');
  if (!shelfPage.includes('mapListOrder(')) fail('shelf tasks retain their own recommendation order');
  if (!landscapePage.includes('A short shelf then shows every entry; a long one shows a compact selection of representative options') || !landscapePage.includes('Show all opens the complete shelf.')) {
    fail('the optional explanation must describe independent overview selections and the directory');
  }
  if (landscapePage.includes('Entries this site has explained come first')) {
    fail(
      'landscape.tsx still claims the old order — that sentence became false when onSite stopped ranking',
    );
  }
  if (landscapePage.includes('names as a place to start come first')) {
    fail(
      'landscape.tsx still claims starting points lead — that became false when landmarks started leading each shelf',
    );
  }
  // The history writer and newcomer refinement share their URL serializer.
  // test-atlas-navigator executes it with every filter, defaults and legacy
  // keys; pin its page integration here instead of an obsolete inline apply().
  if (!landscapePage.includes('landscapeSearchFor(window.location.search, queryState)')) {
    fail('landscape.tsx must keep the shared filter URL writer in its history effect');
  }
}

// The SAME matcher has to run on the section pages, not just the map.
//
// It did not. ShelfLandscape shipped its own inline matcher that folded the
// whole query into one `needle` and asked each field to `.includes` it — the
// precise bug the top of this file says was fixed. Measured on 2026-08-31
// against /docs/learn/courses: "python beginner" returned 0 of 276 while
// /landscape returned 15 of 2993, and "learning machine" returned 0 against
// the map's 1052. Twenty-nine section pages carried it. A behavioural floor
// cannot catch a second implementation appearing beside the tested one, so
// this reads the source.
{
  const shelfView = fs.readFileSync(
    path.join(projectRoot, 'src/components/ShelfLandscape/index.tsx'),
    'utf8',
  );
  if (!shelfView.includes('matchesQuery(')) {
    fail('ShelfLandscape must filter with matchesQuery from landscapeFilter.ts');
  }
  if (!shelfView.includes('itemHaystack(')) {
    fail('ShelfLandscape must build its haystack with itemHaystack');
  }
  if (/\bfold\s*\(/.test(shelfView) || /const needle\b/.test(shelfView)) {
    fail(
      'ShelfLandscape has grown a private search normaliser again — it must use landscapeFilter.ts, or multi-word queries silently return nothing here while the map answers them',
    );
  }
  // The language column is the one thing the shelf searches that the map does
  // not, and it survives only through itemHaystack's extra-strings argument.
  if (!shelfView.includes('LANGUAGE_LABELS[code]')) {
    fail('ShelfLandscape must still let a reader search by teaching language');
  }
}

// The "Published by" facet (2026-09-24). A row whose publisher nobody has
// recorded is never any publisher, and ?maker= round-trips through the URL
// reader for every value — and only for a value in the vocabulary.
{
  const rows = [
    {id: 'uni', madeBy: 'university'},
    {id: 'gov', madeBy: 'government'},
    {id: 'none'},
    {id: 'null', madeBy: null},
  ];
  const pick = (filter) => rows.filter((row) => madeByMatches(row.madeBy, filter)).map((row) => row.id);
  if (pick('all').join() !== 'uni,gov,none,null') fail(`maker 'all' must not narrow; got ${pick('all')}`);
  if (pick('university').join() !== 'uni') fail(`maker 'university' must match only 'uni'; got ${pick('university')}`);
  if (pick('nonprofit').length !== 0) fail('a publisher nobody carries matches nothing');
  for (const value of MADE_BY_VALUES) {
    const written = new URLSearchParams({maker: value}).toString();
    const read = makerFromParam(new URLSearchParams(written).get('maker'), MADE_BY_VALUES);
    if (read !== value) fail(`?maker=${value} did not survive the URL round trip (read '${read}')`);
  }
  for (const stale of [null, '', 'vendor', 'University', 'all']) {
    const read = makerFromParam(stale, MADE_BY_VALUES);
    if (read !== 'all') fail(`?maker=${stale} must fall back to 'all', got '${read}'`);
  }
  if (MADE_BY_VALUES.length !== 7) fail(`the made_by vocabulary has ${MADE_BY_VALUES.length} values, not 7`);
}

// THE MAP (2026-10-31): its two tiers, the cost group, and the two answers a
// typed question gets before the map ("Names that match", "Shelves with that
// name"). Each is a rule about recorded data, so each is checked on the data.
{
  // The generated payload carries what the page renders (hub rows' names from
  // their front matter, and every row's reviewed logo); the canonical file
  // does not, and `npm run check` runs this before the build. So read the
  // generated one when a dev server or build has written it, and otherwise
  // check what the canonical rows can show (marks are then the picks alone).
  const generatedPath = path.join(projectRoot, '.docusaurus', 'materials-index', 'default', 'landscape.json');
  const mapData = fs.existsSync(generatedPath) ? JSON.parse(fs.readFileSync(generatedPath, 'utf8')) : data;
  const shelves = mapData.categories.flatMap((category) => category.subcategories);
  const rows = shelves.flatMap((shelf) => shelf.items).filter((row) => typeof row.name === 'string');

  // CHANGED 2026-10-31 (terms round): the large tier is Featured ALONE. It
  // used to be "a pick, or a published usage number with a logo", which drew
  // an editorial judgement and a usage number the same size; the owner asked
  // for the two never to be treated as equivalent. Pinned both ways and on
  // every row: marks are exactly the Featured rows, and a usage number (with
  // or without a logo) never promotes a row. A logo alone never does either.
  const marks = rows.filter(isMark);
  const picks = rows.filter((row) => row.landmark);
  if (!picks.every(isMark)) fail('every Featured row must be a mark');
  if (marks.length !== picks.length || marks.some((row) => !row.landmark)) {
    fail(`marks must be exactly the Featured rows (${marks.length} marks, ${picks.length} Featured)`);
  }
  const numbered = rows.filter((row) => !row.landmark && row.adoption);
  if (numbered.some(isMark)) fail('a usage number made a row large (Widely used is said in words, never by size)');
  if (rows.some((row) => !row.landmark && row.logo && isMark(row))) {
    fail('a logo alone made a row large');
  }
  // Widely used is the sourced number and nothing else: every row with
  // `adoption` (validate-landscape requires its url and date) is widely used,
  // no row without it is, and a number with no source never counts.
  if (rows.some((row) => Boolean(row.adoption) !== isWidelyUsed(row))) {
    fail('isWidelyUsed must be exactly the rows with a sourced adoption number');
  }
  if (isWidelyUsed({adoption: {signal: 'github-stars', value: 50000}})) fail('an unsourced number counted as widely used');
  if (isWidelyUsed({adoption: {signal: 'github-stars', value: 50000, evidence: {url: 'https://x.test'}}})) {
    fail('a number with no check date counted as widely used');
  }
  if (!isWidelyUsed({adoption: {signal: 'github-stars', value: 50000, evidence: {url: 'https://x.test', checked: '2026-10-01'}}})) {
    fail('a sourced, dated number did not count as widely used');
  }
  if (isMark({adoption: {value: 1, evidence: {url: 'https://x.test', checked: '2026-10-01'}}, logo: '/logos/x.svg'})) {
    fail('a usage number with a logo was drawn large');
  }
  // Floors well under 2026-10-31's measure (145 Featured of 3,874; 175 with
  // a number, 34 of them also Featured): the large tier stays a small
  // minority (it was allowed 12% before; 6% now), and the two signals stay
  // distinct sets.
  if (marks.length > rows.length * 0.06) {
    fail(`${marks.length} of ${rows.length} rows are marks — the large tier must stay a small minority`);
  }
  if (numbered.length === 0 && rows.some((row) => row.adoption)) {
    fail('every widely used row is also Featured: the two signals have collapsed into one');
  }
  for (const shelf of shelves) {
    const {marks: m, names: n} = splitTiers(shelf.items);
    if (m.length + n.length !== shelf.items.length) fail(`splitTiers lost rows on ${shelf.key}`);
    if (m.some((row) => !isMark(row)) || n.some(isMark)) fail(`splitTiers mixed the tiers on ${shelf.key}`);
  }

  // "Free or free plan" groups three RECORDED values and nothing else.
  const grouped = rows.filter((row) => costMatches(row.cost, FREE_TO_START));
  const expected = rows.filter((row) => ['free', 'free-tier', 'freemium'].includes(row.cost));
  if (grouped.length !== expected.length) fail(`free-to-start kept ${grouped.length}, expected ${expected.length}`);
  if (grouped.some((row) => !['free', 'free-tier', 'freemium'].includes(row.cost))) {
    fail('free-to-start kept a row whose recorded cost is not free, free tier or freemium');
  }
  if (rows.filter((row) => costMatches(row.cost, 'free')).some((row) => row.cost !== 'free')) {
    fail("cost 'free' must still mean the recorded value free alone");
  }
  if (!costMatches('paid', 'all') || costMatches('paid', FREE_TO_START) || costMatches('student', FREE_TO_START)) {
    fail('costMatches: all keeps everything; paid and student offers are not "free or free plan"');
  }
  // The beginner's free tools come back under the group (they were lost under "Free").
  for (const name of ['ChatGPT', 'Claude', 'GitHub Copilot']) {
    const row = rows.find((candidate) => candidate.name === name);
    if (row && !costMatches(row.cost, FREE_TO_START)) fail(`${name} (${row.cost}) is missing from "Free or free plan"`);
  }

  // Names first: the exact name leads, by the name only.
  const firstName = (query) => nameMatches(rows, query)[0]?.name;
  for (const [query, name] of [['colab', 'Google Colab'], ['cline', 'Cline'], ['ollama', 'Ollama']]) {
    if (!rows.some((row) => row.name === name)) continue; // a hub row, named at build time
    if (firstName(query) !== name) fail(`"${query}" must put ${name} first in Names that match, got ${firstName(query)}`);
  }
  if (nameMatches(rows, 'claude').length > 5) fail('Names that match shows at most five rows');
  if (nameMatches(rows, 'c').length !== 0) fail('a one-character query names nothing');
  if (nameMatches(rows, 'zzzz-no-such-name').length !== 0) fail('a query no name holds names nothing');
  // A broad answer opens with the entry named exactly what was typed, and
  // with nothing else: a name that only contains the words is not lifted.
  const sample = rows.find((row) => /^[A-Za-z]{4,} [A-Za-z]{4,}$/.test(row.name));
  if (sample) {
    const exact = exactNameMatches(rows, `  ${sample.name.toUpperCase()}  `);
    if (!exact.includes(sample)) fail(`exactNameMatches must find "${sample.name}" whatever its case or spacing`);
    if (exact.some((row) => row.name.toLowerCase() !== sample.name.toLowerCase())) fail('exactNameMatches lifts only the exact name');
    if (exactNameMatches(rows, sample.name.split(' ')[0]).includes(sample)) fail('a first word alone is not the exact name');
  }
  if (exactNameMatches(rows, 'c').length !== 0) fail('a one-character query is no exact name');

  // Shelves by their names, singular or plural; cost words are not shelves.
  const shelfLabels = (query) => shelfMatches(shelves, query).map((shelf) => shelf.label);
  // The two GPU shelves by their keys: a label is a name and changes (both
  // did on 2026-11-11); the check is that "gpu" finds the shelf.
  const gpu = shelfLabels('gpu');
  const gpuShelves = ['hosted-inference-apis', 'cloud-compute-gpu'].map((key) => shelves.find((shelf) => shelf.key === key).label);
  if (!gpuShelves.every((label) => gpu.includes(label))) {
    fail(`"gpu" must name both GPU shelves (${gpuShelves.join(' | ')}), got ${gpu.join(' | ')}`);
  }
  if (!shelfLabels('notebook').includes('Notebooks')) fail('"notebook" must name the Notebooks shelf');
  if (shelfLabels('editors').length < 2) fail('"editors" must name the editor shelves');
  if (shelfLabels('free').length !== 0) fail('a cost word must not name a shelf');
  if (shelfLabels('free gpu notebook').length > 4) fail('Shelves with that name shows at most four');
  console.log(`map tiers: ${marks.length} marks (${picks.length} picks) of ${rows.length}; free or free plan ${grouped.length}`);
}

if (failed) process.exit(1);
console.log(`\nlandscape filter: ${haystacks.length} entries, all controls pass`);
