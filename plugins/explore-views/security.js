// /explore/security — the security board: every entry on the Hub's security
// shelves and tracks, arranged by the habits the handbook's security chapter
// teaches. The projection and its checks are plugins/lib/explore-security.js;
// the authored input is data/explore/sections/securityRows.json.

const {projectSecurity, securityRowsProblems, deriveSecurityRows} = require('../lib/explore-security.js');

module.exports = {
  id: 'security',
  component: '@site/src/components/ExploreSecurity',
  routes: [{path: '/explore/security', module: 'explore-security.json', link: 'security'}],
  project: (model) => projectSecurity(model.sections.securityRows, model),
  // The spec's budget for this board: one page, about 45 cells, named
  // entries capped at three per group.
  maxGzipKiB: 20,
  sitemap: {
    since: '2026-09-29',
    routes: 1,
    reason:
      'One page that gathers the entries on the Hub\'s security shelves and tracks from all three pillars under the eight habits of the handbook security chapter, so a reader finds the control, the test, the standard, the lab and the funding for one habit side by side (reader task J3). Kept in the final set of 2026-09-29 (20 routes: /explore, 18 area guides and this board).',
  },
  // No footer door (2026-09-29): the footer keeps the /explore landing. This
  // page's doors are the security chapter and the safe-agents route, which
  // each link it near the top, the area guides' security step and the
  // landing (exploreLinks.security).
  e2e: [{path: '/explore/security', name: 'the security board', minChars: 2500}],
  registry: {
    section: 'securityRows',
    check: securityRowsProblems,
    derive: deriveSecurityRows,
  },
  // The chapter whose H2s are the rows, and the route whose rungs they cite.
  docPages: (data) => (data ? [data.chapter, data.route?.page].filter(Boolean) : []),
};
