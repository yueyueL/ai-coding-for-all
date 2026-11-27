// Unit tests for src/lib/learningFilter.ts — the selection logic behind
// /learning.
//
//   node --experimental-strip-types scripts/test-learning-filter.mjs
//
// The cases here are the ones a DOM test would not catch, and every one of
// them is a bug this repo has actually shipped somewhere before:
//
//   - a multi-word query matched with a single `includes`, so "free python
//     course" returned nothing (documented at the top of landscapeFilter.ts);
//   - a facet counting itself, so a menu says "Free (12)" while choosing Free
//     returns 40;
//   - `localeCompare` in a render path, which orders CJK names differently in
//     Node and Chromium and has shipped React hydration error #418 twice;
//   - a language filter that treats pt-BR as a different language from pt.
//
// The last block asserts the reason the page exists at all: that the one
// query no other surface can answer does return an answer, and that the answer
// crosses shelves.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COST_ORDER,
  EMPTY_LEARNING_QUERY,
  LEARNING_AXIS_LABELS,
  LEVEL_ORDER,
  NON_ENGLISH,
  foldLanguageTail,
  groupLearning,
  languageGroupKey,
  learningFacetCounts,
  learningHaystack,
  matchesLearningQuery,
  learningSearchPool,
  learningSearchFromState,
  learningStateFromSearch,
  routeQuery,
  selectLearning,
  splitLearningGroup,
  withLearningRoutes,
  aboutLabel,
  learningLadders,
  learningArrivalNarrowed,
  learningArrivalScript,
  LEARNING_URL_PARAMS,
} from '../src/lib/learningFilter.ts';
import {groupByIntent} from '../src/lib/shelfIntents.ts';
import './test-learning-query-metadata.mjs';
import {compareNamesForRender} from '../src/lib/landscapeFilter.ts';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const rowState = require('../plugins/lib/row-state.js');
const rowHref = require('../plugins/lib/row-href.js');
const {DATED_LIFECYCLES} = require('../plugins/lib/window-dates.js');

const SHELF_LABELS = {
  'courses-you-can-finish': 'Full courses',
  books: 'Books',
  'practice-projects': 'Practice exercises & projects',
};

const SHELVES = [
  {key: 'courses-you-can-finish', label: 'Full courses'},
  {key: 'books', label: 'Books'},
  {key: 'practice-projects', label: 'Practice exercises & projects'},
];

const LANGUAGE_LABELS = {
  es: 'Spanish',
  pt: 'Portuguese',
  ja: 'Japanese',
  'zh-Hans': 'Chinese (Simplified)',
  'zh-Hant': 'Chinese (Traditional)',
};

function item(overrides) {
  return {
    id: 'thing',
    name: 'Thing',
    summary: 'A thing you can learn from.',
    shelf: 'courses-you-can-finish',
    topics: ['machine-learning'],
    level: 'newcomer',
    cost: 'free',
    langs: [],
    skills: [],
    ...overrides,
  };
}

const q = (patch) => ({...EMPTY_LEARNING_QUERY, ...patch});

// --- free text -------------------------------------------------------------

{
  const items = [
    item({id: 'a', name: 'Free Python Course for Beginners'}),
    item({id: 'b', name: 'Advanced Rust'}),
  ];
  // Every word must match from its start, with prefixes allowed — not the
  // whole phrase as one string, the old multi-word query bug.
  assert.deepEqual(
    selectLearning(items, q({search: 'python course'}), SHELF_LABELS).map((x) => x.id),
    ['a'],
  );
  assert.deepEqual(
    selectLearning(items, q({search: 'course python'}), SHELF_LABELS).map((x) => x.id),
    ['a'],
    'word order must not decide',
  );
  assert.equal(selectLearning(items, q({search: 'pyth'}), SHELF_LABELS).length, 1, 'prefixes match');
  assert.equal(selectLearning(items, q({search: 'python rust'}), SHELF_LABELS).length, 0);
}

{
  // A reader searches the words they can SEE, so the shelf label and the topic
  // label are part of the haystack, not just our slugs.
  const row = item({topics: ['ai-agents']});
  const hay = learningHaystack(row, 'Full courses');
  assert.match(hay, /Full courses/);
  assert.match(hay, /ai-agents/);
}

// Publisher and price requests select the recorded fields, rather than a
// corporate academy's name or "paid extras" in a free-tier label.
{
  const rows = [
    item({id: 'paid-university', name: 'Cedar AI agent course', topics: ['ai-agents'], cost: 'paid', madeBy: 'university'}),
    item({id: 'free-university', name: 'Cedar AI agent course', topics: ['ai-agents'], cost: 'free', madeBy: 'university'}),
    item({id: 'tier-university', name: 'Cedar AI agent course', topics: ['ai-agents'], cost: 'free-tier', madeBy: 'university'}),
    item({id: 'paid-company', name: 'Cedar AI agent course', topics: ['ai-agents'], cost: 'paid', madeBy: 'product-company'}),
    item({id: 'academy', name: 'Fir University AI agent courses', topics: ['ai-agents'], cost: 'freemium', madeBy: 'product-company'}),
    item({id: 'unknown-publisher', name: 'Cedar University AI agent course', topics: ['ai-agents'], cost: 'paid'}),
  ];
  const ids = (search, patch = {}) => selectLearning(rows, q({search, ...patch}), SHELF_LABELS).map(row => row.id).sort();
  assert.deepEqual(ids('paid university courses on AI agents'), ['paid-university'], 'a publisher name and paid extras cannot satisfy exact publisher and material price requests');
  assert.deepEqual(ids('show me paid AI agent courses'), ['paid-company', 'paid-university', 'unknown-publisher']);
  for (const search of ['AI agent courses from universities', 'AI agent courses published by a university', 'university courses on AI agents']) {
    assert.deepEqual(ids(search), ['free-university', 'paid-university', 'tier-university'], search);
  }
  assert.deepEqual(ids('free university courses on AI agents'), ['free-university', 'tier-university'], 'free keeps its existing keyword contract while publisher becomes exact');
  assert.deepEqual(ids('Fir University courses'), ['academy'], 'a named academy stays an identity query');
  assert.deepEqual(ids('AI courses not from universities'), [], 'incidental negation in a university record cannot answer a negative publisher request');
  for (const search of ['AI courses excluding university courses', 'AI courses not published by a university', 'AI courses from somewhere other than a university', 'AI courses from unknown universities']) {
    assert.deepEqual(ids(search), [], `unsupported publisher condition: ${search}`);
  }
  assert.deepEqual(ids('paid university courses on AI agents', {maker: 'product-company'}), []);
  assert.deepEqual(ids('paid AI agent courses', {cost: 'free'}), []);
  for (const search of ['paid AI agent courses without paying', 'paid certificate AI agent courses', 'paid AI agent courses without a credit card', 'paid API credits courses on AI agents']) {
    assert.deepEqual(ids(search), [], `material price cannot establish another payment entitlement: ${search}`);
  }
  for (const search of ['paid university courses on AI agents', 'AI agent courses from universities', 'paid AI agent courses']) {
    const query = q({search});
    const pool = learningSearchPool(rows, search, SHELF_LABELS);
    for (const facet of ['cost', 'maker', 'topic', 'shelf']) {
      assert.deepEqual(
        learningFacetCounts(pool, {...query, search: ''}, facet, SHELF_LABELS),
        learningFacetCounts(rows, query, facet, SHELF_LABELS),
        `publisher/price search pool keeps exact ${facet} counts: ${search}`,
      );
    }
  }
  const pricedMaterials = [
    item({id: 'paid', name: 'Cedar AI textbook workshop program seminar', summary: 'A complete learning resource. Courses about APIs, API design, leave and employment.', cost: 'paid', madeBy: 'university'}),
    item({id: 'free', name: 'Cedar AI textbook workshop program seminar', summary: 'Free material, paid print editions and API extras; paid leave and paid employment are examples.', cost: 'free', madeBy: 'university'}),
    item({id: 'tier', name: 'Cedar AI textbook workshop program seminar', summary: 'Free material, paid extras.', cost: 'free-tier', madeBy: 'university'}),
  ];
  for (const search of ['paid university textbooks', 'paid AI workshops', 'paid AI programs']) {
    assert.deepEqual(selectLearning(pricedMaterials, q({search}), SHELF_LABELS).map(row => row.id), ['paid'], `only recorded material price establishes this request: ${search}`);
  }
  for (const search of ['paid AI seminars', 'paid AI symposiums', 'paid AI unknownmaterial', 'paid APIs courses', 'paid API design courses', 'paid leave courses', 'paid employment courses']) {
    assert.deepEqual(selectLearning(pricedMaterials, q({search}), SHELF_LABELS), [], `an unestablished or ambiguous paid object cannot fall back to incidental price prose: ${search}`);
  }
  assert.deepEqual(selectLearning(pricedMaterials, q({search: 'paid courses about APIs'}), SHELF_LABELS).map(row => row.id), ['paid'], 'a clearly separate API subject does not change what the leading price adjective modifies');
  const subjects = [
    item({id: 'admissions', name: 'University admissions course', madeBy: 'commercial-publisher'}),
    item({id: 'apis', name: 'Paid APIs course', madeBy: 'individual'}),
    item({id: 'leave', name: 'Paid leave course', madeBy: 'individual'}),
    item({id: 'unpaid', name: 'Unpaid internship course', madeBy: 'individual'}),
    item({id: 'trust', name: 'Trust boundaries course', cost: 'paid'}),
    item({id: 'rust', name: 'Rust course', cost: 'paid'}),
  ];
  const subjectIds = search => selectLearning(subjects, q({search}), SHELF_LABELS).map(row => row.id).sort();
  assert.deepEqual(subjectIds('courses about university admissions'), ['admissions']);
  assert.deepEqual(subjectIds('university admissions courses'), ['admissions'], 'an intervening subject prevents the generic university adjective rule');
  assert.deepEqual(subjectIds('courses about paid APIs'), ['apis']);
  assert.deepEqual(subjectIds('courses about paid leave'), ['leave']);
  assert.deepEqual(subjectIds('unpaid internship courses'), ['unpaid'], 'unpaid never contains a paid modifier');
  assert.deepEqual(subjectIds('paid Rust courses'), ['rust'], 'consuming price must not consume or weaken the subject');
  const unestablished = item({id: 'ambiguous', name: 'AI university course', summary: 'Not from a university; no paid material, no certificate or API credits, no subscription or credit card.', cost: 'free', madeBy: 'university'});
  for (const search of ['AI courses not from universities', 'paid AI courses without paying', 'paid AI certificate courses', 'paid AI courses without a subscription', 'paid AI courses without a credit card']) {
    assert.deepEqual(selectLearning([unestablished], q({search}), SHELF_LABELS), [], `matching prose cannot establish the requested condition: ${search}`);
  }
}

// --- starting points --------------------------------------------------------

{
  const rows = [
    item({id: 'python', name: 'Python course', summary: 'An introduction.', level: 'newcomer'}),
    item({id: 'rust', name: 'Rust course', summary: 'An introduction.', level: 'newcomer'}),
    item({id: 'paid', name: 'Python course', summary: 'An introduction.', cost: 'paid'}),
  ];
  assert.deepEqual(selectLearning(rows, q({search: 'where can I find free Python courses?'}), SHELF_LABELS).map(row => row.id), ['python']);
  assert.deepEqual(selectLearning(rows, q({search: 'show me beginner Python courses'}), SHELF_LABELS).map(row => row.id), ['python', 'paid']);
  assert.deepEqual(selectLearning(rows, q({search: 'where can I find Python Rust courses'}), SHELF_LABELS), [], 'every subject still has to match');
  assert.deepEqual(selectLearning(rows, q({search: 'Python courses without payment'}), SHELF_LABELS).map(row => row.id), ['python'], 'a supported no-payment phrase applies the exact free constraint');
  assert.deepEqual(selectLearning(rows, q({search: 'Python courses without payment details'}), SHELF_LABELS), [], 'unknown payment-detail requirements are not erased');
  assert.equal(matchesLearningQuery('A C++ course', 'where can I learn C++?'), true);
  assert.equal(matchesLearningQuery('A Python course', 'where can I learn Python.'), true, 'sentence punctuation is not a subject constraint');
  assert.equal(matchesLearningQuery('A Node.js course', 'where can I learn Node.js.'), true, 'internal technology dots remain');
  assert.equal(matchesLearningQuery('A .NET course', 'where can I learn .NET.'), true, 'leading technology dots remain');
  assert.equal(matchesLearningQuery('A C# course', 'where can I learn C++?'), false, 'technology punctuation stays distinct');
  assert.equal(matchesLearningQuery('コード', 'コート'), false, 'Kana voiced letters stay distinct');
  assert.equal(matchesLearningQuery('A notebook', 'show me books'), false, 'plural recovery uses complete words');
  assert.equal(matchesLearningQuery('University course', 'universities courses'), true);
  assert.equal(matchesLearningQuery('A class', 'classes'), true);
  assert.equal(matchesLearningQuery('A classifier', 'classes'), false);
  assert.equal(matchesLearningQuery('Trust boundaries', 'Rust'), false, 'interior substrings are not language identities');
  assert.equal(matchesLearningQuery('Rustlings exercises', 'rust'), true, 'word-start prefix discovery remains');
  assert.equal(matchesLearningQuery('Google course', 'Go'), false, 'short identifiers do not expand to other names');
  assert.equal(matchesLearningQuery('A Go course', 'Go'), true);
  assert.equal(matchesLearningQuery('A C++ course', 'C'), false, 'C is not C++');
  assert.deepEqual(selectLearning(rows, q({search: 'where can I find free Python courses', cost: 'paid'}), SHELF_LABELS), [], 'structured constraints apply after question matching');
}

{
  // Natural constraints select checked fields, never optimistic prose. These
  // names deliberately have no relationship to the development diagnostics.
  const rows = [
    item({id: 'free', name: 'Cedar coding course', summary: 'Course details and exercises.', official: true}),
    item({id: 'tier', name: 'Cedar coding course', cost: 'free-tier', official: true}),
    item({id: 'freemium', name: 'Cedar coding course', cost: 'freemium', official: true}),
    item({id: 'paid', name: 'Cedar coding course', cost: 'paid', official: true}),
    item({id: 'unknown', name: 'Cedar coding course', cost: 'unknown', official: true}),
    item({id: 'labs', name: 'Cedar coding course', costNote: 'Free lessons, but practice needs paid API credit.', official: true}),
    item({id: 'third-party', name: 'Unofficial Cedar coding course', madeBy: 'product-company'}),
    item({id: 'advanced', name: 'Cedar coding course for complete beginners', level: 'advanced', official: true}),
    item({id: 'other', name: 'Birch coding course', official: true}),
  ];
  const ids = query => selectLearning(rows, q({search: query}), SHELF_LABELS).map(row => row.id);
  assert.deepEqual(ids('Cedar courses without paying'), ['free', 'advanced', 'third-party']);
  assert.deepEqual(ids('Cedar courses at no cost'), ids('Cedar courses without paying'));
  assert.deepEqual(ids('Cedar courses free of charge'), ids('Cedar courses without paying'));
  assert.deepEqual(ids('official Cedar courses from scratch'), ['free', 'tier', 'freemium', 'paid', 'unknown', 'labs']);
  assert.deepEqual(ids('official Cedar courses from scratch without paying'), ['free']);
  assert.deepEqual(ids('official Cedar courses without a credit card'), []);
  assert.deepEqual(ids('Cedar courses without payment details'), [], 'a recognized phrase cannot erase the negation in a larger unknown requirement');
  assert.deepEqual(ids('Cedar courses without API fees'), []);
  assert.deepEqual(ids('Cedar courses not without paying'), []);
  assert.deepEqual(ids('not official Cedar courses'), []);
  assert.deepEqual(ids('Cedar courses not from scratch'), []);
  assert.deepEqual(ids('Cedar courses not without experience'), []);
  assert.deepEqual(ids('Cedar courses without a subscription'), []);
  assert.deepEqual(ids('official'), ['other', 'free', 'tier', 'freemium', 'paid', 'unknown', 'labs', 'advanced']);
  const practice = item({name: 'Cedar exercises', shelf: 'practice-projects', topics: ['programming-foundations']});
  assert.equal(selectLearning([practice], q({search: 'coding practice without paying'}), SHELF_LABELS).length, 1, 'coding can use the existing Programming foundations label');
  assert.deepEqual(selectLearning([{...practice, summary: 'Not an advanced exercise.'}], q({search: 'coding material not practice'}), SHELF_LABELS), [], 'negated practice requests cannot become a positive practice facet');
  const paper = item({name: 'Coding exercise study', shelf: 'research-benchmarks', topics: ['software-engineering-practice']});
  assert.deepEqual(selectLearning([paper], q({search: 'coding practice'}), SHELF_LABELS), [], 'the practice topic does not turn a study into exercises');
  const explicitCourse = item({name: 'Cedar course with practice exercises', topics: ['programming-foundations']});
  assert.equal(selectLearning([explicitCourse], q({search: 'courses with coding exercises'}), SHELF_LABELS).length, 1, 'an explicit course request retains its kind');
  const explicitGuide = item({name: 'Cedar coding practice guide', shelf: 'guides-cookbooks', topics: ['programming-foundations']});
  assert.equal(selectLearning([explicitGuide], q({search: 'coding practice guide'}), {'guides-cookbooks': 'Guides & cookbooks'}).length, 1, 'an explicit guide request is not forced into the practice shelf');
  const explicitClass = item({name: 'Cedar coding practice class'});
  assert.equal(selectLearning([explicitClass], q({search: 'Cedar coding practice class'}), SHELF_LABELS).length, 1, 'singular class is also an explicit material kind');
  const certificate = item({name: 'Cedar certificate course', summary: 'Free course. The certificate costs $20.'});
  for (const search of [
    'Cedar courses without paying for a certificate',
    'Cedar certificate courses without paying',
    'Cedar courses with a certificate without paying',
    'Cedar courses without paying and with a certificate',
    'Cedar certification courses at no cost',
  ]) assert.deepEqual(selectLearning([certificate], q({search}), SHELF_LABELS), [], `base material cost cannot establish a credential entitlement: ${search}`);
  for (const object of ['badge', 'credential', 'diploma', 'exam', 'grading']) {
    const row = item({name: `Cedar ${object} course`, summary: `The learning content is free. The ${object} costs $20.`});
    assert.deepEqual(selectLearning([row], q({search: `Cedar ${object} courses without paying`}), SHELF_LABELS), [], `base material cost cannot establish ${object} entitlement`);
  }
  const access = item({name: 'Cedar API course', summary: 'Free course without a subscription. API credits and usage need a credit card; paid API access is separate.'});
  for (const search of [
    'Cedar API credits courses without paying',
    'Cedar courses without paying and API credits',
    'Cedar courses with API access at no cost',
    'Cedar courses without a subscription without paying',
    'Cedar courses without paying and without a subscription',
    'Cedar courses without a credit card without paying',
    'Cedar courses without paying and no credit card',
  ]) assert.deepEqual(selectLearning([access], q({search}), SHELF_LABELS), [], `base material cost cannot establish an access entitlement: ${search}`);
  const apiSubject = item({name: 'Cedar API design exercises', shelf: 'practice-projects', topics: ['programming-foundations']});
  assert.equal(selectLearning([apiSubject], q({search: 'Cedar API design exercises without paying'}), SHELF_LABELS).length, 1, 'API as a learning subject is not an API-credit entitlement');
}

{
  // A chip asks a new question about WHAT to learn, so it replaces the
  // subject, level, kind and search; the reader's language and cost stay.
  // The Language Navigator hands over /learning?language=es, and the first
  // chip pressed there used to drop Spanish (113 became 435).
  const current = q({language: 'es', cost: 'free', topic: 'machine-learning', search: 'python', level: 'advanced'});
  assert.deepEqual(
    routeQuery(current, {topic: 'ai-assisted-coding'}, false),
    q({language: 'es', cost: 'free', topic: 'ai-assisted-coding'}),
  );
  // Pressing the chip that is on steps back to the reader's own language,
  // not to the whole map.
  assert.deepEqual(
    routeQuery(q({language: 'es', topic: 'ai-assisted-coding'}), {topic: 'ai-assisted-coding'}, true),
    q({language: 'es'}),
  );
  // A chip about language itself sets the language, and gives it back.
  assert.deepEqual(
    routeQuery(q({language: 'es', cost: 'paid'}), {language: NON_ENGLISH}, false),
    q({language: NON_ENGLISH, cost: 'paid'}),
  );
  assert.deepEqual(routeQuery(q({language: NON_ENGLISH, cost: 'paid'}), {language: NON_ENGLISH}, true), q({cost: 'paid'}));
  // With nothing kept, a chip is its own query, as before.
  assert.deepEqual(routeQuery(q({search: 'rust'}), {shelf: 'books'}, false), q({shelf: 'books'}));
}

// --- facets ---------------------------------------------------------------

{
  const items = [
    item({id: 'a', cost: 'free', level: 'newcomer'}),
    item({id: 'b', cost: 'paid', level: 'newcomer'}),
    item({id: 'c', cost: 'free', level: 'advanced'}),
  ];
  // A facet is counted WITHOUT its own value applied, so the menu shows what
  // each option would return rather than what the current one already did.
  const costs = learningFacetCounts(items, q({cost: 'free'}), 'cost', SHELF_LABELS);
  assert.equal(costs.get('free'), 2);
  assert.equal(costs.get('paid'), 1, 'a chosen facet must not hide its alternatives');

  // ...but it IS narrowed by every other filter.
  const narrowed = learningFacetCounts(
    items,
    q({level: 'newcomer', cost: 'free'}),
    'cost',
    SHELF_LABELS,
  );
  assert.equal(narrowed.get('free'), 1);
  assert.equal(narrowed.get('paid'), 1);
}

// --- publisher (?maker=) -----------------------------------------------------

{
  // 2026-09-24. Who publishes a row, from the made_by vocabulary hub pages
  // already carry. Absent on most map-only rows until editors record it, and
  // an absent value is "not recorded", never a publisher of its own.
  const items = [
    item({id: 'mit', name: 'MIT course', madeBy: 'university'}),
    item({id: 'gov', name: 'National academy', madeBy: 'government'}),
    item({id: 'vendor', name: 'Vendor academy', madeBy: 'product-company'}),
    item({id: 'unset', name: 'Unrecorded thing'}),
  ];
  assert.deepEqual(selectLearning(items, q({maker: 'university'}), SHELF_LABELS).map((x) => x.id), ['mit']);
  assert.deepEqual(selectLearning(items, q({maker: 'nonprofit'}), SHELF_LABELS), [], 'a value nobody carries matches nothing');
  assert.equal(selectLearning(items, q(), SHELF_LABELS).length, 4, 'no maker, no narrowing: unrecorded rows stay');

  // Counted like every facet: without its own value, with every other one.
  const counts = learningFacetCounts(items, q({maker: 'university'}), 'maker', SHELF_LABELS);
  assert.equal(counts.get('university'), 1);
  assert.equal(counts.get('government'), 1, 'a chosen publisher does not hide the others');
  assert.equal(counts.get(undefined), undefined, 'an unrecorded publisher is not an option');
  assert.equal([...counts.values()].reduce((a, b) => a + b, 0), 3);
  const narrowed = learningFacetCounts(items, q({search: 'academy'}), 'maker', SHELF_LABELS);
  assert.deepEqual([...narrowed.keys()].sort(), ['government', 'product-company']);
  // The page counts over the search result ONCE (learningSearchPool) with
  // `search` cleared; the numbers must not move.
  assert.deepEqual(
    learningFacetCounts(learningSearchPool(items, 'academy', SHELF_LABELS), q({search: ''}), 'maker', SHELF_LABELS),
    narrowed,
  );
  assert.equal(learningSearchPool(items, '', SHELF_LABELS), items, 'no search, no pass over the rows');

  // Searched by MEANING: "university" and "government" used to find rows only
  // through a shelf label that happened to contain the word.
  assert.deepEqual(selectLearning(items, q({search: 'government'}), SHELF_LABELS).map((x) => x.id), ['gov']);
  assert.deepEqual(selectLearning(items, q({search: 'made by a university'}), SHELF_LABELS).map((x) => x.id), ['mit']);
  assert.match(learningHaystack(items[2], 'Places to learn'), /Made by a product company/);
  assert.doesNotMatch(learningHaystack(items[3], 'Places to learn'), /Made by/);

  // URL: `maker`, because `by` is the Browse-by axis — and both survive together.
  assert.equal(learningSearchFromState(q({maker: 'university'}), 'topic'), '?maker=university&by=topic');
  const back = learningStateFromSearch('?maker=government&by=topic&kind=books');
  assert.equal(back.query.maker, 'government');
  assert.equal(back.query.shelf, 'books');
  assert.equal(back.axis, 'topic');
  for (const state of [q({maker: 'open-project', cost: 'free'}), q({maker: 'individual', search: 'rust'})]) {
    assert.deepEqual(learningStateFromSearch(learningSearchFromState(state, 'shelf')).query, state);
  }
}

// --- language -------------------------------------------------------------

{
  const items = [
    item({id: 'pt', langs: ['pt-BR']}),
    item({id: 'es', langs: ['es']}),
    item({id: 'en', langs: ['en']}),
    item({id: 'none', langs: []}),
  ];
  assert.deepEqual(
    selectLearning(items, q({language: 'pt'}), SHELF_LABELS).map((x) => x.id),
    ['pt'],
    'pt-BR answers Portuguese',
  );
  assert.deepEqual(
    selectLearning(items, q({language: NON_ENGLISH}), SHELF_LABELS)
      .map((x) => x.id)
      .sort(),
    ['es', 'pt'],
  );
  const counts = learningFacetCounts(items, q(), 'language', SHELF_LABELS);
  assert.equal(counts.get('pt'), 1, 'pt-BR counts once, under its base language');
  assert.equal(counts.get(NON_ENGLISH), 2);
  assert.equal(counts.get('es'), 1);
}

{
  // 2026-09-10: a script subtag is part of the grouping key, a region subtag
  // is not. Until this date the key was the bare base code, which merged
  // zh-Hans (53 rows) and zh-Hant (32) into one "Chinese" group that neither
  // reader could use, while correctly folding pt + pt-BR + pt-PT into one
  // Portuguese. Both halves of that rule are pinned here.
  assert.equal(languageGroupKey('pt-BR'), 'pt');
  assert.equal(languageGroupKey('pt'), 'pt');
  assert.equal(languageGroupKey('EN-gb'), 'en');
  assert.equal(languageGroupKey('zh-Hans'), 'zh-Hans');
  assert.equal(languageGroupKey('zh-Hant'), 'zh-Hant');
  assert.equal(languageGroupKey('zh-hant'), 'zh-Hant', 'the key is spelled like the label file');
  assert.equal(languageGroupKey('zh-Hant-TW'), 'zh-Hant', 'region still collapses beside a script');
  assert.equal(languageGroupKey('sr-Cyrl'), 'sr-Cyrl');

  const items = [
    item({id: 'hans', langs: ['zh-Hans']}),
    item({id: 'hant', langs: ['zh-Hant']}),
    item({id: 'both', langs: ['zh-Hans', 'zh-Hant']}),
    item({id: 'br', langs: ['pt-BR']}),
    item({id: 'pt', langs: ['pt']}),
  ];
  const groups = groupLearning(items, 'language', SHELVES, LANGUAGE_LABELS);
  assert.deepEqual(
    groups.map((g) => [g.key, g.label, g.items.length]),
    [
      ['zh-Hans', 'Chinese (Simplified)', 2],
      ['zh-Hant', 'Chinese (Traditional)', 2],
      ['pt', 'Portuguese', 2],
    ],
    'two Chinese groups, adjacent by label, one Portuguese',
  );
  assert.ok(!groups.some((g) => g.key === 'zh'), 'no merged "zh" group survives');

  const counts = learningFacetCounts(items, q(), 'language', SHELF_LABELS);
  assert.equal(counts.get('zh-Hans'), 2);
  assert.equal(counts.get('zh-Hant'), 2);
  assert.equal(counts.get('zh'), undefined);
  assert.equal(counts.get('pt'), 2);

  // Asking for one script returns only that script; asking for the base
  // returns both, the same prefix rule that lets pt answer pt-BR.
  assert.deepEqual(
    selectLearning(items, q({language: 'zh-Hant'}), SHELF_LABELS)
      .map((x) => x.id)
      .sort(),
    ['both', 'hant'],
  );
  assert.deepEqual(
    selectLearning(items, q({language: 'zh'}), SHELF_LABELS)
      .map((x) => x.id)
      .sort(),
    ['both', 'hans', 'hant'],
  );

  // The tail exemption reduces the URL value with the same rule, whatever its
  // case, so ?language=zh-hant keeps Chinese (Traditional) out of the tail.
  const small = groupLearning(
    [item({id: 'hant', langs: ['zh-Hant']}), item({id: 'es1', langs: ['es']})],
    'language',
    SHELVES,
    LANGUAGE_LABELS,
  );
  const folded = foldLanguageTail(small, 'language', 'zh-hant');
  assert.deepEqual(
    folded.map((g) => g.key),
    ['zh-Hant', 'es'],
    'one exempt group and one small group: no tail is built for a single part',
  );
}

// --- ordering and grouping -------------------------------------------------

{
  // No localeCompare anywhere in the module: it is not deterministic across
  // engines, and the server HTML and the browser's first render must agree.
  const source = fs.readFileSync(
    path.join(import.meta.dirname, '..', 'src', 'lib', 'learningFilter.ts'),
    'utf8',
  );
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.equal(
    /\.localeCompare\s*\(/.test(stripped),
    false,
    'localeCompare in a render path has shipped hydration error #418 twice',
  );
}

{
  const items = [
    item({id: 'b', name: 'Bravo', shelf: 'books'}),
    item({id: 'a', name: 'alpha', shelf: 'books'}),
    item({id: 'c', name: 'Charlie', shelf: 'courses-you-can-finish'}),
  ];
  assert.deepEqual(
    selectLearning(items, q(), SHELF_LABELS).map((x) => x.id),
    ['a', 'b', 'c'],
    'case-insensitive, and stable across engines',
  );

  // Group order follows the shelf order, never group size: a board that
  // reorders itself as the reader filters is a ranking wearing a layout.
  const groups = groupLearning(
    selectLearning(items, q(), SHELF_LABELS),
    'shelf',
    SHELVES,
    LANGUAGE_LABELS,
  );
  assert.deepEqual(groups.map((g) => g.key), ['courses-you-can-finish', 'books']);
  assert.deepEqual(groups.map((g) => g.items.length), [1, 2]);
}

{
  // The shelf axis follows LEARNING_SHELF_ORDER, not the order the shelves
  // arrive in: a newcomer on a phone met the learning-platforms directory
  // first and reached courses 10,400px down (measured 2026-09-23).
  const shelves = [
    {key: 'learning-platforms', label: 'Learning platforms'},
    {key: 'courses-you-can-finish', label: 'Full courses'},
  ];
  const items = [
    item({id: 'p', shelf: 'learning-platforms'}),
    item({id: 'c', shelf: 'courses-you-can-finish'}),
  ];
  assert.deepEqual(
    groupLearning(items, 'shelf', shelves, LANGUAGE_LABELS).map((g) => g.key),
    ['courses-you-can-finish', 'learning-platforms'],
  );
}

{
  // Rows with no recorded language are not a language: last, and named as
  // what they are.
  const items = [item({id: 'none', langs: []}), item({id: 'es', langs: ['es']})];
  const groups = groupLearning(items, 'language', SHELVES, LANGUAGE_LABELS);
  assert.equal(groups.at(-1).key, 'unstated');
  assert.equal(groups.at(-1).label, 'Language not recorded');
}

{
  // A reader who types their language in its own name finds it: 'español'
  // found 0 entries before searchExtra carried the endonym.
  const items = [
    item({id: 'es', langs: ['es'], searchExtra: 'español'}),
    item({id: 'en', langs: []}),
  ];
  assert.deepEqual(
    selectLearning(items, q({search: 'español'}), SHELF_LABELS).map((x) => x.id),
    ['es'],
  );
}

{
  // Every language the data names has its own-language name, so the search
  // above works for Suomi and తెలుగు as well as Español. English is the
  // page's own language and needs none.
  const endonyms = JSON.parse(
    fs.readFileSync(new URL('../src/data/languageEndonyms.json', import.meta.url), 'utf8'),
  );
  const landscape = JSON.parse(
    fs.readFileSync(new URL('../data/landscape.json', import.meta.url), 'utf8'),
  );
  const codes = new Set();
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      for (const row of sub.items) for (const code of row.languageCodes ?? []) codes.add(code);
    }
  }
  const missing = [...codes].filter((code) => code !== 'en' && !endonyms[code]);
  assert.deepEqual(missing, [], 'src/data/languageEndonyms.json has no own-language name for these codes');
}

{
  // An item with two topics appears under both, which is the point of the
  // subject axis — and must not be silently deduplicated to one.
  const items = [item({id: 'two', topics: ['ai-agents', 'machine-learning']})];
  const groups = groupLearning(items, 'topic', SHELVES, LANGUAGE_LABELS);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.items[0].id), ['two', 'two']);
}

{
  // Nothing falls out of the board. Every selected row lands in at least one
  // group on every axis, including rows with no level and no language.
  const items = [
    item({id: 'bare', level: undefined, langs: [], topics: []}),
    item({id: 'full', level: 'advanced', langs: ['ja'], topics: ['ai-agents']}),
  ];
  for (const axis of Object.keys(LEARNING_AXIS_LABELS)) {
    const groups = groupLearning(items, axis, SHELVES, LANGUAGE_LABELS);
    const seen = new Set(groups.flatMap((g) => g.items.map((x) => x.id)));
    assert.deepEqual([...seen].sort(), ['bare', 'full'], `${axis} drops a row`);
  }
}

// --- a shelf's own routes on the Kind axis (2026-09-24) -----------------------

{
  // The courses shelf's shape: routes by track, one by cost, a rest label.
  const intents = {
    restLabel: 'Other courses',
    groups: [
      {key: 'lectures', question: 'Follow a university lecture course', match: {track: ['open-lecture-courses']}, starts: ['zeta']},
      {key: 'short', question: 'Something short', hint: 'An afternoon or a weekend.', match: {track: ['short-workshops']}},
      {key: 'teachers', question: 'I teach', match: {track: ['teacher-courses']}},
      // A second route that the FIRST already claims every row of: first
      // match wins, so it is empty and not drawn.
      {key: 'shadowed', question: 'Also lectures', match: {track: ['open-lecture-courses']}},
    ],
  };
  const rows = selectLearning(
    [
      item({id: 'alpha', name: 'Alpha', track: 'open-lecture-courses'}),
      item({id: 'beta', name: 'Beta', track: 'open-lecture-courses', landmark: 'A strong pick for this reader, with a reason given here.'}),
      item({id: 'zeta', name: 'Zeta', track: 'open-lecture-courses'}),
      item({id: 'gamma', name: 'Gamma', track: 'short-workshops'}),
      item({id: 'delta', name: 'Delta', track: 'mystery'}),
      item({id: 'eps', name: 'Epsilon'}),
    ],
    q(),
    SHELF_LABELS,
  );
  const routes = splitLearningGroup(rows, intents);
  assert.deepEqual(
    routes.map((route) => [route.key, route.question, route.items.map((x) => x.id), route.isRest]),
    [
      // The pick leads (this page's rule: a landmark opens its group), then
      // the route's start, then name order.
      ['lectures', 'Follow a university lecture course', ['beta', 'zeta', 'alpha'], false],
      ['short', 'Something short', ['gamma'], false],
      // The remainder last, under the shelf's own label, in name order.
      ['rest', 'Other courses', ['delta', 'eps'], true],
    ],
    'declared order, first match wins, empty routes dropped, rest last',
  );
  assert.equal(routes[1].hint, 'An afternoon or a weekend.');
  // A pick that is also a start leads the picks; a start leads the rest.
  const tiers = splitLearningGroup(
    selectLearning(
      [
        item({id: 'p1', name: 'P1', track: 'open-lecture-courses', landmark: 'A strong pick for this reader, with a reason given here.'}),
        item({id: 'p2', name: 'P2', track: 'open-lecture-courses', landmark: 'A strong pick for this reader, with a reason given here.'}),
        item({id: 'n1', name: 'N1', track: 'open-lecture-courses'}),
        item({id: 'n2', name: 'N2', track: 'open-lecture-courses'}),
      ],
      q(),
      SHELF_LABELS,
    ),
    {restLabel: 'Rest', groups: [{key: 'l', question: 'L', match: {track: ['open-lecture-courses']}, starts: ['p2', 'n2']}]},
  );
  assert.deepEqual(tiers[0].items.map((x) => x.id), ['p2', 'p1', 'n2', 'n1']);
  // Every row exactly once.
  assert.deepEqual(routes.flatMap((route) => route.items.map((x) => x.id)).sort(), rows.map((x) => x.id).sort());

  // withLearningRoutes: only the Kind axis, only shelves with routes, and the
  // group's items become the routes' concatenation so its count and tiles agree.
  const shelves = [
    {key: 'courses-you-can-finish', label: 'Full courses', intents},
    {key: 'books', label: 'Books'},
  ];
  const board = [
    ...rows,
    item({id: 'book', name: 'A book', shelf: 'books'}),
  ];
  const grouped = withLearningRoutes(groupLearning(board, 'shelf', shelves, LANGUAGE_LABELS), 'shelf', shelves);
  const courses = grouped.find((group) => group.key === 'courses-you-can-finish');
  assert.deepEqual(courses.routes.map((route) => route.key), ['lectures', 'short', 'rest']);
  assert.deepEqual(courses.items.map((x) => x.id), ['beta', 'zeta', 'alpha', 'gamma', 'delta', 'eps']);
  assert.equal(grouped.find((group) => group.key === 'books').routes, undefined, 'a shelf with no routes stays one run');
  const byTopic = groupLearning(board, 'topic', shelves, LANGUAGE_LABELS);
  assert.deepEqual(withLearningRoutes(byTopic, 'topic', shelves), byTopic, 'other axes are untouched');
  // Filtering first, then splitting: a route the filter empties is not drawn.
  const filtered = withLearningRoutes(
    groupLearning(selectLearning(board, q({search: 'gamma'}), SHELF_LABELS), 'shelf', shelves, LANGUAGE_LABELS),
    'shelf',
    shelves,
  );
  assert.deepEqual(filtered[0].routes.map((route) => route.key), ['short']);
}

// --- URL state -------------------------------------------------------------

{
  const {query, axis} = learningStateFromSearch('?q=git&kind=books&level=newcomer&by=topic');
  assert.equal(query.search, 'git');
  assert.equal(query.shelf, 'books');
  assert.equal(query.level, 'newcomer');
  assert.equal(axis, 'topic');

  // `q`, not `search`. The site's search plugin emits ?q= deep links, and a
  // page reading a different name ignores every one of them silently.
  assert.match(learningSearchFromState(q({search: 'git'}), 'shelf'), /(^|[?&])q=git/);

  // Round trip, including the default axis being left out of the URL.
  for (const [state, wantAxis] of [
    [q({search: 'a b', cost: 'free'}), 'shelf'],
    [q({language: NON_ENGLISH, topic: 'ai-agents'}), 'level'],
    [q(), 'shelf'],
  ]) {
    const search = learningSearchFromState(state, wantAxis);
    const back = learningStateFromSearch(search);
    assert.deepEqual(back.query, state);
    assert.equal(back.axis, wantAxis);
  }
  assert.equal(learningSearchFromState(q(), 'shelf'), '', 'a clean board has a clean URL');

  // An unknown axis in a hand-edited URL falls back rather than rendering an
  // empty board.
  assert.equal(learningStateFromSearch('?by=nonsense').axis, 'shelf');

  // A retired shelf key (data/retired-ids.json `shelves`) is forwarded WHERE
  // THE URL IS READ, so no render counts the dead key; a key that names no
  // shelf is cleared and reported instead of filtering to "0 of N".
  // scripts/test-shelf-aliases.mjs holds the full matrix.
  const kinds = {live: new Set(SHELVES.map((shelf) => shelf.key)), aliases: {'old-books': 'books'}};
  const forwarded = learningStateFromSearch('?kind=old-books&cost=free', kinds);
  assert.equal(forwarded.query.shelf, 'books');
  assert.equal(forwarded.query.cost, 'free');
  assert.deepEqual(forwarded.kindNotice, {kind: 'renamed', from: 'old-books', to: 'books'});
  const dead = learningStateFromSearch('?kind=no-such-shelf', kinds);
  assert.equal(dead.query.shelf, '');
  assert.deepEqual(dead.kindNotice, {kind: 'unknown', from: 'no-such-shelf'});
  assert.equal(learningStateFromSearch('?kind=books', kinds).kindNotice, null, 'a live key is untouched');
}

// --- about: "everything that teaches this tool" ------------------------------

{
  // 2026-09-18. A tool's card on the Landscape says "Learn it: A · B · C · all
  // 7 on the learning map →", and that link is ?about=<tool id>. It must list
  // exactly the resources whose `about` names the tool — the same rows the
  // card counted — and survive the URL round trip like every other field.
  const claude = {id: 'claude-code', name: 'Claude Code', href: '/docs/tools/x/claude-code'};
  const cursor = {id: 'cursor', name: 'Cursor', href: '/docs/tools/x/cursor'};
  const items = [
    item({id: 'a', name: 'Course on Claude Code', aboutRows: [claude]}),
    item({id: 'b', name: 'Hooks reference', aboutRows: [claude, cursor]}),
    item({id: 'c', name: 'Unrelated'}),
  ];
  assert.deepEqual(
    selectLearning(items, q({about: 'claude-code'}), SHELF_LABELS).map((x) => x.id),
    ['a', 'b'],
  );
  assert.deepEqual(
    selectLearning(items, q({about: 'cursor'}), SHELF_LABELS).map((x) => x.id),
    ['b'],
  );
  assert.equal(selectLearning(items, q({about: 'nothing'}), SHELF_LABELS).length, 0);

  const {query} = learningStateFromSearch('?about=claude-code&level=newcomer');
  assert.equal(query.about, 'claude-code');
  assert.equal(learningSearchFromState(q({about: 'cursor'}), 'shelf'), '?about=cursor');

  // The chip names the tool with the name the build resolved, and says the
  // id back when nothing on the map points at it rather than inventing one.
  assert.equal(aboutLabel(items, 'cursor'), 'Cursor');
  assert.equal(aboutLabel(items, 'no-such-tool'), 'no-such-tool');

  // The name a reader types finds the relationship, not only the title.
  assert.deepEqual(
    selectLearning(items, q({search: 'cursor'}), SHELF_LABELS).map((x) => x.id),
    ['b'],
  );
}

// --- the shared row modules the projection is built with --------------------

{
  // plugins/lib/row-href.js carries a copy of compareNamesForRender, because
  // the build runs under plain Node and CI's Node 22 cannot import the .ts.
  // A copy is only safe while it is the same function; this is what says so.
  const names = [
    'aider', 'Aider', 'AIDER', 'Zed', 'zed', '東京大学松尾・岩澤研究室', '极客时间',
    'Éducation', 'education', 'a', 'A', '', ' spaced', 'x-1', 'x_1', 'X1',
  ];
  for (const a of names) {
    for (const b of names) {
      assert.equal(
        Math.sign(rowHref.compareRowNames(a, b)),
        Math.sign(compareNamesForRender(a, b)),
        `compareRowNames disagrees with compareNamesForRender on ${JSON.stringify([a, b])}`,
      );
    }
  }

  // One destination rule for every derived link to a row.
  const sections = {courses: '/docs/learn/courses'};
  assert.equal(
    rowHref.hrefForRow({kind: 'hub', id: 'x', permalink: '/docs/tools/a/x'}, sections),
    '/docs/tools/a/x',
  );
  assert.equal(
    rowHref.hrefForRow({kind: 'map-only', id: 'y', name: 'Y', shelfKey: 'courses'}, sections),
    '/docs/learn/courses#shelf-entry-y',
  );
  assert.equal(
    rowHref.hrefForRow({kind: 'map-only', id: 'z', name: 'Z z', shelfKey: 'none'}, sections),
    '/landscape?q=Z%20z#landscape-entry-z',
  );
  assert.equal(rowHref.canonicalRowId({kind: 'hub', permalink: '/docs/tools/a/x/'}), 'x');
  assert.equal(rowHref.canonicalRowId({kind: 'map-only', id: 'y'}), 'y');

  // The retirement matrix (plugins/lib/row-state.js). A tombstone is hidden
  // everywhere; a retired lifecycle is shown on the map and left off this one.
  assert.equal(rowState.isTombstone({status: 'retired'}), true);
  assert.equal(rowState.isLive({status: 'retired'}), false);
  assert.equal(rowState.isRetired({lifecycle: 'retired'}), true);
  assert.equal(rowState.isTombstone({lifecycle: 'retired'}), false);
  assert.equal(rowState.isLive({lifecycle: 'retired'}), false);
  assert.equal(rowState.isLive({lifecycle: 'closing'}), true);
  assert.equal(rowState.isLive({}), true);

  // And the consumers USE it. Two hand-typed comparisons, `status !==
  // 'retired'` and `lifecycle !== 'retired'`, were the whole of this logic in
  // seven places, and nothing made a new surface pick the right one. The
  // modules that moved onto row-state.js on 2026-09-18 may not grow a private
  // copy back — and each must use the predicate the consumer matrix in
  // row-state.js gives its surface, because the two are easy to swap and a
  // swap moves a count without failing anything else: ShelfRoutes on
  // `!isTombstone` would quietly count withdrawn courses in the chooser, and
  // search on `isLive` would quietly stop finding a course that closed.
  //
  // [file, how it loads the module, predicates it must call, ones it must not]
  const ROW_STATE_CJS = /require\(['"]\.{1,2}\/(?:lib\/)?row-state(?:\.js)?['"]\)/;
  const consumers = [
    // /learning, shelf chooser counts and landmark eligibility (isLive); the
    // map and shelf modules (!isTombstone).
    ['plugins/materials-index.js', ROW_STATE_CJS, ['isLive', 'isTombstone'], []],
    // topicLearningCounts (isLive); topicResourceCounts (!isTombstone).
    ['scripts/generate-people-topics.mjs', /row-state\.js['"]/, ['isLive', 'isTombstone'], []],
    // "Learn it:" counts only what /learning lists (isLive); the index skips
    // tombstones (!isTombstone).
    ['plugins/lib/relationships.js', ROW_STATE_CJS, ['isLive', 'isTombstone'], []],
    // The /explore model (2026-09-29): the catalogue population is
    // !isTombstone (what /landscape?topic= shows), the learning and stats
    // populations are isLive (what /learning shows; what lift is counted on).
    ['plugins/lib/explore-model.js', ROW_STATE_CJS, ['isLive', 'isTombstone'], []],
    // Search, llms-full and /made-by describe what exists: !isTombstone only.
    ['plugins/scalable-search.js', ROW_STATE_CJS, ['isTombstone'], ['isLive', 'isRetired']],
    ['plugins/llms-txt.js', ROW_STATE_CJS, ['isTombstone'], ['isLive', 'isRetired']],
    ['plugins/lib/entity-gather.js', ROW_STATE_CJS, ['isTombstone'], ['isLive', 'isRetired']],
    // ShelfRoutes counts answer "what can I open today": isLive only.
    [
      'src/components/ShelfRoutes/index.tsx',
      /from ['"]@site\/plugins\/lib\/row-state['"]/,
      ['isLive'],
      ['isTombstone', 'isRetired'],
    ],
  ];
  const stripComments = (source) =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  // A comparison of a row's `status` or `lifecycle` with 'retired', either
  // way round. `access.status` is excluded on purpose: it is a navigator
  // MaterialEntry's access_status (src/pages/opportunity-navigator.tsx), a
  // different record the consumer matrix does not govern.
  const HAND_COMPARISON =
    /(?<!access\.)\b(?:status|lifecycle)\s*[!=]==?\s*['"]retired['"]|['"]retired['"]\s*[!=]==?\s*[\w$.?]*\b(?:status|lifecycle)\b/;
  // Controls on each side of that pattern, so it can neither go blind nor
  // start flagging the navigator's own field.
  for (const [line, flagged] of [
    ["if (item.status === 'retired') continue;", true],
    ['items.filter((item) => item.lifecycle!=="retired")', true],
    ["if ('retired' === row.status) return;", true],
    ["entry.access.status !== 'retired',", false],
    ["if (isTombstone(item)) continue;", false],
    ["const label = status === 'retiring';", false],
  ]) {
    assert.equal(HAND_COMPARISON.test(line), flagged, `HAND_COMPARISON on ${line}`);
  }
  for (const [file, loads, must, mustNot] of consumers) {
    const code = stripComments(
      fs.readFileSync(path.join(import.meta.dirname, '..', file), 'utf8'),
    );
    assert.match(code, loads, `${file} does not load plugins/lib/row-state.js`);
    assert.equal(
      HAND_COMPARISON.test(code),
      false,
      `${file} compares a row against 'retired' by hand — use isTombstone / isRetired / isLive`,
    );
    for (const name of must) {
      assert.match(code, new RegExp(`\\b${name}\\(`), `${file} should call ${name}() (row-state.js matrix)`);
    }
    for (const name of mustNot) {
      assert.equal(
        new RegExp(`\\b${name}\\(`).test(code),
        false,
        `${file} calls ${name}(), which the row-state.js matrix does not give this surface`,
      );
    }
  }

  // And a NEW surface. Every reader-facing file — the build plugins and
  // everything under src/ — is scanned, so a module added after this list was
  // written cannot type the comparison by hand and pass because nobody listed
  // it. row-state.js is the one place the comparison is allowed to live.
  const walk = (dir) =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return /\.(?:[cm]?js|tsx?)$/.test(entry.name) ? [full] : [];
    });
  const root = path.join(import.meta.dirname, '..');
  const scanned = [path.join(root, 'plugins'), path.join(root, 'src')].flatMap(walk);
  // A scan that reached none of the listed consumers is blind, not clean.
  for (const [file] of consumers.filter(([file]) => !file.startsWith('scripts/'))) {
    assert.ok(scanned.includes(path.join(root, file)), `the reader-facing scan never reached ${file}`);
  }
  const handTyped = scanned
    .filter((file) => path.relative(root, file) !== path.join('plugins', 'lib', 'row-state.js'))
    .filter((file) => HAND_COMPARISON.test(stripComments(fs.readFileSync(file, 'utf8'))))
    .map((file) => path.relative(root, file));
  assert.deepEqual(
    handTyped,
    [],
    `compare a row against 'retired' through plugins/lib/row-state.js, not by hand: ${handTyped.join(', ')}`,
  );

  // And no localeCompare in anything under src/. A sort there runs in Node on
  // the server and again in the reader's browser during hydration, and
  // localeCompare orders by each engine's own collation data and, without a
  // locale argument, by the reader's language: Estonian collation puts "zh"
  // before "ta", so a tie between two language counts on an organization page
  // came out in one order from the server and another in an et-EE browser,
  // and React reported a hydration error. Sort in code-unit order
  // (compareNamesForRender for names). The build plugins render once, in
  // Node, and are not scanned here.
  const LOCALE_COMPARE = /\.localeCompare\(/;
  for (const [line, flagged] of [
    ['a[0].localeCompare(b[0])', true],
    ["a.name.localeCompare(b.name, 'en')", true],
    ['compareNamesForRender(a.name, b.name)', false],
  ]) {
    assert.equal(LOCALE_COMPARE.test(line), flagged, `LOCALE_COMPARE on ${line}`);
  }
  const rendered = scanned.filter((file) => file.startsWith(path.join(root, 'src') + path.sep));
  assert.ok(
    rendered.includes(path.join(root, 'src', 'components', 'EntityPage', 'index.tsx')),
    'the src/ scan never reached src/components/EntityPage/index.tsx',
  );
  const collated = rendered
    .filter((file) => LOCALE_COMPARE.test(stripComments(fs.readFileSync(file, 'utf8'))))
    .map((file) => path.relative(root, file));
  assert.deepEqual(
    collated,
    [],
    `sort in code-unit order (compareNamesForRender for names), never with localeCompare, under src/: ${collated.join(', ')}`,
  );
}

// --- the reason the page exists -------------------------------------------

{
  // Against the REAL generated projection, not a fixture: the query that no
  // other surface in this repo can answer must return an answer, and that
  // answer must cross shelves. If this ever fails, either the data moved or
  // the page has stopped being worth its own route.
  const generated = path.join(
    import.meta.dirname,
    '..',
    '.docusaurus',
    'materials-index',
    'default',
    'learning-index.json',
  );
  if (!fs.existsSync(generated)) {
    console.error(
      'learning-index.json is missing — run `npm run build` first. Skipping is not an option here: a silent skip reads as a pass.',
    );
    process.exit(1);
  }
  const index = JSON.parse(fs.readFileSync(generated, 'utf8'));
  const labels = Object.fromEntries(index.shelves.map((shelf) => [shelf.key, shelf.label]));
  // 13 since 2026-09-24: official-docs split off specifications-references
  // (the maintainer's docs and lookups apart from standards and policy).
  assert.equal(index.shelves.length, 13, 'thirteen resource shelves');
  assert.ok(index.items.length > 1000, `only ${index.items.length} rows projected`);

  // /learning counts its facets over ONE search pass (learningSearchPool) with
  // `search` cleared. On the real rows, for every facet the page counts, that
  // must give exactly what counting the whole query from scratch gives.
  {
    const facets = ['shelf', 'topic', 'level', 'cost', 'scope', 'language', 'skill', 'maker'];
    const queries = [
      q(),
      q({search: 'py'}),
      q({search: 'python course', cost: 'free'}),
      q({search: 'university', level: 'newcomer', shelf: 'courses-you-can-finish'}),
      q({search: 'machine learning', language: 'es', topic: 'machine-learning'}),
    ];
    let nonEmpty = 0;
    for (const query of queries) {
      const pool = learningSearchPool(index.items, query.search, labels);
      for (const facet of facets) {
        const direct = learningFacetCounts(index.items, query, facet, labels);
        if (direct.size > 0) nonEmpty += 1;
        assert.deepEqual(
          new Map([...learningFacetCounts(pool, {...query, search: ''}, facet, labels)].sort()),
          new Map([...direct].sort()),
          `facet '${facet}' for ${JSON.stringify(query)} differs when counted over the search pool`,
        );
      }
    }
    assert.ok(nonEmpty > 20, `only ${nonEmpty} non-empty facet counts compared — is the identity above checking anything?`);
  }

  const crossShelf = selectLearning(
    index.items,
    q({cost: 'free', level: 'newcomer', language: 'es'}),
    labels,
  );
  assert.ok(crossShelf.length >= 8, `free + newcomer + Spanish returned ${crossShelf.length}`);
  const shelves = new Set(crossShelf.map((x) => x.shelf));
  assert.ok(
    shelves.size >= 4,
    `the answer must cross shelves; it sat in ${shelves.size} — a single-shelf answer belongs on that shelf's own page`,
  );

  // The projection is a projection: no row may carry a field the shelf pages
  // do not own, and every row must be traceable back to one.
  // Every field here must be a projection of a field the shelf pages already
  // own. `routeStart` was added on 2026-09-07 and this assertion caught it,
  // which is what it is for: it is authored in a shelf's `intents` block as
  // that shelf's own answer to "where do I start for this question", and it is
  // what decides which rows the map draws larger. If the map ever wanted to
  // pick its own, it would have to add a field that is not in this list.
  //
  // `scope` was added on 2026-09-07 and this assertion caught that too. It is
  // the Landscape's own course | single | catalog field, recorded on 3,149 of
  // 3,151 resources, projected unchanged — it answers "a whole course, one
  // lesson, or a place to browse", which the filters could not express at all.
  //
  // `landmark` was added on 2026-09-08 and is the same kind of projection: one
  // authored sentence on the Landscape row saying why the entry is a reference
  // point. It replaced `routeStart` as what the map draws larger, so the
  // emphasis now arrives with its own reason instead of borrowing a shelf's
  // routing decision.
  //
  // `recommendedFor` joined it on 2026-09-14, when `landmark` stopped meaning
  // "a fixed point to orient by" and started meaning "one of the strongest
  // options here". A recommendation without a scope is the puffery the old
  // rules existed to stop, so the two travel together: the sentence says why,
  // this says who or what it is for. Projected unchanged, like `landmark`.
  //
  // `by`, `byMore` and `aboutRows` joined on 2026-09-18, and this assertion
  // caught all three. They are the first fields here that are neither
  // authored on the row nor derived from its shelf: `by` is the reverse of a
  // person's `works` in data/people.json, `aboutRows` the forward half of the
  // row's own `about`, both resolved by plugins/materials-index.js. What keeps
  // them projections rather than inventions is WHERE they are stamped — on the
  // same item objects the shelf modules serialize — which the loop after this
  // one checks value for value against every shelf module, so the map can
  // never say "By X" or "About Y" about a row whose shelf page does not.
  //
  // `mentionedIn` joined them later on 2026-09-18 — the guides whose authored
  // links name the row. It was the one relationship field the Landscape and
  // shelf cards printed and this projection dropped, so a learner who came in
  // through /learning was the only reader with no way from a row back to the
  // guide that discusses it. Same kind as the three above: derived by
  // plugins/lib/relationships.js onto the shared item objects, and checked
  // value for value against the shelf modules below.
  const allowed = new Set([
    'id', 'name', 'summary', 'url', 'shelf', 'topics', 'level', 'cost', 'langs',
    'skills', 'logo', 'onSite', 'lifecycle', 'checked', 'permalink', 'routeStart',
    'scope', 'landmark', 'recommendedFor', 'by', 'byMore', 'aboutRows', 'mentionedIn',
    // What a free-to-read resource costs to run; projected since 2026-09-23.
    'costNote',
    // Who publishes it (2026-09-24): a hub row's front-matter made_by, a
    // map-only row's madeBy — the same value /landscape's card prints as
    // "Made by …", checked against the shelf module below.
    'madeBy',
    // Sparse, conservative provider/subject ownership from reviewed entity
    // identities. Absence is unknown; the index never publishes false.
    'official',
    // The row's track (2026-09-24): what the shelf's own routes match on, so
    // the Kind axis splits a shelf into the sub-groups its page shows.
    'track',
    // A dated window's day and what it means (2026-10-17), on deadline,
    // closing and cohort rows only: a tile says "Closes 19 Dec" and later
    // "Date passed", as the Landscape's tile for the same row does. Until
    // then this map said only "Has a deadline", for Code in Place 19 days
    // after it closed (promises judge P2). Checked against the shelf module
    // below, like the fields above.
    'lifecycleDate', 'lifecycleNote',
  ]);
  for (const row of index.items) {
    assert.ok(row.official === undefined || row.official === true, `${row.id} has invalid official provenance`);
    for (const key of Object.keys(row)) {
      assert.ok(allowed.has(key), `learning-index invented a field: ${key}`);
    }
    assert.ok(labels[row.shelf], `${row.id} points at an unknown shelf ${row.shelf}`);
  }
  {
    const shelfRows = new Map();
    for (const shelf of index.shelves) {
      const module = JSON.parse(
        fs.readFileSync(
          path.join(
            import.meta.dirname, '..', '.docusaurus', 'materials-index', 'default',
            `shelf-${shelf.key}.json`,
          ),
          'utf8',
        ),
      );
      for (const item of module.items) shelfRows.set(item.id, item);
    }
    for (const row of index.items) {
      const owner = shelfRows.get(row.id);
      assert.ok(owner, `${row.id} is on the learning map and on no shelf module`);
      for (const key of ['by', 'byMore', 'aboutRows', 'mentionedIn', 'onSite', 'madeBy', 'track']) {
        assert.deepEqual(
          row[key] ?? null,
          (key === 'onSite' && owner[key]?.length === 0 ? null : owner[key]) ?? null,
          `${row.id}.${key} on the learning map differs from its shelf module`,
        );
      }
      // The window's day and note, on dated rows only. A row being checked
      // can keep a date in its record, but that date is not its window, and
      // the map must not say "Closes" or "Date passed" of it.
      for (const key of ['lifecycleDate', 'lifecycleNote']) {
        assert.deepEqual(
          row[key] ?? null,
          DATED_LIFECYCLES.has(row.lifecycle) ? (owner[key] ?? null) : null,
          `${row.id}.${key} on the learning map differs from its shelf module`,
        );
      }
    }
    assert.ok(
      index.items.some((row) => row.lifecycleDate),
      'no learning row carries the date of its window — is the comparison above checking anything?',
    );
    // Not nothing compared with nothing. The loop above is what fails when
    // the projection drops `mentionedIn` again — but only while some shelf
    // row carries one, so say so rather than pass on an empty field.
    const mentioned = [...shelfRows.values()].filter(
      (item) => (item.mentionedIn ?? []).length > 0 && index.items.some((row) => row.id === item.id),
    );
    assert.ok(mentioned.length > 0, 'no learning row carries "Mentioned in:" on its shelf module — is the comparison above checking anything?');
  }

  // The Kind axis splits each shelf by its OWN routes, so the learning map and
  // the shelf page must put every row under the same question. Checked
  // against the shelf page's grouping (groupByIntent over the shelf module),
  // shelf by shelf, row by row.
  {
    let routed = 0;
    for (const shelf of index.shelves) {
      if (!shelf.intents) continue;
      const module = JSON.parse(
        fs.readFileSync(
          path.join(import.meta.dirname, '..', '.docusaurus', 'materials-index', 'default', `shelf-${shelf.key}.json`),
          'utf8',
        ),
      );
      const pageGroup = new Map();
      for (const bucket of groupByIntent(module.items, module.intents)) {
        for (const entry of bucket.entries) pageGroup.set(entry.id, bucket.key);
      }
      const rows = index.items.filter((row) => row.shelf === shelf.key);
      for (const route of splitLearningGroup(rows, shelf.intents)) {
        for (const row of route.items) {
          routed += 1;
          assert.equal(
            route.key,
            pageGroup.get(row.id),
            `${row.id} sits under '${route.key}' on /learning and '${pageGroup.get(row.id)}' on its shelf page`,
          );
        }
      }
      // The projection carries exactly the fields the split reads.
      for (const group of shelf.intents.groups) {
        for (const key of Object.keys(group)) {
          assert.ok(['key', 'question', 'hint', 'match', 'starts'].includes(key), `${shelf.key}/${group.key} projects '${key}'`);
        }
      }
    }
    assert.ok(routed > 1000, `only ${routed} learning rows were routed — are the shelves' intents projected?`);
  }

  // Retired rows are dropped at projection time, so the map cannot show
  // something the shelf pages have already withdrawn.
  assert.equal(
    index.items.filter((row) => row.lifecycle === 'retired').length,
    0,
    'a retired row reached the learning map',
  );

  // Every vocabulary the filters offer must actually be the shared one.
  for (const row of index.items) {
    if (row.level) assert.ok(LEVEL_ORDER.includes(row.level), `unknown level ${row.level}`);
    if (row.cost) assert.ok(COST_ORDER.includes(row.cost), `unknown cost ${row.cost}`);
  }
}

{
  // ROUTING, not emphasis — the distinction this file used to blur. Until
  // 2026-09-08 `routeStart` was also what the map drew larger, so these two
  // assertions were doing double duty. They now check exactly one thing:
  // every shelf still names somewhere to start, which is what ShelfRoutes and
  // the overview choosers read.
  const generated = path.join(
    import.meta.dirname, '..', '.docusaurus', 'materials-index', 'default', 'learning-index.json',
  );
  const index = JSON.parse(fs.readFileSync(generated, 'utf8'));
  const starts = index.items.filter((row) => row.routeStart);
  assert.ok(starts.length > 40, `only ${starts.length} rows carry routeStart`);
  const shelves = new Set(starts.map((row) => row.shelf));
  assert.equal(
    shelves.size,
    index.shelves.length,
    'every shelf must name at least one starting point, or the routes have a hole',
  );

  // EMPHASIS. Authored per entry, gated by scripts/validate-landscape.mjs, and
  // a small minority by construction — if it ever stops being one, the map has
  // no reference points, only a louder board.
  const landmarks = index.items.filter((row) => row.landmark);
  assert.ok(landmarks.length > 0, 'no learning row carries a landmark sentence');
  assert.ok(
    landmarks.length / index.items.length < 0.05,
    `${landmarks.length} of ${index.items.length} is too many to read as landmarks`,
  );
  for (const row of landmarks) {
    assert.equal(typeof row.landmark, 'string', `${row.id} landmark is not a sentence`);
    assert.ok(
      row.landmark.length >= 40 && row.landmark.length <= 132,
      `${row.id} landmark is ${row.landmark.length} characters`,
    );
  }
}

// THE LADDER (2026-10-26): each topic's three levels on /learning. A rung's
// count is exactly what its link (?topic=&level=) opens; the names on it are
// only an editors' pick or a kind's starting point, at most three — never
// padded with ordinary rows.
{
  const rows = [
    {id: 'c', name: 'C course', shelf: 'books', topics: ['t'], level: 'newcomer', routeStart: true},
    {id: 'b', name: 'B pick', shelf: 'books', topics: ['t'], level: 'newcomer', landmark: 'why'},
    {id: 'a', name: 'A plain', shelf: 'books', topics: ['t'], level: 'newcomer'},
    {id: 'd', name: 'D pick', shelf: 'books', topics: ['t'], level: 'newcomer', landmark: 'why'},
    {id: 'e', name: 'E start', shelf: 'books', topics: ['t'], level: 'newcomer', routeStart: true},
    {id: 'x', name: 'X plain', shelf: 'books', topics: ['t'], level: 'advanced'},
    {id: 'y', name: 'Y other', shelf: 'books', topics: ['u'], level: 'newcomer', landmark: 'why'},
  ];
  const [ladder] = learningLadders(rows, ['t'], SHELF_LABELS);
  assert.equal(ladder.count, 6);
  assert.deepEqual(ladder.rungs.map((rung) => rung.level), LEVEL_ORDER);
  const [newcomer, intermediate, advanced] = ladder.rungs;
  assert.equal(newcomer.count, 5);
  assert.deepEqual(newcomer.named.map((row) => row.id), ['b', 'd', 'c'], 'picks, then starts, three at most');
  assert.equal(newcomer.marked, 4, 'the pool the three are cut from is counted');
  assert.equal(intermediate.count, 0);
  assert.equal(intermediate.marked, 0);
  assert.equal(advanced.count, 1);
  assert.deepEqual(advanced.named, [], 'an unmarked row is never named');
  for (const rung of ladder.rungs) {
    assert.equal(
      rung.count,
      selectLearning(rows, {...EMPTY_LEARNING_QUERY, topic: 't', level: rung.level}, SHELF_LABELS).length,
      'a rung counts what its link opens',
    );
  }
}

// THE LADDER'S ORDER (refinement, 2026-10-26): kind of material first — a
// course or a class before a lesson, a lesson before docs, docs before
// research and news — then a pick before a starting point inside that tier,
// then the board's name order. A course that is only a starting point comes
// before a benchmark that is a pick: the rung answers "what do I do next?".
{
  const rows = [
    {id: 'a', name: 'A bench', shelf: 'research-benchmarks', topics: ['t'], level: 'advanced', landmark: 'why'},
    {id: 'b', name: 'B docs', shelf: 'official-docs', topics: ['t'], level: 'advanced', landmark: 'why'},
    {id: 'c', name: 'C class', shelf: 'university-class-materials', topics: ['t'], level: 'advanced', routeStart: true},
    {id: 'd', name: 'D lesson', shelf: 'single-lessons-and-material', topics: ['t'], level: 'advanced', routeStart: true},
    {id: 'e', name: 'E course', shelf: 'courses-you-can-finish', topics: ['t'], level: 'advanced', landmark: 'why'},
    {id: 'f', name: 'F news', shelf: 'blogs-newsletters', topics: ['t'], level: 'advanced', routeStart: true},
  ];
  const [ladder] = learningLadders(rows, ['t'], SHELF_LABELS);
  const advanced = ladder.rungs.find((rung) => rung.level === 'advanced');
  assert.deepEqual(
    advanced.named.map((row) => row.id),
    ['e', 'c', 'd'],
    'courses and classes (a pick before a start), then lessons; docs and research wait',
  );
  assert.equal(advanced.marked, 6);
}

// ARRIVAL: a link that asks for the catalogue folds the journeys. The inline
// script must give the same answer as the function for every field.
{
  assert.equal(learningArrivalNarrowed('', ''), false);
  assert.equal(learningArrivalNarrowed('?utm=x', '#start-here'), false);
  for (const param of LEARNING_URL_PARAMS) {
    assert.equal(learningArrivalNarrowed(`?${param}=x`, ''), true, `?${param}= folds`);
  }
  assert.equal(learningArrivalNarrowed('', '#learn-cs50'), true);
  assert.equal(learningArrivalNarrowed('', '#lgrp-books'), true);
  const script = learningArrivalScript();
  for (const [search, hash] of [['', ''], ['?kind=books', ''], ['?by=topic', ''], ['', '#learn-x'], ['?q=', '']]) {
    const marks = {};
    const fake = {
      location: {search, hash},
      document: {documentElement: {setAttribute: (key, value) => (marks[key] = value)}},
      URLSearchParams,
    };
    new Function('location', 'document', 'URLSearchParams', script)(fake.location, fake.document, URLSearchParams);
    assert.equal(
      marks['data-learning-arrival'] === 'narrowed',
      learningArrivalNarrowed(search, hash),
      `the inline script and the function disagree on ${search}${hash}`,
    );
  }
}

console.log('Learning filter tests passed.');
