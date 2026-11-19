// What "retired" means for a landscape row — written once.
//
// Two different states share the word, and the surfaces disagree about which
// one they mean on purpose:
//
//   isTombstone(row)  `status: "retired"` on the record. The row is kept in
//                     data/landscape-source only so the audit ledger keeps its
//                     cardinality and the id cannot be reused; no reader-facing
//                     surface may show it. Two exist on 2026-09-18 (rwaq,
//                     vercel-ai-sdk-docs).
//
//   isRetired(row)    `lifecycle: "retired"` — the thing itself was withdrawn
//                     (a course taken down, a free tier ended). The ROW is
//                     still true and still useful, because a reader who meets
//                     the name elsewhere needs to learn it has gone, so the map
//                     keeps drawing it with its lifecycle line. For a hub row
//                     the lifecycle lives on its docs page as `access_status`;
//                     plugins/materials-index.js projects that into
//                     `lifecycle`, so a PROJECTED row answers here for both
//                     kinds. A raw data/landscape.json hub stub carries no
//                     lifecycle of its own and reads as not retired, which is
//                     what every raw-source caller already did before this
//                     module existed.
//
//   isLive(row)       neither.
//
// WHO USES WHICH, and why (the consumer matrix from the 2026-09-18 design):
//
//   !isTombstone  /landscape, the shelf pages, search, /made-by, llms-full —
//                 they describe what exists, and a retired thing is part of
//                 that answer. Also the homepage totals, topicResourceCounts
//                 and relatedTopics, because they count what /landscape shows.
//   isLive        /learning, the shelf chooser counts, ShelfRoutes counts,
//                 topicLearningCounts, landmark eligibility — they answer
//                 "what can I open today", and a withdrawn course is not an
//                 answer to that.
//
// Until this file, the same two comparisons were typed by hand in seven places
// (`status !== 'retired'`, `lifecycle !== 'retired'`), and nothing made a new
// surface pick the right one. Introduced with NO behaviour change: every caller
// that moved here computes exactly the set it computed before (measured on
// 2026-09-18: 2,945 map-only rows indexed by search, 3,222 rows in llms-full
// and on /made-by, 3,217 rows counted by ShelfRoutes — identical under the old
// comparison and the new predicate). The callers today: materials-index.js,
// lib/relationships.js, scalable-search.js, llms-txt.js, lib/entity-gather.js,
// src/components/ShelfRoutes and scripts/generate-people-topics.mjs.
// scripts/test-learning-filter.mjs pins that each calls the predicate the
// matrix above gives it, and that nothing else under plugins/ or src/ types
// the comparison by hand. CommonJS so the build plugins can require it; ESM
// scripts load it with createRequire, and TypeScript under src/ imports it as
// '@site/plugins/lib/row-state' (allowJs).

function isTombstone(row) {
  return Boolean(row) && row.status === 'retired';
}

function isRetired(row) {
  return Boolean(row) && row.lifecycle === 'retired';
}

function isLive(row) {
  return Boolean(row) && !isTombstone(row) && !isRetired(row);
}

/** A tool's `check` note that says the PROJECT is quiet or ending, not just
 * that its versions move quickly. The map's status chip (MapTile
 * mapStatusText), preview availability (src/lib/landscapeFilter.ts) and the
 * Explore index's marks (explore-discovery-input.js) share this one
 * judgement; it lives here so the build plugins require the same function
 * the pages import (2026-11-12: the index had a copy of its body). */
const DORMANT_NOTE =
  /archived|dormant|no longer (?:actively )?maintained|read-only|no supported release|backend is retired|announces deprecation|no push since|cadence is unclear/i;

/** On a TOOL, `check` mostly flags version churn on a healthy product ("v0.26
 * was current; pin a version"). Such a row is as available as an open one; it
 * is withheld from previews only when its note says the project is quiet. On
 * resources and opportunities `check` keeps its plain meaning: availability
 * is uncertain.
 * @param {{lifecycle?: string | null, lifecycleNote?: string | null}} item
 * @param {string | null} pillar
 * @returns {boolean} */
function versionChurnOnly(item, pillar) {
  return pillar === 'tools' && item.lifecycle === 'check' && !DORMANT_NOTE.test(item.lifecycleNote ?? '');
}

module.exports = {isTombstone, isRetired, isLive, DORMANT_NOTE, versionChurnOnly};
