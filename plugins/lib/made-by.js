// Who publishes a thing — the one vocabulary, for every reader of it.
//
// Hub pages have carried `made_by` since 2026-08-03 (7 values since 08-04);
// map-only rows gained the same facet as `madeBy` on 2026-09-24. Two
// validators check the two spellings (scripts/validate-content.mjs for front
// matter, scripts/validate-landscape.mjs for shelf rows) and the maps print
// and filter it, so the list lives here once: a value added to one validator
// and not the other would let a map filter offer a publisher the other side
// refuses. CommonJS so the build plugins can require it; ESM scripts load it
// with createRequire, and webpack and allowJs read it from src/ as they read
// plugins/lib/row-state.js.
//
// THE DECISION TEST, unchanged from the front-matter rule: WHO CAN LEGALLY
// RELICENSE OR TAKE THE MATERIAL DOWN? A person -> individual; a charity,
// foundation or consortium -> nonprofit; a maintainer collective under open
// governance -> open-project; a company -> product-company when its business
// is the tools/models the material concerns (incl. corporate CSR programmes),
// commercial-publisher when its business is the content itself; a public
// university -> university; a ministry, agency or public programme ->
// government. The evidence is the owner shown on the official page. Course
// material reposted by a student is `individual`, not `university`.

/** In the order a reader scans them: institutions first, then companies. */
const MADE_BY_VALUES = [
  'university',
  'government',
  'nonprofit',
  'open-project',
  'individual',
  'product-company',
  'commercial-publisher',
];

/** For a select: "Published by: A university". */
const MADE_BY_LABELS = {
  university: 'A university',
  government: 'A government',
  nonprofit: 'A nonprofit',
  'open-project': 'An open project',
  individual: 'An individual',
  'product-company': 'A product company',
  'commercial-publisher': 'A commercial publisher',
};

/** The end of a sentence: "Made by a university". Spelled out, not derived:
 * "Made by a Individual" shipped on twelve cards before this was written. */
const MADE_BY_PHRASES = {
  university: 'a university',
  government: 'a government',
  nonprofit: 'a nonprofit',
  'open-project': 'an open project',
  individual: 'an individual',
  'product-company': 'a product company',
  'commercial-publisher': 'a commercial publisher',
};

module.exports = {MADE_BY_VALUES, MADE_BY_LABELS, MADE_BY_PHRASES};
