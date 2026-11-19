// Prove that evidence-bearing map-only language/access metadata reaches the
// navigators exactly once. Run after `npm run build`, when the materials-index
// plugin has emitted both projections.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const root = process.cwd();
const generated = path.join(root, '.docusaurus', 'materials-index', 'default');

function read(name) {
  const file = path.join(generated, name);
  if (!fs.existsSync(file)) {
    throw new Error(`navigator projection: missing ${file} — run npm run build first`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const authoredEntries = read('entries.json');
const navigatorEntries = read('navigator-entries.json');
const landscape = read('landscape.json');
// A map-only row is anchored on its shelf's section page rather than the map,
// because that page shows it beside the rest of its shelf. Same question this
// test always asked — does the structured row reach the navigators — read
// against the page it points at.
const sectionPageForShelf = read('shelf-section-pages.json');
const byPermalink = new Map();

for (const entry of navigatorEntries) {
  assert(!byPermalink.has(entry.permalink), `duplicate navigator permalink ${entry.permalink}`);
  byPermalink.set(entry.permalink, entry);
}

for (const entry of authoredEntries) {
  const projected = byPermalink.get(entry.permalink);
  assert(projected, `authored entry missing from navigator projection: ${entry.permalink}`);
  assert.equal(projected.title, entry.title, `${entry.permalink}: authored title drifted`);
  assert.deepEqual(projected.access, entry.access, `${entry.permalink}: authored access metadata drifted`);
}

let expectedMapOnly = 0;
let exactLanguageRoutes = 0;
let structuredAccessRoutes = 0;

for (const category of landscape.categories) {
  for (const shelf of category.subcategories) {
    for (const item of shelf.items) {
      if (!item.external || (!item.languageCodes?.length && !item.access)) continue;
      expectedMapOnly += 1;
      if (item.languageCodes?.length) exactLanguageRoutes += 1;
      if (item.access) structuredAccessRoutes += 1;
      const permalink = sectionPageForShelf[shelf.key]
        ? `${sectionPageForShelf[shelf.key]}#shelf-entry-${item.id}`
        : `/landscape?q=${encodeURIComponent(item.name)}`;
      const projected = byPermalink.get(permalink);
      assert(projected, `${item.id}: structured map-only row absent from navigator data`);
      assert.deepEqual(
        projected.languages,
        item.languageCodes ?? [],
        `${item.id}: exact languages drifted`,
      );
      assert.equal(
        projected.languageChecked,
        item.languageChecked ?? null,
        `${item.id}: language verification date drifted`,
      );
      assert.deepEqual(
        projected.access,
        item.access
          ? {
              ...item.access,
              deadline: item.access.deadline ?? null,
              // A list on the navigator (plugins/lib/audience.js): [] when
              // the shelf row records no audience, which the landscape module
              // omits as null.
              audience: item.access.audience ?? [],
            }
          : null,
        `${item.id}: structured access drifted`,
      );
      assert.equal(
        projected.accessChecked,
        item.accessChecked ?? null,
        `${item.id}: access verification date drifted`,
      );
    }
  }
}

assert.equal(
  navigatorEntries.length,
  authoredEntries.length + expectedMapOnly,
  'navigator data contains an unclassified or duplicate map-only row',
);

// "What do you need?" answers by shelf (plugins/lib/navigator-need.js). On
// 2026-09-24 the "APIs, compute" answer opened with a secret scanner and the
// "funding" answer with a helpline, because every Tools page and every
// community counted there. Pin it on the built data: every route the page can
// show answers some need, "call a model or run code" comes only from the
// model, compute and hosting shelves, and a community answers "people".
const require = createRequire(import.meta.url);
const {needFor, NEED_VALUES, NEED_FOR_SHELF, BUILD_TOOL_FOLDERS} = require('../plugins/lib/navigator-need.js');
const BUILD_SHELVES = new Set(
  Object.entries(NEED_FOR_SHELF).filter(([, need]) => need === 'build').map(([shelf]) => shelf),
);
const shown = navigatorEntries.filter(
  (entry) =>
    entry.access !== null &&
    entry.cost !== null &&
    entry.cost !== 'paid' &&
    entry.cost !== 'unknown' &&
    entry.access.status !== 'retired',
);
const needCounts = {};
for (const entry of shown) {
  const need = needFor(entry);
  if (entry.section === 'opportunities') {
    assert(need !== null, `${entry.permalink}: an Opportunities route answers no "What do you need?" option`);
  }
  if (need === 'build') {
    const fromBuildShelf = BUILD_SHELVES.has(entry.shelf);
    const hostingTool = entry.section === 'tools' && BUILD_TOOL_FOLDERS.includes(entry.group);
    const unshelvedComputePage =
      entry.section === 'opportunities' && !entry.shelf && ['model-apis', 'cloud-compute'].includes(entry.group);
    assert(
      fromBuildShelf || hostingTool || unshelvedComputePage,
      `${entry.permalink} answers "call a model or run code" from outside the model, compute and hosting shelves`,
    );
  }
  if (entry.shelf === 'communities-networks') {
    assert.equal(need, 'people', `${entry.permalink}: a community answers "meet people", not funding`);
  }
  needCounts[need] = (needCounts[need] ?? 0) + 1;
}
for (const need of NEED_VALUES) {
  assert((needCounts[need] ?? 0) > 0, `no route the Navigator shows answers need=${need}`);
}

// A Tools page carries the shelf its landscape row sits on (2026-10-17): a
// tool built for voice, screen-reader or switch input is known as one only by
// that shelf, whatever docs folder its page is in (Cursorless's page is in
// docs/tools/editors/), and such a tool is never the Navigator's pick for
// everyone (isAssistiveInputRoute in src/data/opportunityFilters.ts). The
// source rows are read as plugins/materials-index.js reads them — the raw
// data/landscape.json, a hub row keyed `item.kind === 'hub'` by
// `item.permalink` — so the two sides of this comparison are derived the same
// way.
{
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landscape.json'), 'utf8'));
  const toolShelf = new Map();
  for (const category of raw.categories) {
    if (category.key !== 'tools') continue;
    for (const sub of category.subcategories) {
      for (const item of sub.items) {
        if (item.kind === 'hub') toolShelf.set(item.permalink, sub.key);
      }
    }
  }
  assert(toolShelf.size > 0, 'data/landscape.json has no Tools hub row to check');
  let assistive = 0;
  for (const entry of navigatorEntries) {
    if (entry.section !== 'tools') continue;
    const shelf = toolShelf.get(entry.permalink);
    if (shelf === undefined) continue;
    assert.equal(entry.shelf, shelf, `${entry.permalink}: a Tools page must carry its landscape row's shelf`);
    if (shelf === 'accessible-input') assistive += 1;
  }
  assert(assistive > 0, 'no Tools page sits on the accessible-input shelf: the pick rule it pins guards nothing');
}

// Each navigator page imports its own slice. The slice must hold exactly the
// rows the page's first filter would keep from the full projection, in the
// same order, or a route quietly disappears from one navigator.
const permalinks = (entries) => entries.map((entry) => entry.permalink);
assert.deepEqual(
  permalinks(read('language-navigator-entries.json')),
  permalinks(navigatorEntries.filter((entry) => entry.languages.some((code) => code !== 'en'))),
  'language-navigator-entries.json is not the non-English slice of navigator-entries.json',
);
assert.deepEqual(
  permalinks(read('opportunity-navigator-entries.json')),
  permalinks(
    navigatorEntries.filter(
      (entry) => entry.access !== null || entry.section === 'opportunities',
    ),
  ),
  'opportunity-navigator-entries.json is not the access slice of navigator-entries.json',
);

// WHERE TO START (round 3, 2026-10-27). Every opportunity "start here" is
// suggestedStarts (plugins/lib/navigator-need.js), which reads three things
// plugins/materials-index.js now copies onto a navigator row from its
// landscape record: an editors' pick's landmark, "Recommended for" and review
// date; a shelf's suggested start (its intents group, question and place in
// the map's order); and `assistive`, a row mainly about coding with a
// disability. Each must say exactly what the record says, on every slice.
{
  const raw = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landscape.json'), 'utf8'));
  const {isTombstone} = require('../plugins/lib/row-state.js');
  const recordFor = new Map();
  for (const category of raw.categories) {
    for (const sub of category.subcategories) {
      const questions = new Map();
      for (const group of sub.intents?.groups ?? []) {
        for (const id of group.starts ?? []) if (!questions.has(id)) questions.set(id, group.question);
      }
      for (const item of sub.items) {
        if (isTombstone(item)) continue;
        const id = item.kind === 'hub' ? item.permalink.split('/').pop() : item.id;
        const key = item.kind === 'hub'
          ? item.permalink
          : sectionPageForShelf[sub.key]
            ? `${sectionPageForShelf[sub.key]}#shelf-entry-${item.id}`
            : `/landscape?q=${encodeURIComponent(item.name)}`;
        recordFor.set(key, {item, question: questions.get(id) ?? null});
      }
    }
  }
  let picks = 0;
  let starts = 0;
  for (const entry of navigatorEntries) {
    const record = recordFor.get(entry.permalink);
    const item = record?.item;
    const isPick = Boolean(item?.landmark && item?.recommendedFor);
    if (isPick) picks += 1;
    assert.equal(entry.landmark ?? null, isPick ? item.landmark : null, `${entry.permalink}: landmark drifted`);
    assert.equal(entry.recommendedFor ?? null, isPick ? item.recommendedFor : null, `${entry.permalink}: "Recommended for" drifted`);
    assert.equal(entry.landmarkReviewed ?? null, isPick ? (item.landmarkReviewed ?? null) : null, `${entry.permalink}: review date drifted`);
    assert.equal(entry.start?.question ?? null, record?.question ?? null, `${entry.permalink}: suggested start drifted`);
    if (entry.start) starts += 1;
    assert.equal(entry.assistive === true, (item?.topics ?? [])[0] === 'coding-with-a-disability', `${entry.permalink}: assistive drifted`);
  }
  assert(picks > 0 && starts > 0, 'no editors\' pick or shelf start reached the navigator rows');
  // The two slices carry the same fields as the whole projection.
  const whole = new Map(navigatorEntries.map((entry) => [entry.permalink, entry]));
  for (const name of ['language-navigator-entries.json', 'opportunity-navigator-entries.json']) {
    for (const entry of read(name)) {
      assert.deepEqual(entry, whole.get(entry.permalink), `${name}: ${entry.permalink} differs from navigator-entries.json`);
    }
  }

  // NEED_PICK_ORDER is a reviewed list (data/navigator-picks.json `needs`,
  // reasons in its notes): each id must be, on the built rows, one route the
  // Navigator lists that is an editors' pick and answers that need.
  // CHANGED 2026-11-01 (data out of code): this used to assert canSuggest(row,
  // null) for every id, so a pick whose round closed failed the build and had
  // to be deleted by hand, then put back by hand when the round reopened. A
  // listed pick may now be closed; what is refused is anything no date can
  // fix (not one row, not Featured, another need, made for one way of
  // working). The display filter is held instead, as strictly: on the built
  // rows, for no day and for today, the editors' starts are exactly the
  // listed picks that canSuggest, in the listed order, and a listed pick that
  // cannot be suggested is never among them.
  const {NEED_PICK_ORDER, STARTS_SHOWN, answersNeed: answers, canSuggest, isAssistiveInputRoute, isEditorsPick, rowId, suggestedStarts} =
    require('../plugins/lib/navigator-need.js');
  const picksFile = JSON.parse(fs.readFileSync(path.join(root, 'data', 'navigator-picks.json'), 'utf8'));
  assert.deepEqual(NEED_PICK_ORDER, picksFile.needs, 'the Navigator reads its picks from data/navigator-picks.json');
  assert.deepEqual(Object.keys(NEED_PICK_ORDER).sort(), [...NEED_VALUES].sort(), 'data/navigator-picks.json lists every need, and only needs');
  const opportunityRows = read('opportunity-navigator-entries.json').filter(
    (entry) => entry.access !== null && entry.cost !== null && entry.cost !== 'paid' && entry.cost !== 'unknown' && entry.access.status !== 'retired',
  );
  const todayUtc = new Date().toISOString().slice(0, 10);
  const hiddenToday = [];
  let listedPicks = 0;
  for (const need of NEED_VALUES) {
    const ids = NEED_PICK_ORDER[need];
    assert(Array.isArray(ids), `NEED_PICK_ORDER has no list for ${need}`);
    assert(ids.length <= STARTS_SHOWN, `NEED_PICK_ORDER.${need} holds more than the ${STARTS_SHOWN} the answer shows`);
    assert.equal(new Set(ids).size, ids.length, `NEED_PICK_ORDER.${need} repeats an id`);
    const rowFor = new Map();
    for (const id of ids) {
      const rows = opportunityRows.filter((entry) => rowId(entry) === id);
      assert.equal(rows.length, 1, `NEED_PICK_ORDER.${need}: "${id}" is ${rows.length} rows the Navigator lists, not one`);
      const [row] = rows;
      assert(isEditorsPick(row), `NEED_PICK_ORDER.${need}: ${id} is not an editors' pick (landmark + recommendedFor)`);
      assert(answers(row, need), `NEED_PICK_ORDER.${need}: ${id} answers "${needFor(row)}", not "${need}"`);
      assert(
        !isAssistiveInputRoute(row),
        `NEED_PICK_ORDER.${need}: ${id} is made for one way of working, so it can never be the start suggested to everyone`,
      );
      rowFor.set(id, row);
      listedPicks += 1;
    }
    const answering = opportunityRows.filter((entry) => answers(entry, need));
    for (const today of [null, todayUtc]) {
      const {tier, starts} = suggestedStarts(answering, need, {today});
      for (const {entry} of starts) {
        assert(canSuggest(entry, today), `need=${need}, day ${today}: start ${rowId(entry)} cannot be suggested`);
      }
      const current = ids.filter((id) => canSuggest(rowFor.get(id), today));
      if (current.length > 0) {
        assert.equal(tier, 'editors', `need=${need}, day ${today}: its editors' picks must answer before any shelf start`);
        assert.deepEqual(
          starts.map(({entry}) => rowId(entry)),
          current.slice(0, STARTS_SHOWN),
          `need=${need}, day ${today}: the starts are the listed picks a reader can start, in the listed order`,
        );
      } else {
        assert.notEqual(tier, 'editors', `need=${need}, day ${today}: no listed pick can be suggested, so none is shown`);
      }
      const shownIds = new Set(starts.map(({entry}) => rowId(entry)));
      for (const id of ids.filter((pick) => !current.includes(pick))) {
        assert(!shownIds.has(id), `need=${need}, day ${today}: ${id} cannot be suggested, so it is listed but not shown`);
        if (today === todayUtc) hiddenToday.push(`${need}:${id}`);
      }
    }
    // Every answer the overview shows has a start, from one tier or the other.
    assert(suggestedStarts(answering, need).tier !== null, `need=${need}: neither an editors' pick nor a shelf start`);
  }
  // The overview (no need chosen): one start per need, each the first listed
  // pick for it that can be suggested, never a closed one.
  for (const {entry} of suggestedStarts(opportunityRows, 'any', {today: todayUtc}).starts) {
    assert(canSuggest(entry, todayUtc), `overview: start ${rowId(entry)} cannot be suggested`);
    const own = needFor(entry);
    const first = (NEED_PICK_ORDER[own] ?? []).find((id) => {
      const row = opportunityRows.find((candidate) => rowId(candidate) === id);
      return row && canSuggest(row, todayUtc);
    });
    if (isEditorsPick(entry) && first) assert.equal(rowId(entry), first, `overview: ${own} opens with its first listed pick that can be suggested`);
  }
  console.log(`navigator picks: ${listedPicks} listed; not shown on ${todayUtc} because they cannot be suggested: ${hiddenToday.join(', ') || 'none'}`);
}

// These two canonical routes deliberately exercise the two authoring forms.
const gsoc = byPermalink.get('/docs/opportunities/fellowships-mentorships/google-summer-of-code');
assert.deepEqual(gsoc?.access?.excludedCountries, ['Russia', 'Belarus'], 'authored exclusions were dropped');
const amazon = [...byPermalink.values()].find(entry => entry.permalink.endsWith('#shelf-entry-amazon-research-awards'));
assert.deepEqual(amazon?.access?.excludedCountries, ['Cuba', 'Iran', 'Syria', 'North Korea'], 'map-only exclusions were dropped');
const geminiOffer = [...byPermalink.values()].find(entry => entry.permalink.endsWith('#shelf-entry-google-ai-student-offer'));
assert(geminiOffer, 'the new canonical student route reaches the Navigator');
assert.deepEqual(geminiOffer.access.countries, [], 'local landing-page samples are not a full eligible-country list');
assert.equal(geminiOffer.access.excludedCountries, undefined, 'institution exclusions became a residence ban');

console.log(
  `navigator projection passed: ${authoredEntries.length} authored + ` +
    `${expectedMapOnly} map-only routes (${exactLanguageRoutes} language, ` +
    `${structuredAccessRoutes} access); needs ${JSON.stringify(needCounts)}`,
);
