// The monitoring registry's validator (scripts/validate-sources.mjs), proven
// both ways: the registry in the repository passes, and each rule refuses
// one planted defect while the neighbouring valid shape still passes.
//
//   - the shape comes from maintenance/sources.schema.json, and a schema
//     keyword the validator does not implement is an error, never ignored;
//   - duplicate ids and urls, enums, an X account's url and verifying page,
//     verifiedFrom for X accounts and people, dates (one day of slack, no
//     more), and record and informs ids that must name live rows or people;
//   - a source id that is a row id is refused, and a rename of a row a
//     source names is refused until maintenance/sources.json is edited in
//     the same change (the reference check, run in a copy of the repository).
//
// About 10 seconds, most of it copying the repository once.
//
//   node scripts/test-sources.mjs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {copyRepository} from './lib/repo-copy.mjs';
import {SCHEMA_FILE, SOURCES_FILE, schemaProblems, urlKey, validateSources} from './validate-sources.mjs';
import {isFeed, newestDate, readTarget} from './sources-activity.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
const schema = JSON.parse(fs.readFileSync(path.join(projectRoot, SCHEMA_FILE), 'utf8'));
const today = '2026-11-28';
let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
};

// ---- the registry in the repository ------------------------------------------------

check('the registry in the repository is valid, and the command says what it read', () => {
  const result = spawnSync(process.execPath, [path.join(projectRoot, 'scripts', 'validate-sources.mjs')], {cwd: projectRoot, encoding: 'utf8'});
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  assert.match(result.stdout, /^validate-sources: \d+ sources valid \(priority 1\/2\/3: \d+\/\d+\/\d+; \d+ for discovery; \d+ on probation, \d+ candidates; \d+ with a record; \d+ not in English\)$/m);
  const doc = JSON.parse(fs.readFileSync(path.join(projectRoot, SOURCES_FILE), 'utf8'));
  assert.ok(doc.sources.some((source) => source.priority === 1), 'some sources are read every run');
  // The registry is for discovery first (owner, 2026-11-28): at least half
  // of it, and unofficial sources among the ones read every run.
  const discovery = doc.sources.filter((source) => source.role === 'discovery');
  assert.ok(discovery.length * 2 >= doc.sources.length, `${discovery.length} of ${doc.sources.length} sources are for discovery; keep at least half`);
  assert.ok(doc.sources.some((source) => source.priority === 1 && source.trust !== 'official'), 'an unofficial source can be read every run');
});

check('npm run check runs the validator and this test', () => {
  const scripts = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8')).scripts;
  assert.equal(scripts['validate:sources'], 'node scripts/validate-sources.mjs');
  assert.match(scripts.check, /npm run validate:sources &&/);
  assert.match(scripts.check, /npm run test:sources &&/);
});

// ---- each rule, on a small registry --------------------------------------------------

const catalogue = {
  rows: new Map([['example-tool', {tombstone: false}], ['example-course', {tombstone: false}], ['old-tool', {tombstone: true}]]),
  people: new Set(['ada-example']),
  removed: {rows: new Map([['old-tool', 'example-tool'], ['gone-course', null]]), people: new Map()},
};
const valid = () => ({
  version: 1,
  updated: today,
  sources: [
    {
      id: 'x-example', name: 'Example (@example)', url: 'https://x.com/example', kind: 'x-account', covers: ['tools'],
      use: 'Releases and plan changes; confirm on the changelog.', role: 'discovery', priority: 1, trust: 'official', access: 'x',
      language: ['en'], region: 'global', verifiedFrom: 'https://example.org/', checked: today, record: 'example-tool',
    },
    {
      id: 'example-changelog', name: 'Example changelog', url: 'https://example.org/changelog', kind: 'release-notes', covers: ['tools'],
      use: 'Every release, with its date; the page to cite.', role: 'confirmation', priority: 2, trust: 'official', language: ['en', 'fr'],
      region: 'France', checked: today, status: 'probation', statusSince: today, record: 'example-tool', informs: ['example-course'],
    },
    {
      id: 'ada-videos', name: 'Ada (videos)', url: 'https://videos.example.net/feed?channel=ada', kind: 'video-channel', covers: ['learning'],
      use: 'Short lessons on coding with AI tools; a lead, so cite the provider.', role: 'discovery', priority: 3, trust: 'person',
      language: ['es'], region: 'global', verifiedFrom: 'https://ada.example.net/', checked: today, record: 'person:ada-example',
      feed: 'https://videos.example.net/rss?channel=ada', lastPost: '2026-11-20', cadence: 'weekly', lastUseful: '2026-11-01',
      evaluation: 'Read 2026-11-28: weekly lessons; one surfaced a free course before its maker announced it.',
    },
    {
      id: 'x-curator', name: 'A curator (@curator)', url: 'https://x.com/curator', kind: 'x-account', covers: ['opportunities'],
      use: 'Student offers and free credits, often first; confirm each on the provider\'s page.', role: 'discovery', priority: 1,
      trust: 'person', access: 'x', language: ['en'], region: 'global', checked: today, status: 'candidate', statusSince: today,
    },
  ],
});
const problemsOf = (mutate, {day = today} = {}) => {
  const doc = valid();
  mutate(doc);
  return validateSources({doc, schema, catalogue, today: day}).problems.map((problem) => `${problem.at}: ${problem.message}`);
};
const refuses = (mutate, pattern, options) => {
  const problems = problemsOf(mutate, options);
  assert.equal(problems.length, 1, `exactly one problem, got:\n${problems.join('\n')}`);
  assert.match(problems[0], pattern);
};

check('the small registry is valid as written', () => {
  assert.deepEqual(problemsOf(() => {}), []);
});

check('ids and urls are unique; a url differing only in case, "www." or a trailing slash is the same url', () => {
  refuses((doc) => { doc.sources[1].id = 'x-example'; }, /^sources\[1\] \(x-example\): uses the id of sources\[0\] \(x-example\)$/);
  refuses((doc) => { doc.sources[2].url = 'https://WWW.Example.org/changelog/'; }, /^sources\[2\] \(ada-videos\): has the url of sources\[1\] \(example-changelog\) \(https:\/\/WWW\.Example\.org\/changelog\/\)$/);
  assert.equal(urlKey('https://WWW.Example.org/changelog/'), urlKey('https://example.org/changelog'));
  assert.notEqual(urlKey('https://example.org/a?b=1'), urlKey('https://example.org/a?b=2'), 'a query string is part of the place');
});

check('kind, covers, priority, trust and region are closed lists; language is an ISO 639-1 code', () => {
  refuses((doc) => { doc.sources[1].kind = 'changelog'; }, /^sources\[1\] \(example-changelog\)\.kind: "changelog" is not one of /);
  refuses((doc) => { doc.sources[1].covers = ['tools', 'news']; }, /\.covers\[1\]: "news" is not one of /);
  refuses((doc) => { doc.sources[1].covers = ['tools', 'tools']; }, /\.covers: lists the same value twice$/);
  refuses((doc) => { doc.sources[1].priority = 4; }, /\.priority: 4 is not one of 1, 2, 3$/);
  refuses((doc) => { doc.sources[1].trust = 'verified'; }, /\.trust: "verified" is not one of /);
  refuses((doc) => { doc.sources[1].region = 'Frnace'; }, /\.region: "Frnace" is not one of /);
  refuses((doc) => { doc.sources[1].language = ['eng']; }, /\.language\[0\]: "eng" does not match /);
});

check('every field is known, required fields are there, and urls are https', () => {
  refuses((doc) => { delete doc.sources[1].use; }, /^sources\[1\] \(example-changelog\): is missing use$/);
  refuses((doc) => { doc.sources[1].lastSeen = 'v1.2'; }, /has a field the schema does not define: lastSeen$/);
  refuses((doc) => { doc.sources[1].url = 'http://example.org/changelog'; }, /\.url: "http:\/\/example\.org\/changelog" does not match /);
  refuses((doc) => { doc.version = 2; }, /^version: must be 1$/);
});

check('an official X account needs verifiedFrom off X; an X url is x.com/<handle> and its access is "x"; no feed is on X', () => {
  refuses((doc) => { delete doc.sources[0].verifiedFrom; }, /^sources\[0\] \(x-example\): is missing verifiedFrom \(required when kind is "x-account" and trust is "official"\)$/);
  refuses((doc) => { doc.sources[0].url = 'https://twitter.com/example'; }, /an X account's url is https:\/\/x\.com\/<handle>, not https:\/\/twitter\.com\/example$/);
  refuses((doc) => { doc.sources[0].verifiedFrom = 'https://x.com/example'; }, /verifiedFrom must be an official page off X that links the handle/);
  refuses((doc) => { delete doc.sources[3].access; }, /^sources\[3\] \(x-curator\): an X account's access is "x" .*not "open"$/);
  refuses((doc) => { doc.sources[2].feed = 'https://x.com/ada'; }, /feed must not be on X/);
  assert.deepEqual(problemsOf((doc) => { delete doc.sources[1].verifiedFrom; }), [], 'an official changelog needs no verifying page');
  // Discovery value is not authority: a person's channel, or an unofficial X
  // curator, is a lead whose claims are confirmed elsewhere, so it needs no
  // verifying page (owner, 2026-11-28).
  assert.deepEqual(problemsOf((doc) => { delete doc.sources[2].verifiedFrom; }), [], 'a person\'s discovery channel needs no verifying page');
  assert.deepEqual(problemsOf(() => {}).filter((problem) => problem.includes('x-curator')), [], 'an unofficial X curator read every run is valid');
});

check('every source says what it is for; status, last post and last useful lead are dates; finds is a count; cadence and access are closed lists', () => {
  refuses((doc) => { delete doc.sources[1].role; }, /^sources\[1\] \(example-changelog\): is missing role$/);
  refuses((doc) => { doc.sources[1].role = 'evidence'; }, /\.role: "evidence" is not one of "discovery", "confirmation"$/);
  refuses((doc) => { doc.sources[2].access = 'browser'; }, /\.access: "browser" is not one of /);
  refuses((doc) => { doc.sources[2].cadence = 'hourly'; }, /\.cadence: "hourly" is not one of /);
  refuses((doc) => { doc.sources[2].lastPost = '2026-12-05'; }, /lastPost 2026-12-05 is in the future/);
  refuses((doc) => { doc.sources[2].lastUseful = '2026-02-30'; }, /lastUseful 2026-02-30 is not a real date$/);
  refuses((doc) => { doc.sources[1].statusSince = 'last week'; }, /\.statusSince: "last week" does not match /);
  refuses((doc) => { delete doc.sources[1].statusSince; }, /is missing statusSince \(required when status is "probation"\)$/);
  refuses((doc) => { delete doc.sources[3].statusSince; }, /is missing statusSince \(required when status is "candidate"\)$/);
  refuses((doc) => { doc.sources[1].status = 'trial'; }, /\.status: "trial" is not one of "active", "probation", "candidate"$/);
  refuses((doc) => { doc.sources[2].finds = 2.5; }, /\.finds: must be a integer, not number$/);
  refuses((doc) => { doc.sources[2].finds = -1; }, /finds is a count of verified discoveries, never -1$/);
  assert.deepEqual(problemsOf((doc) => { doc.sources[2].finds = 3; delete doc.sources[1].status; delete doc.sources[1].statusSince; }), [], 'an active source needs no status date');
  refuses((doc) => { doc.sources[2].evaluation = 'ok'; }, /\.evaluation: must be at least 20 characters$/);
  refuses((doc) => { doc.sources[1].notes = 'Probation since 2026-11-28.'; }, /says "Probation since" in notes: use status "probation" and statusSince instead$/);
});

check('dates are real and no later than tomorrow', () => {
  assert.deepEqual(problemsOf((doc) => { doc.sources[1].checked = '2026-11-29'; }), [], 'tomorrow: a page read today in Asia, checked on a UTC runner');
  refuses((doc) => { doc.sources[1].checked = '2026-11-30'; }, /^sources\[1\] \(example-changelog\): checked 2026-11-30 is in the future \(today is 2026-11-28\)$/);
  refuses((doc) => { doc.sources[1].checked = '2026-02-30'; }, /checked 2026-02-30 is not a real date$/);
  refuses((doc) => { doc.sources[1].checked = '28 November 2026'; }, /\.checked: "28 November 2026" does not match /);
  refuses((doc) => { doc.updated = '2027-01-01'; }, /^updated: 2027-01-01 is in the future/);
});

check('record and informs name live rows; a record may name a person; a removed id names its successor', () => {
  refuses((doc) => { doc.sources[0].record = 'no-such-row'; }, /record names 'no-such-row', which is not a row in data\/landscape-source\/ \(a person is person:<id>\)$/);
  refuses((doc) => { doc.sources[0].record = 'old-tool'; }, /record names 'old-tool', which was removed \(data\/retired-ids\.json\); its successor is 'example-tool'$/);
  refuses((doc) => { doc.sources[1].informs = ['gone-course']; }, /informs names 'gone-course', which was removed \(data\/retired-ids\.json\)$/);
  refuses((doc) => { doc.sources[1].informs = ['example-course', 'example-tool']; }, /informs repeats its record 'example-tool'$/);
  refuses((doc) => { doc.sources[2].record = 'person:nobody-example'; }, /record names person:nobody-example, who is not in data\/people\.json$/);
  refuses((doc) => { doc.sources[1].informs = ['person:ada-example']; }, /\.informs\[0\]: "person:ada-example" does not match /);
});

check('a source id is never a row id or a person id', () => {
  refuses((doc) => { doc.sources[1].id = 'example-course'; }, /has the id of the row 'example-course': give the source its own id/);
  refuses((doc) => { doc.sources[2].id = 'ada-example'; }, /has the id of the person 'ada-example': give the source its own id/);
});

check('a schema keyword the validator does not implement is an error, never ignored', () => {
  const extended = structuredClone(schema);
  extended.$defs.source.properties.priority.minimum = 1;
  assert.throws(() => schemaProblems(extended, valid()), /unsupported schema keyword 'minimum'/);
  const open = structuredClone(schema);
  open.additionalProperties = true;
  assert.throws(() => schemaProblems(open, valid()), /additionalProperties must be false/);
});

check('the command exits 1 with one line per problem, and 2 on a usage error', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sources-test-'));
  try {
    const file = path.join(scratch, 'sources.json');
    const doc = JSON.parse(fs.readFileSync(path.join(projectRoot, SOURCES_FILE), 'utf8'));
    doc.sources.push({...doc.sources[0]});
    fs.writeFileSync(file, JSON.stringify(doc));
    const result = spawnSync(process.execPath, [path.join(projectRoot, 'scripts', 'validate-sources.mjs'), '--file', file], {cwd: projectRoot, encoding: 'utf8'});
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, new RegExp(`uses the id of sources\\[0\\] \\(${doc.sources[0].id}\\)`));
    assert.match(result.stderr, /validate-sources: 2 problem\(s\) in /, 'the duplicate id and the duplicate url');
    const usage = spawnSync(process.execPath, [path.join(projectRoot, 'scripts', 'validate-sources.mjs'), '--today', '28 November'], {cwd: projectRoot, encoding: 'utf8'});
    assert.equal(usage.status, 2);
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
});

// ---- the activity reader (scripts/sources-activity.mjs), without the network ------------

check('the activity reader finds the newest date in RSS, Atom, JSON and HTML, and ignores dates after tomorrow', () => {
  const now = new Date('2026-11-28T12:00:00Z');
  assert.equal(newestDate('<rss><item><pubDate>Tue, 25 Nov 2026 09:00:00 GMT</pubDate></item><item><pubDate>Mon, 03 Nov 2026 09:00:00 GMT</pubDate></item></rss>', now), '2026-11-25');
  assert.equal(newestDate('<feed><entry><updated>2026-11-27T10:00:00Z</updated></entry><entry><published>2026-10-01T10:00:00Z</published></entry></feed>', now), '2026-11-27');
  assert.equal(newestDate('{"feed":[{"post":{"indexedAt":"2026-11-26T08:00:00.000Z"}}]}', now), '2026-11-26');
  assert.equal(newestDate('<div class="tgme_widget_message"><time datetime="2026-11-24T18:31:00+00:00" class="time">18:31</time></div>', now), '2026-11-24');
  assert.equal(newestDate('<updated>2027-03-01T00:00:00Z</updated><updated>2026-11-20T00:00:00Z</updated>', now), '2026-11-20', 'a date after tomorrow is ignored');
  assert.equal(newestDate('<p>no dates here</p>', now), null);
  assert.equal(newestDate('{"offers":[{"addedDate":"2026-11-27","deadline":"2027-06-30"}]}', now), '2026-11-27', 'an offer list\'s added date counts; its future deadline does not');
  assert.equal(newestDate('{"data":[{"id":"a","created":1794787200},{"id":"b","created":1790000000}]}', now), '2026-11-16', 'Unix seconds');
  assert.equal(newestDate('<relative-time datetime="2026-11-21T10:00:00Z">Nov 21</relative-time>', now), '2026-11-21', 'GitHub writes commit dates as relative-time');
  // Only a feed can show that a source went quiet; a page may quote old dates.
  assert.ok(isFeed('<?xml version="1.0"?><rss version="2.0">'));
  assert.ok(isFeed('{"feed":[]}'));
  assert.ok(!isFeed('<!doctype html><html><body><time datetime="2021-01-01">old</time>'));
  // A GitHub list is read from its commit feed, never its README page.
  assert.equal(readTarget({kind: 'github-list', url: 'https://github.com/owner/awesome-thing'}), 'https://github.com/owner/awesome-thing/commits.atom');
  assert.equal(readTarget({kind: 'github-list', url: 'https://github.com/owner/awesome-thing', feed: 'https://example.org/feed.xml'}), 'https://example.org/feed.xml');
  assert.equal(readTarget({kind: 'blog', url: 'https://example.org/'}), 'https://example.org/');
  const scripts = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8')).scripts;
  assert.equal(scripts['sources:activity'], 'node scripts/sources-activity.mjs');
  assert.doesNotMatch(scripts.check, /sources:activity/, 'it needs the network, so npm run check does not run it');
});

// ---- a rename of a row a source names ---------------------------------------------------

check('a rename of a row a source names is refused until maintenance/sources.json names the new id', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(projectRoot, SOURCES_FILE), 'utf8'));
  const copy = copyRepository(projectRoot, 'sources-rename-');
  try {
    // A map-only row (a hub row's id is its page path, which a rename does not change).
    const map = new Map();
    const manifest = JSON.parse(fs.readFileSync(path.join(copy.root, 'data/landscape-source/manifest.json'), 'utf8'));
    for (const category of manifest.categories) {
      for (const rel of category.subcategories) {
        for (const item of JSON.parse(fs.readFileSync(path.join(copy.root, 'data/landscape-source', rel), 'utf8')).items) {
          if (item.kind === 'map-only' && item.status !== 'retired') map.set(item.id, item);
        }
      }
    }
    const named = doc.sources.find((source) => typeof source.record === 'string' && map.has(source.record));
    assert.ok(named, 'some source names a map-only row');
    const request = path.join(copy.scratch, 'rename.json');
    fs.writeFileSync(request, JSON.stringify({
      version: 1, id: `${today}-rename-${named.record}`.slice(0, 80), title: 'Rename a row a monitoring source names', actor: {kind: 'human', name: 'test'},
      operations: [{op: 'rename', id: named.record, to: `${named.record}-renamed`, reason: 'A test of the reference check.'}],
    }));
    const result = spawnSync(process.execPath, ['scripts/hub.mjs', 'plan', request, '--no-hubmatch', '--today', today], {cwd: copy.root, encoding: 'utf8'});
    assert.equal(result.status, 1, `${result.stdout}${result.stderr}`);
    assert.match(result.stdout, new RegExp(`maintenance/sources\\.json:\\d+ \\(code\\) still names '${named.record}': "record": "${named.record}", — edit it in the same change`));
  } finally {
    copy.cleanup();
  }
});

console.log(`Monitoring registry tests passed (${passed}): the registry is valid and at least half discovery; ids, urls, enums, roles, X accounts and feeds, people, dates, probation, record and informs ids, source ids apart from row ids, unsupported schema keywords, the command's exits, a rename refused until the registry follows, and the activity reader's dates.`);
