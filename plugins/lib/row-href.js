// Where a DERIVED RELATIONSHIP link to a landscape row goes — written once.
//
// Every derived relationship on the site ends in a link to a row: "By Simon
// Willison" on a blog, "Learn it:" under a tool, "Replaced by" in a lifecycle
// line, "Mentioned in:" and "About:" on a card, "On the Hub:" on a person.
// Those links — the ones plugins/lib/relationships.js builds — all take their
// destination from here, by this rule:
//
//   hub row                        its own docs page — the explanation we wrote
//   map-only row, shelf has a page `${sectionPage}#shelf-entry-<id>` — the row
//                                  in the company of its shelf, with its full
//                                  evidence card, server-rendered
//   map-only row, no section page  `/landscape?q=<name>#landscape-entry-<id>`
//                                  — the only page that holds it
//
// scripts/validate-build.mjs holds the built /people/evidence/ appendix to
// this rule link by link, so a destination that drifts from it fails there.
//
// WHAT IT DOES NOT (YET) GOVERN. Older row links still build their own
// destination inline, and disagree with this rule in small ways:
//   - the learning projection's `permalink` (plugins/materials-index.js) sends
//     a hub row to its shelf's section page, not its docs page, and a row on a
//     shelf with no section page to nowhere;
//   - the navigator entries (same file) fall back to `/landscape?q=<name>`
//     without the #landscape-entry- fragment.
// Moving them here changes where a reader lands from /learning and the two
// navigators, so it is a behaviour change to be agreed, not a refactor; until
// then, do not read this file as "every row link on the site".
//
// The canonical id is the one every fragment on the site already uses: a
// map-only row's `id`, or for a hub row the last segment of its permalink
// (what #landscape-entry-<id>, intents.starts and the logo files key on).
// People ids live in a separate namespace and never pass through here.
//
// CommonJS so the build plugins can require it; ESM scripts load it with
// createRequire. Pure: it reads nothing from disk, so a caller that has the
// section-page map (plugins/materials-index.js derives it from the docs) can
// answer for any row.

function canonicalRowId(item) {
  if (!item) return null;
  if (item.kind === 'hub') {
    return String(item.permalink ?? '')
      .split('/')
      .filter(Boolean)
      .pop() ?? null;
  }
  return item.id ?? null;
}

/**
 * @param row {kind, id, name, permalink?, shelfKey}
 * @param sectionPageForShelf {shelfKey: permalink} — the page that mounts the
 *   whole shelf, as plugins/materials-index.js resolves it.
 */
function hrefForRow(row, sectionPageForShelf) {
  if (row.kind === 'hub') return row.permalink;
  const section = sectionPageForShelf[row.shelfKey];
  if (section) return `${section}#shelf-entry-${row.id}`;
  return `/landscape?q=${encodeURIComponent(row.name)}#landscape-entry-${row.id}`;
}

/** A `rowHref(id)` over one build's rows. Returns null for an id that is not a
 * row, so a caller drops the link rather than printing one that 404s — the
 * validators, not the renderer, are where a dangling id is reported. */
function createRowHref(rowsById, sectionPageForShelf) {
  return (id) => {
    const row = rowsById.get(id);
    return row ? hrefForRow(row, sectionPageForShelf) : null;
  };
}

/**
 * The name order every page on this site renders in, for lists this module's
 * links are sorted into at build time.
 *
 * A byte-for-byte copy of `compareNamesForRender` in src/lib/landscapeFilter.ts,
 * NOT an import of it: the build runs under plain Node, and CI's Node 22 cannot
 * load a .ts file without --experimental-strip-types. It is five lines of
 * code-unit comparison with no ICU in it, which is the whole point of the
 * original — see the note there on why localeCompare is banned from anything
 * that renders. scripts/test-learning-filter.mjs asserts the two agree.
 */
function compareRowNames(a, b) {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA !== lowerB) return lowerA < lowerB ? -1 : 1;
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * The fragment a row answers to on a page, spelled here because this file is
 * where both forms are already written:
 *
 *   'shelf'      the row's card on the page that mounts its shelf
 *   'landscape'  the row's tile on the map
 *
 * A maintainer tool that reports on these anchors reads their spelling from
 * here rather than carrying a second copy of it (scripts/test-relationships.mjs
 * refuses a copy in scripts/lib/relationship-health.mjs).
 */
function entryAnchor(kind, id) {
  return `#${kind === 'shelf' ? 'shelf' : 'landscape'}-entry-${id}`;
}

module.exports = {canonicalRowId, hrefForRow, createRowHref, compareRowNames, entryAnchor};
