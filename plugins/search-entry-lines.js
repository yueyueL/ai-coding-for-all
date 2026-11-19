'use strict';

// What a catalogue row is, in one line, for the search results page.
//
// The search index carries a catalogue row's NAME only. Its summary was left
// out of that download on purpose (plugins/scalable-search.js: with the
// summaries indexed, the root index went to 109% of its gzip budget, a budget
// kept for readers on metered connections). So a results page of catalogue
// rows was a list of bare names — "Cloudflare for Students", "v0 for
// Students", "Morph for Students", each followed only by "Opportunity ·
// Student offers" — with nothing to choose by (review 2026-11-19: two
// visitors, independently, on the query the home page itself suggests).
//
// The summaries ship here instead: small bucketed chunks, one request per
// bucket a results page needs (plugins/lib/search-entry-line-buckets.js),
// fetched for the rows on screen. They are display only: never indexed,
// never ranked on, and the search index and its budget are untouched.
//
// A MECHANICAL DERIVATION from data/landscape.json, like the names in the
// index: every row scalable-search's addLandscapeEntryDocuments names (a
// map-only row that is not a tombstone), by id, with its own `summary`.

const fs = require('node:fs');
const path = require('node:path');
const {isTombstone} = require('./lib/row-state');
const {SEARCH_ENTRY_LINE_BUCKETS, searchEntryLineBucket, searchEntryLineLoaders} = require('./lib/search-entry-line-buckets');

/** id → summary, for the catalogue rows the search index names. */
function searchEntryLines(landscape) {
  if (!Array.isArray(landscape?.categories)) {
    throw new Error('search-entry-lines: data/landscape.json has no categories array');
  }
  const lines = {};
  for (const category of landscape.categories) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.kind !== 'map-only' || isTombstone(item)) continue;
        const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
        if (summary) lines[item.id] = summary;
      }
    }
  }
  return lines;
}

/** The lines in their buckets, each bucket's keys in a stable order. */
function lineBuckets(lines) {
  const buckets = Array.from({length: SEARCH_ENTRY_LINE_BUCKETS}, () => ({}));
  for (const id of Object.keys(lines).sort()) buckets[searchEntryLineBucket(id)][id] = lines[id];
  return buckets;
}

module.exports = function searchEntryLinesPlugin(context) {
  const landscapeFile = path.join(context.siteDir, 'data', 'landscape.json');
  return {
    name: 'search-entry-lines',
    getPathsToWatch: () => [landscapeFile],
    async loadContent() {
      return JSON.parse(fs.readFileSync(landscapeFile, 'utf8'));
    },
    async contentLoaded({content, actions}) {
      const lines = searchEntryLines(content);
      const buckets = lineBuckets(lines);
      await Promise.all([
        actions.createData('search-entry-line-loaders.js', searchEntryLineLoaders()),
        ...buckets.map((bucket, index) => actions.createData(`search-entry-lines-${index}.json`, JSON.stringify(bucket))),
      ]);
      console.log(`search-entry-lines: ${Object.keys(lines).length} catalogue rows in ${SEARCH_ENTRY_LINE_BUCKETS} buckets`);
    },
  };
};

module.exports.searchEntryLines = searchEntryLines;
module.exports.lineBuckets = lineBuckets;
