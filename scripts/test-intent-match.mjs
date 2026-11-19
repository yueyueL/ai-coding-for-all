// Unit tests for the reader-intent matcher, plugins/lib/intent-match.js.
//
//   node --experimental-strip-types scripts/test-intent-match.mjs
//
// ONE MATCHER. ShelfRoutes and ShelfLandscape (through src/lib/shelfIntents.ts),
// scripts/test-shelf-intents.mjs and the pre-build route and orphan checks in
// scripts/validate-landscape.mjs must group a row identically, or the gate that
// runs before the build and the page a reader sees can disagree about where a
// row lives. The first block asserts they share the very function objects; the
// rest pin the clauses added on 2026-09-24 — `cost` and `topicsAnyFirst` — and
// the closed-set check that keeps an unknown clause from matching every row.
// Runs before the build: it reads no generated file.

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {
  groupByIntent,
  intentKeyFor,
  matchesPredicate,
} from '../src/lib/shelfIntents.ts';

const require = createRequire(import.meta.url);
const shared = require('../plugins/lib/intent-match.js');

// --- one implementation -----------------------------------------------------------

assert.equal(matchesPredicate, shared.matchesPredicate, 'shelfIntents.ts must re-export the shared matchesPredicate, not a copy');
assert.equal(intentKeyFor, shared.intentKeyFor, 'shelfIntents.ts must re-export the shared intentKeyFor, not a copy');

const row = (id, extra = {}) => ({id, track: null, topics: [], level: null, cost: null, ...extra});

// --- cost ------------------------------------------------------------------------------

{
  // PR7's split of online academies by what finishing costs: the same track,
  // two routes, told apart by the checked cost field — never a cost track.
  const intents = {
    restLabel: 'Everything else',
    groups: [
      {key: 'free-through', question: 'Free all the way through', match: {track: ['online-academies'], cost: ['free']}},
      {key: 'free-to-start', question: 'Free to start', match: {track: ['online-academies'], cost: ['freemium', 'free-tier', 'paid']}},
    ],
  };
  const rows = [
    row('fcc', {track: 'online-academies', cost: 'free'}),
    row('codecademy', {track: 'online-academies', cost: 'freemium'}),
    row('mystery', {track: 'online-academies', cost: 'unknown'}),
    row('no-cost', {track: 'online-academies'}),
    row('other-track', {track: 'mooc-platforms', cost: 'free'}),
  ];
  assert.equal(intentKeyFor(rows[0], intents), 'free-through');
  assert.equal(intentKeyFor(rows[1], intents), 'free-to-start');
  assert.equal(intentKeyFor(rows[2], intents), null, 'a cost no group lists falls to the rest');
  assert.equal(intentKeyFor(rows[3], intents), null, 'a row with no cost matches no cost clause');
  assert.equal(intentKeyFor(rows[4], intents), null, 'cost narrows the track; it does not replace it');
  const buckets = groupByIntent(rows, intents);
  assert.deepEqual(
    buckets.map((bucket) => [bucket.key, bucket.entries.map((entry) => entry.id)]),
    [
      ['free-through', ['fcc']],
      ['free-to-start', ['codecademy']],
      ['rest', ['mystery', 'no-cost', 'other-track']],
    ],
  );
}

// --- topicsAnyFirst ----------------------------------------------------------------------

{
  // PR5: a specialised subject group claims a class only when the subject is
  // among the class's FIRST n topics — what it is mainly about.
  const intents = {
    restLabel: 'Other classes',
    groups: [
      {key: 'safety', question: 'Safety', match: {topicsAnyFirst: {topics: ['ai-safety-security', 'ai-evaluation'], n: 1}}},
      {key: 'agents', question: 'Agents', match: {topicsAnyFirst: {topics: ['ai-agents', 'mcp-and-tools'], n: 2}}},
      {key: 'ml', question: 'Machine learning', match: {topicsAny: ['machine-learning']}},
    ],
  };
  const intro = row('intro-ml', {topics: ['machine-learning', 'llm-foundations', 'ai-evaluation']});
  const safety = row('safety-class', {topics: ['ai-evaluation', 'machine-learning']});
  const agentsSecond = row('agents-second', {topics: ['llm-foundations', 'ai-agents']});
  const agentsThird = row('agents-third', {topics: ['llm-foundations', 'rag-and-data', 'mcp-and-tools']});
  assert.equal(intentKeyFor(intro, intents), 'ml', 'ai-evaluation third is not what the class is about');
  assert.equal(intentKeyFor(safety, intents), 'safety');
  assert.equal(intentKeyFor(agentsSecond, intents), 'agents', 'n = 2 reaches the second topic');
  assert.equal(intentKeyFor(agentsThird, intents), null, '...and not the third');
  // n larger than the list is the whole list; with 1-3 topics per row, n = 3
  // is topicsAny exactly.
  for (const candidate of [intro, safety, agentsSecond, agentsThird]) {
    for (const topics of [['ai-evaluation'], ['mcp-and-tools'], ['machine-learning', 'rag-and-data']]) {
      assert.equal(
        matchesPredicate(candidate, {topicsAnyFirst: {topics, n: 3}}),
        matchesPredicate(candidate, {topicsAny: topics}),
        `${candidate.id}: topicsAnyFirst n=3 must equal topicsAny for ${topics}`,
      );
    }
  }
  assert.equal(matchesPredicate(row('bare'), {topicsAnyFirst: {topics: ['ai-agents'], n: 2}}), false, 'no topics, no match');
  // Clauses combine: all must hold.
  assert.equal(
    matchesPredicate(safety, {topicsAnyFirst: {topics: ['ai-evaluation'], n: 1}, topicsNone: ['machine-learning']}),
    false,
  );
  assert.equal(matchesPredicate(safety, {topicsAnyFirst: {topics: ['ai-evaluation'], n: 1}, level: ['advanced']}), false);
}

// --- the closed set: an unknown clause would match every row ----------------------------

{
  const vocab = {
    tracks: new Set(['online-academies']),
    topics: new Set(['ai-agents', 'ai-evaluation']),
    levels: ['newcomer', 'intermediate', 'advanced', 'varies'],
    costs: new Set(['free', 'free-tier', 'freemium', 'student', 'paid', 'unknown']),
  };
  const problems = (match) => shared.matchProblems(match, vocab);
  assert.deepEqual(problems({track: ['online-academies'], cost: ['free']}), []);
  assert.deepEqual(problems({topicsAnyFirst: {topics: ['ai-agents'], n: 2}}), []);
  // Proof the danger is real before refusing it: the matcher ignores the typo.
  assert.equal(matchesPredicate(row('anything'), {topicAny: ['ai-agents']}), true);
  assert.match(problems({topicAny: ['ai-agents']}).join('\n'), /unknown clause 'topicAny'/);
  assert.match(problems({}).join('\n'), /declares no clause/);
  assert.match(problems({cost: []}).join('\n'), /match\.cost must be a non-empty list/);
  assert.match(problems({cost: ['gratis']}).join('\n'), /match\.cost names 'gratis'/);
  assert.match(problems({track: ['online-academy']}).join('\n'), /match\.track names 'online-academy'/);
  assert.match(problems({level: ['beginner']}).join('\n'), /match\.level names 'beginner'/);
  assert.match(problems({topicsNone: ['agents']}).join('\n'), /match\.topicsNone names 'agents'/);
  assert.match(problems({topicsAnyFirst: {topics: ['ai-agents'], n: 0}}).join('\n'), /topicsAnyFirst\.n is 0/);
  assert.match(problems({topicsAnyFirst: {topics: ['ai-agents'], n: 1.5}}).join('\n'), /topicsAnyFirst\.n is 1\.5/);
  assert.match(problems({topicsAnyFirst: {topics: ['ai-agents']}}).join('\n'), /topicsAnyFirst\.n is undefined/);
  assert.match(problems({topicsAnyFirst: {topics: [], n: 2}}).join('\n'), /topicsAnyFirst\.topics must be a non-empty list/);
  assert.match(problems({topicsAnyFirst: {topics: ['robots'], n: 2}}).join('\n'), /topicsAnyFirst\.topics names 'robots'/);
  assert.match(problems({topicsAnyFirst: {topics: ['ai-agents'], n: 2, first: true}}).join('\n'), /unknown field 'first'/);
  assert.match(problems({topicsAnyFirst: ['ai-agents']}).join('\n'), /must be \{topics: \[\.\.\.\], n:/);
  assert.match(problems(null).join('\n'), /match must be an object/);
  assert.deepEqual(shared.MATCH_KEYS, ['track', 'topicsAny', 'topicsAnyFirst', 'topicsNone', 'level', 'cost']);
}

console.log('Intent matcher tests passed.');
