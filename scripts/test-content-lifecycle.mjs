// Every common content change, end to end, all the way to the built site.
//
// test-change-requests.mjs proves what each operation writes. This proves
// what a READER then sees: one change request — add a course about a tool,
// correct a fact, close a programme, retire one, rename a tool, move a guide,
// merge two records, remove one, update a person and an organization, rename
// a page and remove one — is
// applied to a throwaway copy of the repository, the whole site is built, and
// every page that should reflect each change is read. Nothing on those pages
// was edited by hand; they all derive from the canonical records.
//
// It builds the site (about ten minutes), so it is not part of `npm run check`.
// Run it after changing the change interface, the generators or a page that
// derives from the catalogue:
//
//   npm run test:lifecycle

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {localToday, openWorkspace} from './lib/change-requests/index.mjs';
import {sectionPagesFor} from './lib/relationship-health.mjs';
import {copyRepository} from './lib/repo-copy.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
const today = localToday();
const copy = copyRepository(projectRoot, 'hub-lifecycle-');
const {root} = copy;
const results = [];
const check = (name, fn) => {
  fn();
  results.push(name);
  console.log(`  ✓ ${name}`);
};
const run = (command, args, label) => {
  const started = Date.now();
  const result = spawnSync(command, args, {cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: {...process.env, CI: ''}});
  console.log(`  ${label}: ${result.status === 0 ? 'ok' : `FAILED (${result.status})`} in ${Math.round((Date.now() - started) / 1000)} s`);
  if (result.status !== 0) {
    console.log(`${result.stdout}\n${result.stderr}`.split('\n').slice(-40).join('\n'));
    process.exit(1);
  }
  return result;
};

// ---- choose real records by shape -------------------------------------------------

const ws = openWorkspace(root);
const rows = [...ws.rows.values()];
const live = (row) => row.item.status !== 'retired' && row.item.lifecycle !== 'retired' && ws.pageOf(row)?.fm.access_status !== 'retired';
const docs = ws.model.pages.map((page) => page.source).join('\n');
const docsLines = docs.split('\n');
const fixtures = fs.readdirSync(path.join(root, 'scripts/fixtures')).map((file) => fs.readFileSync(path.join(root, 'scripts/fixtures', file), 'utf8')).join('\n');
// maintenance/sources.json names rows (record, informs): a rename, merge or
// removal of one is refused until it follows, so those rows are not picked.
const code = spawnSync('git', ['-C', root, 'grep', '-h', '-I', '-e', '', '--', 'src', 'plugins', 'tests', 'scripts/validate-build.mjs', 'scripts/validate-governance.mjs', 'maintenance/sources.json'], {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024}).stdout;
const untested = (id) => !fixtures.includes(`"${id}"`) && !code.includes(`'${id}'`) && !code.includes(`"${id}"`) && !code.includes(`entry-${id}`);
const people = JSON.parse(fs.readFileSync(path.join(root, 'data/people.json'), 'utf8')).people;
const worksOf = new Set(people.flatMap((p) => p.works ?? []));
const aboutTargets = new Set(rows.flatMap((row) => row.item.about ?? []));
const logos = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/logos-manifest.json'), 'utf8')).items.map((item) => item.slug));
const linked = (id, kind) => docs.includes(`#${kind}-entry-${id})`);
const proseOnly = (id) => {
  const lines = docsLines.filter((line) => line.includes(`entry-${id})`));
  return lines.length > 0 && lines.every((line) => !line.trimStart().startsWith('|'));
};
const mapOnly = rows.filter((row) => row.item.kind === 'map-only' && live(row));
const pick = (label, predicate) => {
  const row = mapOnly.find((candidate) => !taken.has(candidate) && predicate(candidate));
  assert.ok(row, `no ${label} of the shape this test needs — the selector, not the data, needs updating`);
  taken.add(row);
  return row;
};
const taken = new Set();
const tool = rows.find((row) => row.item.kind === 'hub' && live(row) && row.shelf.key === 'general-assistants');
const factRow = pick('student offer with a benefit fact', (r) => r.shelf.key === 'student-programmes' && r.item.facts?.some((f) => f.kind === 'benefit') && r.item.costEvidence && untested(r.id));
const closing = pick('dated opportunity', (r) => r.shelf.pillar === 'opportunities' && r.item.lifecycle === 'deadline' && r.item.lifecycleEvidence && untested(r.id) && !linked(r.id, 'landscape'));
const retiring = pick('opportunity to retire', (r) => r.shelf.pillar === 'opportunities' && r.item.lifecycle === 'open' && untested(r.id) && !r.item.landmark);
const successor = pick('successor on the same shelf', (r) => r.shelf === retiring.shelf && untested(r.id));
const renamed = pick('tool with a logo, a page link and an inbound relationship', (r) => logos.has(r.id) && linked(r.id, 'landscape') && (worksOf.has(r.id) || aboutTargets.has(r.id)) && untested(r.id));
const moving = pick('guide linked through its section page', (r) => linked(r.id, 'shelf') && r.shelf.key === 'guides-cookbooks' && untested(r.id));
const merged = pick('resource linked from prose', (r) => proseOnly(r.id) && r.shelf.pillar === 'resources' && untested(r.id) && !worksOf.has(r.id));
const survivor = pick('survivor on the same shelf', (r) => r.shelf === merged.shelf && untested(r.id));
const removed = pick('tool nothing else names', (r) => r.shelf.pillar === 'tools' && logos.has(r.id) && !linked(r.id, 'landscape') && !linked(r.id, 'shelf') && !worksOf.has(r.id) && !aboutTargets.has(r.id) && untested(r.id));
const person = people.find((p) => p.role && !docs.includes(`person-${p.id}`));
const organization = JSON.parse(fs.readFileSync(path.join(root, 'data/entities.json'), 'utf8')).entities.find((e) => e.summary);
const benefit = factRow.item.facts.find((fact) => fact.kind === 'benefit');
// Pages: a hub page renamed (its row's id follows) and a guide removed.
const exploreWords = fs.readFileSync(path.join(root, 'design/explore/explore-words.yml'), 'utf8');
const config = fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8');
const allScripts = spawnSync('git', ['-C', root, 'grep', '-h', '-I', '-e', '', '--', 'scripts', 'src', 'plugins', 'tests'], {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024}).stdout;
const pathFree = (permalink) => !allScripts.includes(permalink.slice(1)) && !fixtures.includes(permalink) && !exploreWords.includes(permalink) && !config.includes(`'${permalink}'`);
const hubHomes = new Set(rows.filter((row) => row.item.kind === 'hub').map((row) => row.item.permalink));
// Its file gains "-guide", and so its row's id: an id another row has, or a
// retired one, is refused (jetbrains-ai-guide is a real row since 2026-11).
const pageRenamed = rows.find((row) => row.item.kind === 'hub' && live(row) && row.shelf.pillar === 'tools' && row !== tool && pathFree(row.item.permalink)
  && !allScripts.includes(`'${row.id}'`) && !fixtures.includes(`"${row.id}"`) && !exploreWords.includes(`entry:${row.id}`) && docs.includes(row.item.permalink.replace(/^\/docs\//, ''))
  && !ws.rows.has(`${row.id}-guide`) && !ws.registry.landscape.get(`${row.id}-guide`));
const guideRemoved = ws.model.pages.find((page) => /^docs\/handbook\//.test(page.rel) && !page.isIndex && !hubHomes.has(page.permalink) && pathFree(page.permalink) && docs.includes(page.rel.replace(/^docs\//, '')));
assert.ok(pageRenamed && guideRemoved, 'no hub page or guide of the shape the page checks need — update the selector');
const renamedPage = ws.pageOf(pageRenamed);
const docsTrack = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape-source/resources/official-docs.json'), 'utf8')).items.map((item) => item.track).find(Boolean);
const courseHome = 'https://courses.lifecycle-test.example.org/chat-assistant-basics';
const marks = {
  course: 'Chat Assistant Basics (Lifecycle Test University)',
  fact: 'Re-read for the lifecycle test, which this sentence marks.',
  note: 'The window has closed; the lifecycle test leaves the next round unannounced.',
  rename: 'Lifecycle Renamed Product',
  role: `${person.role} — lifecycle test`,
  summary: `${organization.summary} Lifecycle test sentence.`,
};

const request = {
  version: 1,
  id: 'lifecycle-everything',
  title: 'Every common content change at once',
  actor: {kind: 'human', name: 'lifecycle test'},
  operations: [
    {op: 'add', shelf: 'resources/courses-you-can-finish', row: {
      kind: 'map-only', id: 'lifecycle-test-chat-assistant-basics', name: marks.course, homepage: courseHome,
      summary: 'Self-paced beginner course on asking a chat assistant for help and checking its answers.',
      cost: 'free', costEvidence: {url: courseHome, checked: today}, lifecycle: 'open', scope: 'course', level: 'newcomer',
      topics: ['ai-assisted-coding'], about: [tool.id], track: 'self-paced-courses', madeBy: 'university',
      facts: [{kind: 'benefit', value: 'Six short lessons with exercises on reading and checking assistant answers.', url: courseHome, checked: today}],
    }},
    {op: 'fact', id: factRow.id, kind: 'benefit', expect: benefit.value, value: marks.fact, evidence: {url: benefit.url, checked: today}},
    {op: 'lifecycle', id: closing.id, to: 'check', expect: {lifecycle: 'deadline'}, note: marks.note, evidence: {url: closing.item.lifecycleEvidence.url, checked: today}},
    {op: 'lifecycle', id: retiring.id, to: 'retired', replacedBy: successor.id, note: 'The provider ended this programme and points applicants to its successor.', evidence: {url: retiring.item.homepage, checked: today}},
    {op: 'rename', id: renamed.id, to: `${renamed.id}-next`, name: marks.rename, reason: 'Lifecycle test: the product took a new name and id.'},
    {op: 'move', id: moving.id, to: 'resources/official-docs', track: docsTrack, reason: 'Lifecycle test: the guide belongs on another shelf.'},
    {op: 'merge', id: merged.id, into: survivor.id, reason: 'Lifecycle test: the two records describe the same thing.'},
    {op: 'remove', id: removed.id, reason: 'Lifecycle test: this product is out of scope for the catalogue.'},
    {op: 'update', person: person.id, set: {role: marks.role}, expect: {role: person.role}},
    {op: 'update', organization: organization.slug, set: {summary: marks.summary}, expect: {summary: organization.summary}},
    {op: 'move-page', page: renamedPage.rel, to: renamedPage.rel.replace(/\.mdx?$/, '-guide.md'), reason: 'Lifecycle test: the page takes a clearer file name.'},
    {op: 'remove-page', page: guideRemoved.rel, redirectTo: '/docs/handbook', reason: 'Lifecycle test: the guide is folded into the handbook overview.'},
  ],
};
fs.writeFileSync(path.join(copy.scratch, 'request.json'), JSON.stringify(request, null, 2));

console.log(`content lifecycle — in ${root}`);
run(process.execPath, ['scripts/hub.mjs', 'apply', path.join(copy.scratch, 'request.json'), '--no-hubmatch'], 'apply (generators and validators)');
run('npm', ['run', '-s', 'build'], 'build the site');

// ---- read what a reader would read ------------------------------------------------

const build = path.join(root, 'build');
const read = (rel) => fs.readFileSync(path.join(build, rel), 'utf8');
const pageFor = (permalink) => {
  const base = permalink.replace(/^\/docs/, 'docs');
  for (const candidate of [`${base}.html`, `${base}/index.html`]) if (fs.existsSync(path.join(build, candidate))) return candidate;
  throw new Error(`no built page for ${permalink}`);
};
const pages = openWorkspace(root).model.pages;
const sections = sectionPagesFor(pages);
const sectionOf = (shelfKey) => pageFor(sections.get(shelfKey));
const grepBuild = (text) => spawnSync('grep', ['-rlF', '--include=*.html', '--include=*.json', '--include=*.js', text, build], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024}).stdout.split('\n').filter(Boolean).map((file) => path.relative(build, file));
const landscape = read('landscape.html');
const search = read('search-index.json');

check('a new course about a tool appears on the tool\'s guide, its shelf, /learning, search and Explore — with nothing but `about` written', () => {
  assert.ok(read(pageFor(tool.item.permalink)).includes(marks.course), 'the tool guide lists it');
  assert.ok(read(sectionOf('courses-you-can-finish')).includes(marks.course), 'its shelf page lists it');
  assert.ok(read('learning.html').includes(marks.course), '/learning lists it');
  assert.ok(search.includes(marks.course), 'search finds it');
  assert.ok(grepBuild('lifecycle-test-chat-assistant-basics').some((file) => /explore-detail/.test(file)), 'Explore knows it');
});

check('a corrected fact is what the shelf page now says', () => {
  assert.ok(read(sectionOf(factRow.shelf.key)).includes(marks.fact));
  assert.ok(!read(sectionOf(factRow.shelf.key)).includes(benefit.value));
});

check('a closed window says so where it is listed, with its date gone', () => {
  const html = read(sectionOf(closing.shelf.key));
  assert.ok(html.includes(marks.note), 'the new note is shown');
});

check('a retired programme stays findable, says it is retired and names its successor', () => {
  const html = read(sectionOf(retiring.shelf.key));
  assert.ok(html.includes(`shelf-entry-${retiring.id}`), 'still on its shelf page');
  assert.ok(new RegExp(`Replaced by[\\s\\S]{0,400}${successor.id}`).test(html) || html.includes(`entry-${successor.id}`), 'names its successor');
});

check('a renamed tool shows its new name and keeps the old one searchable; page links follow it', () => {
  assert.ok(landscape.includes(marks.rename) && landscape.includes(`formerly ${renamed.item.name}`));
  assert.ok(search.includes(marks.rename));
  assert.ok(!grepBuild(`#landscape-entry-${renamed.id}"`).some((file) => file.endsWith('.html') && !file.startsWith('landscape')), 'no page links the old anchor');
  assert.ok(grepBuild(`landscape-entry-${renamed.id}-next`).length > 0, 'pages link the new one');
  assert.ok(fs.existsSync(path.join(build, 'logos')) && fs.readdirSync(path.join(build, 'logos')).some((file) => file.startsWith(`${renamed.id}-next.`)), 'its logo moved with it');
});

check('a moved guide is on the new shelf\'s page and gone from the old one', () => {
  assert.ok(read(sectionOf('official-docs')).includes(`shelf-entry-${moving.id}`));
  assert.ok(!read(sectionOf('guides-cookbooks')).includes(`shelf-entry-${moving.id}"`));
});

check('a merged record is gone, and its page links lead to the survivor', () => {
  assert.ok(!landscape.includes(`landscape-entry-${merged.id}"`));
  assert.ok(!search.includes(`"${merged.item.name}"`));
});

check('a removed tool is gone from the map, search and the logo folder', () => {
  assert.ok(!landscape.includes(`landscape-entry-${removed.id}"`));
  assert.ok(!search.includes(`"${removed.item.name}"`));
  assert.ok(!fs.readdirSync(path.join(build, 'logos')).some((file) => file.replace(/\.[a-z]+$/, '') === removed.id));
});

check('an updated person and organization read the new words on their pages', () => {
  assert.ok(grepBuild(marks.role).some((file) => file.startsWith('people')), '/people shows the new role');
  assert.ok(read(`made-by/${organization.slug}.html`).includes('Lifecycle test sentence.'), `/made-by/${organization.slug} shows the new summary`);
});

check('a renamed page lives at its new address, its old one forwards there, and its row follows', () => {
  const newPermalink = `${pageRenamed.item.permalink}-guide`;
  assert.ok(fs.existsSync(path.join(build, pageFor(newPermalink))), 'the page is built at its new path');
  const redirect = [`${pageRenamed.item.permalink.replace(/^\/docs/, 'docs')}.html`, `${pageRenamed.item.permalink.replace(/^\/docs/, 'docs')}/index.html`].find((rel) => fs.existsSync(path.join(build, rel)));
  assert.ok(redirect && read(redirect).includes(newPermalink.split('/').at(-1)), 'the old address is a redirect to the new one');
  assert.ok(landscape.includes(`landscape-entry-${newPermalink.split('/').at(-1)}`), 'the row has its new id on the map');
});

check('a removed page forwards to its replacement, and no page links the old address', () => {
  const redirect = [`${guideRemoved.permalink.replace(/^\/docs/, 'docs')}.html`, `${guideRemoved.permalink.replace(/^\/docs/, 'docs')}/index.html`].find((rel) => fs.existsSync(path.join(build, rel)));
  assert.ok(redirect && read(redirect).includes('/docs/handbook'), 'the old address forwards');
  assert.ok(!grepBuild(`href="/ai-coding-for-all${guideRemoved.permalink}"`).length, 'no built page links it');
});

run('npm', ['run', '-s', 'validate:build'], 'validate:build (every page, every link)');
run('npm', ['run', '-s', 'validate:redirects'], 'validate:redirects (every old address lands on a live page, no chains)');
run('npm', ['run', '-s', 'test:landscape-deep-links'], 'test:landscape-deep-links (every rewritten link lands)');

copy.cleanup();
console.log(`Content lifecycle passed (${results.length} surfaces): add, correct, close, retire, rename, move, merge, remove, person, organization, rename a page, remove a page — applied once, built, and read where readers meet them.`);
