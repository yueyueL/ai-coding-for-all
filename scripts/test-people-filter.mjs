// Unit tests for src/lib/peopleFilter.ts — the selection logic behind /people.
//
//   node --experimental-strip-types scripts/test-people-filter.mjs
//
// The cases that matter most are the ones a DOM test would not catch: that the
// sort is engine-independent (this site has shipped React hydration error #418
// twice from localeCompare, and a directory of people is precisely where
// non-Latin names live), that a facet does not count itself, and that
// "similar people" never returns the person you are already looking at.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_AXIS,
  LINK_ORDER,
  STARTER_LANES,
  OFFERED_AXES,
  OTHER_LANGUAGES,
  TOPIC_ZONES,
  languageGroupKey,
  laneLabelsFor,
  linkLabel,
  personLanguageKey,
  platformFacet,
  topicOrder,
  PURPOSE_LABELS,
  PURPOSE_ORDER,
  PERSON_TYPE_LABELS,
  PERSON_TYPE_ORDER,
  groupsFor,
  PLATFORM_LABELS,
  PLATFORM_ORDER,
  EMPTY_QUERY,
  comparePeopleForDisplay,
  directorySummary,
  facetCounts,
  personHaystack,
  personHue,
  personInitials,
  personMark,
  personMarkForRender,
  peopleSearchFromState,
  peopleStateFromSearch,
  relatedPeople,
  startingPoints,
  isPersonPick,
  picksFirst,
  personOtherLanguage,
  publishesLine,
  SUMMARY_LINE_MAX,
  selectPeople,
  orgSuffix,
  sentenceRestatesRole,
  sentencesRepeat,
  bidiRuns,
} from '../src/lib/peopleFilter.ts';
import {compareNamesForRender, TOPIC_LABELS as SHARED_TOPICS} from '../src/lib/landscapeFilter.ts';
import {languageGroupKey as scriptLanguageGroupKey} from './generate-people-topics.mjs';

const TOPIC_LABELS = {
  'ai-agents': 'AI agents',
  'ai-evaluation': 'Evaluation & benchmarks',
  'machine-learning': 'Machine learning',
};

function person(overrides) {
  return {
    id: 'someone',
    name: 'Someone',
    role: 'Engineer',
    publishes: 'Publishes notes about a thing, roughly monthly, on their own site.',
    purpose: 'build',
    personType: 'builder',
    primaryPlatform: 'blog',
    topics: ['ai-agents'],
    languages: ['en'],
    links: {site: 'https://example.com'},
    evidence: [
      {url: 'https://example.com/a', shows: 'a page that shows a thing they made'},
      {url: 'https://example.com/b', shows: 'another page that shows a thing they made'},
    ],
    checked: '2026-09-02',
    ...overrides,
  };
}

const FIXTURE = [
  person({id: 'ada', name: 'Ada Lovelace', topics: ['machine-learning'], purpose: 'applied-research', personType: 'researcher'}),
  person({
    id: 'bo',
    name: 'Bo Zhang',
    purpose: 'learn',
    alsoPurpose: 'build',
    personType: 'educator',
    primaryPlatform: 'youtube',
    topics: ['ai-agents', 'ai-evaluation'],
    languages: ['zh-Hans'],
    links: {site: 'https://example.com/bo', github: 'https://github.com/bozhang', youtube: 'https://youtube.com/@bo'},
  }),
  person({id: 'cy', name: 'Cy Reed', purpose: 'build', topics: ['ai-agents']}),
];

let failures = 0;
function test(label, fn) {
  try {
    fn();
    console.log(`  ok  ${label}`);
  } catch (error) {
    console.error(`FAIL ${label}: ${error.message}`);
    failures += 1;
  }
}

// -------------------------------------------------------------------- filter
test('no query returns everyone', () => {
  assert.equal(selectPeople(FIXTURE, EMPTY_QUERY, TOPIC_LABELS).length, 3);
});

test('purpose and person type match their primary fields', () => {
  const got = selectPeople(FIXTURE, {...EMPTY_QUERY, purpose: 'applied-research', personType: 'researcher'}, TOPIC_LABELS);
  assert.deepEqual(got.map((p) => p.id), ['ada']);
});

// Changed 2026-09-24 (people audit PR-5): the filter matched alsoPurpose too,
// and 72.7% of people carry one, so "Learn & understand" kept 65% of the
// directory and the select's number never matched the heading. Since
// 2026-10-22 only an old ?purpose= link (and Explore's counts) set it, and it
// still narrows by the main purpose only, so the count it prints is its own.
test('purpose filters by the main purpose only, so its count is the selection', () => {
  const got = selectPeople(FIXTURE, {...EMPTY_QUERY, purpose: 'build'}, TOPIC_LABELS);
  assert.deepEqual(got.map((p) => p.id), ['cy']);
  assert.equal(facetCounts(FIXTURE, EMPTY_QUERY, 'purpose', TOPIC_LABELS).get('build'), got.length);
});

test('platform, topic and language each narrow independently', () => {
  assert.deepEqual(
    selectPeople(FIXTURE, {...EMPTY_QUERY, platform: 'youtube'}, TOPIC_LABELS).map((p) => p.id),
    ['bo'],
  );
  assert.deepEqual(
    selectPeople(FIXTURE, {...EMPTY_QUERY, topic: 'ai-evaluation'}, TOPIC_LABELS).map((p) => p.id),
    ['bo'],
  );
  assert.deepEqual(
    selectPeople(FIXTURE, {...EMPTY_QUERY, language: 'zh-Hans'}, TOPIC_LABELS).map((p) => p.id),
    ['bo'],
  );
});

test('search matches a handle, not only a name', () => {
  const got = selectPeople(FIXTURE, {...EMPTY_QUERY, search: 'bozhang'}, TOPIC_LABELS);
  assert.deepEqual(got.map((p) => p.id), ['bo']);
});

test('search matches a topic label a reader would actually type', () => {
  const got = selectPeople(FIXTURE, {...EMPTY_QUERY, search: 'machine learning'}, TOPIC_LABELS);
  assert.deepEqual(got.map((p) => p.id), ['ada']);
});

test('filters combine rather than replace', () => {
  const got = selectPeople(
    FIXTURE,
    {...EMPTY_QUERY, purpose: 'learn', topic: 'ai-agents'},
    TOPIC_LABELS,
  );
  assert.deepEqual(got.map((p) => p.id), ['bo']);
});

// ---------------------------------------------------------------------- sort
test('order is by name and is engine-independent (no localeCompare)', () => {
  const shuffled = [FIXTURE[2], FIXTURE[0], FIXTURE[1]];
  const got = selectPeople(shuffled, EMPTY_QUERY, TOPIC_LABELS).map((p) => p.name);
  assert.deepEqual(got, ['Ada Lovelace', 'Bo Zhang', 'Cy Reed']);
  // Check for the CALL, not the word: this file's own doc comment explains why
  // localeCompare is banned, and an unanchored search matched that comment.
  const source = fsReadSelf().replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  assert.ok(
    !/\.localeCompare\s*\(/.test(source),
    'peopleFilter must not CALL localeCompare: Node and Chromium disagree on CJK order and the mismatch throws React #418',
  );
});

function fsReadSelf() {
  return fs.readFileSync(new URL('../src/lib/peopleFilter.ts', import.meta.url), 'utf8');
}

// -------------------------------------------------------------------- facets
test('platform matches any account, not only the primary one', () => {
  // "Who is on YouTube" means everyone with a channel worth opening, not only
  // the people whose main home is YouTube.
  const alsoOnYoutube = person({id: 'dee', name: 'Dee Yu', links: {site: 'https://example.com/d', youtube: 'https://youtube.com/@dee'}, primaryPlatform: 'site'});
  const got = selectPeople([...FIXTURE, alsoOnYoutube], {...EMPTY_QUERY, platform: 'youtube'}, TOPIC_LABELS);
  assert.deepEqual(got.map((p) => p.id).sort(), ['bo', 'dee']);
});

test('order inside a group ignores audience size entirely', () => {
  // The page says nobody here is ranked. It used to sort by audience band
  // first anyway, which put every creator under 10k below the fold of every
  // large group. Reach must not influence order at all — it is a filter the
  // reader chooses, never a sort the page applies silently.
  const wide = person({id: 'w', name: 'Zoe Wide', reach: '1m+'});
  const mid = person({id: 'm', name: 'Al Mid', reach: '10k+'});
  const none = person({id: 'n', name: 'Bea None'});
  const got = [wide, mid, none].sort(comparePeopleForDisplay).map((p) => p.id);
  assert.deepEqual(got, ['m', 'n', 'w'], 'order is by name: Al, Bea, Zoe');
  const tie = [person({id: 'b', name: 'Bob', reach: 'under-10k'}), person({id: 'a', name: 'Ann', reach: '1m+'})]
    .sort(comparePeopleForDisplay).map((p) => p.id);
  assert.deepEqual(tie, ['a', 'b'], 'a small account is not pushed below a large one');
});

test('a facet does not count itself, so its options stay reachable', () => {
  // With one purpose chosen, the purpose counts must still reflect the whole
  // pool minus the OTHER filters — otherwise picking one makes every other
  // option read (0) and the reader is stuck in it.
  const counts = facetCounts(
    FIXTURE,
    {...EMPTY_QUERY, purpose: 'applied-research'},
    'purpose',
    TOPIC_LABELS,
  );
  assert.equal(counts.get('applied-research'), 1);
  // Main purposes only (2026-09-24): Cy's build, not Bo's second one.
  assert.equal(counts.get('build'), 1);
  assert.equal(counts.get('learn'), 1);
});

test('a facet does respect the other filters', () => {
  const counts = facetCounts(FIXTURE, {...EMPTY_QUERY, language: 'zh-Hans'}, 'purpose', TOPIC_LABELS);
  assert.equal(counts.get('learn'), 1);
  assert.equal(counts.get('applied-research'), undefined);
});

test('a person with a second purpose is counted under the main one only', () => {
  const counts = facetCounts(FIXTURE, EMPTY_QUERY, 'purpose', TOPIC_LABELS);
  assert.equal(counts.get('learn'), 1);
  assert.equal(counts.get('build'), 1);
});

test('filter counts equal group headings on the real directory, for every kind of person', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const counts = facetCounts(all, EMPTY_QUERY, 'personType', {});
  for (const group of groupsFor(all, 'personType', {})) {
    assert.equal(counts.get(group.key), group.people.length, `${group.key}: select and heading disagree`);
  }
});

// One platform for the three writing kinds (2026-10-22): "Blog or
// newsletter" keeps anyone with a blog, a newsletter or their own site, and
// counts each person once however many of the three they have.
test('blogs, newsletters and own sites are one platform, counted once per person', () => {
  const both = person({id: 'both', name: 'Both Kinds', primaryPlatform: 'newsletter', links: {newsletter: 'https://news.example.com', site: 'https://example.org'}});
  const pool = [...FIXTURE, both];
  for (const old of ['blog', 'newsletter', 'site']) assert.equal(platformFacet(old), 'blog');
  assert.equal(platformFacet('youtube'), 'youtube');
  assert.deepEqual(
    selectPeople(pool, {...EMPTY_QUERY, platform: 'blog'}, TOPIC_LABELS).map((p) => p.id).sort(),
    ['ada', 'bo', 'both', 'cy'],
  );
  assert.equal(facetCounts(pool, EMPTY_QUERY, 'platform', TOPIC_LABELS).get('blog'), 4);
  assert.equal(facetCounts(pool, EMPTY_QUERY, 'platform', TOPIC_LABELS).get('site'), undefined);
  assert.ok(!PLATFORM_ORDER.includes('site') && !PLATFORM_ORDER.includes('newsletter'), 'the select offers one writing platform');
  assert.equal(new Set(['blog', 'newsletter', 'site'].map((key) => PLATFORM_LABELS[key])).size, 1, 'one name for it');
  // The card names each writing link by its address, so two of them differ.
  assert.equal(linkLabel('site', 'https://www.example.org/about'), 'example.org');
  assert.equal(linkLabel('newsletter', 'https://news.example.com'), 'news.example.com');
  assert.equal(linkLabel('youtube', 'https://youtube.com/@x'), 'YouTube');
  for (const kind of ['blog', 'newsletter', 'site']) assert.ok(LINK_ORDER.includes(kind), `the card lists ${kind} links`);
  const grouped = groupsFor(pool, 'platform', TOPIC_LABELS);
  assert.deepEqual(grouped.map((g) => g.key), ['youtube', 'blog'], 'one group for the three kinds');
});

// ------------------------------------------------------------------- related
test('similar people never include the person themselves', () => {
  for (const p of FIXTURE) {
    assert.ok(relatedPeople(p, FIXTURE).every((other) => other.id !== p.id));
  }
});

test('shared topic and purpose metadata outrank no overlap', () => {
  const got = relatedPeople(FIXTURE[1], FIXTURE);
  assert.equal(got[0].id, 'cy', 'Cy shares the ai-agents topic; Ada shares neither');
});

test('similar people is deterministic on a tie', () => {
  const a = relatedPeople(FIXTURE[2], FIXTURE).map((p) => p.id);
  const b = relatedPeople(FIXTURE[2], [...FIXTURE].reverse()).map((p) => p.id);
  assert.deepEqual(a, b);
});

test('no overlap returns nothing rather than filler', () => {
  const lonely = person({id: 'lone', name: 'Lone Wolf', purpose: 'applied-research', topics: ['ai-evaluation'], primaryPlatform: 'blog'});
  const other = person({id: 'x', name: 'X', purpose: 'learn', personType: 'maintainer', topics: ['machine-learning'], primaryPlatform: 'github', links: {github: 'https://github.com/x'}});
  delete other.alsoPurpose;
  const got = relatedPeople(lonely, [other]);
  assert.deepEqual(got, []);
});

test('person type breaks an otherwise equal related-person tie', () => {
  const target = person({id: 'target', name: 'Target', personType: 'maintainer'});
  const sameType = person({id: 'z', name: 'Zed', purpose: 'learn', personType: 'maintainer'});
  const otherType = person({id: 'a', name: 'Able', purpose: 'learn', personType: 'educator'});
  assert.equal(relatedPeople(target, [target, otherType, sameType], 1)[0].id, 'z');
});

// ---------------------------------------------------------------- URL state
test('people URL state round-trips every filter and grouping axis', () => {
  const query = {
    ...EMPTY_QUERY,
    purpose: 'learn',
    personType: 'educator',
    platform: 'youtube',
    topic: 'machine-learning',
    language: 'zh-Hans',
    start: 'learn-ai',
    made: '1',
    search: '李宏毅',
  };
  const search = peopleSearchFromState(query, 'topic');
  assert.deepEqual(peopleStateFromSearch(search), {query, axis: 'topic'});
});

test('people URL omits empty defaults and rejects an unknown grouping axis', () => {
  assert.equal(DEFAULT_AXIS, 'topic');
  assert.equal(peopleSearchFromState(EMPTY_QUERY, 'topic'), '');
  assert.deepEqual(peopleStateFromSearch('?by=unknown'), {query: EMPTY_QUERY, axis: 'topic'});
});

// Old filter values read as the view they now are (2026-10-22).
test('old people links keep working under the one vocabulary', () => {
  assert.equal(peopleStateFromSearch('?by=purpose').axis, 'topic', 'the old default grouping is the new default');
  assert.equal(peopleStateFromSearch('?platform=site').query.platform, 'blog');
  assert.equal(peopleStateFromSearch('?platform=newsletter').query.platform, 'blog');
  assert.equal(peopleStateFromSearch('?start=practical-building').query.start, 'ai-agents');
  assert.deepEqual(
    peopleStateFromSearch('?start=keep-up&topic=ai-agents').query,
    {...EMPTY_QUERY, purpose: 'keep-up', topic: 'ai-agents'},
    'the retired keep-up lane keeps the people who publish to keep readers up to date',
  );
  assert.equal(peopleStateFromSearch('?purpose=learn').query.purpose, 'learn', 'an old purpose link still narrows');
  // What the page writes back is the new value.
  assert.equal(peopleSearchFromState(peopleStateFromSearch('?platform=site').query, 'topic'), '?platform=blog');
});

test('Language is an offered axis; a copied ?by=platform link still groups by platform', () => {
  assert.ok(OFFERED_AXES.includes('language'));
  assert.ok(!OFFERED_AXES.includes('platform'));
  assert.equal(peopleStateFromSearch('?by=platform').axis, 'platform');
  assert.equal(peopleStateFromSearch('?by=language').axis, 'language');
});

// -------------------------------------------------------------------- marks
test('initials handle one word, two words and CJK', () => {
  assert.equal(personInitials('Ada Lovelace'), 'AL');
  assert.equal(personInitials('swyx'), 'SW');
  assert.equal(personInitials('Simon Peyton Jones'), 'SJ');
  assert.equal(personInitials('张三'), '张');
  assert.equal(personInitials('山田太郎'), '山');
  // A bracketed handle is not the surname: this rendered as "S(" on the tile.
  assert.equal(personInitials('Shawn Wang (swyx)'), 'SW');
  assert.equal(personInitials('Goos Kim (GoosLab)'), 'GK');
  assert.equal(personInitials('阮一峰 (Ruan Yifeng)'), '阮');
});

test('a pick is a recommendation or a starting point, and leads its list either way', () => {
  assert.equal(isPersonPick(person({})), false);
  assert.equal(isPersonPick(person({landmark: 'One of the clearest explainers of evals.'})), true);
  assert.equal(isPersonPick(person({startWhy: 'Free lectures that build a GPT from scratch.'})), true);
  const listed = picksFirst([
    person({id: 'a', name: 'A'}),
    person({id: 'b', name: 'B', startWhy: 'Starts a lane.'}),
    person({id: 'c', name: 'C'}),
    person({id: 'd', name: 'D', landmark: 'A pick.'}),
  ]).map((p) => p.id);
  // Both kinds first, each half in the order it arrived: the phone fold
  // counts the leading picks, so a pick after an ordinary row would be folded.
  assert.deepEqual(listed, ['b', 'd', 'a', 'c']);
});

test('the summary line is the first sentence of what they publish, cut at a word', () => {
  assert.equal(publishesLine('Posts weekly. Also streams.'), 'Posts weekly.');
  // Not at an abbreviation or a version number inside the sentence.
  assert.equal(
    publishesLine('Writes about tools, e.g. Claude Code and v1.2 releases. Also talks.'),
    'Writes about tools, e.g. Claude Code and v1.2 releases.',
  );
  const long = 'Publishes long walkthroughs of coding agents on YouTube with the repository for each one, ' +
    'the prompts it used, the cost of the run and what broke, most weeks, in Spanish and English';
  const line = publishesLine(long);
  assert.ok(line.length <= SUMMARY_LINE_MAX + 1, `too long: ${line.length}`);
  assert.ok(line.endsWith('…'), 'a cut line says it was cut');
  assert.ok(long.startsWith(line.slice(0, -1)), 'and is the start of the sentence');
  assert.ok(/\w…$/.test(line), 'cut at a word, not after a comma or a space');
  assert.equal(publishesLine('  Short.  '), 'Short.');
  // Every real sentence stays inside the cap and starts the way it does.
  const directory = JSON.parse(fs.readFileSync(new URL('../data/people.json', import.meta.url), 'utf8')).people;
  for (const p of directory) {
    const shown = publishesLine(p.publishes);
    assert.ok(shown.length > 20 && shown.length <= SUMMARY_LINE_MAX + 1, `${p.id}: ${shown.length}`);
    assert.ok(p.publishes.replace(/\s+/g, ' ').startsWith(shown.replace(/…$/, '')), p.id);
  }
});

test("a name's non-Latin run is marked in the first language other than English", () => {
  assert.equal(personOtherLanguage(person({languages: ['en']})), undefined);
  assert.equal(personOtherLanguage(person({languages: undefined})), undefined);
  assert.equal(personOtherLanguage(person({languages: ['en', 'zh-Hans']})), 'zh-Hans');
  assert.equal(personOtherLanguage(person({languages: ['ja', 'en', 'ko']})), 'ja');
  assert.equal(personOtherLanguage(person({languages: ['en-GB', 'pt-BR']})), 'pt-BR');
});

test('a hue is stable for an id, because the server and browser must agree', () => {
  assert.equal(personHue('simon-willison'), personHue('simon-willison'));
  assert.ok(personHue('a') !== personHue('b'));
  assert.ok(personHue('anything') >= 0 && personHue('anything') < 360);
});

test('a person with an avatar resolves to that image', () => {
  const withPhoto = person({
    id: 'andrej-karpathy',
    name: 'Andrej Karpathy',
    avatar: '/people-avatars/andrej-karpathy.jpg',
  });
  const mark = personMark(withPhoto);
  assert.equal(mark.kind, 'image');
  assert.equal(mark.src, '/people-avatars/andrej-karpathy.jpg');
  assert.equal(mark.initials, 'AK');
  assert.equal(mark.hue, personHue('andrej-karpathy'));
  // Same function the tile calls: no image failure, still the photo.
  assert.deepEqual(personMarkForRender(withPhoto, null), mark);
});

test('a person without an avatar uses the existing monogram', () => {
  const bare = person({id: 'ada', name: 'Ada Lovelace'});
  const mark = personMark(bare);
  assert.equal(mark.kind, 'monogram');
  assert.equal(mark.initials, 'AL');
  assert.equal(mark.hue, personHue('ada'));
  assert.equal('src' in mark, false);
});

test('a broken image uses the existing monogram', () => {
  const withPhoto = person({
    id: 'hung-yi-lee',
    name: 'Hung-yi Lee (李宏毅)',
    avatar: '/people-avatars/hung-yi-lee.jpg',
  });
  const ok = personMark(withPhoto);
  assert.equal(ok.kind, 'image');
  const broken = personMarkForRender(withPhoto, '/people-avatars/hung-yi-lee.jpg');
  assert.equal(broken.kind, 'monogram');
  assert.equal(broken.initials, 'HL');
  assert.equal(broken.hue, ok.hue);
  // A failure of a *different* src must not hide this person's image.
  const otherFailed = personMarkForRender(withPhoto, '/people-avatars/someone-else.jpg');
  assert.equal(otherFailed.kind, 'image');
  assert.equal(otherFailed.src, '/people-avatars/hung-yi-lee.jpg');
});

test('shipped people.json avatars resolve through personMark, everyone else is a monogram', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const withAvatar = all.filter((p) => p.avatar);
  const without = all.filter((p) => !p.avatar);
  assert.equal(withAvatar.length + without.length, all.length, 'every person is counted once');
  assert.ok(
    withAvatar.length > 35,
    `full population expected well above the old 30-person sample, got ${withAvatar.length} of ${all.length}`,
  );
  for (const p of withAvatar) {
    const mark = personMark(p);
    assert.equal(mark.kind, 'image', p.id);
    assert.equal(mark.src, p.avatar);
    assert.equal(personMarkForRender(p, p.avatar).kind, 'monogram', `${p.id} broken`);
  }
  for (const p of without) {
    assert.equal(personMark(p).kind, 'monogram', p.id);
  }
});

test('Karpathy, Hung-yi Lee and Tibo keep verified avatars', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const byId = Object.fromEntries(all.map((p) => [p.id, p]));
  for (const id of ['andrej-karpathy', 'hung-yi-lee', 'tibo-sottiaux']) {
    const p = byId[id];
    assert.ok(p, id);
    assert.equal(personMark(p).kind, 'image', id);
  }
});

test('no shipped avatarSourceUrl uses a rejected host', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const rejected =
    /(^|\.)pbs\.twimg\.com$|(^|\.)yt3\.ggpht\.com$|(^|\.)yt3\.googleusercontent\.com$|(^|\.)unavatar\.io$|(^|\.)gstatic\.com$|(^|\.)googleusercontent\.com$/i;
  const bad = [];
  for (const p of all) {
    if (!p.avatarSourceUrl) continue;
    let host = '';
    try {
      host = new URL(p.avatarSourceUrl).host.replace(/^www\./, '');
    } catch {
      bad.push(`${p.id}: unparseable ${p.avatarSourceUrl}`);
      continue;
    }
    if (rejected.test(host)) bad.push(`${p.id}: ${host}`);
  }
  assert.deepEqual(bad, []);
});

// ------------------------------------------------------------------ haystack
test('the haystack carries evidence text, so a search can find why someone is here', () => {
  const hay = personHaystack(FIXTURE[0], TOPIC_LABELS);
  assert.ok(hay.includes('a page that shows a thing they made'));
  assert.ok(hay.includes('Machine learning'));
});

// ------------------------------------------------------------------- summary
test('the summary counts what it says it counts', () => {
  const summary = directorySummary(FIXTURE);
  assert.equal(summary.total, 3);
  assert.equal(summary.purposes, 3);
  assert.equal(summary.languages, 2);
});

// ---------------------------------------------------------------- vocabulary
test('every purpose, person type and platform in the order lists has a label', () => {
  for (const key of PURPOSE_ORDER) assert.ok(PURPOSE_LABELS[key], `no label for purpose ${key}`);
  for (const key of PERSON_TYPE_ORDER) assert.ok(PERSON_TYPE_LABELS[key], `no label for type ${key}`);
  for (const key of PLATFORM_ORDER) assert.ok(PLATFORM_LABELS[key], `no label for platform ${key}`);
});

test('the board can be grouped by any of its axes, each person once', () => {
  for (const axis of ['personType', 'platform', 'topic', 'language']) {
    const groups = groupsFor(FIXTURE, axis, TOPIC_LABELS);
    const ids = groups.flatMap((g) => g.people.map((p) => p.id));
    assert.equal(new Set(ids).size, ids.length, `${axis} rendered someone twice`);
    assert.equal(ids.length, FIXTURE.length, `${axis} lost someone`);
    for (const g of groups) assert.ok(g.label, `${axis} group ${g.key} has no label`);
  }
});

// At real scale, on every axis: every person is on the board exactly once,
// picks lead their list, and NO heading appears twice (2026-10-22). The
// subject sub-groups that large groups carried put "Programming, web & data"
// and five more under every purpose; the one split left is "Other
// languages", whose sub-headings each name a language without a group.
test('no axis repeats a heading, loses anyone or draws anyone twice', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  for (const axis of ['personType', 'language', 'topic', 'platform']) {
    const groups = groupsFor(all, axis, SHARED_TOPICS);
    const ids = groups.flatMap((g) => (g.subgroups ? g.subgroups.flatMap((sub) => sub.people) : g.people).map((p) => p.id));
    assert.equal(ids.length, all.length, `${axis} lost or doubled someone`);
    assert.equal(new Set(ids).size, ids.length, `${axis} drew someone twice`);
    const headings = groups.flatMap((g) => [g.label, ...(g.subgroups ?? []).map((sub) => sub.label)]);
    assert.equal(new Set(headings).size, headings.length, `${axis} repeats a heading: ${headings.filter((h, i) => headings.indexOf(h) !== i).join(', ')}`);
    for (const group of groups) {
      if (group.subgroups) assert.equal(group.key, OTHER_LANGUAGES, `${axis}/${group.key} is split into sub-headings`);
      for (const list of group.subgroups ? group.subgroups.map((sub) => sub.people) : [group.people]) {
        const lead = list.findIndex((p) => !(p.startWhy || p.landmark));
        const late = list.slice(lead === -1 ? list.length : lead).some((p) => p.startWhy || p.landmark);
        assert.ok(!late, `${axis}/${group.key}: a pick sits below an ordinary tile`);
      }
    }
  }
});

test('topics are Explore\'s 18 areas, in its zone order, each in one zone', () => {
  const seen = TOPIC_ZONES.flatMap((zone) => zone.topics);
  assert.equal(new Set(seen).size, seen.length, 'a topic is in two zones');
  assert.deepEqual([...seen].sort(), Object.keys(SHARED_TOPICS).sort(), 'zones and shared topics disagree');
  assert.deepEqual(topicOrder(SHARED_TOPICS), seen);
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const shown = groupsFor(all, 'topic', SHARED_TOPICS).map((g) => g.key);
  assert.deepEqual(shown, seen.filter((key) => shown.includes(key)), 'topic groups follow the zone order');
  for (const group of groupsFor(all, 'topic', SHARED_TOPICS)) assert.equal(group.label, SHARED_TOPICS[group.key], 'a topic group is named as Explore names it');
});

test('the Language axis files someone under their first language other than English', () => {
  assert.equal(personLanguageKey({languages: ['en', 'hi']}), 'hi');
  assert.equal(personLanguageKey({languages: ['pt-BR', 'en']}), 'pt');
  assert.equal(personLanguageKey({languages: ['zh-Hant']}), 'zh-Hant');
  assert.equal(personLanguageKey({}), 'en');
  // ?language=pt finds a pt-BR publisher, as /learning's filter does.
  const brazil = person({id: 'br', name: 'Bra Sil', languages: ['pt-BR']});
  assert.deepEqual(selectPeople([brazil], {...EMPTY_QUERY, language: 'pt'}, TOPIC_LABELS).map((p) => p.id), ['br']);
});

test('the page, the learning filter and the count script group languages the same way', () => {
  for (const code of ['pt-BR', 'pt', 'zh-Hans', 'zh-hant', 'sr-Latn-RS', 'EN', 'es-419']) {
    assert.equal(languageGroupKey(code), scriptLanguageGroupKey(code), code);
  }
});

test('a lane chip keeps exactly the people who start that lane', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  for (const lane of STARTER_LANES) {
    const got = selectPeople(all, {...EMPTY_QUERY, start: lane.key}, {});
    assert.ok(got.length >= 3, `${lane.key} holds ${got.length}`);
    assert.ok(got.every((p) => p.startFor.includes(lane.key)), `${lane.key} kept someone outside it`);
    assert.ok(got.length <= 12, `${lane.key} is a list, not a starting point (${got.length})`);
    // The home query is a real, larger answer: "everyone who publishes about this".
    const home = selectPeople(all, {...EMPTY_QUERY, ...lane.homeQuery}, {});
    assert.ok(home.length > got.length, `${lane.key}: its home query is no wider than the lane`);
  }
  // A lane is named with the filter it opens onto, in lane order.
  assert.deepEqual(laneLabelsFor({startFor: ['new-to-programming', 'security']}), ['AI safety & security', 'Programming foundations']);
  for (const lane of STARTER_LANES) {
    const name = 'topic' in lane.homeQuery ? SHARED_TOPICS[lane.homeQuery.topic] : PERSON_TYPE_LABELS[lane.homeQuery.personType];
    assert.equal(lane.label, name, `${lane.key} is not named as its filter is`);
    assert.ok(!('purpose' in lane.homeQuery), `${lane.key} opens onto a purpose, which the page no longer offers`);
  }
  assert.equal(new Set(STARTER_LANES.map((lane) => lane.label)).size, STARTER_LANES.length, 'two lanes share a name');
});

test('"made something listed" keeps the people the page says made something', () => {
  const made = new Set(['bo']);
  assert.deepEqual(selectPeople(FIXTURE, {...EMPTY_QUERY, made: '1'}, TOPIC_LABELS, made).map((p) => p.id), ['bo']);
  assert.equal(facetCounts(FIXTURE, EMPTY_QUERY, 'made', TOPIC_LABELS, made).get('1'), 1);
});

// The set was re-judged on 2026-09-08: lanes are sized by who belongs in them,
// not filled to five slots, so the pin is "every offered lane has people behind
// it" rather than a count.
test('every newcomer lane the chooser offers has explained people behind it', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const lanes = startingPoints(all);
  assert.deepEqual(lanes.map((lane) => lane.lane), STARTER_LANES.map((lane) => lane.key));
  for (const lane of lanes) {
    assert.ok(lane.people.length >= 3, `${lane.label} holds ${lane.people.length} people`);
    assert.ok(lane.people.every((person) => person.startWhy), `${lane.label} has an unexplained person`);
  }
});

// -- the ways in the page advertises ------------------------------------------
//
// The six preset chips were retired on 2026-09-24; the ways in are now the
// lanes (checked above) and the always-visible controls. The two constraints
// those chips carried are still offered, and still must keep their promise
// against the REAL dataset, because the thing that breaks is the data
// drifting out from under a label nobody re-reads.
test('the language and audience ways in return people who match what they promise', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const promises = [
    ['Not only English', {language: 'non-en'}, (p) => (p.languages ?? ['en']).some((code) => code !== 'en')],
    ['Smaller audiences (under 10k)', {reach: 'under-10k'}, (p) => p.reach === 'under-10k'],
    ['Open-source maintainers', {personType: 'maintainer'}, (p) => p.personType === 'maintainer'],
  ];
  for (const [label, query, holds] of promises) {
    const got = selectPeople(all, {...EMPTY_QUERY, ...query}, {});
    assert.ok(got.length > 0, `"${label}" leads nowhere`);
    assert.deepEqual(got.filter((p) => !holds(p)).map((p) => p.name), [], `"${label}" breaks its promise`);
  }
});

// -- related people, at real scale -------------------------------------------
test('related people prefers a rare shared topic over a common one', () => {
  // A broad topic and a narrow specialism used to count as one overlap each,
  // so a shared specialism could lose to a commonplace and the alphabetical
  // fallback would decide the winner.
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const rare = all.find((p) => p.topics.includes('coding-with-a-disability'));
  assert.ok(rare, 'fixture needs someone in the thinnest topic');
  const got = relatedPeople(rare, all, 3);
  const overlap = got.filter((p) => p.topics.includes('coding-with-a-disability')).length;
  assert.ok(
    overlap >= 2,
    `a person in the rarest topic should be answered mostly from it, got ${got.map((p) => p.name).join(', ')}`,
  );
});

test('related people answers a non-English creator with people they can read', () => {
  // The defect this fixes: the Chinese-language entry used to be answered with
  // three English bloggers, and the Japanese one likewise. A reader who
  // arrived because they read that language is the reader being failed.
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const langs = ['zh-Hans', 'ja', 'ko', 'es', 'pt'];
  let checked = 0;
  for (const code of langs) {
    const person = all.find(
      (p) => (p.languages ?? []).includes(code) && !(p.languages ?? []).includes('en'),
    );
    if (!person) continue;
    checked += 1;
    const got = relatedPeople(person, all, 3);
    const shared = got.filter((p) => (p.languages ?? ['en']).some((l) => l !== 'en')).length;
    assert.ok(
      shared >= 1,
      `${person.name} (${code}) was answered only with English-only creators: ${got.map((p) => p.name).join(', ')}`,
    );
  }
  assert.ok(checked >= 3, 'expected several non-English creators to test against');
});

test('the fast related-people scan agrees with the obvious slow way', () => {
  // relatedPeople answers a top-three question, and it used to answer it by
  // scoring all 997 other people into an array, sorting the whole array, and
  // slicing three off the front — ~995,000 throwaway objects and 998 full
  // sorts to render one page. It is now a single scan that keeps only the best
  // three and the best same-language entry.
  //
  // That is the kind of rewrite that is correct on the day and subtly wrong
  // six months later, especially around ties, where the old code leant on
  // Array.prototype.sort being stable. So this test keeps the slow, obviously
  // correct version and asserts the fast one agrees with it — on the real
  // directory, at four different limits, including limit 1 and 2 where the
  // reserved same-language slot interacts with the cut.
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  const rarity = (() => {
    const counts = new Map();
    for (const person of all) {
      for (const topic of new Set(person.topics)) counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
    const out = new Map();
    for (const [topic, count] of counts) out.set(topic, Math.log((all.length + 1) / (count + 1)));
    return out;
  })();

  const slow = (person, limit) => {
    const purposes = new Set([person.purpose, person.alsoPurpose].filter(Boolean));
    const topics = new Set(person.topics);
    const own = new Set((person.languages ?? ['en']).filter((code) => code !== 'en'));
    const scored = all
      .filter((other) => other.id !== person.id)
      .map((other) => {
        let score = 0;
        for (const topic of new Set(other.topics)) {
          if (topics.has(topic)) score += (rarity.get(topic) ?? 0) * 2;
        }
        if ([other.purpose, other.alsoPurpose].filter(Boolean).some((k) => purposes.has(k))) score += 1.2;
        if (other.personType === person.personType) score += 0.8;
        if (own.size > 0 && (other.languages ?? ['en']).some((c) => own.has(c))) score += 2.5;
        if (other.primaryPlatform === person.primaryPlatform) score += 0.4;
        return {other, score};
      })
      .filter((entry) => entry.score > 0);
    scored.sort((a, b) => {
      const left = Math.round(a.score * 1000);
      const right = Math.round(b.score * 1000);
      if (left !== right) return right - left;
      return compareNamesForRender(a.other.name, b.other.name);
    });
    const picked = scored.slice(0, limit);
    const sameLanguage = scored.find(
      (entry) => own.size > 0 && (entry.other.languages ?? ['en']).some((c) => own.has(c)),
    );
    if (sameLanguage && picked.length === limit && !picked.some((e) => e.other.id === sameLanguage.other.id)) {
      picked[limit - 1] = sameLanguage;
    }
    return picked.map((entry) => entry.other.id);
  };

  let compared = 0;
  for (const person of all) {
    for (const limit of [1, 2, 3, 5]) {
      assert.deepEqual(
        relatedPeople(person, all, limit).map((p) => p.id),
        slow(person, limit),
        `${person.name} at limit ${limit}: the fast scan and the slow sort disagree`,
      );
      compared += 1;
    }
  }
  assert.ok(compared >= 3000, `expected the whole directory to be compared, got ${compared}`);
});

test('related people is deterministic and never returns the person themselves', () => {
  const all = JSON.parse(fs.readFileSync('data/people.json', 'utf8')).people;
  for (const person of all.slice(0, 60)) {
    // The second call takes a COPY, or this assertion tests nothing.
    //
    // relatedPeople memoises on array identity, so calling it twice with the
    // same `all` returns the cached array and this compared one computation
    // with itself — it could not have detected nondeterminism after the cache
    // landed. A fresh array is a cache miss, so `b` is genuinely recomputed.
    const a = relatedPeople(person, all, 3).map((p) => p.id);
    const b = relatedPeople(person, [...all], 3).map((p) => p.id);
    assert.deepEqual(a, b, `${person.name} got different answers on two runs`);
    assert.ok(!a.includes(person.id), `${person.name} was returned as similar to themselves`);
    assert.equal(new Set(a).size, a.length, `${person.name} got a duplicate`);
  }
});

test('orgSuffix: the org once, never when any part of it is already in the role', () => {
  assert.equal(orgSuffix({role: 'Software engineer, creator of Flask', org: 'Earendil'}), ' · Earendil');
  assert.equal(orgSuffix({role: 'Builds opencode, an open-source terminal coding agent, at Anomaly', org: 'Anomaly / opencode'}), '');
  assert.equal(orgSuffix({role: 'Runs Latent Space', org: 'Cognition; Latent Space; AI Engineer'}), '');
  assert.equal(orgSuffix({role: 'Developer advocate at JetBrains', org: 'JetBrains'}), '');
  assert.equal(orgSuffix({role: 'Teacher', org: undefined}), '');
});

test('sentenceRestatesRole: one of two near-identical lines, not two', () => {
  assert.ok(sentenceRestatesRole(
    'Builds opencode, an open-source terminal coding agent, at Anomaly',
    'Builds opencode, the open-source terminal coding agent, in public, and writes about the design choices as it ships.',
  ));
  assert.ok(!sentenceRestatesRole(
    'Leads cyber efforts at OpenAI; writes a weekly application security newsletter',
    "Writes tl;dr sec, a weekly digest that reads the week's security research so a working engineer does not have to.",
  ));
  assert.ok(!sentenceRestatesRole('', 'Anything'));
});

test('sentencesRepeat: a longer sentence that restates a shorter one is a repeat, read either way', () => {
  // 2026-10-27 critique, fix 4: the one-way test missed a `publishes` that
  // restates the editors' line and adds a clause (swyx: 79% one way, 45% the
  // other), so an introduction printed the same sentence twice.
  const editors = 'Latent Space: two to three free issues and podcast episodes a week on AI engineering and agents, mostly by co-hosts and guests.';
  const publishes = 'Runs the Latent Space newsletter and podcast, which ship two to three free issues and episodes a week on AI engineering and agents, now largely written and co-hosted by others, and posts essays on swyx.io every month or two.';
  assert.ok(!sentenceRestatesRole(publishes, editors), 'one way it is diluted');
  assert.ok(sentencesRepeat(publishes, editors));
  assert.ok(sentencesRepeat(editors, publishes), 'symmetric');
  // Two sentences about different things are not a repeat either way.
  assert.ok(!sentencesRepeat(
    'Writes the free weekly tl;dr sec newsletter, summarising the week\'s security tools, conference talks and research papers.',
    'Builds opencode, the open-source terminal coding agent, in public.',
  ));
  assert.ok(!sentencesRepeat(undefined, 'Anything'));
});

test('bidiRuns: a right-to-left title is one isolated run, the date stays outside it', () => {
  // The words come back unchanged, in order.
  const text = '"بنيت ٩ مشاريع مع كل نموذج صيني" (2026-07-10): nine projects built with each Chinese model.';
  const runs = bidiRuns(text);
  assert.equal(runs.map((run) => run.text).join(''), text);
  assert.deepEqual(runs.filter((run) => run.rtl).map((run) => run.text), ['بنيت ٩ مشاريع مع كل نموذج صيني']);
  assert.ok(runs.find((run) => !run.rtl && run.text.includes('(2026-07-10)')), 'the date is a left-to-right run');
  // An English term inside an Arabic title stays inside its run.
  const mixed = '"ده الـ AI Workflow اللي بستخدمه دلوقتي" (2026-08-29), the setup he uses.';
  assert.deepEqual(bidiRuns(mixed).filter((run) => run.rtl).map((run) => run.text), ['ده الـ AI Workflow اللي بستخدمه دلوقتي']);
  // An apostrophe in English never opens a quotation.
  const apostrophe = "12 minutes on MCP's risks, then 'شرح MCP من الصفر' as a series.";
  assert.deepEqual(bidiRuns(apostrophe).filter((run) => run.rtl).map((run) => run.text), ['شرح MCP من الصفر']);
  // A name outside quotation marks is its own run.
  assert.deepEqual(bidiRuns('the برموجة (Parmoga) channel').filter((run) => run.rtl).map((run) => run.text), ['برموجة']);
  // No right-to-left letter: one plain run, untouched.
  assert.deepEqual(bidiRuns('Post dated 1 Sep 2025.'), [{text: 'Post dated 1 Sep 2025.', rtl: false}]);
  // Every record in the directory survives the cut word for word.
  const data = JSON.parse(fs.readFileSync('data/people.json', 'utf8'));
  for (const person of data.people) {
    for (const item of person.evidence) assert.equal(bidiRuns(item.shows).map((run) => run.text).join(''), item.shows);
    assert.equal(bidiRuns(person.publishes).map((run) => run.text).join(''), person.publishes);
  }
});

if (failures > 0) {
  console.error(`\nPeople filter tests failed: ${failures}`);
  process.exit(1);
}
console.log('\nPeople filter tests passed.');
