// How each kind of connection relates to a chosen word, in a few words: the
// caption under a lane on /explore's stage ("similar · same maker").
//
// One table for the build and the page (2026-11-12). The group types are
// made by explore-connections.js, which refuses to emit one without a caption
// here, so a new type can never reach the page as a raw slug. The page
// imports this file ('@site/plugins/lib/explore-relations'); `first` is the
// word's "Do this first", which is not a group.
const RELATION_CAPTIONS = {
  first: 'do this first',
  'made-by': 'made by',
  'part-of': 'part of',
  similar: 'similar',
  'ways-in': 'ways in',
  'gives-access': 'gives access',
  'learn-more': 'read next',
  lists: 'lists it',
  'related-areas': 'related areas',
  ideas: 'ideas behind it',
  uses: 'tools for it',
  courses: 'courses',
  'related-tools': 'related',
  'same-list': 'on the same list',
  'same-group': 'nearby',
  teaches: 'teaches it',
  'from-maker': 'same maker',
  docs: 'documentation',
  'in-group': 'in this group',
  'used-in': 'used in',
  'same-area': 'same area',
  'used-by': 'uses it',
  'related-ideas': 'related',
  'related-offers': 'offers',
  tools: 'tools for it',
  learn: 'to learn it',
  research: 'research',
  people: 'people',
  'their-work': 'their work',
  'named-in': 'named in',
  start: 'start here',
  'used-with': 'used with',
  'try-it': 'where to try it',
};

/** The group types in `details` that have no caption, sorted. */
function uncaptioned(details) {
  const types = new Set(Object.values(details).flatMap((detail) => detail.groups.map((group) => group.type)));
  return [...types].filter((type) => !Object.hasOwn(RELATION_CAPTIONS, type)).sort();
}

/**
 * The same connection read after a LANE's name, where several words share it:
 * "Tools that use it", "People to follow". The captions above are read after
 * ONE word (the peek line: "Lovable · uses it · Tool"), and under a lane they
 * read "Tools uses it" and "People people" (review 2026-11-19).
 */
const LANE_CAPTIONS = {
  'used-by': 'that use it',
  people: 'to follow',
};

module.exports = {RELATION_CAPTIONS, LANE_CAPTIONS, uncaptioned};
