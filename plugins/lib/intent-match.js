// Which reader intent a row answers — written once, for every reader of it.
//
// A shelf's `intents` block (data/landscape-source/<pillar>/<shelf>.json) is a
// list of saved queries; the first whose `match` holds claims the row. Four
// places evaluate it: ShelfRoutes (the chooser's counts), ShelfLandscape (the
// groups a section page renders), scripts/test-shelf-intents.mjs (after the
// build) and scripts/validate-landscape.mjs (before it: a tracked row that
// lands in no group, a start its own predicate places elsewhere). Until
// 2026-09-24 the validator approximated the matcher by reading `match.track`
// alone, which was exact only while every clause was a track; a `cost` or a
// first-N-topics clause would have let the pre-build gate and the page
// disagree. So the predicate lives here, CommonJS so the validator can require
// it and src/lib/shelfIntents.ts re-exports THESE functions (a test asserts
// they are the same objects), and nothing reimplements it.
//
// A clause the matcher does not know would be ignored — every row would
// match it — so `matchProblems` is the closed-set check the validator runs on
// every group before trusting any count.

/** Every clause a `match` may carry. All declared clauses must hold. */
const MATCH_KEYS = ['track', 'topicsAny', 'topicsAnyFirst', 'topicsNone', 'level', 'cost'];

function hasAny(values, allowed) {
  if (!values) return false;
  for (const value of values) if (allowed.includes(value)) return true;
  return false;
}

/**
 * Does this row answer this intent?
 *
 *   track           the row's track is one of these;
 *   level           the row's level is one of these;
 *   cost            the row's cost is one of these (2026-09-24 in the
 *                   validator: "free all the way through" vs "free to start");
 *   topicsAny       the row has at least one of these topics;
 *   topicsAnyFirst  {topics, n}: one of these is among the row's FIRST n
 *                   topics — what the row is mainly about, so a broad intro
 *                   course that lists ai-evaluation third does not land in
 *                   the safety group (2026-09-24);
 *   topicsNone      the row has none of these topics.
 */
function matchesPredicate(item, match) {
  if (match.track && !(item.track && match.track.includes(item.track))) return false;
  if (match.level && !(item.level && match.level.includes(item.level))) return false;
  if (match.cost && !(item.cost && match.cost.includes(item.cost))) return false;
  if (match.topicsAny && !hasAny(item.topics, match.topicsAny)) return false;
  if (match.topicsAnyFirst) {
    const first = (item.topics ?? []).slice(0, match.topicsAnyFirst.n);
    if (!hasAny(first, match.topicsAnyFirst.topics)) return false;
  }
  if (match.topicsNone && hasAny(item.topics, match.topicsNone)) return false;
  return true;
}

/** The group key a row belongs to — first match wins — or null for the rest. */
function intentKeyFor(item, intents) {
  for (const group of intents.groups) {
    if (matchesPredicate(item, group.match)) return group.key;
  }
  return null;
}

/**
 * What is wrong with one group's `match`, as messages; [] when nothing is.
 * `vocab` holds the closed sets a value must come from: {tracks, topics,
 * levels, costs} (Sets or arrays). A clause that is present but empty would
 * match nothing (a list) or everything (an unknown key), so both are refused.
 */
function matchProblems(match, vocab) {
  const problems = [];
  if (!match || typeof match !== 'object' || Array.isArray(match)) {
    return ['match must be an object of clauses'];
  }
  const has = (set, value) => (set instanceof Set ? set.has(value) : set.includes(value));
  const list = (key, allowed, what) => {
    const value = match[key];
    if (value === undefined) return;
    if (!Array.isArray(value) || value.length === 0) {
      problems.push(`match.${key} must be a non-empty list of ${what}`);
      return;
    }
    for (const entry of value) {
      if (typeof entry !== 'string' || !has(allowed, entry)) {
        problems.push(`match.${key} names '${entry}', which is not one of the ${what}`);
      }
    }
  };
  for (const key of Object.keys(match)) {
    if (!MATCH_KEYS.includes(key)) {
      problems.push(`match has unknown clause '${key}' — it would be ignored and the group would match every row; one of ${MATCH_KEYS.join(', ')}`);
    }
  }
  if (Object.keys(match).length === 0) problems.push('match declares no clause, so the group would claim every row');
  list('track', vocab.tracks, 'tracks');
  list('topicsAny', vocab.topics, 'topics');
  list('topicsNone', vocab.topics, 'topics');
  list('level', vocab.levels, 'levels');
  list('cost', vocab.costs, 'costs');
  if (match.topicsAnyFirst !== undefined) {
    const first = match.topicsAnyFirst;
    if (!first || typeof first !== 'object' || Array.isArray(first)) {
      problems.push('match.topicsAnyFirst must be {topics: [...], n: <1 or more>}');
    } else {
      for (const key of Object.keys(first)) {
        if (key !== 'topics' && key !== 'n') problems.push(`match.topicsAnyFirst has unknown field '${key}'`);
      }
      if (!Number.isInteger(first.n) || first.n < 1) {
        problems.push(`match.topicsAnyFirst.n is ${JSON.stringify(first.n)} — how many of a row's first topics count, a whole number of 1 or more`);
      }
      if (!Array.isArray(first.topics) || first.topics.length === 0) {
        problems.push('match.topicsAnyFirst.topics must be a non-empty list of topics');
      } else {
        for (const entry of first.topics) {
          if (typeof entry !== 'string' || !has(vocab.topics, entry)) {
            problems.push(`match.topicsAnyFirst.topics names '${entry}', which is not one of the topics`);
          }
        }
      }
    }
  }
  return problems;
}

module.exports = {MATCH_KEYS, matchesPredicate, intentKeyFor, matchProblems};
