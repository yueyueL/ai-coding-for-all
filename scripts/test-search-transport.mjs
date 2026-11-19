import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import './test-search-body-prose.mjs';
import './test-search-stages.mjs';
const require = createRequire(import.meta.url);
const lunr = require('lunr');
const {buildIndex} = require('@easyops-cn/docusaurus-search-local/dist/server/server/utils/buildIndex.js');
const {encodeSearchTransport, decodeSearchTransport, transportFilename} = require(process.env.SEARCH_TRANSPORT_CODEC_UNDER_TEST || '../plugins/lib/search-transport');
const {FORMAT, SEARCH_SIZES_FILE, SEARCH_STAGES_FILE, LEGACY_SEARCH_SIZES_FILE, LEGACY_SEARCH_STAGES_FILE, searchAssetQuery} = require('../plugins/lib/search-transport-names');
const {INPUTS, searchTransportStamp} = require('../plugins/lib/search-transport-stamp');
const {createSearchDownloads} = require('../plugins/lib/search-downloads');
const {combineSearchStages} = require('../plugins/lib/search-stages');
const {writeSearchTransports, SEARCH_CONTEXTS, SEARCH_ALIASES_FILE, parseSearchAliases} = require('../plugins/scalable-search.js');

const documents = [
  [{i: 1, t: 'École 编程 コード 코딩 العربية', u: '/a', d: 'Source checked 2026-10-19.', b: ['Learning']}],
  [{i: 2, t: 'A meaningful heading', p: 1, u: '/a', h: '#heading'}],
  [{i: 3, t: 'An authored description.', p: 1, u: '/a'}],
  [],
  [{i: 4, t: 'Body-only token quaternion and repeated repeated words.', p: 1, u: '/a', h: '#body'}],
];
const fixture = JSON.parse(JSON.stringify(buildIndex(documents, {language: ['en'], removeDefaultStopWordFilter: [], removeDefaultStemmer: false})));
for (const partition of fixture) {
  for (const [, posting] of partition.index.invertedIndex) {
    for (const metadata of Object.values(posting.t)) metadata.position = metadata.position.slice(0, 1);
  }
}
const restored = decodeSearchTransport(JSON.parse(JSON.stringify(encodeSearchTransport(fixture))));
assert.equal(encodeSearchTransport(fixture).format, 2, 'new clients receive the incidence transport');
assert.deepEqual(restored, fixture, 'scores, Unicode, sources, dates, positions and display fields round-trip');
assert.deepEqual(decodeSearchTransport(encodeSearchTransport(fixture, 1)), fixture, 'new decoder retains legacy worker compatibility');
for (let i = 0; i < fixture.length; i++) {
  const before = lunr.Index.load(fixture[i].index);
  const after = lunr.Index.load(restored[i].index);
  for (const [term] of fixture[i].index.invertedIndex) {
    assert.deepEqual(after.search(term), before.search(term), `retrieval changed for ${term}`);
  }
}
assert.throws(() => decodeSearchTransport({...encodeSearchTransport(fixture), format: 0}), /Unsupported/);
const corrupt = encodeSearchTransport(fixture);
corrupt.partitions[0].index.incidences = corrupt.partitions[0].index.incidences.slice(0, -4);
assert.throws(() => decodeSearchTransport(corrupt), /Truncated|Invalid/);
const futureScore = structuredClone(fixture);
futureScore[0].index.fieldVectors[0][1][1] = 0.123456;
assert.throws(() => encodeSearchTransport(futureScore), /precision/, 'new score precision must fail rather than silently lose relevance');
const extraMetadata = structuredClone(fixture);
Object.values(extraMetadata[0].index.invertedIndex[0][1].t)[0].extra = 'do not drop';
assert.throws(() => encodeSearchTransport(extraMetadata), /match position/, 'unknown metadata must not disappear');

const edge = [{documents: [{i: 7, t: 'alpha zeta', u: '/a'}], index: {
  version: '2.3.9', fields: ['t'], pipeline: ['stemmer'],
  // Deliberately unsorted document references and term insertion order. The
  // absent term6 still contributes to the original vector magnitude.
  fieldVectors: [['t/7', [0, 1.234, 4, 0.001, 6, 2.5]], ['t/2', [0, 0.125]]],
  invertedIndex: [['zeta', {_index: 4, t: {7: {position: [[2, 4]]}}}], ['alpha', {_index: 0, t: {2: {position: [[5, 2]]}, 7: {position: [[0, 5]]}}}]],
}}];
const edgeWire = encodeSearchTransport(edge);
assert.deepEqual(decodeSearchTransport(edgeWire), edge, 'orphan dimensions, ordering, zero-position offsets and precise scores survive');
const orphanVector = new lunr.Vector(edge[0].index.fieldVectors[0][1]);
const restoredVector = new lunr.Vector(decodeSearchTransport(edgeWire)[0].index.fieldVectors[0][1]);
assert.equal(restoredVector.magnitude(), orphanVector.magnitude(), 'orphan score must remain in vector norm');
const bytes = (...values) => {
  const result = [];
  for (let value of values) { while (value > 127) { result.push((value % 128) | 128); value = Math.floor(value / 128); } result.push(value); }
  return Buffer.from(result).toString('base64');
};
const malformed = (change, pattern) => {
  const value = structuredClone(edgeWire);
  change(value.partitions[0].index, value);
  assert.throws(() => decodeSearchTransport(value), pattern);
};
malformed((index) => { index.terms[1] = index.terms[0]; }, /duplicate/);
malformed((index) => { index.termIndexes = bytes(0, 0); }, /Duplicate/);
malformed((index) => { index.termIndexes = bytes(4, 0, 1); }, /trailing/);
malformed((index) => { index.incidences = bytes(7, 1, 0, 1234, 0); }, /graph/);
malformed((index) => { index.incidences = bytes(7, 1, 99, 1234, 1, 2); }, /graph/);
malformed((index) => { index.incidences = bytes(7, 1, 0, 1234, 1, 5, 7, 0); }, /Duplicate/);
malformed((index) => { index.incidences = bytes(7, 2, 0, 1234, 1, 5, 0, 1234, 1, 5); }, /increase/);
malformed((index) => { index.incidences = bytes(7, 3, 0, 1234, 1, 5, 4, 1, 3, 4, 2, 2500, 0); }, /counts/, 'removing a complete final row must not pass');
malformed((index) => { index.incidences = Buffer.concat([Buffer.from(index.incidences, 'base64'), Buffer.from([0])]).toString('base64'); }, /Truncated/);
malformed((index) => { index.incidences = Buffer.from([0x87, 0, 0]).toString('base64'); }, /Noncanonical/);
malformed((index) => { index.incidences = Buffer.from([255, 255, 255, 255, 255, 255, 255, 127]).toString('base64'); }, /integer/);
malformed((index) => { index.incidences = '*bad*'; }, /bytes/);
malformed((index) => { index.counts = [2, NaN, 3]; }, /integer/);
malformed((index) => { index.future = 'not discarded'; }, /fields/);
malformed((_index, value) => { value.partitions[0].extra = 'not discarded'; }, /fields/);
for (const change of [
  (value) => { value[0].index.fieldVectors.push(value[0].index.fieldVectors[0]); },
  (value) => { value[0].index.fieldVectors[0][1] = [4, 1, 0, 1]; },
  (value) => { delete value[0].index.invertedIndex[1][1].t[2]; },
  (value) => { value[0].index.invertedIndex[1][1].t[9] = {position: [[1, 1]]}; },
  (value) => { value[0].index.invertedIndex[0][1]._index = 0; },
  (value) => { value[0].index.invertedIndex[0][1].extra = 'not discarded'; },
  (value) => { value[0].index.fieldVectors[0][1][1] = -1; },
]) {
  const value = structuredClone(edge); change(value);
  assert.throws(() => encodeSearchTransport(value), /Duplicate|increase|graph|fields|integer/);
}
assert.equal(transportFilename('search-index-docs-tools.json'), 'search-transport-v2-docs-tools.json');
assert.equal(transportFilename('search-index.json', true), 'search-transport-body-v2.json');
assert.equal(transportFilename('search-index.json', true, 1), 'search-transport-body.json');
assert.equal(searchAssetQuery('search-index{dir}.json?_=abcd', '0123456789abcdef'), '?_=abcd&transport=0123456789abcdef');
assert.throws(() => searchAssetQuery('search-index.json', ''), /stamp/);

const stampDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai4se-search-stamp-'));
try {
  for (const input of INPUTS) { const file = path.join(stampDir, input); fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, input); }
  const stamp = searchTransportStamp(stampDir);
  assert.match(stamp, /^[a-f0-9]{16}$/);
  assert.equal(searchTransportStamp(stampDir), stamp, 'stamp is deterministic, independent of clock');
  for (const input of INPUTS) {
    const file = path.join(stampDir, input);
    fs.appendFileSync(file, ' changed');
    assert.notEqual(searchTransportStamp(stampDir), stamp, `${input} must invalidate the search cache`);
    fs.writeFileSync(file, input);
  }
  fs.rmSync(path.join(stampDir, INPUTS[0]));
  assert.throws(() => searchTransportStamp(stampDir), /ENOENT/, 'missing canonical input cannot get an empty stable stamp');
} finally { fs.rmSync(stampDir, {recursive: true, force: true}); }

// CHANGED 2026-11-01 (words and aliases): the search vocabulary moved from
// plugins/scalable-search.js (an input above since it existed) to
// data/search-aliases.json, so a change to an alias must still invalidate the
// cache: the file is one of the stamp's inputs, by the name the plugin reads.
assert.ok(INPUTS.includes(SEARCH_ALIASES_FILE), `${SEARCH_ALIASES_FILE} feeds the corpus, so it must be a search cache stamp input`);
// ...and the file the plugin reads is checked on the way in: a malformed
// entry fails the build, naming it, instead of quietly indexing less.
{
  const valid = () => ({
    comment: 'c',
    docs: [{note: 'why', routes: {'/docs/a': ['one phrase']}}],
    pages: [{note: 'why', routes: {'/a-page': {title: 'A page', aliases: []}}}],
  });
  const parsed = parseSearchAliases(valid());
  assert.deepEqual(JSON.parse(JSON.stringify(parsed)), {aliases: {'/docs/a': ['one phrase']}, pages: [{route: '/a-page', title: 'A page', aliases: []}], rows: {}},
    'the parsed maps keep the shapes the benchmark hashes: route → aliases, and [{route, title, aliases}]; rows are optional');
  const withRows = {...valid(), rows: [{note: 'why', ids: {'some-row': ['其他名字']}}]};
  assert.deepEqual(JSON.parse(JSON.stringify(parseSearchAliases(withRows))).rows, {'some-row': ['其他名字']}, 'a row id → the names it goes by');
  for (const [label, change, message] of [
    ['an unknown top-level field', (data) => { data.doc = []; }, /unknown field\(s\) doc/],
    ['a group with no note', (data) => { delete data.docs[0].note; }, /docs\[0\] needs a note/],
    ['a route listed twice', (data) => { data.docs.push({note: 'again', routes: {'/docs/a': ['other']}}); }, /'\/docs\/a' is listed twice/],
    ['a route in docs and pages', (data) => { data.pages[0].routes['/docs/a'] = {title: 'A', aliases: []}; }, /'\/docs\/a' is listed twice/],
    ['a docs route outside /docs/', (data) => { data.docs[0].routes['/landscape'] = ['x']; }, /a docs route starts \/docs\//],
    ['a route with a trailing slash', (data) => { data.docs[0].routes['/docs/b/'] = ['x']; }, /is not a site path/],
    ['an untrimmed alias', (data) => { data.docs[0].routes['/docs/a'] = [' padded']; }, /trimmed, non-empty phrases/],
    ['a repeated alias', (data) => { data.docs[0].routes['/docs/a'] = ['x', 'x']; }, /repeats an alias/],
    ['a docs page with no aliases', (data) => { data.docs[0].routes['/docs/a'] = []; }, /lists no aliases/],
    ['a page with no title', (data) => { delete data.pages[0].routes['/a-page'].title; }, /needs its title/],
    ['a page with an unknown field', (data) => { data.pages[0].routes['/a-page'].note = 'x'; }, /unknown field\(s\) note/],
    ['a rows group with no note', (data) => { data.rows = [{ids: {'a-row': ['x']}}]; }, /rows\[0\] needs a note/],
    ['a row listed twice', (data) => { data.rows = [{note: 'a', ids: {'a-row': ['x']}}, {note: 'b', ids: {'a-row': ['y']}}]; }, /'a-row' is listed twice/],
    ['a row id that is a path', (data) => { data.rows = [{note: 'a', ids: {'/landscape': ['x']}}]; }, /is not a row id/],
    ['a row with no names', (data) => { data.rows = [{note: 'a', ids: {'a-row': []}}]; }, /lists no names/],
  ]) {
    const data = valid();
    change(data);
    assert.throws(() => parseSearchAliases(data), message, `refuses ${label}`);
  }
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ai4se-search-wire-'));
let checked = 0;
try {
  const sourceDir = process.env.SEARCH_TRANSPORT_TEST_INDEX_DIR || 'build';
  const files = fs.existsSync(sourceDir) ? fs.readdirSync(sourceDir).filter((name) => /^search-index(?:-[\w-]+)?\.json$/.test(name)) : [];
  if (files.length === 0) fs.writeFileSync(path.join(temp, 'search-index.json'), JSON.stringify(fixture));
  for (const name of files) fs.copyFileSync(path.join(sourceDir, name), path.join(temp, name));
  writeSearchTransports(temp);
  const told = JSON.parse(fs.readFileSync(path.join(temp, SEARCH_SIZES_FILE)));
  const stages = JSON.parse(fs.readFileSync(path.join(temp, SEARCH_STAGES_FILE)));
  const legacyTold = JSON.parse(fs.readFileSync(path.join(temp, LEGACY_SEARCH_SIZES_FILE)));
  const legacyStages = JSON.parse(fs.readFileSync(path.join(temp, LEGACY_SEARCH_STAGES_FILE)));
  for (const name of fs.readdirSync(temp).filter((name) => /^search-index(?:-[\w-]+)?\.json$/.test(name))) {
    const context = name === 'search-index.json' ? '' : SEARCH_CONTEXTS.find((entry) => `search-index-${entry.path.replaceAll('/', '-')}.json` === name)?.path;
    assert.notEqual(context, undefined);
    const original = JSON.parse(fs.readFileSync(path.join(temp, name)));
    const initialBytes = fs.readFileSync(path.join(temp, transportFilename(name)));
    const bodyBytes = fs.readFileSync(path.join(temp, transportFilename(name, true)));
    const initial = decodeSearchTransport(JSON.parse(initialBytes));
    const body = decodeSearchTransport(JSON.parse(bodyBytes));
    assert.equal(initial.length, 4);
    assert.equal(body.length, 1);
    assert.deepEqual([...initial, ...body], original, `${name} complete wire differs`);
    const wrapStages = (parts, offset) => ({
      wrappedIndexes: parts.map((part, type) => ({
        ...part,
        type: type + offset,
        byId: new Map(part.documents.map(doc => [String(doc.i), doc])),
      })),
      zhDictionary: [],
    });
    const combined = combineSearchStages(wrapStages(initial, 0), wrapStages(body, 4));
    assert.deepEqual(combined.wrappedIndexes.map(({type, byId, ...part}) => part),
      original, `${name} coherent title/body identities preserve every partition`);
    // Source-negative guard: handing readers the old full index cannot pass
    // the initial-stage contract, even though every term would still exist.
    assert.ok(initialBytes.length < fs.statSync(path.join(temp, name)).size);
    assert.equal(told[context], gzipSync(initialBytes).length + gzipSync(bodyBytes).length);
    assert.deepEqual(stages[context], {initial: gzipSync(initialBytes).length, body: gzipSync(bodyBytes).length});
    const legacy = [false, true].map((body) => fs.readFileSync(path.join(temp, transportFilename(name, body, 1))));
    assert.deepEqual(legacy.flatMap((bytes) => decodeSearchTransport(JSON.parse(bytes))), original, 'legacy companions stay complete');
    assert.equal(legacyTold[context], legacy.reduce((sum, bytes) => sum + gzipSync(bytes).length, 0));
    assert.deepEqual(legacyStages[context], {initial: gzipSync(legacy[0]).length, body: gzipSync(legacy[1]).length});
    for (const body of [false, true]) {
      const previous = path.join(sourceDir, transportFilename(name, body, 1));
      if (fs.existsSync(previous)) assert.deepEqual(legacy[Number(body)], fs.readFileSync(previous), 'same-corpus v1 companion is byte-identical');
    }
    if (files.length > 0) assert.ok(told[context] < legacyTold[context], `${name} saves actual gzip bytes rather than just changing format`);
    checked++;
  }
} finally { fs.rmSync(temp, {recursive: true, force: true}); }

let attempts = 0;
const retryable = createSearchDownloads(async () => {
  attempts++;
  if (attempts === 1) throw new Error('offline');
  return 'ready';
}, (a, b) => [a, b]);
const first = retryable.first('same');
assert.equal(first, retryable.first('same'), 'concurrent initial fetches deduplicate');
await assert.rejects(first, /offline/);
assert.equal(await retryable.first('same'), 'ready', 'failed promise must be evicted');
assert.equal(attempts, 2);
let bodyAttempts = 0;
let aborted;
const staged = createSearchDownloads(async (_key, body, signal) => {
  if (!body) return 'initial';
  bodyAttempts++;
  if (bodyAttempts > 1) return 'body';
  aborted = signal;
  return new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')), {once: true});
  });
}, (a, b) => [a, b]);
const a = staged.all('same', 'navbar');
const b = staged.all('same', 'page');
assert.equal(a, b, 'body downloads deduplicate across consumers');
await staged.first('same');
await Promise.resolve();
staged.cancel('same', 'navbar');
assert.equal(aborted.aborted, false, 'one owner cannot abort another owner');
staged.cancel('same', 'page');
await assert.rejects(a, {name: 'AbortError'});
assert.equal(await staged.current('same'), 'initial', 'cancel keeps actionable initial index');
assert.deepEqual(await staged.all('same', 'page'), ['initial', 'body'], 'cancelled body can retry');
assert.deepEqual(await staged.current('same'), ['initial', 'body']);
console.log(`Search transport passed: multilingual/source/score round-trip, ${checked} complete indexes, staged telemetry, corruption refusal, retry, deduplication and cancellation.`);
