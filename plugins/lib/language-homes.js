// The Language Navigator's language homes: the rules shared by the build
// (plugins/language-homes.js, which writes the per-language counts) and the
// page (src/lib/languageHome.ts and src/pages/language-navigator.tsx, which
// group the rows), so a count in the "What exists" panel and the section it
// jumps to are made by one rule. Pure: no fs, no Docusaurus.
//
// Discovery round, 2026-10-30. Every grouping here maps a field a record
// already has — `group` (the learning shelf), `languages` (the verified
// content languages, the original first), the learning index's `track`, the
// People map's editorial `startFor` / `landmark` / `personType` / `purpose` —
// and nothing ranks by reach or popularity.

const {languageGroupKey} = require('./language-key');

/**
 * Kinds of help, in the order a newcomer looks for them, each the shelves
 * (`group`) it gathers. A shelf with no kind is a build error (kindKeyOf
 * returns null and the plugin throws), never a silent "other".
 */
const KINDS = [
  {key: 'course', groups: ['courses-you-can-finish', 'courses']},
  {key: 'platform', groups: ['learning-platforms']},
  {key: 'university', groups: ['university-class-materials']},
  {key: 'watch', groups: ['video-podcasts', 'media']},
  {
    key: 'read',
    groups: ['books', 'guides-cookbooks', 'external-guides', 'single-lessons-and-material', 'blogs-newsletters'],
  },
  {
    key: 'lookup',
    groups: [
      'official-docs',
      'documentation',
      'specifications-references',
      'research-benchmarks',
      // The two tool rows in the navigator are product docs in the language.
      'terminal-agents',
      'editors',
    ],
  },
  {key: 'practise', groups: ['practice-projects']},
  {key: 'ask', groups: ['communities', 'forums-qa']},
  {key: 'programme', groups: ['free-training', 'bootcamps', 'competitions-hackathons', 'funding-grants']},
];

const KIND_KEYS = KINDS.map((kind) => kind.key);
const KIND_BY_GROUP = new Map(KINDS.flatMap((kind) => kind.groups.map((group) => [group, kind.key])));

/** The kind of help a row is, from its shelf; null when the shelf is unmapped.
 * The authored learn/media folder holds both a video channel (3Blue1Brown)
 * and a book (Eloquent JavaScript); its rows record a `format`, and a
 * `reading` one is read, not watched. */
function kindKeyOf(entry) {
  if (entry.group === 'media' && entry.format === 'reading') return 'read';
  return KIND_BY_GROUP.get(entry.group ?? '') ?? null;
}

/** One edition of a resource published in more than three languages: the
 * ranking's own line (src/data/recommendations.ts). A count, not a claim
 * about how it was translated. */
function isEdition(entry) {
  return (entry.languages ?? []).length > 3;
}

/**
 * MADE IN the language: the record lists it first (its original — the rule
 * languagePicks uses) and the resource is in at most three languages. A row
 * in more than three is never called "made in" anything: those lists are not
 * reliably original-first (Flexbox Froggy lists Afrikaans first).
 * Harvard CS50x ([en, es, pt]: "English; every lecture is also dubbed into
 * Spanish and Portuguese with AI…") is therefore NOT made in Spanish.
 */
function isMadeIn(entry, code) {
  const languages = entry.languages ?? [];
  return languages.length <= 3 && languages[0] === code;
}

/** The record says, in its own language note or description, that its
 * editions are machine-translated. */
const MACHINE_WORDS = /machine[- ]translat|machine translation|automated translation|automatically translated/i;
function machineTranslated(entry) {
  return MACHINE_WORDS.test(`${entry.language ?? ''} ${entry.description ?? ''}`);
}

/** Learning-index tracks made for school classrooms: young learners and the
 * people who teach them. */
const SCHOOL_TRACKS = new Set(['young-learners-and-classrooms', 'teacher-kits', 'teacher-courses']);

/** A language takes the thin route — everything listed in one list, then a
 * way to keep going in a language the reader also reads — under this many
 * listings (/learning's FEW_LANGUAGE_ROWS), or with this many kinds empty. */
const FEW_LISTINGS = 8;
const THIN_EMPTY_KINDS = 5;

/** The order a code-unit comparison gives: the same in Node and every
 * browser (src/lib/landscapeFilter.ts compareNamesForRender). */
function compareNames(a, b) {
  const lowerA = String(a).toLowerCase();
  const lowerB = String(b).toLowerCase();
  if (lowerA !== lowerB) return lowerA < lowerB ? -1 : 1;
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * People in a language, by the People map's editorial fields only: a
 * newcomer starting point (`startFor`), then a Featured row (`landmark`),
 * then teachers and full-time creators (`personType: educator`), then people
 * who publish to help others learn (`purpose: learn`), then by name.
 * NEVER by `reach`: that would rank people by audience size.
 */
function personRank(person) {
  if (person.startFor?.length) return 0;
  if (person.landmark) return 1;
  if (person.personType === 'educator') return 2;
  if (person.purpose === 'learn' || person.alsoPurpose === 'learn') return 3;
  return 4;
}
function comparePeople(a, b) {
  return personRank(a) - personRank(b) || compareNames(a.name, b.name);
}

module.exports = {
  KINDS,
  KIND_KEYS,
  kindKeyOf,
  isEdition,
  isMadeIn,
  machineTranslated,
  SCHOOL_TRACKS,
  FEW_LISTINGS,
  THIN_EMPTY_KINDS,
  compareNames,
  personRank,
  comparePeople,
  languageGroupKey,
};
