// Where an area's guide lives: /explore/<topic>.
//
// One copy, read by the guides view that registers the eighteen routes
// (plugins/explore-views/guides.js) and by the pages that link a selected
// topic to its guide (/landscape and /learning, "See the whole area"). Those
// pages filter in the browser, so their links are rendered after hydration and
// the build's broken-link check never sees them; this one function is what
// keeps the two sides on the same address, and scripts/explore-tests/guides.mjs
// checks it against the routes the view declares.

/** '/explore/<topic>' for a topic key (a TOPIC_LABELS key). */
function areaGuidePath(topic) {
  return `/explore/${topic}`;
}

module.exports = {areaGuidePath};
