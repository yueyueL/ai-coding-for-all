import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {loadLandscapeSource} from './lib/landscape-source.mjs';
import {itemHaystack, weightedTokens, selectLandscapeQuery} from '../src/lib/landscapeFilter.ts';
import {buildStandardCard} from '../src/lib/atlasNavigator.ts';

const require = createRequire(import.meta.url);
const codecPath = path.resolve('plugins/lib/catalogue-transport.js');
const {encodeCatalogueTransport, decodeCatalogueTransport} = require(process.env.CATALOGUE_TRANSPORT_CODEC_UNDER_TEST || codecPath);
const {intentKeyFor} = require('../plugins/lib/intent-match.js');
const serialized = (value) => JSON.stringify(value);
const wireCopy = (value) => JSON.parse(serialized(value));
const roundTrip = (input, kind, message) => {
  const restored = decodeCatalogueTransport(wireCopy(encodeCatalogueTransport(input, kind)), kind);
  assert.deepEqual(restored, input, message);
  assert.equal(serialized(restored), serialized(input), `${message}: JSON key/array order and Unicode stay exact`);
  return restored;
};

const fixtureRow = JSON.parse('{"id":"école-コード","name":"École 编程 コード 코딩 العربية","summary":"A source remains a source.","lastChecked":"2026-10-29","linksChecked":"2026-10-29","factsChecked":"2026-10-28","accessChecked":"2026-10-29","languageChecked":"2026-10-29","officialUrl":"https://example.org/école","primarySourceUrl":"https://example.org/primary","links":{"pricing":"https://example.org/pricing","documentation":"https://example.org/docs"},"costEvidenceUrl":"https://example.org/école","accessEvidenceUrl":"https://example.org/primary","languageEvidenceUrl":"https://example.org/docs","logo":"/logos/école-コード.svg","facts":[{"kind":"eligibility","value":"Students, including العربية.","url":"https://example.org/exact-source#terms","checked":"2026-10-29"}],"onSite":[],"access":{"audience":["students"],"excludedCountries":["AQ"]},"future":{"__proto__":{"keep":"data"},"10":"ten","2":"two","constructor":"ordinary data","nullable":null,"ordered":["b","a",0,false]}}');
const fixture = {categories: [{key: 'opportunities', subcategories: [{key: 'student-programmes', items: [fixtureRow, {id: 'empty', facts: [], onSite: [], logo: '/logos/unrelated.png'}]}]}]};
roundTrip(fixture, 'landscape', 'sources, values, unknown metadata and Unicode survive');
assert.equal(Object.prototype.keep, undefined, 'authored prototype keys never change Object.prototype');
const learningFixture = {shelves: [{key: 'courses'}], items: [
  {id: 'α', shelf: 'courses', permalink: '/docs/learn/course#shelf-entry-α', future: {preserve: true}},
  {id: 'β', shelf: 'courses', permalink: '/docs/another#shelf-entry-β'},
  {id: 'γ', shelf: 'courses', permalink: '/docs/own-guide'},
  {id: 'δ', shelf: 'other', permalink: null},
]};
roundTrip(learningFixture, 'learning', 'shelf anchors and exceptional authored addresses survive');
const corrupt = (change, kind = 'landscape', input = fixture) => {
  const value = wireCopy(encodeCatalogueTransport(input, kind));
  change(value);
  assert.throws(() => decodeCatalogueTransport(value, kind), /Invalid catalogue transport/);
};
corrupt((value) => { value.format = 99; });
corrupt((value) => { value.kind = 'unknown'; });
corrupt((value) => { value.extra = 'unknown schema'; });
corrupt((value) => { value.keys.push(value.keys[0]); });
corrupt((value) => { value.keys[0] = 0; });
corrupt((value) => { value.data.unknownAlias = 0; });
corrupt((value) => { value.data.k000 = 0; });
const packedRow = (value) => {
  const alias = (name) => `k${value.keys.indexOf(name).toString(36)}`;
  return {row: value.data[alias('categories')][0][alias('subcategories')][0][alias('items')][0], alias};
};
corrupt((value) => { const {row, alias} = packedRow(value); row[alias('costEvidenceUrl')] = 9; });
corrupt((value) => { const {row, alias} = packedRow(value); row[alias('languageEvidenceUrl')] = ['links', 'missing']; });
corrupt((value) => { const {row, alias} = packedRow(value); delete row[alias('lastChecked')]; });
corrupt((value) => { value.anchors = {}; }, 'learning', learningFixture);
assert.throws(() => decodeCatalogueTransport(encodeCatalogueTransport(fixture, 'landscape'), 'learning'), /unexpected kind/);

if (!process.argv.includes('--fixture-only')) {
  // Current canonical rows cover fields added since the last build. Hub rows
  // acquire IDs from front matter during the build and are checked below in
  // the actual route projections rather than manufacturing IDs here.
  const source = loadLandscapeSource(path.resolve('data/landscape-source'));
  const canonical = {...source, categories: source.categories.map((category) => ({...category, subcategories: category.subcategories.map((shelf) => ({...shelf, items: shelf.items.filter((row) => row.kind === 'map-only')}))}))};
  roundTrip(canonical, 'landscape', 'all current canonical map-only metadata survives');
  const folder = path.resolve('.docusaurus/materials-index/default');
  const requireGenerated = process.argv.includes('--generated');
  for (const [kind, filename, companion] of [['landscape', 'landscape.json', 'landscape-transport.json'], ['learning', 'learning-index.json', 'learning-transport.json']]) {
    const projectionPath = path.join(folder, filename);
    if (!fs.existsSync(projectionPath) && !requireGenerated) continue;
    assert.ok(fs.existsSync(projectionPath), `${filename}: run npm run build first`);
    const projection = JSON.parse(fs.readFileSync(projectionPath, 'utf8'));
    const restored = roundTrip(projection, kind, `${kind}: every generated row, relationship and evidence field survives`);
    const transportPath = path.join(folder, companion);
    if (requireGenerated) assert.ok(fs.existsSync(transportPath), `${companion}: run npm run build first`);
    if (fs.existsSync(transportPath)) {
      const emitted = JSON.parse(fs.readFileSync(transportPath, 'utf8'));
      assert.deepEqual(emitted, encodeCatalogueTransport(projection, kind), `${companion}: the actual browser import matches this build's audit input`);
      assert.equal(serialized(decodeCatalogueTransport(emitted, kind)), serialized(projection), `${companion}: actual emitted metadata and order stay exact`);
    }
    if (kind === 'landscape') {
      const records = (data) => data.categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items.map((item) => ({key: item.id, item, shelfLabel: shelf.label}))));
      const before = records(projection), after = records(restored);
      for (let index = 0; index < before.length; index++) {
        assert.equal(itemHaystack(after[index].item, after[index].shelfLabel), itemHaystack(before[index].item, before[index].shelfLabel));
        assert.deepEqual([...weightedTokens(after[index].item, after[index].shelfLabel)], [...weightedTokens(before[index].item, before[index].shelfLabel)]);
        assert.deepEqual(buildStandardCard(after[index].item), buildStandardCard(before[index].item));
      }
      for (const query of ['', 'free newcomer', 'student credits', 'research grants', 'offline code', 'screen reader', 'École', 'コード', 'العربية']) {
        assert.deepEqual(selectLandscapeQuery(after, query), selectLandscapeQuery(before, query), `${query}: exact/related matches and ranking stay stable`);
      }
      for (let ci = 0; ci < projection.categories.length; ci++) for (let si = 0; si < projection.categories[ci].subcategories.length; si++) {
        const shelf = projection.categories[ci].subcategories[si], decodedShelf = restored.categories[ci].subcategories[si];
        if (shelf.intents) assert.deepEqual(decodedShelf.items.map((row) => intentKeyFor(row, shelf.intents)), shelf.items.map((row) => intentKeyFor(row, shelf.intents)), `${shelf.key}: intent membership remains stable`);
      }
    }
    const gzip = (value) => gzipSync(serialized(value)).length;
    console.log(`${kind} transport: ${gzip(projection)} -> ${gzip(encodeCatalogueTransport(projection, kind))} bytes gzip; exact round-trip`);
  }
  if (!process.env.CATALOGUE_TRANSPORT_CODEC_UNDER_TEST) {
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'catalogue-source-loss-'));
    try {
      const mutantPath = path.join(temporary, 'mutant.cjs');
      fs.writeFileSync(mutantPath, `const codec = require(${JSON.stringify(codecPath)}); module.exports = {...codec, decodeCatalogueTransport(...args) { const data = codec.decodeCatalogueTransport(...args); if (args[1] === 'landscape') delete data.categories[0].subcategories[0].items[0].facts[0].url; return data; }};`);
      const mutant = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), '--fixture-only'], {env: {...process.env, CATALOGUE_TRANSPORT_CODEC_UNDER_TEST: mutantPath}, encoding: 'utf8'});
      assert.notEqual(mutant.status, 0, 'negative control must reject actual decoded fact-link loss');
      assert.match(mutant.stderr, /sources, values, unknown metadata and Unicode survive/, 'the source parity assertion catches the mutant');
    } finally { fs.rmSync(temporary, {recursive: true, force: true}); }
  }
}
console.log('Catalogue transport preserves metadata, sources, order, Unicode, cards and filtering; malformed payloads and source-loss mutant rejected.');
