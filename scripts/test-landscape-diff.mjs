import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  serializeLandscape,
  writeLandscapeSource,
} from './lib/landscape-source.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
const script = path.join(projectRoot, 'scripts', 'diff-landscape.mjs');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-diff-test-'));

function git(...args) {
  return execFileSync('git', args, {cwd: temporary, encoding: 'utf8'});
}

function run(...args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: temporary,
    encoding: 'utf8',
  });
}

function shelf(key, items) {
  return {key, label: key, group: 'group', description: `${key} shelf`, items};
}

const base = {
  version: 1,
  comment: 'landscape diff fixture',
  licensing: 'fixture',
  categories: [
    {
      key: 'tools',
      label: 'Tools',
      description: 'Fixture tools',
      groups: [{key: 'group', label: 'Group', description: 'Fixture group'}],
      subcategories: [
        shelf('one', [
          {kind: 'map-only', id: 'alpha', name: 'Alpha', homepage: 'https://alpha.example/old'},
          {kind: 'map-only', id: 'to-retire', name: 'To retire', homepage: 'https://retire.example/'},
          {kind: 'map-only', id: 'to-reopen', name: 'To reopen', homepage: 'https://reopen.example/', status: 'retired'},
          {kind: 'map-only', id: 'lifecycle-retire', name: 'Lifecycle retire', homepage: 'https://lifecycle-retire.example/', lifecycle: 'open'},
          {kind: 'map-only', id: 'lifecycle-reopen', name: 'Lifecycle reopen', homepage: 'https://lifecycle-reopen.example/', lifecycle: 'retired'},
          {kind: 'map-only', id: 'convert', name: 'Convert', homepage: 'https://convert.example/'},
          {kind: 'hub', permalink: '/docs/tools/old-route', topics: ['ai-assisted-coding']},
          {kind: 'hub', permalink: '/docs/tools/ambiguous-a'},
          {kind: 'hub', permalink: '/docs/tools/ambiguous-b'},
          {kind: 'hub', permalink: '/docs/tools/removed'},
          // Added 2026-09-18 with fieldsChanged, idRenamed and restamped.
          {kind: 'map-only', id: 'lifecycle-change', name: 'Lifecycle change', homepage: 'https://lifecycle-change.example/', lifecycle: 'open'},
          {kind: 'map-only', id: 'old-id', name: 'Renamed id', homepage: 'https://renamed-id.example/', summary: 'Same row, new slug.'},
          {
            kind: 'map-only',
            id: 'restamp',
            name: 'Restamp',
            homepage: 'https://restamp.example/',
            costEvidence: {url: 'https://restamp.example/pricing', checked: '2026-08-01'},
            linksChecked: '2026-08-01',
          },
          {kind: 'map-only', id: 'registry-old', name: 'Registry rename', homepage: 'https://registry-rename.example/', summary: 'Before the rename.'},
          {kind: 'map-only', id: 'registered-gone', name: 'Registered gone', homepage: 'https://registered-gone.example/'},
          // Added 2026-09-20 for the homepage-twin hint, the forward hint and
          // the evidence-lag advisory.
          {kind: 'map-only', id: 'the-batch', name: 'The Batch', homepage: 'https://batch.example/'},
          {kind: 'map-only', id: 'multi-old', name: 'Multi old', homepage: 'https://multi.example/'},
          {kind: 'map-only', id: 'superseded-gone', name: 'Superseded gone', homepage: 'https://superseded.example/'},
          {
            kind: 'map-only',
            id: 'lag-row',
            name: 'Lag row',
            homepage: 'https://lag.example/',
            lifecycle: 'open',
            lifecycleEvidence: {url: 'https://lag.example/status', checked: '2026-08-01'},
          },
          {
            kind: 'map-only',
            id: 'fresh-row',
            name: 'Fresh row',
            homepage: 'https://fresh.example/',
            lifecycle: 'open',
            lifecycleEvidence: {url: 'https://fresh.example/status', checked: '2026-08-01'},
          },
        ]),
        shelf('two', []),
      ],
    },
  ],
};

const current = structuredClone(base);
const one = current.categories[0].subcategories[0];
const two = current.categories[0].subcategories[1];
const take = (id) => {
  const index = one.items.findIndex(
    (item) => item.id === id || item.permalink?.endsWith(`/${id}`),
  );
  assert.notEqual(index, -1, `fixture row ${id} missing`);
  return one.items.splice(index, 1)[0];
};

const alpha = take('alpha');
alpha.name = 'Alpha renamed';
alpha.homepage = 'https://alpha.example/new';
two.items.push(alpha);
one.items.find((item) => item.id === 'to-retire').status = 'retired';
delete one.items.find((item) => item.id === 'to-reopen').status;
one.items.find((item) => item.id === 'lifecycle-retire').lifecycle = 'retired';
one.items.find((item) => item.id === 'lifecycle-reopen').lifecycle = 'open';
const convertIndex = one.items.findIndex((item) => item.id === 'convert');
one.items.splice(convertIndex, 1, {kind: 'hub', permalink: '/docs/tools/convert'});
one.items.find((item) => item.permalink === '/docs/tools/old-route').permalink =
  '/docs/resources/new-route';
one.items.find((item) => item.permalink === '/docs/tools/ambiguous-a').permalink =
  '/docs/tools/ambiguous-current-a';
one.items.find((item) => item.permalink === '/docs/tools/ambiguous-b').permalink =
  '/docs/tools/ambiguous-current-b';
take('removed');
one.items.push({kind: 'map-only', id: 'added', name: 'Added', homepage: 'https://added.example/'});
// A lifecycle change and the date it brings: two fields, two meanings.
Object.assign(one.items.find((item) => item.id === 'lifecycle-change'), {
  lifecycle: 'deadline',
  lifecycleDate: '2026-10-01',
});
// An id rename with nothing else touched pairs by fingerprint...
one.items.find((item) => item.id === 'old-id').id = 'new-id';
// ...and one with an edit pairs only because the registry declares it.
Object.assign(one.items.find((item) => item.id === 'registry-old'), {
  id: 'registry-new',
  summary: 'After the rename.',
});
// Nothing but evidence dates moved.
const restamp = one.items.find((item) => item.id === 'restamp');
restamp.costEvidence.checked = '2026-09-18';
restamp.linksChecked = '2026-09-18';
take('registered-gone');
// A removal and an addition sharing ONE homepage: the rename the recipe asks
// for (new name AND new id) defeats mapOnlyFingerprint, so this weak signal is
// all the hint has.
take('the-batch');
one.items.push({kind: 'map-only', id: 'the-batch-newsletter', name: 'The Batch Newsletter', homepage: 'https://batch.example/'});
// The neighbour: one removal, TWO additions on that homepage — no suggestion.
take('multi-old');
one.items.push({kind: 'map-only', id: 'multi-new-a', name: 'Multi new A', homepage: 'https://multi.example/'});
one.items.push({kind: 'map-only', id: 'multi-new-b', name: 'Multi new B', homepage: 'https://multi.example/'});
// Registered AND forwarded: the neighbour that must get no forward hint.
take('superseded-gone');
// A claim rewritten today behind a check from six weeks ago...
one.items.find((item) => item.id === 'lag-row').lifecycle = 'retired';
// ...and the neighbour that re-read its source in the same change.
Object.assign(one.items.find((item) => item.id === 'fresh-row'), {
  lifecycle: 'retired',
  lifecycleEvidence: {url: 'https://fresh.example/status', checked: '2026-09-18'},
});

const registry = {
  comment: 'fixture',
  landscape: {
    'registry-old': {
      name: 'Registry rename',
      reason: 'Renamed by its maker; the old slug stays registered for bookmarks.',
      replacedBy: 'registry-new',
    },
    'registered-gone': {
      name: 'Registered gone',
      reason: 'Discontinued on its own page; nothing replaces it.',
      removed: '2026-09-18',
    },
    'superseded-gone': {
      name: 'Superseded gone',
      reason: 'Folded into a row that was already here.',
      removed: '2026-09-18',
      replacedBy: 'to-retire',
    },
  },
  people: {
    // A removed person the registry forwards, and one it does not: the pair
    // behind the people hints below.
    eve: {name: 'Eve', reason: 'Merged into Bob.', removed: '2026-09-18', replacedBy: 'bob'},
    fay: {name: 'Fay', reason: 'Left the directory; nobody took over.', removed: '2026-09-18'},
  },
};

try {
  fs.mkdirSync(path.join(temporary, 'data'), {recursive: true});
  // Two removed hub URLs that must NOT get a redirect hint: one whose page is
  // still on disk, one already redirected. The others must.
  // CHANGED 2026-11-01 (data out of code): the redirects are data/redirects.json,
  // no longer a list inside docusaurus.config.ts that this read as text. And
  // stricter: a URL counts as redirected only as a `from`, so old-route, which
  // is only another redirect's TARGET here, still gets its hint (the text
  // search found it quoted and stayed silent).
  fs.mkdirSync(path.join(temporary, 'docs', 'tools'), {recursive: true});
  fs.writeFileSync(path.join(temporary, 'docs', 'tools', 'ambiguous-b.md'), '---\ntitle: B\n---\n');
  fs.writeFileSync(
    path.join(temporary, 'data', 'redirects.json'),
    `${JSON.stringify({
      comment: 'fixture',
      redirects: [
        {from: ['/docs/tools/ambiguous-a'], to: '/docs/tools'},
        {from: '/docs/tools/unrelated-old', to: '/docs/tools/old-route'},
      ],
    }, null, 2)}\n`,
  );
  writeLandscapeSource(base, path.join(temporary, 'data', 'landscape-source'));
  fs.writeFileSync(path.join(temporary, 'data', 'landscape.json'), serializeLandscape(base));
  git('init', '-q');
  git('config', 'user.email', 'landscape-diff@example.invalid');
  git('config', 'user.name', 'Landscape Diff Test');
  git('add', 'data');
  git('commit', '-qm', 'base landscape');

  writeLandscapeSource(current, path.join(temporary, 'data', 'landscape-source'));
  fs.writeFileSync(path.join(temporary, 'data', 'retired-ids.json'), `${JSON.stringify(registry, null, 2)}\n`);
  const before = git('status', '--porcelain=v1');

  const first = run('--base=HEAD', '--json');
  assert.equal(first.status, 0, first.stderr);
  const second = run('--base=HEAD', '--json');
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.stdout, first.stdout, 'JSON output must be deterministic');
  assert.equal(git('status', '--porcelain=v1'), before, 'landscape:diff must not write');

  const report = JSON.parse(first.stdout);
  assert.equal(report.generated.synchronized, false);
  assert.equal(report.generated.status, 'stale');
  // idRenamed, fieldsChanged and restamped joined the summary on 2026-09-18.
  // Before them, a row whose cost or deadline changed in place was invisible
  // here unless its name, homepage or placement also moved.
  assert.deepEqual(report.summary, {
    added: 6,
    removed: 7,
    moved: 1,
    renamed: 1,
    idRenamed: 2,
    retired: 4,
    reopened: 2,
    kindChanged: 1,
    homepageChanged: 1,
    permalinkChanged: 1,
    fieldsChanged: 11,
    restamped: 1,
  });
  assert.deepEqual(report.changes.added.map((row) => row.id), [
    'added',
    'ambiguous-current-a',
    'ambiguous-current-b',
    'multi-new-a',
    'multi-new-b',
    'the-batch-newsletter',
  ]);
  assert.deepEqual(report.changes.removed.map((row) => row.id), [
    'ambiguous-a',
    'ambiguous-b',
    'multi-old',
    'registered-gone',
    'removed',
    'superseded-gone',
    'the-batch',
  ]);
  assert.deepEqual(
    report.changes.removed.find((row) => row.id === 'registered-gone').registered,
    {reason: 'Discontinued on its own page; nothing replaces it.', replacedBy: null},
  );
  assert.deepEqual(report.changes.idRenamed, [
    {from: 'old-id', to: 'new-id', placement: 'tools/one', via: 'fingerprint'},
    {from: 'registry-old', to: 'registry-new', placement: 'tools/one', via: 'registry'},
  ]);
  assert.deepEqual(report.changes.fieldsChanged, [
    {id: 'alpha', fields: ['homepage', 'name']},
    {id: 'convert', fields: ['homepage', 'kind', 'name', 'permalink']},
    {id: 'fresh-row', fields: ['lifecycle', 'lifecycleEvidence']},
    {id: 'lag-row', fields: ['lifecycle']},
    {id: 'lifecycle-change', fields: ['lifecycle', 'lifecycleDate']},
    {id: 'lifecycle-reopen', fields: ['lifecycle']},
    {id: 'lifecycle-retire', fields: ['lifecycle']},
    {id: 'new-route', fields: ['permalink']},
    {id: 'registry-new', fields: ['summary']},
    {id: 'to-reopen', fields: ['status']},
    {id: 'to-retire', fields: ['status']},
  ]);
  assert.deepEqual(
    report.changes.restamped,
    [{id: 'restamp', fields: ['costEvidence', 'linksChecked']}],
    'a row whose only change is evidence dates is counted apart, not as a field change',
  );
  const hintKeys = report.hints.map((hint) => `${hint.kind}:${hint.id}`);
  // Since 2026-09-18 a PAIRED rename gets a register hint too: 'old-id' (a
  // map-only id renamed with nothing else touched) and 'old-route' (a hub
  // whose final permalink segment — its id — moved) are ids that stopped
  // existing, and only a registry entry with replacedBy forwards their
  // #landscape-entry-<id> bookmarks. Before, only `removed` rows were checked
  // and this list pinned their silence.
  assert.deepEqual(hintKeys, [
    'evidence:lag-row',
    'forward:registered-gone',
    'redirect:new-route',
    'redirect:removed',
    'register:ambiguous-a',
    'register:ambiguous-b',
    'register:multi-old',
    'register:old-id',
    'register:old-route',
    'register:removed',
    'register:the-batch',
  ]);
  // A removal and an addition on ONE homepage: the hint names the likely
  // successor, and says "if this is a rename" rather than deciding.
  assert.match(
    report.hints.find((hint) => hint.id === 'the-batch').message,
    /^register 'the-batch' in data\/retired-ids\.json — added row 'the-batch-newsletter' has the same homepage, so if this is a rename use `replacedBy: "the-batch-newsletter"`/,
  );
  assert.equal(report.hints.find((hint) => hint.id === 'the-batch').to, 'the-batch-newsletter');
  assert.ok(
    !report.changes.idRenamed.some((row) => row.from === 'the-batch'),
    'the homepage signal is for the hint only: it never pairs rows into idRenamed',
  );
  // The neighbour: one removal, two additions on that homepage — no guess.
  assert.equal(
    report.hints.find((hint) => hint.id === 'multi-old').message,
    "register 'multi-old' in data/retired-ids.json (reason, removed date, replacedBy when it moved)",
  );
  assert.equal(report.hints.find((hint) => hint.id === 'multi-old').to, undefined);
  // A registered removal that forwards nowhere is asked about; one that
  // forwards is not.
  assert.match(
    report.hints.find((hint) => hint.kind === 'forward').message,
    /^set replacedBy on 'registered-gone' in data\/retired-ids\.json when it was merged or superseded — a #landscape-entry-registered-gone bookmark forwards only through replacedBy/,
  );
  assert.ok(
    !hintKeys.includes('forward:superseded-gone'),
    'a registered removal WITH replacedBy is already forwarded',
  );
  // A claim rewritten behind an evidence date that stood still, and the
  // neighbour that re-read its source in the same change.
  assert.equal(
    report.hints.find((hint) => hint.kind === 'evidence').message,
    'lag-row: lifecycle changed but lifecycleEvidence.checked is still 2026-08-01 — re-read the source and re-stamp it, or say in the note why the old check still supports the new value',
  );
  assert.ok(!hintKeys.includes('evidence:fresh-row'), 'a re-stamped source asks nothing');
  assert.ok(
    !hintKeys.includes('evidence:lifecycle-change'),
    'a row with no lifecycleEvidence at all is a different question, owned by the schema',
  );
  assert.equal(
    report.hints.find((hint) => hint.kind === 'redirect' && hint.id === 'new-route').from,
    '/docs/tools/old-route',
  );
  assert.ok(!hintKeys.includes('redirect:ambiguous-a'), 'a URL data/redirects.json already redirects needs no hint');
  assert.ok(hintKeys.includes('redirect:new-route'), 'a URL that is only a redirect target is not redirected itself');
  assert.ok(!hintKeys.includes('redirect:ambiguous-b'), 'a page still on disk needs no redirect');
  assert.ok(!hintKeys.includes('register:registered-gone'), 'a registered removal needs no hint');
  assert.ok(
    !hintKeys.includes('register:registry-old'),
    'a rename the registry already declares (replacedBy the new id) needs no hint',
  );
  assert.deepEqual(
    report.hints.filter((hint) => hint.kind === 'register' && hint.to).map((hint) => `${hint.id}->${hint.to}`),
    ['old-id->new-id', 'old-route->new-route', 'the-batch->the-batch-newsletter'],
  );
  assert.deepEqual(report.people, {
    status: 'unavailable',
    reason: 'data/people.json is absent at the base revision',
  });
  assert.deepEqual(report.changes.moved, [
    {id: 'alpha', from: 'tools/one', to: 'tools/two'},
  ]);
  assert.deepEqual(report.changes.renamed, [
    {id: 'alpha', from: 'Alpha', to: 'Alpha renamed'},
  ]);
  assert.deepEqual(report.changes.retired.map((row) => row.id), [
    'fresh-row',
    'lag-row',
    'lifecycle-retire',
    'to-retire',
  ]);
  assert.deepEqual(report.changes.reopened.map((row) => row.id), [
    'lifecycle-reopen',
    'to-reopen',
  ]);
  assert.equal(
    report.changes.retired.find((row) => row.id === 'lifecycle-retire').to,
    'lifecycle:retired',
  );
  assert.deepEqual(report.changes.kindChanged, [
    {id: 'convert', from: 'map-only', to: 'hub'},
  ]);
  assert(report.changes.homepageChanged.some((row) => row.id === 'alpha'));
  assert(
    report.changes.permalinkChanged.some(
      (row) => row.from === '/docs/tools/old-route' && row.to === '/docs/resources/new-route',
    ),
    'a unique otherwise-identical hub permalink edit must not degrade into remove/add',
  );

  const human = run('--base=HEAD');
  assert.equal(human.status, 0, human.stderr);
  assert.match(human.stdout, /generated snapshot: stale/);
  assert.match(human.stdout, /moved \(1\)/);
  assert.match(human.stdout, /permalinkChanged \(1\)/);
  assert.match(human.stdout, /idRenamed \(2\)/);
  assert.match(human.stdout, /old-id -> new-id \(tools\/one; every other field identical\)/);
  assert.match(human.stdout, /registry-old -> registry-new \(tools\/one; declared in data\/retired-ids\.json\)/);
  // Grouped by meaning, with from -> to for scalar values.
  assert.match(human.stdout, /lifecycle \(\d+\)\n(?:\s+- .*\n)*?\s+- lifecycle-change: lifecycle open -> deadline/);
  assert.match(human.stdout, /deadline \(1\)\n\s+- lifecycle-change: lifecycleDate \(none\) -> 2026-10-01/);
  assert.match(human.stdout, /evidence dates only \(1\)[^\n]*\n\s+restamp\n/);
  assert.match(
    human.stdout,
    /hint: add a redirect in data\/redirects\.json: \/docs\/tools\/old-route -> \/docs\/resources\/new-route/,
  );
  assert.match(human.stdout, /hint: register 'removed' in data\/retired-ids\.json/);
  assert.match(human.stdout, /hint: register 'old-id' in data\/retired-ids\.json with replacedBy 'new-id'/);
  assert.match(human.stdout, /hint: register 'old-route' in data\/retired-ids\.json with replacedBy 'new-route'/);
  assert.match(human.stdout, /PEOPLE: unavailable — data\/people\.json is absent at the base revision/);

  // The old id registered WITHOUT the forward: the entry exists, so the hint
  // says what to set rather than asking for a second entry.
  const registryFile = path.join(temporary, 'data', 'retired-ids.json');
  fs.writeFileSync(
    registryFile,
    `${JSON.stringify(
      {
        ...registry,
        landscape: {
          ...registry.landscape,
          'old-id': {name: 'Renamed id', reason: 'Registered by hand before the successor was named.'},
        },
      },
      null,
      2,
    )}\n`,
  );
  const halfRegistered = JSON.parse(run('--base=HEAD', '--json').stdout);
  assert.deepEqual(
    halfRegistered.hints.filter((hint) => hint.id === 'old-id').map((hint) => hint.message),
    ["set replacedBy 'new-id' on 'old-id' in data/retired-ids.json (the id was renamed; the entry forwards nowhere)"],
  );
  // No registry file at all: nothing to register into, so no register hints
  // (the redirect hints do not depend on it).
  fs.unlinkSync(registryFile);
  const noRegistry = JSON.parse(run('--base=HEAD', '--json').stdout);
  assert.deepEqual(
    noRegistry.hints.map((hint) => hint.kind),
    ['evidence', 'redirect', 'redirect'],
    'without data/retired-ids.json only the redirect hints and the evidence advisory remain — both read the rows, not the registry',
  );
  fs.writeFileSync(registryFile, `${JSON.stringify(registry, null, 2)}\n`);

  fs.writeFileSync(
    path.join(temporary, 'data', 'landscape.json'),
    serializeLandscape(current),
  );
  const synchronized = JSON.parse(run('--base=HEAD', '--json').stdout);
  assert.equal(synchronized.generated.synchronized, true);
  assert.equal(synchronized.generated.status, 'current');

  fs.unlinkSync(path.join(temporary, 'data', 'landscape.json'));
  const missingGenerated = JSON.parse(run('--base=HEAD', '--json').stdout);
  assert.equal(missingGenerated.generated.synchronized, false);
  assert.equal(missingGenerated.generated.status, 'missing');
  fs.writeFileSync(
    path.join(temporary, 'data', 'landscape.json'),
    serializeLandscape(current),
  );

  const implicitHead = JSON.parse(run('--json').stdout);
  assert.equal(implicitHead.base.ref, 'HEAD');
  assert.deepEqual(implicitHead.changes, synchronized.changes);

  // --help is a question, not a search term: it used to come back as
  // "unknown option '--help'" with exit 1, from the one tool a maintainer is
  // told to work from.
  for (const flag of ['--help', '-h']) {
    const help = run(flag);
    assert.equal(help.status, 0, `${flag} must exit 0`);
    assert.match(help.stdout, /^usage: npm run landscape:diff -- \[--base=<git-ref>\] \[--json\]/);
    assert.match(help.stdout, /--base=<git-ref>/);
    assert.match(help.stdout, /--json/);
    assert.match(help.stdout, /Exit 0 for any clean run/);
    assert.equal(help.stderr, '', 'help is not an error');
  }
  // Neighbour: a flag that really is unknown still fails.
  const unknownFlag = run('--halp');
  assert.equal(unknownFlag.status, 1);
  assert.match(unknownFlag.stderr, /unknown option '--halp'/);

  const unknown = run('--base=does-not-exist');
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /unknown or non-commit base revision/);

  for (const args of [
    ['--base='],
    ['--base'],
    ['--wat'],
    ['positional'],
    ['--json', '--json'],
    ['--base=HEAD', '--base=HEAD~1'],
  ]) {
    const malformed = run(...args);
    assert.equal(malformed.status, 1, `malformed args ${args.join(' ')} must fail`);
    assert.match(malformed.stderr, /landscape:diff:/);
  }

  const malformedShelf = path.join(
    temporary,
    'data',
    'landscape-source',
    'tools',
    'one.json',
  );
  fs.writeFileSync(malformedShelf, '{not-json}\n');
  const malformedSource = run('--base=HEAD');
  assert.equal(malformedSource.status, 1);
  assert.match(malformedSource.stderr, /tools\/one\.json/);
  assert.doesNotMatch(malformedSource.stderr, /\n\s+at /, 'CLI errors should not print a stack');
  writeLandscapeSource(current, path.join(temporary, 'data', 'landscape-source'));

  git('add', 'data');
  git('commit', '-qm', 'current landscape');
  const noChanges = run();
  assert.equal(noChanges.status, 0, noChanges.stderr);
  // Wording changed deliberately on 2026-09-18: "no identity or placement
  // changes" stopped being the whole claim once field changes were reported.
  assert.match(noChanges.stdout, /no landscape changes \(identity, placement or fields\)/);
  assert.match(noChanges.stdout, /generated snapshot: synchronized/);

  // --- PEOPLE: compared once the base has the file ---------------------------
  const peopleFile = path.join(temporary, 'data', 'people.json');
  const basePeople = {
    version: 1,
    people: [
      {id: 'ada', name: 'Ada', role: 'Maintainer', works: ['alpha'], checked: '2026-08-01'},
      {id: 'bob', name: 'Bob', role: 'Engineer', checked: '2026-08-01'},
      {id: 'cy', name: 'Cy', role: 'Writer', checked: '2026-08-01', evidence: [{url: 'https://cy.example/', shows: 'x', checked: '2026-08-01'}]},
      {id: 'eve', name: 'Eve', role: 'Maintainer', checked: '2026-08-01'},
      {id: 'fay', name: 'Fay', role: 'Maintainer', checked: '2026-08-01'},
    ],
  };
  fs.writeFileSync(peopleFile, `${JSON.stringify(basePeople, null, 2)}\n`);
  git('add', 'data/people.json');
  git('commit', '-qm', 'people base');
  const currentPeople = structuredClone(basePeople);
  currentPeople.people = currentPeople.people.filter(
    (person) => !['ada', 'eve', 'fay'].includes(person.id),
  );
  currentPeople.people.find((person) => person.id === 'bob').role = 'Lead maintainer';
  const cy = currentPeople.people.find((person) => person.id === 'cy');
  cy.checked = '2026-09-18';
  cy.evidence[0].checked = '2026-09-18';
  currentPeople.people.push({id: 'dee', name: 'Dee', role: 'Researcher', checked: '2026-09-18'});
  fs.writeFileSync(peopleFile, `${JSON.stringify(currentPeople, null, 2)}\n`);

  const peopleReport = JSON.parse(run('--json').stdout);
  assert.equal(peopleReport.totalChanges, 0, 'a people-only edit is not a landscape change');
  assert.equal(peopleReport.people.status, 'compared');
  assert.deepEqual(peopleReport.people.summary, {added: 1, removed: 3, fieldsChanged: 1, restamped: 1});
  assert.deepEqual(peopleReport.people.changes.removed, [
    {id: 'ada', name: 'Ada', works: ['alpha']},
    {id: 'eve', name: 'Eve', registered: {reason: 'Merged into Bob.', replacedBy: 'bob'}},
    {id: 'fay', name: 'Fay', registered: {reason: 'Left the directory; nobody took over.', replacedBy: null}},
  ]);
  // A removed PERSON now gets the registry nudge a removed row has always
  // had: the people block is small (8 entries in the real repo), which is
  // exactly why nobody remembers it.
  assert.deepEqual(
    peopleReport.people.hints.map((hint) => `${hint.kind}:${hint.id}`),
    ['forward:fay', 'register:ada'],
    'ada is unregistered, fay is registered but forwards nowhere, and eve — registered with replacedBy — is silent',
  );
  assert.match(
    peopleReport.people.hints.find((hint) => hint.kind === 'register').message,
    /^register 'ada' in data\/retired-ids\.json \(the people block: reason, removed date, replacedBy when another person took over\)$/,
  );
  assert.match(
    peopleReport.people.hints.find((hint) => hint.kind === 'forward').message,
    /^set replacedBy on 'fay' in data\/retired-ids\.json when somebody took their place — a #person-fay bookmark forwards only through replacedBy/,
  );
  assert.deepEqual(peopleReport.people.changes.fieldsChanged, [{id: 'bob', fields: ['role']}]);
  assert.deepEqual(peopleReport.people.changes.restamped, [{id: 'cy', fields: ['checked', 'evidence']}]);
  const peopleHuman = run();
  assert.equal(peopleHuman.status, 0, peopleHuman.stderr);
  assert.match(peopleHuman.stdout, /PEOPLE: 6 change\(s\)/);
  assert.match(peopleHuman.stdout, /person:eve \(Eve\) — registered, replaced by person:bob/);
  assert.match(peopleHuman.stdout, /hint: register 'ada' in data\/retired-ids\.json \(the people block/);
  assert.match(peopleHuman.stdout, /person:ada \(Ada\) — had works: alpha; their byline disappears/);
  assert.match(peopleHuman.stdout, /bob: role Engineer -> Lead maintainer/);
  assert.match(peopleHuman.stdout, /evidence dates only \(1\)[^\n]*\n\s+cy\n/);
  fs.writeFileSync(peopleFile, `${JSON.stringify(basePeople, null, 2)}\n`);

  const orphan = path.join(
    temporary,
    'data',
    'landscape-source',
    'tools',
    'orphan.json',
  );
  fs.writeFileSync(orphan, `${JSON.stringify(shelf('orphan', []), null, 2)}\n`);
  git('add', 'data/landscape-source/tools/orphan.json');
  git('commit', '-qm', 'malformed base with orphan shelf');
  fs.unlinkSync(orphan);
  const malformedBase = run('--base=HEAD');
  assert.equal(malformedBase.status, 1);
  assert.match(malformedBase.stderr, /base revision has unreferenced shelf file/);

  console.log(
    'landscape:diff tests passed: all change classes, field groups, id renames, restamps, redirect and registry hints (removals, renames, a removal and an addition on one homepage, a registered removal that forwards nowhere), the evidence-lag advisory, people (including their registry hints), stale/current snapshot, deterministic JSON, read-only behavior, --help, and argument errors.',
  );
} finally {
  fs.rmSync(temporary, {recursive: true, force: true});
}
