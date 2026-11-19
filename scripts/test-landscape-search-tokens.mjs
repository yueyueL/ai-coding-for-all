// Exact equivalence, not a relevance score: every weighted token and query
// answer must agree before fact prose can move out of the search request.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {TOPIC_LABELS, weightedTokens, selectLandscapeQuery} from '../src/lib/landscapeFilter.ts';
import {decodeLandscapeSearchIndex} from '../src/lib/landscapeSearchTokens.ts';

const require = createRequire(import.meta.url);
const {buildLandscapeSearchIndex} = require('../plugins/lib/landscape-search-index.js');
const folder = path.join(process.cwd(), '.docusaurus/materials-index/default');
for (const file of ['landscape.json', 'landscape-facts.json', 'landscape-search-tokens.json']) {
  assert.ok(fs.existsSync(path.join(folder, file)), `${file} is missing; run npm run build first`);
}
const read = (file) => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
const slim = read('landscape.json');
const facts = read('landscape-facts.json');
const encoded = read('landscape-search-tokens.json');
assert.deepEqual(encoded, buildLandscapeSearchIndex(slim, facts, TOPIC_LABELS), 'the emitted search index matches its canonical projection');
const decoded = decodeLandscapeSearchIndex(encoded);
const fullRecords = [];
const tokenRecords = [];
let residualRows = 0;
const mapEntries = (weights) => [...weights].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
for (const category of slim.categories) for (const shelf of category.subcategories) for (const row of shelf.items) {
  const full = {...row, facts: facts[row.id] ?? row.facts};
  const token = Object.hasOwn(decoded, row.id) ? {...row, factTokens: decoded[row.id]} : {...row};
  assert.deepEqual(mapEntries(weightedTokens(token, shelf.label)), mapEntries(weightedTokens(full, shelf.label)), `${row.id}: every token and weight survives`);
  fullRecords.push({key: row.id, item: full, shelfLabel: shelf.label});
  tokenRecords.push({key: row.id, item: token, shelfLabel: shelf.label});
  if (Object.hasOwn(decoded, row.id)) residualRows += 1;
}
assert.equal(residualRows, Object.keys(facts).length, 'every deferred fact row has a search projection');

const fixture = JSON.parse(fs.readFileSync('scripts/fixtures/entry-findability.json', 'utf8'));
assert.ok(Array.isArray(fixture.rows) && fixture.rows.length > 0, 'the established findability holdout is present');
const fixtureQueries = fixture.rows.map((item) => item.query).filter(Boolean);
const queries = [...new Set([...fixtureQueries, 'grok bot', 'nonprofit git hosting berlin', 'free python course', 'learn to code', 'screen reader', 'api key', 'pull requests', 'open weights', 'run jupyter on mi300x gpus'])];
for (const query of queries) {
  const actual = selectLandscapeQuery(tokenRecords, query);
  const expected = selectLandscapeQuery(fullRecords, query);
  assert.deepEqual({...actual, keys: [...actual.keys]}, {...expected, keys: [...expected.keys]}, `same literal, related, count and order for ${query}`);
}

// Joining already-tokenized words would invent an API-key phrase and change
// it to "secret". The parser must consume these tokens without a second pass.
const separate = {name: 'Boundary control', facts: [{value: 'API access with a separate key'}]};
const packed = buildLandscapeSearchIndex({categories: [{subcategories: [{label: 'Control', items: [{...separate, id: 'boundary'}]}]}]}, {boundary: separate.facts}, TOPIC_LABELS);
const boundary = decodeLandscapeSearchIndex(packed).boundary;
assert.ok(boundary.includes('api') && boundary.includes('key'));
assert.equal(boundary.includes('secret'), false);
assert.deepEqual(mapEntries(weightedTokens({...separate, facts: [], factTokens: boundary}, 'Control')), mapEntries(weightedTokens(separate, 'Control')));

// The cache must invalidate when the real deferred attachments arrive.
const changing = {name: 'Cache control', facts: []};
const empty = weightedTokens(changing, 'Control');
assert.equal(weightedTokens(changing, 'Control'), empty, 'unchanged metadata reuses the weighted map');
changing.facts = [{value: 'zebracachetoken'}];
assert.equal(weightedTokens(changing, 'Control').get('zebracachetoken'), 0.75);
changing.factTokens = ['residualcachetoken'];
assert.equal(weightedTokens(changing, 'Control').get('residualcachetoken'), 0.75);
assert.equal(weightedTokens(changing, 'Control').has('zebracachetoken'), false);
changing.summary = 'residualcachetoken';
assert.equal(weightedTokens(changing, 'Control').get('residualcachetoken'), 4, 'a stronger field keeps its original weight');
assert.throws(() => decodeLandscapeSearchIndex({dictionary: ['only'], rows: {broken: [1]}}), /Invalid Landscape search token/);

const bytes = (data) => gzipSync(JSON.stringify(data), {level: 6}).length;
assert.ok(bytes(encoded) < bytes(facts) * 0.5, 'the search projection materially reduces the deferred download');
console.log(`Landscape search tokens: ${fullRecords.length} weighted maps agree; ${residualRows} deferred rows; ${queries.length} query answers agree.`);
console.log(`Deferred gzip: ${bytes(facts)} B facts → ${bytes(encoded)} B search tokens.`);
