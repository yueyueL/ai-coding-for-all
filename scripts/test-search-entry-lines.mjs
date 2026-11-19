// A catalogue row's one line under its name on the search results page
// (plugins/search-entry-lines.js): every row the search index names has its
// summary in exactly the chunk the page will ask for, nothing else is in
// there, and a chunk stays small enough to fetch for the rows on screen.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {searchEntryLines, lineBuckets} = require('../plugins/search-entry-lines.js');
const {SEARCH_ENTRY_LINE_BUCKETS, searchEntryLineBucket, searchEntryLineLoaders} = require('../plugins/lib/search-entry-line-buckets.js');
const {isTombstone} = require('../plugins/lib/row-state.js');

// What one chunk may weigh, gzipped: a results page shows ten rows, so at
// most ten chunks. Measured 2026-11-19: 5.1 to 7.0 KiB.
const BUCKET_GZIP_CEILING = 12 * 1024;

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

const landscape = JSON.parse(fs.readFileSync(path.join(root, 'data', 'landscape.json'), 'utf8'));
const rows = landscape.categories.flatMap((category) => category.subcategories.flatMap((sub) => sub.items));
const named = rows.filter((row) => row.kind === 'map-only' && !isTombstone(row));
const lines = searchEntryLines(landscape);
const buckets = lineBuckets(lines);

check(buckets.length === SEARCH_ENTRY_LINE_BUCKETS, `expected ${SEARCH_ENTRY_LINE_BUCKETS} buckets, got ${buckets.length}`);
check(named.length > 3000, `the catalogue should name thousands of rows, found ${named.length}`);

// Every named row with a summary: its own words, in the one chunk its id maps to.
let withLine = 0;
for (const row of named) {
  const summary = typeof row.summary === 'string' ? row.summary.trim() : '';
  if (!summary) continue;
  withLine += 1;
  const home = searchEntryLineBucket(row.id);
  check(buckets[home][row.id] === summary, `${row.id}: its line is not its summary in bucket ${home}`);
  check(buckets.every((bucket, index) => index === home || !Object.hasOwn(bucket, row.id)), `${row.id}: found in a second bucket`);
}
check(withLine === Object.keys(lines).length, `lines hold ${Object.keys(lines).length} rows, the catalogue names ${withLine} with a summary`);
check(withLine >= named.length * 0.99, `${named.length - withLine} named rows have no summary to show`);

// Nothing else rides along: every line belongs to a row the index names. (A
// row with its own page has a description in the index already and carries
// no id here; a tombstone is on no reader-facing surface. The controls below
// hold both rules on rows made for them.)
const namedIds = new Set(named.map((row) => row.id));
for (const id of Object.keys(lines)) check(namedIds.has(id), `${id} has a search line but is not a row the index names`);
for (const row of rows) {
  if (isTombstone(row) && row.id) check(!Object.hasOwn(lines, row.id), `${row.id} is a tombstone and must not have a search line`);
}
const controls = {
  categories: [{
    subcategories: [{
      items: [
        {kind: 'map-only', id: 'kept', summary: '  Kept, trimmed.  '},
        {kind: 'map-only', id: 'gone', summary: 'A tombstone.', status: 'retired'},
        {kind: 'hub', permalink: '/docs/x', id: 'hub-row', summary: 'Has its own page.'},
        {kind: 'map-only', id: 'empty', summary: '   '},
      ],
    }],
  }],
};
check(JSON.stringify(searchEntryLines(controls)) === JSON.stringify({kept: 'Kept, trimmed.'}), `controls: got ${JSON.stringify(searchEntryLines(controls))}`);
let threw = false;
try {
  searchEntryLines({});
} catch {
  threw = true;
}
check(threw, 'a landscape without categories must be refused, not read as empty');

// A row keeps its chunk: the bucket of an id depends on the id alone (FNV-1a
// over its characters, modulo the bucket count), so these stay where they
// are whatever rows are added. Changing the hash or the count moves every
// row at once and must be meant.
const PINNED = {termux: 10, 'cloudflare-for-students': 3, 'kiroween-2026': 42, x: 39, '日本語': 46};
for (const [id, expected] of Object.entries(PINNED)) {
  const bucket = searchEntryLineBucket(id);
  check(Number.isInteger(bucket) && bucket >= 0 && bucket < SEARCH_ENTRY_LINE_BUCKETS, `${id}: bucket ${bucket} is out of range`);
  check(bucket === expected, `${id}: bucket ${bucket}, pinned ${expected}`);
}

// The loaders name each chunk once, in order.
const loaders = searchEntryLineLoaders();
const imported = [...loaders.matchAll(/import\(\/\* webpackChunkName: "search-entry-lines\.(\d+)" \*\/ "\.\/search-entry-lines-(\d+)\.json"\)/g)];
check(imported.length === SEARCH_ENTRY_LINE_BUCKETS, `the loaders import ${imported.length} chunks`);
check(imported.every((match, index) => Number(match[1]) === index && Number(match[2]) === index), 'the loaders are not in bucket order');

// A chunk stays small.
const weights = buckets.map((bucket) => zlib.gzipSync(JSON.stringify(bucket)).length);
const heaviest = Math.max(...weights);
check(heaviest <= BUCKET_GZIP_CEILING, `a chunk weighs ${heaviest} bytes gzip, over the ${BUCKET_GZIP_CEILING} ceiling: raise SEARCH_ENTRY_LINE_BUCKETS`);

if (failures.length > 0) {
  console.error(`search entry lines: ${failures.length} failure(s)`);
  for (const failure of failures.slice(0, 20)) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(
  `search entry lines: ${withLine} of ${named.length} catalogue rows have their line, in ${SEARCH_ENTRY_LINE_BUCKETS} chunks of ${Math.round(Math.min(...weights) / 102.4) / 10}–${Math.round(heaviest / 102.4) / 10} KiB gzip; hub rows and tombstones are left out.`,
);
