// Unit tests for src/lib/shelfAliases.ts — how an OLD shelf key is forwarded on
// the three surfaces that carry one: /learning?kind=<key>,
// /landscape#<pillar>-<key> and #shelf-group-<key>-<group> on a section page.
//
//   node --experimental-strip-types scripts/test-shelf-aliases.mjs
//
// The alias map itself (data/retired-ids.json `shelves`, chains followed,
// loops dropped, a live key never shadowed) is plugins/lib/relationships.js's
// forwardMap and is tested in scripts/test-relationships.mjs; the registry
// rules are negative controls in scripts/test-landscape-schema.mjs. This file
// covers the pure halves the pages call. The namespace is empty on 2026-09-24,
// so every case is a fixture: a real rename must not be the first test.

import assert from 'node:assert/strict';
import {
  bareShelfAliases,
  forwardPillarShelfHash,
  parseRetiredShelfGroupHash,
  resolveKind,
} from '../src/lib/shelfAliases.ts';
import {EMPTY_LEARNING_QUERY, learningSearchFromState, learningStateFromSearch} from '../src/lib/learningFilter.ts';
import {homeById, rowHomeRedirect, shelfGroupRedirect} from '../src/lib/rowHomes.ts';

const ALIASES = {
  'resources/old-courses': 'resources/courses-you-can-finish',
  'resources/class-materials-old': 'resources/university-class-materials',
  'resources/went-to-opps': 'opportunities/sponsored-training',
  'tools/old-editors': 'tools/ai-native-editors',
  // Malformed rows are ignored, not guessed at.
  'no-slash': 'resources/books',
  'resources/to-bare': 'books',
};
const PILLARS = ['tools', 'resources', 'opportunities'];

// --- bare keys -----------------------------------------------------------------

{
  assert.deepEqual(bareShelfAliases(ALIASES, 'resources'), {
    'old-courses': 'courses-you-can-finish',
    'class-materials-old': 'university-class-materials',
  }, 'one pillar: only forwards that stay in it');
  assert.deepEqual(bareShelfAliases(ALIASES), {
    'old-courses': 'courses-you-can-finish',
    'class-materials-old': 'university-class-materials',
    'went-to-opps': 'sponsored-training',
    'old-editors': 'ai-native-editors',
  }, 'every pillar: shelf keys are unique across pillars (landscape-source.mjs refuses a repeat)');
  assert.deepEqual(bareShelfAliases(undefined), {});
  assert.deepEqual(bareShelfAliases(null, 'resources'), {});
}

// --- /learning ?kind= ----------------------------------------------------------

{
  const live = new Set(['courses-you-can-finish', 'books', 'university-class-materials']);
  const aliases = bareShelfAliases(ALIASES, 'resources');
  assert.deepEqual(resolveKind('books', live, aliases), {shelf: 'books', notice: null}, 'a live key is untouched');
  assert.deepEqual(resolveKind('', live, aliases), {shelf: '', notice: null});
  assert.deepEqual(resolveKind('old-courses', live, aliases), {
    shelf: 'courses-you-can-finish',
    notice: {kind: 'renamed', from: 'old-courses', to: 'courses-you-can-finish'},
  });
  assert.deepEqual(resolveKind('no-such-shelf', live, aliases), {
    shelf: '',
    notice: {kind: 'unknown', from: 'no-such-shelf'},
  }, 'an unknown kind clears instead of filtering to nothing');
  // A forward to a shelf this page does not list is an unknown here.
  assert.deepEqual(resolveKind('went-to-opps', live, bareShelfAliases(ALIASES)), {
    shelf: '',
    notice: {kind: 'unknown', from: 'went-to-opps'},
  });
  // A prototype key in a URL is a string, not an alias.
  assert.deepEqual(resolveKind('constructor', live, aliases).shelf, '');
  assert.deepEqual(resolveKind('__proto__', live, aliases).shelf, '');

  // Where the URL is read: learningStateFromSearch resolves it before any
  // count exists, so the first client render already filters on the live key.
  const kinds = {live, aliases};
  const renamed = learningStateFromSearch('?kind=old-courses&level=newcomer', kinds);
  assert.equal(renamed.query.shelf, 'courses-you-can-finish');
  assert.equal(renamed.query.level, 'newcomer');
  assert.deepEqual(renamed.kindNotice, {kind: 'renamed', from: 'old-courses', to: 'courses-you-can-finish'});
  // ...and the healed address is the live one.
  assert.equal(learningSearchFromState(renamed.query, renamed.axis), '?kind=courses-you-can-finish&level=newcomer');
  const unknown = learningStateFromSearch('?kind=no-such-shelf&by=topic', kinds);
  assert.equal(unknown.query.shelf, '');
  assert.equal(unknown.axis, 'topic');
  assert.deepEqual(unknown.kindNotice, {kind: 'unknown', from: 'no-such-shelf'});
  assert.equal(learningSearchFromState(unknown.query, unknown.axis), '?by=topic');
  // Without the resolver the reader is exactly what it was (tests and callers
  // that do not know the shelves).
  const raw = learningStateFromSearch('?kind=no-such-shelf');
  assert.equal(raw.query.shelf, 'no-such-shelf');
  assert.equal(raw.kindNotice, null);
  assert.deepEqual(learningStateFromSearch('', kinds), {
    query: EMPTY_LEARNING_QUERY,
    axis: 'shelf',
    kindNotice: null,
    filterNotice: null,
  });
  // A retired filter value is mapped where the URL is read, like a renamed
  // kind: 'varies' left the levels on 2026-10-22, and its old link opens every
  // level with a note rather than a board of 0.
  const varies = learningStateFromSearch('?level=varies&kind=books', kinds);
  assert.equal(varies.query.level, '');
  assert.equal(varies.query.shelf, 'books');
  assert.deepEqual(varies.filterNotice, {field: 'level', from: 'varies', to: ''});
  assert.equal(learningSearchFromState(varies.query, varies.axis), '?kind=books');
}

// --- /landscape #<pillar>-<key> --------------------------------------------------

{
  assert.equal(forwardPillarShelfHash('#resources-old-courses', ALIASES, PILLARS), '#resources-courses-you-can-finish');
  assert.equal(forwardPillarShelfHash('#tools-old-editors', ALIASES, PILLARS), '#tools-ai-native-editors');
  // A pillar move changes the anchor's pillar too.
  assert.equal(forwardPillarShelfHash('#resources-went-to-opps', ALIASES, PILLARS), '#opportunities-sponsored-training');
  // Not registered, or not a shelf anchor at all: no forward.
  assert.equal(forwardPillarShelfHash('#resources-books', ALIASES, PILLARS), null);
  assert.equal(forwardPillarShelfHash('#landscape-entry-aider', ALIASES, PILLARS), null);
  assert.equal(forwardPillarShelfHash('', ALIASES, PILLARS), null);
  assert.equal(forwardPillarShelfHash('#', ALIASES, PILLARS), null);
  assert.equal(forwardPillarShelfHash('#resources-%E0%A4%A', ALIASES, PILLARS), null, 'a malformed escape is no forward');
  assert.equal(forwardPillarShelfHash('#resources-old-courses', {}, PILLARS), null);
  // A malformed successor is not followed.
  assert.equal(forwardPillarShelfHash('#resources-to-bare', ALIASES, PILLARS), null);
  // Longest pillar first: a pillar key that prefixes another cannot misparse.
  assert.equal(
    forwardPillarShelfHash('#tools-x-old', {'tools-x/old': 'tools-x/new', 'tools/x-old': 'tools/wrong'}, ['tools', 'tools-x']),
    '#tools-x-new',
  );
}

// --- section pages #shelf-group-<key>-<group> --------------------------------------

{
  const bare = bareShelfAliases(ALIASES);
  assert.deepEqual(parseRetiredShelfGroupHash('#shelf-group-old-courses-open-lecture-courses', bare), {
    from: 'old-courses',
    to: 'courses-you-can-finish',
    group: 'open-lecture-courses',
  });
  // Both halves hyphenate: the longest registered key wins.
  assert.deepEqual(
    parseRetiredShelfGroupHash('#shelf-group-old-courses-x-rest', {old: 'a', 'old-courses': 'b', 'old-courses-x': 'c'}),
    {from: 'old-courses-x', to: 'c', group: 'rest'},
  );
  // A live key (not registered) and an empty group are not parsed.
  assert.equal(parseRetiredShelfGroupHash('#shelf-group-courses-you-can-finish-short', bare), null);
  assert.equal(parseRetiredShelfGroupHash('#shelf-group-old-courses-', bare), null);
  assert.equal(parseRetiredShelfGroupHash('#shelf-entry-old-courses-x', bare), null);
  assert.equal(parseRetiredShelfGroupHash('#shelf-group-%E0%A4%A', bare), null);
}

// --- a live row whose shelf another page mounts now (row-homes.json) --------------

{
  const homes = homeById({
    '/docs/learn/where-to-learn': ['academia-portugal-digital', 'kaggle-learn'],
    '/docs/learn/courses': ['cs50x', 'data-mining-with-weka'],
  });
  assert.equal(homes.get('kaggle-learn'), '/docs/learn/where-to-learn');
  const base = '/ai-coding-for-all/';
  const go = (hash, pathname, aliases) => rowHomeRedirect({hash, pathname, base, homes, aliases});
  // The measured case: the row left the courses shelf for learning-platforms.
  assert.equal(
    go('#shelf-entry-academia-portugal-digital', '/ai-coding-for-all/docs/learn/courses'),
    '/ai-coding-for-all/docs/learn/where-to-learn#shelf-entry-academia-portugal-digital',
  );
  // Never to the page the reader is on — that would reload forever — with or
  // without a trailing slash.
  assert.equal(go('#shelf-entry-cs50x', '/ai-coding-for-all/docs/learn/courses'), null);
  assert.equal(go('#shelf-entry-cs50x', '/ai-coding-for-all/docs/learn/courses/'), null);
  // A retired id goes to its SUCCESSOR's home, under the successor's anchor.
  assert.equal(
    go('#shelf-entry-advanced-data-mining-with-weka', '/ai-coding-for-all/docs/tools', {
      'advanced-data-mining-with-weka': 'data-mining-with-weka',
    }),
    '/ai-coding-for-all/docs/learn/courses#shelf-entry-data-mining-with-weka',
  );
  // Nothing known, nothing to do; and only #shelf-entry- is a row address.
  assert.equal(go('#shelf-entry-never-heard-of-it', '/ai-coding-for-all/docs/tools'), null);
  assert.equal(go('#shelf-entry-', '/ai-coding-for-all/docs/tools'), null);
  assert.equal(go('#shelf-group-x-y', '/ai-coding-for-all/docs/tools'), null);
  assert.equal(go('#shelf-entry-%E0%A4%A', '/ai-coding-for-all/docs/tools'), null);
  assert.equal(go('#shelf-entry-constructor', '/ai-coding-for-all/docs/tools', {}), null);
  const removed = {'removed-reference': {reason: 'Outside the directory scope.'}, cs50x: {reason: 'Stale removal metadata.'}};
  assert.equal(rowHomeRedirect({hash: '#shelf-entry-removed-reference', pathname: '/docs/tools', base, homes, removed}),
    '/ai-coding-for-all/landscape#landscape-entry-removed-reference', 'a removed row without a successor reaches its explanation');
  assert.equal(rowHomeRedirect({hash: '#shelf-entry-cs50x', pathname: '/docs/tools', base, homes, removed}),
    '/ai-coding-for-all/docs/learn/courses#shelf-entry-cs50x', 'live homes take precedence over stale removal metadata');
  assert.equal(rowHomeRedirect({hash: '#shelf-entry-unknown', pathname: '/docs/tools', base, homes, removed}), null, 'unknown IDs do not invent removal notices');
  // A root baseUrl joins without a double slash.
  assert.equal(
    rowHomeRedirect({hash: '#shelf-entry-cs50x', pathname: '/docs/tools', base: '/', homes}),
    '/docs/learn/courses#shelf-entry-cs50x',
  );
  // An id is escaped back into the fragment the page registers.
  assert.equal(
    rowHomeRedirect({
      hash: '#shelf-entry-a%20b',
      pathname: '/',
      base: '/',
      homes: homeById({'/docs/x': ['a b']}),
    }),
    '/docs/x#shelf-entry-a%20b',
  );
}

// --- a route group whose shelf another page mounts now (shelf-section-pages.json) ---

{
  const pages = {
    'foundation-models': '/docs/tools/ai-stack/models',
    'agent-memory': '/docs/tools/ai-stack/building-blocks',
    agent: '/docs/x',
  };
  const base = '/ai-coding-for-all/';
  const go = (hash, pathname, aliases) => shelfGroupRedirect({hash, pathname, base, pages, aliases});
  const old = '/ai-coding-for-all/docs/tools/technical-inventory';
  // The measured case: technical-inventory stopped mounting its shelves.
  assert.equal(
    go('#shelf-group-foundation-models-open-weights', old),
    '/ai-coding-for-all/docs/tools/ai-stack/models#shelf-group-foundation-models-open-weights',
  );
  // Longest key first: 'agent-memory-files' is agent-memory's group, not agent's.
  assert.equal(
    go('#shelf-group-agent-memory-files', old),
    '/ai-coding-for-all/docs/tools/ai-stack/building-blocks#shelf-group-agent-memory-files',
  );
  // A retired key goes to its successor's page; that page rewrites the hash.
  assert.equal(
    go('#shelf-group-model-hubs-registries', old, {'model-hubs': 'foundation-models'}),
    '/ai-coding-for-all/docs/tools/ai-stack/models#shelf-group-model-hubs-registries',
  );
  // Never to the page the reader is on, never for an unknown shelf, a bare
  // key with no group, a broken escape, or another prefix.
  assert.equal(go('#shelf-group-foundation-models-x', '/ai-coding-for-all/docs/tools/ai-stack/models/'), null);
  assert.equal(go('#shelf-group-no-such-shelf-x', old), null);
  assert.equal(go('#shelf-group-foundation-models-', old), null);
  assert.equal(go('#shelf-group-%E0%A4%A', old), null);
  assert.equal(go('#shelf-entry-foundation-models-x', old), null);
  assert.equal(go('#shelf-group-constructor-x', old, {}), null);
}

console.log('Shelf alias tests passed.');
