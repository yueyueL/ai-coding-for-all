// Unit tests for plugins/lib/relationships.js — every relationship the build
// derives: "By <person>" (by/byMore), "Learn it:" / "Evidence:" and the "all N"
// count (learn/evidence/aboutCount), the resource's own "About:" (aboutRows),
// "Replaced by", "Mentioned in:" rules (a)/(b)/(c), and the old-bookmark
// forwards in data/retired-ids.json.
//
//   node scripts/test-relationships.mjs
//
// WHY A FIXTURE AND NOT THE REAL DATA. On 2026-09-18 the committed people file
// declared no `works` and the registry forwarded nothing, so every downstream
// gate — validate-build's appendix check, test-learning-filter's projection
// loop — passed while comparing nothing with nothing. A regression in any of
// these rules left the whole suite green. This file does not depend on what
// the data happens to hold today: each rule is driven by a small hand-built
// catalogue, and each gets a case where it must fire and a neighbouring case
// where it must NOT, so a rule that stops firing and a rule that starts
// over-firing both fail here.
//
// The fixture is shaped like what plugins/materials-index.js hands the module:
// a PROJECTED landscape (tombstones already dropped; a hub row's id is its
// permalink slug, its name the page title, its lifecycle the page's
// access_status) plus the RAW source, where `about` and `replacedBy` live.
//
// ONE SECTION READS THE REAL REPOSITORY, on purpose: "the maintainer tools
// derive the same thing" near the end. It asks a question no fixture can —
// whether `npm run landscape:find` and `npm run doctor`, which build their
// inputs from data/landscape-source/ and the docs with readers of their own,
// hand these rules the same inputs the build does. Only the real tree has
// every shape the two readers must agree on.

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {loadHubModel} from './doctor.mjs';
import {loadModel as loadFindModel, rowCard} from './find-landscape.mjs';
import {
  LANDSCAPE_SOURCE_DIRECTORY,
  loadLandscapeSource,
  serializeLandscape,
} from './lib/landscape-source.mjs';
import {
  deriveEdges,
  deriveMentions,
  relationshipInputs,
  resolveDocLinks,
} from './lib/relationship-health.mjs';

const require = createRequire(import.meta.url);
const repoRoot = path.join(import.meta.dirname, '..');
const modulePath = path.join(repoRoot, 'plugins', 'lib', 'relationships.js');
const {
  deriveRelationships,
  forwardMap,
  indexRows,
  deriveAuthoredEdges,
  resolveDocPageLinks,
  rankInboundPages,
  cardMentions,
  pageLabel,
  BY_SHOWN,
  ABOUT_SHOWN,
  MENTIONS_SHOWN,
} = require(modulePath);
const {isLive} = require('../plugins/lib/row-state.js');

let checks = 0;
const check = (fn) => {
  fn();
  checks += 1;
};

// --- the fixture -------------------------------------------------------------

/** A map-only row: raw source record and the projection the pages read. */
function mapOnly(id, name, extra = {}) {
  const {homepage = null, about, replacedBy, status, lifecycle, landmark, routeStart, scope} =
    extra;
  return {
    raw: {kind: 'map-only', id, name, homepage, about, replacedBy, status, lifecycle},
    item: {
      id,
      name,
      external: true,
      officialUrl: homepage,
      lifecycle: lifecycle ?? null,
      landmark: landmark ?? null,
      routeStart: routeStart ?? undefined,
      scope: scope ?? null,
      status,
    },
  };
}

/** A hub row: a permalink stub in the source, a docs page for everything else. */
function hub(permalink, title, extra = {}) {
  const {source = null, about, replacedBy, status, lifecycle} = extra;
  return {
    raw: {kind: 'hub', permalink, about, replacedBy, status},
    item: {
      id: permalink.split('/').filter(Boolean).pop(),
      name: title,
      external: false,
      primarySourceUrl: source,
      lifecycle: lifecycle ?? null,
      status,
    },
  };
}

const SHELVES = [
  {
    category: 'tools',
    key: 'coding-agents',
    rows: [
      hub('/docs/tools/coding-agents/claude-code', 'Claude Code', {
        source: 'https://github.com/anthropics/claude-code',
      }),
      mapOnly('aider', 'Aider', {homepage: 'https://aider.chat'}),
      // Same host as Aider, different page: rule (c) must not treat a link to
      // aider.chat/docs as this row, nor aider.chat as that one.
      mapOnly('aider-desktop', 'Aider Desktop', {homepage: 'https://aider.chat/desktop'}),
      // Two rows with one name and one homepage: an ambiguous ?q= and an
      // ambiguous homepage, which must each credit nobody.
      mapOnly('twin-a', 'Twin Tool', {homepage: 'https://twins.example/'}),
      mapOnly('twin-b', 'twin  tool', {homepage: 'https://www.twins.example'}),
      // Shares its homepage with a HUB row's primary source (the real case:
      // google-ai-studio-build and the hub page google-ai-studio).
      mapOnly('google-ai-studio-build', 'Google AI Studio Build', {
        homepage: 'https://aistudio.google.com/',
      }),
      mapOnly('lonely-tool', 'Lonely Tool', {homepage: 'https://lonely.example'}),
      // A tombstone: in the audit ledger, on no surface, never a target.
      mapOnly('buried', 'Buried', {homepage: 'https://buried.example', status: 'retired'}),
    ],
  },
  {
    // A shelf with no section page: rowHref falls back to /landscape.
    category: 'tools',
    key: 'unmounted',
    rows: [mapOnly('orphan-tool', 'Orphan Tool', {homepage: 'https://orphan.example'})],
  },
  {
    category: 'opportunities',
    key: 'model-api-access',
    rows: [
      hub('/docs/opportunities/model-apis/google-ai-studio', 'Google AI Studio', {
        source: 'https://aistudio.google.com',
      }),
    ],
  },
  {
    category: 'resources',
    key: 'courses',
    label: 'Full courses',
    rows: [
      mapOnly('c-alpha', 'Alpha course', {about: ['claude-code']}),
      mapOnly('c-bravo', 'bravo course', {about: ['claude-code']}),
      mapOnly('c-landmark', 'Zulu landmark course', {about: ['claude-code'], landmark: 'Why.'}),
      mapOnly('c-start', 'Yankee start', {about: ['claude-code'], routeStart: true}),
      mapOnly('c-whole', 'X-ray whole course', {about: ['claude-code'], scope: 'course'}),
      // Duplicates collapse; a non-tool target, an unknown id and itself are
      // dropped; the second real tool is kept.
      mapOnly('c-mixed', 'Mixed course', {
        about: ['claude-code', 'claude-code', 'aider', 'c-alpha', 'no-such-row', 'c-mixed'],
      }),
      // Withdrawn: still on the map with its lifecycle line, so it keeps its
      // own "About:", but /learning does not list it, so no tool counts it.
      mapOnly('c-withdrawn', 'Withdrawn course', {
        about: ['claude-code', 'lonely-tool'],
        lifecycle: 'retired',
        replacedBy: 'c-alpha',
      }),
      mapOnly('c-self-replaced', 'Self replaced', {lifecycle: 'retired', replacedBy: 'c-self-replaced'}),
      mapOnly('c-replaced-by-nothing', 'Replaced by nothing', {
        lifecycle: 'retired',
        replacedBy: 'no-such-row',
      }),
      mapOnly('c-replaced-by-tombstone', 'Replaced by tombstone', {
        lifecycle: 'retired',
        replacedBy: 'buried',
      }),
      mapOnly('c-unmounted-successor', 'Points off-page', {
        lifecycle: 'retired',
        replacedBy: 'orphan-tool',
      }),
      // A hub resource declares `about` on its stub like any map-only row...
      hub('/docs/learn/courses/hub-course', 'Hub course', {
        about: ['aider'],
      }),
      // ...and one whose page says access_status: retired — projected into
      // `lifecycle` — is not live either.
      hub('/docs/learn/courses/closed-hub-course', 'Closed hub course', {
        about: ['aider'],
        lifecycle: 'retired',
      }),
    ],
  },
  {
    category: 'resources',
    key: 'research-benchmarks',
    rows: [mapOnly('study-one', 'Study one', {about: ['aider']})],
  },
];

const SECTION_PAGES = {
  'coding-agents': '/docs/tools',
  courses: '/docs/learn/courses',
  'research-benchmarks': '/docs/learn/research',
  'model-api-access': '/docs/opportunities',
};

function buildLandscapes(shelves) {
  const byCategory = new Map();
  for (const shelf of shelves) {
    if (!byCategory.has(shelf.category)) byCategory.set(shelf.category, []);
    byCategory.get(shelf.category).push(shelf);
  }
  const rawLandscape = {categories: []};
  const landscape = {categories: []};
  for (const [key, list] of byCategory) {
    rawLandscape.categories.push({
      key,
      subcategories: list.map((shelf) => ({key: shelf.key, items: shelf.rows.map((r) => r.raw)})),
    });
    landscape.categories.push({
      key,
      subcategories: list.map((shelf) => ({
        key: shelf.key,
        ...(shelf.label ? {label: shelf.label} : {}),
        // The plugin drops tombstones before anything else reads the rows.
        items: shelf.rows.filter((r) => r.raw.status !== 'retired').map((r) => r.item),
      })),
    });
  }
  return {landscape, rawLandscape};
}

// People: six on claude-code (two more than a card shows), exactly four on
// aider (none left over), and names that only sort right by code unit.
const PEOPLE = [
  {id: 'p-zed', name: 'zed', works: ['claude-code']},
  {id: 'p-emile', name: 'Émile', works: ['claude-code']},
  {id: 'p-bob', name: 'Bob', works: ['claude-code', 'aider']},
  {id: 'p-alice', name: 'alice', works: ['aider', 'no-such-row', 'buried', 'aider', 'claude-code']},
  {id: 'p-carol', name: 'Carol', works: ['claude-code', 'aider']},
  {id: 'p-dan', name: 'Dan', works: ['claude-code', 'aider']},
  {id: 'p-nobody', name: 'Nobody', works: ['no-such-row']},
  {id: 'p-none', name: 'None'},
  // A person whose id is also a row id: the namespaces must not mix.
  {id: 'aider', name: 'Aider the person'},
];

const REGISTRY = {
  landscape: {
    'old-a': {name: 'A', reason: 'merged', replacedBy: 'old-b'},
    'old-b': {name: 'B', reason: 'renamed', replacedBy: 'claude-code'},
    'cyc-a': {name: 'A', reason: 'loop', replacedBy: 'cyc-b'},
    'cyc-b': {name: 'B', reason: 'loop', replacedBy: 'cyc-a'},
    'dead-end': {name: 'D', reason: 'removed', replacedBy: 'gone-too'},
    'removed-plain': {name: 'R', reason: 'removed, nothing replaced it'},
    // A live row that is (wrongly, or not yet cleanly) still registered: it
    // must never be forwarded, or a working link to it would open aider.
    'lonely-tool': {name: 'L', reason: 'stale entry', replacedBy: 'aider'},
    // A tombstone keeps its own registered id; it is on no page, so an old
    // link to it forwards.
    buried: {name: 'Buried', reason: 'withdrawn', replacedBy: 'aider'},
    // Row namespace only: a person id is not a landscape target.
    'old-row-to-person': {name: 'P', reason: 'x', replacedBy: 'p-alice'},
  },
  people: {
    'old-alice': {name: 'alice', reason: 'renamed', replacedBy: 'p-alice'},
    // `claude-code` is a ROW, not a person.
    'old-person-to-row': {name: 'X', reason: 'x', replacedBy: 'claude-code'},
  },
  // Retired SHELF keys (2026-09-24), '<pillar>/<key>' on both sides, resolved
  // against the fixture's live shelves: tools/coding-agents, tools/unmounted,
  // opportunities/model-api-access, resources/courses,
  // resources/research-benchmarks.
  shelves: {
    'resources/old-courses': {name: 'Old', reason: 'renamed twice', replacedBy: 'resources/older-courses'},
    'resources/older-courses': {name: 'Older', reason: 'renamed', replacedBy: 'resources/courses'},
    'tools/cyc-x': {name: 'X', reason: 'loop', replacedBy: 'tools/cyc-y'},
    'tools/cyc-y': {name: 'Y', reason: 'loop', replacedBy: 'tools/cyc-x'},
    'tools/gone': {name: 'Gone', reason: 'removed, nothing replaced it'},
    // A live key still registered must never be forwarded.
    'tools/coding-agents': {name: 'Stale', reason: 'stale entry', replacedBy: 'tools/unmounted'},
    // Across pillars: kept here; a single-pillar page drops it (shelfAliases.ts).
    'resources/moved-pillar': {name: 'Moved', reason: 'moved pillar', replacedBy: 'opportunities/model-api-access'},
    // A row id is not a shelf, and a bare key is not a '<pillar>/<key>'.
    'resources/to-a-row': {name: 'Row', reason: 'x', replacedBy: 'claude-code'},
    'resources/to-a-bare-key': {name: 'Bare', reason: 'x', replacedBy: 'courses'},
  },
};

const DOCS = '/site/docs';
const page = (rel, links, mounts = []) => ({
  permalink: `/docs/${rel}`,
  title: `Page ${rel}`,
  file: path.join(DOCS, `${rel}.md`),
  mounts,
  links,
});

const DOC_PAGES = [
  // Rule (a), fragment, on a page that does NOT mount the row's shelf.
  page('guides/one-link', ['/docs/tools#shelf-entry-aider']),
  // The fragment is trusted over ?q= (scripts/test-landscape-deep-links.mjs is
  // what keeps the two consistent in authored docs).
  page('guides/fragment-over-query', ['/landscape?q=Something%20Else#landscape-entry-lonely-tool']),
  // Mount exclusion: /docs/tools renders the whole coding-agents shelf.
  page('tools', ['#shelf-entry-aider', '#shelf-entry-lonely-tool', 'https://aider.chat'], [
    'coding-agents',
  ]),
  // ...but mounting a DIFFERENT shelf does not exclude a coding-agents row.
  page('learn/courses', ['/docs/tools#shelf-entry-lonely-tool'], ['courses']),
  // Rule (b): the exact name, any case, surrounding whitespace ignored.
  page('guides/query-exact', ['/landscape?q=%20AIDER%20DESKTOP']),
  // Rule (b) neighbours: a prefix of a name, and a name two rows share.
  page('guides/query-prefix', ['/landscape?q=Aid']),
  page('guides/query-ambiguous', ['/landscape?q=Twin+Tool']),
  // Rule (c): the same account (scheme, www and trailing slash do not matter).
  page('guides/homepage', ['http://www.aider.chat/']),
  // Rule (c) neighbours: same host, other page; a homepage two rows share; and
  // a homepage a map-only row shares with a hub row's primary source.
  page('guides/same-host', ['https://aider.chat/docs/usage']),
  page('guides/homepage-ambiguous', ['https://twins.example']),
  page('opportunities/model-apis/google-ai-studio', ['https://aistudio.google.com/']),
  // A link to a hub row (its page, relatively; or its primary source) is never
  // a mention, but it does make the linking page more list-like.
  page('guides/wide', [
    '#landscape-entry-lonely-tool',
    '../tools/coding-agents/claude-code.md',
    'https://github.com/anthropics/claude-code',
    '#landscape-entry-claude-code',
  ]),
  page('guides/narrow-z', ['#landscape-entry-lonely-tool']),
  page('guides/narrow-a', ['#landscape-entry-lonely-tool']),
  // Specificity counts ROWS, not links. This page links ONE map-only row by
  // every rule a map-only row has — fragment, exact ?q= name, homepage — so it
  // is a guide about that one thing, however many times it links it...
  page('guides/specific-three-ways', [
    '/landscape#landscape-entry-orphan-tool',
    '/landscape?q=Orphan%20Tool',
    'https://orphan.example',
  ]),
  // ...and this one links two rows once each: three links against two, but
  // two rows against one. Its permalink sorts first by code unit, so only the
  // row count can put the page above ahead of it.
  page('guides/broad-two-rows', [
    '/landscape#landscape-entry-orphan-tool',
    '/docs/learn/courses#shelf-entry-c-alpha',
  ]),
  // A fragment naming no row, and one naming a retired id, credit nobody.
  page('guides/stale', ['#landscape-entry-no-such-row', '#landscape-entry-old-a']),
];

function derive(overrides = {}) {
  const {landscape, rawLandscape} = buildLandscapes(overrides.shelves ?? SHELVES);
  return deriveRelationships({
    landscape,
    rawLandscape,
    people: overrides.people ?? PEOPLE,
    registry: overrides.registry ?? REGISTRY,
    docPages: overrides.docPages ?? DOC_PAGES,
    docsDir: DOCS,
    sectionPageForShelf: SECTION_PAGES,
  });
}

// --- a cycle terminates -------------------------------------------------------

// First, and in a child process under a timeout: the registry fixture below
// carries a cycle, and a forwardMap whose `seen` guard broke would hang this
// whole file rather than fail it.
check(() => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `const {forwardMap} = require(${JSON.stringify(modulePath)});
       process.stdout.write(JSON.stringify(forwardMap(
         {a: {replacedBy: 'b'}, b: {replacedBy: 'c'}, c: {replacedBy: 'a'}, self: {replacedBy: 'self'}},
         () => false,
       )));`,
    ],
    {encoding: 'utf8', timeout: 10_000},
  );
  assert.equal(child.error?.code, undefined, 'forwardMap did not terminate on a registry cycle');
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, '{}', 'a cycle, and an id replaced by itself, forward nowhere');
});

const {rowFields, peopleWorks, retiredAliases} = derive();
const fields = (id) => rowFields.get(id) ?? {};
const names = (list) => (list ?? []).map((entry) => entry.name);

// --- about: learn / evidence / aboutCount / aboutRows ------------------------

// Every resource the fixture offers /learning, with the aboutRows it carries —
// what /learning?about=<tool> actually lists (isLive, as the projection does).
const {landscape: projected} = buildLandscapes(SHELVES);
const learningRows = projected.categories
  .filter((category) => category.key === 'resources')
  .flatMap((category) => category.subcategories.flatMap((sub) => sub.items))
  .filter((item) => isLive(item));
const listedOnLearning = (toolId) =>
  learningRows.filter((item) => (fields(item.id).aboutRows ?? []).some((row) => row.id === toolId))
    .length;

check(() => {
  // aboutCount IS the number /learning?about=claude-code lists: the six live
  // courses. The withdrawn one also names claude-code; counting it would print
  // "all 7" over a page of 6, which is the bug this pins.
  const tool = fields('claude-code');
  assert.equal(listedOnLearning('claude-code'), 6);
  assert.equal(tool.aboutCount, 6, 'aboutCount must equal what /learning?about= lists');
  assert.equal(tool.learn.length, ABOUT_SHOWN);
  assert.equal(tool.evidence, undefined, 'no research row is about claude-code');
  // Order: a landmark, then a shelf's own start, then a whole course, then the
  // name — never the withdrawn course, however it would sort.
  assert.deepEqual(names(tool.learn), [
    'Zulu landmark course',
    'Yankee start',
    'X-ray whole course',
  ]);
  assert.equal(tool.learn[0].href, '/docs/learn/courses#shelf-entry-c-landmark');
});

check(() => {
  // Neighbour: aider has exactly as many live resources as its card shows
  // (two courses — one hub, one map-only — and one study; /learning lists the
  // research shelf too), so no "all N". The closed hub course is not live (its
  // page's access_status) and not counted.
  const tool = fields('aider');
  assert.equal(listedOnLearning('aider'), 3, 'two courses and one study');
  assert.deepEqual(names(tool.learn), ['Hub course', 'Mixed course']);
  assert.deepEqual(names(tool.evidence), ['Study one'], 'research-benchmarks feeds Evidence:');
  assert.equal(tool.evidence[0].href, '/docs/learn/research#shelf-entry-study-one');
  assert.equal(tool.aboutCount, undefined, 'every live resource is already shown');
});

check(() => {
  // A withdrawn resource keeps its own forward "About:" line...
  assert.deepEqual(
    fields('c-withdrawn').aboutRows.map((row) => row.id),
    ['claude-code', 'lonely-tool'],
  );
  // ...and reaches no tool's reverse: lonely-tool's ONLY resource is it.
  assert.equal(fields('lonely-tool').learn, undefined);
  assert.equal(fields('lonely-tool').aboutCount, undefined);
  assert.equal(listedOnLearning('lonely-tool'), 0);
});

check(() => {
  // aboutRows: duplicates collapse, and only live TOOLS rows survive — not a
  // resource, not an unknown id, not the row itself.
  assert.deepEqual(fields('c-mixed').aboutRows, [
    {id: 'claude-code', name: 'Claude Code', href: '/docs/tools/coding-agents/claude-code'},
    {id: 'aider', name: 'Aider', href: '/docs/tools#shelf-entry-aider'},
  ]);
  // A hub resource declares `about` on its stub like any other row.
  assert.deepEqual(fields('hub-course').aboutRows.map((row) => row.id), ['aider']);
  // A tool declaring `about` is ignored: the edge runs resources -> tools.
  const toolWithAbout = SHELVES.map((shelf) =>
    shelf.key === 'coding-agents'
      ? {
          ...shelf,
          rows: shelf.rows.map((r) =>
            r.raw.id === 'aider' ? {...r, raw: {...r.raw, about: ['claude-code']}} : r,
          ),
        }
      : shelf,
  );
  assert.equal(
    derive({shelves: toolWithAbout}).rowFields.get('aider').aboutRows,
    undefined,
  );
});

// --- works: by / byMore / peopleWorks -----------------------------------------

check(() => {
  // Six people make claude-code: four shown, in the pages' name order (case
  // folded, then code units — so "Émile" sorts after "zed"), and "+2 more".
  const tool = fields('claude-code');
  assert.equal(tool.by.length, BY_SHOWN);
  assert.deepEqual(
    tool.by.map((person) => person.name),
    ['alice', 'Bob', 'Carol', 'Dan'],
  );
  assert.equal(tool.byMore, 2);
  assert.deepEqual(tool.by[0], {id: 'p-alice', name: 'alice'});
});

check(() => {
  // Neighbour: exactly BY_SHOWN people on aider — all shown, no "+0 more".
  assert.equal(fields('aider').by.length, 4);
  assert.equal(fields('aider').byMore, undefined);
  // A row nobody declares carries no byline at all, not an empty one.
  assert.equal(fields('lonely-tool').by, undefined);
});

check(() => {
  // Forward, per person, in their OWN works order (validate-build pairs each
  // appendix link with the id it came from by position), deduplicated, and
  // without ids that name no live row — unknown, or a tombstone.
  assert.deepEqual(peopleWorks['p-alice'], [
    {id: 'aider', name: 'Aider', href: '/docs/tools#shelf-entry-aider'},
    {id: 'claude-code', name: 'Claude Code', href: '/docs/tools/coding-agents/claude-code'},
  ]);
  assert.equal(peopleWorks['p-nobody'], undefined, 'nothing resolved: no entry, not []');
  assert.equal(peopleWorks['p-none'], undefined);
  assert.deepEqual(Object.keys(peopleWorks), ['p-alice', 'p-bob', 'p-carol', 'p-dan', 'p-zed', 'p-emile']);
});

check(() => {
  // A chip that points at the person's own platform link repeats the chip
  // beside it and loops back through "By": marked `own` (the card hides it;
  // the appendix keeps every row, in order).
  // Planted: a person whose blog IS aider's homepage (trailing slash and www
  // must not hide the match). Neighbour: the same person's other work stays.
  // Two that must NOT be own: a hub row (it has this site's guide) even when
  // it matches a platform link, and a match on the generic `site` link, whose
  // chip says only "Own site".
  const people = [
    ...PEOPLE,
    {id: 'p-own', name: 'Own', links: {blog: 'https://www.aider.chat/'}, works: ['aider', 'claude-code']},
    {id: 'p-other', name: 'Other', links: {blog: 'https://example.org/aider'}, works: ['aider']},
    {id: 'p-site', name: 'Site', links: {site: 'https://aider.chat'}, works: ['aider']},
    {
      id: 'p-hub',
      name: 'Hub',
      links: {github: 'https://github.com/anthropics/claude-code'},
      works: ['claude-code'],
    },
  ];
  const {peopleWorks: works, rowFields: fields2} = derive({people});
  // Each chip says what it opens (its shelf's label) and whether the site
  // recommends it; a shelf with no label adds no empty `kind`.
  {
    const {peopleWorks: made} = derive({
      people: [...PEOPLE, {id: 'p-maker', name: 'Maker', works: ['c-landmark', 'aider']}],
    });
    assert.deepEqual(
      made['p-maker'].map((entry) => [entry.id, entry.kind, Boolean(entry.pick)]),
      [['c-landmark', 'Full courses', true], ['aider', undefined, false]],
    );
  }
  assert.deepEqual(
    works['p-own'].map((entry) => [entry.id, Boolean(entry.own)]),
    [['aider', true], ['claude-code', false]],
  );
  assert.deepEqual(works['p-other'].map((entry) => [entry.id, Boolean(entry.own)]), [['aider', false]]);
  assert.deepEqual(works['p-site'].map((entry) => [entry.id, Boolean(entry.own)]), [['aider', false]]);
  assert.deepEqual(works['p-hub'].map((entry) => [entry.id, Boolean(entry.own)]), [['claude-code', false]]);
  // The reverse "By" line on the row is untouched: aider's four makers plus
  // these three, so three past the four a card shows.
  assert.equal(fields2.get('aider').byMore, 3);
});

check(() => {
  // A parent index listed beside its own child page is dropped; a page that
  // merely shares a prefix is not an ancestor and stays.
  const pages = [
    {permalink: '/docs/opportunities/eligibility-routes', title: 'Eligibility routes'},
    {permalink: '/docs/opportunities/eligibility-routes/disability', title: 'Disability'},
    {permalink: '/docs/learn', title: 'Resources'},
    {permalink: '/docs/learning-x', title: 'Learning X'},
  ];
  assert.deepEqual(
    cardMentions(pages, new Set()).map((entry) => entry.permalink),
    ['/docs/opportunities/eligibility-routes/disability', '/docs/learn', '/docs/learning-x'],
  );
  // The child takes its parent's rank, so a child ranked below the cap is
  // not lost with the parent it replaces.
  const ranked = [
    {permalink: '/docs/p', title: 'P'},
    {permalink: '/docs/a', title: 'A'},
    {permalink: '/docs/b', title: 'B'},
    {permalink: '/docs/c', title: 'C'},
    {permalink: '/docs/p/child', title: 'Child'},
  ];
  assert.deepEqual(
    cardMentions(ranked, new Set()).map((entry) => entry.title),
    ['Child', 'A', 'B'],
  );
});

// --- replacedBy ---------------------------------------------------------------

check(() => {
  assert.deepEqual(fields('c-withdrawn').replacedBy, {
    name: 'Alpha course',
    href: '/docs/learn/courses#shelf-entry-c-alpha',
  });
  // A successor on a shelf no page mounts is linked on the map itself, with
  // the query that keeps its tile in view.
  assert.deepEqual(fields('c-unmounted-successor').replacedBy, {
    name: 'Orphan Tool',
    href: '/landscape?q=Orphan%20Tool#landscape-entry-orphan-tool',
  });
  // Neighbours: itself, an unknown id and a tombstone are no successor.
  assert.equal(fields('c-self-replaced').replacedBy, undefined);
  assert.equal(fields('c-replaced-by-nothing').replacedBy, undefined);
  assert.equal(fields('c-replaced-by-tombstone').replacedBy, undefined);
});

// --- retired-id forwarding ------------------------------------------------------

check(() => {
  assert.deepEqual(retiredAliases.landscape, {
    // A chain is followed to its live end, for every id on it.
    'old-a': 'claude-code',
    'old-b': 'claude-code',
    // A tombstone's own registered id forwards: it is on no page.
    buried: 'aider',
  });
  // Spelled out, because each is a way the map above could go wrong:
  const forwarded = retiredAliases.landscape;
  assert.equal(forwarded['cyc-a'], undefined, 'a cycle forwards nowhere');
  assert.equal(forwarded['dead-end'], undefined, 'a chain ending at no row forwards nowhere');
  assert.equal(forwarded['removed-plain'], undefined, 'removed without a successor');
  assert.equal(forwarded['lonely-tool'], undefined, 'a LIVE id is never forwarded');
  assert.equal(forwarded['old-row-to-person'], undefined, 'a person is not a row');
  assert.deepEqual(retiredAliases.people, {'old-alice': 'p-alice'});
  // The people namespace resolves against people only: `aider` is a person id
  // here AND a row, and neither shadows the other.
  assert.equal(retiredAliases.people['old-person-to-row'], undefined, 'a row is not a person');
});

check(() => {
  // Shelf keys: the same forwardMap, against the live shelves.
  assert.deepEqual(retiredAliases.shelves, {
    // A chain is followed to its live end, for every key on it.
    'resources/old-courses': 'resources/courses',
    'resources/older-courses': 'resources/courses',
    // A pillar move is still a forward; /learning filters it out itself.
    'resources/moved-pillar': 'opportunities/model-api-access',
  });
  const forwarded = retiredAliases.shelves;
  assert.equal(forwarded['tools/cyc-x'], undefined, 'a cycle forwards nowhere');
  assert.equal(forwarded['tools/cyc-y'], undefined, 'a cycle forwards nowhere');
  assert.equal(forwarded['tools/gone'], undefined, 'removed without a successor');
  assert.equal(forwarded['tools/coding-agents'], undefined, 'a LIVE shelf key is never forwarded');
  assert.equal(forwarded['resources/to-a-row'], undefined, 'a row id is not a shelf');
  assert.equal(forwarded['resources/to-a-bare-key'], undefined, 'a bare key is not a <pillar>/<key>');
  // ...and the shelf namespace cannot leak into the row one or back.
  assert.equal(retiredAliases.landscape['resources/old-courses'], undefined);
});

check(() => {
  // A missing registry (a checkout before 2026-09-18) forwards nothing.
  assert.deepEqual(derive({registry: {}}).retiredAliases, {landscape: {}, people: {}, shelves: {}, removed: {}});
  assert.equal(retiredAliases.removed['removed-plain'].reason, 'removed, nothing replaced it', 'a removed bookmark has a reason without inventing a successor');
  assert.equal(retiredAliases.removed['old-a'], undefined, 'a real successor keeps its existing forward');
  // forwardMap alone: a live start is never rewritten even with a live target.
  assert.deepEqual(forwardMap({a: {replacedBy: 'b'}}, (id) => id === 'a' || id === 'b'), {});
  assert.deepEqual(forwardMap({a: {replacedBy: 'b'}}, (id) => id === 'b'), {a: 'b'});
});

// --- mentionedIn -------------------------------------------------------------------

const mentioned = (id) => (fields(id).mentionedIn ?? []).map((entry) => entry.permalink);

check(() => {
  // Rule (a), and mount exclusion: /docs/tools links aider three ways and
  // mounts its shelf, so it is not a mention; the guide that links it once is.
  // Rule (c) credits the homepage link; the same-host page does not count.
  assert.deepEqual(mentioned('aider'), ['/docs/guides/homepage', '/docs/guides/one-link']);
  assert.equal(mentioned('aider').includes('/docs/tools'), false);
  assert.equal(mentioned('aider').includes('/docs/guides/same-host'), false);
  // ...and the page on a different shelf still mentions lonely-tool below.
});

check(() => {
  // Rule (b): the exact name, any case and spacing; a prefix is not a name.
  assert.deepEqual(mentioned('aider-desktop'), ['/docs/guides/query-exact']);
  assert.equal(mentioned('aider').includes('/docs/guides/query-prefix'), false);
  // Ambiguous: one name (normalised), two rows — neither is credited, by ?q=
  // or by their shared homepage.
  assert.deepEqual(mentioned('twin-a'), []);
  assert.deepEqual(mentioned('twin-b'), []);
});

check(() => {
  // Rule (c) against HUB primary sources: aistudio.google.com is the hub page
  // google-ai-studio's source and google-ai-studio-build's homepage. Before
  // 2026-09-18 the hub side was not counted, so the hub page's own link to its
  // product credited the Build card with a mention of something else.
  assert.deepEqual(mentioned('google-ai-studio-build'), []);
  // Neighbour: the same page linking the Build row BY FRAGMENT is a mention —
  // what is refused is the ambiguous URL, not the page.
  const withFragment = DOC_PAGES.map((p) =>
    p.permalink === '/docs/opportunities/model-apis/google-ai-studio'
      ? {...p, links: [...p.links, '#landscape-entry-google-ai-studio-build']}
      : p,
  );
  assert.deepEqual(
    derive({docPages: withFragment}).rowFields.get('google-ai-studio-build').mentionedIn,
    [{permalink: '/docs/opportunities/model-apis/google-ai-studio', title: 'Page opportunities/model-apis/google-ai-studio'}],
  );
  // And a URL that belongs to a map-only row alone still credits it (the
  // homepage case above), so the hub index did not switch rule (c) off.
  assert.ok(mentioned('aider').includes('/docs/guides/homepage'));
});

check(() => {
  // A hub row is never "mentioned" — it has its own page (onSite) — however it
  // is linked: its page, its fragment, its primary source.
  assert.equal(fields('claude-code').mentionedIn, undefined);
  // Ranking, and the cap: lonely-tool is linked from five pages. /docs/tools
  // mounts its shelf (excluded); /docs/learn/courses mounts another shelf
  // (kept). guides/wide links lonely-tool plus claude-code — by relative page
  // link, by primary source and by fragment, one row however many ways — so
  // it links 2 rows and sorts after the 1-row pages, which tie and fall back
  // to code-unit permalink order. Three shown.
  assert.deepEqual(mentioned('lonely-tool'), [
    '/docs/guides/fragment-over-query',
    '/docs/guides/narrow-a',
    '/docs/guides/narrow-z',
  ]);
  assert.equal(MENTIONS_SHOWN, 3);
  const uncapped = derive({
    docPages: DOC_PAGES.filter((p) => !p.permalink.startsWith('/docs/guides/narrow')),
  });
  assert.deepEqual(
    uncapped.rowFields.get('lonely-tool').mentionedIn.map((entry) => entry.permalink),
    ['/docs/guides/fragment-over-query', '/docs/learn/courses', '/docs/guides/wide'],
    'a page mounting a DIFFERENT shelf still mentions the row; the wide page sorts last',
  );
});

check(() => {
  // Neighbour to the wide page: take the hub primary-source and page links
  // away and it links one row, so it ties with the others and sorts by path.
  const narrowed = DOC_PAGES.filter((p) => !p.permalink.startsWith('/docs/guides/narrow')).map(
    (p) => (p.permalink === '/docs/guides/wide' ? {...p, links: ['#landscape-entry-lonely-tool']} : p),
  );
  assert.deepEqual(
    derive({docPages: narrowed})
      .rowFields.get('lonely-tool')
      .mentionedIn.map((entry) => entry.permalink),
    ['/docs/guides/fragment-over-query', '/docs/guides/wide', '/docs/learn/courses'],
  );
});

check(() => {
  // Specificity is DISTINCT rows, not links. guides/wide above cannot pin
  // that: it links more rows AND more links than every page it competes with,
  // so counting links (`[...page.links.values()].flat().length`) still sorts
  // it last. Here the two counts disagree. guides/specific-three-ways links
  // orphan-tool three times and nothing else — 1 row, 3 links;
  // guides/broad-two-rows links orphan-tool and c-alpha once each — 2 rows,
  // 2 links. Counting links would rank the broad page first and read a guide
  // that dwells on one tool as a list.
  const {landscape, rawLandscape} = buildLandscapes(SHELVES);
  const rowsById = indexRows(landscape, rawLandscape);
  const pageLinks = resolveDocPageLinks({rowsById, docPages: DOC_PAGES, docsDir: DOCS});
  const specific = pageLinks.find((entry) => entry.permalink === '/docs/guides/specific-three-ways');
  // Not vacuous: all three links resolve, each by its own rule. If one
  // stopped resolving the page would link it fewer times and a link count
  // could pass here by accident.
  assert.deepEqual(
    specific.links.get('orphan-tool').map((link) => link.rule),
    ['fragment', 'query', 'homepage'],
  );
  const ranked = rankInboundPages(rowsById, pageLinks).get('orphan-tool');
  assert.deepEqual(ranked, [
    {permalink: '/docs/guides/specific-three-ways', title: 'Page guides/specific-three-ways', rows: 1},
    {permalink: '/docs/guides/broad-two-rows', title: 'Page guides/broad-two-rows', rows: 2},
  ], 'a page linking one row three ways is more specific than one linking two rows once each');
  // ...and the card shows that order.
  assert.deepEqual(mentioned('orphan-tool'), [
    '/docs/guides/specific-three-ways',
    '/docs/guides/broad-two-rows',
  ]);
  // Neighbour: a second DISTINCT row does count. The broad page's other row
  // sees the same 2, so the count is per page, not per row it is read for.
  assert.deepEqual(
    rankInboundPages(rowsById, pageLinks).get('c-alpha'),
    [{permalink: '/docs/guides/broad-two-rows', title: 'Page guides/broad-two-rows', rows: 2}],
  );
});

check(() => {
  // A fragment that names no row — unknown, or an id the registry retired —
  // credits nobody. The registry forwards bookmarks in the browser; the build
  // does not pretend an authored link to an old id is a mention.
  for (const [id, row] of rowFields) {
    for (const entry of row.mentionedIn ?? []) {
      assert.notEqual(entry.permalink, '/docs/guides/stale', `${id} credited by a stale fragment`);
    }
  }
});

check(() => {
  // ...and is not re-read by the rules below it. The fragment is the author
  // naming the row; when that name is stale the link is stale, even when the
  // ?q= in front of it would name a row on its own. guides/stale above cannot
  // pin this — its stale fragments carry no query, so a rule that fell
  // through past a dead fragment would find nothing there either. Here it
  // would find aider by ?q=, and the registry would forward old-a to
  // claude-code: neither is what the author linked, so neither is credited.
  //
  // Kept out of DOC_PAGES on purpose: aider's mention list is pinned exactly
  // above, and a fall-through would trip that first, with a message that does
  // not name this rule.
  const {landscape, rawLandscape} = buildLandscapes(SHELVES);
  const rowsById = indexRows(landscape, rawLandscape);
  const staleWithQuery = page('guides/stale-with-query', ['/landscape?q=Aider#landscape-entry-old-a']);
  // Neighbours: the same query alone DOES resolve (so the case above is not
  // vacuous), and the same query in front of a LIVE fragment credits the
  // fragment's row, not the query's (fragment-over-query above uses a query
  // that names nothing, so it could not tell which rule won).
  const queryAlone = page('guides/query-alone', ['/landscape?q=Aider']);
  const liveFragment = page('guides/live-fragment-over-query', [
    '/landscape?q=Aider#landscape-entry-lonely-tool',
  ]);
  const pageLinks = resolveDocPageLinks({
    rowsById,
    docPages: [staleWithQuery, queryAlone, liveFragment],
    docsDir: DOCS,
  });
  const [stale, alone, live] = pageLinks;
  assert.deepEqual(
    [...stale.links.keys()],
    [],
    'a stale #landscape-entry- fragment fell through to the ?q= (or a forward) in front of it',
  );
  assert.deepEqual([...alone.links], [['aider', [{rule: 'query', target: '/landscape?q=Aider'}]]]);
  assert.deepEqual([...live.links.keys()], ['lonely-tool']);
  // Through the ranking and the card: neither aider (the query) nor
  // claude-code (old-a's registry successor) lists the stale page.
  const inbound = rankInboundPages(rowsById, pageLinks);
  assert.deepEqual(inbound.get('aider').map((entry) => entry.permalink), ['/docs/guides/query-alone']);
  assert.equal(inbound.get('claude-code'), undefined);
  const withStale = derive({docPages: [...DOC_PAGES, staleWithQuery]}).rowFields;
  assert.deepEqual(withStale.get('aider').mentionedIn, fields('aider').mentionedIn);
});

// --- a card does not say one page twice ----------------------------------------------

check(() => {
  // "About:" and "Mentioned in:" never link the same page on one card. The
  // real case: a course declares `about: [claude-code]`, the Claude Code guide
  // links the course, and the card printed "About: Claude Code" and
  // "Mentioned in: Claude Code" with one href. The guide is the page the
  // About line already links, so the Mentioned line drops it.
  const guide = '/docs/tools/coding-agents/claude-code';
  const toolPage = {
    ...page('tools/coding-agents/claude-code', [
      '/docs/learn/courses#shelf-entry-c-alpha',
      '/docs/learn/courses#shelf-entry-c-bravo',
      '/docs/learn/research#shelf-entry-study-one',
    ]),
    title: 'Claude Code',
  };
  const withGuide = derive({docPages: [...DOC_PAGES, toolPage]}).rowFields;
  // Not vacuous: the About line really does link that page...
  assert.deepEqual(withGuide.get('c-alpha').aboutRows.map((row) => row.href), [guide]);
  // ...and the guide really does link the course, by the fragment rule, so
  // only the card rule stands between it and a second "Claude Code".
  const {landscape, rawLandscape} = buildLandscapes(SHELVES);
  const rowsById = indexRows(landscape, rawLandscape);
  const uncapped = rankInboundPages(
    rowsById,
    resolveDocPageLinks({rowsById, docPages: [...DOC_PAGES, toolPage], docsDir: DOCS}),
  );
  assert.ok(uncapped.get('c-alpha').some((entry) => entry.permalink === guide));
  // The card: the guide is gone, the other page stays.
  assert.deepEqual(
    withGuide.get('c-alpha').mentionedIn.map((entry) => entry.permalink),
    ['/docs/guides/broad-two-rows'],
  );
  // A row whose ONLY mention was its About page gets no line at all — never
  // an empty array (the output-shape check below) — but keeps its About line.
  assert.equal(withGuide.get('c-bravo').mentionedIn, undefined);
  assert.deepEqual(withGuide.get('c-bravo').aboutRows.map((row) => row.href), [guide]);
  // Negative control: the SAME page linking a row that is about something
  // else is a mention like any other. study-one is about aider.
  assert.deepEqual(
    withGuide.get('study-one').mentionedIn.map((entry) => entry.permalink),
    [guide],
  );
  assert.deepEqual(
    withGuide.get('study-one').mentionedIn[0],
    {permalink: guide, title: 'Claude Code'},
  );
});

check(() => {
  // The drop comes BEFORE the cap. The About page ranks first here (one row,
  // and every neighbour's path sorts after it), so capping first and dropping
  // second would leave two mentions where three exist.
  const guideOnly = page('tools/coding-agents/claude-code', ['/docs/learn/courses#shelf-entry-c-start']);
  const later = ['zz/one', 'zz/two', 'zz/three'].map((rel) =>
    page(rel, ['/docs/learn/courses#shelf-entry-c-start']),
  );
  const docPages = [guideOnly, ...later];
  const {landscape, rawLandscape} = buildLandscapes(SHELVES);
  const rowsById = indexRows(landscape, rawLandscape);
  const ranked = rankInboundPages(rowsById, resolveDocPageLinks({rowsById, docPages, docsDir: DOCS}));
  assert.deepEqual(ranked.get('c-start').map((entry) => entry.permalink), [
    '/docs/tools/coding-agents/claude-code',
    '/docs/zz/one',
    '/docs/zz/three',
    '/docs/zz/two',
  ]);
  assert.deepEqual(
    derive({docPages}).rowFields.get('c-start').mentionedIn.map((entry) => entry.permalink),
    ['/docs/zz/one', '/docs/zz/three', '/docs/zz/two'],
  );
  // cardMentions alone: only an exact href match is dropped. A map-only About
  // target's href carries a fragment and names no docs page, so it removes
  // nothing; and nothing is dropped when the row is about nothing.
  const pages = ranked.get('c-start');
  assert.equal(cardMentions(pages, new Set(['/docs/tools#shelf-entry-aider'])).length, MENTIONS_SHOWN);
  assert.deepEqual(
    cardMentions(pages, new Set()).map((entry) => entry.permalink),
    pages.slice(0, MENTIONS_SHOWN).map((entry) => entry.permalink),
  );
  assert.deepEqual(cardMentions(pages.slice(0, 1), new Set([pages[0].permalink])), []);
});

// --- a page's name on a card ----------------------------------------------------------

check(() => {
  // Section pages are titled "<Section>: overview", and "Mentioned in:
  // MCP servers & registries: overview" is two colons in five words. The
  // suffix goes; nothing else does.
  for (const [title, label] of [
    ['MCP servers & registries: overview', 'MCP servers & registries'],
    ['Courses: Overview', 'Courses'],
    ['Free training :  OVERVIEW ', 'Free training'],
  ]) {
    assert.equal(pageLabel(title), label, title);
  }
  // Negative controls: the author's own wording is not a suffix to trim.
  for (const title of [
    'An overview of retrieval',
    'Overview',
    'Why an overview: what it leaves out',
    'Courses: overviews',
    'Courses overview',
    // Nothing but the suffix: keep it rather than print an empty link.
    ': overview',
  ]) {
    assert.equal(pageLabel(title), title, title);
  }
  // Through the card AND the uncapped list the maintainer tools print, so the
  // two cannot name the page differently. The page's own title — what the
  // tools compare as an INPUT — is untouched.
  const overview = {
    ...page('tools/mcp-servers', ['/landscape?q=Aider%20Desktop']),
    title: 'MCP servers & registries: overview',
  };
  const docPages = [...DOC_PAGES, overview];
  assert.deepEqual(
    derive({docPages}).rowFields.get('aider-desktop').mentionedIn.find(
      (entry) => entry.permalink === '/docs/tools/mcp-servers',
    ),
    {permalink: '/docs/tools/mcp-servers', title: 'MCP servers & registries'},
  );
  const {landscape, rawLandscape} = buildLandscapes(SHELVES);
  const rowsById = indexRows(landscape, rawLandscape);
  const pageLinks = resolveDocPageLinks({rowsById, docPages, docsDir: DOCS});
  assert.equal(pageLinks.at(-1).title, 'MCP servers & registries: overview');
  assert.equal(
    rankInboundPages(rowsById, pageLinks)
      .get('aider-desktop')
      .find((entry) => entry.permalink === '/docs/tools/mcp-servers').title,
    'MCP servers & registries',
  );
});

// --- the uncapped derivations the maintainer tools read -------------------------

check(() => {
  // scripts/lib/relationship-health.mjs reads resolveDocPageLinks,
  // rankInboundPages and deriveAuthoredEdges directly, uncapped, and lists a
  // HUB row's inbound pages too (landscape:find's "docs pages linking it").
  const {landscape, rawLandscape} = buildLandscapes(SHELVES);
  const rowsById = indexRows(landscape, rawLandscape);
  const ownPage = page('tools/coding-agents/claude-code', [
    'https://github.com/anthropics/claude-code',
    '#landscape-entry-claude-code',
  ]);
  const pageLinks = resolveDocPageLinks({rowsById, docPages: [...DOC_PAGES, ownPage], docsDir: DOCS});
  const inbound = rankInboundPages(rowsById, pageLinks);
  // A hub row's own page links it (source, fragment) and still counts that
  // toward its own specificity, but is not a page "linking it"; /docs/tools
  // mounts its shelf. Neighbour: the wide guide is listed.
  assert.equal(pageLinks.at(-1).links.size, 1);
  assert.deepEqual(inbound.get('claude-code').map((entry) => entry.permalink), ['/docs/guides/wide']);
  // Uncapped: every page, in the order "Mentioned in:" shows the first three.
  assert.deepEqual(inbound.get('lonely-tool').map((entry) => entry.permalink), [
    '/docs/guides/fragment-over-query',
    '/docs/guides/narrow-a',
    '/docs/guides/narrow-z',
    '/docs/learn/courses',
    '/docs/guides/wide',
  ]);
  assert.deepEqual(
    fields('lonely-tool').mentionedIn.map((entry) => entry.permalink),
    inbound.get('lonely-tool').slice(0, MENTIONS_SHOWN).map((entry) => entry.permalink),
  );
  // The rule names are a contract: landscape:find --refs treats `homepage` as
  // a link that survives the row's removal and the other three as breaking.
  const wide = pageLinks.find((entry) => entry.permalink === '/docs/guides/wide');
  assert.deepEqual(wide.links.get('claude-code'), [
    {rule: 'page', target: '../tools/coding-agents/claude-code.md'},
    {rule: 'homepage', target: 'https://github.com/anthropics/claude-code'},
    {rule: 'fragment', target: '#landscape-entry-claude-code'},
  ]);
  assert.deepEqual(
    pageLinks.find((entry) => entry.permalink === '/docs/guides/query-exact').links.get('aider-desktop'),
    [{rule: 'query', target: '/landscape?q=%20AIDER%20DESKTOP'}],
  );
  // The edges, uncapped: all six people and all six live courses the card
  // summarises as four names "+2 more" and three courses "all 6".
  const edges = deriveAuthoredEdges(rowsById, PEOPLE);
  assert.equal(edges.byRow.get('claude-code').length, 6);
  assert.deepEqual(
    edges.byRow.get('claude-code').slice(0, BY_SHOWN),
    fields('claude-code').by,
  );
  assert.equal(edges.about.get('claude-code').learn.length, fields('claude-code').aboutCount);
  assert.deepEqual(edges.worksByPerson.get('p-alice'), ['aider', 'claude-code']);
  assert.equal(edges.replacedBy.get('c-withdrawn'), 'c-alpha');
});

// --- the plugin uses THIS module --------------------------------------------------

check(() => {
  // Everything above tests the module; it is worth something only while the
  // build runs it. plugins/materials-index.js must call deriveRelationships
  // and stamp what it returns — and must not grow a second, untested copy of
  // any derivation back (which is where this code lived until 2026-09-18).
  const code = fs
    .readFileSync(path.join(import.meta.dirname, '..', 'plugins', 'materials-index.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.match(code, /require\(['"]\.\/lib\/relationships['"]\)/);
  assert.match(code, /deriveRelationships\(\{/);
  for (const field of ['replacedBy', 'aboutRows', 'learn', 'evidence', 'aboutCount', 'by', 'byMore', 'mentionedIn']) {
    assert.doesNotMatch(
      code,
      new RegExp(`\\.${field}\\s*=[^=]`),
      `plugins/materials-index.js assigns .${field} itself — derive it in plugins/lib/relationships.js`,
    );
  }
  assert.doesNotMatch(code, /\bforwardMap\s*=|function forwardMap|accountIdentity\(/);
});

check(() => {
  // ...and so do the maintainer tools. scripts/lib/relationship-health.mjs
  // carried its own copy of every rule until 2026-09-18, and the copy had
  // drifted (see the real-data section below). It must load this module and
  // must not grow a rule back: no entry-fragment parsing, no ?q= parsing, no
  // link resolution, no reading `about` or `replacedBy` off a record.
  const code = fs
    .readFileSync(path.join(repoRoot, 'scripts', 'lib', 'relationship-health.mjs'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.match(code, /require\(['"]\.\.\/\.\.\/plugins\/lib\/relationships\.js['"]\)/);
  for (const [rule, pattern] of [
    ['a #…-entry-<id> fragment rule', /-entry-/],
    ['a /landscape?q= rule', /URLSearchParams|searchParams/],
    ['a docs-link resolver', /resolveLinkTarget/],
    ['an `about` / `replacedBy` reader', /\b(?:item|entry|raw)\.(?:about|replacedBy)\b/],
  ]) {
    assert.doesNotMatch(
      code,
      pattern,
      `scripts/lib/relationship-health.mjs has ${rule} of its own — call plugins/lib/relationships.js`,
    );
  }
});

// --- the maintainer tools derive the same thing (REAL repository) -------------------
//
// The tools' path: scripts/lib/relationship-health.mjs turns the rows and
// pages that doctor.mjs (loadHubModel) and find-landscape.mjs (loadModel)
// read from data/landscape-source/ and docs/ into this module's inputs
// (relationshipInputs), and calls the uncapped derivations. The plugin's
// path: plugins/materials-index.js, run in-process exactly as `docusaurus
// build` runs it, reads data/landscape.json and docs/ with its own readers and
// calls deriveRelationships. The rules are one module now, so any
// disagreement can only come from the INPUTS — and that is checked first,
// field by field, because "row x differs" is a worse error than "the tools
// read page y's title as z".
//
// The plugin's inputs are caught by wrapping deriveRelationships for the
// length of one contentLoaded call. The uncapped pairs are derived from them
// INSIDE the wrapper: as soon as it returns, the plugin stamps the capped
// fields onto the same item objects.

/** Pairs as sortable strings, and what one set has that the other lacks. */
const pairsOf = (inbound) =>
  new Set([...inbound].flatMap(([id, pages]) => pages.map((entry) => `${id} <- ${entry.permalink}`)));
function pairDiff(expected, actual) {
  const sorted = (set) => [...set].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return {
    missing: sorted(new Set([...expected].filter((pair) => !actual.has(pair)))),
    extra: sorted(new Set([...actual].filter((pair) => !expected.has(pair)))),
  };
}
const showDiff = ({missing, extra}) =>
  `only the plugin has ${missing.length} (${missing.slice(0, 8).join('; ')}); ` +
  `only the tools have ${extra.length} (${extra.slice(0, 8).join('; ')})`;

/** What the rules read from each row and page — the inputs to compare. */
const rowFacts = (rowsById) =>
  new Map(
    [...rowsById.values()].map((row) => [
      row.id,
      {
        kind: row.kind,
        name: row.name,
        permalink: row.permalink,
        shelf: `${row.categoryKey}/${row.shelfKey}`,
        ownUrl: (row.kind === 'hub' ? row.item.primarySourceUrl : row.item.officialUrl) || null,
        live: isLive(row.item),
        landmark: Boolean(row.item.landmark),
        routeStart: Boolean(row.item.routeStart),
        scope: row.item.scope || null,
        about: row.raw?.about ?? null,
        replacedBy: row.raw?.replacedBy ?? null,
      },
    ]),
  );
const pageFacts = ({docPages, docsDir}) =>
  new Map(
    docPages.map((docPage) => [
      docPage.permalink,
      {
        file: path.relative(docsDir, docPage.file).split(path.sep).join('/'),
        title: docPage.title,
        mounts: [...docPage.mounts].sort(),
        links: docPage.links,
      },
    ]),
  );
function factDiff(expected, actual, what) {
  const out = [];
  for (const key of new Set([...expected.keys(), ...actual.keys()])) {
    const a = JSON.stringify(expected.get(key) ?? null);
    const b = JSON.stringify(actual.get(key) ?? null);
    if (a !== b) out.push(`${what} ${key}: plugin ${a.slice(0, 160)} / tools ${b.slice(0, 160)}`);
  }
  return out.sort();
}
const edgeShape = (edges) =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(edges).map(([name, map]) => [
        name,
        [...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      ]),
    ),
  );

// Both sides must be reading the same catalogue. The tools read the shelf
// files; the plugin reads data/landscape.json, which `npm run check` proves
// current before this runs (landscape:check). Run alone on a tree with a
// stale snapshot, the pairs below would differ for a reason that has nothing
// to do with the rules — so say which reason.
const sourceText = serializeLandscape(loadLandscapeSource(path.join(repoRoot, LANDSCAPE_SOURCE_DIRECTORY)));
assert.equal(
  sourceText === fs.readFileSync(path.join(repoRoot, 'data', 'landscape.json'), 'utf8'),
  true,
  'data/landscape.json is stale against data/landscape-source/ — run `npm run landscape:generate`; ' +
    'the parity check below compares the tools (which read the shelf files) with the build (which reads the snapshot)',
);

const plugin = await (async () => {
  const relationshipsModule = require(modulePath);
  const original = relationshipsModule.deriveRelationships;
  const calls = [];
  relationshipsModule.deriveRelationships = (input) => {
    const rowsById = indexRows(input.landscape, input.rawLandscape);
    calls.push({
      rows: rowFacts(rowsById),
      pages: pageFacts(input),
      inbound: rankInboundPages(rowsById, resolveDocPageLinks({rowsById, ...input})),
      edges: deriveAuthoredEdges(rowsById, input.people),
      forwards: forwardMap(input.registry?.landscape, (id) => rowsById.has(id)),
    });
    return original(input);
  };
  const emitted = {};
  try {
    const materialsIndex = require(path.join(repoRoot, 'plugins', 'materials-index.js'));
    await materialsIndex({siteDir: repoRoot}).contentLoaded({
      actions: {
        createData: async (name, data) => {
          emitted[name] = data;
        },
        setGlobalData() {},
      },
    });
  } finally {
    relationshipsModule.deriveRelationships = original;
  }
  assert.equal(calls.length, 1, 'plugins/materials-index.js must derive relationships once, through this module');
  return {...calls[0], emitted};
})();

// Not two empty sets agreeing. 2026-09-18: 263 map-only rows carry
// "Mentioned in:"; the floor is far below that and exists only so a reader
// that silently finds no links cannot pass.
const pluginPairs = pairsOf(plugin.inbound);
const mapOnlyPairs = [...plugin.inbound]
  .filter(([id]) => plugin.rows.get(id).kind === 'map-only')
  .reduce((sum, [, pages]) => sum + pages.length, 0);
assert.ok(mapOnlyPairs >= 100, `only ${mapOnlyPairs} map-only mention pairs on the real site — is the plugin reading docs?`);

const toolPaths = [
  ['npm run doctor (loadHubModel)', loadHubModel(repoRoot)],
  ['npm run landscape:find (loadModel)', loadFindModel(repoRoot)],
];
for (const [label, model] of toolPaths) {
  check(() => {
    // Inputs first: every row fact and every page fact the rules read.
    const inputs = relationshipInputs({rows: model.rows, pages: model.pages});
    const inputDiff = [
      ...factDiff(plugin.rows, rowFacts(indexRows(inputs.landscape, inputs.rawLandscape)), 'row'),
      ...factDiff(plugin.pages, pageFacts(inputs), 'page'),
    ];
    assert.deepEqual(inputDiff.slice(0, 10), [], `${label}: the tools read ${inputDiff.length} input(s) differently`);

    // Then the requirement itself: the same (row, page) pairs, in the same
    // order per row. deriveMentions is what the landscape:find card lists and
    // doctor's coverage matrix counts.
    const links = model.links ?? resolveDocLinks({rows: model.rows, pages: model.pages});
    const mentions = model.mentions ?? deriveMentions({rows: model.rows, pages: model.pages, links});
    const diff = pairDiff(pluginPairs, pairsOf(mentions));
    assert.deepEqual(diff, {missing: [], extra: []}, `${label}: mention pairs differ — ${showDiff(diff)}`);
    for (const [id, pages] of plugin.inbound) {
      assert.deepEqual(
        mentions.get(id).map((entry) => entry.permalink),
        pages.map((entry) => entry.permalink),
        `${label}: ${id} ranks its pages differently`,
      );
    }

    // What the site SHOWS: the emitted /landscape module's "Mentioned in:" is
    // the first three of each map-only row's list, less any page its own
    // "About:" line links (cardMentions), and nothing else.
    const shown = new Map();
    const aboutHrefs = new Map();
    for (const category of JSON.parse(plugin.emitted['landscape.json']).categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.mentionedIn) shown.set(item.id, item.mentionedIn);
          aboutHrefs.set(item.id, new Set((item.aboutRows ?? []).map((row) => row.href)));
        }
      }
    }
    const expectedShown = new Map(
      [...mentions]
        .filter(([id]) => plugin.rows.get(id)?.kind === 'map-only')
        .map(([id, list]) => [id, cardMentions(list, aboutHrefs.get(id) ?? new Set())])
        .filter(([, list]) => list.length > 0),
    );
    assert.deepEqual(shown, expectedShown, `${label}: the site's "Mentioned in:" is not the tools' first ${MENTIONS_SHOWN}`);
    // ...which, on the real site, means no card links one page under both
    // labels, and no page is named with its sidebar's ": overview" suffix.
    for (const [id, list] of shown) {
      for (const entry of list) {
        assert.equal(aboutHrefs.get(id).has(entry.permalink), false, `${id}: ${entry.permalink} under About: and Mentioned in:`);
        assert.doesNotMatch(entry.title, /:\s*overview\s*$/i, `${id}: "${entry.title}"`);
      }
    }

    // The authored edges, uncapped, and the registry forwards.
    const edges = model.edges ?? deriveEdges({rows: model.rows, people: model.people, registry: model.registry});
    const pluginEdges = {
      by: new Map([...plugin.edges.byRow].map(([id, list]) => [id, list.map((person) => person.id)])),
      aboutOut: plugin.edges.aboutRows,
      aboutIn: new Map(
        [...plugin.edges.about].map(([id, sides]) => [
          id,
          [
            ...sides.learn.map((source) => ({id: source, relation: 'learn'})),
            ...sides.evidence.map((source) => ({id: source, relation: 'evidence'})),
          ],
        ]),
      ),
      replacedBy: new Map([...plugin.edges.replacedBy, ...Object.entries(plugin.forwards)]),
    };
    assert.equal(edgeShape(edges), edgeShape(pluginEdges), `${label}: authored edges differ`);
    assert.deepEqual(
      JSON.parse(plugin.emitted['retired-aliases.json']).landscape,
      Object.fromEntries([...edges.replacedBy].filter(([id]) => !plugin.rows.has(id))),
      `${label}: the forwards the site ships are not the tools' registry forwards`,
    );
  });
}

check(() => {
  // The card itself, for the rows the site credits: what `npm run
  // landscape:find -- <id>` prints under "docs pages linking it" is the
  // plugin's full list, in the plugin's order. A sample — rowCard rebuilds the
  // edges on every call — of the first twenty in id order.
  const model = loadFindModel(repoRoot);
  const byId = new Map(model.rows.map((row) => [row.id, row]));
  const sample = [...plugin.inbound.keys()]
    .filter((id) => plugin.rows.get(id).kind === 'map-only')
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, 20);
  assert.equal(sample.length, 20);
  for (const id of sample) {
    assert.deepEqual(
      rowCard(model, byId.get(id)).linkedFrom,
      plugin.inbound.get(id).map((entry) => entry.permalink),
      `landscape:find ${id}: the card's docs pages are not the site's`,
    );
  }
});

check(() => {
  // Negative control: the comparison FIRES. Leave one page out of the pages
  // the tools scan — the one that credits the most rows — and exactly that
  // page's pairs must be reported missing, and nothing else.
  const [label, model] = toolPaths[0];
  const perPage = new Map();
  for (const pair of pluginPairs) {
    const permalink = pair.split(' <- ')[1];
    perPage.set(permalink, (perPage.get(permalink) ?? 0) + 1);
  }
  const [dropped] = [...perPage].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0))[0];
  const scanned = model.pages.filter((entry) => entry.permalink !== dropped);
  const diff = pairDiff(
    pluginPairs,
    pairsOf(deriveMentions({rows: model.rows, pages: scanned, links: resolveDocLinks({rows: model.rows, pages: scanned})})),
  );
  assert.ok(diff.missing.length > 0, `${label}: dropping ${dropped} went unnoticed`);
  assert.deepEqual(diff.missing, [...pluginPairs].filter((pair) => pair.endsWith(` <- ${dropped}`)).sort());
  assert.deepEqual(diff.extra, []);
  // ...and the input comparison names a page the tools title differently.
  const inputs = relationshipInputs({rows: model.rows, pages: model.pages});
  inputs.docPages[0] = {...inputs.docPages[0], title: `${inputs.docPages[0].title} (misread)`};
  const misread = factDiff(plugin.pages, pageFacts(inputs), 'page');
  assert.equal(misread.length, 1);
  assert.match(misread[0], new RegExp(`^page ${inputs.docPages[0].permalink.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: `));
});

check(() => {
  // Neighbour: it does not over-fire on ORDER. The plugin walks docs/ in
  // readdir order and the tools in sorted order; scanning the pages in
  // reverse changes neither the pairs nor any row's ranking.
  const [, model] = toolPaths[0];
  const reversed = [...model.pages].reverse();
  const mentions = deriveMentions({rows: model.rows, pages: reversed, links: resolveDocLinks({rows: model.rows, pages: reversed})});
  assert.deepEqual(pairDiff(pluginPairs, pairsOf(mentions)), {missing: [], extra: []});
  for (const [id, pages] of plugin.inbound) {
    assert.deepEqual(mentions.get(id).map((entry) => entry.permalink), pages.map((entry) => entry.permalink));
  }
});

// --- output shape ---------------------------------------------------------------

check(() => {
  // Only rows with something to say get an entry, and no field is ever an
  // empty array: the payload ships to every reader of /landscape.
  for (const [id, row] of rowFields) {
    assert.ok(Object.keys(row).length > 0, `${id} has an empty field set`);
    for (const [key, value] of Object.entries(row)) {
      assert.ok(!Array.isArray(value) || value.length > 0, `${id}.${key} is an empty array`);
    }
  }
  // Pure: the same inputs give the same answer, twice.
  assert.deepEqual(
    JSON.stringify([...derive().rowFields]),
    JSON.stringify([...rowFields]),
  );
});

console.log(`Relationship derivation tests passed (${checks} groups).`);
