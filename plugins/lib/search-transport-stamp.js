const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

// Upstream already hashes Markdown and its package version. These additional
// inputs affect our projected corpus or wire format without changing Markdown.
// Hash bytes and relative names, never checkout paths, mtimes or the clock.
const INPUTS = Object.freeze([
  'data/landscape.json',
  'data/people.json',
  // The search vocabulary (since 2026-11-01; until then it was written in
  // plugins/scalable-search.js, which is hashed below).
  'data/search-aliases.json',
  'docusaurus.config.ts',
  'plugins/scalable-search.js',
  'plugins/lib/row-state.js',
  'plugins/lib/search-transport.js',
  'plugins/lib/search-transport-names.js',
  'plugins/lib/search-transport-stamp.js',
  'plugins/lib/search-body-prose.js',
  'plugins/lib/search-html-adapter.js',
  // What the index stores beside each record (2026-11-11): kinds and facts,
  // glossary definitions, and the Han bigrams the title partition indexes.
  'plugins/lib/search-kinds.js',
  'plugins/lib/search-glossary.js',
  'plugins/lib/search-cjk.js',
  'plugins/lib/dated-windows.js',
  'docs/start-here/glossary.md',
  'src/data/languageLabels.json',
  'src/theme/Mermaid/index.tsx',
  'src/components/ShelfLandscape/index.tsx',
]);

function searchTransportStamp(siteDir) {
  const hash = createHash('sha256');
  for (const relative of INPUTS) {
    const bytes = fs.readFileSync(path.join(siteDir, relative));
    hash.update(`${relative}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest('hex').slice(0, 16);
}

module.exports = {INPUTS, searchTransportStamp};
