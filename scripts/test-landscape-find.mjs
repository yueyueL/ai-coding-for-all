import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {
  NON_BLOCKING_PLANES,
  classifyRefPath,
  containsWhole,
  evidenceDateRange,
  formatRegistry,
  nameAliases,
  recordSpan,
  refPatterns,
  refPlane,
  registryBlocksByLine,
  search,
} from './find-landscape.mjs';
import {writeLandscapeSource} from './lib/landscape-source.mjs';
import {buildRows, registryMaps} from './lib/relationship-health.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(projectRoot, 'scripts', 'find-landscape.mjs');

function run(...args) {
  return execFileSync(process.execPath, [script, ...args], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
}

function attempt(...args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
}

// --- the record itself, as JSON ---------------------------------------------

const mapOnly = JSON.parse(run('termux', '--json'));
assert.equal(mapOnly.id, 'termux');
assert.equal(mapOnly.kind, 'map-only');
assert.equal(mapOnly.source, 'data/landscape-source/tools/code-editors-runtimes.json');
assert.ok(Number.isInteger(mapOnly.line) && mapOnly.line > 1);
assert.ok(mapOnly.card?.surfaces?.includes('/landscape?q=Termux#landscape-entry-termux'));

const hub = JSON.parse(run('elements-of-ai', '--json'));
assert.equal(hub.id, 'elements-of-ai');
assert.equal(hub.kind, 'hub');
assert.equal(hub.permalink, '/docs/learn/courses/ai-and-ml/elements-of-ai');
assert.equal(hub.source, 'data/landscape-source/resources/courses-you-can-finish.json');
// A hub row's name is its page title. 277 hub rows carry no `name` in data,
// and the empty-result message used to have to apologise for that.
assert.equal(hub.name, 'Elements of AI');
assert.ok(hub.card.surfaces.includes('/learning#learn-elements-of-ai'), 'a live resource has a /learning surface');

// --- partial hits are never an absence --------------------------------------

// A partial hit must NOT be reported as an absence. This assertion replaced
// one that pinned the old "was not found" headline: an outside contributor
// following the repo's own README ran its worked example, `landscape:find --
// nvidia`, read "was not found", and concluded eight NVIDIA entries did not
// exist. The tool is the documented duplicate check, so its headline decides
// whether somebody adds a second copy of something.
const partial = attempt('elements');
assert.equal(partial.status, 1, 'a partial match is still not an exact record');
assert.match(partial.stderr, /no entry has the exact id/);
assert.doesNotMatch(
  partial.stderr,
  /'elements' was not found/,
  'must not claim absence while listing matches',
);
assert.match(partial.stderr, /elements-of-ai/);
// Live near matches are present under another spelling; the advice says so,
// and says nothing about the registry when nothing there matched.
assert.match(partial.stderr, /Treat the matches as present/);
assert.doesNotMatch(partial.stderr, /Removed on purpose/);

// --- exact names are exact (CONTRACT CHANGE, 2026-09-18) ---------------------

// Until 2026-09-18 only an exact ID exited 0, and "42 Tokyo" — the row's full
// name — exited 1 with the row listed as a near match. Two research sweeps had
// independently reported 42 Tokyo and MITOU Junior as missing, which is why
// names are searched at all. A full name that belongs to exactly one row now
// identifies that row: exit 0, and the card says it matched by name so nobody
// mistakes the name for the id.
const byName = attempt('42', 'Tokyo');
assert.equal(byName.status, 0, byName.stderr);
assert.match(byName.stdout, /^42-tokyo — 42 Tokyo\s+\[matched by name\]/);

// The same holds for a hub page title. Claude Code is a hub row with no `name`
// in data, so before hub titles were read this reported ten near matches and
// never the row itself.
const hubTitle = attempt('claude', 'code');
assert.equal(hubTitle.status, 0, hubTitle.stderr);
assert.match(hubTitle.stdout, /^claude-code — Claude Code\s+\[matched by name\]/);
assert.match(hubTitle.stdout, /kind: hub · page docs\/tools\/terminal-agents\/claude-code\.md/);
assert.match(hubTitle.stdout, /\/docs\/tools\/terminal-agents#shelf-entry-claude-code/);

// A NAME hit still lists the other rows carrying the brand. When names became
// exact hits (2026-09-18) the first version hid them: `github copilot` exited
// 0 showing only the hub card, and the catalogued "GitHub Copilot …" rows —
// the ones a contributor adding another has to read — vanished from the
// repository's documented duplicate check. Exit 0 and the card stay. The
// list is capped (13 Copilot neighbours since the Copilot app row, 2026-10-18,
// so it says "first 12 shown"), so the siblings named here are ones it shows.
const brand = attempt('github', 'copilot');
assert.equal(brand.status, 0, brand.stderr);
assert.match(brand.stdout, /^github-copilot — GitHub Copilot\s+\[matched by name\]/);
assert.match(brand.stdout, /\n {2}also matching: \d+ other rows(?: \(first \d+ shown\))? by id, name, page title or link/);
for (const sibling of ['copilot-cloud-agent', 'evg-github-copilot', 'github-copilot-cli']) {
  assert.match(brand.stdout, new RegExp(`\\n {4}${sibling} — `), `${sibling} must be listed under the card`);
}
const brandJson = JSON.parse(run('github', 'copilot', '--json'));
assert.ok(brandJson.alsoMatching?.includes('copilot-cloud-agent'), '--json carries the neighbours too');
// The neighbouring shape: an exact ID is the canonical identity, and lists none.
const byId = attempt('github-copilot');
assert.equal(byId.status, 0, byId.stderr);
assert.doesNotMatch(byId.stdout, /also matching/);
assert.equal(JSON.parse(run('github-copilot', '--json')).alsoMatching, undefined);

// And a former name the row still carries, which is the repo's convention for
// renames (name keeps "(formerly X)" while readers still search X).
const former = attempt('windsurf');
assert.equal(former.status, 0, former.stderr);
assert.match(former.stdout, /^devin-desktop — Devin Desktop \(formerly Windsurf\)\s+\[matched by former name\]/);

// --- a genuinely empty result says what it does NOT prove --------------------

const empty = attempt('zzz-no-such-entry-zzz');
assert.equal(empty.status, 1);
assert.match(empty.stderr, /matches nothing/);
assert.match(empty.stderr, /NOT proof it is absent/);
// The old caveat blamed title-less hub rows; titles are searched now, so the
// honest caveats are the ones that remain: parent brands, prose, and people.
assert.doesNotMatch(empty.stderr, /hub entries store only a permalink/);
assert.match(empty.stderr, /person: or --people/);

// --- people are a separate namespace -----------------------------------------

const person = attempt('person:simon-willison');
assert.equal(person.status, 0, person.stderr);
assert.match(person.stdout, /^person:simon-willison — Simon Willison/);
assert.match(person.stdout, /works: /);
assert.match(person.stdout, /identity check: /);

const byPersonName = attempt('person:Simon', 'Willison');
assert.equal(byPersonName.status, 0, 'a person resolves by full name too');

// Without the namespace a person is not searched: six people share an id with
// a row, and a search that silently mixed the two would answer the wrong one.
const unnamespaced = attempt('simon-willison');
assert.equal(unnamespaced.status, 1);
assert.doesNotMatch(`${unnamespaced.stdout}${unnamespaced.stderr}`, /person:simon-willison/);
const withPeople = attempt('--people', 'simon-willison');
assert.equal(withPeople.status, 0, '--people adds the people namespace');
assert.match(withPeople.stdout, /^person:simon-willison/m);

const noPerson = attempt('person:zzqq-nobody');
assert.equal(noPerson.status, 1);
assert.match(noPerson.stderr, /matches no person/);

// --- --refs: the removal preflight -------------------------------------------

// The exit-code cases (clean record exits 0, each namespace rule in both
// directions) run against a fixture repository further down, where every
// reference is known. Against the real repository only the shape is pinned:
// real references come and go, and until 2026-09-18 this block kept its
// "references exist" case true by quoting the id in this very file.
//
// With --json, --refs prints only the reference report, so a script can read it.
const refsJson = JSON.parse(attempt('elements-of-ai', '--refs', '--json').stdout);
assert.equal(refsJson.target.id, 'elements-of-ai');
assert.ok(refsJson.hits.some((hit) => hit.plane === 'self'));
assert.equal(
  refsJson.blocking,
  refsJson.hits.filter((hit) => !NON_BLOCKING_PLANES.includes(hit.plane)).length,
);

const refsWithoutExact = attempt('elements', '--refs');
assert.equal(refsWithoutExact.status, 1);
assert.match(refsWithoutExact.stderr, /--refs needs a query that identifies exactly one record/);

{
  // The boundary rule: entry-claude is not a reference to entry-claude-code,
  // and a permalink is not a reference to a longer sibling path.
  assert.equal(containsWhole('see #landscape-entry-claude-code', 'entry-claude'), false);
  assert.equal(containsWhole('see #landscape-entry-claude)', 'entry-claude'), true);
  assert.equal(containsWhole('[x](/docs/tools/aider-desk)', '/docs/tools/aider'), false);
  assert.equal(containsWhole('[x](/docs/tools/aider#install)', '/docs/tools/aider'), true);
  assert.equal(containsWhole('[x](/docs/tools/aider/)', '/docs/tools/aider'), true);
  assert.equal(containsWhole('"starts": ["aider"]', '"aider"'), true);

  // CHANGED 2026-11-01 (maintainable round): ids quoted the way code and
  // tests quote them are references too — a rename preflight that saw only
  // the JSON spelling passed with an e2e spec still pinning the old id.
  assert.equal(containsWhole("const ids = ['grok', 'aider'];", "'aider'"), true);
  assert.equal(containsWhole("const ids = ['grok', 'aider-desk'];", "'aider'"), false);
  assert.equal(containsWhole('const id = `aider`;', '`aider`'), true);
  assert.deepEqual(refPatterns({type: 'row', id: 'x', permalink: '/docs/tools/x'}), [
    '"x"',
    "'x'",
    '`x`',
    'map-only:x',
    'entry-x',
    'entry:x',
    'docs/tools/x',
  ]);
  assert.deepEqual(refPatterns({type: 'person', id: 'ada'}), ['"ada"', 'person-ada', 'person:ada']);

  assert.equal(classifyRefPath('data/landscape-source/tools/x.json'), 'shelves');
  assert.equal(classifyRefPath('data/people.json'), 'people works');
  assert.equal(classifyRefPath('data/landscape.json'), 'generated');
  assert.equal(classifyRefPath('data/logo-overrides.json'), 'side files');
  assert.equal(classifyRefPath('data/retired-ids.json'), 'retired-id registry');
  assert.equal(classifyRefPath('static/logos/x.svg'), 'side files');
  assert.equal(classifyRefPath('scripts/fixtures/entry-findability.json'), 'fixtures');
  assert.equal(classifyRefPath('docs/tools/index.md'), 'docs');
  assert.equal(classifyRefPath('README.md'), 'docs');
  assert.equal(classifyRefPath('src/pages/landscape.tsx'), 'src');
  assert.equal(classifyRefPath('tests/e2e/people.spec.ts'), 'tests');
  assert.equal(classifyRefPath('scripts/test-landscape-find.mjs'), 'tests');
  assert.equal(classifyRefPath('audits/2026-09-08-x.md'), 'history');
  assert.equal(classifyRefPath('maintenance/requests/applied-change.json'), 'history');
  assert.equal(classifyRefPath('maintenance/requests/receipt.json'), 'history');
  assert.equal(classifyRefPath('maintenance/examples/example.json'), 'history');
  assert.equal(classifyRefPath('maintenance/reviews/2026-11-02/tools.json'), 'history');
  assert.equal(classifyRefPath('maintenance/change-request.schema.json'), 'code');
  assert.equal(classifyRefPath('plugins/materials-index.js'), 'code');

  const shelfText = [
    '{',
    '  "items": [',
    '    {',
    '      "kind": "map-only",',
    '      "id": "one"',
    '    },',
    '    {',
    '      "kind": "map-only",',
    '      "id": "two",',
    '      "sharesDomainWith": ["map-only:one"]',
    '    }',
    '  ]',
    '}',
  ].join('\n');
  assert.deepEqual(recordSpan(shelfText, 5), [3, 6], 'the first record spans its braces');
  assert.deepEqual(recordSpan(shelfText, 9), [7, 11], 'a reference from the next record is outside the span');
}

// --- fixtures: the registry and the namespaces, without touching data/ -------

{
  const landscape = {
    categories: [
      {
        key: 'tools',
        subcategories: [
          {
            key: 'agents',
            label: 'Agents',
            items: [
              {kind: 'map-only', id: 'new-tool', name: 'New Tool (formerly Old Tool)', homepage: 'https://new.example/'},
              {kind: 'map-only', id: 'alex', name: 'Alex Editor', homepage: 'https://alex.example/'},
              {kind: 'map-only', id: 'alex-editor-pro', name: 'Alex Editor Pro', homepage: 'https://pro.alex.example/'},
              {kind: 'map-only', id: 'twin-a', name: 'Twin', homepage: 'https://a.example/'},
              {kind: 'map-only', id: 'twin-b', name: 'Twin', homepage: 'https://b.example/'},
              {kind: 'map-only', id: 'gone', status: 'retired'},
              {kind: 'map-only', id: 'solo', name: 'Solo', homepage: 'https://solo.example/'},
              {kind: 'map-only', id: 'solo-old', name: 'Solo', homepage: 'https://solo.example/old', status: 'retired'},
            ],
          },
        ],
      },
    ],
  };
  const model = {
    rows: buildRows(landscape),
    pages: [],
    people: [
      {id: 'alex', name: 'Alex Person', links: {site: 'https://alex.example/'}},
      {id: 'sam', name: 'Sam Person', links: {site: 'https://sam.example/'}},
    ],
    registry: registryMaps({
      landscape: {
        'old-tool': {name: 'Old Tool', reason: 'Renamed by its maker; same product.', removed: '2026-09-01', replacedBy: 'new-tool'},
        'person-pointer': {name: 'Person pointer', reason: 'Fixture: a landscape entry naming a person id.', replacedBy: 'sam'},
      },
      people: {'alex-old': {name: 'Alex Person', reason: 'Duplicate record merged.', replacedBy: 'alex'}},
    }),
  };

  const retired = search(model, 'old-tool');
  assert.equal(retired.rows.exact.length, 0, 'a registered id is not a live row');
  assert.equal(retired.registry.landscape.exact[0].replacedBy, 'new-tool');

  const formerName = search(model, 'Old Tool');
  assert.equal(formerName.rows.exact[0]?.id, 'new-tool', 'the former name resolves to the live row');
  assert.equal(formerName.rows.how, 'former name');

  const noRegistry = search({...model, registry: registryMaps(null)}, 'old-tool');
  assert.equal(noRegistry.registry.landscape.exact.length, 0, 'an absent registry is an empty one');

  const rowOnly = search(model, 'alex');
  assert.equal(rowOnly.rows.exact[0]?.id, 'alex');
  assert.deepEqual(rowOnly.rows.near, [], 'an exact ID lists no neighbours');
  const byItsName = search(model, 'Alex Editor');
  assert.equal(byItsName.rows.exact[0]?.id, 'alex');
  assert.equal(byItsName.rows.how, 'name');
  assert.deepEqual(
    byItsName.rows.near.map((row) => row.id),
    ['alex-editor-pro'],
    'an exact NAME still lists the other rows carrying it, never the hit itself',
  );
  // nearTotal counts what near lists; the over-the-cap case runs in the
  // fixture repository below, where the CLI prints it.
  assert.equal(byItsName.rows.nearTotal, 1);
  assert.equal(rowOnly.rows.nearTotal, 0);
  assert.equal(rowOnly.people.exact.length, 0, 'people are not searched without the namespace');
  const personOnly = search(model, 'person:alex');
  assert.equal(personOnly.rows.exact.length, 0, 'person: never answers with a row');
  assert.equal(personOnly.people.exact[0]?.id, 'alex');
  assert.equal(search(model, 'person:alex-old').registry.people.exact[0]?.replacedBy, 'alex');

  // replacedBy resolves in the namespace of the block it came from. A
  // landscape entry naming a person id does not resolve (it names no ROW),
  // and a people entry naming an id a row also has resolves to the PERSON.
  const landscapeEntry = model.registry.landscape.get('person-pointer');
  assert.match(
    formatRegistry({id: 'person-pointer', ...landscapeEntry}, model, 'landscape'),
    /replaced by sam \(does not resolve\)$/,
  );
  assert.match(
    formatRegistry({id: 'old-tool', ...model.registry.landscape.get('old-tool')}, model, 'landscape'),
    /replaced by new-tool — New Tool \(formerly Old Tool\)$/,
  );
  const peopleEntry = model.registry.people.get('alex-old');
  const personLine = formatRegistry({id: 'alex-old', ...peopleEntry}, model, 'people');
  assert.match(personLine, /^person:alex-old .*replaced by person:alex — Alex Person$/);
  assert.doesNotMatch(personLine, /Alex Editor/, 'a people entry never answers with the row that shares the id');

  const twins = search(model, 'Twin');
  assert.equal(twins.rows.exact.length, 0, 'a name shared by two live rows identifies neither');
  assert.deepEqual(twins.rows.ambiguous.map((row) => row.id).sort(), ['twin-a', 'twin-b']);

  const solo = search(model, 'Solo');
  assert.equal(solo.rows.exact[0]?.id, 'solo', 'a tombstone never outvotes the live row with its name');

  assert.deepEqual(
    nameAliases('ByteRover CLI (formerly Cipher)').map((entry) => entry.alias),
    ['byterover cli (formerly cipher)', 'cipher'],
  );
  assert.deepEqual(nameAliases('Fanar (QCRI / HBKU)').map((entry) => entry.alias), ['fanar (qcri / hbku)']);

  assert.deepEqual(
    evidenceDateRange({costEvidence: {checked: '2026-08-01'}, linksChecked: '2026-09-01', facts: [{checked: '2026-07-15'}]}),
    {oldest: '2026-07-15', newest: '2026-09-01', count: 3},
  );
  assert.equal(evidenceDateRange({name: 'no dates'}), null);
}

// --- refPlane: the namespace rules, one line at a time ----------------------

{
  const registryText = [
    '{',
    '  "comment": "Mentions \\"cole\\" in prose: {not a block}",',
    '  "landscape": {',
    '    "dee-old": {"name": "Dee", "reason": "x", "replacedBy": "dee"},',
    '    "gone": {"name": "Gone", "reason": "x"}',
    '  },',
    '  "people": {',
    '    "cole-old": {',
    '      "replacedBy": "cole"',
    '    }',
    '  }',
    '}',
  ].join('\n');
  const blocks = registryBlocksByLine(registryText);
  assert.deepEqual(blocks, [null, 'comment', 'landscape', 'landscape', 'landscape', 'landscape', 'people', 'people', 'people', 'people', 'people', 'people']);
  const context = {rowIds: new Set(['cole', 'dee', 'gone']), registryBlock: (line) => blocks[line - 1] ?? null};
  const person = (id) => ({type: 'person', id, span: [10, 20]});
  const row = (id) => ({type: 'row', id, shelfFile: 'data/landscape-source/tools/a.json', span: [3, 9], pageRel: null});
  const at = (file, line, content) => ({file, line, content});

  // Positive controls: the reference the registry design creates blocks.
  assert.equal(refPlane(at('data/retired-ids.json', 9, '      "replacedBy": "cole"'), person('cole'), context), 'retired-id registry');
  assert.equal(refPlane(at('data/retired-ids.json', 4, '"replacedBy": "dee"'), row('dee'), context), 'retired-id registry');
  // Neighbours: the same file, the other block, is the other namespace.
  assert.equal(refPlane(at('data/retired-ids.json', 9, '"replacedBy": "cole"'), row('cole'), context), 'retired-id registry, other namespace');
  assert.equal(refPlane(at('data/retired-ids.json', 4, '"replacedBy": "dee"'), person('dee'), context), 'retired-id registry, other namespace');
  // A tombstone's own entry is where a removal leaves it, not a reference.
  assert.equal(refPlane(at('data/retired-ids.json', 5, '    "gone": {"name": "Gone"}'), row('gone'), context), 'retired-id registry, own entry');

  // "Other namespace" is for the BARE id only. A line in the other block that
  // spells out this record's own kind names THIS record and blocks — one
  // negative control per namespaced pattern (line 4 is the landscape block,
  // line 9 the people block).
  const hub = (id) => ({...row(id), permalink: `/docs/tools/${id}`});
  // README.md's generated landscape section is regenerated, not edited; the
  // rest of README.md is prose a person keeps true.
  const readmeSection = {...context, generatedLine: (file, line) => file === 'README.md' && line >= 50 && line <= 60};
  assert.equal(refPlane(at('README.md', 55, '<img src="static/logos/cole.png" height="20" alt="cole" title="cole">'), row('cole'), readmeSection), 'generated');
  assert.equal(refPlane(at('README.md', 12, 'See "cole" for the details.'), row('cole'), readmeSection), 'docs');
  assert.equal(refPlane(at('README.md', 55, 'alt="cole"'), row('cole'), context), 'docs', 'without the section, README.md is prose');
  assert.equal(refPlane(at('data/retired-ids.json', 4, '"reason": "Folded into /people#person-dee."'), person('dee'), context), 'retired-id registry');
  assert.equal(refPlane(at('data/retired-ids.json', 4, '"reason": "See person:dee."'), person('dee'), context), 'retired-id registry');
  assert.equal(refPlane(at('data/retired-ids.json', 9, '"reason": "Made /landscape#landscape-entry-cole."'), row('cole'), context), 'retired-id registry');
  assert.equal(refPlane(at('data/retired-ids.json', 9, '"reason": "Only work: map-only:cole"'), row('cole'), context), 'retired-id registry');
  assert.equal(refPlane(at('data/retired-ids.json', 9, '"reason": "Wrote the /docs/tools/cole guide."'), hub('cole'), context), 'retired-id registry');
  assert.equal(
    refPlane(at('data/retired-ids.json', 4, '"replacedBy": "dee", "reason": "see person-dee"'), person('dee'), context),
    'retired-id registry',
    'the bare id beside a namespaced one does not excuse the namespaced one',
  );
  // Neighbours: a namespaced token of a LONGER id is another record, and the
  // other namespace's own spelling is not this record's — both stay non-blocking.
  assert.equal(
    refPlane(at('data/retired-ids.json', 9, '"replacedBy": "cole", "reason": "was entry-cole-old"'), row('cole'), context),
    'retired-id registry, other namespace',
  );
  assert.equal(
    refPlane(at('data/retired-ids.json', 9, '"replacedBy": "cole", "reason": "see person-cole"'), row('cole'), context),
    'retired-id registry, other namespace',
    'person-cole names the person, which is the other namespace for the row',
  );

  // A line touching two top-level blocks is in neither, and blocks. The
  // negative control is a registry written on one line: the old reading took
  // the key open at the line's end ('people'), so the landscape replacedBy
  // that must block removing the row dee read as "other namespace".
  const oneLine = JSON.stringify({
    comment: 'one line',
    landscape: {'dee-old': {replacedBy: 'dee'}},
    people: {'cole-old': {replacedBy: 'cole'}},
  });
  assert.deepEqual(registryBlocksByLine(oneLine), [null]);
  const oneLineContext = {...context, registryBlock: (line) => registryBlocksByLine(oneLine)[line - 1] ?? null};
  assert.equal(refPlane(at('data/retired-ids.json', 1, oneLine), row('dee'), oneLineContext), 'retired-id registry');
  assert.equal(refPlane(at('data/retired-ids.json', 1, oneLine), person('cole'), oneLineContext), 'retired-id registry');
  // A hand re-flow that closes one block and opens the next on one line.
  assert.deepEqual(
    registryBlocksByLine('{"landscape": {\n  "dee-old": {"replacedBy": "dee"}\n}, "people": {\n  "cole-old": {"replacedBy": "cole"}\n}}'),
    ['landscape', 'landscape', null, 'people', 'people'],
  );
  // The neighbour: compact, but one block per line, still reads by block.
  const perLine = '{"landscape": {"dee-old": {"replacedBy": "dee"}},\n "people": {"cole-old": {"replacedBy": "cole"}}}';
  const perLineBlocks = registryBlocksByLine(perLine);
  assert.deepEqual(perLineBlocks, ['landscape', 'people']);
  const perLineContext = {...context, registryBlock: (line) => perLineBlocks[line - 1] ?? null};
  assert.equal(refPlane(at('data/retired-ids.json', 1, '"replacedBy": "dee"'), row('dee'), perLineContext), 'retired-id registry');
  assert.equal(
    refPlane(at('data/retired-ids.json', 1, '"replacedBy": "dee"'), person('dee'), perLineContext),
    'retired-id registry, other namespace',
  );

  // "row with the same id" needs the row to EXIST and a file keyed by row ids.
  assert.equal(refPlane(at('data/landscape-source/tools/a.json', 30, '"id": "cole",'), person('cole'), context), 'row with the same id');
  assert.equal(refPlane(at('data/logo-overrides.json', 3, '"cole": {'), person('cole'), context), 'row with the same id');
  assert.equal(
    refPlane(at('data/landscape-source/tools/a.json', 30, '"about": ["ada"]'), person('ada'), context),
    'shelves',
    'no row is called ada, so the line is not about a row: it blocks',
  );
  assert.equal(refPlane(at('data/watchlist.json', 3, '"cole"'), person('cole'), context), 'side files', 'not a row-keyed file');
  assert.equal(
    refPlane(at('data/landscape-source/tools/a.json', 31, '"summary": "See /people#person-cole"'), person('cole'), context),
    'shelves',
    'a person anchor inside a shelf is about the person',
  );
  assert.equal(refPlane(at('data/people.json', 12, '"id": "cole",'), person('cole'), context), 'self');
  assert.equal(refPlane(at('data/people.json', 40, '"id": "cole",'), row('cole'), context), 'person with the same id');
  assert.equal(refPlane(at('data/people.json', 41, '"cole"'), row('cole'), context), 'people works');
  assert.equal(refPlane(at('data/landscape-source/tools/a.json', 5, '"id": "dee"'), row('dee'), context), 'self');
}

// --- --refs against a fixture repository --------------------------------------
//
// A temporary git repository (the way test-landscape-diff.mjs builds one) in
// which every reference is planted on purpose, so each exit code is a claim
// about the preflight and not about whatever the real data holds today. The
// CLI runs in a child process with its root pointed at the fixture.
//
// Why each pair exists: on 2026-09-18 `person:cole-medin --refs` printed
// "No references outside the record itself" and exited 0 while
// data/retired-ids.json forwarded another person to cole-medin — removing the
// person would have left the registry pointing at nothing. Every registry line
// was filed as a person's "row with the same id" (non-blocking). The rule is
// now the registry BLOCK, and each case below has its mirror.

{
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-find-refs-'));
  const git = (...args) => execFileSync('git', args, {cwd: fixture, encoding: 'utf8'});
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(fixture, rel)), {recursive: true});
    fs.writeFileSync(path.join(fixture, rel), text);
  };
  const findIn = (...args) =>
    spawnSync(
      process.execPath,
      ['--input-type=module', '-e', 'const {main} = await import(process.env.FIND_SCRIPT); main(process.argv.slice(1), process.env.FIND_ROOT);', '--', ...args],
      {cwd: fixture, encoding: 'utf8', env: {...process.env, FIND_SCRIPT: pathToFileURL(script).href, FIND_ROOT: fixture}},
    );
  const refsOf = (...args) => {
    const result = findIn(...args, '--refs', '--json');
    assert.ok([0, 1].includes(result.status), `${args.join(' ')}: ${result.stderr}`);
    const report = JSON.parse(result.stdout);
    return {status: result.status, report, planes: (plane) => report.hits.filter((hit) => hit.plane === plane)};
  };
  try {
    writeLandscapeSource(
      {
        version: 1,
        comment: 'find --refs fixture',
        licensing: 'fixture',
        categories: [
          {
            key: 'tools',
            label: 'Tools',
            description: 'Fixture tools',
            groups: [{key: 'group', label: 'Group', description: 'Fixture group'}],
            subcategories: [
              {
                key: 'agents',
                label: 'Agents',
                group: 'group',
                description: 'agents shelf',
                items: [
                  {kind: 'map-only', id: 'cole-medin', name: 'Cole Medin Channel', homepage: 'https://cole.example/'},
                  {kind: 'map-only', id: 'dee', name: 'Dee Tool', homepage: 'https://dee.example/'},
                  {kind: 'map-only', id: 'clean-row', name: 'Clean Row', homepage: 'https://clean.example/'},
                  {kind: 'map-only', id: 'queried', name: 'Queried Tool', homepage: 'https://queried.example/'},
                  {kind: 'hub', permalink: '/docs/tools/kiro-like'},
                  {kind: 'hub', permalink: '/docs/tools/lonely'},
                  {kind: 'map-only', id: 'hal', name: 'Hal Tool', homepage: 'https://hal.example/'},
                  {kind: 'map-only', id: 'wren-cast', name: 'Wren Cast', homepage: 'https://wren.example/'},
                  {kind: 'hub', permalink: '/docs/tools/jot'},
                  // A brand with more siblings than a report lists, and one with fewer.
                  {kind: 'map-only', id: 'brandy-hub', name: 'Brandy', homepage: 'https://brandy.example/'},
                  ...Array.from({length: 13}, (_, index) => {
                    const n = String(index + 1).padStart(2, '0');
                    return {kind: 'map-only', id: `brandy-${n}`, name: `Brandy Addon ${n}`, homepage: `https://brandy.example/${n}`};
                  }),
                  {kind: 'map-only', id: 'fizz-hub', name: 'Fizz', homepage: 'https://fizz.example/'},
                  {kind: 'map-only', id: 'fizz-lite', name: 'Fizz Lite', homepage: 'https://fizz.example/lite'},
                  {kind: 'map-only', id: 'fizz-pro', name: 'Fizz Pro', homepage: 'https://fizz.example/pro'},
                ],
              },
            ],
          },
        ],
      },
      path.join(fixture, 'data', 'landscape-source'),
    );
    write(
      'data/people.json',
      `${JSON.stringify(
        {
          version: 1,
          people: [
            {id: 'cole-medin', name: 'Cole Medin'},
            {id: 'dee', name: 'Dee Person'},
            {id: 'ada', name: 'Ada Person'},
            {id: 'zed', name: 'Zed Person'},
            {id: 'hal', name: 'Hal Person'},
            {id: 'jot', name: 'Jot Person'},
            {id: 'wren', name: 'Wren Person', works: ['wren-cast'], startFor: ['keep-up']},
          ],
        },
        null,
        2,
      )}\n`,
    );
    write(
      'data/retired-ids.json',
      `${JSON.stringify(
        {
          comment: 'fixture registry',
          landscape: {
            'dee-old': {name: 'Dee Old', reason: 'Fixture: an older row merged into dee.', replacedBy: 'dee'},
            'old-tool': {name: 'Old Tool', reason: 'Fixture: a landscape entry naming a person id.', replacedBy: 'ada'},
            // replacedBy names the ROW hal; the reason names the PERSON hal.
            'hal-letter': {name: 'Hal Letter', reason: 'Fixture: folded into /people#person-hal.', replacedBy: 'hal'},
          },
          people: {
            'cole-old': {name: 'Cole Old', reason: 'Fixture: a duplicate person merged.', replacedBy: 'cole-medin'},
            'ada-old': {name: 'Ada Old', reason: 'Fixture: a duplicate person merged.', replacedBy: 'ada'},
            // replacedBy names the PERSON jot; the reason names the hub ROW jot.
            'jot-writer-old': {name: 'Jot Writer Old', reason: 'Fixture: wrote the /docs/tools/jot guide.', replacedBy: 'jot'},
          },
        },
        null,
        2,
      )}\n`,
    );
    write('docs/tools/kiro-like.md', '---\ntitle: Kiro Like\n---\n\nOur guide.\n');
    write('docs/tools/lonely.md', '---\ntitle: Lonely\n---\n\nNobody links here.\n');
    write('docs/tools/jot.md', '---\ntitle: Jot\n---\n\nA hub page only the registry names.\n');
    write(
      'docs/skills/plan.md',
      [
        '---',
        'title: Plan',
        '---',
        '',
        'Spec-driven work, built into [Kiro Like](../tools/kiro-like.md).',
        '',
        'Search [the queried one](/landscape?q=Queried%20Tool) on the map.',
        '',
        'The [clean row site](https://clean.example/) is only its homepage.',
        '',
      ].join('\n'),
    );
    write(
      'docs/skills/stale.md',
      [
        '---',
        'title: Stale',
        '---',
        '',
        'An old link nobody rewrote: [Dee Old](/landscape?q=Dee%20Old#landscape-entry-dee-old).',
        '',
      ].join('\n'),
    );
    git('init', '-q');
    git('config', 'user.email', 'landscape-find@example.invalid');
    git('config', 'user.name', 'Landscape Find Test');
    git('add', '.');
    git('commit', '-qm', 'fixture');

    // A clean record: nothing outside it refers to it. Exit 0 — the negative
    // control that makes "exit 1" mean something. clean-row's homepage is
    // linked from a docs page, and that does not count: the link keeps
    // working when the row goes.
    const clean = findIn('clean-row', '--refs');
    assert.equal(clean.status, 0, `${clean.stdout}${clean.stderr}`);
    assert.match(clean.stdout, /No references outside the record itself/);
    assert.match(clean.stdout, /self: 1 \(does not block removal\)/);
    const cleanPerson = findIn('person:zed', '--refs');
    assert.equal(cleanPerson.status, 0, `${cleanPerson.stdout}${cleanPerson.stderr}`);
    assert.match(cleanPerson.stdout, /No references outside the record itself/);
    const lonely = findIn('lonely', '--refs');
    assert.equal(lonely.status, 0, `${lonely.stdout}${lonely.stderr}`);

    // A people-block replacedBy naming the person blocks removing the person;
    // the shelf row with the same id does not.
    const colePerson = refsOf('person:cole-medin');
    assert.equal(colePerson.status, 1);
    assert.deepEqual(colePerson.planes('retired-id registry').map((hit) => hit.file), ['data/retired-ids.json']);
    assert.deepEqual(colePerson.planes('row with the same id').map((hit) => hit.file), ['data/landscape-source/tools/agents.json']);
    assert.equal(colePerson.report.blocking, 1);
    // ...and the same line does not block removing the ROW cole-medin.
    const coleRow = findIn('cole-medin', '--refs');
    assert.equal(coleRow.status, 0, `${coleRow.stdout}${coleRow.stderr}`);
    assert.match(coleRow.stdout, /retired-id registry, other namespace: 1 \(does not block removal\)/);
    assert.match(coleRow.stdout, /person with the same id: 1 \(does not block removal\)/);
    assert.match(coleRow.stdout, /No references outside the record itself/);

    // The mirror: a landscape-block replacedBy blocks the row, not the person.
    const deeRow = refsOf('dee');
    assert.equal(deeRow.status, 1);
    assert.equal(deeRow.planes('retired-id registry').length, 1);
    const deePerson = refsOf('person:dee');
    assert.equal(deePerson.status, 0, JSON.stringify(deePerson.report));
    assert.equal(deePerson.planes('retired-id registry, other namespace').length, 1);
    assert.equal(deePerson.planes('row with the same id').length, 1);

    // A person no row shares an id with: nothing is filed as "row with the
    // same id", and the people-block replacedBy blocks.
    const ada = refsOf('person:ada');
    assert.equal(ada.status, 1);
    assert.equal(ada.planes('row with the same id').length, 0);
    assert.equal(ada.planes('retired-id registry').length, 1);
    assert.equal(ada.planes('retired-id registry, other namespace').length, 1, 'the landscape entry naming ada is about a row');

    // Docs links no fixed string can see: a relative link to a hub page and a
    // /landscape?q=<Name> link. The card resolves both, so the preflight does.
    const kiro = refsOf('kiro-like');
    assert.equal(kiro.status, 1);
    assert.deepEqual(
      kiro.planes('docs').map((hit) => `${hit.file}:${hit.line}`),
      ['docs/skills/plan.md:5'],
      'the relative link, at its own line',
    );
    const queried = refsOf('queried');
    assert.equal(queried.status, 1);
    assert.deepEqual(queried.planes('docs').map((hit) => `${hit.file}:${hit.line}`), ['docs/skills/plan.md:7']);

    // The registry, read by block: a landscape entry forwarding to a person id
    // names no row, and a people entry forwarding to an id a row shares
    // resolves to the person. Each is a retired id, so the advice is to read
    // the reason — not "treat these as present".
    const oldTool = findIn('old-tool');
    assert.equal(oldTool.status, 1);
    assert.match(oldTool.stderr, /replaced by ada \(does not resolve\)/);
    assert.match(oldTool.stderr, /Removed on purpose — read the reason \(and replacedBy\) before re-adding/);
    assert.doesNotMatch(oldTool.stderr, /Treat .* as present/);
    const coleOld = findIn('person:cole-old');
    assert.equal(coleOld.status, 1);
    assert.match(coleOld.stderr, /replaced by person:cole-medin — Cole Medin\n/);
    assert.doesNotMatch(coleOld.stderr, /Cole Medin Channel/);

    // The other block is the other namespace for the BARE id only. Negative
    // controls: each of these exited 0 while every other-block line was
    // "other namespace" — the reason line spells out this record's own kind.
    // Each run carries its neighbour: the bare replacedBy in the same entry
    // names the other kind of record and still does not block.
    const halPerson = refsOf('person:hal');
    assert.equal(halPerson.status, 1, JSON.stringify(halPerson.report));
    assert.deepEqual(
      halPerson.planes('retired-id registry').map((hit) => hit.text),
      ['"reason": "Fixture: folded into /people#person-hal.",'],
    );
    assert.deepEqual(
      halPerson.planes('retired-id registry, other namespace').map((hit) => hit.text),
      ['"replacedBy": "hal"'],
      'the bare replacedBy in the landscape block names the ROW hal',
    );
    assert.equal(halPerson.report.blocking, 1);
    const jotRow = refsOf('jot');
    assert.equal(jotRow.status, 1, JSON.stringify(jotRow.report));
    assert.deepEqual(
      jotRow.planes('retired-id registry').map((hit) => hit.text),
      ['"reason": "Fixture: wrote the /docs/tools/jot guide.",'],
      'a hub permalink in the people block names the row',
    );
    assert.deepEqual(
      jotRow.planes('retired-id registry, other namespace').map((hit) => hit.text),
      ['"replacedBy": "jot"'],
      'the bare replacedBy in the people block names the PERSON jot',
    );
    assert.equal(jotRow.planes('person with the same id').length, 1);
    assert.equal(jotRow.report.blocking, 1);

    // "also matching" counts every sibling, not only the ones it lists.
    // Negative control: 13 siblings, 12 listed — the count used to say 12.
    const brandy = findIn('Brandy');
    assert.equal(brandy.status, 0, brandy.stderr);
    assert.match(brandy.stdout, /\n {2}also matching: 13 other rows \(first 12 shown\) by id, name, page title or link/);
    assert.equal(brandy.stdout.match(/\n {4}brandy-\d\d — /g)?.length, 12);
    const brandyJson = JSON.parse(findIn('Brandy', '--json').stdout);
    assert.equal(brandyJson.alsoMatching.length, 12);
    assert.equal(brandyJson.alsoMatchingTotal, 13, '--json carries the total beside the capped ids');
    // Neighbour: a list under the cap is whole and says nothing about a cut.
    const fizz = findIn('Fizz');
    assert.equal(fizz.status, 0, fizz.stderr);
    assert.match(fizz.stdout, /\n {2}also matching: 2 other rows by id, name, page title or link — /);
    const fizzJson = JSON.parse(findIn('Fizz', '--json').stdout);
    assert.deepEqual(fizzJson.alsoMatching, ['fizz-lite', 'fizz-pro']);
    assert.equal(fizzJson.alsoMatchingTotal, 2);
    // The near list of a query with no exact record counts the same way.
    const brandNear = findIn('brand');
    assert.equal(brandNear.status, 1);
    assert.match(brandNear.stderr, /\n14 entries match it by id, name, page title or link \(first 12 shown\):/);
    const fizNear = findIn('fiz');
    assert.equal(fizNear.status, 1);
    assert.match(fizNear.stderr, /\n3 entries match it by id, name, page title or link:\n/);

    // --refs on a REGISTERED id. The rename recipe says to run the preflight
    // before the id changes, but a maintainer who reaches for it afterwards
    // used to get "--refs needs a query that identifies exactly one record"
    // and no list at all — from the one command that can still find the
    // stale links. The registry reason and replacedBy stay above the list,
    // the docs link that still names the old id is in it, and the exit code
    // stays 1 because the id is still not a live row.
    const retiredRefs = findIn('dee-old', '--refs');
    assert.equal(retiredRefs.status, 1, `${retiredRefs.stdout}${retiredRefs.stderr}`);
    assert.match(retiredRefs.stderr, /in the retired-id registry \(data\/retired-ids\.json\) — not a live row:/);
    assert.match(retiredRefs.stderr, /replaced by dee — Dee Tool/);
    assert.doesNotMatch(
      retiredRefs.stderr,
      /--refs needs a query that identifies exactly one record/,
      'the refusal is gone for a single registry hit',
    );
    assert.match(retiredRefs.stdout, /references to dee-old \(fixed-string grep of tracked files/);
    assert.match(retiredRefs.stdout, /docs: 1\n {4}docs\/skills\/stale\.md:5/);
    assert.match(retiredRefs.stdout, /retired-id registry, own entry: 1 \(does not block removal\)/);
    // Neighbours: a query that identifies no single record still refuses, and
    // a live row is unaffected.
    const ambiguousRefs = findIn('brand', '--refs');
    assert.equal(ambiguousRefs.status, 1);
    assert.match(ambiguousRefs.stderr, /--refs needs a query that identifies exactly one record/);
    assert.doesNotMatch(ambiguousRefs.stdout, /references to /);
    const liveRefs = findIn('clean-row', '--refs');
    assert.equal(liveRefs.status, 0, `${liveRefs.stdout}${liveRefs.stderr}`);

    // What removing a PERSON deletes, printed apart from the reference count:
    // a `works` byline and a `startFor` lane are consequences of the removal,
    // not references to the record, and the card used to print both while the
    // actionable line counted neither.
    const wren = findIn('person:wren', '--refs');
    assert.match(wren.stdout, /\nwhat removing this deletes: 1 byline\(s\), 1 people route\n/);
    assert.match(
      wren.stdout,
      /\n {2}wren-cast \(tools\/agents\) — removing this person deletes the "By Wren Person" line from this row\n/,
    );
    assert.match(wren.stdout, /\n {2}'keep-up' would drop to 0 of the 3 a lane must have/);
    assert.doesNotMatch(
      wren.stdout,
      /2 reference\(s\) outside the record itself/,
      'the byline and the lane are not folded into the reference count',
    );
    // Neighbour: a person with no works and no lane says nothing.
    const zedConsequences = findIn('person:zed', '--refs');
    assert.doesNotMatch(zedConsequences.stdout, /what removing this deletes/);

    // LAST, because it rewrites the fixture: the same registry on ONE line.
    // Negative control: the line used to read as 'people' (the key open at
    // its end), so dee's landscape-block replacedBy was "other namespace" and
    // `dee --refs` exited 0. A line in two blocks is in neither, and blocks.
    const registryFile = path.join(fixture, 'data', 'retired-ids.json');
    write('data/retired-ids.json', `${JSON.stringify(JSON.parse(fs.readFileSync(registryFile, 'utf8')))}\n`);
    git('commit', '-qam', 'one-line registry');
    const deeOneLine = refsOf('dee');
    assert.equal(deeOneLine.status, 1, JSON.stringify(deeOneLine.report));
    assert.deepEqual(deeOneLine.planes('retired-id registry').map((hit) => hit.line), [1]);
    assert.equal(deeOneLine.planes('retired-id registry, other namespace').length, 0);
    // Neighbour: a record the registry never names is still clean.
    const zedOneLine = findIn('person:zed', '--refs');
    assert.equal(zedOneLine.status, 0, `${zedOneLine.stdout}${zedOneLine.stderr}`);
  } finally {
    fs.rmSync(fixture, {recursive: true, force: true});
  }
}

// --- help and usage ----------------------------------------------------------

const help = attempt('--help');
assert.equal(help.status, 0, '--help must not be treated as a search term');
assert.match(help.stdout, /usage:/);
assert.match(help.stdout, /Exit 0 when the query identifies exactly one record/);

const usage = attempt();
assert.equal(usage.status, 1);
assert.match(usage.stderr, /usage:/);

console.log(
  'landscape:find tests passed: records, hub titles, former names, name-hit neighbours (counted past the cap), partial hits, empty results, people namespace, retired-id registry by block (namespaced references and one-line registries block), --refs preflight in a fixture repository (clean records, namespaces both ways, docs links no fixed string finds), help and usage.',
);
