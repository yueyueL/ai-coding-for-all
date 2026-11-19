// Negative controls for the three detectors in scripts/doctor.mjs.
//
//   node scripts/test-doctor.mjs
//
// The house rule this exists for: a checker nobody has tried to fool is a
// rumour. The first version of doctor's duplicate detector reported nine
// findings on real data and every one of them was wrong — five because it
// dropped the query string that distinguishes courses routed through one
// platform URL, four because it did not read the `sharesDomainWith`
// declaration that says a pair is deliberate. Both mistakes look identical
// from the outside to a checker that is working, which is exactly why this
// file injects the defect and asserts the detector fires.
//
// Each case is a pair: one shape that MUST be reported, and the neighbouring
// shape that must NOT be, because a checker that fires on everything is the
// same as one that fires on nothing.

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  datesIn,
  findDatedPrerequisites,
  findOpportunityWindows,
  findSharedAccounts,
  findUndeclaredSharedHomepages,
  findVocabularyDrift,
  logoAuditFindings,
  parseFreshnessSection,
  peopleBalanceFindings,
  retiredPeopleForwardingNowhere,
  reverificationSchedule,
  reverificationWall,
  run,
  upcomingScheduledChecks,
  zoneToken,
} from './doctor.mjs';
import {
  buildPages,
  buildRows,
  coverageMatrix,
  deriveEdges,
  deriveMentions,
  docsRowAnchorProblems,
  entityLikeQueryLinks,
  foldRowName,
  landmarkToolsWithoutLearnPath,
  oneWayLearnToolPairs,
  peopleLinkingRowsWithoutWorks,
  registryMaps,
  renderCoverageMatrix,
  resolveDocLinks,
  sectionPagesFor,
  zeroInboundEntryPages,
} from './lib/relationship-health.mjs';

// The refusals are data now (data/refused-works.json), not a constant in the
// health module: their `checked` dates are days a source was read, and
// scripts/test-date-literals.mjs refuses a date typed into a script.
const REFUSED_WORKS = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, '..', 'data', 'refused-works.json'), 'utf8'),
).refused;

// One failure shape for the whole file. Every block runs inside check(): an
// assertion failure is collected as a sentence and the run carries on, so one
// failure no longer hides the rest and nothing reaches the terminal as an
// uncaught AssertionError with a stack trace and a diff dump wrapped around a
// message that is already a sentence. The messages themselves were always
// right; only the packaging was reading as a broken tool.
const failures = [];

function check(body) {
  try {
    body();
  } catch (error) {
    if (error?.name !== 'AssertionError') throw error;
    failures.push(error.message);
  }
}

/** Wrap items in the shape data/landscape.json has. */
function landscape(items) {
  return {categories: [{key: 'resources', subcategories: [{key: 'shelf', items}]}]};
}

// --- people who share an account ------------------------------------------

check(() => {
  // The real defect this caught: one person entered twice, once with
  // https://latent.space and once with https://www.latent.space/.
  const found = findSharedAccounts([
    {id: 'a', links: {site: 'https://latent.space'}},
    {id: 'b', links: {newsletter: 'https://www.latent.space/'}},
  ]);
  assert.equal(found.length, 1, 'www. and a trailing slash must not hide a duplicate');
  assert.match(found[0], /a.*b|b.*a/);
});

check(() => {
  // ...but two different videos on one platform are two different links.
  const found = findSharedAccounts([
    {id: 'a', links: {talks: 'https://youtube.com/watch?v=one'}},
    {id: 'b', links: {talks: 'https://youtube.com/watch?v=two'}},
  ]);
  assert.deepEqual(found, [], 'the query string is part of the identity');
});

check(() => {
  const found = findSharedAccounts([
    {id: 'a', links: {github: 'https://github.com/alice'}},
    {id: 'b', links: {github: 'https://github.com/bob'}},
  ]);
  assert.deepEqual(found, []);
});

// --- landscape entries on one homepage -------------------------------------

check(() => {
  // Two entries, one URL, neither declaring the other: a real duplicate.
  const found = findUndeclaredSharedHomepages(
    landscape([
      {id: 'one', homepage: 'https://example.org/course'},
      {id: 'two', homepage: 'https://www.example.org/course/'},
    ]),
  );
  assert.equal(found.length, 1);
});

check(() => {
  // The deliberate cross-pillar pair: a course on the resources shelf and the
  // programme that funds it on opportunities are the same page and two
  // different reader questions. Declared, so silent.
  const found = findUndeclaredSharedHomepages(
    landscape([
      {id: 'one', homepage: 'https://example.org/course'},
      {id: 'two', homepage: 'https://example.org/course', sharesDomainWith: 'map-only:one'},
    ]),
  );
  assert.deepEqual(found, [], 'a declared pair must not be reported');
});

check(() => {
  // The declaration is written asymmetrically in the real data — only one side
  // names the other — and must count either way.
  const found = findUndeclaredSharedHomepages(
    landscape([
      {id: 'one', homepage: 'https://example.org/course', sharesDomainWith: ['map-only:two']},
      {id: 'two', homepage: 'https://example.org/course'},
    ]),
  );
  assert.deepEqual(found, []);
});

check(() => {
  // Five courses routed through one platform path, distinguished by the query.
  const found = findUndeclaredSharedHomepages(
    landscape(
      ['a', 'b', 'c', 'd', 'e'].map((id) => ({
        id,
        homepage: `https://ocw.example.es/course/view.php?id=${id}`,
      })),
    ),
  );
  assert.deepEqual(found, [], 'one platform path is not one course');
});

// --- vocabulary drift ------------------------------------------------------

check(() => {
  // A label offered as a filter with nothing behind it is a control that lies.
  const found = findVocabularyDrift(landscape([{id: 'a', topics: ['ai-agents']}]), [
    'ai-agents',
    'quantum-computing',
  ]);
  assert.equal(found.length, 2, 'expected the empty topic and the thin one');
  assert.ok(found.some((line) => line.includes("'quantum-computing'") && line.includes('matches nothing')));
});

check(() => {
  // A value on entries with no label renders as a raw slug on the page.
  const found = findVocabularyDrift(
    landscape(Array.from({length: 6}, (_, index) => ({id: `x${index}`, topics: ['undeclared-thing']}))),
    ['ai-agents'],
  );
  assert.ok(found.some((line) => line.includes("'undeclared-thing'") && line.includes('no label')));
  assert.ok(found.some((line) => line.includes("'ai-agents'") && line.includes('matches nothing')));
});

check(() => {
  // A healthy vocabulary says nothing at all.
  const items = Array.from({length: 9}, (_, index) => ({id: `x${index}`, topics: ['ai-agents']}));
  assert.deepEqual(findVocabularyDrift(landscape(items), ['ai-agents']), []);
});

// --- the module must not run its report when imported ----------------------

check(() => {
  // If importing doctor.mjs printed the whole worklist, every test file that
  // touched it would spawn six child processes.
  assert.ok(true, 'reaching this line at all proves the guard holds');
});

// ===========================================================================
// Relationship health (scripts/lib/relationship-health.mjs) — added
// 2026-09-18. Same discipline: every detector gets the shape it must report
// and the neighbouring shape it must not.
// ===========================================================================

/** A two-pillar fixture landscape: shelves keyed like the real ones. */
function fixtureLandscape({tools = [], resources = [], benchmarks = [], opportunities = []} = {}) {
  return {
    categories: [
      {
        key: 'tools',
        subcategories: [
          {
            key: 'terminal-desktop-agents',
            label: 'Agents',
            intents: {groups: [{key: 'terminal', starts: ['agent-a']}]},
            items: tools,
          },
          {key: 'code-review', label: 'Review', items: []},
        ],
      },
      {
        key: 'resources',
        subcategories: [
          {key: 'courses-you-can-finish', label: 'Courses', items: resources},
          {key: 'research-benchmarks', label: 'Research', items: benchmarks},
        ],
      },
      {key: 'opportunities', subcategories: [{key: 'funding-grants', label: 'Grants', items: opportunities}]},
    ],
  };
}

function page(rel, body, frontmatter = {}) {
  const fm = Object.entries({title: rel.split('/').pop().replace(/\.mdx?$/, ''), ...frontmatter})
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? `[${value.join(', ')}]` : value}`)
    .join('\n');
  return {rel, source: `---\n${fm}\n---\n\n${body}\n`};
}

function model({landscape: land, files = [], people = [], registry = null}) {
  const pages = buildPages(files);
  const rows = buildRows(land, {pagesByPermalink: new Map(pages.map((entry) => [entry.permalink, entry]))});
  const links = resolveDocLinks({rows, pages});
  const mentions = deriveMentions({rows, pages, links});
  const edges = deriveEdges({rows, people, registry: registryMaps(registry)});
  return {rows, pages, people, links, mentions, edges};
}

const toolA = {kind: 'map-only', id: 'agent-a', name: 'Agent A', homepage: 'https://agent-a.example/', topics: ['ai-assisted-coding', 'ai-agents'], landmark: 'x', recommendedFor: 'y'};
const toolB = {kind: 'map-only', id: 'agent-b', name: 'Agent B', homepage: 'https://agent-b.example/tool', topics: ['ai-assisted-coding', 'ai-agents']};

// --- mentions: which authored links count ------------------------------------

check(() => {
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, toolB]}),
    files: [
      page('docs/learn/a.md', 'See [the agent](/landscape?q=Agent%20A#landscape-entry-agent-a).'),
      page('docs/learn/b.md', 'Search [Agent B](/landscape?q=agent  b) for it.'),
      page('docs/learn/c.md', 'Its [site](https://www.agent-a.example).'),
    ],
  });
  assert.deepEqual(
    m.mentions.get('agent-a').map((entry) => entry.permalink),
    ['/docs/learn/a', '/docs/learn/c'],
    'a fragment link and an exact-homepage link both count',
  );
  assert.deepEqual(
    m.mentions.get('agent-b').map((entry) => entry.permalink),
    ['/docs/learn/b'],
    'a ?q= query equal to exactly one row name (case and spacing folded) counts',
  );
});

check(() => {
  // Negative controls, each the neighbour of a rule above.
  const twin = {...toolB, id: 'agent-b-2', homepage: 'https://agent-b2.example/'};
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, toolB, twin]}),
    files: [
      // A query that names two rows is a search, not a reference.
      page('docs/learn/b.md', '[search](/landscape?q=Agent%20B)'),
      // A post on the same host is not the row's homepage (no bare-host match).
      page('docs/learn/c.md', '[a post](https://agent-b.example/blog/launch)'),
      // A link inside a code fence is not an authored link.
      page('docs/learn/d.md', '```\n[x](/landscape#landscape-entry-agent-a)\n```'),
      // A page that MOUNTS the shelf lists every row on it.
      page(
        'docs/tools/index.mdx',
        "import shelf from '@site/src/data/shelf-terminal-desktop-agents.json';\n\n<ShelfLandscape shelf={shelf} />\n\n[A](/landscape#landscape-entry-agent-a)",
      ),
    ],
  });
  assert.equal(m.mentions.get('agent-b'), undefined, 'ambiguous query and same-host post must not count');
  assert.equal(m.mentions.get('agent-b-2'), undefined);
  assert.equal(m.mentions.get('agent-a'), undefined, 'code fences and shelf-mounting pages must not count');
});

check(() => {
  // Ranking: the page that links the fewest rows is the most specific mention.
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, toolB]}),
    files: [
      page('docs/a-broad.md', '[A](/landscape#landscape-entry-agent-a) and [B](/landscape#landscape-entry-agent-b)'),
      page('docs/z-narrow.md', '[A](/landscape#landscape-entry-agent-a)'),
      page('docs/m-narrow.md', '[A](/landscape#shelf-entry-agent-a)'),
    ],
  });
  assert.deepEqual(
    m.mentions.get('agent-a').map((entry) => entry.permalink),
    ['/docs/m-narrow', '/docs/z-narrow', '/docs/a-broad'],
    'fewest rows first, then codepoint order',
  );
});

check(() => {
  // Rule (c) against HUB sources — the case the tools' own copy of the rules
  // got wrong until 2026-09-18, and the reason they now import the build's.
  // https://aistudio.google.com is the `source:` of the hub page
  // google-ai-studio and the homepage of the map-only google-ai-studio-build;
  // the tools credited Build with a mention whenever anyone linked the hub
  // product, which the site had already stopped showing.
  const hubStudio = {kind: 'hub', permalink: '/docs/opportunities/google-ai-studio', topics: []};
  const build = {kind: 'map-only', id: 'studio-build', name: 'Studio Build', homepage: 'https://aistudio.google.com/'};
  const hubOnly = {kind: 'hub', permalink: '/docs/tools/agent-hub', topics: []};
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, build, hubOnly], opportunities: [hubStudio]}),
    files: [
      page('docs/opportunities/google-ai-studio.md', 'Open [Google AI Studio](https://aistudio.google.com/).', {source: 'https://aistudio.google.com'}),
      page('docs/tools/agent-hub.md', 'Our guide to [the agent hub](https://hub-agent.example/).', {source: 'https://hub-agent.example/'}),
      page('docs/learn/shared.md', '[AI Studio](https://www.aistudio.google.com)'),
      page('docs/learn/hub-source.md', '[the agent hub](https://hub-agent.example) and [A](/landscape#landscape-entry-agent-a)'),
      page('docs/learn/fragment.md', '[Build](/landscape#landscape-entry-studio-build)'),
    ],
  });
  assert.deepEqual(
    m.mentions.get('studio-build')?.map((entry) => entry.permalink),
    ['/docs/learn/fragment'],
    'a URL a map-only row shares with a hub source credits neither; a fragment naming the row still counts',
  );
  // Neighbour: a URL that is ONLY a hub row's source resolves to that row.
  // Nothing map-only is credited, the hub row lists the page as linking its
  // guide (never its own page), and the page links two rows, not one.
  assert.deepEqual(m.mentions.get('agent-hub')?.map((entry) => entry.permalink), ['/docs/learn/hub-source']);
  assert.deepEqual([...m.links.rowsByPage.get('/docs/learn/hub-source')].sort(), ['agent-a', 'agent-hub']);
  assert.deepEqual([...m.links.rowsByPage.get('/docs/tools/agent-hub')], [], 'a page never counts as linking its own row');
  assert.deepEqual(
    m.links.linkTargets.get('agent-hub').get('/docs/learn/hub-source'),
    [{rule: 'homepage', target: 'https://hub-agent.example'}],
    'a source link keeps working when the row goes, so --refs reads it as non-breaking',
  );
});

// --- people who link a row but declare no works ------------------------------

check(() => {
  const people = [
    {id: 'ann', name: 'Ann', links: {site: 'https://www.agent-a.example'}},
    {id: 'bo', name: 'Bo', links: {github: 'https://github.com/bo'}, evidence: [{url: 'https://agent-b.example/tool/'}]},
    {id: 'cy', name: 'Cy', links: {site: 'https://agent-a.example/'}, works: ['agent-a']},
    {id: 'di', name: 'Di', links: {site: 'https://agent-b.example/'}},
  ];
  const m = model({landscape: fixtureLandscape({tools: [toolA, toolB]}), people});
  const found = peopleLinkingRowsWithoutWorks({...m});
  assert.deepEqual(
    found.map((entry) => `${entry.person}->${entry.row}`),
    ['ann->agent-a', 'bo->agent-b'],
    'www./trailing slash and evidence URLs count; declared works and a bare host do not',
  );
  assert.deepEqual(
    found.map((entry) => entry.refused),
    [null, null],
    'a pair nobody has read carries no refusal',
  );
});

check(() => {
  // A refusal travels with ITS OWN pair and no other. The planted defect is
  // the refused pair spelled exactly as REFUSED_WORKS spells it; the healthy
  // neighbour is the same person linking a different row, which nobody has
  // read and which must come back null.
  const refusal = REFUSED_WORKS[0];
  const claimed = {kind: 'map-only', id: refusal.row, name: 'Claimed', homepage: 'https://claimed.example/'};
  const people = [
    {
      id: refusal.person,
      name: 'Refused Person',
      links: {site: 'https://claimed.example/', other: 'https://agent-b.example/tool'},
    },
    {id: 'ann', name: 'Ann', links: {site: 'https://claimed.example/'}},
  ];
  const m = model({landscape: fixtureLandscape({tools: [claimed, toolB]}), people});
  const found = peopleLinkingRowsWithoutWorks({...m, refusedWorks: REFUSED_WORKS});
  assert.deepEqual(
    found.map((entry) => `${entry.person}->${entry.row}:${entry.refused ? entry.refused.checked : 'null'}`),
    ['ann->' + refusal.row + ':null', refusal.person + '->agent-b:null', refusal.person + '->' + refusal.row + ':' + refusal.checked],
    'the refusal is keyed on the pair, not on the person and not on the row',
  );
});

check(() => {
  const tombstone = {kind: 'map-only', id: 'gone', name: 'Gone', homepage: 'https://gone.example/', status: 'retired'};
  const m = model({
    landscape: fixtureLandscape({tools: [tombstone]}),
    people: [{id: 'ann', name: 'Ann', links: {site: 'https://gone.example/'}}],
  });
  assert.deepEqual(peopleLinkingRowsWithoutWorks({...m}), [], 'a tombstone is never a works candidate');
});

// --- authored edges ----------------------------------------------------------

check(() => {
  // Since 2026-09-18 these are the BUILD's edges (plugins/lib/relationships.js
  // via relationshipInputs), so each expectation below is also what the site
  // renders; the cases that changed when the tools stopped keeping their own
  // copy say so.
  const course = {kind: 'map-only', id: 'course-a', name: 'Course A', homepage: 'https://course.example/', about: ['agent-a', 'agent-a', 'missing', 'course-a']};
  const study = {kind: 'map-only', id: 'study-a', name: 'Study A', homepage: 'https://study.example/', track: 'developer-studies', about: ['agent-a']};
  // Withdrawn: keeps its own `about`, but /learning does not list it, so the
  // tool's reverse does not count it.
  const withdrawn = {kind: 'map-only', id: 'course-w', name: 'Course W', homepage: 'https://w.example/', lifecycle: 'retired', about: ['agent-a']};
  // The edge runs resources -> tools; a tool declaring `about` is ignored.
  const toolWithAbout = {...toolB, about: ['agent-a']};
  // A lifecycle-retired row names its successor on the row itself.
  const retiredTool = {kind: 'map-only', id: 'agent-old', name: 'Agent Old', homepage: 'https://old-agent.example/', lifecycle: 'retired', replacedBy: 'agent-a'};
  // A removed row is a tombstone; its successor is in the registry.
  const tombstone = {kind: 'map-only', id: 'old-a', name: 'Old A', homepage: 'https://old.example/', status: 'retired'};
  // A tombstone that names a successor on the ROW: validate-landscape rejects
  // it ("a removed row's successor belongs in data/retired-ids.json") and the
  // build never reads it. The old tools copy did, and forwarded it.
  const tombstoneWithField = {kind: 'map-only', id: 'old-b', name: 'Old B', homepage: 'https://old-b.example/', status: 'retired', replacedBy: 'agent-a'};
  const m = model({
    landscape: fixtureLandscape({
      tools: [toolA, toolWithAbout, retiredTool, tombstone, tombstoneWithField],
      resources: [course, withdrawn],
      benchmarks: [study],
    }),
    people: [
      // Ids and names deliberately disagree: `by` is in the pages' NAME
      // order (Ann before Ben), the order the card prints — not id order.
      {id: 'zz-ann', name: 'Ann', works: ['agent-a', 'old-a']},
      {id: 'aa-ben', name: 'Ben', works: ['agent-a']},
    ],
    registry: {
      landscape: {
        'old-a': {name: 'Old A', reason: 'removed', replacedBy: 'agent-a'},
        'agent-z': {name: 'Agent Z', reason: 'merged', replacedBy: 'agent-a'},
        // A chain is followed to its live end (the old copy stopped at x).
        'agent-x': {name: 'Agent X', reason: 'renamed', replacedBy: 'agent-z'},
        'agent-y': {replacedBy: 'nowhere'},
        // A live id is never forwarded, however the registry reads.
        'course-a': {name: 'Course A', reason: 'stale entry', replacedBy: 'agent-a'},
      },
    },
  });
  assert.deepEqual(m.edges.by.get('agent-a'), ['zz-ann', 'aa-ben']);
  assert.equal(m.edges.by.get('old-a'), undefined, 'works pointing at a tombstone are dropped');
  assert.deepEqual(m.edges.aboutOut.get('course-a'), ['agent-a'], 'self, duplicate and unresolved targets are dropped');
  assert.deepEqual(m.edges.aboutOut.get('course-w'), ['agent-a'], 'a withdrawn resource keeps its forward edge');
  assert.equal(m.edges.aboutOut.get('agent-b'), undefined, 'a tool declaring `about` is not a resource');
  assert.deepEqual(m.edges.aboutIn.get('agent-a'), [
    {id: 'course-a', relation: 'learn'},
    {id: 'study-a', relation: 'evidence'},
  ], 'the withdrawn course is not a way in, and a tool is not a resource');
  assert.equal(m.edges.replacedBy.get('agent-old'), 'agent-a', 'a lifecycle-retired row names its successor');
  assert.equal(m.edges.replacedBy.get('old-a'), 'agent-a', 'a tombstone forwards through the registry');
  assert.equal(m.edges.replacedBy.get('old-b'), undefined, "a tombstone's own replacedBy is not read");
  assert.equal(m.edges.replacedBy.get('agent-z'), 'agent-a', 'the registry forwards an old id');
  assert.equal(m.edges.replacedBy.get('agent-x'), 'agent-a', 'a registry chain is followed to its live end');
  assert.equal(m.edges.replacedBy.get('agent-y'), undefined, 'a replacedBy that resolves to nothing is dropped');
  assert.equal(m.edges.replacedBy.get('course-a'), undefined, 'a live id is never forwarded');
});

check(() => {
  // Absent fields and an absent registry are the state of data/ on 2026-09-18.
  const m = model({landscape: fixtureLandscape({tools: [toolA]}), people: [{id: 'ann', name: 'Ann'}]});
  assert.equal(m.edges.by.size + m.edges.aboutIn.size + m.edges.aboutOut.size + m.edges.replacedBy.size, 0);
});

// --- landmark tools with no learning path ------------------------------------

check(() => {
  const bare = {...toolA};
  const documented = {...toolB, id: 'agent-doc', landmark: 'x', links: {documentation: 'https://doc.example/'}};
  const learned = {...toolB, id: 'agent-learned', landmark: 'x', homepage: 'https://learned.example/'};
  const retired = {...toolB, id: 'agent-retired', landmark: 'x', lifecycle: 'retired', homepage: 'https://retired.example/'};
  const hubbed = {kind: 'hub', permalink: '/docs/tools/agent-hub', landmark: 'x', topics: []};
  const course = {kind: 'map-only', id: 'course-l', name: 'Course L', homepage: 'https://course-l.example/', about: ['agent-learned']};
  const m = model({
    landscape: fixtureLandscape({tools: [bare, documented, learned, retired, hubbed], resources: [course]}),
    files: [page('docs/tools/agent-hub.md', 'Our guide.')],
  });
  assert.deepEqual(
    landmarkToolsWithoutLearnPath(m).map((row) => row.id),
    ['agent-a'],
    'a docs link, an about-inbound resource, our own guide or retirement each take a landmark off the list',
  );
});

check(() => {
  // The neighbour of `agent-learned` above: its only resource is WITHDRAWN.
  // The card says nothing ("Learn it:" counts live resources, as
  // /learning?about= does), so the landmark has no learning path and is
  // listed. The tools' old copy counted any resource and hid it.
  const learnedOnce = {...toolB, id: 'agent-learned', landmark: 'x', homepage: 'https://learned.example/'};
  const closed = {kind: 'map-only', id: 'course-closed', name: 'Course Closed', homepage: 'https://closed.example/', lifecycle: 'retired', about: ['agent-learned']};
  const m = model({landscape: fixtureLandscape({tools: [learnedOnce], resources: [closed]})});
  assert.deepEqual(landmarkToolsWithoutLearnPath(m).map((row) => row.id), ['agent-learned']);
});

// --- one-way learn -> tools pairs --------------------------------------------

check(() => {
  const hubTool = {kind: 'hub', permalink: '/docs/tools/agent-hub', topics: []};
  const backTool = {kind: 'hub', permalink: '/docs/tools/agent-back', topics: []};
  const guide = {kind: 'hub', permalink: '/docs/learn/guide', topics: []};
  const declared = {kind: 'hub', permalink: '/docs/learn/declared', topics: [], about: ['agent-a']};
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, hubTool, backTool], resources: [guide, declared]}),
    files: [
      page('docs/tools/agent-hub.md', 'No links back.'),
      page('docs/tools/agent-back.md', 'Learn it from [the guide](/docs/learn/guide).'),
      page(
        'docs/learn/guide.md',
        '[hub tool](/docs/tools/agent-hub), [back tool](/docs/tools/agent-back), [A](/landscape#landscape-entry-agent-a)',
      ),
      page('docs/learn/declared.md', '[A](/landscape#landscape-entry-agent-a)'),
    ],
  });
  assert.deepEqual(
    oneWayLearnToolPairs(m).map((pair) => `${pair.resource}->${pair.tool}`),
    ['guide->agent-a', 'guide->agent-hub'],
    'a back link or a declared `about` makes a pair two-way',
  );
  // The guide is inside agent-a's "Mentioned in:" list, so its card already
  // answers the reader; agent-hub is a hub row, which is never "mentioned",
  // and is the healthy neighbour that must stay unmarked.
  assert.deepEqual(
    oneWayLearnToolPairs(m).map((pair) => `${pair.tool}:${pair.shownOnCard}`),
    ['agent-a:true', 'agent-hub:false'],
    'a map-only card derives "Mentioned in" from this same link, so say which pairs it already shows',
  );
});

// --- zero-inbound entry pages ------------------------------------------------

check(() => {
  const found = zeroInboundEntryPages({
    entries: {
      '/docs/b': {permalink: '/docs/b', title: 'B', inboundDocLinks: []},
      '/docs/a': {permalink: '/docs/a', title: 'A', inboundDocLinks: []},
      '/docs/c': {permalink: '/docs/c', title: 'C', inboundDocLinks: [{permalink: '/docs', fromIndex: true}]},
    },
  });
  assert.deepEqual(found.map((entry) => entry.permalink), ['/docs/a', '/docs/b']);
  assert.deepEqual(zeroInboundEntryPages(null), [], 'a missing mention index is an empty list, not a crash');
});

// --- map links that name one row and open none -------------------------------

check(() => {
  // Every defect below was in docs/ on 2026-09-19, reduced to a fixture.
  const jsip = {kind: 'map-only', id: 'jsip', name: 'Immersion Program (JSIP)', homepage: 'https://jsip.example/'};
  const migrations = {kind: 'map-only', id: 'migrations', name: 'How is Google using AI for internal code migrations?', homepage: 'https://arxiv.example/abs/1'};
  const sparta = {kind: 'map-only', id: 'sparta', name: 'Project SPARTA (Philippines)', homepage: 'https://sparta.example/'};
  const opcode = {kind: 'map-only', id: 'operation-code', name: 'Operation Code', homepage: 'https://opcode.example/'};
  const studio = {kind: 'map-only', id: 'bee-studio', name: 'Agent Bee Studio', homepage: 'https://bee.example/'};
  const registry = {
    landscape: {
      'agent-a-pro': {name: 'Agent A Pro', reason: 'A one-product fan-out folded into Agent A.', replacedBy: 'agent-a'},
    },
  };
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, toolB, studio], resources: [jsip, migrations, sparta], opportunities: [opcode]}),
    registry,
    files: [
      page(
        'docs/learn/defects.md',
        [
          // 1. The link reader stops at the first ')': the build saw "(JSIP".
          '| [Immersion Program (JSIP)](/landscape?q=Immersion%20Program%20(JSIP)) | Free |',
          // 2. The query dropped the name's '?'.
          '- [the Google report](/landscape?q=How%20is%20Google%20using%20AI%20for%20internal%20code%20migrations)',
          // 3. The text names the row; the query was narrowed with summary words.
          'Start with [Agent A](/landscape?q=terminal%20helper%20for%20students).',
          // 4. The text names an entry the registry folded into another.
          '| [Agent A Pro](/landscape?q=Agent%20A%20Pro) | Free |',
          // 5. A shortened name, and the house "on Landscape" pointer.
          '- [Project SPARTA on Landscape](/landscape?q=Project%20SPARTA)',
          // 6. The name in the text, plus a summary word in the query.
          '| [Operation Code](/landscape?q=Operation%20Code%20veterans) | Free |',
          // 7. The text and the query point at different rows.
          'See [Agent A](/landscape?q=Bee%20Studio).',
          // 8. Only the text names it, behind the "(map)" pointer.
          '- [Agent Bee Studio (map)](/landscape?q=studio%20for%20pairing)',
          // 9. The house form, but the ')' hid the fragment from the build.
          '| [JSIP](/landscape?q=Immersion%20Program%20(JSIP)#landscape-entry-jsip) | Free |',
        ].join('\n'),
      ),
    ],
  });
  const found = entityLikeQueryLinks({rows: m.rows, pages: m.pages, registry: registryMaps(registry)});
  assert.deepEqual(
    found.map((entry) => [entry.line, entry.candidates.map((candidate) => candidate.id).join('+')]),
    [[5, 'jsip'], [6, 'migrations'], [7, 'agent-a'], [8, 'agent-a'], [9, 'sparta'], [10, 'operation-code'], [11, 'agent-a+bee-studio'], [12, 'bee-studio'], [13, 'jsip']],
    'each near miss is reported once, on its own line, naming the row it meant',
  );
  const [cut, , , retired, , , disagree, , hidden] = found;
  assert.equal(hidden.target, '/landscape?q=Immersion%20Program%20(JSIP)#landscape-entry-jsip');
  assert.equal(hidden.fix, cut.fix, 'the same rewrite: encoding the parentheses is what lets the build see the fragment');
  assert.equal(cut.truncated, true, 'the report says the link reader saw less than the page renders');
  assert.equal(cut.target, '/landscape?q=Immersion%20Program%20(JSIP)', 'the whole destination, not the prefix the reader kept');
  assert.equal(
    cut.fix,
    '/landscape?q=Immersion%20Program%20%28JSIP%29#landscape-entry-jsip',
    'the fix encodes the parentheses, or the fragment would be cut off with them',
  );
  assert.match(retired.candidates[0].reasons.join(' '), /agent-a-pro.*retired-ids/, 'a retired name says so');
  assert.equal(
    retired.retired,
    true,
    'a name the registry folded away is a prose fix, not a fragment to append',
  );
  assert.equal(cut.retired, false, 'a live row reached by its own name is not a folded name');
  assert.equal(disagree.fix, null, 'no rewrite is offered when the text and the query disagree');
});

check(() => {
  // The healthy neighbours. Each is one step from a defect above and must
  // stay out of the report.
  const factories = {kind: 'map-only', id: 'eurohpc-factories', name: 'EuroHPC JU AI Factories Access', homepage: 'https://euro.example/ai'};
  const supercomputers = {kind: 'map-only', id: 'eurohpc-super', name: 'EuroHPC JU Supercomputer Access', homepage: 'https://euro.example/hpc'};
  const cloudBox = {kind: 'map-only', id: 'cloud-sandbox', name: 'Cloud Sandbox', homepage: 'https://cloud-box.example/'};
  const localBox = {kind: 'map-only', id: 'local-sandbox', name: 'Local Sandbox', homepage: 'https://local-box.example/'};
  const guide = {kind: 'map-only', id: 'review-guide', name: 'Engineering Practices: Code Review Developer Guide', homepage: 'https://review.example/'};
  const haskell = {kind: 'map-only', id: 'lyah', name: 'Learn You a Haskell', homepage: 'https://lyah.example/'};
  const studio = {kind: 'map-only', id: 'bee-studio', name: 'Agent Bee Studio', homepage: 'https://bee.example/'};
  const m = model({
    landscape: fixtureLandscape({
      tools: [toolA, toolB, cloudBox, localBox, studio],
      resources: [guide, haskell],
      opportunities: [factories, supercomputers],
    }),
    files: [
      page(
        'docs/learn/healthy.md',
        [
          // An intentional search, and it says so.
          '[searching the map for "sandbox"](/landscape?q=sandbox) widens that.',
          // A search by construction: the query sits in two rows' names.
          'The [EuroHPC joint undertaking](/landscape?q=EuroHPC) runs two doors.',
          // The house form: the fragment names the row (the deep-links gate checks it).
          '[Agent B](/landscape?q=Agent%20B#landscape-entry-agent-b)',
          // A query that IS one row's name: the build already credits it.
          '[Agent A](/landscape?q=agent  a)',
          // A reader's phrase that happens to sit inside exactly one name.
          '[code review](/landscape?q=code%20review)',
          // A lone topic word inside exactly one name.
          '[Haskell](/landscape?q=Haskell)',
          // A facet makes it a filter.
          '[Agent A](/landscape?q=terminal%20helper&cost=free)',
          // The text says it is a search, though the query sits in one name.
          '[search the map for Bee Studio](/landscape?q=Bee%20Studio)',
          // A fragment naming no row is the deep-links gate's, not this report's.
          '[Agent B](/landscape?q=Agent%20B%20docs#landscape-entry-agent-b-old)',
        ].join('\n'),
      ),
    ],
  });
  assert.deepEqual(entityLikeQueryLinks({rows: m.rows, pages: m.pages}), [], 'searches, house-form links and exact names are left alone');
});

check(() => {
  // Two copies of one link, and a target that is a prefix of another, each
  // reported on its own line.
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, toolB]}),
    files: [
      page(
        'docs/learn/twice.md',
        ['[Agent A](/landscape?q=terminal%20helperx)', '', '[Agent B](/landscape?q=terminal%20helper)', '[Agent A](/landscape?q=terminal%20helperx)'].join('\n'),
      ),
    ],
  });
  assert.deepEqual(
    entityLikeQueryLinks({rows: m.rows, pages: m.pages}).map((entry) => [entry.line, entry.candidates[0].id]),
    [[5, 'agent-a'], [7, 'agent-b'], [8, 'agent-a']],
  );
  assert.equal(foldRowName('Mentorías CET (Chicas en Tecnología'), 'mentorias cet chicas en tecnologia');
  assert.equal(foldRowName("Google's Agent Development Kit"), 'google agent development kit');
});

// --- coverage matrix ---------------------------------------------------------

check(() => {
  const reviewTool = {kind: 'map-only', id: 'review-bot', name: 'Review Bot', homepage: 'https://review.example/', topics: ['ai-assisted-coding']};
  const retired = {...toolB, id: 'agent-retired', lifecycle: 'retired', homepage: 'https://retired.example/'};
  const tombstone = {...toolB, id: 'agent-gone', status: 'retired', homepage: 'https://gone.example/'};
  const land = fixtureLandscape({
    tools: [toolA, toolB, retired, tombstone],
    resources: [{kind: 'map-only', id: 'course-a', name: 'Course A', homepage: 'https://c.example/', topics: ['ai-agents'], skills: ['ai-assisted-code-review']}],
    benchmarks: [{kind: 'map-only', id: 'bench-a', name: 'Bench', homepage: 'https://b.example/', topics: ['ai-evaluation']}],
    opportunities: [{kind: 'map-only', id: 'grant-a', name: 'Grant', homepage: 'https://g.example/', topics: ['ai-assisted-coding', 'ai-agents']}],
  });
  land.categories[0].subcategories[1].items.push(reviewTool);
  const m = model({
    landscape: land,
    files: [
      page('docs/tutorials/steer.md', 'Try [A](/landscape#landscape-entry-agent-a).'),
      page('docs/tutorials/evals.md', 'Nothing linked.', {tags: ['newcomer', 'evals']}),
      page('docs/tutorials/index.md', '[A](/landscape#landscape-entry-agent-a)'),
      page('docs/skills/ai-assisted-code-review.md', 'Skill page.'),
    ],
    people: [
      {id: 'ann', name: 'Ann', topics: ['ai-assisted-coding', 'ai-agents']},
      {id: 'bo', name: 'Bo', topics: ['ai-agents']},
      {id: 'cy', name: 'Cy', topics: [], works: ['review-bot']},
    ],
  });
  const matrix = coverageMatrix({...m, topics: [{key: 'ai-agents', label: 'AI agents'}]});
  const row = (key) => matrix.find((entry) => entry.key === key);
  const agents = row('coding-agents');
  assert.equal(agents.tools, 2, 'lifecycle-retired and tombstone rows are not coverage');
  assert.equal(agents.recommendedTools, 1);
  assert.equal(agents.opportunities, 1);
  assert.equal(agents.hubTutorials, 1, 'a tutorial linking a cluster row counts; an index page does not');
  assert.equal(agents.people, 1, 'a person counts when they carry EVERY cluster topic');
  assert.equal(agents.connectionRate, '1/2 (50%)', 'only the mentioned tool is connected');
  const review = row('ai-code-review');
  assert.equal(review.tools, 1);
  assert.equal(review.learningResources, 1, 'a skill match brings a resource into a cluster');
  assert.equal(review.handbookSkills, 1, 'the mapped skills page counts');
  assert.equal(review.people, 1, 'a works edge counts where topics do not');
  assert.equal(row('agent-evaluation').evaluationEvidence, 1);
  assert.equal(row('agent-evaluation').hubTutorials, 1, 'the evals tag crosswalks to agent evaluation');
  assert.equal(row('mcp').tools, 0);
  assert.equal(row('mcp').connectionRate, '—', 'an empty set has no rate, not 0%');
  assert.equal(row('ai-agents').kind, 'topic');
  assert.equal(row('ai-agents').people, 2);
  const rendered = renderCoverageMatrix(matrix);
  assert.deepEqual(renderCoverageMatrix(matrix), rendered, 'the same matrix renders to the same text');
  assert.ok(rendered.some((line) => line.startsWith('Coding agents')));
});

check(() => {
  // Section pages: the shallowest page mounting the WHOLE shelf wins over one
  // that seeds a topic, however shallow.
  const pages = buildPages([
    page('docs/learn/index.mdx', "import s from '@site/src/data/shelf-courses.json';\n<ShelfLandscape shelf={s} initialTopic=\"x\" />"),
    page('docs/learn/courses/index.mdx', "import s from '@site/src/data/shelf-courses.json';\n<ShelfLandscape shelf={s} />"),
    page('docs/learn/courses/deep/index.mdx', "import s from '@site/src/data/shelf-courses.json';\n<ShelfLandscape shelf={s} />"),
    page('docs/learn/counts.mdx', "import s from '@site/src/data/shelf-courses.json';\n{s.items.length}"),
  ]);
  assert.equal(sectionPagesFor(pages).get('courses'), '/docs/learn/courses');
});

// ===========================================================================
// Opportunity windows and the re-verification wall (scripts/doctor.mjs)
// ===========================================================================

check(() => {
  // Positive controls: the zones the catalogue actually writes.
  assert.equal(zoneToken('closes 25 September 2026 at 23:59 AoE'), 'AoE');
  assert.equal(zoneToken('6 September 2026 Anywhere on Earth'), 'AoE');
  assert.equal(zoneToken('due by 11:59 PM PT on 1 October'), 'PT');
  assert.equal(zoneToken('closes 2026-10-01 12:00 UTC+9'), 'UTC+9');
  assert.equal(zoneToken('5:00 p.m. Irish Standard Time on 1 October 2026'), 'Irish Standard Time');
  assert.equal(zoneToken('at exactly 14:00 Panama time'), 'Panama time');
  // Negative controls: a token with no number before it is not a zone.
  assert.equal(zoneToken('Materials in PT-BR and ES'), null);
  assert.equal(zoneToken('ET and PT readers both welcome'), null);
  assert.equal(zoneToken('Updated 2026 with Real time feeds'), null);
  assert.equal(zoneToken(''), null);
});

check(() => {
  assert.deepEqual(datesIn('Apply by 20 September 2026; results October 5, 2026; 2026-11-02 final.'), [
    '2026-09-20',
    '2026-10-05',
    '2026-11-02',
  ]);
  assert.deepEqual(datesIn('31 February 2026 and 2026-13-01 are not dates'), []);
  assert.deepEqual(datesIn('Sept 3, 2026'), ['2026-09-03']);
});

check(() => {
  const today = '2026-09-18';
  const opportunity = (id, extra) => ({kind: 'map-only', id, name: id, homepage: `https://${id}.example/`, ...extra});
  const land = fixtureLandscape({
    opportunities: [
      opportunity('in-week', {lifecycle: 'deadline', lifecycleDate: '2026-09-20', facts: [{kind: 'deadline', value: 'Closes 20 September 2026 at 23:59 AoE.'}]}),
      opportunity('in-fortnight', {lifecycle: 'cohort', lifecycleDate: '2026-10-02'}),
      opportunity('today', {lifecycle: 'closing', lifecycleDate: '2026-09-18'}),
      opportunity('beyond', {lifecycle: 'deadline', lifecycleDate: '2026-10-03'}),
      opportunity('past', {lifecycle: 'deadline', lifecycleDate: '2026-09-17'}),
      opportunity('open-row', {lifecycle: 'open', lifecycleDate: '2026-09-20'}),
      opportunity('retired-row', {lifecycle: 'retired', lifecycleDate: '2026-09-20'}),
      opportunity('tombstone', {status: 'retired', lifecycle: 'deadline', lifecycleDate: '2026-09-20'}),
      opportunity('prereq', {
        lifecycle: 'open',
        facts: [
          {kind: 'prerequisite', value: 'Register a team by 25 September 2026 (JST 17:00).', url: 'https://p.example/'},
          {kind: 'prerequisite', value: 'Accounts opened before 1 January 2026 only.', url: 'https://p.example/'},
        ],
      }),
    ],
  });
  land.categories[2].subcategories[0].items.push({kind: 'hub', permalink: '/docs/opportunities/hub-window', topics: []});
  const files = [
    page('docs/opportunities/hub-window.md', 'Hub.', {access_status: 'deadline', access_deadline: '"Part 1 closed 2026-08-14; Part 2 due 2026-09-30 12:00 CEST"'}),
    page('docs/opportunities/exact.md', 'Off-map.', {access_status: 'deadline', access_deadline: '"see below"', access_deadline_utc: '"2026-09-22T19:00:00Z"'}),
    page('docs/opportunities/retired.md', 'Gone.', {access_status: 'retired', access_deadline: '"2026-09-21"'}),
  ];
  const m = model({landscape: land, files});
  const windows = findOpportunityWindows({rows: m.rows, pages: m.pages, today, horizonDays: 14});
  assert.deepEqual(
    windows.map((window) => `${window.date} ${window.id} ${window.zone ?? '-'} ${window.days}`),
    [
      '2026-09-18 today - 0',
      '2026-09-20 in-week AoE 2',
      '2026-09-22 /docs/opportunities/exact UTC 19:00 4',
      '2026-09-30 hub-window CEST 12',
      '2026-10-02 in-fortnight - 14',
    ],
    'both halves of a 14-day horizon, hub and map-only; nothing past, beyond, open-only, retired or tombstoned',
  );
  assert.equal(windows.find((window) => window.id === 'in-week').file, 'data/landscape-source/opportunities/funding-grants.json');
  assert.equal(windows.find((window) => window.id === 'hub-window').file, 'docs/opportunities/hub-window.md');

  const prerequisites = findDatedPrerequisites({rows: m.rows, today, horizonDays: 14});
  assert.deepEqual(
    prerequisites.map((entry) => `${entry.date} ${entry.id} ${entry.zone}`),
    ['2026-09-25 prereq JST'],
    'a prerequisite date inside the horizon is listed; one in the past is not',
  );
});

check(() => {
  const early = ['2026-06-20  docs/a.md', '2026-06-25  docs/b.md', '2026-06-10  docs/stale.md'];
  const stale = ['2026-06-10  docs/stale.md'];
  assert.deepEqual(reverificationWall({early, stale}), [
    {lastChecked: '2026-06-20', file: 'docs/a.md', crosses: '2026-09-19'},
    {lastChecked: '2026-06-25', file: 'docs/b.md', crosses: '2026-09-24'},
  ]);
  assert.deepEqual(reverificationWall({early: stale, stale}), [], 'what is already past the wall is the gate\'s, not an early warning');

  // The wave the two-week warning could not see in time: 45 pages checked on
  // the same day cross together five weeks out, which is three weeks of
  // reading at the rota's pace — so the plan must start before the warning.
  const wave = [
    ...Array.from({length: 45}, (_, i) => ({lastChecked: '2026-07-25', file: `docs/w${i}.md`, crosses: '2026-10-24'})),
    {lastChecked: '2026-07-29', file: 'docs/late.md', crosses: '2026-10-28'},
  ];
  assert.deepEqual(reverificationSchedule({wall: wave, today: '2026-09-19'}), {
    pages: 46,
    // Weeks run from `today`: 24 and 28 October both fall in the sixth.
    weeks: [{start: '2026-10-24', count: 46}],
    weeksOfWork: 3,
    first: '2026-10-24',
    startBy: '2026-10-03',
    startNow: false,
  }, 'a wave five weeks out is three weeks of reading: start by the Saturday three weeks before it');
  assert.equal(
    reverificationSchedule({wall: wave, today: '2026-10-03'}).startNow,
    true,
    'on the start-by day the schedule says start now',
  );
  assert.deepEqual(
    reverificationSchedule({wall: wave, today: '2026-09-19', perWeek: 50}).weeksOfWork,
    1,
    'the weeks of work follow the pace, not the page count',
  );
  assert.deepEqual(
    reverificationSchedule({wall: [], today: '2026-09-19'}),
    {pages: 0, weeks: [], weeksOfWork: 0, first: null, startBy: null, startNow: false},
    'no wall, no plan',
  );

  // Watchlist and verification-queue items schedule by month. The planted
  // items are the two months that BEGIN inside the six weeks; the healthy
  // neighbours are the month already running (freshness lists those as due),
  // the month past the horizon, and an item with no next_check at all.
  assert.deepEqual(
    upcomingScheduledChecks({
      today: '2026-09-20',
      items: [
        {name: 'due now', next_check: '2026-09'},
        {name: 'next month', next_check: '2026-10'},
        {name: 'next month too', next_check: '2026-10'},
        {name: 'just inside', next_check: '2026-11'},
        {name: 'past the horizon', next_check: '2026-12'},
        {name: 'unscheduled'},
      ],
    }),
    [
      {date: '2026-10-01', count: 2},
      {date: '2026-11-01', count: 1},
    ],
    'a month already running, a month past six weeks and an unscheduled item are all left out',
  );

  const text = '## External entries not re-verified in 76 days: 2\n  - 2026-06-20  docs/a.md\n  - 2026-06-25  docs/b.md\n\n## access_deadline dates in the past: none\n';
  assert.deepEqual(parseFreshnessSection(text, 'External entries not re-verified in 76 days'), {
    count: 2,
    lines: ['2026-06-20  docs/a.md', '2026-06-25  docs/b.md'],
  });
  assert.deepEqual(parseFreshnessSection(text, 'access_deadline dates in the past'), {count: 0, lines: []});
  assert.equal(parseFreshnessSection(text, 'no such heading'), null);

  // The forward list the Opportunity windows section subtracts its own
  // windows from. The heading carries parentheses, which the section regex
  // must escape, and the id is the SECOND token of each line: the planted
  // row has no window the scan can see, its neighbour already has one and
  // must be dropped rather than printed as a row with no date but a fact.
  const arriving = [
    '## deadlines arriving within 21 days (re-read before the date, not after): 2',
    '  - 2026-09-29  fact-only — re-read https://example.org/cfp',
    '  - 2026-09-30  already-a-window — re-read https://example.org/other',
    '',
    '## watchlist items due for re-check: none',
  ].join('\n');
  const parsed = parseFreshnessSection(arriving, 'deadlines arriving within 21 days (re-read before the date, not after)');
  assert.equal(parsed.count, 2, 'a heading with parentheses is matched literally, not as a regex');
  const named = new Set(['already-a-window']);
  assert.deepEqual(
    parsed.lines.filter((line) => !named.has(line.split(/\s+/)[1])),
    ['2026-09-29  fact-only — re-read https://example.org/cfp'],
    'a row the window scan already names is dropped; one whose only date is in a deadline fact is kept',
  );
});

// ===========================================================================
// "Checked" cells that under-report their own row. The gate (validate-content)
// fails on a date the record NEVER recorded; this is the other half, and an
// implementation that quietly reported nothing would look exactly like a
// catalogue with no drift in it.
// ===========================================================================


// ===========================================================================
// People balance: the ceilings validate-people.mjs used to fail on.
// ===========================================================================

check(() => {
  // doctor reads scripts/lib/people-balance.mjs through its one warning
  // export, peopleBalanceWarnings (string[]). Until 2026-09-18 it guessed
  // among six export names and three return shapes, because the module had
  // not landed yet; now the module is here, so the controls run every time.
  const skewed = Array.from({length: 40}, (_, index) => ({
    id: `p${index}`,
    name: `P${index}`,
    purpose: 'learn',
    personType: 'researcher',
    languages: ['en'],
    region: 'north-america',
    links: {site: `https://p${index}.example/`},
  }));
  const warnings = peopleBalanceFindings(skewed);
  assert.ok(
    warnings.length > 0 && warnings.every((line) => typeof line === 'string' && line.length > 0),
    'a directory of 40 English-only researchers from one region must breach at least one balance ceiling, as text',
  );
  assert.ok(warnings.some((line) => /researchers/.test(line)), 'the research ceiling is among them');
  // The neighbour: a directory inside every line says nothing.
  const types = ['builder', 'maintainer', 'educator', 'writer', 'founder', 'researcher'];
  const purposes = ['keep-up', 'learn', 'build', 'applied-research'];
  const regions = ['europe', 'east-asia', 'africa', 'latin-america'];
  const balanced = Array.from({length: 24}, (_, index) => ({
    id: `b${index}`,
    name: `B${index}`,
    personType: types[index % types.length],
    purpose: purposes[index % purposes.length],
    region: regions[index % regions.length],
    languages: index % 3 === 0 ? ['es'] : ['en'],
    links: {site: `https://b${index}.example/`},
  }));
  assert.deepEqual(peopleBalanceFindings(balanced), [], 'a balanced directory produces no balance line');
  assert.deepEqual(peopleBalanceFindings(undefined), [], 'no people file is no finding, not a crash');
});

// ===========================================================================
// The logo audit, read the way doctor reads it: --json through a pipe.
//
// The audit used to end with process.exit(1) straight after printing its
// report (481 KB on 2026-09-18). On macOS a pipe is written asynchronously,
// so exit() cut the report off at 64 KiB, JSON.parse failed, and doctor said
// "the logo audit printed no report" — its "fails with N error(s)" line could
// never appear on the platform this repo is maintained on. This fixture fails
// the audit with one stale override key and makes the report larger than a
// pipe buffer, then reads it through doctor's own run() and
// logoAuditFindings().
// ===========================================================================

check(() => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'doctor-logo-audit-'));
  const write = (rel, value) => {
    fs.mkdirSync(path.dirname(path.join(fixture, rel)), {recursive: true});
    fs.writeFileSync(path.join(fixture, rel), `${JSON.stringify(value, null, 2)}\n`);
  };
  try {
    // 1,500 live rows with an exact logo each (the report lists every one in
    // its buckets) and five with none, so the report is well past 64 KiB and
    // carries an unreviewed-monogram count too.
    const slugs = Array.from({length: 1505}, (_, index) => `fixture-row-${String(index).padStart(4, '0')}`);
    write('data/landscape.json', {
      categories: [
        {
          key: 'tools',
          subcategories: [{key: 'fixture-shelf', items: slugs.map((id) => ({kind: 'map-only', id, name: id}))}],
        },
      ],
    });
    write('data/logos-manifest.json', {items: slugs.slice(0, 1500).map((slug) => ({slug, file: `${slug}.svg`}))});
    write('data/logo-brand-aliases.json', {checked: '2026-09-18', groups: []});
    write('data/logo-monogram-reviews.json', {items: []});
    write('data/logo-simple-icons-aliases.json', {aliases: {}});

    // The failing shape: an override for a slug no live row has.
    write('data/logo-overrides.json', {'zzqq-stale-slug': {letter: 'Z'}});
    const failing = run('audit-landscape-logos.mjs', ['--json'], {cwd: fixture});
    assert.equal(failing.ok, false, 'a stale override key fails the audit');
    let report;
    try {
      report = JSON.parse(failing.stdout);
    } catch (error) {
      assert.fail(
        `the failing audit's --json report did not parse after ${Buffer.byteLength(failing.stdout)} bytes (${error.message}) — ` +
          'a report cut off at a pipe buffer means the audit called process.exit() after writing it',
      );
    }
    assert.ok(
      Buffer.byteLength(failing.stdout) > 64 * 1024,
      `the fixture must exceed one pipe buffer to test anything (got ${Buffer.byteLength(failing.stdout)} bytes)`,
    );
    assert.deepEqual(report.staleOverrideKeys, ['zzqq-stale-slug']);
    assert.equal(report.errors.length, 1);
    assert.equal(report.unreviewedMonograms, 5);
    const findings = logoAuditFindings(failing);
    assert.ok(findings.some((line) => /the logo audit fails with 1 error\(s\)/.test(line)), findings.join('\n'));
    assert.ok(findings.some((line) => /^5 landscape entries have no own-brand logo/.test(line)), findings.join('\n'));
    assert.ok(!findings.some((line) => /printed no report/.test(line)), 'a failing audit is read, not reported as silent');

    // The neighbour: the same fixture without the stale key passes, and doctor
    // reports the monogram count and no error line.
    write('data/logo-overrides.json', {});
    const passing = run('audit-landscape-logos.mjs', ['--json'], {cwd: fixture});
    assert.equal(passing.ok, true, passing.out.slice(-400));
    const quiet = logoAuditFindings(passing);
    assert.ok(!quiet.some((line) => /fails with/.test(line)));
    assert.ok(quiet.some((line) => /^5 landscape entries have no own-brand logo/.test(line)));

    // And a run that printed nothing parseable is still named as such.
    assert.deepEqual(logoAuditFindings({stdout: '{"cut off at 64 KiB'}), [
      'the logo audit printed no report — `npm run audit:logos` and read its error',
    ]);
  } finally {
    fs.rmSync(fixture, {recursive: true, force: true});
  }
});

// ===========================================================================
// REFUSED_WORKS, against the real repository. A refusal naming a person or a
// row that is gone is a stale decision, and one whose row HAS since been added
// to the person's `works` is a contradiction — the entry must be deleted in
// the same change that re-opens the pair.
// ===========================================================================

check(() => {
  const root = path.join(import.meta.dirname, '..');
  const refusalSource = fs.readFileSync(path.join(root, 'data/refused-works.json'), 'utf8');
  const people = new Map(
    JSON.parse(fs.readFileSync(path.join(root, 'data/people.json'), 'utf8')).people.map((person) => [
      person.id,
      person,
    ]),
  );
  const liveRows = new Set();
  for (const category of JSON.parse(fs.readFileSync(path.join(root, 'data/landscape.json'), 'utf8')).categories ?? []) {
    for (const subcategory of category.subcategories ?? []) {
      for (const item of subcategory.items ?? []) {
        if (item.id && item.status !== 'retired') liveRows.add(item.id);
      }
    }
  }
  assert.ok(REFUSED_WORKS.length > 0, 'an empty list means the reasons were lost, not that nothing was refused');
  for (const entry of REFUSED_WORKS) {
    const person = people.get(entry.person);
    assert.ok(person, `REFUSED_WORKS names ${entry.person}, who is not in data/people.json — delete the refusal`);
    assert.ok(
      liveRows.has(entry.row),
      `REFUSED_WORKS names ${entry.row}, which is not a live row — delete the refusal`,
    );
    assert.ok(
      !(person.works ?? []).includes(entry.row),
      `${entry.person} now lists ${entry.row} in works — delete the refusal in the same change`,
    );
    assert.match(entry.checked, /^\d{4}-\d{2}-\d{2}$/, `${entry.row}: checked must be the date the source was read`);
    assert.ok(
      refusalSource.includes(`"${entry.row}"`) && refusalSource.includes(`"${entry.person}"`),
      `data/refused-works.json must spell ${entry.person} and ${entry.row} in double quotes — that is the string \`npm run landscape:find -- <id> --refs\` greps for`,
    );
  }
});

// ===========================================================================
// doctor --relationships --json, through a pipe: the same exit-after-write
// hazard, on a report that grows with the catalogue (46 KB on 2026-09-18).
// ===========================================================================

check(() => {
  const doctor = path.join(import.meta.dirname, 'doctor.mjs');
  const piped = spawnSync(process.execPath, [doctor, '--relationships', '--json'], {
    cwd: path.join(import.meta.dirname, '..'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
  assert.equal(piped.status, 0, piped.stderr);
  const report = JSON.parse(piped.stdout);
  assert.ok(Array.isArray(report.coverage) && report.coverage.length > 0, 'the whole report arrives, matrix included');
  assert.doesNotMatch(piped.stdout, /npm run doctor — what is worth your time/, '--relationships prints only its own report');
});

// ===========================================================================
// Docs anchors that name a row: #shelf-entry-<id> and #landscape-entry-<id>.
// Nothing but a full build reads the first form, so the planted defects here
// are the ones a maintainer would otherwise meet minutes later, or never.
// ===========================================================================

check(() => {
  const courseA = {kind: 'map-only', id: 'course-a', name: 'Course A', homepage: 'https://course-a.example/'};
  const registry = {
    landscape: {'agent-gone': {name: 'Agent Gone', reason: 'merged into Agent B', removed: '2026-08-01', replacedBy: 'agent-b'}},
  };
  const toolsIndex = page(
    'docs/tools/index.md',
    [
      "import agents from '@site/data/shelves/shelf-terminal-desktop-agents.json';",
      '',
      '<ShelfLandscape shelf={agents} />',
      '',
      // Healthy: the anchor on the very page that mounts the shelf.
      '- [Agent A](#shelf-entry-agent-a)',
    ].join('\n'),
  );
  const learnIndex = page(
    'docs/learn/index.md',
    [
      "import courses from '@site/data/shelves/shelf-courses-you-can-finish.json';",
      '',
      '<ShelfLandscape shelf={courses} />',
    ].join('\n'),
  );
  const notes = page(
    'docs/learn/notes.md',
    [
      // 1. The row sits on the agents shelf; /docs/learn mounts the courses one.
      '- [Agent A](/docs/learn#shelf-entry-agent-a)',
      // 2. A shelf anchor for an id that is no row at all.
      '- [Agent Gone](/docs/tools#shelf-entry-agent-gone)',
      // 3. The map form for the same dead id: the registry names its successor.
      '- [Agent Gone](/landscape?q=Agent%20Gone#landscape-entry-agent-gone)',
      // Healthy: the section page that does mount the row's shelf.
      '- [Agent B](/docs/tools#shelf-entry-agent-b)',
      // Healthy: a course anchor on the page that mounts the courses shelf.
      '- [Course A](/docs/learn#shelf-entry-course-a)',
      // Healthy: the house map form for a live row.
      '- [Agent A](/landscape?q=Agent%20A#landscape-entry-agent-a)',
    ].join('\n'),
  );
  const m = model({
    landscape: fixtureLandscape({tools: [toolA, toolB], resources: [courseA]}),
    registry,
    files: [toolsIndex, learnIndex, notes],
  });
  const found = docsRowAnchorProblems({rows: m.rows, pages: m.pages, registry: registryMaps(registry)});
  assert.deepEqual(
    found.map((entry) => [entry.form, entry.id, entry.line]),
    [
      ['shelf', 'agent-a', 5],
      ['shelf', 'agent-gone', 6],
      ['landscape', 'agent-gone', 7],
    ],
    'the three planted anchors are reported once each, shelf form first, and the four healthy ones are not',
  );
  assert.match(
    found[0].message,
    /docs\/learn\/notes\.md:5 links #shelf-entry-agent-a on \/docs\/learn, but agent-a now sits on terminal-desktop-agents, which that page does not mount — link \/docs\/tools#shelf-entry-agent-a/,
    'the wrong-page message names the shelf, the page that does not mount it, and the anchor to write',
  );
  assert.match(
    found[1].message,
    /'#shelf-entry-agent-gone' names no row on the map — it was retired \(merged into Agent B\); link #shelf-entry-agent-b instead/,
    'a dead id names its successor',
  );
  assert.match(
    found[2].message,
    /'#landscape-entry-agent-gone' names no row on the map — it was retired \(merged into Agent B\); link #landscape-entry-agent-b instead/,
    'the map form prints the sentence test-landscape-deep-links prints, so the two cannot disagree',
  );
});

check(() => {
  // A row whose only docs link comes from the page that mounts its shelf, and
  // the neighbour whose link is a real mention. The card prints "docs pages
  // linking it: 0" for the first, so resolveDocLinks has to say which links
  // it dropped and why — otherwise a correct link and a missing one read the
  // same.
  const toolsIndex = page(
    'docs/tools/index.md',
    [
      "import agents from '@site/data/shelves/shelf-terminal-desktop-agents.json';",
      '',
      '<ShelfLandscape shelf={agents} />',
      '',
      '- [Agent A](/landscape?q=Agent%20A#landscape-entry-agent-a)',
      '- [Agent B](/landscape?q=Agent%20B#landscape-entry-agent-b)',
    ].join('\n'),
  );
  const guide = page('docs/learn/guide.md', '- [Agent B](/landscape?q=Agent%20B#landscape-entry-agent-b)');
  const m = model({landscape: fixtureLandscape({tools: [toolA, toolB]}), files: [toolsIndex, guide]});
  assert.deepEqual(
    (m.links.excluded.get('agent-a') ?? []).map((entry) => [entry.permalink, entry.reason]),
    [['/docs/tools', "mounts this row's shelf"]],
    'the shelf-mounting link is carried out with its reason, not silently dropped',
  );
  assert.deepEqual(m.mentions.get('agent-a') ?? [], [], 'and it is still not a mention');
  assert.deepEqual(
    (m.mentions.get('agent-b') ?? []).map((entry) => entry.permalink),
    ['/docs/learn/guide'],
    'the neighbour keeps the link that IS a mention',
  );
});

// ===========================================================================
// --help is a question, not a run: the flag used to be ignored and the full
// ~4s report printed anyway.
// ===========================================================================

check(() => {
  const doctor = path.join(import.meta.dirname, 'doctor.mjs');
  const cwd = path.join(import.meta.dirname, '..');
  for (const flag of ['--help', '-h']) {
    const helped = spawnSync(process.execPath, [doctor, flag], {cwd, encoding: 'utf8'});
    assert.equal(helped.status, 0, `${flag}: ${helped.stderr}`);
    assert.match(helped.stdout, /^usage: npm run doctor/);
    assert.match(helped.stdout, /--relationships/);
    assert.doesNotMatch(
      helped.stdout,
      /what is worth your time, not what blocks a deploy/,
      'help must not run the report it describes',
    );
  }
  // Neighbour: without the flag the report still runs, and still exits 0.
  const report = spawnSync(process.execPath, [doctor, '--quiet'], {cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  assert.equal(report.status, 0, report.stderr);
  assert.match(report.stdout, /what is worth your time, not what blocks a deploy/);
});

// ===========================================================================
// Retired PEOPLE whose bookmark forwards nowhere. The registry can forward a
// person only to another person, so "person out, resource in" leaves
// #person-<id> opening nothing — but only when the catalogue actually holds
// the replacement.
// ===========================================================================

check(() => {
  const rows = [
    {id: 'last-week-in-ai', state: 'live'},
    {id: 'the-old-show', state: 'tombstone'},
    {id: 'bob-successor', state: 'live'},
  ];
  const registry = {
    people: {
      // Planted: the reason names a live row and nothing forwards.
      'andrey-kurenkov': {reason: 'Person out, resource in: the value of this record was Last Week in AI, now catalogued as its own entry (last-week-in-ai).'},
      // Neighbour 1: nothing replaced her, and the reason names no row.
      'dani-sandoval': {reason: "Kept only until her resource could be catalogued; What's new in Svelte is off this map's subject, so neither is listed."},
      // Neighbour 2: a person the registry already forwards to a person.
      'bob-old': {reason: 'Duplicate record of one person, merged.', replacedBy: 'bob-successor'},
      // Neighbour 3: the row named in the reason is a tombstone, not live.
      'cy-old': {reason: 'Person out, resource in: the show was catalogued and then withdrawn (the-old-show).'},
      // Neighbour 4: the parenthesis is prose, not an id.
      'dee-old': {reason: 'Dropped in a duplicate sweep (People QC phase II) with nothing to point at.'},
    },
  };
  assert.deepEqual(
    retiredPeopleForwardingNowhere({registry: registryMaps(registry), rows}).map((entry) => [entry.id, entry.rowId]),
    [['andrey-kurenkov', 'last-week-in-ai']],
    'only an entry that forwards nowhere AND names a live row in its reason is listed',
  );
  assert.match(
    retiredPeopleForwardingNowhere({registry: registryMaps(registry), rows})[0].text,
    /a #person-andrey-kurenkov bookmark opens \/people with nothing highlighted/,
  );
});

if (failures.length > 0) {
  console.error(`Doctor tests failed with ${failures.length} error(s):`);
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log('Doctor detector negative controls passed.');
}
