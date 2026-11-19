'use strict';

// Shared by the build and the browser: which chunk holds a catalogue row's
// one line for the search results page (plugins/search-entry-lines.js). The
// same FNV-1a scheme as plugins/lib/explore-detail-buckets.js: a stable id
// keeps its row in the same small chunk when other rows are added.
const SEARCH_ENTRY_LINE_BUCKETS = 48;

function searchEntryLineBucket(id) {
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
  return hash % SEARCH_ENTRY_LINE_BUCKETS;
}

function searchEntryLineLoaders() {
  return 'export default [\n' + Array.from({length: SEARCH_ENTRY_LINE_BUCKETS}, (_, bucket) =>
    `  () => import(/* webpackChunkName: "search-entry-lines.${bucket}" */ "./search-entry-lines-${bucket}.json"),`,
  ).join('\n') + '\n];\n';
}

module.exports = {SEARCH_ENTRY_LINE_BUCKETS, searchEntryLineBucket, searchEntryLineLoaders};
