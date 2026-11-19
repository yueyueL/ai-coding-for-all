import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {
  isLongLanguageList,
  readLanguageNavigatorLanguage,
} from '../src/lib/languageNavigator.ts';
import {
  browserSuggestion,
  byKind,
  coverageLine,
  coverageOf,
  emptyKinds,
  findLanguages,
  foldLatin,
  isMadeIn,
  kindKeyOf,
  kindTop,
  languageFact,
  noteIsNamesOnly,
  readAlso,
  schoolShare,
  startsFor,
  tierOf,
} from '../src/lib/languageHome.ts';

const require = createRequire(import.meta.url);
const {projectLanguageHomes} = require('../plugins/language-homes.js');
const {KINDS, comparePeople} = require('../plugins/lib/language-homes.js');

const labels = JSON.parse(readFileSync(new URL('../src/data/languageLabels.json', import.meta.url), 'utf8'));
const endonyms = JSON.parse(readFileSync(new URL('../src/data/languageEndonyms.json', import.meta.url), 'utf8'));
const known = Object.keys(labels);
const available = ['ga', 'pt-BR', 'zh-Hans', 'zh-Hant', 'sr-Cyrl', 'sr-Latn'];
const selected = (search) => readLanguageNavigatorLanguage(search, available, known);

assert.equal(labels.mt, 'Maltese', 'the empty-case language has a recorded identity');
assert.equal(available.includes('mt'), false);
assert.equal(selected('?language=mt'), 'mt', 'a known gap must not silently become all languages');
assert.equal(selected('?language=ga'), 'ga', 'a supported language remains selected');
assert.equal(selected('?language=atlantis'), 'any', 'an unrecognized value must heal to the directory');
assert.equal(selected('?language='), 'any');
assert.equal(selected('?other=keep'), 'any');
assert.equal(selected('?language=en'), 'any', 'the navigator is for non-English content');
assert.equal(readLanguageNavigatorLanguage('?language=en-GB', ['en-GB'], known), 'any');
assert.equal(selected('?language=GA'), 'any', 'URL values use recorded canonical spellings');
assert.equal(selected('?language=zh'), 'any', 'do not guess a Chinese script');
for (const code of ['zh-Hans', 'zh-Hant', 'sr-Cyrl', 'sr-Latn', 'pt-BR']) {
  assert.equal(selected(`?language=${code}`), code, `${code} must retain its script or region`);
}
assert.equal(
  readLanguageNavigatorLanguage('?language=gd', ['gd'], known),
  'gd',
  'a future verified code remains selectable even before a display label is added',
);

const names = new Set([...Object.values(labels), ...Object.values(endonyms)].map((name) => name.toLowerCase()));
const longList = Object.values(labels).slice(0, 30).join(', ');
assert.ok(longList.length > 180, 'the test actually exercises a long source note');
assert.equal(isLongLanguageList(longList, names), true, 'a pure enumeration can fold');
assert.equal(isLongLanguageList('Irish', names), false, 'a short note needs no disclosure');
for (const caveat of [
  `${longList}; machine-translated from English; errors may remain`,
  `${longList}; English problem sets, dubbed lectures only`,
  `${longList}; partial translation`,
  `${longList}; sign-in required`,
  `${longList}; a language not in our vocabulary`,
]) {
  assert.equal(isLongLanguageList(caveat, names), false, `source caveat must stay visible: ${caveat}`);
}


// ---------------------------------------------------------------------------
// LANGUAGE HOMES (discovery round, 2026-10-30): the rules the atlas and a
// language's home render by. Fixtures are shaped like the generated rows;
// the real rows are checked at the end when a build has written them.

const row = (fields) => ({
  title: 'Row',
  description: null,
  permalink: `/docs/x/${Math.random().toString(36).slice(2)}`,
  section: 'learn',
  group: 'courses-you-can-finish',
  level: 'newcomer',
  cost: 'free',
  language: null,
  languages: ['es'],
  format: null,
  access: null,
  ...fields,
});
const labelFor = (code) => labels[code] ?? code;

// Kinds: every shelf group belongs to exactly one kind; a new shelf is not
// silently "other" (the plugin throws, below).
const groups = KINDS.flatMap((kind) => kind.groups);
assert.equal(new Set(groups).size, groups.length, 'a shelf group is in two kinds');
assert.equal(kindKeyOf(row({group: 'learning-platforms'})), 'platform');
assert.equal(kindKeyOf(row({group: 'free-training'})), 'programme');
assert.equal(kindKeyOf(row({group: 'a-shelf-nobody-mapped'})), null, 'an unmapped shelf has no kind');
assert.equal(kindKeyOf(row({group: 'media', format: 'video'})), 'watch');
assert.equal(kindKeyOf(row({group: 'media', format: 'reading'})), 'read', 'a book in the media folder is read, not watched (Eloquent JavaScript)');

// "Made in" = listed first AND in at most three languages. Harvard CS50x is
// English with dubbed lectures: not made in Spanish, whatever its count.
const cs50 = row({
  title: 'Harvard CS50x',
  languages: ['en', 'es', 'pt'],
  language: 'English; every lecture is also dubbed into Spanish and Portuguese with AI (lingopal.ai); notes and problem sets are English',
});
assert.equal(isMadeIn(cs50, 'es'), false, 'a dub is not made in Spanish');
assert.equal(isMadeIn(cs50, 'en'), true);
assert.equal(isMadeIn(row({languages: ['es']}), 'es'), true);
assert.equal(isMadeIn(row({languages: ['af', 'es', 'fr', 'de']}), 'af'), false, 'a many-language list is never "made in" its first');

// A row's language fact, from its record only.
const none = new Set();
const fact = (entry, code, machine = none) => languageFact(entry, code, labelFor, names, machine);
assert.deepEqual(fact(cs50, 'es'), {kind: 'note', text: cs50.language, machine: false}, "CS50x's dubbing caveat is printed whole");
assert.deepEqual(fact(row({languages: ['es'], language: 'Spanish'}), 'es'), {kind: 'only', language: 'Spanish', machine: false});
assert.deepEqual(fact(row({languages: ['es', 'en'], language: 'Spanish, English'}), 'es'), {kind: 'also', languages: ['English'], machine: false});
const many = row({languages: ['en', 'ar', 'de', 'es', 'fr', 'ja', 'ko', 'pt'], language: 'English, Arabic, German, Spanish, French, Japanese, Korean, Portuguese'});
assert.equal(fact(many, 'es').kind, 'many');
assert.equal(fact(many, 'es').count, 8, '"One of 8 languages" counts the record\'s list');
assert.equal(fact(many, 'es').list, many.language, 'the fold opens the record\'s own list');
assert.equal(fact(many, 'es', new Set([many.permalink])).machine, true, 'machine translation is said when recorded');
const machineNote = row({languages: ['en', 'es', 'hi', 'pt', 'sw'], language: 'English source; machine-translated into 50+ languages, including Hindi, Spanish, Portuguese, and Swahili'});
assert.equal(fact(machineNote, 'sw').kind, 'note', 'a machine-translation note is the caveat, printed whole');
assert.equal(noteIsNamesOnly('Spanish, Portuguese, and Chinese (Spanish most active); more languages in progress', names), false);
assert.equal(noteIsNamesOnly('Japanese, English', names), true);

// Coverage: a full home, the thin route, or nothing verified.
const counts = (fields) => ({
  total: 0, made: 0, editions: 0, machine: 0, school: 0,
  kinds: {course: [0, 0], platform: [0, 0], university: [0, 0], watch: [0, 0], read: [0, 0], lookup: [0, 0], practise: [0, 0], ask: [0, 0], programme: [0, 0]},
  ...fields,
});
const spanish = counts({total: 144, made: 59, editions: 85, machine: 5, school: 7, kinds: {course: [11, 24], platform: [7, 7], university: [15, 0], watch: [5, 4], read: [5, 26], lookup: [0, 17], practise: [1, 4], ask: [1, 2], programme: [14, 1]}});
const irish = counts({total: 4, made: 0, editions: 4, school: 3, kinds: {...counts({}).kinds, platform: [0, 3], read: [0, 1]}});
const swahili = counts({total: 10, made: 0, editions: 10, machine: 5, kinds: {...counts({}).kinds, course: [0, 7], read: [0, 3]}});
assert.equal(coverageOf(spanish), 'full');
assert.equal(coverageOf(irish), 'thin', 'under 8 listings is the thin route');
assert.equal(coverageOf(swahili), 'thin', '10 listings in two kinds (7 empty) is the thin route');
assert.equal(coverageOf(undefined), 'none', 'Maltese: nothing verified');
assert.equal(coverageOf(counts({})), 'none');
assert.deepEqual(coverageLine(spanish), {kind: 'split', made: 59, editions: 85, machine: 5});
assert.deepEqual(coverageLine(irish), {kind: 'allEditions', total: 4, machine: 0});
assert.deepEqual(coverageLine(swahili), {kind: 'allEditions', total: 10, machine: 5});
assert.deepEqual(coverageLine(counts({total: 3, made: 3})), {kind: 'allMade', total: 3});
assert.deepEqual(coverageLine(undefined), {kind: 'none'});
assert.equal(schoolShare(irish), 3, '"3 of the 4 are for school classrooms"');
assert.equal(schoolShare(spanish), null, 'said only when at least half are');
assert.deepEqual(emptyKinds(irish).length, 7);
assert.deepEqual([150, 100, 99, 25, 24, 8, 7, 1, 0].map(tierOf), ['100', '100', '25', '25', '8', '8', '1', '1', null]);

// Where to begin: picks made in the language, then people, then a first
// course by the stated order unless a pick is already a course.
const moure = row({title: 'MoureDev', group: 'learning-platforms', landmark: 'x', recommendedFor: 'Spanish speakers', languages: ['es']});
const fcc = row({title: 'freeCodeCamp', group: 'courses-you-can-finish', languages: ['es', 'pt-BR', 'zh-Hans']});
const ranked = [fcc, moure, cs50];
const people = [
  {id: 'start', name: 'Zed Start', role: '', personType: 'educator', primaryPlatform: 'youtube', startFor: ['new-to-programming']},
  {id: 'teacher', name: 'Ana Teacher', role: '', personType: 'educator', primaryPlatform: 'youtube'},
  {id: 'builder', name: 'Bo Builder', role: '', personType: 'builder', primaryPlatform: 'github'},
];
const starts = startsFor(ranked, 'es', people);
assert.deepEqual(starts.picks.map((entry) => entry.title), ['MoureDev'], 'the editors\' pick made in Spanish; CS50x (a dub) is not one');
assert.deepEqual(starts.people.map((person) => person.id), ['start', 'teacher'], 'a starting point, topped up with a teacher, never a builder');
assert.equal(starts.course?.title, 'freeCodeCamp', 'a first course by the stated order, since no pick is a course');
assert.equal(startsFor([], 'sw', people.slice(1)).people[0].id, 'teacher', 'a language with no rows leads with its teachers');
const courseIsPick = row({title: 'Course pick', landmark: 'x', recommendedFor: 'y', languages: ['es']});
assert.equal(startsFor([courseIsPick, fcc], 'es', []).course, null, 'no second course when a pick is a course');
const {top, more} = kindTop([fcc, moure, cs50], new Set([moure.permalink]), 1);
assert.deepEqual([top.map((e) => e.title), more.map((e) => e.title)], [['freeCodeCamp'], ['Harvard CS50x']], 'a start is not repeated in its kind');
assert.deepEqual([...byKind(ranked).get('course')].map((e) => e.title), ['freeCodeCamp', 'Harvard CS50x']);

// People by editorial fields and name, NEVER by reach.
const huge = {name: 'Aaron Huge', reach: '1m+', personType: 'builder', purpose: 'build'};
const small = {name: 'Zoe Small', reach: 'under-10k', personType: 'educator', purpose: 'learn'};
assert.deepEqual([huge, small].sort(comparePeople).map((p) => p.name), ['Zoe Small', 'Aaron Huge'], 'an educator before a larger audience');
assert.deepEqual(
  [{name: 'B', reach: '1m+', personType: 'builder', purpose: 'build'}, {name: 'A', reach: 'under-10k', personType: 'builder', purpose: 'build'}].sort(comparePeople).map((p) => p.name),
  ['A', 'B'],
  'equal editorial rank falls back to the name, not the reach',
);

// ?also=: English unless a known other language.
const codes = ['es', 'ga', 'ca'];
assert.equal(readAlso('?language=ca&also=es', 'ca', codes), 'es');
assert.equal(readAlso('?language=ga', 'ga', codes), 'en');
assert.equal(readAlso('?language=ga&also=atlantis', 'ga', codes), 'en', 'an unknown also is ignored');
assert.equal(readAlso('?language=ga&also=ga', 'ga', codes), 'en', 'also equal to the language is cleared');

// The browser's language: a suggestion only, mapped the way the rows are kept.
const have = ['es', 'ja', 'pt-BR', 'pt-PT', 'zh-Hans', 'zh-Hant', 'sw'];
assert.equal(browserSuggestion(['en-US', 'es-MX'], have, known), 'es', 'English is skipped');
assert.equal(browserSuggestion(['ja-JP'], have, known), 'ja');
assert.equal(browserSuggestion(['zh-TW'], have, known), 'zh-Hant');
assert.equal(browserSuggestion(['zh-CN'], have, known), 'zh-Hans');
assert.equal(browserSuggestion(['pt-PT'], have, known), 'pt-PT');
assert.equal(browserSuggestion(['pt'], have, known), 'pt-BR');
assert.equal(browserSuggestion(['mt-MT'], have, known), 'mt', 'a known language with nothing yet is still offered');
assert.equal(browserSuggestion(['en-GB'], have, known), null);
assert.deepEqual(findLanguages('gaeil', ['ga', 'es'], (code) => [labelFor(code), endonyms[code] ?? '']), ['ga'], 'found by its own name');
assert.deepEqual(findLanguages('irish', ['ga', 'es'], (code) => [labelFor(code), endonyms[code] ?? '']), ['ga'], 'and by its English name');
// A phone keyboard types the name without its accents ("espanol",
// "francais"): the finder folds the accents of Latin letters, in the name and
// in what was typed.
assert.deepEqual(findLanguages('espanol', ['ga', 'es'], (code) => [labelFor(code), endonyms[code] ?? '']), ['es'], 'found without the accent');
assert.deepEqual(findLanguages('francais', ['fr', 'es'], (code) => [labelFor(code), endonyms[code] ?? '']), ['fr'], 'and "francais" finds Français');
assert.equal(foldLatin('Español'), 'espanol');
// A mark in another script is part of the letter and is kept: Hindi is found
// as written, and not by its bare consonants.
assert.equal(foldLatin('हिन्दी'), 'हिन्दी', 'Devanagari signs are not stripped');
assert.deepEqual(findLanguages('हिन्दी', ['hi', 'es'], (code) => [labelFor(code), endonyms[code] ?? '']), ['hi']);
assert.deepEqual(findLanguages('हनद', ['hi', 'es'], (code) => [labelFor(code), endonyms[code] ?? '']), [], 'the bare consonants of हिन्दी find nothing');

// The build's projection: counts, the school flag from the learning track,
// people never ordered or carried by reach, and no silent "other" kind.
const projected = projectLanguageHomes({
  entries: [
    row({permalink: '/a', languages: ['en', 'ga'], group: 'learning-platforms'}),
    row({permalink: '/b', languages: ['en', 'ga', 'de', 'fr'], group: 'books', description: 'machine-translated into 40 languages'}),
    row({permalink: '/c', languages: ['es'], group: 'courses'}),
  ],
  learningItems: [{permalink: '/a', track: 'young-learners-and-classrooms'}, {permalink: '/c', track: 'self-paced-courses'}],
  navigatorEntries: [{...cs50, landmark: 'x', recommendedFor: 'Complete beginners'}, moure, {...fcc, landmark: 'x'}].map((entry) => ({...entry, section: 'learn', level: 'newcomer'})),
  people: [
    {id: 'p1', name: 'Big', reach: '1m+', personType: 'builder', purpose: 'build', languages: ['ga'], role: 'r', primaryPlatform: 'x'},
    {id: 'p2', name: 'Teacher', reach: 'under-10k', personType: 'educator', purpose: 'learn', languages: ['ga'], role: 'r', primaryPlatform: 'x'},
    {id: 'p3', name: 'Br', personType: 'educator', purpose: 'learn', languages: ['pt-BR'], role: 'r', primaryPlatform: 'x'},
  ],
});
assert.deepEqual(projected.languages.ga, {
  total: 2, made: 0, editions: 2, machine: 1, school: 1,
  kinds: {course: [0, 0], platform: [0, 1], university: [0, 0], watch: [0, 0], read: [0, 1], lookup: [0, 0], practise: [0, 0], ask: [0, 0], programme: [0, 0]},
});
assert.equal(projected.languages.es.made, 1);
assert.deepEqual(projected.school, ['/a']);
assert.deepEqual(projected.machine, ['/b']);
assert.deepEqual(projected.people.ga.list.map((p) => p.id), ['p2', 'p1'], 'people by editorial fields, not reach');
assert.equal(projected.people.ga.list.some((p) => 'reach' in p), false, 'reach is not even carried to the page');
assert.equal(projected.people.pt.total, 1, 'people group languages as the People map does (pt-BR under pt)');
assert.deepEqual(projected.english.map((e) => e.title), ['Harvard CS50x'], 'the English route: newcomer picks whose original is English (MoureDev is Spanish; a landmark without "Recommended for" is no pick)');
assert.throws(
  () => projectLanguageHomes({entries: [row({group: 'new-shelf'})], learningItems: [], navigatorEntries: [], people: []}),
  /no kind of help for shelf group\(s\) new-shelf/,
  'a shelf with no kind fails the build',
);

// The real rows, when a build or dev server has written them.
const generated = new URL('../.docusaurus/materials-index/default/language-navigator-entries.json', import.meta.url);
if (existsSync(generated)) {
  const entries = JSON.parse(readFileSync(generated, 'utf8'));
  const unmapped = [...new Set(entries.filter((entry) => kindKeyOf(entry) === null).map((entry) => entry.group))];
  assert.deepEqual(unmapped, [], `every navigator shelf has a kind of help: ${unmapped.join(', ')}`);
  const realCs50 = entries.find((entry) => entry.title === 'Harvard CS50x');
  if (realCs50) assert.equal(isMadeIn(realCs50, 'es'), false);
} else {
  console.log('(no generated navigator rows yet: the build itself fails on an unmapped shelf)');
}

console.log('Language Navigator checks passed: known gaps, unknown values, exact script/region codes, visible language caveats, and the language homes\' kinds, made-in split, coverage, starts, people order and ?also=.');
