// Exact source text/body equivalence, not a relevance benchmark. The request
// boundaries are exercised separately by Playwright against the built site.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import {TOPIC_LABELS, matchesQuery} from '../src/lib/landscapeFilter.ts';
import {EMPTY_QUERY, personHaystack, selectPeople, facetCounts} from '../src/lib/peopleFilter.ts';
import {decodeLandscapeSearchIndex as decodeSearchWords} from '../src/lib/landscapeSearchTokens.ts';
const require = createRequire(import.meta.url);
const {normalizeSearchText} = require('../plugins/lib/landscape-related.js');
const {PEOPLE_EVIDENCE_BUCKETS, peopleEvidenceBucket} = require('../plugins/lib/people-evidence-buckets.js');
const {buildPeopleEvidenceProjection, peopleEvidenceLoaders} = require('../plugins/lib/people-search-index.js');
const peopleEvidencePlugin = require('../plugins/people-evidence.js');
const people = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/people.json'), 'utf8')).people;
const projection = buildPeopleEvidenceProjection(people);
const decoded = decodeSearchWords(projection.search);
const textById = Object.fromEntries(Object.entries(decoded).map(([id, words]) => [id, words.join(' ')]));
const fullSources = Object.fromEntries(people.map((person) => [person.id, person.evidence]));
assert.equal(projection.buckets.length, PEOPLE_EVIDENCE_BUCKETS);
assert.equal(projection.buckets.reduce((sum, bucket) => sum + Object.keys(bucket).length, 0), people.length, 'each canonical ID belongs to exactly one bucket');
assert.deepEqual(Object.assign({}, ...projection.buckets), fullSources, 'all complete source arrays/URLs/order survive');
assert.equal(Object.keys(decoded).length, people.length);
for (const person of people) {
  assert.deepEqual(projection.buckets[peopleEvidenceBucket(person.id)][person.id], person.evidence, `${person.id}: build/browser shared bucket selection`);
  const normalized = normalizeSearchText(person.evidence.map((item) => item.shows).join(' '));
  const words = [...new Set(normalized.split(/\s+/).filter(Boolean))].sort();
  assert.deepEqual(decoded[person.id], words, `${person.id}: every entire normalized chunk survives`);
  assert.equal(normalizeSearchText(textById[person.id]), textById[person.id], `${person.id}: decoded normalization is idempotent`);
}
assert.deepEqual(buildPeopleEvidenceProjection(people), projection, 'projection is deterministic');
assert.throws(() => buildPeopleEvidenceProjection([people[0], people[0]]), /Duplicate person/);

// Existing substring, accent, Kana and glued-compound semantics survive.
// Punctuation and zero-width text must not be silently discarded by a word
// tokenizer. A source URL is not part of personHaystack and stays unsearched.
const fixture = {id: 'punctuation-control', name: 'Control', role: '', publishes: 'profile-word', purpose: 'learn', personType: 'educator', primaryPlatform: 'site', topics: [], links: {}, checked: '2026-01-01', evidence: [{url: 'https://unsearched.example/zzunsearchable', shows: 'C++ and .NET café Straße マナビDX 中文智能系统 prefix/suffix nonbreaking\u00a0space line\u2028break zero\u200bwidth 👩‍💻'}]};
const all = [...people, fixture];
const allDecoded = decodeSearchWords(buildPeopleEvidenceProjection(all).search);
const allText = Object.fromEntries(Object.entries(allDecoded).map(([id, words]) => [id, words.join(' ')]));
const slim = all.map(({evidence, ...person}) => person);
const cached = all.map((person, index) => index % 4 === 0 ? person : {...person, evidence: undefined});
const queries = ['backpropagation', 'python backpropagation', 'simonw', 'MCP', '機械学習', 'データ', '中文', 'C++', '.NET', 'cafe', 'straße', 'マナビ', '智能系统', '中文系统', 'prefix/suffix', 'nonbreaking space', 'line break', 'zero\u200bwidth', '👩‍💻', 'zzunsearchable', 'profile-word café', ' prefixes '];
for (const search of queries) {
  const query = {...EMPTY_QUERY, search};
  assert.deepEqual(selectPeople(slim, query, TOPIC_LABELS, undefined, allText), selectPeople(all, query, TOPIC_LABELS).map(({evidence, ...person}) => person), `${search}: canonical result IDs/order and profiles agree`);
  const ids = (rows) => rows.map((person) => person.id);
  assert.deepEqual(ids(selectPeople(cached, query, TOPIC_LABELS, undefined, {})), ids(selectPeople(slim, query, TOPIC_LABELS)), `${search}: cached card bodies cannot alter profile-only results`);
  for (const facet of ['purpose', 'personType', 'platform', 'topic', 'language', 'region', 'reach', 'made']) {
    assert.deepEqual(facetCounts(slim, query, facet, TOPIC_LABELS, undefined, allText), facetCounts(all, query, facet, TOPIC_LABELS), `${search}: ${facet} counts agree`);
    assert.deepEqual(facetCounts(cached, query, facet, TOPIC_LABELS, undefined, {}), facetCounts(slim, query, facet, TOPIC_LABELS), `${search}: ${facet} profile-only counts ignore cached bodies`);
  }
}
assert.equal(matchesQuery(personHaystack(fixture, TOPIC_LABELS, allText[fixture.id]), '中文系统'), true);
assert.equal(matchesQuery(personHaystack(fixture, TOPIC_LABELS, allText[fixture.id]), 'zzunsearchable'), false);
assert.equal(personHaystack(fixture, TOPIC_LABELS, '').includes('café'), false, 'an explicitly empty source projection is authoritative');

// Exercise actual plugin output without writing or requiring .docusaurus.
const plugin = peopleEvidencePlugin({siteDir: process.cwd()});
const content = await plugin.loadContent();
const emitted = new Map();
await plugin.contentLoaded({content, actions: {createData: async (name, value) => {emitted.set(name, value);}}});
assert.deepEqual(JSON.parse(emitted.get('people-slim.json')).people, people.map(({evidence, ...person}) => person), 'the full eager compact-card contract is preserved');
assert.deepEqual(JSON.parse(emitted.get('people-search-words.json')), projection.search);
assert.equal(emitted.get('people-evidence-loaders.js'), peopleEvidenceLoaders());
for (let index = 0; index < PEOPLE_EVIDENCE_BUCKETS; index += 1) {
  assert.deepEqual(JSON.parse(emitted.get(`people-evidence-${index}.json`)), projection.buckets[index]);
  assert.ok(emitted.get('people-evidence-loaders.js').includes(`webpackChunkName: "people-evidence.${index}"`));
  assert.ok(emitted.get('people-evidence-loaders.js').includes(`"./people-evidence-${index}.json"`));
}
// people-intro.json (2026-10-26, refined after the design critique): for
// each person the introductions show (a lane start or a pick), at most one
// item of their record, verbatim, with its own URL — a piece of work they
// made, never a reviewer's note (an archive, an index, a feed, a profile, a
// count read off a page, a "joined X" post) — and nobody else.
const intro = JSON.parse(emitted.get('people-intro.json'));
const introduced = people.filter((person) => person.startFor?.length || person.landmark);
for (const [id, record] of Object.entries(intro)) {
  const person = introduced.find((row) => row.id === id);
  assert.ok(person, `${id}: an intro record only for someone the page introduces`);
  assert.ok(person.evidence.some((item) => item.url === record.url && item.shows === record.shows), `${id}: the intro record is one of their evidence items, verbatim`);
  assert.doesNotMatch(record.shows, /^(?:HTTP|HEAD request|Header|Feed|RSS|Profile|Channel|Meta description|Blog index|Writing index|Post index|Newsletter archive|Series index|Archive|A dated archive)\b/i, `${id}: the intro record is a piece of work, not a review note`);
  assert.doesNotMatch(record.shows, /when read|fetched|reports? [\d,.]+k? stars|I've joined|I'm joining/i, `${id}: the intro record is not an inventory or an affiliation proof`);
  const path = new URL(record.url).pathname;
  assert.doesNotMatch(path, /\/(?:archive|archives|writing|videos|about|bio)\/?$|(?:feed|rss)\.xml$/i, `${id}: the intro record links one piece of work, not a listing`);
}
// Where a record holds a dated piece of work, that is the one shown: a date
// in the words (a month and a year, or 2026-07-12) or in the URL's path.
const dated = (item) =>
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?(?:\s+\d{1,2},?)?\s+(?:19|20)\d{2}\b|\b\d{4}[-.]\d{2}[-.]\d{2}\b/.test(item.shows) ||
  /\/(?:19|20)\d{2}[/-]\d{1,2}/.test(item.url);
const accepted = (person, item) => Boolean(peopleEvidencePlugin.peopleIntroRecords([{...person, evidence: [item]}])[person.id]);
for (const person of introduced) {
  const record = intro[person.id];
  if (!record || dated(record)) continue;
  assert.ok(
    !person.evidence.some((item) => accepted(person, item) && dated(item)),
    `${person.id}: a dated piece of work exists, so an undated one is not shown`,
  );
}
// The critique's own cases, while the records still hold those items.
const expect = (id, urlPart) => {
  const person = introduced.find((row) => row.id === id);
  if (person?.evidence?.some((item) => item.url.includes(urlPart))) {
    assert.ok(intro[id]?.url.includes(urlPart), `${id}: shows ${urlPart}`);
  }
};
expect('armin-ronacher', '/agentic-coding/');
expect('geoffrey-huntley', '/ralph/');
expect('peter-steinberger', '/just-talk-to-it');
expect('shreya-shankar', '/evals-faq/');
// An editor's choice wins over the rule.
const chosen = introduced.find((person) => (person.evidence?.length ?? 0) > 1);
if (chosen) {
  const last = chosen.evidence.length - 1;
  assert.deepEqual(
    peopleEvidencePlugin.peopleIntroRecords([{...chosen, featuredEvidence: last}])[chosen.id],
    {shows: chosen.evidence[last].shows, url: chosen.evidence[last].url},
    'featuredEvidence overrides the rule',
  );
}
assert.ok(Object.keys(intro).length >= introduced.length * 0.7, 'most introduced people have a piece of work to show');
assert.deepEqual(intro, peopleEvidencePlugin.peopleIntroRecords(people), 'the intro projection is the exported rule');
assert.equal(emitted.size, PEOPLE_EVIDENCE_BUCKETS + 4, 'only slim profiles, search words, intro records, one loader and fixed body buckets are emitted');
const gzip = (data) => gzipSync(JSON.stringify(data), {level: 6}).length;
const fullBytes = gzip(fullSources), searchBytes = gzip(projection.search);
const bucketBytes = projection.buckets.map(gzip);
assert.ok(searchBytes < fullBytes * 0.85, 'first text search materially reduces source transfer');
assert.ok(Math.max(...bucketBytes) < fullBytes * 0.25, 'even the largest first-card bucket materially reduces source transfer');
console.log(`People evidence projection: ${people.length} source arrays and exact chunk sets agree; ${queries.length} matcher queries and eight facets agree; plugin output is complete.`);
console.log(`JSON gzip: ${fullBytes} B full → ${searchBytes} B search; body buckets ${Math.min(...bucketBytes)}–${Math.max(...bucketBytes)} B. Full search + all bodies: ${searchBytes + bucketBytes.reduce((sum, bytes) => sum + bytes, 0)} B (tradeoff, not a saving).`);
