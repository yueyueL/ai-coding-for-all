// CHECK — the /explore foundation: the model every exploration page projects,
// the registry it reads, and the plugin step that turns views into routes.
//
//   npm run test:explore                        run every check
//   node scripts/test-explore.mjs --dump out.json [--generated <dir>]
//                                               write the whole model as JSON
//   node scripts/test-explore.mjs --update-snapshot
//                                               rewrite the edge-set snapshot
//                                               (scripts/fixtures/explore-edges.json)
//                                               after a reviewed data change
//
// INPUTS. The model is built from three modules plugins/materials-index.js
// generates (landscape.json, shelf-section-pages.json, doc-page-links.json).
// No build is needed: when .docusaurus/materials-index/default does not hold
// all three, this runs the plugin's own contentLoaded in-process (about a
// second) and uses what it would have written. When a build has left them,
// they are used AND compared byte for byte with a fresh in-process run, so a
// stale .docusaurus cannot pass for the current data. `--generated <dir>`
// reads another checkout's .docusaurus (the directory that holds
// materials-index/); if it predates doc-page-links.json, that one module is
// taken from an in-process run over this checkout, and the dump says so.
// With a build/ present the anchors are also checked in the built HTML.
//
// WHAT IS CHECKED, in order:
//   1. the rules, on fixtures with a control on each side of every threshold:
//      omission and thin steps, entry order, tag-edge thresholds (including
//      exactly-at-threshold cases) and the optional moderate z floor, edge
//      kinds (exactly 50%, ties, just under), question home/alsoIn and the
//      two question counts, the two learning ladders, the guide-edge rule,
//      the registry checker (starter-lane extensions included), a view's own
//      registry section (declared, checked, derived; undeclared ones refused;
//      the term toolkit through one), the standing/dated split of
//      opportunities (a deadline row is never standing), the one clock read
//      in the Explore primitives (DeadlineNote, after mount), the explore-link
//      fallbacks, and the plugin's views directory, route, budget, sitemap,
//      footer and e2e checks;
//   2. the real data: registry coverage, the vocabularies read not retyped
//      (levels, doc sections, lane topics), the dated lifecycles against
//      src/lib/datePassed.ts, the completeness invariants, every anchor, the
//      edge-set snapshot, relatedTopics.json against the strong edges, and
//      parity — every count equals what its destination page shows, computed
//      with that page's own code (/landscape, /learning, /people, the route
//      chooser, and the shelf page's group headings for all 273 questions);
//   3. every view: each route module of every view in plugins/explore-views/
//      builds byte-identically twice within its budget, and each view's own
//      checks run — scripts/explore-tests/<view-id>.mjs, one file per view
//      (VIEW TESTS below), so no view edits this file;
//   4. determinism: the model and a module built twice are byte-identical.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const require = createRequire(import.meta.url);
const root = path.join(import.meta.dirname, '..');
const explore = require('../plugins/lib/explore-model.js');
const words = require('../plugins/lib/explore-words.js');
const explorePages = require('../plugins/explore-pages.js');
const {docSectionOf, DOC_SECTIONS} = require('../plugins/lib/doc-page-links.js');
const {isLive, isTombstone} = require('../plugins/lib/row-state.js');
const {compareRowNames} = require('../plugins/lib/row-href.js');
const topicPairs = require('../plugins/lib/topic-pairs.js');

const SNAPSHOT = path.join(root, 'scripts', 'fixtures', 'explore-edges.json');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : null;
};
let checks = 0;
const check = (name, fn) => {
  try {
    fn();
  } catch (error) {
    console.error(`test-explore: FAILED — ${name}`);
    throw error;
  }
  checks += 1;
};

// ---------------------------------------------------------------------------
// Inputs

/** Every module materials-index would write for this checkout, in memory. */
async function inProcessModules() {
  const plugin = require('../plugins/materials-index.js')({siteDir: root});
  const modules = {};
  await plugin.contentLoaded({
    actions: {
      createData: async (name, content) => {
        modules[name] = content;
        return name;
      },
    },
  });
  return modules;
}

/** The generated modules the model and the parity checks read, and where they
 * came from. */
async function loadGenerated() {
  const fresh = await inProcessModules();
  const dirOption = option('--generated');
  const dir = path.join(dirOption ? path.resolve(dirOption) : path.join(root, '.docusaurus'), 'materials-index', 'default');
  const onDisk = (name) => (fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), 'utf8') : null);
  const needed = Object.values(explorePages.GENERATED_INPUTS);
  const notes = [];
  let source = 'in-process materials-index';
  let read = (name) => fresh[name];
  if (dirOption) {
    if (!onDisk('landscape.json') || !onDisk('shelf-section-pages.json')) {
      throw new Error(`test-explore: ${dir} holds no landscape.json/shelf-section-pages.json`);
    }
    source = path.relative(root, dir) || dir;
    read = (name) => {
      const text = onDisk(name);
      if (text !== null) return text;
      notes.push(`${name} is not in ${source} (a build from before it existed); taken from an in-process run over this checkout`);
      return fresh[name];
    };
  } else if (needed.every((name) => onDisk(name) !== null)) {
    source = path.relative(root, dir);
    read = (name) => onDisk(name) ?? fresh[name];
  }
  const text = {};
  for (const name of Object.keys(fresh)) text[name] = read(name) ?? fresh[name];
  return {text, fresh, source, notes, fromBuild: source !== 'in-process materials-index' && !dirOption};
}

/** The day this run builds the model as of: EXPLORE_AS_OF when set, else
 * today (UTC) — read once, so the two builds the determinism check compares
 * see one day even across midnight. */
const AS_OF = explorePages.buildAsOf();

function inputFrom(text) {
  const generated = {
    landscape: JSON.parse(text['landscape.json']),
    shelfSectionPages: JSON.parse(text['shelf-section-pages.json']),
    docPageLinks: JSON.parse(text['doc-page-links.json']),
  };
  return explorePages.readExploreInputs(root, generated, explorePages.VIEWS, {asOf: AS_OF});
}

// ---------------------------------------------------------------------------
// Fixtures

const FX = ['fx-a', 'fx-b', 'fx-c', 'fx-d', 'fx-e', 'fx-f'];
const FX_SHELVES = [
  {pillar: 'tools', key: 'fx-tool-shelf', group: 'fx-tool-group'},
  {pillar: 'resources', key: 'fx-course-shelf', group: 'fx-format-group'},
  {pillar: 'resources', key: 'fx-guide-shelf', group: 'fx-subject-group'},
  {pillar: 'opportunities', key: 'fx-grant-shelf', group: 'fx-money-group'},
];
const FX_GLOSSARY = '---\ntitle: Fixture\n---\n\n## The terms\n\n### Fixture term\n\nA fixture, e.g. this one. More.\n\n### Fixture term\n\nSame heading twice gets a suffix.\n';

function fixtureRegistry(overrides = {}) {
  return {
    zones: {list: [{key: 'fx-zone', label: 'Fixture', topics: [...FX]}]},
    questionKinds: {
      pillars: {tools: 'function', opportunities: 'mechanism'},
      groups: {'resources/fx-format-group': 'format', 'resources/fx-subject-group': 'subject'},
      shelves: {},
    },
    evidence: {shelves: ['fx-guide-shelf']},
    security: {topic: 'fx-a', shelves: [], tracks: []},
    opportunities: {standingLifecycles: []},
    startForTopics: {extend: {}},
    tagEdges: {moderateMinZ: null},
    startWith: {understanding: [], jobWords: {}, placeWords: []},
    ...overrides,
  };
}

/** The foundation's own section file for the fixture areas
 * (data/explore/sections/areaMeanings.json on the real data). */
function fixtureMeanings(topics = FX) {
  return {
    areas: Object.fromEntries(
      topics.map((key) => [key, {text: `The fixture area ${key}, in the one plain sentence that says what it holds.`, more: null}]),
    ),
  };
}

let fxSerial = 0;
/** A row on a fixture shelf. */
function fxRow(shelf, topics, extra = {}) {
  fxSerial += 1;
  const id = extra.id ?? `fx-row-${String(fxSerial).padStart(5, '0')}`;
  return {shelf, item: {id, name: extra.name ?? id, topics, external: true, ...extra}};
}

/** The lifecycle vocabulary (validate-landscape.mjs LIFECYCLES) and what
 * datePassed marks of it; the real-data checks prove the second against
 * src/lib/datePassed.ts. */
const FX_LIFECYCLES = ['check', 'closing', 'cohort', 'deadline', 'open', 'retired'];
const FX_DATED = ['closing', 'deadline'];
/** The fixture's LEVEL_ORDER; one check swaps in levels of its own to show the
 * model reads them from vocab. */
const FX_LEVELS = ['newcomer', 'intermediate', 'advanced', 'varies'];
/** The day every fixture model is built as of (a fixed date: the fixtures
 * never read the clock). */
const FX_AS_OF = '2026-09-29';
/** The languages and countries a fixture reason line may name. */
const FX_LANGUAGES = ['English', 'Korean', 'Spanish'];
const FX_COUNTRIES = ['Japan', 'Uganda'];

function fixtureInput({
  rows,
  people = [],
  docPageLinks = [],
  intents = {},
  registry,
  topicRoutes = {},
  topicKeys = FX,
  datedLifecycles = FX_DATED,
  levelKeys = FX_LEVELS,
  starterLanes = ['fx-lane'],
  starterLaneHomeTopics = {'fx-lane': null},
  extensions = [],
  viewSections = {},
  docSources = {},
  asOf = FX_AS_OF,
  shelfPageElements = {},
}) {
  const landscape = {
    categories: ['tools', 'resources', 'opportunities'].map((pillar) => ({
      key: pillar,
      groups: uniqueBy(FX_SHELVES.filter((shelf) => shelf.pillar === pillar).map((shelf) => ({key: shelf.group})), 'key'),
      subcategories: FX_SHELVES.filter((shelf) => shelf.pillar === pillar).map((shelf) => ({
        key: shelf.key,
        group: shelf.group,
        intents: intents[shelf.key] ?? null,
        items: rows.filter((row) => row.shelf === shelf.key).map((row) => row.item),
      })),
    })),
  };
  return {
    landscape,
    shelfSectionPages: Object.fromEntries(FX_SHELVES.map((shelf) => [shelf.key, `/docs/fixture/${shelf.key}`])),
    people,
    docPageLinks,
    glossaryMd: FX_GLOSSARY,
    glossaryPermalink: '/docs/fixture/glossary',
    registry: registry ?? fixtureRegistry(),
    vocab: {
      topicKeys,
      skillKeys: ['fx-skill'],
      topicRoutes,
      levelKeys,
      purposeKeys: ['learn', 'build'],
      starterLanes,
      starterLaneHomeTopics,
      lifecyclesProbed: FX_LIFECYCLES,
      datedLifecycles,
      languageNames: FX_LANGUAGES,
      countryNames: FX_COUNTRIES,
    },
    docSources,
    extensions,
    viewSections: {areaMeanings: fixtureMeanings(topicKeys), ...viewSections},
    asOf,
    shelfPageElements,
  };
}

function uniqueBy(list, key) {
  const seen = new Set();
  return list.filter((entry) => !seen.has(entry[key]) && seen.add(entry[key]));
}

/** N rows on the tools shelf where `a` is on na rows, `b` on nb, both on c;
 * the rest carry only `filler`. */
function pairRows({N, na, nb, c, a, b, filler = 'fx-f', shelf = 'fx-tool-shelf'}) {
  const rows = [];
  for (let i = 0; i < c; i += 1) rows.push(fxRow(shelf, [a, b]));
  for (let i = 0; i < na - c; i += 1) rows.push(fxRow(shelf, [a]));
  for (let i = 0; i < nb - c; i += 1) rows.push(fxRow(shelf, [b]));
  for (let i = rows.length; i < N; i += 1) rows.push(fxRow(shelf, [filler]));
  return rows;
}

/** People with the same shape as pairRows. */
function pairPeople({N, na, nb, c, a, b, filler = 'fx-f'}) {
  const people = [];
  const person = (topics) => ({id: `fx-person-${people.length}`, name: `Person ${people.length}`, purpose: 'learn', topics});
  for (let i = 0; i < c; i += 1) people.push(person([a, b]));
  for (let i = 0; i < na - c; i += 1) people.push(person([a]));
  for (let i = 0; i < nb - c; i += 1) people.push(person([b]));
  while (people.length < N) people.push(person([filler]));
  return people;
}

const pairIn = (model, a, b) => model.pairs.find((pair) => pair.id === [a, b].sort().join('--'));

// ---------------------------------------------------------------------------
// 1. The rules, on fixtures

function ruleChecks() {
  check('omission and thin rules: rows render at 5+, are thin at 1-4, omitted at 0', () => {
    assert.equal(explore.stepState(0), 'omitted');
    assert.equal(explore.stepState(1), 'thin');
    assert.equal(explore.stepState(4), 'thin');
    assert.equal(explore.stepState(5), 'full');
    assert.equal(explore.stepState(1234), 'full');
    assert.equal(explore.stepState(0, 'people'), 'omitted');
    assert.equal(explore.stepState(2, 'people'), 'thin');
    assert.equal(explore.stepState(3, 'people'), 'full');
    assert.throws(() => explore.stepState(-1), /whole number/);
    assert.throws(() => explore.stepState(2.5), /whole number/);
    assert.throws(() => explore.stepState(3, 'tiles'), /unknown unit/);
    const plan = explore.planSteps([
      {key: 'parts', count: 12},
      {key: 'evidence', count: 2},
      {key: 'people', count: 3, unit: 'people'},
      {key: 'opportunities', count: 0},
      {key: 'security', count: 5},
    ]);
    assert.deepEqual(plan.steps.map((step) => step.state), ['full', 'thin', 'full', 'omitted', 'full']);
    assert.deepEqual(plan.notShown, [
      {key: 'evidence', count: 2, state: 'thin'},
      {key: 'opportunities', count: 0, state: 'omitted'},
    ], 'the closing line names every step not shown in full, in page order');
  });

  check('entry order: picks, then shelf starts, then name — never size', () => {
    const rows = [
      {id: 'z', name: 'Zeta', pick: false, start: false, count: 9999},
      {id: 'b', name: 'beta', pick: true, start: false},
      {id: 'a2', name: 'alpha', pick: false, start: true},
      {id: 'a1', name: 'Alpha', pick: true, start: true},
      {id: 'cjk', name: '東京', pick: false, start: false},
      {id: 'c', name: 'charlie', pick: false, start: false, adoption: 1e9},
      {id: 'd', name: 'Delta', pick: false, start: true},
      {id: 'a3', name: 'Alpha', pick: false, start: false},
      {id: 'a0', name: 'Alpha', pick: false, start: false},
    ];
    const expected = ['a1', 'b', 'a2', 'd', 'a0', 'a3', 'c', 'z', 'cjk'];
    assert.deepEqual(explore.orderEntries(rows).map((row) => row.id), expected);
    assert.deepEqual(explore.orderEntries([...rows].reverse()).map((row) => row.id), expected, 'input order never matters');
    // The name tie-break is the pages' own comparator (compareRowNames), then
    // the id, so the order is total.
    assert.ok(compareRowNames('Alpha', 'alpha') < 0);
  });

  check('tag edges: strong needs 15 rows, lift 1.5 and z 3 — each at its exact boundary', () => {
    assert.equal(explore.EDGE_MIN_Z, 3);
    assert.equal(topicPairs.RELATED_TOPIC_MIN_ROWS, 15);
    assert.equal(topicPairs.RELATED_TOPIC_MIN_LIFT, 1.5);
    // Clear case: 20 shared rows of 400, lift 2.22, z 3.71.
    let model = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 400, na: 60, nb: 60, c: 20, a: 'fx-a', b: 'fx-b'})}));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, 'strong');
    assert.equal(model.tagEdges.length, 1);
    // Row floor: 14 shared rows (lift 3.5, z 5.0) is no edge; 15 is.
    model = explore.buildExploreModel(fixtureInput({
      rows: pairRows({N: 400, na: 40, nb: 40, c: 14, a: 'fx-a', b: 'fx-b'}),
      people: pairPeople({N: 100, na: 20, nb: 20, c: 20, a: 'fx-a', b: 'fx-b'}),
    }));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').count, 14);
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, null, '14 shared rows is under the floor, whatever the lift');
    model = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 400, na: 40, nb: 40, c: 15, a: 'fx-a', b: 'fx-b'})}));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, 'strong', 'exactly 15 shared rows clears the floor');
    // Lift exactly 1.5 (60 observed / 40 expected, z 3.23) is strong; 59 is not.
    model = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 1000, na: 200, nb: 200, c: 60, a: 'fx-a', b: 'fx-b'})}));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').lift, 1.5);
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, 'strong', 'lift exactly 1.5 counts');
    model = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 1000, na: 200, nb: 200, c: 59, a: 'fx-a', b: 'fx-b'})}));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, null, 'lift 1.475 is neither strong nor (with no people) moderate');
    // z: 15 shared of 100 has lift 1.67 but z 2.10 — not strong.
    model = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 100, na: 30, nb: 30, c: 15, a: 'fx-a', b: 'fx-b'})}));
    const weak = pairIn(model, 'fx-a', 'fx-b');
    assert.ok(weak.lift >= 1.5 && weak.z < 3, `fixture should sit under the z gate (lift ${weak.lift}, z ${weak.z})`);
    assert.equal(weak.strength, null, 'lift above 1.5 on too few rows for z 3 is not strong');
  });

  check('tag edges: moderate needs lift 1.3 on rows AND people, on the same row floor', () => {
    assert.equal(explore.MODERATE_MIN_LIFT, 1.3);
    const rows = pairRows({N: 1000, na: 200, nb: 200, c: 59, a: 'fx-a', b: 'fx-b'});
    // People lift exactly 1.3 (13 observed / 10 expected): moderate.
    let model = explore.buildExploreModel(fixtureInput({rows, people: pairPeople({N: 1000, na: 100, nb: 100, c: 13, a: 'fx-a', b: 'fx-b'})}));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').peopleLift, 1.3);
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, 'moderate', 'people lift exactly 1.3 counts');
    // People lift 1.2: nothing.
    model = explore.buildExploreModel(fixtureInput({rows, people: pairPeople({N: 1000, na: 100, nb: 100, c: 12, a: 'fx-a', b: 'fx-b'})}));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, null);
    // Under the z gate but lift 1.67 with strong people agreement: moderate,
    // the shape of career-and-community × coding-with-a-disability today.
    model = explore.buildExploreModel(fixtureInput({
      rows: pairRows({N: 100, na: 30, nb: 30, c: 15, a: 'fx-a', b: 'fx-b'}),
      people: pairPeople({N: 100, na: 20, nb: 20, c: 10, a: 'fx-a', b: 'fx-b'}),
    }));
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, 'moderate');
    // Rows lift 1.29 with people lift 3: nothing.
    model = explore.buildExploreModel(fixtureInput({
      rows: pairRows({N: 1000, na: 200, nb: 200, c: 51, a: 'fx-a', b: 'fx-b'}),
      people: pairPeople({N: 100, na: 20, nb: 20, c: 12, a: 'fx-a', b: 'fx-b'}),
    }));
    assert.ok(pairIn(model, 'fx-a', 'fx-b').lift < 1.3);
    assert.equal(pairIn(model, 'fx-a', 'fx-b').strength, null);
  });

  check('tag edges: z and lift follow the published formulas', () => {
    const model = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 400, na: 60, nb: 60, c: 20, a: 'fx-a', b: 'fx-b'})}));
    const pair = pairIn(model, 'fx-a', 'fx-b');
    const N = 400;
    const p0 = (60 / N) * (60 / N);
    assert.equal(pair.expected, 9);
    assert.equal(pair.lift, Number((20 / 9).toFixed(2)));
    assert.equal(pair.z, Number(((20 - N * p0) / Math.sqrt(N * p0 * (1 - p0))).toFixed(2)));
    assert.equal(model.pairs.length, (FX.length * (FX.length - 1)) / 2, 'every unordered pair of topics, once');
  });

  check('edge kinds: at least half wins, exactly half counts, ties go to the earlier kind', () => {
    const k = (counts, total) => explore.edgeKind({function: 0, subject: 0, format: 0, mechanism: 0, ...counts}, total).kind;
    assert.equal(k({function: 7, subject: 3, format: 10}, 20), 'used', 'function + subject exactly 50% is used (and wins the tie with taught)');
    assert.equal(k({function: 9, format: 10, mechanism: 1}, 20), 'taught', 'format exactly 50% is taught');
    assert.equal(k({mechanism: 10, format: 10}, 20), 'taught', 'taught before funded on an exact tie');
    assert.equal(k({mechanism: 11, format: 9}, 20), 'funded');
    assert.equal(k({function: 10, format: 10, mechanism: 1}, 21), 'mixed', 'just under half on every side is mixed');
    assert.equal(k({function: 156, subject: 0, format: 128, mechanism: 32}, 316), 'mixed', '49.4% is under half, however it rounds');
    assert.equal(k({}, 0), 'mixed');
    // Wired through the model: 20 shared rows, 10 on a format shelf, 10 tools.
    const rows = [
      ...Array.from({length: 10}, () => fxRow('fx-course-shelf', ['fx-a', 'fx-b'])),
      ...Array.from({length: 10}, () => fxRow('fx-tool-shelf', ['fx-a', 'fx-b'])),
      ...Array.from({length: 380}, () => fxRow('fx-tool-shelf', ['fx-f'])),
    ];
    const model = explore.buildExploreModel(fixtureInput({rows}));
    assert.equal(model.tagEdges[0].kind, 'used');
    assert.deepEqual(model.tagEdges[0].kindCounts, {function: 10, subject: 0, format: 10, mechanism: 0});
  });

  check('question home and alsoIn', () => {
    const s = (entries) => entries.map(([topic, count, first]) => ({topic, count, first}));
    assert.deepEqual(explore.questionHome(s([['fx-a', 3, 1], ['fx-b', 2, 2]]), 6), {home: 'fx-a', alsoIn: []}, 'exactly half and exactly 3 rows is home');
    assert.deepEqual(explore.questionHome(s([['fx-a', 2, 2]]), 4), {home: null, alsoIn: ['fx-a']}, 'half of a 4-row question is too few rows for a home, still also-in');
    assert.deepEqual(explore.questionHome(s([['fx-a', 3, 3]]), 7), {home: null, alsoIn: []}, '3 of 7 is under half');
    assert.deepEqual(explore.questionHome(s([['fx-a', 4, 1], ['fx-b', 4, 3]]), 6), {home: 'fx-b', alsoIn: ['fx-a']}, 'a tie goes to the topic more rows list first');
    assert.deepEqual(explore.questionHome(s([['fx-a', 4, 2], ['fx-b', 4, 2]]), 6), {home: 'fx-a', alsoIn: ['fx-b']}, 'then to TOPIC_LABELS order');
    assert.deepEqual(explore.questionHome(s([['fx-a', 5, 0], ['fx-b', 6, 6]]), 8), {home: 'fx-b', alsoIn: ['fx-a']}, 'more rows beats more first mentions');
    // Wired through the model, with the shelf's own first-match rule.
    const intents = {
      'fx-tool-shelf': {
        restLabel: 'Everything else',
        groups: [
          {key: 'first', question: 'Do the first thing', match: {track: ['fx-track-1']}, starts: ['fx-q-start', 'fx-q-retired', 'fx-q-elsewhere']},
          {key: 'second', question: 'Do the second thing', match: {track: ['fx-track-1', 'fx-track-2']}},
          {key: 'empty', question: 'Nothing matches this', match: {track: ['fx-track-9']}},
        ],
      },
    };
    const rows = [
      fxRow('fx-tool-shelf', ['fx-a', 'fx-b'], {id: 'fx-q-start', track: 'fx-track-1', routeStart: true}),
      fxRow('fx-tool-shelf', ['fx-a'], {track: 'fx-track-1'}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-a'], {track: 'fx-track-1'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-q-retired', track: 'fx-track-1', lifecycle: 'retired'}),
      fxRow('fx-tool-shelf', ['fx-c'], {track: 'fx-track-2'}),
      fxRow('fx-tool-shelf', ['fx-c'], {id: 'fx-q-elsewhere', track: 'fx-track-2'}),
      fxRow('fx-tool-shelf', ['fx-c'], {track: 'fx-track-3'}),
      fxRow('fx-course-shelf', ['fx-d'], {track: 'fx-lectures'}),
    ];
    const model = explore.buildExploreModel(fixtureInput({rows, intents}));
    const q = (id) => model.questions.find((line) => line.id === `fx-tool-shelf/${id}`);
    assert.equal(q('first').count, 3, 'a retired row is not counted, as on ShelfRoutes');
    assert.equal(q('first').catalogueCount, 4, 'the shelf module still holds the retired row, drawn there marked');
    assert.deepEqual(explore.questionHandoff(q('first')), {href: q('first').anchor, count: 3, population: 'catalogue'}, 'beside q.anchor goes the heading\'s own number, its live rows');
    assert.equal(q('first').home, 'fx-a');
    assert.deepEqual(q('first').alsoIn, ['fx-b']);
    assert.deepEqual(q('first').starts, ['fx-q-start'], 'starts are the authored ones that are live rows in this group');
    assert.equal(q('first').anchor, '/docs/fixture/fx-tool-shelf#shelf-group-fx-tool-shelf-first');
    assert.equal(q('second').count, 2, 'first match wins: fx-track-1 rows stay in the first group');
    assert.equal(q('second').home, null, '2 rows is too few for a home');
    assert.equal(q('empty').count, 0);
    assert.equal(q('empty').anchor, null, 'an empty group renders no anchor, so none is offered');
    assert.equal(model.questions[0].kind, 'function');
    const rest = model.restLines.find((line) => line.shelf === 'fx-tool-shelf');
    assert.equal(rest.count, 1);
    assert.equal(rest.catalogueCount, 1);
    assert.equal(rest.anchor, '/docs/fixture/fx-tool-shelf#shelf-group-fx-tool-shelf-rest');
    const track = model.trackLines.find((line) => line.shelf === 'fx-course-shelf');
    assert.equal(track.track, 'fx-lectures');
    assert.equal(track.kind, 'format');
    assert.equal(track.anchor, '/docs/fixture/fx-course-shelf#shelf-fx-course-shelf');
    assert.deepEqual(model.topics['fx-a'].questions.home, ['fx-tool-shelf/first']);

    // A track line links its own group when its shelf is rendered by a
    // <ShelfLandscape> that also renders a shelf with intents (that element
    // opens on the intent axis and gives every other shelf a group per
    // track); on its own, or beside other track-only shelves, the shelf's
    // heading. Per element: one page may hold several.
    const pages = {'fx-course-shelf': '/docs/fixture/p', 'fx-tool-shelf': '/docs/fixture/p', 'fx-guide-shelf': '/docs/fixture/p', 'fx-grant-shelf': '/docs/fixture/q'};
    const withElements = (elements) => {
      const input = fixtureInput({rows, intents, shelfPageElements: elements});
      const built = explore.buildExploreModel({...input, shelfSectionPages: pages});
      return built.trackLines.find((line) => line.shelf === 'fx-course-shelf').anchor;
    };
    assert.equal(withElements({'/docs/fixture/p': [['fx-tool-shelf', 'fx-course-shelf']]}), '/docs/fixture/p#shelf-group-fx-course-shelf-fx-lectures');
    assert.equal(withElements({'/docs/fixture/p': [['fx-tool-shelf'], ['fx-course-shelf']]}), '/docs/fixture/p#shelf-fx-course-shelf', 'a separate element that opens on tracks renders no group id');
    assert.equal(withElements({'/docs/fixture/p': [['fx-guide-shelf', 'fx-course-shelf']]}), '/docs/fixture/p#shelf-fx-course-shelf');
    assert.equal(withElements({}), '/docs/fixture/p#shelf-fx-course-shelf', 'unknown elements: the heading, which always exists');
    const {shelfElementsIn} = require('../plugins/lib/shelf-mounts.js');
    const page = [
      "import a from '@generated/materials-index/default/shelf-one.json';",
      "import b from '@generated/materials-index/default/shelf-two.json';",
      "import c from '@generated/materials-index/default/shelf-three.json';",
      '<ShelfRoutes data={c} />',
      '<ShelfLandscape data={[a, b]} />',
      '<ShelfLandscape data={[c]} initialTopic="x" />',
    ].join('\n');
    assert.deepEqual(shelfElementsIn(page), [['one', 'two'], ['three']], 'each element with the shelves it renders; a chooser mounts nothing');
  });

  check('tag edges: the optional moderate z floor holds back weak moderate edges and never touches strong ones', () => {
    // Moderate with z 2.10 (15 shared of 100, lift 1.67; people lift 2.5).
    const input = (moderateMinZ) => fixtureInput({
      rows: [
        ...pairRows({N: 100, na: 30, nb: 30, c: 15, a: 'fx-a', b: 'fx-b'}),
      ],
      people: pairPeople({N: 100, na: 20, nb: 20, c: 10, a: 'fx-a', b: 'fx-b'}),
      registry: fixtureRegistry({tagEdges: {moderateMinZ}}),
    });
    let model = explore.buildExploreModel(input(null));
    let pair = pairIn(model, 'fx-a', 'fx-b');
    assert.equal(pair.strength, 'moderate');
    assert.equal(pair.heldBackByZ, false, 'no floor: nothing held back');
    assert.equal(model.thresholds.moderateMinZ, null);
    model = explore.buildExploreModel(input(1.96));
    pair = pairIn(model, 'fx-a', 'fx-b');
    assert.equal(pair.z, 2.1);
    assert.equal(pair.strength, 'moderate', 'z 2.10 clears a 1.96 floor');
    model = explore.buildExploreModel(input(2.5));
    pair = pairIn(model, 'fx-a', 'fx-b');
    assert.equal(pair.strength, null, 'z 2.10 is under a 2.5 floor: not an edge in any view');
    assert.equal(pair.heldBackByZ, true, 'and the pair says why');
    assert.equal(model.tagEdges.length, 0);
    assert.equal(model.thresholds.moderateMinZ, 2.5);
    // The floor compares the unrounded z: a floor equal to it keeps the edge.
    const p0 = (30 / 100) * (30 / 100);
    const exactZ = (15 - 100 * p0) / Math.sqrt(100 * p0 * (1 - p0));
    assert.equal(pairIn(explore.buildExploreModel(input(exactZ)), 'fx-a', 'fx-b').strength, 'moderate', 'exactly at the floor counts');
    // A strong edge (z 3.71) is strong under any floor.
    const strong = explore.buildExploreModel(fixtureInput({rows: pairRows({N: 400, na: 60, nb: 60, c: 20, a: 'fx-a', b: 'fx-b'}), registry: fixtureRegistry({tagEdges: {moderateMinZ: 99}})}));
    assert.equal(pairIn(strong, 'fx-a', 'fx-b').strength, 'strong');
    assert.equal(pairIn(strong, 'fx-a', 'fx-b').heldBackByZ, false);
  });

  check('learning ladders: /learning counts for hand-offs; the rungs leave out the evidence shelves', () => {
    const r = (shelf, level, extra = {}) => fxRow(shelf, ['fx-a'], {level, ...extra});
    const rows = [
      ...Array.from({length: 4}, () => r('fx-course-shelf', 'newcomer')),
      r('fx-guide-shelf', 'newcomer'), // the evidence shelf in fixtureRegistry
      r('fx-guide-shelf', 'advanced'),
      r('fx-guide-shelf', 'advanced'),
      r('fx-course-shelf', 'advanced', {lifecycle: 'retired'}),
      r('fx-course-shelf', 'intermediate', {name: 'B course'}),
      r('fx-course-shelf', 'intermediate', {name: 'A course'}),
      r('fx-course-shelf', 'intermediate', {name: 'Z pick', landmark: 'x'}),
      r('fx-course-shelf', 'intermediate'),
      r('fx-course-shelf', 'intermediate'),
      r('fx-tool-shelf', 'newcomer'), // a tool is not on /learning
      r('fx-course-shelf', undefined),
    ];
    const model = explore.buildExploreModel(fixtureInput({rows}));
    const t = model.topics['fx-a'];
    assert.deepEqual(t.ladder.learning, {newcomer: 5, intermediate: 5, advanced: 2, varies: 0, unstated: 1}, 'what /learning?topic=&level= shows: live resources, evidence shelves included');
    assert.deepEqual(t.ladder.withoutEvidence, {newcomer: 4, intermediate: 5, advanced: 0, varies: 0, unstated: 1});
    const newcomer = explore.learnRung(model, 'fx-a', 'newcomer');
    // ONE printed number per level: /learning's. The rung without the
    // evidence shelves decides the state and the names, and is not returned.
    assert.deepEqual(
      {count: newcomer.count, href: newcomer.href, population: newcomer.population, state: newcomer.state, named: newcomer.rowIds.length},
      {count: 5, href: '/learning?topic=fx-a&level=newcomer', population: 'learning', state: 'thin', named: 4},
      'five on /learning is the number printed; four course rows make the rung thin and are the ones it names',
    );
    assert.deepEqual(Object.keys(newcomer).sort(), ['count', 'examples', 'href', 'level', 'needsScript', 'noneMainly', 'population', 'rowIds', 'state'], 'no second count leaves learnRung');
    assert.ok(newcomer.examples.every((id) => newcomer.rowIds.includes(id)), 'the names it may use are rung rows');
    assert.equal(typeof newcomer.noneMainly, 'boolean', 'a state, not a number');
    assert.equal(t.rungs.newcomer.evidenceFree, 4);
    const advanced = explore.learnRung(model, 'fx-a', 'advanced');
    assert.deepEqual([advanced.count, advanced.state, advanced.rowIds.length], [2, 'omitted', 0], 'two benchmark papers do not make an advanced rung, and the page still prints /learning\'s 2');
    const intermediate = explore.learnRung(model, 'fx-a', 'intermediate');
    assert.equal(intermediate.state, 'full');
    assert.equal(model.rows.find((row) => row.id === intermediate.rowIds[0]).name, 'Z pick', 'rung rows in entry order: picks first');
    assert.deepEqual(intermediate.rowIds.slice(1, 3).map((id) => model.rows.find((row) => row.id === id).name), ['A course', 'B course']);
    assert.throws(() => explore.learnRung(model, 'fx-a', 'expert'), /not one of newcomer, intermediate, advanced, varies/);
    assert.deepEqual(t.ladderPrimary.withoutEvidence.newcomer, 4);
    // The levels are vocab's (LEVEL_ORDER), not a list in the model.
    const own = explore.buildExploreModel(fixtureInput({rows: [r('fx-course-shelf', 'fx-high')], levelKeys: ['fx-low', 'fx-high']}));
    assert.deepEqual(own.levels, ['fx-low', 'fx-high']);
    assert.deepEqual(own.topics['fx-a'].ladder.learning, {'fx-low': 0, 'fx-high': 1, unstated: 0});
    assert.deepEqual(Object.keys(own.topics['fx-a'].rungs), ['fx-low', 'fx-high']);
  });

  check('guide edges: 3 linked live rows per topic among the first two, on 2 guide pages', () => {
    const r = (topics, extra) => fxRow('fx-tool-shelf', topics, extra);
    const ab = [r(['fx-a', 'fx-b']), r(['fx-b', 'fx-a', 'fx-c']), r(['fx-a', 'fx-b'])];
    const third = [r(['fx-c', 'fx-d', 'fx-a']), r(['fx-c', 'fx-d', 'fx-a']), r(['fx-c', 'fx-d', 'fx-a'])];
    const ac = [r(['fx-a', 'fx-c']), r(['fx-c', 'fx-a']), r(['fx-a', 'fx-c'])];
    const withRetired = [r(['fx-e', 'fx-b']), r(['fx-e', 'fx-b']), r(['fx-e', 'fx-b'], {lifecycle: 'retired'})];
    const ids = (list) => list.map((row) => row.item.id).sort();
    const page = (permalink, section, list, extra = {}) => ({permalink, title: permalink, description: null, section, mountsShelf: false, rowIds: ids(list), ...extra});
    const docPageLinks = [
      page('/docs/handbook/one', 'handbook', ab),
      page('/docs/skills/two', 'skills', ab),
      page('/docs/handbook/third-topic', 'handbook', third),
      page('/docs/learn/collections/list', 'collection', ac),
      page('/docs/tools/chooser', 'tools', ac),
      page('/docs/learn/route', 'learn-route', ac),
      page('/docs/handbook/mounts', 'handbook', ac, {mountsShelf: true}),
      page('/docs/other/route-target', 'other', ac),
      page('/docs/handbook/retired', 'handbook', withRetired),
      page('/docs/handbook/retired-2', 'handbook', withRetired),
      page('/docs/tutorials/tut', 'tutorial', ab),
    ];
    const model = explore.buildExploreModel(fixtureInput({
      rows: [...ab, ...third, ...ac, ...withRetired],
      docPageLinks,
      topicRoutes: {'fx-c': '/docs/other/route-target#section', 'fx-d': '/docs/tools/chooser'},
    }));
    assert.deepEqual(model.guideEdges.map((edge) => [edge.id, edge.pageCount]), [['fx-a--fx-b', 2]],
      'a-b on two guides; a-c only on the route target (collection, tool chooser, shelf-mounting and non-route learn pages do not count); e-b needs 3 LIVE rows');
    const pages = model.guidePages.map((p) => p.permalink);
    assert.ok(pages.includes('/docs/other/route-target'), 'a TOPIC_ROUTES target is a guide whatever its section (its #anchor ignored)');
    assert.ok(!pages.includes('/docs/tools/chooser'), 'a tool chooser is a list, even as a route target');
    assert.ok(!pages.includes('/docs/tutorials/tut'), 'tutorials are not guide sources');
    assert.deepEqual(model.guidePages.find((p) => p.permalink === '/docs/handbook/third-topic').explains, ['fx-c', 'fx-d'], 'a topic listed third does not count');
    assert.deepEqual(model.topics['fx-a'].guides, ['/docs/handbook/one', '/docs/other/route-target', '/docs/skills/two'], 'fewest rows first, then permalink');
  });

  check('people picks: only with a reason — recommended (first two topics), then starter lines (a lane that speaks to the area, or the area among the first two topics); the area\'s own first, names within each; nobody for works alone', () => {
    const rows = [fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-work'}), fxRow('fx-tool-shelf', ['fx-b'], {id: 'fx-other-work'})];
    const people = [
      {id: 'p-rec-third', name: 'Aaron', purpose: 'learn', topics: ['fx-b', 'fx-c', 'fx-a'], recommendedFor: 'x'},
      {id: 'p-works', name: 'Bea', purpose: 'build', topics: ['fx-a'], works: ['fx-work']},
      {id: 'p-lane', name: 'Cy', purpose: 'learn', topics: ['fx-c', 'fx-d', 'fx-a'], startFor: ['fx-lane'], startWhy: 'why'},
      {id: 'p-rec', name: 'Dee', purpose: 'learn', topics: ['fx-b', 'fx-a'], recommendedFor: 'for x'},
      {id: 'p-lane-no-topic', name: 'Eve', purpose: 'learn', topics: ['fx-b'], startFor: ['fx-lane'], startWhy: 'eve why'},
      {id: 'p-works-wrong', name: 'Fay', purpose: 'learn', topics: ['fx-a'], works: ['fx-other-work']},
      {id: 'p-first-two', name: 'Gus', purpose: 'learn', topics: ['fx-a', 'fx-e'], startFor: ['fx-other-lane'], startWhy: 'gus why'},
      {id: 'p-lane-blank', name: 'Hal', purpose: 'learn', topics: ['fx-a'], startFor: ['fx-lane'], startWhy: '  '},
      {id: 'p-rec-own', name: 'Zed', purpose: 'learn', topics: ['fx-a'], recommendedFor: 'zed for'},
    ];
    const registry = fixtureRegistry({startForTopics: {extend: {'fx-lane': ['fx-a']}}});
    let model = explore.buildExploreModel(fixtureInput({rows, people, registry, starterLanes: ['fx-lane', 'fx-other-lane'], starterLaneHomeTopics: {'fx-lane': null, 'fx-other-lane': null}}));
    assert.deepEqual(model.problems, []);
    const picks = model.topics['fx-a'].people.picks;
    assert.deepEqual(
      picks.map((p) => [p.id, p.tier]),
      [['p-rec-own', 'recommended'], ['p-rec', 'recommended'], ['p-first-two', 'start'], ['p-lane', 'start']],
      'the area\'s own people first in each tier (Zed before Dee; Gus before Cy), then by name; Bea and Fay (works only) and Hal (a blank line) are never named',
    );
    assert.deepEqual(picks.map((p) => p.reason), ['zed for', 'for x', 'gus why', 'why'], 'every named person carries the line that says why');
    assert.equal(picks[0].href, '/people#person-p-rec-own');
    assert.equal(model.topics['fx-a'].people.total, 8, 'the rest are the count: N people who cover <area>, in People to follow');
    assert.deepEqual(model.topics['fx-a'].people.byPurpose, {learn: 7, build: 1}, 'purpose counts use the main purpose, as /people filters');
    for (const key of model.topicKeys) for (const pick of model.topics[key].people.picks) assert.ok(pick.reason.trim(), `${key}: ${pick.id} has no reason`);
    // The same pick with NO registry entry, because fx-a is the lane's own
    // homeQuery.topic (STARTER_LANES, through vocab): the registry lists only
    // what a lane adds, and repeating the home topic there is a problem.
    const home = {rows, people, starterLanes: ['fx-lane', 'fx-other-lane'], starterLaneHomeTopics: {'fx-lane': 'fx-a', 'fx-other-lane': null}};
    model = explore.buildExploreModel(fixtureInput(home));
    assert.deepEqual(model.problems, []);
    assert.deepEqual(model.people.laneTopics, {'fx-lane': ['fx-a'], 'fx-other-lane': []});
    assert.deepEqual(model.topics['fx-a'].people.picks.map((p) => [p.id, p.tier]), [['p-rec-own', 'recommended'], ['p-rec', 'recommended'], ['p-first-two', 'start'], ['p-lane', 'start']]);
    model = explore.buildExploreModel(fixtureInput({...home, registry: fixtureRegistry({startForTopics: {extend: {'fx-lane': ['fx-a', 'fx-b']}}})}));
    assert.match(model.problems.join('\n'), /extend\['fx-lane'\] repeats 'fx-a', the lane's own homeQuery\.topic/);
    assert.deepEqual(model.people.laneTopics, {'fx-lane': ['fx-a', 'fx-b'], 'fx-other-lane': []}, 'home topic first, then extensions, once each');
    assert.deepEqual(
      model.topics['fx-b'].people.picks.map((p) => [p.id, p.tier]),
      [['p-rec-third', 'recommended'], ['p-rec', 'recommended'], ['p-lane-no-topic', 'start']],
      'an extension names a lane starter who carries the topic and has a line (Eve); both recommendations are fx-b first, so by name',
    );
  });

  check('people picks: those for one language or place after the rest, as Start with orders its picks — every language other than English, or a line naming a language, country or place word; still named, never dropped', () => {
    const rows = [fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-work'})];
    const people = [
      {id: 'p-rec-korean', name: 'Ada', purpose: 'learn', topics: ['fx-a'], languages: ['ko'], recommendedFor: 'Newcomers to the area'},
      {id: 'p-rec-neutral', name: 'Bo', purpose: 'learn', topics: ['fx-a'], languages: ['en'], recommendedFor: 'Anyone starting out'},
      {id: 'p-start-spanish', name: 'Cid', purpose: 'learn', topics: ['fx-a'], languages: ['en', 'es'], startFor: ['fx-lane'], startWhy: 'Free courses in Spanish from zero'},
      {id: 'p-start-place', name: 'Dot', purpose: 'learn', topics: ['fx-a'], startFor: ['fx-lane'], startWhy: 'Meetups for students in Uganda'},
      {id: 'p-start-neutral', name: 'Eli', purpose: 'learn', topics: ['fx-a'], languages: ['en-GB', 'de'], startFor: ['fx-lane'], startWhy: 'Writes long posts on the area'},
      {id: 'p-start-none', name: 'Flo', purpose: 'learn', topics: ['fx-a'], startFor: ['fx-lane'], startWhy: 'No languages listed, no place named'},
    ];
    const registry = fixtureRegistry({startForTopics: {extend: {'fx-lane': ['fx-a']}}});
    const model = explore.buildExploreModel(fixtureInput({rows, people, registry}));
    assert.deepEqual(model.problems, []);
    const picks = model.topics['fx-a'].people.picks;
    assert.deepEqual(
      picks.map((p) => [p.id, p.tier, p.placeSpecific]),
      [
        ['p-rec-neutral', 'recommended', false],
        ['p-start-neutral', 'start', false],
        ['p-start-none', 'start', false],
        ['p-rec-korean', 'recommended', true],
        ['p-start-spanish', 'start', true],
        ['p-start-place', 'start', true],
      ],
      'no one language or place first (recommended, then starter lines, then name); then Korean only, a language and a country named in the line — still named, in the same tiers and name order',
    );
    assert.equal(model.topics['fx-a'].people.placeSpecific, 3);
  });

  check('the registry checker is not blind', () => {
    const base = fixtureInput({rows: [fxRow('fx-tool-shelf', ['fx-a'], {track: 'fx-track'})]});
    assert.deepEqual(explore.buildExploreModel(base).problems, [], 'the fixture registry itself is clean');
    const problemsWith = (overrides) => explore.buildExploreModel({...base, registry: fixtureRegistry(overrides)}).problems.join('\n');
    assert.match(problemsWith({zones: {list: [{key: 'z1', label: 'Z', topics: FX.slice(1)}]}}), /'fx-a' is in no zone/);
    assert.match(problemsWith({zones: {list: [{key: 'z1', label: 'Z', topics: FX}, {key: 'z2', label: 'Z2', topics: ['fx-a']}]}}), /'fx-a' is in zones 'z1' and 'z2'/);
    assert.match(problemsWith({zones: {list: [{key: 'z1', label: 'Z', topics: [...FX, 'fx-nope']}]}}), /'fx-nope', which is not a TOPIC_LABELS key/);
    assert.match(problemsWith({areaTerms: {map: {}}}), /registry\.json holds 'areaTerms', which moved on 2026-09-29 to data\/explore\/sections\/areaMeanings\.json/, 'the old glossary-term map is refused, not silently ignored');
    assert.match(problemsWith({areaMeanings: {areas: {}}}), /'areaMeanings', a foundation section kept in its own file/);
    assert.match(problemsWith({evidence: {shelves: ['fx-missing-shelf']}}), /'fx-missing-shelf', which is not a shelf/);
    assert.match(problemsWith({security: {topic: 'fx-a', shelves: [], tracks: ['fx-no-track']}}), /'fx-no-track', which no row carries/);
    assert.match(problemsWith({questionKinds: {pillars: {tools: 'vibes'}}}), /'vibes' is not one of/);
    assert.match(problemsWith({questionKinds: {pillars: {}}}), /shelf 'fx-tool-shelf' resolves to no question kind/);
    assert.match(problemsWith({startForTopics: {map: {'fx-lane': []}}}), /unknown key 'map'.*became 'extend'/, 'the old full copy of the lanes is refused, not silently ignored');
    assert.match(problemsWith({startForTopics: {extend: {'fx-no-lane': ['fx-a']}}}), /lane 'fx-no-lane', which is not in STARTER_LANES/);
    assert.match(problemsWith({startForTopics: {extend: {'fx-lane': []}}}), /must be a non-empty list \(omit a lane that adds nothing\)/);
    assert.match(problemsWith({startForTopics: {extend: {'fx-lane': ['fx-nope']}}}), /'fx-nope', which is not a TOPIC_LABELS key/);
    assert.match(problemsWith({startForTopics: {extend: {'fx-lane': ['fx-a', 'fx-a']}}}), /lists 'fx-a' twice/);
    assert.match(problemsWith({startForTopics: undefined}), /startForTopics must be an object/);
    assert.match(problemsWith({tagEdges: {moderateMinZ: 'high'}}), /moderateMinZ must be null \(no floor\) or a number/);
    assert.match(problemsWith({tagEdges: {moderateMinZ: -1}}), /moderateMinZ must be null/);
    assert.match(problemsWith({tagEdges: {moderateMinZ: null, strongMinZ: 2}}), /tagEdges has an unknown key 'strongMinZ'/, 'the strong gate is not a registry setting');
    assert.equal(problemsWith({tagEdges: {moderateMinZ: 1.96}}), '');
    assert.match(problemsWith({opportunities: {standingLifecycles: ['open']}}), /'open', which no opportunity carries/);
    assert.match(problemsWith({opportunities: {openLifecycles: []}}), /unknown key 'openLifecycles'.*renamed standingLifecycles/, 'the old key is refused, not silently ignored');
    assert.match(problemsWith({opportunities: {}}), /standingLifecycles must be a list/);
    assert.match(problemsWith({mystery: {}}), /unknown section 'mystery'/);
    // Nothing a single view owns is pre-registered: these were the
    // foundation's until the views declared their own sections.
    assert.match(problemsWith({terms: {list: []}}), /unknown section 'terms'/);
    assert.match(problemsWith({headingPages: {list: []}}), /unknown section 'headingPages'/);
    const viewSectionNames = explorePages.viewExtensions(explorePages.VIEWS).map((extension) => extension.section?.name).filter(Boolean);
    assert.ok(viewSectionNames.length >= 4, `the views declare their sections (${viewSectionNames.join(', ')})`);
    assert.ok(!explore.FOUNDATION_SECTIONS.some((name) => ['terms', 'headingPages', ...viewSectionNames].includes(name)));
    const noLevels = explore.buildExploreModel({...base, vocab: {...base.vocab, levelKeys: []}});
    assert.match(noLevels.problems.join('\n'), /vocab\.levelKeys is empty/);
  });

  check('the registry checker: startWith and questionHomes name nothing that is not there', () => {
    const rows = [
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-sw-own', track: 't1', recommendedFor: 'Anyone starting with fx-a'}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-a'], {id: 'fx-sw-job', track: 't1', recommendedFor: 'Adding retrieval to an app'}),
      fxRow('fx-tool-shelf', ['fx-b'], {id: 'fx-sw-other', track: 't1', recommendedFor: 'Readers in Ugandan schools'}),
    ];
    const base = fixtureInput({rows});
    const problemsWith = (startWith) => explore.buildExploreModel({...base, registry: fixtureRegistry({startWith})}).problems.join('\n');
    const clean = {understanding: ['fx-a'], jobWords: {'fx-a': ['retrieval']}, placeWords: ['Ugandan']};
    assert.equal(problemsWith(clean), '', 'a job word that admits a pick and a place word a row names are clean');
    assert.match(problemsWith(undefined), /startWith must be an object/);
    assert.match(problemsWith({...clean, pickWords: []}), /startWith has an unknown key 'pickWords'/);
    assert.match(problemsWith({...clean, understanding: ['fx-nope']}), /understanding names 'fx-nope', which is not a TOPIC_LABELS key/);
    assert.match(problemsWith({...clean, understanding: ['fx-a', 'fx-a']}), /understanding lists 'fx-a' twice/);
    assert.match(problemsWith({...clean, understanding: 'fx-a'}), /understanding must be a list/);
    assert.match(problemsWith({...clean, jobWords: {'fx-nope': ['x']}}), /jobWords names 'fx-nope'/);
    assert.match(problemsWith({...clean, jobWords: {'fx-a': []}}), /must be a non-empty list/);
    assert.match(problemsWith({...clean, jobWords: {'fx-a': ['retrieval', 'Retrieval']}}), /lists 'Retrieval' twice/, 'job words compare in any case');
    assert.match(problemsWith({...clean, jobWords: {'fx-a': ['re.*']}}), /a word or phrase of letters/);
    assert.match(problemsWith({...clean, jobWords: {'fx-a': ['vector search']}}), /'vector search', which no live pick tagged 'fx-a'.*admits nothing/);
    assert.match(problemsWith({...clean, jobWords: {'fx-a': ['starting']}}), /'starting', which no live pick.*admits nothing/, "a word only the area's own picks hold admits nothing new");
    assert.match(problemsWith({...clean, placeWords: ['ugandan']}), /a capitalised place name/);
    assert.match(problemsWith({...clean, placeWords: ['Korean']}), /repeats 'Korean', a language or country/);
    assert.match(problemsWith({...clean, placeWords: ['Martian']}), /'Martian', which no live row's recommendedFor or landmark names/);
    assert.match(problemsWith({...clean, placeWords: 'Ugandan'}), /placeWords must be a list/);

    // questionHomes: the rule gives fx-a (3 of 5); fx-b is on 3 and first on 1.
    const intents = {'fx-tool-shelf': {groups: [{key: 'g', question: 'Q', match: {track: ['tq']}}]}};
    const qRows = [
      fxRow('fx-tool-shelf', ['fx-a', 'fx-b'], {track: 'tq'}),
      fxRow('fx-tool-shelf', ['fx-a', 'fx-b'], {track: 'tq'}),
      fxRow('fx-tool-shelf', ['fx-a'], {track: 'tq'}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-c'], {track: 'tq'}),
      fxRow('fx-tool-shelf', ['fx-c'], {track: 'tq'}),
    ];
    const qBase = fixtureInput({rows: qRows, intents});
    const homes = (questionHomes) => explore.buildExploreModel({...qBase, registry: fixtureRegistry({questionHomes})});
    const why = 'A person read the rows and says where a reader looks for this question.';
    assert.equal(homes(undefined).questions[0].home, 'fx-a', 'the rule, with no override');
    const moved = homes({'fx-tool-shelf/g': {home: 'fx-b', why}});
    assert.deepEqual(moved.problems, []);
    const line = moved.questions[0];
    assert.deepEqual([line.home, line.ruleHome, line.homeBy, line.alsoIn], ['fx-b', 'fx-a', 'registry', ['fx-a']], 'the override moves it; the rule home, on 3 of 5, still lists it as shared');
    assert.deepEqual(moved.topics['fx-b'].questions.home, ['fx-tool-shelf/g']);
    assert.deepEqual(moved.topics['fx-a'].questions.home, []);
    assert.deepEqual(moved.topics['fx-a'].questions.alsoIn, ['fx-tool-shelf/g']);
    const problemsOf = (questionHomes) => homes(questionHomes).problems.join('\n');
    assert.match(problemsOf({'fx-tool-shelf/g': {home: 'fx-a', why}}), /the rule already gives 'fx-a' — the override is stale/);
    assert.match(problemsOf({'fx-tool-shelf/g': {home: 'fx-c', why}}), /home 'fx-c' is on 2 of its 5 live rows; a home needs at least 3/);
    assert.match(problemsOf({'fx-tool-shelf/nope': {home: 'fx-b', why}}), /'fx-tool-shelf\/nope' is not a reader question/);
    assert.match(problemsOf({'fx-tool-shelf/g': {home: 'fx-nope', why}}), /home 'fx-nope' is not a TOPIC_LABELS key/);
    assert.match(problemsOf({'fx-tool-shelf/g': {home: 'fx-b'}}), /needs 'why'/);
    assert.match(problemsOf({'fx-tool-shelf/g': {home: 'fx-b', why: 'It sits at 1.9× what chance would give here.'}}), /why says/);
    assert.match(problemsOf({'fx-tool-shelf/g': {home: 'fx-b', why, colour: 'red'}}), /unknown key 'colour'/);
    assert.match(problemsOf('fx-b'), /questionHomes must be an object/);
    const swapped = qRows.map((row) => ({...row, item: {...row.item, topics: row.item.topics[0] === 'fx-b' ? ['fx-c', 'fx-b'] : row.item.topics}}));
    const notFirst = fixtureInput({rows: swapped, intents});
    const notFirstProblems = explore.buildExploreModel({...notFirst, registry: fixtureRegistry({questionHomes: {'fx-tool-shelf/g': {home: 'fx-b', why}}})}).problems.join('\n');
    assert.match(notFirstProblems, /home 'fx-b' is the main subject \(first topic\) of none of its rows/);
  });

  check('opportunities: a deadline row is never counted as standing; dated windows are listed by day', () => {
    const grant = (lifecycle, extra = {}) => fxRow('fx-grant-shelf', ['fx-a'], {lifecycle, ...extra});
    const rows = [
      grant('open', {id: 'fx-open', name: 'Standing grant'}),
      grant('deadline', {id: 'fx-late', name: 'Aardvark fund', lifecycleDate: '2026-11-03 at 12:00 CET — two funds'}),
      grant('deadline', {id: 'fx-passed', name: 'Zebra fund', lifecycleDate: '2026-09-26'}),
      grant('deadline', {id: 'fx-same-day-b', name: 'Beta fund', lifecycleDate: '2026-10-05'}),
      grant('deadline', {id: 'fx-same-day-a', name: 'Alpha fund', lifecycleDate: '2026-10-05'}),
      grant('deadline', {id: 'fx-same-day-pick', name: 'Yak fund', lifecycleDate: '2026-10-05', landmark: 'x'}),
      grant('closing', {id: 'fx-closing', name: 'Closing service', lifecycleDate: null}),
      grant('cohort', {id: 'fx-cohort', lifecycleDate: '2026-01-01'}),
      grant('check', {id: 'fx-check'}),
      grant(undefined, {id: 'fx-none'}),
      grant('retired', {id: 'fx-gone'}),
      grant('open', {id: 'fx-open-tool-topic-b', topics: ['fx-b']}),
    ];
    const registry = fixtureRegistry({opportunities: {standingLifecycles: ['open']}});
    let model = explore.buildExploreModel(fixtureInput({rows, registry}));
    assert.deepEqual(model.problems, []);
    const opp = model.topics['fx-a'].opportunities;
    assert.deepEqual(opp.standing, ['fx-open'], "standing is lifecycle 'open' only: no deadline, closing, cohort, check or unset row");
    assert.deepEqual(
      opp.dated,
      [
        {id: 'fx-passed', lifecycle: 'deadline', lifecycleDate: '2026-09-26'},
        {id: 'fx-same-day-pick', lifecycle: 'deadline', lifecycleDate: '2026-10-05'},
        {id: 'fx-same-day-a', lifecycle: 'deadline', lifecycleDate: '2026-10-05'},
        {id: 'fx-same-day-b', lifecycle: 'deadline', lifecycleDate: '2026-10-05'},
        {id: 'fx-late', lifecycle: 'deadline', lifecycleDate: '2026-11-03 at 12:00 CET — two funds'},
        {id: 'fx-closing', lifecycle: 'closing', lifecycleDate: null},
      ],
      'earliest day first (a passed one too: the page marks it), entry order within a day, no day last; the date verbatim',
    );
    assert.deepEqual(opp.count, {catalogue: 11, stats: 10}, 'a retired row is in neither list, nor in the live count');
    assert.deepEqual(model.opportunities, {standingLifecycles: ['open'], datedLifecycles: ['closing', 'deadline'], nameableFrom: '2026-10-13'});

    // NAMED AT BUILD (asOf 2026-09-29): standing first; a dated window only
    // when its day is 14 or more days on (2026-10-13 or later). The passed
    // one, the three six days off and the closing one with no day are held
    // back from the names — and still in every count and in `dated`.
    assert.equal(model.asOf, FX_AS_OF);
    // (fx-a is the fixture registry's security area, which places nothing
    // here, so placing first moves nothing: see the next check.)
    assert.deepEqual(opp.named, {standing: ['fx-open'], dated: [{id: 'fx-late', lifecycle: 'deadline', lifecycleDate: '2026-11-03 at 12:00 CET — two funds'}], heldBack: 5, placedFirst: true});
    assert.deepEqual(explore.namedOpportunities(model, 'fx-a', 5), {standing: ['fx-open'], dated: [opp.named.dated[0]], heldBack: 5, nameableFrom: '2026-10-13', placedFirst: true});
    assert.deepEqual(explore.namedOpportunities(model, 'fx-a', 1).dated, [], 'standing entries take the slots first');
    const rowOf = (id) => model.rows.find((row) => row.id === id);
    assert.equal(explore.nameableAtBuild(model, rowOf('fx-passed')), false, 'passed');
    assert.equal(explore.nameableAtBuild(model, rowOf('fx-same-day-a')), false, 'six days off');
    assert.equal(explore.nameableAtBuild(model, rowOf('fx-closing')), false, 'a dated window with no day cannot be judged, so it is not named');
    assert.equal(explore.nameableAtBuild(model, rowOf('fx-late')), true);
    assert.equal(explore.nameableAtBuild(model, rowOf('fx-open')), true, 'a standing row is always nameable');
    assert.equal(explore.nameableAtBuild(model, rowOf('fx-cohort')), true, "a cohort's date is not its end (datePassed never marks it)");
    assert.deepEqual(explore.nameableFirst(model, ['fx-passed', 'fx-open', 'fx-closing', 'fx-late']), ['fx-open', 'fx-late', 'fx-passed', 'fx-closing']);
    // The boundary: exactly 14 days on is named; 13 is not. Counts never move.
    for (const [asOf, named] of [
      ['2026-09-21', ['fx-same-day-pick', 'fx-same-day-a', 'fx-same-day-b', 'fx-late']],
      ['2026-09-22', ['fx-late']],
      ['2026-09-01', ['fx-passed', 'fx-same-day-pick', 'fx-same-day-a', 'fx-same-day-b', 'fx-late']],
      ['2026-10-20', ['fx-late']],
      ['2026-10-21', []],
    ]) {
      const other = explore.buildExploreModel(fixtureInput({rows, registry, asOf}));
      const o = other.topics['fx-a'].opportunities;
      assert.deepEqual(o.named.dated.map((entry) => entry.id), named, `as of ${asOf}`);
      assert.deepEqual([o.count, o.dated, o.standing, o.named.standing], [opp.count, opp.dated, opp.standing, opp.named.standing], `as of ${asOf}: counts and lists unchanged`);
      assert.equal(o.named.heldBack, o.dated.length - named.length);
    }
    // The day is required, and must be a real one: the model reads no clock.
    const noDay = fixtureInput({rows, registry});
    delete noDay.asOf;
    assert.throws(() => explore.buildExploreModel(noDay), /asOf must be a day as YYYY-MM-DD/);
    assert.throws(() => explore.buildExploreModel(fixtureInput({rows, registry, asOf: '2026-02-30'})), /is not a calendar day/);
    assert.throws(() => explore.buildExploreModel(fixtureInput({rows, registry, asOf: '2026-9-29'})), /YYYY-MM-DD/);
    assert.equal(explore.addDays('2026-12-25', 14), '2027-01-08');
    assert.equal(explore.addDays('2028-02-15', 14), '2028-02-29', 'a leap day');
    // The plugin's day: EXPLORE_AS_OF when set, else the UTC day of `now`.
    assert.equal(explorePages.buildAsOf({}, new Date(Date.UTC(2026, 8, 29, 23, 59))), '2026-09-29');
    assert.equal(explorePages.buildAsOf({EXPLORE_AS_OF: '2027-01-02'}, new Date(Date.UTC(2026, 8, 29))), '2027-01-02');
    assert.equal(explorePages.buildAsOf({EXPLORE_AS_OF: ''}, new Date(Date.UTC(2026, 8, 29))), '2026-09-29', 'an empty override is no override');
    assert.throws(() => explorePages.buildAsOf({EXPLORE_AS_OF: 'tomorrow'}), /EXPLORE_AS_OF must be a day/);

    // The defect this guards: 'deadline' named as standing. The checker
    // refuses it, and the model still never lists a dated row as standing.
    model = explore.buildExploreModel(fixtureInput({rows, registry: fixtureRegistry({opportunities: {standingLifecycles: ['open', 'deadline', 'closing']}})}));
    assert.match(model.problems.join('\n'), /standingLifecycles names 'deadline', a window that ends on its date/);
    assert.match(model.problems.join('\n'), /standingLifecycles names 'closing', a window that ends on its date/);
    assert.deepEqual(model.topics['fx-a'].opportunities.standing, ['fx-open'], 'a dated row is never standing, whatever the registry says');
    assert.equal(model.topics['fx-a'].opportunities.dated.length, 6);
    // The dated set is datePassed's, through vocab. A vocab that never asked
    // about a lifecycle the rows carry is a problem, not an empty dated list.
    const input = fixtureInput({rows, registry});
    model = explore.buildExploreModel({...input, vocab: {...input.vocab, lifecyclesProbed: [], datedLifecycles: []}});
    assert.match(model.problems.join('\n'), /never asked datePassed about lifecycle 'deadline'/);
  });

  check('opportunities in the security area: what the Hub places on its security shelves or tracks is named first; no other area moves', () => {
    // The defect this guards: /explore/ai-safety-security named a digital-
    // security helpline (on a communities shelf, merely tagged) before the
    // bug bounties and contests the Hub files on its security tracks.
    const opening = (topics, extra) => fxRow('fx-grant-shelf', topics, {lifecycle: 'open', ...extra});
    const rows = [
      opening(['fx-b'], {id: 'fx-helpline', name: 'Aardvark helpline'}),
      opening(['fx-b'], {id: 'fx-paid-bounty', name: 'Beta bounty', track: 'fx-sec-track', cost: 'paid'}),
      opening(['fx-c', 'fx-b'], {id: 'fx-other-bounty', name: 'Gamma bounty', track: 'fx-sec-track'}),
      opening(['fx-b'], {id: 'fx-bounty', name: 'Zeta bounty', track: 'fx-sec-track'}),
      opening(['fx-c', 'fx-b'], {id: 'fx-other-help', name: 'Delta help'}),
      fxRow('fx-grant-shelf', ['fx-b'], {id: 'fx-sec-dated', name: 'Eta fund', lifecycle: 'deadline', lifecycleDate: '2026-12-01', track: 'fx-sec-track'}),
      fxRow('fx-grant-shelf', ['fx-b'], {id: 'fx-dated', name: 'Alpha fund', lifecycle: 'deadline', lifecycleDate: '2026-11-01'}),
    ];
    const registry = fixtureRegistry({security: {topic: 'fx-b', shelves: [], tracks: ['fx-sec-track']}, opportunities: {standingLifecycles: ['open']}});
    const model = explore.buildExploreModel(fixtureInput({rows, registry}));
    assert.deepEqual(model.problems, []);
    const named = model.topics['fx-b'].opportunities.named;
    assert.equal(named.placedFirst, true);
    assert.deepEqual(
      named.standing,
      ['fx-bounty', 'fx-paid-bounty', 'fx-other-bounty', 'fx-helpline', 'fx-other-help'],
      'placed first; in each part the area\'s own first and paid last',
    );
    assert.deepEqual(named.dated.map((entry) => entry.id), ['fx-sec-dated', 'fx-dated'], 'a placed dated window before an earlier unplaced one');
    assert.deepEqual(explore.namedOpportunities(model, 'fx-b', 2).standing, ['fx-bounty', 'fx-paid-bounty']);
    // Counts and the unnamed lists are unchanged; another area keeps its order.
    const opp = model.topics['fx-b'].opportunities;
    assert.deepEqual(opp.standing, ['fx-helpline', 'fx-paid-bounty', 'fx-other-help', 'fx-other-bounty', 'fx-bounty'], 'entry order, unchanged');
    assert.deepEqual(opp.dated.map((entry) => entry.id), ['fx-dated', 'fx-sec-dated'], 'earliest first, unchanged');
    const other = model.topics['fx-c'].opportunities.named;
    assert.equal(other.placedFirst, false);
    assert.deepEqual(other.standing, ['fx-other-help', 'fx-other-bounty'], 'another area: its own order (entry order here), placement ignored');
  });

  check('words: a share is said from two whole numbers, as a reader says it', () => {
    const say = (part, whole) => words.shareWords(part, whole).phrase;
    assert.equal(say(155, 206), '3 in 4', 'J2: 155 of the 206 MCP entries');
    assert.deepEqual(words.shareWords(155, 206), {phrase: '3 in 4', percent: 75});
    assert.equal(say(0, 10), 'none');
    assert.equal(say(10, 10), 'all');
    assert.equal(say(19, 20), 'nearly all', '9 in 10 or more, but not all');
    assert.equal(say(9, 10), 'nearly all');
    assert.equal(say(1, 11), 'fewer than 1 in 10');
    assert.equal(say(1, 10), '1 in 10');
    assert.equal(say(1, 2), '1 in 2');
    assert.equal(say(319, 760), '2 in 5');
    assert.equal(say(43, 424), '1 in 10');
    // Exact phrases win outright; 3 in 10 beats the nearer-looking 1 in 3.
    assert.equal(say(1, 4), '1 in 4');
    assert.equal(say(3, 10), '3 in 10');
    // An exact tie keeps the smaller denominator: 0.45 is 0.05 from both
    // 1 in 2 and 2 in 5, and says 1 in 2.
    assert.equal(say(9, 20), '1 in 2');
    for (const bad of [[-1, 4], [5, 4], [1, 0], [1.5, 4]]) assert.throws(() => words.shareWords(...bad), /whole numbers/);
    assert.equal(words.formatCount(3713), '3,713');
    assert.equal(words.formatCount(1234567), '1,234,567');
    assert.equal(words.countOf(1, 'entry', 'entries'), '1 entry');
    assert.equal(words.peopleCountWords(539, 'Coding with AI'), '539 people who cover Coding with AI, in People to follow');
    assert.equal(words.peopleCountWords(1, 'Data & SQL'), '1 person who covers Data & SQL, in People to follow');
  });

  check('words: a relation in counts and shares, what the shared entries mostly are, and the guides — never a lift', () => {
    const label = (key) => ({'fx-mcp': 'MCP & tool integration', 'fx-agents': 'AI agents', 'fx-code': 'Coding with AI', 'fx-sec': 'AI safety & security'})[key] ?? key;
    const mcp = {
      both: 155,
      share: {of: 'fx-mcp', about: 'fx-agents', phrase: '3 in 4', percent: 75},
      tag: {strength: 'strong', kind: 'used', mix: ['used']},
      guides: 0,
    };
    assert.equal(
      words.relationDetail(mcp, label),
      '155 entries are about both; 3 in 4 MCP & tool integration entries are also about AI agents; mostly tools and references used together',
    );
    assert.equal(
      words.relationDetail({...mcp, tag: {strength: 'strong', kind: 'mixed', mix: ['used', 'taught']}, guides: 5}, label),
      '155 entries are about both; 3 in 4 MCP & tool integration entries are also about AI agents; a mix, partly tools and references and partly courses and talks; 5 of the Hub’s guides explain both',
    );
    assert.equal(words.relationDetail({both: 1, share: {of: 'fx-mcp', about: 'fx-agents', phrase: 'all'}, tag: null, guides: 1}, label), '1 entry is about both; every MCP & tool integration entry is also about AI agents; 1 of the Hub’s guides explains both');
    assert.equal(words.relationDetail({both: 0, share: {of: 'fx-mcp', about: 'fx-agents', phrase: 'none'}, tag: null, guides: 3}, label), 'no entry is about both; 3 of the Hub’s guides explain both');
    assert.equal(words.mixWords(['funded', 'used', 'taught']), 'a mix, partly opportunities, partly tools and references and partly courses and talks');
    assert.equal(words.mixWords(['taught']), 'a mix, mostly courses and talks');
    assert.equal(words.kindWords({tag: {kind: 'funded'}}), 'mostly opportunities that fund or give access to both');
    assert.equal(words.kindWords({tag: null}), null);
    const note = {a: 'fx-code', b: 'fx-sec', both: 43, guides: 5, security: 'fx-sec'};
    assert.equal(
      words.apartDetail(note, label, 'fx-code'),
      'Security still matters for Coding with AI: 5 of the Hub’s guides explain both, though only 43 entries are tagged with both, because the Hub files security tools and courses under an area of their own, AI safety & security.',
    );
    assert.equal(words.apartDetail(note, label, null), words.apartDetail(note, label, 'fx-code'), 'a page about every area speaks for the side that is not security');
    assert.equal(
      words.apartDetail(note, label, 'fx-sec'),
      'Coding with AI needs security too: 5 of the Hub’s guides explain both, though only 43 entries are tagged with both, because the Hub files security tools and courses here rather than under Coding with AI.',
    );
    assert.equal(
      words.apartDetail({...note, security: null}, label),
      'Coding with AI and AI safety & security are explained together in 5 of the Hub’s guides, though only 43 entries are tagged with both.',
    );
    for (const sentence of [words.relationDetail(mcp, label), words.apartDetail(note, label, 'fx-code'), words.mixWords(['used', 'taught'])]) {
      assert.deepEqual(words.plainLanguageProblems(sentence), [], sentence);
    }
  });

  check('words: the plain-language rules catch every statistics word a page once printed, and pass plain sentences', () => {
    const ids = (text) => words.plainLanguageProblems(text).map((problem) => problem.id);
    // Each of these was printed by a prototype page on 2026-09-29.
    assert.deepEqual(ids('2.2× its share across the Hub'), ['multiplier']);
    assert.deepEqual(ids('1.9× what chance would give'), ['multiplier', 'chance']);
    assert.deepEqual(ids('0.30× chance (247 expected)'), ['multiplier', 'chance', 'expected']);
    assert.deepEqual(ids('at least 15 shared entries and z ≥ 3'), ['z']);
    assert.deepEqual(ids('Held back as within chance: z 1.25'), ['chance']);
    assert.deepEqual(ids('a tag lift under 1'), ['lift']);
    assert.deepEqual(ids('withinPillarLift 1.3'), ['lift', 'withinPillar']);
    assert.deepEqual(ids('This grant is open to you'), ['open-to-you']);
    assert.deepEqual(ids('539 people to follow'), ['people-to-follow']);
    assert.deepEqual(ids('a z-score'), ['z']);
    // Plain words pass: a count, a share, a date, a name with a z in it.
    for (const text of ['155 entries are about both', '3 in 4 MCP entries are also about agents', 'Zed Attack Proxy (ZAP)', 'Deadline 2026-10-05', 'Liftoff: a z80 emulator', 'shifted', 'uplift the team']) {
      assert.deepEqual(ids(text), [], text);
    }
  });

  check('start with: only picks mainly about the area (or recommended for its job), in catalogue order (pillar, group, shelf, the shelf\'s starts, its own order) — never the name, never padded', () => {
    // Two tool shelves in one group and a course shelf; the tool shelf's
    // intents name starts out of item order.
    const intents = {
      'fx-tool-shelf': {groups: [{key: 'g1', question: 'Q1', match: {track: ['t1']}, starts: ['fx-s-zeta', 'fx-s-mid']}, {key: 'g2', question: 'Q2', match: {track: ['t2']}, starts: ['fx-s-alpha']}]},
    };
    const rows = [
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-s-course', name: 'Aardvark course', landmark: 'x'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-alpha', name: 'Alpha', track: 't2', landmark: 'x', routeStart: true}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-plain', name: 'Plain pick', track: 't1', recommendedFor: 'y'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-mid', name: 'Mid', track: 't1', landmark: 'x', routeStart: true}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-zeta', name: 'Zeta', track: 't1', landmark: 'x', routeStart: true}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-a'], {id: 'fx-s-shared', name: 'AAA shared', track: 't1', landmark: 'x'}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-a'], {id: 'fx-s-job', name: 'AAB job', track: 't1', recommendedFor: 'Wiring an MCP client to a repo'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-none', name: 'Not a pick', track: 't1'}),
      fxRow('fx-guide-shelf', ['fx-a'], {id: 'fx-s-evidence', name: 'An evidence pick', landmark: 'x'}),
      fxRow('fx-grant-shelf', ['fx-a'], {id: 'fx-s-grant', name: 'A grant pick', landmark: 'x'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-retired', name: 'Retired pick', track: 't1', landmark: 'x', lifecycle: 'retired'}),
    ];
    const registry = fixtureRegistry({startWith: {understanding: [], jobWords: {'fx-a': ['mcp']}, placeWords: []}});
    const model = explore.buildExploreModel(fixtureInput({rows, intents, registry}));
    assert.deepEqual(model.problems, []);
    const start = model.topics['fx-a'].start;
    assert.deepEqual(
      start.rowIds,
      ['fx-s-zeta', 'fx-s-mid', 'fx-s-alpha', 'fx-s-plain', 'fx-s-course', 'fx-s-job'],
      "tools before resources (pillar order); on the tool shelf its starts in the intents' order (Zeta, Mid, then Alpha), then its own item order; never by name; the job-word pick after the area's own; the shared pick with no job word left out; no opportunity, evidence, retired or unpicked row",
    );
    assert.deepEqual([start.own, start.byJob, start.placeSpecific, start.notQualifying], [5, 1, 0, 1]);
    const picks = explore.startWithPicks(model, 'fx-a', 5);
    assert.deepEqual(picks, {count: 6, rowIds: start.rowIds.slice(0, 5), own: 5, byJob: 1, placeSpecific: 0, understanding: false, state: 'full', handoff: null, unlinked: 'no-page-lists-only-picks'}, 'six qualify, five shown, no page lists only picks: the rest are said, not linked');
    assert.equal(explore.startWithPicks(model, 'fx-a', 6).unlinked, null, 'nothing left unshown');
    assert.deepEqual(explore.startWithPicks(model, 'fx-b', 5), {count: 2, rowIds: ['fx-s-shared', 'fx-s-job'], own: 2, byJob: 0, placeSpecific: 0, understanding: false, state: 'thin', handoff: null, unlinked: null}, 'fx-b: two picks mainly about it — thin, never padded');
    // catalogueRank is total and follows the same key.
    const ranks = model.rows.map((row) => row.catalogueRank);
    assert.deepEqual([...ranks].sort((a, b) => a - b), model.rows.map((_, index) => index));
    const rank = (id) => model.rows.find((row) => row.id === id).catalogueRank;
    assert.ok(rank('fx-s-zeta') < rank('fx-s-mid') && rank('fx-s-mid') < rank('fx-s-alpha') && rank('fx-s-alpha') < rank('fx-s-plain'));
    assert.ok(rank('fx-s-none') < rank('fx-s-course'), 'every tool row before any resource row');
    assert.equal(explore.compareCatalogue({catalogueRank: 1}, {catalogueRank: 2}) < 0, true);
  });

  check('start with, by reader need: language- and place-specific picks after the neutral ones; in an understanding area learning before tools, newcomer first; whole-word job words', () => {
    const rows = [
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-n-tool', name: 'A tool', track: 't1', recommendedFor: 'Trying it on a laptop'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-n-korean', name: 'B tool', track: 't1', recommendedFor: 'Asking a question in Korean'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-n-uganda', name: 'C tool', track: 't1', recommendedFor: 'Developers building for Ugandan languages'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-n-landmark', name: 'D tool', track: 't1', landmark: 'Made in Japan, for everyone'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-n-both', name: 'E tool', track: 't1', recommendedFor: 'Anyone', landmark: 'Runs in Japan'}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-n-adv', name: 'F course', level: 'advanced', recommendedFor: 'Graduate study'}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-n-new', name: 'G course', level: 'newcomer', recommendedFor: 'A first course'}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-n-none', name: 'H course', recommendedFor: 'Any level'}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-n-es', name: 'I course', level: 'newcomer', recommendedFor: 'A first course', languageCodes: ['es']}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-n-es-en', name: 'J course', level: 'newcomer', recommendedFor: 'A first course', languageCodes: ['es', 'en']}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-a'], {id: 'fx-n-github', name: 'K tool', track: 't1', recommendedFor: 'Using GitHub every day'}),
      fxRow('fx-tool-shelf', ['fx-b', 'fx-a'], {id: 'fx-n-git', name: 'L tool', track: 't1', recommendedFor: 'Learning git from scratch'}),
    ];
    const startWith = (understanding) => ({understanding, jobWords: {'fx-a': ['Git']}, placeWords: ['Ugandan']});
    const build = (understanding) => explore.buildExploreModel(fixtureInput({rows, registry: fixtureRegistry({startWith: startWith(understanding)})}));
    const using = build([]);
    assert.deepEqual(using.problems, []);
    assert.deepEqual(
      using.topics['fx-a'].start.rowIds,
      ['fx-n-tool', 'fx-n-both', 'fx-n-adv', 'fx-n-new', 'fx-n-none', 'fx-n-es-en', 'fx-n-git', 'fx-n-korean', 'fx-n-uganda', 'fx-n-landmark', 'fx-n-es'],
      "neutral first — the area's own in catalogue order (tools, then courses), then the job-word pick; then the specific ones: a language or a place in the reason line (the landmark only when there is no recommendedFor), or languageCodes without English",
    );
    assert.ok(!using.topics['fx-a'].start.rowIds.includes('fx-n-github'), "'Git' is not a word inside 'GitHub'");
    assert.equal(using.topics['fx-a'].start.placeSpecific, 4);
    const learning = build(['fx-a']);
    assert.deepEqual(
      learning.topics['fx-a'].start.rowIds,
      ['fx-n-new', 'fx-n-es-en', 'fx-n-adv', 'fx-n-none', 'fx-n-tool', 'fx-n-both', 'fx-n-git', 'fx-n-es', 'fx-n-korean', 'fx-n-uganda', 'fx-n-landmark'],
      'an understanding area: learning resources before tools, newcomer level first and no level last, within the neutral and then the specific picks',
    );
    assert.equal(learning.topics['fx-a'].start.understanding, true);
    assert.equal(explore.wholeWords(['MCP'], {caseless: true}).test('an mcp client'), true);
    assert.equal(explore.wholeWords(['MCP']).test('MCPs'), false);
    assert.equal(explore.wholeWords(['tool calls'], {caseless: true}).test('adding tool calls to a web app'), true);
    assert.equal(explore.wholeWords([]), null);
  });

  check('area meanings: one plain sentence per area, never a page description or a glossary definition, with a glossary term or null for "more"', () => {
    const base = fixtureInput({rows: [fxRow('fx-tool-shelf', ['fx-a'])], docPageLinks: [{permalink: '/docs/fixture/route', title: 'Route', description: 'What this route page is about, in its own words.', section: 'other', mountsShelf: false, rowIds: []}]});
    assert.deepEqual(explore.buildExploreModel(base).problems, [], 'the fixture meanings are clean');
    const withAreas = (areas) =>
      explore.buildExploreModel({...base, viewSections: {...base.viewSections, areaMeanings: {areas: {...fixtureMeanings().areas, ...areas}}}}).problems.join('\n');
    assert.match(withAreas({'fx-a': {text: `${'x'.repeat(200)}.`, more: null}}), /is 201 characters; an area's meaning is one sentence of at most 200/);
    assert.equal(withAreas({'fx-a': {text: `${'x'.repeat(199)}.`, more: null}}), '', 'exactly 200 characters is fine');
    assert.match(withAreas({'fx-a': {text: 'Too short.', more: null}}), /say what the area holds/);
    assert.match(withAreas({'fx-a': {text: 'Two sentences about the fixture area. The second one says more about it.', more: null}}), /must be one sentence/);
    assert.match(withAreas({'fx-a': {text: 'A sentence about the fixture area with no full stop at the end', more: null}}), /must end with a full stop/);
    assert.match(withAreas({'fx-a': {text: 'Areas whose entries share tags at 1.9× what chance would give.', more: null}}), /says '1\.9×'/);
    assert.match(withAreas({'fx-a': {text: 'What this route page is about, in its own words.', more: null}}), /is the description of \/docs\/fixture\/route, which says what that page is/);
    assert.match(withAreas({'fx-a': {text: 'A fixture, e.g. this one.', more: null}}), /glossary's definition of 'Fixture term', one thing in the area, not the area/);
    assert.match(withAreas({'fx-a': {text: 'The fixture area fx-a, in the one plain sentence that says what it holds.', more: 'no-such-term'}}), /more 'no-such-term' is not a glossary term anchor/);
    assert.equal(withAreas({'fx-a': {text: 'The fixture area fx-a, in the one plain sentence that says what it holds.', more: 'fixture-term'}}), '', 'a glossary anchor for more');
    assert.match(withAreas({'fx-a': {text: 'The fixture area fx-a, in the one plain sentence that says what it holds.'}}), /needs 'more'/);
    assert.match(withAreas({'fx-nope': {text: 'An area that is not one of the topic keys at all, said plainly.', more: null}}), /'fx-nope' is not a TOPIC_LABELS key/);
    assert.match(withAreas({'fx-b': {text: 'The fixture area fx-a, in the one plain sentence that says what it holds.', more: null}}), /repeats areas\['fx-a'\]/);
    const missing = explore.buildExploreModel({...base, viewSections: {}}).problems.join('\n');
    assert.match(missing, /areaMeanings\.json is missing/);
    const partial = explore.buildExploreModel({...base, viewSections: {areaMeanings: {areas: {}}}}).problems.join('\n');
    assert.match(partial, /no entry for 'fx-a'/);
    // The model keeps each meaning with its "more" resolved.
    const model = explore.buildExploreModel({...base, viewSections: {areaMeanings: {areas: {...fixtureMeanings().areas, 'fx-a': {text: 'The fixture area fx-a, in the one plain sentence that says what it holds.', more: 'fixture-term'}}}}});
    assert.deepEqual(model.topics['fx-a'].meaning, {text: 'The fixture area fx-a, in the one plain sentence that says what it holds.', more: {anchor: 'fixture-term', heading: 'Fixture term', href: '/docs/fixture/glossary#fixture-term'}});
    assert.equal(model.topics['fx-a'].areaTerm, 'fixture-term');
    assert.equal(model.topics['fx-b'].meaning.more, null);
    assert.ok(!('oneLine' in model.topics['fx-a']), 'no route-description fallback is left');
  });

  check('one count basis: area totals, pairs, placements and hand-offs are the catalogue\'s; lists name live rows', () => {
    const rows = [
      ...Array.from({length: 3}, () => fxRow('fx-tool-shelf', ['fx-a', 'fx-b'])),
      fxRow('fx-tool-shelf', ['fx-a', 'fx-b'], {id: 'fx-cb-retired', lifecycle: 'retired'}),
      fxRow('fx-tool-shelf', ['fx-a']),
      fxRow('fx-grant-shelf', ['fx-a'], {id: 'fx-cb-grant'}),
      fxRow('fx-grant-shelf', ['fx-a'], {id: 'fx-cb-grant-retired', lifecycle: 'retired'}),
      fxRow('fx-tool-shelf', ['fx-b'], {id: 'fx-cb-sec', track: 'fx-sec-track'}),
      fxRow('fx-tool-shelf', ['fx-b'], {id: 'fx-cb-sec-retired', track: 'fx-sec-track', lifecycle: 'retired'}),
    ];
    const registry = fixtureRegistry({security: {topic: 'fx-b', shelves: [], tracks: ['fx-sec-track']}});
    const model = explore.buildExploreModel(fixtureInput({rows, registry}));
    assert.deepEqual(model.problems, []);
    const a = model.topics['fx-a'];
    assert.deepEqual(a.counts, {catalogue: 7, learning: 0, stats: 5});
    assert.deepEqual(explore.landscapeHandoff(model, 'fx-a'), {href: '/landscape?topic=fx-a', count: 7, population: 'catalogue', needsScript: true});
    assert.deepEqual(explore.opportunitiesHandoff(model, 'fx-a'), {href: '/landscape?topic=fx-a#opportunities', count: 2, population: 'catalogue', needsScript: true}, 'the opportunities, not all N entries in the area');
    assert.equal(a.opportunities.count.catalogue, 2);
    assert.deepEqual(a.opportunities.standing.concat(a.opportunities.dated.map((d) => d.id)).includes('fx-cb-grant-retired'), false, 'a retired row is counted, never named');
    const pair = pairIn(model, 'fx-a', 'fx-b');
    assert.deepEqual([pair.count, pair.catalogueCount], [3, 4], 'the edge rules count live rows; the page prints the catalogue');
    const relation = explore.relationBetween(model, 'fx-a', 'fx-b');
    assert.equal(relation.both, 4);
    assert.deepEqual(relation.ofThis, words.shareWords(4, 7));
    assert.equal(relation.share.of, 'fx-b', 'the larger share is said: 4 of fx-b\'s 6');
    assert.deepEqual(model.security, {...model.security, count: 2, live: 1, topicTagged: 6}, 'placements and the tagged total on the catalogue; live beside them, never as count');
    assert.equal(model.topics['fx-b'].security.count, 2);
    assert.deepEqual(model.topics['fx-b'].security.rowIds, ['fx-cb-sec']);
    assert.deepEqual(explore.areaHandoff(model, 'fx-a', {area: {'fx-a': '/explore/fx-a'}}), {href: '/explore/fx-a', count: 7, population: 'catalogue'});
    assert.deepEqual(explore.areaHandoff(model, 'fx-a', {area: {'fx-a': '/docs/somewhere'}}), {href: '/docs/somewhere', count: null, population: null}, 'no number beside a link whose page counts otherwise');
    const facts = explore.areaFacts(model, 'fx-a');
    assert.equal(facts.entries.count, 7);
    assert.deepEqual(facts.byPillar.map((p) => [p.pillar, p.count]), [['tools', 5], ['resources', 0], ['opportunities', 2]]);
    assert.deepEqual(facts.levels.map((l) => l.href), FX_LEVELS.map((level) => `/learning?topic=fx-a&level=${level}`));
    assert.deepEqual(
      explore.learningHandoff(model, 'fx-a', {level: 'newcomer', skill: 'fx-skill', shelf: 'fx-course-shelf'}).href,
      '/learning?topic=fx-a&level=newcomer&skill=fx-skill&kind=fx-course-shelf',
      "the page's own parameter names, in its order",
    );
    assert.throws(() => explore.learningHandoff(model, 'fx-a', 'expert'), /not one of/);
  });

  check('group rows: the link to the group heading with that heading\'s count, and names inline — starts first, or the area\'s own for a shared group', () => {
    const intents = {
      'fx-tool-shelf': {restLabel: 'Other tools', groups: [{key: 'g1', question: 'Do one thing', match: {track: ['t1']}, starts: ['fx-g-start']}]},
    };
    const rows = [
      fxRow('fx-tool-shelf', ['fx-b'], {id: 'fx-g-start', name: 'Start here', track: 't1', routeStart: true}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-g-a1', name: 'A one', track: 't1'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-g-a2', name: 'A two', track: 't1'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-g-a3', name: 'A zz', track: 't1'}),
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-g-retired', name: 'Gone', track: 't1', lifecycle: 'retired'}),
      fxRow('fx-tool-shelf', ['fx-c'], {id: 'fx-g-rest', name: 'Rest', track: 't9'}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-g-course', name: 'Course', track: 'fx-lectures'}),
    ];
    const registry = fixtureRegistry({security: {topic: 'fx-f', shelves: ['fx-tool-shelf'], tracks: []}});
    const model = explore.buildExploreModel(fixtureInput({rows, intents, registry}));
    assert.deepEqual(model.problems, []);
    const row = explore.groupRow(model, 'fx-tool-shelf/g1');
    assert.deepEqual(
      {...row, examples: row.examples.map((e) => e.id)},
      {id: 'fx-tool-shelf/g1', pillar: 'tools', question: 'Do one thing', shelf: 'fx-tool-shelf', href: '/docs/fixture/fx-tool-shelf#shelf-group-fx-tool-shelf-g1', count: 4, population: 'catalogue', examples: ['fx-g-start', 'fx-g-a1', 'fx-g-a2']},
      "the heading's own count (4: its live rows, as the route chooser counts them; the retired row is drawn, marked), the shelf's start first",
    );
    assert.deepEqual(explore.groupRow(model, 'fx-tool-shelf/g1', {topic: 'fx-a', examples: 2}).examples.map((e) => e.id), ['fx-g-a1', 'fx-g-a2'], "a shared group names the area's own entries first");
    assert.equal(explore.groupRow(model, 'fx-tool-shelf/rest').label, 'Other tools');
    assert.equal(explore.groupRow(model, 'fx-course-shelf/track:fx-lectures').track, 'fx-lectures');
    assert.throws(() => explore.groupRow(model, 'fx-nope/x'), /not a question, track or rest line/);
    const security = explore.areaGroupRows(model, 'fx-a', 'security');
    assert.deepEqual(security.map((g) => [g.id, g.count, g.inArea]), [['fx-tool-shelf/g1', 4, 4]], "inArea counts the area's own catalogue entries in the group (the retired one too: it orders, never prints); count stays the heading's live count");
    const parts = explore.areaGroupRows(model, 'fx-a', 'parts');
    assert.deepEqual(parts.map((g) => g.id), ['fx-tool-shelf/g1'], 'a part is a group whose home is the area, of a part kind');
    assert.throws(() => explore.areaGroupRows(model, 'fx-a', 'people'), /not parts, evidence or security/);
  });

  check('examples mainly about the area: a level and an evidence group name only entries whose first topic is the area, and say so when none is', () => {
    const rows = [
      fxRow('fx-guide-shelf', ['fx-b', 'fx-a'], {id: 'fx-e-b1', name: 'Mostly B', track: 'fx-benchmarks'}),
      fxRow('fx-guide-shelf', ['fx-a'], {id: 'fx-e-a1', name: 'Zed about A', track: 'fx-benchmarks'}),
      fxRow('fx-guide-shelf', ['fx-b', 'fx-a'], {id: 'fx-e-b2', name: 'Also B', track: 'fx-datasets'}),
      fxRow('fx-course-shelf', ['fx-b', 'fx-a'], {id: 'fx-l-b', name: 'A course mostly on B', level: 'newcomer', track: 'fx-lectures'}),
      fxRow('fx-course-shelf', ['fx-a'], {id: 'fx-l-a', name: 'An A course', level: 'intermediate', track: 'fx-lectures'}),
      fxRow('fx-course-shelf', ['fx-b', 'fx-a'], {id: 'fx-l-b2', name: 'A B course', level: 'intermediate', track: 'fx-lectures'}),
    ];
    const model = explore.buildExploreModel(fixtureInput({rows}));
    assert.deepEqual(model.problems, []);
    const evidence = explore.areaGroupRows(model, 'fx-a', 'evidence');
    assert.deepEqual(
      evidence.map((row) => [row.id, row.examples.map((e) => e.id), row.mainlyAbout ?? null]),
      [
        ['fx-guide-shelf/track:fx-benchmarks', ['fx-e-a1'], null],
        ['fx-guide-shelf/track:fx-datasets', [], 'fx-a'],
      ],
      'the one entry mainly about fx-a, never padded with an fx-b entry; a group with none says so',
    );
    assert.deepEqual(explore.areaGroupRows(model, 'fx-b', 'evidence').map((row) => row.examples.length), [1, 1]);
    const newcomer = explore.learnRung(model, 'fx-a', 'newcomer');
    assert.deepEqual([newcomer.count, newcomer.rowIds, newcomer.examples, newcomer.noneMainly], [1, ['fx-l-b'], [], true], 'a newcomer entry that only touches fx-a is counted, never named');
    const intermediate = explore.learnRung(model, 'fx-a', 'intermediate');
    assert.deepEqual([intermediate.examples, intermediate.noneMainly], [['fx-l-a'], false]);
    const advanced = explore.learnRung(model, 'fx-a', 'advanced');
    assert.deepEqual([advanced.count, advanced.examples, advanced.noneMainly], [0, [], false], 'an empty level is omitted, not "none mainly about"');
    assert.equal(words.noneMainlyWords('MCP & tool integration', 'newcomer'), 'No newcomer entry is mainly about MCP & tool integration');
    assert.equal(words.noneMainlyWords('RAG & retrieval'), 'No entry is mainly about RAG & retrieval');
  });

  check('relations: neighbours in TOPIC_LABELS order with their guide links; the one absence stated is apart in the tags and joined by guides', () => {
    // fx-a × fx-b: 60 each, 20 both — a strong tag edge. fx-c × fx-e: 40
    // both of 250 and 300 in 1,400 rows (lift 0.75: apart in the tags),
    // explained together by two guides.
    const ab = pairRows({N: 400, na: 60, nb: 60, c: 20, a: 'fx-a', b: 'fx-b', filler: 'fx-d'});
    const ce = pairRows({N: 1000, na: 250, nb: 300, c: 40, a: 'fx-c', b: 'fx-e', filler: 'fx-d'});
    const all = [...ab, ...ce];
    const ids = (list) => list.map((row) => row.item.id).sort();
    const guideRows = ce.slice(0, 3);
    const page = (permalink) => ({permalink, title: permalink, description: null, section: 'handbook', mountsShelf: false, rowIds: ids(guideRows)});
    const model = explore.buildExploreModel(fixtureInput({rows: all, docPageLinks: [page('/docs/handbook/one'), page('/docs/handbook/two')], registry: fixtureRegistry({security: {topic: 'fx-e', shelves: [], tracks: []}})}));
    assert.deepEqual(model.problems, []);
    const pair = pairIn(model, 'fx-c', 'fx-e');
    assert.ok(pair.count >= explore.APART_MIN_ROWS && pair.lift < explore.APART_MAX_LIFT, `fixture: fx-c × fx-e is apart in the tags (${pair.count}, lift ${pair.lift})`);
    const notes = explore.apartButExplained(model);
    assert.deepEqual(notes.map((n) => [n.id, n.both, n.guides, n.security]), [['fx-c--fx-e', 40, 2, 'fx-e']]);
    assert.deepEqual(explore.apartButExplained(model, 'fx-a'), []);
    const links = {area: {'fx-a': '/explore/fx-a', 'fx-b': '/explore/fx-b', 'fx-c': '/explore/fx-c', 'fx-e': '/explore/fx-e'}};
    const next = explore.relationsOf(model, 'fx-c', links);
    assert.deepEqual(next.map((n) => [n.other, n.href, n.tag, n.guides, n.apart]), [['fx-e', '/explore/fx-e', null, 2, true]]);
    const nextA = explore.relationsOf(model, 'fx-a', links);
    assert.deepEqual(nextA.map((n) => [n.other, n.both, n.tag?.strength, n.share.phrase, n.strongest]), [['fx-b', 20, 'strong', '1 in 3', true]]);
    for (const relation of [...next, ...nextA]) {
      assert.deepEqual(Object.keys(relation).filter((key) => /lift|^z$|expected/i.test(key)), [], 'no lift, z or expected leaves the model in a relation');
    }
  });

  check('relations: neighbours strongest first — the most shared entries, a tie in TOPIC_LABELS order — and the first tag edge is marked', () => {
    // fx-a shares 20 entries with fx-c and 30 with fx-e (both strong), and
    // 20 with fx-b too: fx-e first, then fx-b and fx-c tied (TOPIC_LABELS order).
    const rows = [];
    const add = (topics, n) => {
      for (let i = 0; i < n; i += 1) rows.push(fxRow('fx-tool-shelf', topics));
    };
    add(['fx-a', 'fx-c'], 20);
    add(['fx-a', 'fx-b'], 20);
    add(['fx-a', 'fx-e'], 30);
    add(['fx-b'], 30);
    add(['fx-c'], 30);
    add(['fx-e'], 30);
    add(['fx-d'], 600);
    const model = explore.buildExploreModel(fixtureInput({rows}));
    assert.deepEqual(model.problems, []);
    const next = explore.relationsOf(model, 'fx-a');
    assert.deepEqual(next.map((n) => [n.other, n.both, n.strongest]), [['fx-e', 30, true], ['fx-b', 20, false], ['fx-c', 20, false]]);
    assert.equal(explore.strongestNeighbour(model, 'fx-a'), 'fx-e');
    assert.equal(explore.strongestNeighbour(model, 'fx-d'), null, 'an area with no neighbour has no strongest');
  });

  check('relations: the tag edges before the guide edges alone, and only a tag edge is the strongest — however many entries a guide-only pair shares', () => {
    // fx-a × fx-b: 20 both, a strong tag edge. fx-a × fx-c: 40 both, but
    // fx-c is large (840 rows), so no tag edge — two handbook pages explain
    // both, a guide edge alone. fx-c shares more with fx-a than fx-b does, yet
    // fx-b is the one a page calls "Most in common" (the landing's first
    // "Next to", the map's solid line).
    const rows = [];
    const add = (topics, n) => {
      for (let i = 0; i < n; i += 1) rows.push(fxRow('fx-tool-shelf', topics));
    };
    add(['fx-a', 'fx-b'], 20);
    add(['fx-a', 'fx-c'], 40);
    add(['fx-a'], 40);
    add(['fx-b'], 30);
    add(['fx-c'], 800);
    add(['fx-d'], 600);
    const guideRows = rows.filter((row) => row.item.topics.join() === 'fx-a,fx-c').slice(0, 3).map((row) => row.item.id);
    const page = (permalink) => ({permalink, title: permalink, description: null, section: 'handbook', mountsShelf: false, rowIds: guideRows});
    const model = explore.buildExploreModel(fixtureInput({rows, docPageLinks: [page('/docs/handbook/one'), page('/docs/handbook/two')]}));
    assert.deepEqual(model.problems, []);
    assert.ok(!model.tagEdges.some((edge) => edge.id === 'fx-a--fx-c'), 'fixture: fx-a × fx-c is no tag edge');
    assert.ok(model.guideEdges.some((edge) => edge.id === 'fx-a--fx-c'), 'fixture: fx-a × fx-c is a guide edge');
    const next = explore.relationsOf(model, 'fx-a');
    assert.deepEqual(
      next.map((n) => [n.other, n.both, n.tag?.strength ?? null, n.guides, n.strongest]),
      [['fx-b', 20, 'strong', 0, true], ['fx-c', 40, null, 2, false]],
      'the tag edge first and strongest; the guide edge alone after it, never the strongest, though it shares more',
    );
    assert.equal(explore.strongestNeighbour(model, 'fx-a'), 'fx-b');
    const onlyGuides = explore.relationsOf(model, 'fx-c');
    assert.deepEqual(onlyGuides.map((n) => [n.other, n.strongest]), [['fx-a', false]], 'an area joined only by guides is listed, never marked');
    assert.equal(explore.strongestNeighbour(model, 'fx-c'), null, 'an area with no tag edge has no strongest neighbour');
  });

  check('plugin: a view declares only the fields the plugin reads — a removed view is deleted, never kept behind a "retiring" flag', () => {
    const fixture = {
      id: 'fx-view',
      component: '@site/src/components/Explore',
      routes: [{path: '/explore/fx-view', module: 'explore-fx-view.json'}],
      project: () => ({}),
      sitemap: {since: '2026-09-29', routes: 1, reason: 'A fixture view that argues for its one route.'},
    };
    const fakeModel = {topicKeys: []};
    assert.doesNotThrow(() => explorePages.planRoutes([fixture], fakeModel));
    assert.throws(() => explorePages.planRoutes([{...fixture, retiring: {since: '2026-09-29', reason: 'Folded into the outline on 2026-09-29.'}}], fakeModel), /declares 'retiring', which no code reads/);
    assert.throws(() => explorePages.planRoutes([{...fixture, maxGzipKib: 20}], fakeModel), /declares 'maxGzipKib'/, 'a misspelt budget is refused, not silently unbounded');
    for (const view of explorePages.VIEWS) {
      assert.deepEqual(Object.keys(view).filter((field) => !explorePages.VIEW_FIELDS.includes(field)), [], `${view.id} declares only what the plugin reads`);
    }
  });

  check('plugin: a view may declare one registry section or a list of them, each checked as its own file', () => {
    const check = () => [];
    const one = explorePages.viewExtensions([{id: 'fx-one', registry: {section: 'fxA', check}, docPages: (data) => (data ? ['/docs/b', '/docs/a'] : [])}], {fxA: {}});
    assert.deepEqual(one.map((e) => [e.owner, e.section.name, e.docPages]), [['fx-one', 'fxA', ['/docs/a', '/docs/b']]], 'one section: docPages of its data, sorted');
    const many = explorePages.viewExtensions([{id: 'fx-many', registry: [{section: 'fxA', check}, {section: 'fxB', check}], docPages: (data) => Object.keys(data).map((name) => `/docs/${name}`)}], {fxA: {}, fxB: {}});
    assert.deepEqual(many.map((e) => [e.owner, e.section.name, e.docPages]), [['fx-many', 'fxA', ['/docs/fxA', '/docs/fxB']], ['fx-many', 'fxB', []]], 'a list: one extension per section, docPages of {name: data} on the first');
    const none = explorePages.viewExtensions([{id: 'fx-none'}], {});
    assert.deepEqual(none, [{owner: 'fx-none', section: null, docPages: []}]);
    // Through the model: both sections checked and derived under one owner.
    const model = explore.buildExploreModel(fixtureInput({rows: [fxRow('fx-tool-shelf', ['fx-a'])], extensions: many, viewSections: {fxA: {x: 1}, fxB: {y: 2}}}));
    assert.deepEqual(model.sections, {fxA: {x: 1}, fxB: {y: 2}});
    assert.deepEqual(model.problems.filter((problem) => !problem.includes('docPages')), []);
  });

  check("primitives: the one clock read is DeadlineNote's, after mount, from a null start", () => {
    const dir = path.join(root, 'src', 'components');
    const files = fs
      .readdirSync(dir)
      .filter((name) => name.startsWith('Explore'))
      .flatMap((name) => fs.readdirSync(path.join(dir, name)).filter((file) => /\.tsx?$/.test(file)).map((file) => path.join(dir, name, file)));
    assert.ok(files.length > 0);
    for (const file of files) {
      const where = path.relative(root, file);
      const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      assert.doesNotMatch(code, /new Date\b|Date\.now\b/, `${where}: no clock during render; read the day with readerToday() in a mount effect`);
      const reads = (code.match(/readerToday\(/g) ?? []).length;
      const inEffect = (code.match(/useEffect\(\(\) => setToday\(readerToday\(\)\), \[\]\)/g) ?? []).length;
      assert.equal(reads, inEffect, `${where}: readerToday() is called outside a mount effect, so the server HTML and hydration could disagree`);
      if (/datePassed\(/.test(code)) {
        assert.match(code, /useState<string \| null>\(null\)/, `${where}: the day datePassed is given must start null (server and first render)`);
      }
    }
    const primitives = fs.readFileSync(path.join(dir, 'Explore', 'index.tsx'), 'utf8');
    assert.match(primitives, /export function DeadlineNote\(/, 'the Explore primitives export DeadlineNote');
    assert.match(primitives, /datePassed\(\{lifecycle, lifecycleDate\}, today\)/, 'DeadlineNote marks with datePassed, the rule every map uses');
  });

  check("a view's own registry section: declared by the view, checked, derived — never pre-registered", () => {
    const rows = [
      fxRow('fx-tool-shelf', ['fx-a'], {id: 'fx-s-1', track: 'fx-track'}),
      fxRow('fx-tool-shelf', ['fx-b'], {id: 'fx-s-2', track: 'fx-track'}),
    ];
    // A fixture view section in the shape a prototype writes: a list of
    // entries naming tracks, checked with the context's Sets, derived into
    // counts its projection reads from model.sections.
    const extension = (derive = true) => ({
      owner: 'fx-view',
      section: {
        name: 'fxRows',
        check: (data, context) => {
          if (!Array.isArray(data?.list)) return ['list must be a list'];
          return data.list.flatMap((entry) => (context.known.tracks.has(entry.track) ? [] : [`'${entry.track}' is not a track any row carries`]));
        },
        derive: derive
          ? (data, context) => data.list.map((entry) => ({track: entry.track, count: context.model.rows.filter((row) => row.track === entry.track).length}))
          : undefined,
      },
      docPages: [],
    });
    const build = (options) => explore.buildExploreModel(fixtureInput({rows, ...options}));
    const clean = {list: [{track: 'fx-track'}]};
    let model = build({extensions: [extension()], viewSections: {fxRows: clean}});
    assert.deepEqual(model.problems, [], 'a declared, clean section');
    assert.deepEqual(model.sections, {fxRows: [{track: 'fx-track', count: 2}]}, 'derive runs against the live model');
    model = build({extensions: [extension(false)], viewSections: {fxRows: clean}});
    assert.deepEqual(model.sections, {fxRows: clean}, 'with no derive, the projection reads the section itself');
    model = build({extensions: [extension()], viewSections: {fxRows: {list: [{track: 'fx-renamed'}]}}});
    assert.match(model.problems.join('\n'), /data\/explore\/sections\/fxRows\.json \(view 'fx-view'\): 'fx-renamed' is not a track/, "the view's check runs, and its problems name the file and the view");
    assert.equal(model.sections.fxRows, null, 'a section that fails its check is not derived');
    // Unknown stays unknown unless a view declares it.
    model = build({viewSections: {fxRows: clean}});
    assert.match(model.problems.join('\n'), /sections\/fxRows\.json is declared by no view/);
    model = build({extensions: [extension()]});
    assert.match(model.problems.join('\n'), /declares registry section 'fxRows', but data\/explore\/sections\/fxRows\.json is missing/);
    model = build({extensions: [extension()], viewSections: {fxRows: clean}, registry: fixtureRegistry({fxRows: clean})});
    assert.match(model.problems.join('\n'), /registry\.json holds 'fxRows', the section of view 'fx-view'.*lives in data\/explore\/sections\/fxRows\.json/);
    model = build({extensions: [extension(), {...extension(), owner: 'fx-other'}], viewSections: {fxRows: clean}});
    assert.match(model.problems.join('\n'), /'fxRows' is declared by two views, 'fx-view' and 'fx-other'/);
    model = build({extensions: [{...extension(), section: {...extension().section, name: 'zones'}}], viewSections: {}});
    assert.match(model.problems.join('\n'), /declares 'zones', a foundation section/);
    model = build({extensions: [{...extension(), section: {name: 'fxRows'}}], viewSections: {fxRows: clean}});
    assert.match(model.problems.join('\n'), /has no check\(data, context\)/);
    model = build({viewSections: {zones: {}}});
    assert.match(model.problems.join('\n'), /sections\/zones\.json: 'zones' is a foundation section/);
    // docPages: a page a view reads must exist and have been read.
    const page = {permalink: '/docs/fixture/page', title: 'P', description: null, section: 'other', mountsShelf: false, rowIds: []};
    model = build({docPageLinks: [page], extensions: [{owner: 'fx-view', section: null, docPages: ['/docs/nowhere', '/docs/fixture/page']}]});
    assert.match(model.problems.join('\n'), /docPages names '\/docs\/nowhere', which is not a docs page/);
    assert.match(model.problems.join('\n'), /docPages names '\/docs\/fixture\/page', but its source was not read/);
    model = build({docPageLinks: [page], docSources: {'/docs/fixture/page': '## Stage one\n'}, extensions: [{owner: 'fx-view', section: null, docPages: ['/docs/fixture/page']}]});
    assert.deepEqual(model.problems, []);
    assert.deepEqual(model.docHeadings['/docs/fixture/page'], [{depth: 2, text: 'Stage one', id: 'stage-one'}]);
  });

  check('terms, through a view section: fixtures and anchors checked, a count only when verified', () => {
    const rows = [fxRow('fx-tool-shelf', ['fx-a'], {name: 'Fixture tool'}), fxRow('fx-grant-shelf', ['fx-a'], {name: 'Fixture grant'}), fxRow('fx-tool-shelf', ['fx-a'], {name: 'Other', summary: 'Mentions a fixture in passing.'})];
    const termsView = {
      owner: 'fx-concepts',
      section: {name: 'terms', check: (data, context) => explore.termListProblems(data.list, context), derive: (data, context) => explore.matchTerms(data.list, context)},
      docPages: [],
    };
    const term = {key: 't', glossaryAnchor: 'fixture-term', pattern: '\\bfixture\\b', flags: 'i', excludePillars: ['opportunities'], verified: true, fixtures: {pos: ['a fixture', 'Fixture b', 'c fixture d'], neg: ['fixtures', 'prefix', 'none']}};
    const build = (list) => explore.buildExploreModel(fixtureInput({rows, extensions: [termsView], viewSections: {terms: {list}}}));
    let model = build([term]);
    assert.deepEqual(model.problems, [], 'a well-formed term is clean');
    assert.equal(model.sections.terms[0].count, 2, "the name or the one-line summary; the excluded pillar is not matched");
    assert.deepEqual(model.sections.terms[0].byPillar, {tools: 2, resources: 0, opportunities: 0});
    model = build([{...term, verified: false}]);
    assert.equal(model.sections.terms[0].count, null);
    assert.equal(model.sections.terms[0].rowIds, null);
    const problemsFor = (list) => build(list).problems.join('\n');
    assert.match(problemsFor([{...term, fixtures: {pos: ['a fixture'], neg: []}}]), /at least 3 positive and 3 negative/);
    assert.match(problemsFor([{...term, fixtures: {...term.fixtures, neg: ['a fixture here', 'x', 'y']}}]), /negative fixture matches/);
    assert.match(problemsFor([{...term, glossaryAnchor: 'nope'}]), /neither a glossary anchor/);
    assert.match(problemsFor([{...term, pattern: '('}]), /does not compile/);
    assert.match(problemsFor([term, term]), /listed twice/);
    assert.match(problemsFor([{...term, glossaryAnchor: '/docs/fixture/glossary#fixture-term-1'}]), /^$/, 'a <permalink>#<heading> of a read page resolves');
  });

  check('glossary: every ### heading, Docusaurus ids (duplicates suffixed), first sentence', () => {
    const terms = explore.parseGlossary(FX_GLOSSARY, '/docs/fixture/glossary');
    assert.deepEqual(terms.map((term) => term.anchor), ['fixture-term', 'fixture-term-1']);
    assert.equal(terms[0].firstSentence, 'A fixture, e.g. this one.', 'an abbreviation does not end a sentence');
    assert.equal(terms[0].definition, 'A fixture, e.g. this one.', "the second sentence ('More.') defines nothing and is no caveat");
    assert.equal(terms[0].section, 'The terms');
    // The definition a page quotes: the first sentence, two when the first
    // only frames the term, and a short caveat kept.
    const define = explore.glossaryDefinition;
    assert.equal(
      define('Prompting jargon you will meet in guides and model docs. "Zero-shot" means asking with no example; "few-shot" means pasting examples first. This site says it plainly.', 'Few-shot (and zero-shot)'),
      'Prompting jargon you will meet in guides and model docs. "Zero-shot" means asking with no example; "few-shot" means pasting examples first.',
      'a framing line (no defining verb) followed by the term named with one: both',
    );
    assert.equal(
      define('The message or instruction you give an AI. "Write a web page" is a prompt.', 'Prompt'),
      'The message or instruction you give an AI.',
      'a noun-phrase definition stays one sentence: the next one does not open with the term',
    );
    assert.equal(
      define('A bug is a mistake in code. Debugging is the patient work of finding it.', 'Bug and debugging'),
      'A bug is a mistake in code.',
      'a first sentence with a defining verb is never framing',
    );
    assert.equal(
      define('Building software by describing it. Great for starting; risky for finishing — see the Handbook chapter.', 'Vibe coding'),
      'Building software by describing it. Great for starting; risky for finishing.',
      'a short caveat is kept, its cross-reference dropped',
    );
    assert.equal(define('Software whose code is public. Usually free.', 'Open source'), 'Software whose code is public. Usually free.');
    assert.equal(
      define('A repeatable test. "Evals" as a plural usually means a whole suite.', 'Eval (evaluation)'),
      'A repeatable test.',
      'a short sentence that defines something itself is not a caveat',
    );
    assert.equal(
      define('The looking-up half of RAG, on its own. Anything that finds relevant text before the model writes: a keyword search, or both. When a shelf is labelled retrieval, it holds the tools that do that step.', 'Retrieval'),
      'The looking-up half of RAG, on its own. Anything that finds relevant text before the model writes: a keyword search, or both.',
      'a fragment (no finite verb) followed by a definition by class: both',
    );
    assert.equal(
      define('An AI tool built specifically for programming. It writes code from plain-language descriptions.', 'Coding assistant'),
      'An AI tool built specifically for programming.',
      'a fragment followed by what the thing does, not a definition by class, stays one sentence',
    );
    assert.equal(
      define('An AI set up to take several steps on its own. The machinery that makes that possible is often called the outer loop.', 'Agent'),
      'An AI set up to take several steps on its own.',
      'a fragment followed by the definition of another thing stays one sentence',
    );
    assert.equal(
      define('A restricted place to run something, where the restriction is a setting you choose. Anything that runs code can be restricted.', 'Sandbox'),
      'A restricted place to run something, where the restriction is a setting you choose.',
      'a first sentence with a finite verb is no fragment, whatever follows',
    );
    assert.equal(define('A thing. It is only useful when you need a much longer explanation than this one gives.', 'Thing'), 'A thing.', `a caveat is at most ${explore.CAVEAT_MAX} characters`);
    assert.equal(define('A thing. Handy for teams.', 'Thing'), 'A thing.', 'a short sentence with no limit or contrast is not a caveat');
    assert.deepEqual(explore.termNames('MCP (Model Context Protocol)'), ['MCP', 'Model Context Protocol']);
    assert.deepEqual(explore.termNames('Few-shot (and zero-shot)'), ['Few-shot', 'zero-shot']);
    // What a term is FOUND by: its names, without a gloss that is an everyday
    // word here ("memory" is what an assistant keeps, in 68 rows; RAM in 4).
    assert.deepEqual(explore.termNames('RAM (memory)'), ['RAM', 'memory'], 'the heading still gives both names');
    assert.deepEqual(explore.termMatchNames('RAM (memory)'), ['RAM'], 'and RAM is found by "RAM" alone');
    assert.deepEqual(explore.termMatchNames('MCP (Model Context Protocol)'), ['MCP', 'Model Context Protocol'], 'a gloss that names the term still finds it');
    assert.deepEqual(explore.termMatchNames('Repository (repo)'), ['Repository', 'repo']);
    {
      const ram = explore.wholeWords(explore.termMatchNames('RAM (memory)'), {caseless: true});
      assert.equal(ram.test('Letta keeps memory between sessions.'), false, 'an assistant\'s memory is not a mention of RAM');
      assert.equal(ram.test('Needs 16 GB of RAM.'), true);
    }
    assert.deepEqual(explore.sentencesOf('One, e.g. this. Two! Three? four'), ['One, e.g. this.', 'Two!', 'Three? four']);
    assert.equal(explore.reduceInline('A [link](/x) and **bold** and `code` and *it*'), 'A link and bold and code and it');
    const headings = explore.parseHeadings('## One\n```\n## not a heading\n```\n## Two {#custom}\n### `SECURITY.md`\n');
    assert.deepEqual(headings.map((h) => h.id), ['one', 'custom', 'securitymd']);
  });

  check('reserved slugs: a topic key may not shadow a view; only the security board keeps one', () => {
    assert.deepEqual(explore.RESERVED_SLUGS, ['security'], 'the removed views reserve nothing');
    assert.throws(
      () => explore.buildExploreModel(fixtureInput({rows: [], topicKeys: [...FX, 'security']})),
      /reserved \/explore slug/,
    );
    const securityRoutes = explorePages.VIEWS.flatMap((view) => (Array.isArray(view.routes) ? view.routes : [])).map((route) => route.path);
    assert.ok(securityRoutes.includes('/explore/security'), 'the slug it reserves is a route a view registers');
  });

  check('explore links: fall back to existing pages, upgrade when the route is built', () => {
    const base = {
      topicKeys: ['fx-a', 'fx-b'],
      topicRoutes: {'fx-a': '/docs/route-a#part'},
      glossaryPermalink: '/docs/glossary',
      securityTopic: 'fx-a',
    };
    const none = explore.resolveExploreLinks({...base, routes: []});
    assert.deepEqual(none, {
      outline: '/landscape',
      security: '/docs/route-a#part',
      glossary: '/docs/glossary',
      area: {'fx-a': '/docs/route-a#part', 'fx-b': '/landscape?topic=fx-b'},
    });
    const all = explore.resolveExploreLinks({
      ...base,
      routes: [
        {path: '/explore', link: 'outline'},
        {path: '/explore/fx-a', link: {area: 'fx-a'}},
      ],
    });
    assert.equal(all.outline, '/explore');
    assert.equal(all.security, '/explore/fx-a', 'no security board: the security area guide');
    assert.equal(all.area['fx-a'], '/explore/fx-a');
    assert.equal(all.area['fx-b'], '/landscape?topic=fx-b');
    const board = explore.resolveExploreLinks({...base, routes: [{path: '/explore/security', link: 'security'}]});
    assert.equal(board.security, '/explore/security', 'a built board is the security link');
    assert.deepEqual(Object.keys(board).sort(), ['area', 'glossary', 'outline', 'security'], 'no key for a removed view');
  });
}

// ---------------------------------------------------------------------------
// The plugin step, with a fixture view and fake actions

async function pluginChecks(model, input) {
  const fakeActions = () => {
    const created = [];
    const added = [];
    return {
      created,
      added,
      actions: {
        createData: async (name, content) => {
          created.push({name, content});
          return `@generated/explore-pages/default/${name}`;
        },
        addRoute: (route) => added.push(route),
      },
    };
  };
  const areaView = {
    id: 'fixture-areas',
    component: '@site/src/components/Explore',
    routes: (m) => m.topicKeys.slice(0, 2).map((key) => ({path: `/explore/${key}`, module: `explore-fixture-${key}.json`, link: {area: key}})),
    project: (m, {route}) => ({key: route.link.area, count: m.topics[route.link.area].counts.catalogue}),
    sitemap: {since: '2026-09-29', routes: 2, reason: 'Two fixture area routes, argued here for the test.'},
  };
  const {created, added, actions} = fakeActions();
  const result = await explorePages.registerViews({views: [areaView], model, input, actions, baseUrl: '/ai-coding-for-all/'});
  check('plugin: a view becomes modules and routes, with exploreLinks resolved against this build', () => {
    assert.equal(added.length, 2);
    assert.equal(added[0].path, `/ai-coding-for-all/explore/${model.topicKeys[0]}`);
    assert.equal(added[0].exact, true);
    assert.equal(added[0].modules.data, `@generated/explore-pages/default/explore-fixture-${model.topicKeys[0]}.json`);
    const data = JSON.parse(created[0].content);
    assert.equal(data.count, model.topics[model.topicKeys[0]].counts.catalogue);
    assert.equal(data.exploreLinks.area[model.topicKeys[0]], `/explore/${model.topicKeys[0]}`, 'a built area links its own route');
    assert.equal(data.exploreLinks.area[model.topicKeys[2]], input.vocab.topicRoutes[model.topicKeys[2]], 'an unbuilt area falls back to its route page');
    assert.ok(result.routes.every((route) => route.gzip > 0 && route.gzip < explorePages.MODULE_GZIP_CEILING));
    const manifest = created.find((entry) => entry.name === explorePages.ROUTES_MANIFEST);
    assert.ok(manifest, 'the plugin records what it registered, for validate-build');
    assert.deepEqual(JSON.parse(manifest.content), {
      views: [{id: 'fixture-areas', sitemap: areaView.sitemap, routes: model.topicKeys.slice(0, 2).map((key) => `/explore/${key}`)}],
    });
    assert.ok(!/^explore-[a-z0-9-]+\.json$/.test(explorePages.ROUTES_MANIFEST), 'no view module can be named like the manifest');
  });
  const second = fakeActions();
  await explorePages.registerViews({views: [areaView], model, input, actions: second.actions, baseUrl: '/ai-coding-for-all/'});
  check('plugin: module JSON is byte-identical across two runs', () => {
    assert.deepEqual(second.created, created);
  });
  check('plugin: refuses bad routes, reserved slugs, oversized modules and a projected exploreLinks', () => {
    const plan = (views) => explorePages.planRoutes(views, model);
    const argued = (routes) => ({since: '2026-09-29', routes, reason: 'A fixture view argues for its routes.'});
    const view = (extra) => ({
      id: 'v',
      component: 'c',
      project: () => ({}),
      routes: [],
      ...extra,
      sitemap: extra?.sitemap ?? argued(typeof extra?.routes === 'function' ? extra.routes(model).length : (extra?.routes ?? []).length),
    });
    assert.throws(() => plan([view({routes: [{path: '/elsewhere', module: 'explore-x.json'}]})]), /under \/explore/);
    assert.throws(() => plan([view({routes: [{path: '/explore/x', module: 'explore-x.json'}, {path: '/explore/x', module: 'explore-y.json'}]})]), /declared twice/);
    assert.throws(() => plan([view({routes: [{path: '/explore/x', module: 'x.json'}]})]), /unique explore-<name>\.json/);
    assert.throws(() => plan([view({routes: [{path: '/explore/x', module: 'explore-x.json', link: 'nope'}]})]), /unknown link/);
    assert.throws(() => plan([view({routes: [{path: '/explore/x', module: 'explore-x.json', link: 'map'}]})]), /unknown link/, 'the removed views\' link keys are gone');
    assert.throws(() => plan([view({routes: [{path: '/explore/security', module: 'explore-x.json', link: {area: model.topicKeys[0]}}]})]), /reserved slug/);
    assert.throws(() => plan([view({routes: [{path: `/explore/${model.topicKeys[0]}`, module: 'explore-x.json', link: 'security'}]})]), /is a topic key, which \/explore\/<topic> area routes use/, 'a view alone may not take an area guide\'s address');
    assert.equal(plan([view({routes: [{path: `/explore/security/${model.topicKeys[0]}`, module: 'explore-x.json'}]})]).length, 1, 'deeper paths are the view\'s own');
    assert.throws(() => plan([view(), view()]), /used twice/);
    const [route] = plan([view({routes: [{path: '/explore/x', module: 'explore-x.json'}], maxGzipKiB: 1, project: () => ({blob: Array.from({length: 4000}, (_, i) => `row-${i * 7919}`)})})]);
    assert.throws(() => explorePages.projectRoute(route, model, {}), /over its 1 KiB budget/);
    const [sneaky] = plan([view({routes: [{path: '/explore/y', module: 'explore-y.json'}], project: () => ({exploreLinks: {}})})]);
    assert.throws(() => explorePages.projectRoute(sneaky, model, {}), /may not set exploreLinks/);
  });

  check('plugin: a view argues its sitemap routes, and its footer door and e2e routes are its own', () => {
    const plan = (views) => explorePages.planRoutes(views, model);
    const routes = [{path: '/explore/x', module: 'explore-x.json'}, {path: '/explore/y', module: 'explore-y.json'}];
    const view = (extra) => ({id: 'v', component: 'c', project: () => ({}), routes, sitemap: {since: '2026-09-29', routes: 2, reason: 'Two fixture routes, argued for the test.'}, ...extra});
    assert.equal(plan([view()]).length, 2);
    assert.throws(() => plan([view({sitemap: undefined})]), /needs sitemap: \{since: 'YYYY-MM-DD'/, 'no view adds a route without an argued reason');
    assert.throws(() => plan([view({sitemap: {since: 'soon', routes: 2, reason: 'Two fixture routes, argued for the test.'}})]), /needs sitemap/);
    assert.throws(() => plan([view({sitemap: {since: '2026-09-29', routes: 2, reason: 'short'}})]), /needs sitemap/);
    assert.throws(() => plan([view({sitemap: {since: '2026-09-29', routes: 1, reason: 'One route argued, two declared here.'}})]), /argues for 1 sitemap route\(s\) but declares 2/);
    assert.throws(() => plan([view({footer: {label: 'X', to: '/explore/z'}})]), /footer links '\/explore\/z', which is not one of its routes/);
    assert.throws(() => plan([view({footer: {label: '', to: '/explore/x'}})]), /footer needs a label/);
    assert.throws(() => plan([view({e2e: [{path: '/explore/z', name: 'z', minChars: 100}]})]), /e2e names '\/explore\/z'/);
    assert.throws(() => plan([view({e2e: [{path: '/explore/x', name: 'x'}]})]), /needs minChars/);
    const declared = view({footer: {label: 'Fixture door', to: '/explore/x'}, e2e: [{path: '/explore/y', name: 'fixture y', minChars: 400}]});
    assert.equal(plan([declared]).length, 2);
    assert.deepEqual(explorePages.footerLinks([declared]), [{label: 'Fixture door', to: '/explore/x'}]);
    assert.deepEqual(explorePages.e2eRoutes([declared]), [{path: 'explore/y', name: 'fixture y', minChars: 400, view: 'v'}], 'relative to the baseURL, as page.goto takes it');
    // A view with one route per area declares its e2e routes from the topic
    // keys it is handed (TOPIC_LABELS), checked like a list.
    const perArea = (pick) => view({e2e: ({topicKeys}) => [{path: pick, name: `fixture of ${topicKeys.length}`, minChars: 10}]});
    assert.equal(plan([perArea('/explore/x')]).length, 2);
    assert.throws(() => plan([perArea('/explore/z')]), /e2e names '\/explore\/z'/, 'a function\'s routes are held to the view\'s own routes too');
    assert.deepEqual(explorePages.e2eRoutes([perArea('/explore/x')], ['a', 'b']), [{path: 'explore/x', name: 'fixture of 2', minChars: 10, view: 'v'}]);
  });

  check('plugin: views are loaded one file per view from a directory, in file-name order', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explore-views-'));
    try {
      assert.deepEqual(explorePages.loadViews(path.join(dir, 'missing')), [], 'no directory is no views');
      assert.deepEqual(explorePages.loadViews(dir), []);
      const write = (file, id) => fs.writeFileSync(path.join(dir, file), `module.exports = {id: ${JSON.stringify(id)}};\n`);
      write('zeta.js', 'zeta');
      write('alpha.js', 'alpha');
      write('_helper.js', 'not-a-view');
      fs.writeFileSync(path.join(dir, 'notes.txt'), 'not a view');
      assert.deepEqual(explorePages.loadViews(dir).map((view) => view.id), ['alpha', 'zeta'], "sorted by file name; '_' files and non-JS skipped");
      write('beta.js', 'gamma');
      assert.throws(() => explorePages.loadViews(dir), /must export one view whose id is 'beta'/, 'the id is the file name, so two branches cannot add one view twice without a file conflict');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  check('plugin: the sitemap may rise by exactly the routes the views registered, and nothing else under /explore', () => {
    const views = [{id: 'a'}, {id: 'b'}];
    const manifest = {
      views: [
        {id: 'a', sitemap: {since: '2026-10-01', routes: 1, reason: 'r'}, routes: ['/explore']},
        {id: 'b', sitemap: {since: '2026-10-01', routes: 2, reason: 'r'}, routes: ['/explore/one', '/explore/two']},
      ],
    };
    const base = ['/', '/landscape', '/docs/tools'];
    const run = (options) => explorePages.sitemapExploreProblems({views, manifest, sitemapPaths: [...base, '/explore', '/explore/one', '/explore/two/'], ...options});
    assert.deepEqual(run({}), {exploreRoutes: ['/explore', '/explore/one', '/explore/two'], problems: []}, 'a trailing slash is the same URL');
    assert.match(run({sitemapPaths: [...base, '/explore', '/explore/one', '/explore/two', '/explore/stray']}).problems.join('\n'), /1 \/explore URL\(s\) no explore view registered \(\/explore\/stray\)/);
    assert.match(run({sitemapPaths: [...base, '/explore', '/explore/one']}).problems.join('\n'), /missing 1 route\(s\) explore-pages registered \(\/explore\/two\)/);
    assert.match(run({manifest: null}).problems.join('\n'), /left no routes-manifest\.json/);
    assert.match(run({views: [{id: 'a'}]}).problems.join('\n'), /the build is stale, rebuild/);
    const lying = {views: [{...manifest.views[0], sitemap: {since: '2026-10-01', routes: 3, reason: 'r'}}, manifest.views[1]]};
    assert.match(run({manifest: lying}).problems.join('\n'), /view 'a' argued for 3 sitemap route\(s\) and registered 1/);
    const undated = {views: [{...manifest.views[0], sitemap: {routes: 1}}, manifest.views[1]]};
    assert.match(run({manifest: undated}).problems.join('\n'), /no dated sitemap reason/);
    // No views: exactly the old gate — no allowance, and no /explore URL at all.
    assert.deepEqual(explorePages.sitemapExploreProblems({views: [], manifest, sitemapPaths: base}), {exploreRoutes: [], problems: []}, 'a stale manifest buys nothing once the views are gone');
    assert.match(explorePages.sitemapExploreProblems({views: [], manifest: null, sitemapPaths: [...base, '/explore']}).problems.join('\n'), /no explore view registered/);
    // The gate uses it: validate-build's ceiling is the base plus these routes
    // — and, since 2026-10-17, plus the routes any other plugin registers the
    // same way (time-pages' /closing-soon and /new, scripts/test-hub-time.mjs),
    // each its own `<gate>.routes.length` term. The /explore term stays exact.
    const validator = fs.readFileSync(path.join(root, 'scripts', 'validate-build.mjs'), 'utf8');
    assert.match(validator, /const SITEMAP_BASE_CEILING = \d+;/);
    assert.match(
      validator,
      /const SITEMAP_ROUTE_CEILING =\s*SITEMAP_BASE_CEILING \+ exploreSitemap\.exploreRoutes\.length(?:\s*\+\s*\w+Sitemap\.routes\.length)*;/,
    );
    assert.match(validator, /for \(const problem of exploreSitemap\.problems\) errors\.push/);
  });
  check('plugin: plugins/explore-views/ is the only extension point, wired to the footer and all five browser specs; with no view the plugin is not registered', () => {
    assert.ok(Array.isArray(explorePages.VIEWS));
    assert.deepEqual(explorePages.VIEWS.map((view) => view.id), explorePages.loadViews(explorePages.VIEWS_DIR).map((view) => view.id));
    assert.equal(explorePages.VIEWS_DIR, path.join(root, 'plugins', 'explore-views'));
    const config = fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8');
    assert.match(config, /explore-pages\.js/, 'docusaurus.config.ts names the plugin');
    // The footer is built from src/data/siteNav.ts since 2026-11-11; a
    // view's door the nav data does not place yet is appended to its last
    // column, so a view still adds its link from its own file.
    assert.match(config, /\.\.\.explorePages\.FOOTER_LINKS\.filter\(/, "the footer's last column carries each view's door");
    assert.deepEqual(explorePages.FOOTER_LINKS, explorePages.footerLinks(explorePages.VIEWS));
    // Every route this build registers is driven by the browser suite
    // (2026-09-29: all 20 of the final set, the 18 guides included).
    const e2ePaths = explorePages.e2eRoutes(explorePages.VIEWS, model.topicKeys).map((route) => `/${route.path}`).sort();
    const allPaths = explorePages.planRoutes(explorePages.VIEWS, model).map((route) => route.path).sort();
    assert.deepEqual(e2ePaths, allPaths, 'every /explore route is in the browser suite (a view\'s e2e)');
    for (const spec of ['hydration', 'no-javascript', 'heading-order', 'console-clean', 'mobile']) {
      const source = fs.readFileSync(path.join(root, 'tests', 'e2e', `${spec}.spec.ts`), 'utf8');
      assert.match(source, /import \{EXPLORE_E2E_ROUTES\} from '\.\/explore-routes';/, `${spec}.spec.ts does not read the views' e2e routes`);
      assert.match(source, /EXPLORE_E2E_ROUTES\.(map|forEach)|of EXPLORE_E2E_ROUTES/, `${spec}.spec.ts imports the views' e2e routes but never visits them`);
    }
    const metadata = path.join(root, '.docusaurus', 'site-metadata.json');
    if (fs.existsSync(metadata)) {
      const registered = 'explore-pages' in JSON.parse(fs.readFileSync(metadata, 'utf8')).pluginVersions;
      assert.equal(registered, explorePages.VIEWS.length > 0, 'the plugin is registered exactly when VIEWS names a view');
    }
  });
}

// ---------------------------------------------------------------------------
// 2. The real data

async function realDataChecks({model, input, generated}) {
  const text = generated.text;
  const landscape = input.landscape;
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const liveIds = model.rows.filter((row) => row.live).map((row) => row.id);

  check('registry: every key matches the live data', () => {
    assert.deepEqual(model.problems, []);
    assert.deepEqual(model.diagnostics, {duplicateIds: [], unknownTopics: []});
    assert.deepEqual(model.topicKeys, input.vocab.topicKeys, 'topics in TOPIC_LABELS order');
  });

  const {datePassed, readerToday} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'datePassed.ts')).href);
  check('opportunities: no dated window is ever standing, and the dated set is datePassed\'s own', () => {
    const lifecycles = uniq(
      landscape.categories.flatMap((c) => c.subcategories.flatMap((s) => s.items.map((item) => item.lifecycle))).filter((v) => typeof v === 'string'),
    ).sort();
    assert.deepEqual(input.vocab.lifecyclesProbed, lifecycles, 'datePassed was asked about every lifecycle the catalogue carries');
    const marks = (lifecycle) => datePassed({lifecycle, lifecycleDate: '2000-01-01'}, '2100-01-01');
    assert.deepEqual(input.vocab.datedLifecycles, lifecycles.filter(marks), 'vocab.datedLifecycles is exactly what datePassed marks');
    assert.ok(input.vocab.datedLifecycles.includes('deadline'), "'deadline' is a dated window");
    assert.deepEqual(model.opportunities.datedLifecycles, input.vocab.datedLifecycles);
    let standingRows = 0;
    let datedRows = 0;
    for (const key of model.topicKeys) {
      const opp = model.topics[key].opportunities;
      for (const id of opp.standing) {
        const row = rowById.get(id);
        assert.ok(row.live && row.pillar === 'opportunities', `${key}: ${id} is not a live opportunity`);
        assert.ok(!marks(row.lifecycle), `${key}: ${id} is '${row.lifecycle}', a dated window, listed as standing`);
        assert.equal(datePassed(row, '9999-12-31'), false, `${key}: ${id} is standing but a passed date would mark it`);
        standingRows += 1;
      }
      const expected = model.rows
        .filter((row) => row.live && row.pillar === 'opportunities' && row.topics.includes(key) && marks(row.lifecycle))
        .map((row) => row.id)
        .sort();
      assert.deepEqual(opp.dated.map((entry) => entry.id).sort(), expected, `${key}: every live dated opportunity is listed in dated, once`);
      for (const entry of opp.dated) {
        const row = rowById.get(entry.id);
        assert.deepEqual(entry, {id: row.id, lifecycle: row.lifecycle, lifecycleDate: row.lifecycleDate}, `${entry.id}: dated entry is not the row's own lifecycle and date`);
        // The entry is exactly what DeadlineNote hands datePassed: unmarked on
        // its own day, marked on any later one.
        if (/^\d{4}-\d{2}-\d{2}/.test(entry.lifecycleDate ?? '')) {
          assert.equal(datePassed(entry, entry.lifecycleDate.slice(0, 10)), false, `${entry.id}: marked passed on its own day`);
          assert.equal(datePassed(entry, '9999-12-31'), true, `${entry.id}: DeadlineNote could never mark it passed`);
        }
        datedRows += 1;
      }
    }
    assert.ok(standingRows > 0 && datedRows > 0, `only ${standingRows} standing and ${datedRows} dated topic entries`);
    // The failure this replaced: on 2026-09-29 four live deadline rows whose
    // dates had passed were counted as "open now". Whatever the day, no row
    // with a passed date is standing.
    const standingIds = new Set(model.topicKeys.flatMap((key) => model.topics[key].opportunities.standing));
    for (const today of ['2026-09-29', readerToday()]) {
      const passed = model.rows.filter((row) => row.live && row.pillar === 'opportunities' && datePassed(row, today));
      assert.deepEqual(passed.filter((row) => standingIds.has(row.id)).map((row) => row.id), [], `a row whose date had passed by ${today} is listed as standing`);
    }
  });

  check('populations: catalogue ⊇ stats ⊇ learning, each by its row-state predicate', () => {
    const items = landscape.categories.flatMap((c) => c.subcategories.flatMap((s) => s.items));
    assert.equal(model.populations.catalogue, items.length);
    assert.equal(model.populations.stats, items.filter((item) => isLive(item)).length);
    const learningIndex = JSON.parse(text['learning-index.json']);
    assert.equal(model.populations.learning, learningIndex.items.length, 'the learning population is exactly /learning\'s index');
  });

  check('completeness: every live row sits in exactly one question, fallback track line or rest line', () => {
    const lines = [...model.questions, ...model.trackLines, ...model.restLines];
    const seen = new Map();
    for (const line of lines) for (const id of line.rowIds) seen.set(id, (seen.get(id) ?? 0) + 1);
    assert.deepEqual([...seen.values()].filter((n) => n !== 1), [], 'no row in two lines');
    assert.deepEqual(liveIds.filter((id) => !seen.has(id)), [], 'no live row in none');
    const groups = landscape.categories.flatMap((c) => c.subcategories.flatMap((s) => (s.intents?.groups ?? []).map((g) => `${s.key}/${g.key}`)));
    assert.deepEqual(model.questions.map((q) => q.id), groups, 'every intents group, once, in shelf and declared order');
    const withoutIntents = landscape.categories.flatMap((c) => c.subcategories.filter((s) => !(s.intents?.groups?.length)));
    assert.deepEqual(uniq(model.trackLines.map((line) => line.shelf)), withoutIntents.filter((s) => s.items.some((item) => isLive(item))).map((s) => s.key), 'fallback lines cover exactly the shelves with no intents');
  });

  check('completeness: every question and fallback track line has exactly one primary place (an area or "shared")', () => {
    for (const line of [...model.questions, ...model.trackLines]) {
      const homes = model.topicKeys.filter((key) => [...model.topics[key].questions.home, ...model.topics[key].questions.trackLines].includes(line.id));
      const places = homes.length + (line.home === null ? 1 : 0);
      assert.equal(places, 1, `${line.id} has ${places} primary places`);
      if (line.home) assert.deepEqual(homes, [line.home]);
      assert.ok(!line.alsoIn.includes(line.home ?? ''), `${line.id} lists its home in alsoIn`);
    }
  });

  check('ordering: every row list is in entry order', () => {
    const inOrder = (ids, what) => {
      const rows = ids.map((id) => rowById.get(id));
      assert.deepEqual(ids, explore.orderEntries(rows).map((row) => row.id), `${what} is not in entry order`);
    };
    for (const q of model.questions) inOrder(q.rowIds, q.id);
    for (const key of model.topicKeys) {
      const t = model.topics[key];
      inOrder(t.rowIds, `${key} rows`);
      inOrder(t.evidence.rowIds, `${key} evidence`);
      inOrder(t.security.rowIds, `${key} security`);
      inOrder(t.opportunities.standing, `${key} standing opportunities`);
      const days = t.opportunities.dated.map((entry) => (/^\d{4}-\d{2}-\d{2}/.test(entry.lifecycleDate ?? '') ? entry.lifecycleDate.slice(0, 10) : '~'));
      assert.deepEqual(days, [...days].sort(), `${key} dated opportunities are not earliest day first`);
    }
    for (const edge of model.tagEdges) inOrder(edge.picks, `${edge.id} picks`);
  });

  // Anchors: the ids the destination pages collect, by the pages' own code.
  const shelfModule = (key) => JSON.parse(text[`shelf-${key}.json`]);
  const {groupByIntent} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'shelfIntents.ts')).href);
  const buildDir = path.join(root, 'build');
  const html = new Map();
  const builtHtml = (permalink) => {
    const file = path.join(buildDir, `${permalink.replace(/^\//, '')}.html`);
    if (!html.has(file)) html.set(file, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
    return html.get(file);
  };
  const hasId = (source, id) => new RegExp(`\\sid=["']?${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=["'\\s>])`).test(source);
  const useBuild = generated.fromBuild && fs.existsSync(path.join(buildDir, 'sitemap.xml'));
  let htmlChecked = 0;
  const inBuild = (href) => {
    if (!useBuild) return;
    const [page, id] = href.split('#');
    const source = builtHtml(page);
    assert.ok(source !== null, `built page for ${page} is missing`);
    assert.ok(hasId(source, id), `${href}: no element with that id in the built page`);
    htmlChecked += 1;
  };

  check('anchors: every question, rest and fallback line anchor is one its page collects', () => {
    const pages = new Set(Object.values(input.shelfSectionPages));
    for (const line of [...model.questions, ...model.restLines]) {
      if (!line.anchor) continue;
      const [page, id] = line.anchor.split('#');
      assert.ok(pages.has(page), `${line.id}: ${page} is not a shelf section page`);
      const shelf = shelfModule(line.shelf);
      const keys = groupByIntent(shelf.items, shelf.intents).map((bucket) => bucket.key);
      assert.ok(keys.includes(line.id.split('/')[1]), `${line.id}: ShelfLandscape would not collect ${id}`);
      inBuild(line.anchor);
    }
    const missing = model.questions.filter((q) => q.count > 0 && !q.anchor).map((q) => q.id);
    assert.deepEqual(missing, [], 'a question with live rows always has an anchor');
    for (const line of model.trackLines) {
      assert.ok(line.anchor, `${line.id} has no anchor`);
      inBuild(line.anchor);
    }
  });

  check('anchors: glossary terms, area terms and TOPIC_ROUTES headings resolve', () => {
    const glossary = new Set(model.glossary.map((term) => term.anchor));
    assert.equal(model.glossary.length, glossary.size, 'glossary anchors are unique');
    for (const term of model.glossary) inBuild(`${model.glossaryPermalink}#${term.anchor}`);
    for (const key of model.topicKeys) {
      const anchor = model.topics[key].areaTerm;
      if (anchor) assert.ok(glossary.has(anchor), `${key}: area term ${anchor} is not a glossary anchor`);
      const to = model.topics[key].route;
      if (to && to.includes('#')) {
        const [page, id] = to.split('#');
        assert.ok((model.docHeadings[page] ?? []).some((h) => h.id === id), `TOPIC_ROUTES['${key}'] anchor #${id} is not a heading of ${page}`);
        inBuild(to);
      }
      const meaning = model.topics[key].meaning;
      assert.ok(meaning && meaning.text, `${key} has no meaning (data/explore/sections/areaMeanings.json)`);
      if (meaning.more) inBuild(meaning.more.href);
    }
    for (const term of model.glossary) {
      for (const link of term.internalLinks) {
        if (!link.href.startsWith('/docs/')) continue;
        const [page, id] = link.href.split('#');
        assert.ok(input.docPageLinks.some((p) => p.permalink === page), `glossary ${term.anchor}: ${page} is not a docs page`);
        // A shelf entry's anchor is rendered by the shelf, not a heading
        // (2026-10-22: Open-weight model names Llama, Qwen and gpt-oss).
        if (id?.startsWith('shelf-entry-')) inBuild(link.href);
        else if (id && model.docHeadings[page]) assert.ok(model.docHeadings[page].some((h) => h.id === id), `glossary ${term.anchor}: #${id} is not a heading of ${page}`);
      }
    }
  });

  check('doc-page-links: sorted, classified by prefix, and consistent with "Mentioned in:"', () => {
    const pages = input.docPageLinks;
    assert.deepEqual(pages.map((p) => p.permalink), [...pages.map((p) => p.permalink)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    const allRows = new Set(model.rows.map((row) => row.id));
    for (const page of pages) {
      assert.ok(
        [docSectionOf(page.permalink, true), docSectionOf(page.permalink, false)].includes(page.section),
        `${page.permalink}: section '${page.section}' is not what its path prefix gives`,
      );
      assert.deepEqual(page.rowIds, uniq(page.rowIds).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), `${page.permalink}: rowIds sorted and unique`);
      for (const id of page.rowIds) assert.ok(allRows.has(id), `${page.permalink} links ${id}, which is not a row`);
    }
    const byPermalink = new Map(pages.map((p) => [p.permalink, p]));
    let mentions = 0;
    for (const item of landscape.categories.flatMap((c) => c.subcategories.flatMap((s) => s.items))) {
      for (const page of item.mentionedIn ?? []) {
        mentions += 1;
        assert.ok(byPermalink.get(page.permalink)?.rowIds.includes(item.id), `${item.id} is "Mentioned in" ${page.permalink}, which doc-page-links does not say links it`);
      }
    }
    assert.ok(mentions > 100, `only ${mentions} "Mentioned in" lines checked`);
    assert.equal(docSectionOf('/docs/learn/use-coding-agents-safely', false), 'learn-route');
    assert.equal(docSectionOf('/docs/learn/courses', true), 'other', 'a folder index directly under learn is not a route');
    assert.equal(docSectionOf('/docs/learn/collections/proof-of-learning', false), 'collection');
    assert.equal(docSectionOf('/docs/skills', true), 'skills');
  });

  check('edges: the snapshot of the tag and guide edge sets', () => {
    const snapshot = {
      _about: 'The /explore edge sets on the live data. scripts/test-explore.mjs fails when they change; review the change, then run it with --update-snapshot.',
      tagEdges: model.tagEdges.map((e) => ({id: e.id, strength: e.strength, kind: e.kind})),
      guideEdges: model.guideEdges.map((e) => ({id: e.id, pageCount: e.pageCount})),
    };
    if (flag('--update-snapshot')) {
      fs.writeFileSync(SNAPSHOT, `${JSON.stringify(snapshot, null, 2)}\n`);
      console.log(`test-explore: wrote ${path.relative(root, SNAPSHOT)}`);
    }
    const stored = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
    assert.deepEqual(snapshot, stored, 'the edge sets changed; review them, then rerun with --update-snapshot');
  });

  check('edges: relatedTopics.json pairs are strong edges, except the documented ones', () => {
    const related = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'relatedTopics.json'), 'utf8'));
    const pairs = uniq(Object.entries(related).flatMap(([a, list]) => list.map((n) => [a, n.key].sort().join('--'))));
    const strong = new Set(model.tagEdges.filter((e) => e.strength === 'strong').map((e) => e.id));
    // relatedTopics.json is counted by scripts/generate-people-topics.mjs over
    // data/landscape.json's map-only rows (hub rows carry no id there;
    // tombstones and withdrawn rows count) and has no z gate. The model counts
    // live rows, hub rows included, and asks z >= 3. With the 2026-11-18
    // content round (4,129 live rows), only one pair differs, for a stated
    // reason; any other difference fails.
    const EXPECTED_EXCEPTIONS = {
      'career-and-community--coding-with-a-disability': 'z below 3: 25 shared rows at lift 1.57 (z 2.29) is within chance',
    };
    const exceptions = pairs.filter((id) => !strong.has(id)).sort();
    assert.deepEqual(exceptions, Object.keys(EXPECTED_EXCEPTIONS).sort(), 'a relatedTopics.json pair that is not a strong edge must be explained here');
    for (const id of exceptions) assert.ok(model.pairs.find((p) => p.id === id).count >= topicPairs.RELATED_TOPIC_MIN_ROWS);
    assert.equal(model.tagEdges.filter((e) => e.strength === 'strong').length + model.tagEdges.filter((e) => e.strength === 'moderate').length, model.tagEdges.length);
  });

  // Parity: every count a page prints beside a link equals what the page it
  // links to shows, computed by that page's own code.
  const {EMPTY_LEARNING_QUERY, selectLearning, LEVEL_ORDER} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'learningFilter.ts')).href);
  const {EMPTY_QUERY, selectPeople, STARTER_LANES} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'peopleFilter.ts')).href);
  const {TOPIC_LABELS} = await import(pathToFileURL(path.join(root, 'src', 'lib', 'landscapeFilter.ts')).href);
  const learningIndex = JSON.parse(text['learning-index.json']);
  const shelfLabels = Object.fromEntries(learningIndex.shelves.map((s) => [s.key, s.label]));
  const people = input.people;

  check('parity: /landscape?topic= counts (its topicOptions rule)', () => {
    const counts = new Map();
    for (const item of landscape.categories.flatMap((c) => c.subcategories.flatMap((s) => s.items))) {
      for (const key of item.topics ?? []) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const key of model.topicKeys) {
      const handoff = explore.landscapeHandoff(model, key);
      assert.equal(handoff.count, counts.get(key) ?? 0, `${key}: /landscape?topic= shows ${counts.get(key)}`);
      assert.equal(handoff.href, `/landscape?topic=${key}`);
    }
  });

  check('parity: /learning?topic=&level= counts (selectLearning)', () => {
    for (const key of model.topicKeys) {
      const all = selectLearning(learningIndex.items, {...EMPTY_LEARNING_QUERY, topic: key}, shelfLabels).length;
      assert.equal(explore.learningHandoff(model, key).count, all, `${key}: /learning?topic=`);
      for (const level of LEVEL_ORDER) {
        const shown = selectLearning(learningIndex.items, {...EMPTY_LEARNING_QUERY, topic: key, level}, shelfLabels).length;
        const handoff = explore.learningHandoff(model, key, level);
        assert.equal(handoff.count, shown, `${key}/${level}: /learning shows ${shown}`);
        assert.equal(handoff.href, `/learning?topic=${key}&level=${level}`);
      }
    }
  });

  check('parity: /people?topic=&purpose= counts (selectPeople)', () => {
    for (const key of model.topicKeys) {
      assert.equal(explore.peopleHandoff(model, key).count, selectPeople(people, {...EMPTY_QUERY, topic: key}, TOPIC_LABELS).length);
      for (const purpose of input.vocab.purposeKeys) {
        const shown = selectPeople(people, {...EMPTY_QUERY, topic: key, purpose}, TOPIC_LABELS).length;
        assert.equal(explore.peopleHandoff(model, key, purpose).count, shown, `${key}/${purpose}`);
      }
    }
  });

  check('parity: question counts equal ShelfRoutes group counts (groupByIntent over live rows)', () => {
    for (const q of model.questions) {
      const shelf = shelfModule(q.shelf);
      const bucket = groupByIntent(shelf.items.filter((item) => isLive(item)), shelf.intents).find((b) => b.key === q.key);
      assert.equal(q.count, bucket?.entries.length ?? 0, `${q.id}`);
    }
  });

  // The number beside q.anchor is the one the group heading there prints.
  // ShelfLandscape's groupTotals counts the LIVE rows of shelf.items (every
  // row the shelf module holds, retired-but-listed included, drawn marked) on
  // the intent axis, and on the track axis for a shelf without intents — the
  // route chooser's number, since 2026-10-17.
  check('parity: every question, rest and track line hands off the count the shelf page heading it links to prints (ShelfLandscape groupTotals)', () => {
    let differ = 0;
    for (const q of model.questions) {
      const shelf = shelfModule(q.shelf);
      assert.ok(shelf.items.every((item) => !isTombstone(item)), `${q.shelf}: the shelf module holds a tombstone`);
      const heading = groupByIntent(shelf.items, shelf.intents).find((b) => b.key === q.key)?.entries.filter((item) => isLive(item)).length ?? 0;
      assert.equal(q.count, heading, `${q.id}: the heading at ${q.anchor} reads ${heading}`);
      assert.deepEqual(explore.questionHandoff(q), {href: q.anchor, count: heading, population: 'catalogue'}, q.id);
      assert.ok(q.catalogueCount >= q.count, `${q.id}: the shelf module holds the live rows`);
      if (q.catalogueCount !== q.count) differ += 1;
    }
    for (const line of model.restLines) {
      const shelf = shelfModule(line.shelf);
      const heading = groupByIntent(shelf.items, shelf.intents).find((b) => b.key === 'rest')?.entries.filter((item) => isLive(item)).length ?? 0;
      assert.equal(explore.questionHandoff(line).count, heading, `${line.id}`);
    }
    for (const line of model.trackLines) {
      const shelf = shelfModule(line.shelf);
      const heading = shelf.items.filter((item) => isLive(item) && (item.track || 'unclassified') === (line.track || 'unclassified')).length;
      assert.equal(explore.questionHandoff(line).count, heading, `${line.id}`);
    }
    console.log(`test-explore: ${model.questions.length} question headings checked; ${differ} also draw retired rows, marked and not counted`);
  });

  check('parity: learning rungs are /learning minus the evidence shelves; their hand-off keeps /learning\'s count', () => {
    const evidenceShelves = new Set(input.registry.evidence.shelves);
    for (const key of model.topicKeys) {
      for (const level of LEVEL_ORDER) {
        const shown = selectLearning(learningIndex.items, {...EMPTY_LEARNING_QUERY, topic: key, level}, shelfLabels);
        const rung = explore.learnRung(model, key, level);
        const onRung = shown.filter((item) => !evidenceShelves.has(item.shelf));
        assert.equal(model.topics[key].rungs[level].evidenceFree, onRung.length, `${key}/${level}: rung`);
        assert.equal(model.topics[key].ladder.withoutEvidence[level], onRung.length, `${key}/${level}: ladder.withoutEvidence`);
        assert.equal(rung.state, explore.stepState(onRung.length), `${key}/${level}: state from the rung without the evidence shelves`);
        assert.deepEqual([...rung.rowIds].sort(), onRung.map((item) => item.id).sort(), `${key}/${level}: rung rows`);
        assert.equal(rung.count, shown.length, `${key}/${level}: the one number printed is /learning's`);
        assert.equal(rung.href, `/learning?topic=${key}&level=${level}`);
      }
    }
  });

  check('vocabularies are read, never retyped: levels, doc sections and the starter lanes', () => {
    // Levels: LEVEL_ORDER, through vocab.
    assert.deepEqual(input.vocab.levelKeys, LEVEL_ORDER);
    assert.deepEqual(model.levels, LEVEL_ORDER);
    for (const key of model.topicKeys) {
      assert.deepEqual(Object.keys(model.topics[key].ladder.learning), [...LEVEL_ORDER, 'unstated']);
      assert.deepEqual(Object.keys(model.topics[key].rungs), LEVEL_ORDER);
    }
    // No copy of either list in the model's code (comments aside).
    const code = fs
      .readFileSync(path.join(root, 'plugins', 'lib', 'explore-model.js'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const literal of [...LEVEL_ORDER, 'handbook', 'skills', 'collection', 'learn-route', 'start-here', 'tutorial']) {
      assert.ok(!code.includes(`'${literal}'`), `plugins/lib/explore-model.js types '${literal}': read it from its owner instead`);
    }
    // Doc sections: the model's guide and list sections are docSectionOf's.
    for (const section of [...explore.GUIDE_SECTIONS, ...explore.LIST_SECTIONS]) assert.ok(DOC_SECTIONS.includes(section), section);
    assert.deepEqual(explore.GUIDE_SECTIONS, ['handbook', 'skills']);
    assert.deepEqual(explore.LIST_SECTIONS, ['collection', 'tools']);
    for (const page of input.docPageLinks) assert.ok(DOC_SECTIONS.includes(page.section), `${page.permalink}: '${page.section}' is not in DOC_SECTIONS`);
    // Starter lanes: each lane's own homeQuery.topic, then only the
    // registry's extensions, and the registry repeats none of them.
    const extend = input.registry.startForTopics.extend;
    assert.deepEqual(input.vocab.starterLanes, STARTER_LANES.map((lane) => lane.key));
    for (const lane of STARTER_LANES) {
      const home = lane.homeQuery?.topic ?? null;
      assert.equal(input.vocab.starterLaneHomeTopics[lane.key], home, `${lane.key}: vocab reads homeQuery.topic`);
      assert.deepEqual(model.people.laneTopics[lane.key], uniq([...(home ? [home] : []), ...(extend[lane.key] ?? [])]), lane.key);
      assert.ok(!(extend[lane.key] ?? []).includes(home), `startForTopics.extend['${lane.key}'] repeats its homeQuery.topic`);
    }
    for (const lane of Object.keys(extend)) assert.ok(STARTER_LANES.some((known) => known.key === lane), lane);
  });

  check('tag edges: the moderate z floor is one registry line, and moves no strong edge', () => {
    assert.equal(input.registry.tagEdges.moderateMinZ, model.thresholds.moderateMinZ);
    if (model.thresholds.moderateMinZ === null) assert.ok(model.pairs.every((pair) => pair.heldBackByZ === false), 'no floor holds nothing back');
    // Compared with the model under NO floor, whatever the registry sets, so
    // the check holds when the registry's own floor is on (the map set 1.96).
    const floor = 1.96;
    const withFloor = (value) => explore.buildExploreModel({...input, registry: {...input.registry, tagEdges: {moderateMinZ: value}}});
    const floored = withFloor(floor);
    const unfloored = model.thresholds.moderateMinZ === null ? model : withFloor(null);
    assert.deepEqual(floored.problems, []);
    const ids = (m, strength) => m.tagEdges.filter((edge) => edge.strength === strength).map((edge) => edge.id);
    assert.deepEqual(ids(floored, 'strong'), ids(unfloored, 'strong'), 'a floor never moves a strong edge');
    assert.deepEqual(ids(model, 'strong'), ids(unfloored, 'strong'), "the registry's floor moves no strong edge either");
    const heldBack = floored.pairs.filter((pair) => pair.heldBackByZ).map((pair) => pair.id);
    for (const id of heldBack) {
      const before = unfloored.pairs.find((pair) => pair.id === id);
      assert.equal(before.strength, 'moderate', `${id} was held back but was not moderate`);
      assert.ok(before.z < floor, `${id}: z ${before.z}`);
    }
    assert.deepEqual(ids(floored, 'moderate'), ids(unfloored, 'moderate').filter((id) => !heldBack.includes(id)));
    console.log(`test-explore: a moderateMinZ of ${floor} would hold back ${heldBack.join(', ') || 'no edge'}`);
  });

  check('area meanings: every area says what it is, in its own plain sentence (data/explore/sections/areaMeanings.json)', () => {
    const file = JSON.parse(fs.readFileSync(path.join(root, 'data', 'explore', 'sections', 'areaMeanings.json'), 'utf8'));
    assert.deepEqual(Object.keys(file.areas), model.topicKeys, 'one sentence per area, in TOPIC_LABELS order');
    const descriptions = new Map(input.docPageLinks.filter((page) => page.description).map((page) => [page.description.trim().toLowerCase(), page.permalink]));
    for (const key of model.topicKeys) {
      const meaning = model.topics[key].meaning;
      assert.equal(meaning.text, file.areas[key].text, key);
      assert.ok(meaning.text.length <= explore.AREA_MEANING_MAX, `${key}: ${meaning.text.length} characters`);
      assert.equal(explore.firstSentence(meaning.text), meaning.text, `${key}: one sentence`);
      assert.ok(!descriptions.has(meaning.text.toLowerCase()), `${key}: the description of ${descriptions.get(meaning.text.toLowerCase())}`);
      assert.deepEqual(words.plainLanguageProblems(meaning.text), [], key);
      if (meaning.more) {
        const term = model.glossary.find((entry) => entry.anchor === meaning.more.anchor);
        assert.ok(term, `${key}: more '${meaning.more.anchor}' is not a glossary term`);
        assert.equal(meaning.more.href, `${model.glossaryPermalink}#${meaning.more.anchor}`);
        assert.notEqual(term.firstSentence, meaning.text, `${key}: quotes the glossary's definition of one thing in it`);
      }
      assert.equal(model.topics[key].areaTerm, meaning.more?.anchor ?? null);
      assert.ok(!('oneLine' in model.topics[key]), `${key}: the route-description fallback is gone`);
    }
    assert.ok(!('areaTerms' in input.registry), 'registry.json no longer holds areaTerms');
  });

  check('one count basis on the live data: the totals every page prints are /landscape\'s', () => {
    const items = landscape.categories.flatMap((c) => c.subcategories.flatMap((s) => s.items.map((item) => ({item, pillar: c.key}))));
    const tagged = (key, pillar = null) => items.filter(({item, pillar: p}) => (item.topics ?? []).includes(key) && (pillar === null || p === pillar)).length;
    assert.equal(model.populations.catalogue, items.length, 'the field total is the catalogue');
    for (const key of model.topicKeys) {
      const facts = explore.areaFacts(model, key);
      assert.equal(model.topics[key].counts.catalogue, tagged(key), `${key}: area total`);
      assert.equal(facts.entries.count, tagged(key));
      assert.deepEqual(facts.byPillar.map((entry) => entry.count), model.pillars.map((pillar) => tagged(key, pillar)), `${key}: by pillar`);
      assert.equal(explore.opportunitiesHandoff(model, key).count, tagged(key, 'opportunities'), `${key}: the Opportunities panel of /landscape?topic=`);
      assert.equal(explore.areaHandoff(model, key, {area: {[key]: `/explore/${key}`}}).count, tagged(key), `${key}: the guide prints the same total`);
    }
    // One number for the security area's tagged total, on the board and on
    // the Landscape link beside it (423 and 424 sat on one screen before).
    assert.equal(model.security.topicTagged, explore.landscapeHandoff(model, model.security.topic).count);
    assert.ok(model.security.count >= model.security.live && model.security.live === model.security.rowIds.length);
    // The numbers the 2026-09-29 decision named, so a reader can check this
    // page against /landscape by eye; a data change moves them with it.
    console.log(
      `test-explore: one count basis — ${model.populations.catalogue} entries; ` +
        ['ai-assisted-coding', 'ai-agents', 'ai-safety-security'].filter((key) => model.topics[key]).map((key) => `${key} ${model.topics[key].counts.catalogue}`).join(', '),
    );
  });

  check('people on the live data: every named person carries a reason, nobody is named for having work on the map alone, and people for one language or place come after the rest', () => {
    const personById = new Map(input.people.map((person) => [person.id, person]));
    const places = explore.wholeWords([...input.vocab.languageNames, ...input.vocab.countryNames, ...input.registry.startWith.placeWords]);
    let named = 0;
    for (const key of model.topicKeys) {
      for (const pick of model.topics[key].people.picks) {
        named += 1;
        const person = personById.get(pick.id);
        assert.ok(['recommended', 'start'].includes(pick.tier), `${key}: ${pick.id} tier ${pick.tier}`);
        assert.equal(pick.reason, (pick.tier === 'recommended' ? person.recommendedFor : person.startWhy).trim(), `${key}: ${pick.id}'s reason is the line a person wrote`);
        assert.ok((person.topics ?? []).includes(key), `${key}: ${pick.id} does not carry the area`);
      }
      // People for no one language or place first, as Start with orders its
      // picks; then, within each band, recommendations first.
      const picks = model.topics[key].people.picks;
      const specific = (pick) => {
        const codes = personById.get(pick.id).languages ?? [];
        return (codes.length > 0 && !codes.some((code) => code === 'en' || code.startsWith('en-'))) || places.test(pick.reason);
      };
      for (const pick of picks) assert.equal(pick.placeSpecific, specific(pick), `${key}: ${pick.id} is ${specific(pick) ? '' : 'not '}for one language or place`);
      const bands = picks.map((pick) => `${specific(pick) ? 1 : 0}.${pick.tier === 'recommended' ? 0 : 1}`);
      assert.deepEqual(bands, [...bands].sort(), `${key}: no one language or place first, then recommendations first in each`);
      assert.equal(model.topics[key].people.placeSpecific, picks.filter(specific).length);
    }
    // The judged case (2026-09-29): Web development named four single-language
    // educators before Blake Watson; they are still named, after him.
    const web = model.topics['web-development'].people.picks;
    assert.equal(web[0].placeSpecific, false, `web development: ${web.map((pick) => pick.name).join(', ')}`);
    assert.ok(web.some((pick) => pick.placeSpecific), 'the language-specific educators are still named');
    // J2: the MCP guide names people with a reason (on 2026-09-29 it named
    // only people with work on the map, alphabetically).
    assert.ok(model.topics['mcp-and-tools'].people.picks.length > 0, 'MCP names someone with a reason');
    console.log(`test-explore: people — ${named} named with a reason across ${model.topicKeys.length} areas; ${model.topicKeys.filter((key) => model.topics[key].people.picks.length === 0).join(', ') || 'none'} name no one`);
  });

  check('relations on the live data: J2 in words, and the one absence a page states', () => {
    const mcp = explore.relationBetween(model, 'ai-agents', 'mcp-and-tools');
    assert.equal(mcp.share.of, 'mcp-and-tools', 'the larger share is said: of MCP');
    assert.equal(mcp.share.about, 'ai-agents');
    assert.equal(mcp.share.phrase, '3 in 4', 'J2: 3 in 4 MCP entries are also about agents');
    assert.equal(mcp.tag?.kind, 'used', 'mostly tools and references used together');
    const sentence = words.relationDetail(mcp, (key) => key);
    assert.deepEqual(words.plainLanguageProblems(sentence), [], sentence);
    // The absences a page states: the guides join the two, the tags keep
    // them apart. On 2026-09-29, exactly coding × security; a new one is a
    // decision for the pages that state it, so it fails here until named.
    const EXPECTED_APART = ['ai-assisted-coding--ai-safety-security'];
    assert.deepEqual(explore.apartButExplained(model).map((note) => note.id), EXPECTED_APART);
    const coding = explore.apartButExplained(model, 'ai-assisted-coding')[0];
    assert.equal(coding.security, model.security.topic);
    assert.ok(coding.guides >= explore.GUIDE_MIN_PAGES && coding.both > 0);
    assert.deepEqual(explore.apartButExplained(model, model.security.topic).map((note) => note.id), EXPECTED_APART, 'the safety guide states it too');
    for (const key of model.topicKeys) {
      const next = explore.relationsOf(model, key);
      for (const relation of next) {
        const pair = model.pairs.find((p) => p.id === [key, relation.other].sort().join('--'));
        assert.equal(relation.both, pair.catalogueCount, `${key} × ${relation.other}`);
      }
      // The tag edges first, then the guide edges alone; in each, the most
      // shared entries first; the first TAG edge marked, and nothing else.
      const bands = next.map((n) => (n.tag ? 0 : 1));
      assert.deepEqual(bands, [...bands].sort(), `${key}: the tag edges before the guide edges alone`);
      for (const band of [0, 1]) {
        const counts = next.filter((n) => (n.tag ? 0 : 1) === band).map((n) => n.both);
        assert.deepEqual(counts, [...counts].sort((a, b) => b - a), `${key}: each band by shared entries, most first`);
      }
      const firstTag = next.find((n) => n.tag)?.other ?? null;
      assert.deepEqual(next.map((n) => n.strongest), next.map((n) => n.other === firstTag), `${key}: only the first tag edge is the strongest`);
      assert.equal(explore.strongestNeighbour(model, key), firstTag, key);
    }
    // J2, the judged case: MCP is most tied to AI agents, not Coding with AI.
    assert.equal(explore.strongestNeighbour(model, 'mcp-and-tools'), 'ai-agents');
  });

  check('start with on the live data: only picks mainly about the area or recommended for its job, neutral before language- or place-specific, learning first in the understanding areas', () => {
    const startWith = input.registry.startWith;
    const understanding = new Set(startWith.understanding);
    const places = explore.wholeWords([...input.vocab.languageNames, ...input.vocab.countryNames, ...startWith.placeWords]);
    const lines = [];
    for (const key of model.topicKeys) {
      const start = model.topics[key].start;
      const jobs = explore.wholeWords(startWith.jobWords[key] ?? [], {caseless: true});
      const rows = start.rowIds.map((id) => rowById.get(id));
      const byJob = (row) => row.topics[0] !== key && Boolean(jobs && row.recommendedFor && jobs.test(row.recommendedFor));
      for (const row of rows) {
        assert.ok(row.live && row.pick && row.topics.includes(key) && row.pillar !== 'opportunities' && !model.evidence.shelves.includes(row.shelf), `${key}: ${row.id}`);
        assert.ok(row.topics[0] === key || byJob(row), `${key}: ${row.id} is about '${row.topics[0]}' and names no job of '${key}' — it may not fill this list`);
      }
      // Every qualifying pick is in, once.
      const pool = model.rows.filter((row) => row.live && row.pick && row.topics.includes(key) && row.pillar !== 'opportunities' && !model.evidence.shelves.includes(row.shelf));
      const qualifying = pool.filter((row) => row.topics[0] === key || byJob(row));
      assert.deepEqual([...start.rowIds].sort(), qualifying.map((row) => row.id).sort(), `${key}: every qualifying pick, once`);
      assert.equal(start.notQualifying, pool.length - qualifying.length);
      // The order, as a sequence of bands that never goes back.
      const specific = (row) => row.nonEnglish || places.test(row.recommendedFor ?? row.landmark ?? '');
      const band = (row) => [specific(row) ? 1 : 0, understanding.has(key) && row.pillar !== 'resources' ? 1 : 0];
      const bands = rows.map((row) => band(row).join('.'));
      assert.deepEqual(bands, [...bands].sort(), `${key}: neutral before specific${understanding.has(key) ? ', learning before tools' : ''}`);
      assert.equal(start.placeSpecific, rows.filter(specific).length);
      const shown = explore.startWithPicks(model, key, 5);
      assert.equal(shown.state, explore.stepState(start.rowIds.length), `${key}: the step's state is the qualifying count's`);
      assert.equal(shown.handoff, null, 'no page lists only picks: the rest are said, never linked to a page that shows other numbers');
      lines.push(`${key} ${shown.rowIds.length} of ${shown.count}${shown.count < 5 ? ' (only a few)' : ''}`);
    }
    // The judged cases (2026-09-29): no off-topic or language-bound pick
    // leads, and the understanding areas open with learning material.
    const first = (key) => rowById.get(model.topics[key].start.rowIds[0]);
    assert.equal(first('llm-foundations').pillar, 'resources', 'How LLMs work starts with learning material, not a gateway for teams');
    assert.equal(first('machine-learning').pillar, 'resources');
    // Web development and Data & SQL are understanding areas too (2026-09-29):
    // a web newcomer's first pick was Playwright, a test runner, ahead of The
    // Odin Project and MDN.
    for (const key of ['web-development', 'data-and-sql']) assert.ok(understanding.has(key), `${key} is an understanding area`);
    const web = model.topics['web-development'].start.rowIds.map((id) => rowById.get(id));
    assert.equal(web[0].pillar, 'resources', `Web development starts with learning material: ${web.map((row) => row.name).join(', ')}`);
    assert.deepEqual(web.map((row) => row.pillar), [...web.map((row) => row.pillar)].sort((a, b) => (a === 'resources' ? 0 : 1) - (b === 'resources' ? 0 : 1)), 'every learning pick before every tool');
    const rag = model.topics['rag-and-data'].start.rowIds.map((id) => rowById.get(id).name);
    assert.ok(!rag.includes('Gemini'), `RAG: ${rag.join(', ')}`);
    const career = model.topics['career-and-community'].start.rowIds.map((id) => rowById.get(id));
    assert.ok(career.length === 0 || !specific(career[0]), 'career: a language-neutral pick first when there is one');
    function specific(row) {
      return row.nonEnglish || places.test(row.recommendedFor ?? row.landmark ?? '');
    }
    console.log(`test-explore: start with — ${lines.join('; ')}`);
  });

  check('glossary definitions on the live data: every term read; exactly the framing and caveat cases differ from the first sentence', () => {
    // 83 -> 88 on 2026-10-21: embedding, tool calling, context engineering,
    // benchmark and code completion, words the Explore cloud names.
    // 88 -> 91 on 2026-10-22: Generative AI, Python and JavaScript, which the
    // version 2 Explore words open (design/explore/explore-words.yml).
    // CHANGED 2026-10-31 (terms round): 91 -> 94, Featured, Suggested
    // starting point and Widely used, the site's own words for its three
    // signals (docs/start-here/how-we-verify.md#widely-used).
    assert.equal(model.glossary.length, 94, 'the 94 glossary terms of 2026-10-31 (update with the glossary)');
    for (const anchor of ['featured', 'suggested-starting-point', 'widely-used']) {
      assert.ok(model.glossary.some((term) => term.anchor === anchor), `the glossary defines ${anchor}`);
    }
    const changed = model.glossary.filter((term) => term.definition !== term.firstSentence).map((term) => term.anchor);
    assert.deepEqual(changed, ['few-shot-and-zero-shot', 'vibe-coding', 'retrieval', 'open-source'], 'the framing line, the fragment followed by a definition by class, and the two short caveats');
    for (const term of model.glossary) {
      assert.ok(term.definition.startsWith(term.firstSentence), `${term.anchor}: a definition starts with the first sentence`);
      assert.ok(term.definition.length > 0);
    }
    const byAnchor = new Map(model.glossary.map((term) => [term.anchor, term]));
    assert.match(byAnchor.get('few-shot-and-zero-shot').definition, /"Zero-shot" means asking with no example/);
    assert.match(byAnchor.get('vibe-coding').definition, /Great for starting; risky for finishing\.$/);
    assert.equal(
      byAnchor.get('retrieval').definition,
      'The looking-up half of RAG, on its own. Anything that finds relevant text before the model writes: a plain keyword search, a vector search over embeddings, or both.',
      'the fragment gets the sentence that defines it',
    );
    assert.equal(byAnchor.get('sandbox').definition, byAnchor.get('sandbox').firstSentence, 'Sandbox is quoted as before: its first sentence is no fragment');
    // The before and after for every key word a guide shows.
    const used = [...new Set(Object.entries(input.viewSections.areaGuides.keyTerms).filter(([key, list]) => !key.startsWith('_') && Array.isArray(list)).flatMap(([, list]) => list))].sort();
    const report = used.map((anchor) => byAnchor.get(anchor)).filter((term) => term.definition !== term.firstSentence);
    console.log(`test-explore: glossary — ${used.length} key words in the guides; ${report.length} read more than their first sentence: ${report.map((term) => `${term.anchor} (+"${term.definition.slice(term.firstSentence.length + 1)}")`).join('; ')}`);
  });

  check('question homes on the live data: "Design an agent or LLM feature" is a part of AI agents by the registry, and Evaluation lists it as shared', () => {
    const design = model.questions.find((q) => q.id === 'guides-cookbooks/design-llm-feature');
    assert.ok(design, 'the question exists');
    assert.deepEqual([design.home, design.ruleHome, design.homeBy], ['ai-agents', 'ai-evaluation', 'registry']);
    assert.ok(design.alsoIn.includes('ai-evaluation'), 'Evaluation, on 7 of its 13 rows, still shares it');
    assert.ok(!model.topics['ai-evaluation'].questions.home.includes(design.id));
    assert.ok(model.topics['ai-agents'].questions.home.includes(design.id));
    const overridden = [...model.questions, ...model.trackLines, ...model.restLines].filter((line) => line.homeBy === 'registry').map((line) => line.id);
    assert.deepEqual(overridden, Object.keys(input.registry.questionHomes).filter((key) => !key.startsWith('_')), 'every override applies, and nothing else moves');
  });

  check('names at build on the live data: no page names a dated window that ends within two weeks of the build, and counts ignore it', () => {
    let named = 0;
    for (const key of model.topicKeys) {
      const opp = model.topics[key].opportunities;
      const shown = explore.namedOpportunities(model, key, 5);
      for (const entry of shown.dated) {
        assert.ok(entry.lifecycleDate.slice(0, 10) >= model.opportunities.nameableFrom, `${key}: ${entry.id} ends ${entry.lifecycleDate}, before ${model.opportunities.nameableFrom}`);
        named += 1;
      }
      assert.ok(shown.standing.length === Math.min(5, opp.named.standing.length), `${key}: standing entries take the slots first`);
      assert.deepEqual([...opp.named.standing].sort(), [...opp.standing].sort(), `${key}: every standing entry may be named`);
      assert.equal(opp.named.dated.length + opp.named.heldBack, opp.dated.length, `${key}: named and held back are the dated ones`);
    }
    console.log(`test-explore: names at build — as of ${model.asOf}, dated windows are named from ${model.opportunities.nameableFrom}; ${named} named across the guides`);
  });

  check('track groups on the live data: a fallback track line links its own group wherever its section page renders one', () => {
    const byKey = new Map(model.shelves.map((shelf) => [shelf.key, shelf]));
    let grouped = 0;
    for (const line of model.trackLines) {
      const shelf = byKey.get(line.shelf);
      const elements = (input.shelfPageElements[shelf.sectionPage] ?? []).filter((keys) => keys.includes(shelf.key));
      assert.ok(elements.length > 0, `${line.id}: ${shelf.sectionPage} renders ${shelf.key} in a <ShelfLandscape>`);
      const opensOnIntents = elements.some((keys) => keys.some((key) => byKey.get(key)?.declaresIntents));
      const want = opensOnIntents
        ? `${shelf.sectionPage}#shelf-group-${shelf.key}-${line.track || 'unclassified'}`
        : `${shelf.sectionPage}#shelf-${shelf.key}`;
      assert.equal(line.anchor, want, line.id);
      if (opensOnIntents) grouped += 1;
    }
    // Guardrails now have authored task questions. Their anchors still reach
    // individual groups; the fallback-track assertions above cover shelves
    // that have not acquired reviewed questions.
    const guardrail = model.questions.filter((line) => line.shelf === 'ai-application-safety-guardrails');
    assert.deepEqual(guardrail.map((line) => line.key).sort(), ['classifier', 'framework', 'output', 'privacy', 'service']);
    assert.ok(guardrail.every((line) => line.anchor.endsWith(`#shelf-group-ai-application-safety-guardrails-${line.key}`)));
    console.log(`test-explore: track groups — ${grouped} of ${model.trackLines.length} fallback track lines link their own group; the rest their shelf's heading (a page that opens on tracks renders no group id)`);
  });

  check('examples on the live data: every level and evidence name is an entry mainly about the area', () => {
    let none = 0;
    for (const key of model.topicKeys) {
      for (const level of model.levels) {
        const rung = explore.learnRung(model, key, level);
        for (const id of rung.examples) assert.equal(rowById.get(id).topics[0], key, `${key}/${level}: ${id}`);
        assert.equal(rung.noneMainly, rung.examples.length === 0 && rung.count > 0);
        if (rung.noneMainly) none += 1;
      }
      for (const row of explore.areaGroupRows(model, key, 'evidence')) {
        for (const example of row.examples) assert.equal(rowById.get(example.id).topics[0], key, `${key}: evidence ${row.id} names ${example.id}`);
        assert.equal(row.mainlyAbout === key, row.examples.length === 0, `${key}: ${row.id} says when none is mainly about it`);
      }
    }
    assert.equal(explore.learnRung(model, 'mcp-and-tools', 'newcomer').examples.length, 0, 'J2: no newcomer entry is mainly about MCP, and the page says so');
    console.log(`test-explore: examples — ${none} level(s) across the guides hold entries none of which is mainly about the area`);
  });

  if (useBuild) {
    check('anchors: checked in the built HTML', () => assert.ok(htmlChecked > 300, `only ${htmlChecked} anchors reached the built pages`));
    check('sitemap: the built /explore URLs are exactly the routes the views registered', () => {
      const sitemap = fs.readFileSync(path.join(buildDir, 'sitemap.xml'), 'utf8');
      const sitemapPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname.replace(/^\/ai-coding-for-all/, '') || '/');
      const manifestFile = path.join(root, '.docusaurus', 'explore-pages', 'default', explorePages.ROUTES_MANIFEST);
      const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : null;
      const result = explorePages.sitemapExploreProblems({views: explorePages.VIEWS, manifest, sitemapPaths});
      assert.deepEqual(result.problems, []);
      assert.ok(sitemapPaths.length > 400, `only ${sitemapPaths.length} sitemap URLs read`);
    });
  }
  return {htmlChecked, useBuild};
}

const uniq = (values) => [...new Set(values)];

// ---------------------------------------------------------------------------
// ONE COUNT BASIS and PLAIN LANGUAGE: the tools the cross-module checks use.

/** Fields a kept module may not ship: the model's statistics stay in the
 * model (plugins/lib/explore-words.js, PLAIN LANGUAGE). */
const PLAIN_FORBIDDEN_KEYS = [
  'lift',
  'liftText',
  'liftExact',
  'exactLift',
  'lowLift',
  'minLift',
  'strongMinLift',
  'moderateMinLiftText',
  'peopleLift',
  'withinPillarLift',
  'tagLiftWithSecurityTopic',
  'expected',
  'z',
  'edgeMinZ',
  'moderateMinZ',
];
/** Where a module carries the catalogue's or the docs' own words (entry and
 * page names, questions, authored reasons and definitions), keys and
 * addresses: not text the explore code wrote, so not held to the words rule
 * here (the area meanings and the sentence builders are checked on their
 * own). */
const DATA_TEXT_KEYS = new Set([
  'name', 'names', 'reason', 'question', 'title', 'heading', 'label', 'text', 'lead', 'hint', 'description', 'summary',
  'href', 'permalink', 'anchor', 'id', 'key', 'topic', 'other', 'line', 'target', 'd', 'dGuide', 'highlight',
  'lifecycle', 'lifecycleDate', 'track', 'tracks', 'shelf', 'group', 'pillar', 'zone', 'home', 'alsoIn', 'kind', 'mix',
  'strength', 'cost', 'access', 'window', 'tier', 'level', 'skill', 'purpose', 'placement', 'scope', 'of', 'about',
  'phrase', 'a', 'b', 'security', 'securityTopic', 'topics', 'areas', 'doors', 'route', 'entries', 'examples', 'rowIds',
]);

/**
 * Visit every value in a parsed module, depth first, with where it sits (a
 * trail like "areas.ai-agents.facts") and a context: the area the value
 * belongs to (an object's own `topic`, `key` or `area`, or the topic key it
 * is filed under) and whether it sits under a data-text key.
 */
function walkJson(value, visit, trail = '$', context = {topic: null, dataText: false}, topicKeys = null, keyName = null) {
  let here = context;
  if (value && typeof value === 'object' && !Array.isArray(value) && topicKeys) {
    const own = ['topic', 'key', 'area'].map((field) => value[field]).find((field) => typeof field === 'string' && topicKeys.has(field));
    if (own) here = {...here, topic: own};
  }
  visit(value, trail, here, keyName);
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkJson(item, visit, `${trail}[${index}]`, here, topicKeys, keyName));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      const next = {
        topic: topicKeys && topicKeys.has(key) ? key : here.topic,
        dataText: here.dataText || DATA_TEXT_KEYS.has(key),
      };
      walkJson(item, visit, `${trail}.${key}`, next, topicKeys, key);
    }
  }
}

/**
 * What the page a hand-off links to shows for it, counted with that page's
 * own code: /landscape (every row that is not a tombstone, by topic and
 * pillar panel), /learning (selectLearning over its own index, from its own
 * URL parser), /people (selectPeople, from its own parser), an area guide
 * (the area's catalogue total), a shelf group's heading (groupByIntent over
 * the shelf module) or a shelf's heading (its live rows where its element
 * renders several shelves, else the element's count of every row; or one
 * track's).
 *
 * @returns (object, {html}) → {counts: [n, …]} (the numbers that page shows
 *   for that link: one, or for a shelf heading seen in HTML every heading
 *   under it) or {error}
 */
async function destinationCounter({model, input, generated}) {
  const lib = (name) => import(pathToFileURL(path.join(root, 'src', 'lib', name)).href);
  const {learningStateFromSearch, selectLearning} = await lib('learningFilter.ts');
  const {peopleStateFromSearch, selectPeople} = await lib('peopleFilter.ts');
  const {TOPIC_LABELS} = await lib('landscapeFilter.ts');
  const {groupByIntent} = await lib('shelfIntents.ts');
  const text = generated.text;
  const learningIndex = JSON.parse(text['learning-index.json']);
  const shelfLabels = Object.fromEntries(learningIndex.shelves.map((shelf) => [shelf.key, shelf.label]));
  const items = input.landscape.categories.flatMap((category) =>
    category.subcategories.flatMap((sub) => sub.items.filter((item) => !isTombstone(item)).map((item) => ({item, pillar: category.key}))),
  );
  const pillars = new Set(input.landscape.categories.map((category) => category.key));
  const topicKeys = new Set(model.topicKeys);
  const shelfKeys = Object.keys(input.shelfSectionPages).sort((a, b) => b.length - a.length);
  const shelfModule = new Map();
  const moduleOf = (key) => {
    if (!shelfModule.has(key)) shelfModule.set(key, JSON.parse(text[`shelf-${key}.json`]));
    return shelfModule.get(key);
  };
  return (object, {html = false} = {}) => {
    const href = object.href;
    const hashAt = href.indexOf('#');
    const hash = hashAt >= 0 ? href.slice(hashAt + 1) : '';
    const beforeHash = hashAt >= 0 ? href.slice(0, hashAt) : href;
    const queryAt = beforeHash.indexOf('?');
    const pathname = queryAt >= 0 ? beforeHash.slice(0, queryAt) : beforeHash;
    const search = queryAt >= 0 ? beforeHash.slice(queryAt) : '';
    if (pathname === '/landscape') {
      const params = new URLSearchParams(search);
      const extra = [...params.keys()].filter((key) => key !== 'topic');
      if (extra.length > 0) return {error: `a /landscape hand-off may filter by topic only (it names ${extra.join(', ')})`};
      const topic = params.get('topic');
      if (topic !== null && !topicKeys.has(topic)) return {error: `'${topic}' is not a topic`};
      if (hash && !pillars.has(hash)) return {error: `#${hash} is not a pillar panel of /landscape`};
      const shown = items.filter(({item, pillar}) => (topic === null || (item.topics ?? []).includes(topic)) && (!hash || pillar === hash));
      return {counts: [shown.length]};
    }
    if (pathname === '/learning') {
      if (hash) return {error: 'a /learning hand-off carries no anchor'};
      const {query} = learningStateFromSearch(search);
      return {counts: [selectLearning(learningIndex.items, query, shelfLabels).length]};
    }
    if (pathname === '/people') {
      if (hash) return {error: 'a /people hand-off carries no anchor'};
      const {query} = peopleStateFromSearch(search);
      return {counts: [selectPeople(input.people, query, TOPIC_LABELS).length]};
    }
    const area = pathname.match(/^\/explore\/([a-z0-9-]+)$/);
    if (area && topicKeys.has(area[1])) {
      if (search || hash) return {error: 'an area guide link carries no filter or anchor'};
      return {counts: [items.filter(({item}) => (item.topics ?? []).includes(area[1])).length]};
    }
    if (hash.startsWith('shelf-group-')) {
      const shelf = shelfKeys.find((key) => hash.startsWith(`shelf-group-${key}-`) && input.shelfSectionPages[key] === pathname);
      if (!shelf) return {error: `#${hash} is no shelf group on ${pathname}`};
      const group = hash.slice(`shelf-group-${shelf}-`.length);
      const mod = moduleOf(shelf);
      // A group heading prints its live rows (ShelfLandscape's groupTotals,
      // since 2026-10-17): a retired row is drawn there, marked, uncounted.
      if (!mod.intents) {
        // A shelf with no intents on a page that opens on them: ShelfLandscape
        // groups it by track, one heading per track (item.track || 'unclassified').
        const inTrack = mod.items.filter((item) => (item.track || 'unclassified') === group);
        if (inTrack.length === 0) return {error: `${pathname} has no track group '${group}' on ${shelf}`};
        return {counts: [inTrack.filter(isLive).length]};
      }
      const bucket = groupByIntent(mod.items, mod.intents).find((entry) => entry.key === group);
      if (!bucket) return {error: `${pathname} has no group '${group}'`};
      return {counts: [bucket.entries.filter(isLive).length]};
    }
    if (hash.startsWith('shelf-')) {
      const shelf = hash.slice('shelf-'.length);
      if (input.shelfSectionPages[shelf] !== pathname) return {error: `#${hash} is no shelf heading on ${pathname}`};
      const mod = moduleOf(shelf);
      const byTrack = (track) => mod.items.filter((item) => isLive(item) && (item.track || 'unclassified') === (track || 'unclassified')).length;
      if (typeof object.track === 'string') return {counts: [byTrack(object.track)]};
      // The shelf itself (ShelfLandscape): where its <ShelfLandscape> renders
      // several shelves, its heading prints its live rows; where it renders
      // this one alone, the heading prints no number and the element's "N
      // entries" line counts every row that is not a tombstone.
      const element = (input.shelfPageElements?.[pathname] ?? []).find((keys) => keys.includes(shelf)) ?? [shelf];
      const shown = element.length > 1 ? mod.items.filter(isLive).length : mod.items.length;
      const tracks = [...new Set(mod.items.map((item) => item.track || 'unclassified'))];
      return {counts: html ? [shown, ...tracks.map(byTrack)] : [shown]};
    }
    return {error: `no rule says what ${href} shows, so no number may sit beside it`};
  };
}

// ---------------------------------------------------------------------------
// VIEW TESTS. A view's own checks live in scripts/explore-tests/<view-id>.mjs:
// one file per view, so views built on parallel branches add a file here and
// never edit this one. Each exports a default (async) function that receives
// the context below and registers its checks with context.check — for
// example:
//
//   // scripts/explore-tests/security.mjs
//   export default function ({check, assert, model, modules}) {
//     const board = JSON.parse(modules['explore-security.json']);
//     check('every security-placed live row sits in exactly one cell', () => {
//       assert.equal(board.placed, model.security.count);
//     });
//   }
//
// Like the view's own code, the file is scanned by the shelf-key literal gate
// (scripts/test-shelf-key-literals.mjs excludes only scripts/test-*): read
// shelf, track and group keys from the view's section (input.viewSections,
// model.sections), never type them.

const VIEW_TESTS_DIR = path.join(root, 'scripts', 'explore-tests');

/** The view-test files in `dir`, sorted, and the ones named for no view. */
function viewTestFiles(dir, views) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith('.mjs')).sort() : [];
  const ids = new Set(views.map((view) => view.id));
  return {files, orphans: files.filter((file) => !ids.has(file.replace(/\.mjs$/, '')))};
}

/** Every module the views would write, as the plugin writes them. */
async function buildViewModules(views, model, input) {
  const created = {};
  const routes = [];
  await explorePages.registerViews({
    views,
    model,
    input,
    baseUrl: '/ai-coding-for-all/',
    actions: {
      createData: async (name, content) => {
        created[name] = content;
        return name;
      },
      addRoute: (route) => routes.push(route),
    },
  });
  return {created, routes};
}

async function viewChecks({model, input, generated, useBuild}) {
  const views = explorePages.VIEWS;
  const first = await buildViewModules(views, model, input);
  const second = await buildViewModules(views, model, input);
  check('views: every route module of every view is byte-identical across two runs, and within its budget', () => {
    assert.deepEqual(second.created, first.created);
    const manifest = JSON.parse(first.created[explorePages.ROUTES_MANIFEST]);
    assert.deepEqual(manifest.views.map((view) => view.id), views.map((view) => view.id));
    assert.equal(first.routes.length, manifest.views.reduce((sum, view) => sum + view.routes.length, 0));
  });
  check('views: the view-test loader finds each file and refuses one named for no view', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explore-tests-'));
    try {
      fs.writeFileSync(path.join(dir, 'map.mjs'), 'export default () => {};\n');
      fs.writeFileSync(path.join(dir, 'gone.mjs'), 'export default () => {};\n');
      fs.writeFileSync(path.join(dir, 'notes.txt'), '');
      assert.deepEqual(viewTestFiles(dir, [{id: 'map'}]), {files: ['gone.mjs', 'map.mjs'], orphans: ['gone.mjs']});
      assert.deepEqual(viewTestFiles(path.join(dir, 'missing'), []), {files: [], orphans: []});
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
  const {files, orphans} = viewTestFiles(VIEW_TESTS_DIR, views);
  check('views: every file in scripts/explore-tests/ is named for a view in plugins/explore-views/', () => {
    assert.deepEqual(orphans, [], 'a view-test file whose view is gone tests nothing');
  });

  // --- ONE COUNT BASIS and PLAIN LANGUAGE, across every module of every view.
  const count = await destinationCounter({model, input, generated});
  const topicSet = new Set(model.topicKeys);
  const walk = (json, visit) => walkJson(json, visit, '$', {topic: null, dataText: false}, topicSet);
  const moduleEntries = Object.entries(first.created).filter(([name]) => name !== explorePages.ROUTES_MANIFEST);
  const viewOfModule = new Map();
  for (const view of views) {
    const declared = typeof view.routes === 'function' ? view.routes(model) : view.routes;
    for (const route of declared ?? []) viewOfModule.set(route.module, view);
  }
  check('one count basis: every {href, count} any module ships is what the page that link opens shows, counted by that page\'s own code', () => {
    const wrong = [];
    let checked = 0;
    for (const [name, text] of moduleEntries) {
      walk(JSON.parse(text), (value, trail) => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return;
        if (typeof value.href !== 'string' || typeof value.count !== 'number') return;
        const shown = count(value);
        checked += 1;
        if (shown.error) wrong.push(`${name} ${trail}: ${value.href} — ${shown.error}`);
        else if (!shown.counts.includes(value.count)) wrong.push(`${name} ${trail}: ${value.href} prints ${value.count}, the page shows ${shown.counts.join(' or ')}`);
      });
    }
    assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} number(s) beside a link differ from what the link opens`);
    assert.ok(checked > 500, `only ${checked} hand-offs found in the modules`);
    console.log(`test-explore: one count basis — ${checked} numbers beside links in ${moduleEntries.length} modules equal their destination's own count`);
  });

  check('one count basis: an area total or a field total a module ships is the catalogue\'s, and no module ships a live-basis number under the model\'s own names', () => {
    const wrong = [];
    for (const [name, text] of moduleEntries) {
      walk(JSON.parse(text), (value, trail, context, keyName) => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return;
        for (const key of ['live', 'stats']) if (key in value) wrong.push(`${name} ${trail}: ships '${key}', the model's live-basis name`);
        // A total: an area's own object (it names the area as key, topic or
        // area), or the facts, totals or counts of an area or of the field.
        // Any other `entries` number is a subset's size (a stage, a list).
        const isArea = ['key', 'topic', 'area'].some((field) => typeof value[field] === 'string' && topicSet.has(value[field]));
        const isTotals = ['facts', 'totals', 'counts'].includes(keyName);
        if (typeof value.entries === 'number' && (isArea || isTotals)) {
          const want = context.topic ? model.topics[context.topic].counts.catalogue : model.populations.catalogue;
          if (value.entries !== want) wrong.push(`${name} ${trail}: entries ${value.entries}, the catalogue holds ${want}${context.topic ? ` for ${context.topic}` : ''}`);
        }
      });
    }
    assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} total(s) off the catalogue basis`);
  });

  check('plain language: no view\'s module ships a lift, a z or an expected count, nor a statistics word in its own text', () => {
    const wrong = [];
    for (const [name, text] of moduleEntries) {
      assert.ok(viewOfModule.has(name), `${name} is a module no view declares`);
      walk(JSON.parse(text), (value, trail, context, key) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          for (const field of Object.keys(value)) if (PLAIN_FORBIDDEN_KEYS.includes(field)) wrong.push(`${name} ${trail}.${field}: a statistics field`);
          return;
        }
        if (typeof value !== 'string' || context.dataText) return;
        for (const problem of words.plainLanguageProblems(value)) wrong.push(`${name} ${trail}: '${problem.match}' — ${problem.instead}`);
      });
    }
    assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} statistics word(s) in the modules`);
    console.log(`test-explore: plain language — every module of ${views.length} view(s) checked`);
  });

  check('plain language: the shared primitives, the words module and every view\'s component print no statistics word', () => {
    const files = [
      path.join(root, 'src', 'components', 'Explore', 'index.tsx'),
      path.join(root, 'plugins', 'lib', 'explore-words.js'),
      ...views.map((view) => path.join(root, view.component.replace(/^@site\//, ''), 'index.tsx')),
    ];
    const wrong = [];
    for (const file of files) {
      assert.ok(fs.existsSync(file), `${path.relative(root, file)} is missing`);
      let code = fs.readFileSync(file, 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:])\/\/.*$/gm, '$1');
      // The words module's own list of the words it refuses is not text.
      if (file.endsWith('explore-words.js')) code = code.replace(/const PLAIN_LANGUAGE_RULES = \[[\s\S]*?\n\];/, '');
      for (const problem of words.plainLanguageProblems(code)) wrong.push(`${path.relative(root, file)}: '${problem.match}' — ${problem.instead}`);
    }
    assert.deepEqual(wrong, []);
  });

  check('grammar: every count said with a noun goes through the one singular/plural rule (plural and countOf in the words module), and no component keeps its own', () => {
    assert.equal(words.plural(1, 'kind', 'kinds'), 'kind');
    assert.equal(words.plural(0, 'part is', 'parts are'), 'parts are');
    assert.deepEqual([1, 0, 2, 1234].map((n) => words.countOf(n, 'kind', 'kinds')), ['1 kind', '0 kinds', '2 kinds', '1,234 kinds']);
    const componentFiles = [
      path.join(root, 'src', 'components', 'Explore', 'index.tsx'),
      ...views.flatMap((view) => {
        const dir = path.join(root, view.component.replace(/^@site\//, ''));
        return fs.readdirSync(dir).filter((file) => file.endsWith('.tsx')).map((file) => path.join(dir, file));
      }),
    ];
    // Since 2026-10-17 also the words the field guide counts with
    // (connections, steps, things, courses, programs, studies, activities).
    const NOUNS = 'entries|parts|groups|areas|kinds|rungs|tools|opportunities|lines|zones|guides|people|pages|picks|resources|shelves|words|stages|connections|steps|things|courses|programs|studies|activities';
    // A count printed straight before a plural noun: "{formatCount(n)} kinds",
    // "<strong>{formatCount(n)}</strong> tools", "${formatCount(n)} guides".
    const bare = new RegExp(String.raw`formatCount\((?:[^()]|\([^()]*\))*\)\}?(?:<\/\w+>)?(?:\s|\{' '\})*(?:more\s+|other\s+|shared\s+)?(?:${NOUNS})\b`, 'g');
    // A count link whose words are a fixed plural: label="learning entries".
    const fixedLabel = new RegExp(String.raw`label=(?:"|\{\`)(?:[a-z]+ )?(?:${NOUNS})\b`, 'g');
    const wrong = [];
    for (const file of componentFiles) {
      const code = fs.readFileSync(file, 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const name = path.relative(root, file);
      for (const match of code.matchAll(/[!=]==\s*1\s*\?/g)) wrong.push(`${name}: '${match[0]}' — a singular rule of its own; use plural()`);
      for (const match of code.matchAll(/\b(?:function|const)\s+(?:plural|counted|countWords)\b/g)) wrong.push(`${name}: '${match[0]}' — a copy of the words module's plural/countOf`);
      for (const match of code.matchAll(bare)) wrong.push(`${name}: '${match[0].replace(/\s+/g, ' ')}' — a count before a fixed plural noun; use countOf()`);
      for (const match of code.matchAll(fixedLabel)) wrong.push(`${name}: '${match[0]}' — a count link's words in a fixed plural; use plural()`);
    }
    assert.deepEqual(wrong, []);
  });

  if (useBuild) {
    check('one count basis in the built pages: every data-explore-count link equals what its destination shows', () => {
      const buildDir = path.join(root, 'build');
      const pages = [];
      if (fs.existsSync(path.join(buildDir, 'explore.html'))) pages.push(path.join(buildDir, 'explore.html'));
      const dir = path.join(buildDir, 'explore');
      if (fs.existsSync(dir)) for (const file of fs.readdirSync(dir)) if (file.endsWith('.html')) pages.push(path.join(dir, file));
      const wrong = [];
      let checked = 0;
      for (const file of pages) {
        const html = fs.readFileSync(file, 'utf8');
        for (const match of html.matchAll(/<a\b[^>]*>/g)) {
          const tag = match[0];
          // The build minifies HTML: an attribute may be quoted or not.
          const number = tag.match(/data-explore-count=["']?(\d+)/);
          if (!number) continue;
          const raw = tag.match(/\shref=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/);
          const href = (raw?.[1] ?? raw?.[2] ?? raw?.[3] ?? '').replace(/&amp;/g, '&').replace(/^\/ai-coding-for-all(?=\/)/, '');
          const shown = count({href, count: Number(number[1])}, {html: true});
          checked += 1;
          if (shown.error) wrong.push(`${path.relative(root, file)}: ${href} — ${shown.error}`);
          else if (!shown.counts.includes(Number(number[1]))) wrong.push(`${path.relative(root, file)}: ${href} says ${number[1]}, the page shows ${shown.counts.join(' or ')}`);
        }
      }
      assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} link(s)`);
      assert.ok(checked > 200, `only ${checked} counted links found in build/explore`);
      console.log(`test-explore: one count basis — ${checked} counted links in ${pages.length} built /explore pages equal their destination's own count`);
    });
    check('grammar in the built pages: no /explore page says "1" with a plural noun, or "All 1"', () => {
      const buildDir = path.join(root, 'build');
      const pages = [path.join(buildDir, 'explore.html')];
      const dir = path.join(buildDir, 'explore');
      for (const file of fs.readdirSync(dir)) if (file.endsWith('.html')) pages.push(path.join(dir, file));
      const one = /(?<![\d,.])\b1 (?:more |other |own |shared |evidence |learning |research |newcomer |intermediate |advanced )?(?:kinds|entries|parts|groups|areas|tools|opportunities|rungs|lines|zones|guides|pages|picks|resources|shelves|words|people|stages|connections|steps|things|courses|programs|studies|activities)\b|\bAll 1(?![\d,])/g;
      const wrong = [];
      for (const file of pages) {
        const text = fs
          .readFileSync(file, 'utf8')
          .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;|&#160;/g, ' ')
          .replace(/\s+/g, ' ');
        for (const match of text.matchAll(one)) wrong.push(`${path.relative(root, file)}: '…${text.slice(Math.max(0, match.index - 40), match.index + match[0].length + 20)}…'`);
      }
      assert.deepEqual(wrong, []);
      console.log(`test-explore: grammar — ${pages.length} built /explore pages say no "1 <plural>"`);
    });
  }
  for (const file of files) {
    const id = file.replace(/\.mjs$/, '');
    const {default: run} = await import(pathToFileURL(path.join(VIEW_TESTS_DIR, file)).href);
    assert.equal(typeof run, 'function', `scripts/explore-tests/${file} must export a default function`);
    await run({
      check: (name, fn) => check(`${id}: ${name}`, fn),
      assert,
      model,
      input,
      generated,
      explore,
      explorePages,
      root,
      view: views.find((view) => view.id === id),
      /** Module file name → the JSON text the plugin writes for it. */
      modules: first.created,
      /** The rule-check fixtures, for a view's own threshold tests. */
      fixtures: {fixtureInput, fixtureRegistry, fxRow, pairRows, pairPeople},
      /** Whether build/ is fresh (anchors can be checked in its HTML). */
      useBuild,
    });
  }
  return files.length;
}

// ---------------------------------------------------------------------------
// Run

const generated = await loadGenerated();
for (const note of generated.notes) console.log(`test-explore: note — ${note}`);
const input = inputFrom(generated.text);
const model = explore.buildExploreModel(input);

if (option('--dump')) {
  const out = path.resolve(option('--dump'));
  fs.writeFileSync(out, `${JSON.stringify(model, null, 1)}\n`);
  console.log(
    `test-explore: model from ${generated.source} written to ${out} — ${model.populations.stats} live rows, ` +
      `${model.questions.length} questions, ${model.tagEdges.length} tag edges, ${model.guideEdges.length} guide edges, ` +
      `${model.problems.length} registry problems`,
  );
  process.exit(0);
}

ruleChecks();
await pluginChecks(model, input);

if (generated.fromBuild) {
  check('inputs: the generated modules in .docusaurus equal a fresh in-process run', () => {
    for (const name of Object.values(explorePages.GENERATED_INPUTS)) {
      assert.equal(generated.text[name], generated.fresh[name], `${name} in .docusaurus is stale — rebuild`);
    }
  });
}
const {htmlChecked, useBuild} = await realDataChecks({model, input, generated});
const viewTestCount = await viewChecks({model, input, generated, useBuild});

check('determinism: the model built twice, from inputs read twice as of one fixed day, is byte-identical', () => {
  assert.equal(model.asOf, AS_OF, 'the model is as of the day this run fixed once');
  const again = explore.buildExploreModel(inputFrom(generated.text));
  assert.equal(JSON.stringify(again), JSON.stringify(model));
  // Another day moves which dated windows a page names, and nothing else.
  const later = explore.buildExploreModel({...inputFrom(generated.text), asOf: explore.addDays(AS_OF, 30)});
  const strip = (m) => JSON.stringify({...m, asOf: null, opportunities: null, topics: Object.fromEntries(Object.entries(m.topics).map(([key, t]) => [key, {...t, opportunities: {...t.opportunities, named: null}}]))});
  assert.equal(strip(later), strip(model), 'asOf changes only the names at build');
});
const fresh2 = await inProcessModules();
check('determinism: materials-index writes doc-page-links.json byte-identically twice', () => {
  assert.equal(fresh2['doc-page-links.json'], generated.fresh['doc-page-links.json']);
});

console.log(
  `test-explore: ${checks} checks passed on ${generated.source}` +
    `${useBuild ? `, ${htmlChecked} anchors found in build/` : ' (no fresh build/: anchors checked against source rules only)'} — ` +
    `${explorePages.VIEWS.length} view(s), ${viewTestCount} view-test file(s); ` +
    `${model.populations.stats} live rows; ${model.questions.length} questions cover ` +
    `${model.questions.reduce((sum, q) => sum + q.count, 0)}; ${model.tagEdges.filter((e) => e.strength === 'strong').length} strong + ` +
    `${model.tagEdges.filter((e) => e.strength === 'moderate').length} moderate tag edges; ${model.guideEdges.length} guide edges.`,
);
