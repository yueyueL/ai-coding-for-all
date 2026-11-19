/**
 * The matching contract for the learning map at /learning.
 *
 * There is no learning catalogue. Every row this module sees is a projection
 * of a row in data/landscape-source/resources/, emitted by
 * plugins/materials-index.js as learning-index.json at build time. Add, edit
 * or retire a resource there and this map follows with no second edit — the
 * same relationship the shelf pages already have with that data.
 *
 * What this map does that no existing surface can: ask ONE question across all
 * twelve resource shelves at once. "Free, newcomer level, available in
 * Spanish" is sixteen resources spread over seven shelves; today that answer
 * takes seven page visits, re-entering the same three values in each shelf's
 * own filter bar, and cannot be linked to. The shelf pages stay the place to
 * read one shelf in full; this is the place to ask a question that crosses
 * them.
 *
 * Sorting, normalization and CJK matching are shared with landscapeFilter.
 * Learning adds only its question vocabulary and evidence-backed constraints.
 * ShelfLandscape once shipped its own matcher and reproduced the old bug
 * ("free python course" matching nothing because the phrase was one includes).
 */
import {SKILL_LABELS, TOPIC_LABELS, compareNamesForRender, matchesQuery} from './landscapeFilter.ts';
import {TRACK_LABELS} from './trackLabels.ts';
import {readSearchParams} from './searchParams.ts';
import {resolveKind, type KindResolution} from './shelfAliases.ts';
// The shelves' own route matcher — the function ShelfRoutes and ShelfLandscape
// group by (plugins/lib/intent-match.js, re-exported), so a sub-group here
// holds exactly the rows the shelf page puts under the same question.
import {intentKeyFor, type IntentPredicate} from './shelfIntents.ts';
// Who publishes a row: the one made_by vocabulary, shared with both validators
// and /landscape (plugins/lib/made-by.js — CommonJS, as row-state.js is).
import {MADE_BY_LABELS, MADE_BY_PHRASES, MADE_BY_VALUES} from '../../plugins/lib/made-by.js';
import {normalizeSearchText} from '../../plugins/lib/landscape-related.js';

export {MADE_BY_LABELS, MADE_BY_PHRASES, MADE_BY_VALUES};

export type LearningItem = {
  id: string;
  name: string;
  summary?: string;
  url?: string;
  shelf: string;
  topics: string[];
  level?: string;
  cost?: string;
  /** What a free-to-read resource costs to run (paid API credits, a card for
   * a cloud account), when it does. One line; printed beside the cost. */
  costNote?: string;
  /** Words a reader types that the row does not otherwise carry: its
   * languages' names in English and in the language itself ("Spanish",
   * "Español", "中文"), and "beginner" for a newcomer row. Set once at module
   * load by the page, the same on the server and in the browser. */
  searchExtra?: string;
  /** course | single | catalog — how big a commitment the thing is. */
  scope?: string;
  langs?: string[];
  skills?: string[];
  logo?: string;
  /** This row's own guide on the site — a hub row's docs page, the only row
   * kind that has one. Typed `string[]` until 2026-09-18, which was never what
   * the projection emitted: it has always been the Landscape's
   * `{permalink, title}` pair, and the card could not render it until the type
   * said so. */
  onSite?: {permalink: string; title: string}[];
  /** People whose `works` in data/people.json names this row, in name order,
   * at most four; `byMore` counts the rest. Derived at build time. */
  by?: {id: string; name: string}[];
  byMore?: number;
  /** The tools this resource is specifically about, from its authored
   * `about`, resolved at build time. `id` is what `?about=` filters on. */
  aboutRows?: {id: string; name: string; href: string}[];
  /** Our guides whose authored links name this row — the same "Mentioned
   * in:" the Landscape and shelf cards print, at most three, most specific
   * first, never a page the "About:" line already links. Derived at build
   * time (plugins/lib/relationships.js); map-only rows only. */
  mentionedIn?: {permalink: string; title: string}[];
  lifecycle?: string;
  /** On a dated row only (a deadline, a closing service, a cohort): the date
   * as recorded — a day, or a day and its time — and the note on what it
   * means. */
  lifecycleDate?: string;
  lifecycleNote?: string;
  checked?: string;
  permalink?: string;
  /** The shelf's own "start here for this question" mark, authored in its
   * intents block. Not a ranking and not ours: it is the answer that already
   * routes readers on that shelf's page. */
  routeStart?: boolean;
  /** Why this entry is a reference point for a reader scanning the field, in
   * one authored sentence. Projected unchanged from the Landscape row; the
   * map neither invents it nor decides which rows carry it. Its presence is
   * what draws a tile larger here, and the sentence is printed under the
   * name, so the emphasis always arrives with its reason. */
  landmark?: string;
  /** Who or what that recommendation is for. Travels with `landmark`. */
  recommendedFor?: string;
  /** Who publishes it: a hub row's front-matter `made_by`, a map-only row's
   * `madeBy` — one of MADE_BY_VALUES, or absent where no editor has recorded
   * it yet. Absent never means "no publisher". */
  madeBy?: string;
  /** True only when the resource and all explicitly named subject tools
   * share an exact reviewed publisher identity. Absent means unestablished,
   * never unofficial. Derived at build time, not from a company badge. */
  official?: boolean;
  /** What kind of thing it is within its shelf — what most of the shelf's
   * routes match on. */
  track?: string;
};

/** One of a shelf's own routes, projected from its intents block: the same
 * question its page and chooser ask. */
export type LearningRouteDef = {
  key: string;
  question: string;
  hint?: string;
  match: IntentPredicate;
  starts?: string[];
};

export type LearningShelf = {
  key: string;
  label: string;
  group?: string;
  /** The shelf's routes, in its declared order, and the name of the rest. */
  intents?: {restLabel: string; groups: LearningRouteDef[]};
};

export type LearningIndex = {shelves: LearningShelf[]; items: LearningItem[]};

/** The axes a learner actually switches between. "Kind of material" is the
 * default because it is the question the shelves themselves answer, so the
 * map opens looking like the pillar the reader came from. */
export type LearningAxis = 'shelf' | 'topic' | 'level' | 'language';

export const LEARNING_AXIS_LABELS: Record<LearningAxis, string> = {
  shelf: 'Kind of material',
  topic: 'Topic',
  level: 'Level',
  language: 'Language',
};

/** Where a learner can start: three levels since 2026-10-22.
 *
 * 'varies' was the fourth, the honest answer for a catalog, a channel or a
 * forum, but it answered no learner's question ("can I start here?") and held
 * 380 rows, among them most of the places a beginner starts. A row that spans
 * levels now carries the level where a learner would START with it: a platform
 * with a real beginner on-ramp is newcomer, one whose material assumes you
 * already code is intermediate. Size ("A catalog to browse") still says it holds
 * more than one level, and the Kind axis still lists platforms after the things
 * you can finish, so "newcomer" does not open on a pile of catalogs. An old
 * ?level=varies link opens every level, with a one-line note
 * (RETIRED_FILTER_VALUES). */
export const LEVEL_ORDER: string[] = ['newcomer', 'intermediate', 'advanced'];

export const LEVEL_LABELS: Record<string, string> = {
  newcomer: 'Newcomer',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/** Cost, in a learner's words. The values, and every ?cost= link, are the
 * map's; two of its labels are not. "Free tier" and "Freemium" are product
 * words, and a learner reading either cannot tell whether they can study for
 * free. These say it, following the glossary's own definitions
 * (docs/start-here/glossary.md, "Free tier" and "Freemium"):
 *   free-tier: a genuinely usable free part, and money buys extras;
 *   freemium:  free to start, but the part you came for costs money.
 * "Free to start, pay for more", not "…, then paid": to a first-time reader
 * that read as a trial that turns into a bill (review 2026-11-19), which no
 * freemium entry here is.
 * The Cost select prints the shared term beside each (COST_TERMS), so a
 * reader who met "Free tier" on a shelf page finds the same value here. */
export const COST_LABELS: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free, with paid extras',
  freemium: 'Free to start, pay for more',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

/** The term the map and the shelf pages print for the same value, where it
 * differs from COST_LABELS. */
export const COST_TERMS: Record<string, string> = {
  'free-tier': 'free tier',
  freemium: 'freemium',
};

/** The same two in the room a tile's fact slot has (a chip never wraps, and
 * sits beside the name): the short form, as LEVEL_SHORT is to LEVEL_TEXT on
 * /landscape. The card, the select and the tile's accessible name say
 * COST_LABELS in full. */
export const COST_CHIPS: Record<string, string> = {
  'free-tier': 'Free, paid extras',
  freemium: 'Free to start',
};

/** How much of a commitment the material is. The words a learner would use,
 * not the slugs: a whole course against one lesson against a place to browse.
 *
 * `course` says "a whole course", not "a course to work through", and the
 * difference is a promise this field cannot keep. Measured 2026-09-12: 647 rows
 * carry `scope: course` and only 269 sit on the courses-you-can-finish shelf;
 * most of the remainder are university class materials, which are a term of
 * slides and recordings rather than something with an order to follow. The
 * field describes the SHAPE of the material — bigger than a lesson, smaller
 * than a catalogue — and the route "I want a course I can finish" is what
 * promises you can finish it. */
/** The kinds of material in the order a learner asks for them. */
export const LEARNING_SHELF_ORDER: string[] = [
  'courses-you-can-finish',
  'single-lessons-and-material',
  'practice-projects',
  'guides-cookbooks',
  'books',
  'video-podcasts',
  'blogs-newsletters',
  'forums-qa',
  'official-docs',
  'specifications-references',
  'research-benchmarks',
  'university-class-materials',
  'learning-platforms',
];

export const SCOPE_LABELS: Record<string, string> = {
  course: 'A whole course',
  // 'single' covers one book or paper as well as one lesson; calling an
  // 800-page textbook "One lesson or article" misled the Size filter.
  single: 'One item — a lesson, article, paper or book',
  catalog: 'A catalog to browse',
};

export const SCOPE_ORDER: string[] = ['single', 'course', 'catalog'];

export const COST_ORDER: string[] = ['free', 'free-tier', 'freemium', 'student', 'paid', 'unknown'];

/** Level is the learner's own answer to "where am I now?", so it leads. The
 * rest follow the order a learner narrows in. */
export type LearningQuery = {
  search: string;
  shelf: string;
  topic: string;
  level: string;
  cost: string;
  scope: string;
  language: string;
  skill: string;
  /** A tools-pillar row id: only resources whose `about` names it. The
   * "all N" link under a tool's "Learn it:" line on the Landscape lands here. */
  about: string;
  /** A made_by value: only rows recorded as published by it. */
  maker: string;
};

export const EMPTY_LEARNING_QUERY: LearningQuery = {
  search: '',
  shelf: '',
  topic: '',
  level: '',
  cost: '',
  scope: '',
  language: '',
  skill: '',
  about: '',
  maker: '',
};

/** State field to URL parameter. `q` rather than `search` for the same reason
 * /people uses it: the site's search plugin emits `?q=` deep links, and a page
 * that reads a different name silently ignores every one of them. */
const QUERY_PARAMS: Array<[keyof LearningQuery, string]> = [
  ['search', 'q'],
  ['shelf', 'kind'],
  ['topic', 'topic'],
  ['level', 'level'],
  ['cost', 'cost'],
  ['scope', 'scope'],
  ['language', 'language'],
  ['skill', 'skill'],
  ['about', 'about'],
  // `maker`, not `by`: ?by= is already the Browse-by axis.
  ['maker', 'maker'],
];

const AXES: LearningAxis[] = ['shelf', 'topic', 'level', 'language'];

/** Filter values that no longer exist, and what an old link carrying one opens
 * instead ('' clears that filter). Kinds keep their own registry
 * (data/retired-ids.json `shelves`, resolved by shelfAliases.ts) because a
 * renamed shelf has a successor; a retired level has none. */
export const RETIRED_FILTER_VALUES: Partial<Record<keyof LearningQuery, Record<string, string>>> = {
  // 2026-10-22: every row that said 'varies' now names the level where a
  // learner starts with it (see LEVEL_ORDER), so the old link asks for no level.
  level: {varies: ''},
};

export type FilterNotice = {field: keyof LearningQuery; from: string; to: string} | null;

/**
 * Read the page state from a query string.
 *
 * `kinds`, when given, resolves ?kind= against the live shelves HERE — where
 * the URL is read, before any count is computed — so a retired key never
 * produces an intermediate "0 of N shown" render: a renamed shelf is forwarded
 * to its successor (the page heals its address), and a value that names no
 * shelf at all is cleared and reported in `kindNotice` for the page to say so
 * in one line. See src/lib/shelfAliases.ts.
 */
export function learningStateFromSearch(
  search: string,
  kinds?: {live: ReadonlySet<string>; aliases: Readonly<Record<string, string>>},
): {
  query: LearningQuery;
  axis: LearningAxis;
  kindNotice: KindResolution['notice'];
  filterNotice: FilterNotice;
} {
  const params = readSearchParams(search);
  const query = {...EMPTY_LEARNING_QUERY};
  for (const [field, param] of QUERY_PARAMS) {
    const value = params.get(param);
    if (value) query[field] = value;
  }
  // A retired value is mapped where the URL is read, like a renamed kind, so
  // no render ever counts it: no row carries 'varies' now, and an unmapped
  // ?level=varies would open a board of 0.
  let filterNotice: FilterNotice = null;
  for (const [field, retired] of Object.entries(RETIRED_FILTER_VALUES) as Array<
    [keyof LearningQuery, Record<string, string>]
  >) {
    // Case-blind, so a hand-typed ?level=Varies is mapped too.
    const value = query[field].toLowerCase();
    if (value && Object.hasOwn(retired, value)) {
      query[field] = retired[value];
      filterNotice = {field, from: value, to: retired[value]};
    }
  }
  let kindNotice: KindResolution['notice'] = null;
  if (kinds && query.shelf) {
    const resolved = resolveKind(query.shelf, kinds.live, kinds.aliases);
    query.shelf = resolved.shelf;
    kindNotice = resolved.notice;
  }
  const by = params.get('by');
  const axis = AXES.includes(by as LearningAxis) ? (by as LearningAxis) : 'shelf';
  return {query, axis, kindNotice, filterNotice};
}

export function learningSearchFromState(query: LearningQuery, axis: LearningAxis): string {
  const params = new URLSearchParams();
  for (const [field, param] of QUERY_PARAMS) {
    if (query[field]) params.set(param, query[field]);
  }
  if (axis !== 'shelf') params.set('by', axis);
  const out = params.toString();
  return out ? `?${out}` : '';
}

/** Everything a free-text query is allowed to match. Deliberately includes the
 * shelf label and the topic labels: a reader who types "course" or "agents"
 * means the words they saw on the page, not our slugs. */
export function learningHaystack(item: LearningItem, shelfLabel: string): string {
  return [
    item.name,
    item.summary ?? '',
    shelfLabel,
    ...(item.topics ?? []).map((topic) => TOPIC_LABELS[topic] ?? topic),
    ...(item.topics ?? []),
    item.level ?? '',
    LEVEL_LABELS[item.level ?? ''] ?? '',
    item.cost ?? '',
    item.scope ?? '',
    SCOPE_LABELS[item.scope ?? ''] ?? '',
    COST_LABELS[item.cost ?? ''] ?? '',
    ...(item.skills ?? []),
    ...(item.skills ?? []).map((skill) => SKILL_LABELS[skill] ?? skill),
    item.track ? TRACK_LABELS[item.track] ?? item.track : '',
    // The two derived relationships, by the names a reader would type: the
    // person who makes it, and the tool it is about. "claude code" should
    // find a course about Claude Code whose title never says so.
    ...(item.by ?? []).map((person) => person.name),
    ...(item.aboutRows ?? []).map((row) => row.name),
    // Who publishes it, in the words the card prints. Until 2026-09-24
    // "university" found 455 rows only because one shelf's LABEL contains the
    // word, and "government" found 13 of the ~65 government-run ones: a
    // search by publisher was a search by shelf name. Now it is by meaning,
    // for every row whose publisher is recorded.
    item.madeBy ? `Made by ${MADE_BY_PHRASES[item.madeBy as keyof typeof MADE_BY_PHRASES] ?? item.madeBy}` : '',
    item.searchExtra ?? '',
  ].join(' ');
}

// Question scaffolding is not a subject constraint. Keep negations ("not",
// "without") and cost/eligibility words: discarding those would invent an
// answer. Learning verbs describe this map's scope, not a particular kind of
// material; "course", "book", "practice" and every actual subject stay.
const LEARNING_QUESTION_WORDS = new Set([
  'a', 'an', 'the', 'and', 'for', 'to', 'of', 'my', 'on', 'in', 'with',
  'i', 'me', 'you', 'your', 'where', 'can', 'could', 'would', 'do', 'does',
  'how', 'what', 'which', 'are', 'is', 'there', 'some', 'any', 'about',
  'find', 'show', 'recommend', 'please', 'want', 'need', 'learn', 'learning', 'study',
  'resources', 'resource', 'materials', 'material',
]);

type LearningQuestionTerm = {word: string; alternatives: string[]; latinStart?: RegExp};
let lastQuestionTerms: {query: string; terms: LearningQuestionTerm[]} | undefined;
function learningQuestionTerms(query: string) {
  if (lastQuestionTerms?.query === query) return lastQuestionTerms.terms;
  const words: string[] = normalizeSearchText(query)
    .replace(/[^\p{L}\p{N}+#.\s-]/gu, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
    .trim().split(/\s+/).filter(Boolean)
    .filter((word: string) => !LEARNING_QUESTION_WORDS.has(word));
  const terms = words.map((word) => {
    const alternatives: string[] = [];
    if (/^[a-z]{3,}ies$/.test(word)) alternatives.push(`${word.slice(0, -3)}y`);
    else if (/^[a-z]{2,}sses$/.test(word)) alternatives.push(word.slice(0, -2));
    else if (/^[a-z]{4,}s$/.test(word) && !word.endsWith('ss')) alternatives.push(word.slice(0, -1));
    if ([word, ...alternatives].some((value) => value === 'beginner' || value === 'newcomer')) {
      alternatives.push('beginner', 'newcomer');
    }
    if (word === 'coding') alternatives.push('programming');
    if (word === 'practise') alternatives.push('practice');
    if (word === 'training') alternatives.push('course', 'courses', 'academy', 'academies');
    // Word-start prefixes still accept "pyth" for Python, while "rust"
    // cannot match "trust". Very short Latin identifiers must be complete:
    // "go" must not become a Google course, nor "c" become C++ or C#.
    const latinStart = /^[a-z][a-z0-9-]*$/.test(word)
      ? new RegExp(`(?:^|[^\\p{L}\\p{N}+#.])${word}${word.length < 3 ? '(?=$|[^\\p{L}\\p{N}+#.])' : ''}`, 'u')
      : undefined;
    return {word, alternatives, latinStart};
  });
  lastQuestionTerms = {query, terms};
  return terms;
}

/**
 * Learning admits ordinary questions only when ALL their meaningful terms
 * match. Latin words match from a word's start so "rust" cannot mean "trust";
 * prefixes such as "pyth" remain useful while typing. This is separate
 * from Landscape's bounded partial recovery: a Python question must never
 * gain a Rust-only course because both happen to be free.
 *
 * Preserve punctuation that identifies technologies (C++, C#, .NET), Unicode
 * letters and the strict matcher's CJK compound handling. Alternatives use
 * conservative English plurals and a small learning vocabulary, never brands.
 */
export function matchesLearningQuery(haystack: string, query: string): boolean {
  const terms = learningQuestionTerms(query);
  if (terms.length === 0) return matchesQuery(haystack, query);
  const normalized = normalizeSearchText(haystack);
  let writtenWords: Set<string> | undefined;
  return terms.every(({word, alternatives, latinStart}) => {
    if (latinStart ? latinStart.test(normalized) : matchesQuery(haystack, word)) return true;
    if (alternatives.length === 0) return false;
    // A singular alternative is a complete word: "books" must not gain a
    // notebook and "classes" must not gain a classifier.
    writtenWords ??= new Set(normalizeSearchText(haystack).match(/[\p{L}\p{N}+#.]+/gu) ?? []);
    return alternatives.some((value) => writtenWords!.has(value));
  });
}

type LearningQuestionConstraints = {text: string; noCost?: boolean; paid?: boolean; university?: boolean; newcomer?: boolean; official?: boolean; practice?: boolean; unsupported?: boolean};
const NO_COST_REQUEST = /\b(?:without (?:paying(?: money)?|payment|spending money)|(?:at )?no[- ](?:cost|charge)|free of charge)\b/;
// Material cost says nothing about a credential, hosted credit, subscription
// or payment-check entitlement. Fence those objects wherever they occur in a
// no-payment question. API alone remains an ordinary learning subject.
const UNMODELED_COST_SCOPE = /\b(?:certificates?|certifications?|badges?|credentials?|diplomas?|exams?|examinations?|grading|graded|assessments?|subscriptions?)\b|\bapi[ -]+(?:fees?|credits?|costs?|charges?|access|usage)\b|\b(?:fees?|credits?|costs?|charges?)\s+(?:for|of)\s+(?:an?\s+)?api\b|\b(?:credit|debit|payment|bank)[ -]+cards?\b|\bpayment\s+(?:details|information|methods?|verification)\b/;
const REQUEST_PREFIX = /^(?:(?:a|an|the|i|me|my|you|your|where|can|could|would|do|does|how|what|which|are|is|there|some|any|find|show|recommend|please|want|need|learn|learning|study|resources?|materials?)\s+)*/;
const MATERIAL_NOUN = /^(?:courses?|class(?:es)?|lessons?|(?:text)?books?|guides?|tutorials?|training|workshops?|programs?|docs?|documentation|lectures?|videos?|podcasts?|papers?|articles?|exercises?|challenges?)$/;
// Leading "paid" can describe the subject's entitlement rather than the
// material's price. Base cost cannot settle API billing, employment or leave.
// A clear "courses about paid APIs/leave" keeps its ordinary subject meaning.
const AMBIGUOUS_PAID_OBJECT = /\b(?:apis?|leave|vacations?|holidays?|jobs?|internships?|employment|salar(?:y|ies)|wages?|stipends?|work|contracts?)\b|\btime off\b/;
// A generic institutional adjective must immediately modify a material noun.
// "Cedar University courses" and "university admissions courses" are names
// or subjects, not evidence about their publisher.
const UNIVERSITY_MATERIAL = /^(?:(paid|free)\s+)?university\s+([\p{L}]+)\b/u;
const UNIVERSITY_SOURCE = /\b(?:from|(?:published|made)\s+by)\s+(?:(?:a|an|the)\s+)?universit(?:y|ies)\b(?=$|[?.!,;:]|\s+(?:on|about|in|with|for|and)\b)/g;
const UNSUPPORTED_PUBLISHER = /\b(?:not|no|except|excluding|without)\s+(?:(?:from|(?:published|made)\s+by)\s+)?(?:(?:a|an|the|any)\s+)?universit(?:y|ies)\b|\b(?:from|(?:published|made)\s+by)\s+(?:not|no|unknown|unverified|somewhere|other)\s+(?:(?:not|no|unknown|unverified|somewhere|other|than|a|an|the|any)\s+)*universit(?:y|ies)\b/;

/** Only a leading material request carries a price adjective. Subjects after
 * about/on/etc., and all intervening technology terms, remain literal. */
function applyPublisherAndPrice(value: LearningQuestionConstraints): void {
  if (UNSUPPORTED_PUBLISHER.test(value.text) || /\b(?:not|no|except|excluding|without)\s+(?:any\s+)?paid\b/.test(value.text)) {
    value.unsupported = true;
    return;
  }
  value.text = value.text.replace(UNIVERSITY_SOURCE, () => {
    value.university = true;
    return ' ';
  }).replace(/\s+/g, ' ').trim();
  let prefix = REQUEST_PREFIX.exec(value.text)![0];
  let request = value.text.slice(prefix.length);
  const university = UNIVERSITY_MATERIAL.exec(request);
  if (university && MATERIAL_NOUN.test(university[2])) {
    value.university = true;
    request = request.replace(/\buniversity\s+/, '');
    value.text = prefix + request;
  }
  prefix = REQUEST_PREFIX.exec(value.text)![0];
  request = value.text.slice(prefix.length);
  if (!/^paid\s+/.test(request)) return;
  // At most six subject tokens before the material noun; crossing a clause
  // boundary would turn "paid APIs" or an entitlement into a course price.
  const words = request.slice(5).split(/\s+/);
  const modifiers: string[] = [];
  let material = false;
  for (const word of words.slice(0, 7)) {
    const token = word.replace(/[?!.;,：:]+$/, '');
    if (/^(?:about|on|from|by|with|without|for|in|of|not|except|excluding)$/.test(token)) break;
    if (MATERIAL_NOUN.test(token)) { material = true; break; }
    modifiers.push(token);
    if (/[?!.;,：:]$/.test(word)) break;
  }
  if (!material || UNMODELED_COST_SCOPE.test(value.text) || AMBIGUOUS_PAID_OBJECT.test(modifiers.join(' '))) {
    value.unsupported = true;
    return;
  }
  value.paid = true;
  value.text = prefix + request.slice(5);
}

let lastConstraints: {query: string; value: LearningQuestionConstraints} | undefined;
function learningQuestionConstraints(query: string): LearningQuestionConstraints {
  if (lastConstraints?.query === query) return lastConstraints.value;
  const value: LearningQuestionConstraints = {text: normalizeSearchText(query).replace(/\s+/g, ' ')};
  if (NO_COST_REQUEST.test(value.text) && UNMODELED_COST_SCOPE.test(value.text)) {
    value.unsupported = true;
    lastConstraints = {query, value};
    return value;
  }
  // Do not turn a negated request into its opposite. These combinations
  // have no supported metadata meaning yet, so fail closed.
  if (/\b(?:not|no|except|excluding|without)\s+(?:the\s+)?official\b|\b(?:not|no|except|excluding|without)\s+(?:(?:any|the)\s+)?(?:practice|practise|exercises?|challenges?)\b|\b(?:not|except|excluding)\s+(?:without\s+(?:paying|payment|spending)|(?:at\s+)?no[- ](?:cost|charge)|free of charge|from scratch|(?:for )?complete beginners|(?:without|no)\s+(?:any\s+)?(?:prior\s+)?(?:coding\s+|programming\s+)?experience)\b/.test(value.text)) {
    value.unsupported = true;
    lastConstraints = {query, value};
    return value;
  }
  // These phrases are explicit requests, not stop words. Apply their actual
  // metadata constraints before removing them. Unknown conditions such as
  // "without a credit card", "without API fees" or "without a subscription"
  // stay in the text and still need to match.
  // Consume standalone cost clauses only. "Without paying FOR a certificate"
  // asks about a separate entitlement, which base material cost cannot prove.
  value.text = value.text.replace(/\b(?:without (?:paying(?: money)?|payment|spending money)|(?:at )?no[- ](?:cost|charge)|free of charge)\b(?=$|[?.!,;:]|\s+and\b)/g, () => {
    value.noCost = true;
    return ' ';
  });
  value.text = value.text.replace(/\b(?:from scratch|(?:for )?complete beginners|(?:without|no) (?:any )?(?:prior )?(?:coding |programming )?experience)\b/g, () => {
    value.newcomer = true;
    return ' ';
  });
  value.text = value.text.replace(/\bofficial\b/g, () => {
    value.official = true;
    return ' ';
  });
  applyPublisherAndPrice(value);
  // An unqualified request for exercises is a request to DO something. The
  // broad topic "Software engineering practice" also labels papers and
  // essays; it is not evidence that those offer exercises. Respect an
  // explicit material kind instead ("courses with exercises", for example).
  value.practice = /\b(?:practice|practise|exercises?|challenges?)\b/.test(value.text) &&
    !/\b(?:courses?|class(?:es)?|lessons?|books?|docs?|documentation|articles?|papers?|research|guides?|tutorials?|cookbooks?|references?|videos?|podcasts?|lectures?)\b|software engineering practice/.test(value.text);
  lastConstraints = {query, value};
  return value;
}

/** The one language value that is a question rather than a code: "anything
 * that is not only English". A learner asking it does not have a language in
 * mind, they have a constraint. */
export const NON_ENGLISH = 'non-en';

/** The key a language code groups under, on the Language axis, in the
 * Language select's counts and on a card's "Published in" line — one rule for
 * all three, so a reader never meets a group the select cannot name.
 *
 * A region subtag collapses to the base: pt, pt-BR and pt-PT are one script
 * with regional variants, and a reader asking for Portuguese wants all of
 * them. A script subtag is KEPT: zh-Hans and zh-Hant are two scripts, a
 * reader of one does not read the other, and until 2026-09-10 the axis merged
 * their 53 and 32 rows into one "Chinese" group that answered neither. Any
 * four-letter subtag is a script (BCP 47 reserves that length for scripts:
 * regions are two letters or three digits, variants five to eight), so
 * sr-Cyrl and sr-Latn keep theirs the same way. The key is spelled the way
 * src/data/languageLabels.json spells it — base lower-case, script
 * title-case — whatever case the URL arrived in. */
export function languageGroupKey(code: string): string {
  const [base, ...rest] = code.split('-');
  const script = rest.find((part) => /^[A-Za-z]{4}$/.test(part));
  const key = base.toLowerCase();
  return script ? `${key}-${script[0].toUpperCase()}${script.slice(1).toLowerCase()}` : key;
}

function matchesLanguage(item: LearningItem, language: string): boolean {
  if (!language) return true;
  const langs = item.langs ?? [];
  if (language === NON_ENGLISH) return langs.some((code) => !/^en(-|$)/i.test(code));
  // A row tagged pt-BR answers "Portuguese"; a row tagged pt answers it too.
  const wanted = language.toLowerCase();
  return langs.some((code) => {
    const value = code.toLowerCase();
    return value === wanted || value.startsWith(`${wanted}-`);
  });
}

/**
 * What a reader brings to the map rather than asks of it: the language they
 * read and what they can pay. A starting point ("I want to… code with AI
 * tools") is a new question about WHAT to learn, so it replaces the subject,
 * the level, the kind and the search — but it keeps these two, unless the
 * starting point is itself about one of them ("learn in another language").
 *
 * Until 2026-10-17 every chip started from an empty query. The Language
 * Navigator hands a reader to /learning?language=es, and the first chip they
 * pressed there, "code with AI tools", dropped Spanish: 113 became 435,
 * starting with an NPTEL course and a Polish one (newcomer judge, D1).
 */
export const ROUTE_KEEPS = ['language', 'cost'] as const satisfies readonly (keyof LearningQuery)[];

/**
 * The query a starting point leads to from `current`: its own fields over an
 * empty query, with the reader's language and cost kept (ROUTE_KEEPS). A
 * press on the chip that is already on (`active`) takes its own fields away
 * and keeps the same two, so a reader steps back to their language rather
 * than to the whole map.
 */
export function routeQuery(
  current: LearningQuery,
  route: Partial<LearningQuery>,
  active: boolean,
): LearningQuery {
  const next: LearningQuery = {...EMPTY_LEARNING_QUERY};
  for (const key of ROUTE_KEEPS) {
    if (!(key in route)) next[key] = current[key];
  }
  return active ? next : {...next, ...route};
}

export function selectLearning(
  items: LearningItem[],
  query: LearningQuery,
  shelfLabels: Record<string, string>,
): LearningItem[] {
  return filterLearning(items, query, shelfLabels).sort((a, b) =>
    compareNamesForRender(a.name, b.name),
  );
}

/** selectLearning without the final sort: a count does not depend on order,
 * and the facet counts below run once per facet on every deferred query. */
function filterLearning(
  items: LearningItem[],
  query: LearningQuery,
  shelfLabels: Record<string, string>,
): LearningItem[] {
  const question = query.search ? learningQuestionConstraints(query.search) : null;
  if (question?.unsupported) return [];
  return items
    .filter((item) => !query.shelf || item.shelf === query.shelf)
    .filter((item) => !query.topic || (item.topics ?? []).includes(query.topic))
    .filter((item) => !query.level || item.level === query.level)
    .filter((item) => !query.cost || item.cost === query.cost)
    .filter((item) => !query.scope || item.scope === query.scope)
    .filter((item) => !query.skill || (item.skills ?? []).includes(query.skill))
    .filter(
      (item) => !query.about || (item.aboutRows ?? []).some((row) => row.id === query.about),
    )
    .filter((item) => !query.maker || item.madeBy === query.maker)
    .filter((item) => matchesLanguage(item, query.language))
    // A no-payment promise is deliberately stricter than the substring
    // "free". A nonempty cost note records a boundary we cannot interpret
    // reliably (often paid API/tool practice), so leave it out rather than
    // silently erase the learner's cost condition.
    .filter((item) => !question?.noCost || (item.cost === 'free' && !item.costNote))
    .filter((item) => !question?.paid || item.cost === 'paid')
    .filter((item) => !question?.university || item.madeBy === 'university')
    .filter((item) => !question?.newcomer || item.level === 'newcomer')
    .filter((item) => !question?.official || item.official === true)
    .filter((item) => !question?.practice || item.shelf === 'practice-projects')
    // Building the haystack is the expensive half; skip it when idle, which is
    // how the page loads. Same reason as selectPeople in peopleFilter.ts.
    .filter(
      (item) =>
        !question ||
        ((question.noCost || question.paid || question.university || question.newcomer || question.official) && learningQuestionTerms(question.text).length === 0) ||
        matchesLearningQuery(learningHaystack(item, shelfLabels[item.shelf] ?? item.shelf), question.text),
    );
}

/**
 * The rows a free-text search keeps, before any facet narrows them.
 *
 * The search is the expensive filter (it builds a haystack per row), and it is
 * the same for every facet count: /learning counts eight facets per deferred
 * query, and until 2026-09-24 each count rebuilt all 1,575 haystacks — eight
 * passes, measured at ~6.5 ms each in Node for a two-letter query, on the path
 * the board waits for after every keystroke. So the page runs the search ONCE
 * here and counts over the result with `search` cleared:
 *
 *   learningFacetCounts(learningSearchPool(items, q.search, labels),
 *                       {...q, search: ''}, facet, labels)
 *     === learningFacetCounts(items, q, facet, labels)
 *
 * because every other filter is independent of the search and a count does
 * not depend on order (scripts/test-learning-filter.mjs checks the identity
 * on the real index).
 */
export function learningSearchPool(
  items: LearningItem[],
  search: string,
  shelfLabels: Record<string, string>,
): LearningItem[] {
  if (!search) return items;
  return filterLearning(items, {...EMPTY_LEARNING_QUERY, search}, shelfLabels);
}

/** The reader-facing name for an `?about=` value. The tool itself is not on
 * this map — it lives in the tools pillar — so its name is read off the first
 * resource that points at it, which carries the name the Landscape resolved.
 * An id nothing points at stays an id: the filter then matches nothing, and
 * the chip should say what was asked for rather than invent a name. */
export function aboutLabel(items: LearningItem[], id: string): string {
  for (const item of items) {
    const row = (item.aboutRows ?? []).find((candidate) => candidate.id === id);
    if (row) return row.name;
  }
  return id;
}

/** How many rows each value of one facet would return, given the REST of the
 * query. Counted from the data on every render, never written down: a
 * hand-kept number is the thing that goes stale first. */
export function learningFacetCounts(
  items: LearningItem[],
  query: LearningQuery,
  facet: keyof LearningQuery,
  shelfLabels: Record<string, string>,
): Map<string, number> {
  const without: LearningQuery = {...query, [facet]: ''};
  const pool = filterLearning(items, without, shelfLabels);
  const counts = new Map<string, number>();
  const bump = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const item of pool) {
    switch (facet) {
      case 'shelf':
        bump(item.shelf);
        break;
      case 'topic':
        for (const topic of item.topics ?? []) bump(topic);
        break;
      case 'level':
        if (item.level) bump(item.level);
        break;
      case 'cost':
        if (item.cost) bump(item.cost);
        break;
      case 'scope':
        if (item.scope) bump(item.scope);
        break;
      case 'skill':
        for (const skill of item.skills ?? []) bump(skill);
        break;
      case 'maker':
        if (item.madeBy) bump(item.madeBy);
        break;
      case 'language': {
        const langs = item.langs ?? [];
        // Count the grouping key, so pt-BR and pt-PT both answer "Portuguese"
        // once each rather than creating two near-empty menu rows — while
        // zh-Hans and zh-Hant stay two rows (languageGroupKey says why).
        const keys = new Set(langs.map(languageGroupKey));
        for (const key of keys) bump(key);
        if (langs.some((code) => !/^en(-|$)/i.test(code))) bump(NON_ENGLISH);
        break;
      }
      default:
        break;
    }
  }
  return counts;
}

export type LearningGroup = {
  key: string;
  label: string;
  items: LearningItem[];
  /** Present on ONE group only — the language tail built by foldLanguageTail.
   * Each part is a language that kept its own label and its own rows; `items`
   * on the parent is the concatenation, so its count is the sum of the parts. */
  parts?: LearningGroupPart[];
  /** Kind axis only: the shelf's own route sub-groups (splitLearningGroup).
   * Their items concatenated are exactly `items`, each row once. */
  routes?: LearningRoute[];
};

export type LearningGroupPart = {key: string; label: string; items: LearningItem[]};

/** One route sub-group inside a shelf group on the Kind axis. */
export type LearningRoute = {
  key: string;
  question: string;
  hint?: string;
  items: LearningItem[];
  /** The bounded remainder, under the shelf's restLabel. Always last. */
  isRest: boolean;
};

/** Group the selection by the axis the reader picked. Order is fixed per axis
 * — never by size, which would reorder the page as the reader filters and
 * would be a ranking wearing a layout's clothes. */
export function groupLearning(
  items: LearningItem[],
  axis: LearningAxis,
  shelves: LearningShelf[],
  languageLabels: Record<string, string>,
  /** The Topic axis's order: the page passes the 18 areas in /explore's
   * order (data/explore/registry.json zones). Default: TOPIC_LABELS order. */
  topicOrder: string[] = Object.keys(TOPIC_LABELS),
): LearningGroup[] {
  const buckets = new Map<string, LearningItem[]>();
  const push = (key: string, item: LearningItem) => {
    const list = buckets.get(key);
    if (list) list.push(item);
    else buckets.set(key, [item]);
  };

  for (const item of items) {
    switch (axis) {
      case 'shelf':
        push(item.shelf, item);
        break;
      case 'level':
        push(item.level ?? 'unstated', item);
        break;
      case 'topic':
        if ((item.topics ?? []).length === 0) push('unstated', item);
        else for (const topic of item.topics) push(topic, item);
        break;
      case 'language': {
        const keys = new Set((item.langs ?? []).map(languageGroupKey));
        if (keys.size === 0) push('unstated', item);
        else for (const key of keys) push(key, item);
        break;
      }
      default:
        break;
    }
  }

  const order = (() => {
    switch (axis) {
      case 'shelf':
        // The order a LEARNER asks in, not the Landscape manifest's order:
        // things you can finish first, places you browse inside last. With the
        // manifest order the unfiltered board opened on 235 platform names and
        // courses began 10,404px down a phone (measured 2026-09-23). Any shelf
        // not named here keeps its manifest position after these.
        return [
          ...LEARNING_SHELF_ORDER.filter((key) => shelves.some((shelf) => shelf.key === key)),
          ...shelves.map((shelf) => shelf.key),
        ];
      case 'level':
        return LEVEL_ORDER;
      case 'topic':
        // Any topic the given order leaves out keeps its TOPIC_LABELS place
        // after it, so no row is ever dropped by an incomplete order.
        return [...new Set([...topicOrder, ...Object.keys(TOPIC_LABELS)])];
      case 'language':
        // Alphabetical by the name the reader reads, decided here rather than
        // in render: localeCompare is not deterministic across engines and
        // disagreeing server and client HTML is a hydration error. Rows with
        // no recorded language are not a language, and at 71% of the board
        // they go last rather than between Ukrainian and Urdu.
        return [
          ...[...buckets.keys()]
            .filter((key) => key !== 'unstated')
            .sort((a, b) =>
              compareNamesForRender(languageLabels[a] ?? a, languageLabels[b] ?? b),
            ),
          'unstated',
        ];
      default:
        return [...buckets.keys()];
    }
  })();

  const labelFor = (key: string): string => {
    if (key === 'unstated') return 'Language not recorded';
    switch (axis) {
      case 'shelf':
        return shelves.find((shelf) => shelf.key === key)?.label ?? key;
      case 'level':
        return LEVEL_LABELS[key] ?? key;
      case 'topic':
        return TOPIC_LABELS[key] ?? key;
      case 'language':
        return languageLabels[key] ?? key;
      default:
        return key;
    }
  };

  const seen = new Set<string>();
  const groups: LearningGroup[] = [];
  for (const key of [...order, ...buckets.keys()]) {
    if (seen.has(key)) continue;
    seen.add(key);
    const list = buckets.get(key);
    if (!list || list.length === 0) continue;
    // Reference points lead their group. `items` arrives alphabetical from
    // selectLearning and Array#sort is stable, so this is one partition and
    // nothing else: alphabetical among the landmarks, alphabetical among the
    // rest. There is deliberately no order WITHIN the landmarks — inventing
    // one would be the ranking this page says it does not make.
    const ordered = [...list].sort(
      (a, b) => Number(Boolean(b.landmark)) - Number(Boolean(a.landmark)),
    );
    groups.push({key, label: labelFor(key), items: ordered});
  }
  return groups;
}

/** The Language axis, browsed whole, has a long tail: 32 of its 88 languages
 * carry one or two rows each (41 rows between them, out of 2,108 language
 * slots), and every one of those was drawing a full group box — heading, one
 * tile, and a grey strip where the rest of the grid would be. This folds them
 * into one group at the end of the board.
 *
 * What it must not do: hide a language, merge one into another, or reorder
 * the languages that stay. Every small language keeps its own label and its
 * own rows inside the tail, sorted by label; the rest of the board is
 * untouched. A reader who asked for one language by name (?language=th) sees
 * THAT language as a normal group whatever its count, because they asked for
 * it — but the other small groups still fold. Measured before that exemption
 * was narrowed to the named language: ?language=am shows one entry, First
 * Contributions, which is published in about ninety languages, and the board
 * drew ninety single-tile boxes. "Not only English" is a constraint rather
 * than a language, so nothing is exempt under it. */
export const LANGUAGE_TAIL_MIN = 3;
export const LANGUAGE_TAIL_KEY = 'fewer-than-three';
// The rule in a reader's words: fewer than three is one or two ("entries"
// until 2026-10-17).
export const LANGUAGE_TAIL_LABEL = 'Languages with one or two listings';

export function foldLanguageTail(
  groups: LearningGroup[],
  axis: LearningAxis,
  language: string,
  minimum: number = LANGUAGE_TAIL_MIN,
): LearningGroup[] {
  if (axis !== 'language') return groups;
  // Reduced with the same rule as the groups, so ?language=zh-hant exempts
  // the group keyed zh-Hant.
  const named = language && language !== NON_ENGLISH ? languageGroupKey(language) : '';
  const kept: LearningGroup[] = [];
  const parts: LearningGroupPart[] = [];
  for (const group of groups) {
    // "Not stated" is not a language and never folds, however small; nor does
    // the language the reader asked for by name.
    if (group.key !== 'unstated' && group.key !== named && group.items.length < minimum) {
      parts.push({key: group.key, label: group.label, items: group.items});
    } else {
      kept.push(group);
    }
  }
  // One small language is a group, not a tail: a heading that says "languages"
  // over a single language would be a wrapper with nothing to wrap.
  if (parts.length < 2) return groups;
  parts.sort((a, b) => compareNamesForRender(a.label, b.label));
  // The small languages are still languages; the unrecorded rows stay last.
  const unstated = kept.filter((group) => group.key === 'unstated');
  return [
    ...kept.filter((group) => group.key !== 'unstated'),
    {
      key: LANGUAGE_TAIL_KEY,
      label: LANGUAGE_TAIL_LABEL,
      items: parts.flatMap((part) => part.items),
      parts,
    },
    ...unstated,
  ];
}

/**
 * Split one shelf's rows into that shelf's own routes — the sub-groups its
 * page and chooser already show — so the Kind axis stops rendering a
 * structured shelf as one alphabetical wall (res-structured audit P3: 255,
 * 361, 235 and 58 tiles, with the shelves' routes, starts and hints never
 * reaching this page).
 *
 * THE SAME RULES AS THE SHELF PAGE. First matching route wins, in the shelf's
 * declared order (never by size); whatever matches none sits last under the
 * shelf's restLabel; an empty route is not drawn.
 *
 * WITHIN A ROUTE, this page's rule still holds first: a Featured row
 * leads its group (the board's dense two-row landmark cells are laid out on
 * that promise, and tests/e2e/learning.spec.ts checks it on every axis). Then
 * the route's own starts lead within each half — picks that are starts, other
 * picks, starts, everything else — each tier in the name order `items`
 * arrived in (selectLearning's engine-independent order; the sort is stable,
 * so nothing is re-compared). A pick keeps its larger tile INSIDE its route;
 * nothing is lifted into a featured strip.
 */
export function splitLearningGroup(
  items: LearningItem[],
  intents: {restLabel: string; groups: readonly LearningRouteDef[]},
): LearningRoute[] {
  const byKey = new Map<string, LearningItem[]>();
  const rest: LearningItem[] = [];
  for (const item of items) {
    const key = intentKeyFor(item, intents);
    if (key === null) {
      rest.push(item);
      continue;
    }
    const list = byKey.get(key);
    if (list) list.push(item);
    else byKey.set(key, [item]);
  }
  const tier = (starts: ReadonlySet<string>) => (item: LearningItem) =>
    (item.landmark ? 0 : 2) + (starts.has(item.id) ? 0 : 1);
  const ordered = (list: LearningItem[], starts: ReadonlySet<string>) => {
    const rank = tier(starts);
    return [...list].sort((a, b) => rank(a) - rank(b));
  };
  const routes: LearningRoute[] = [];
  for (const group of intents.groups) {
    const list = byKey.get(group.key);
    if (!list || list.length === 0) continue;
    routes.push({
      key: group.key,
      question: group.question,
      hint: group.hint,
      items: ordered(list, new Set(group.starts ?? [])),
      isRest: false,
    });
  }
  if (rest.length > 0) {
    routes.push({
      key: 'rest',
      question: intents.restLabel,
      items: ordered(rest, new Set()),
      isRest: true,
    });
  }
  return routes;
}

/**
 * The Kind axis with each shelf's routes attached (splitLearningGroup). Only
 * on that axis, and only for a shelf that declares routes; every other group
 * is returned as it came. A group's `items` is re-ordered to the routes'
 * concatenation, so the count, the jump line and the tiles agree.
 */
export function withLearningRoutes(
  groups: LearningGroup[],
  axis: LearningAxis,
  shelves: LearningShelf[],
): LearningGroup[] {
  if (axis !== 'shelf') return groups;
  const intentsByShelf = new Map(shelves.map((shelf) => [shelf.key, shelf.intents]));
  return groups.map((group) => {
    const intents = intentsByShelf.get(group.key);
    if (!intents || intents.groups.length === 0) return group;
    const routes = splitLearningGroup(group.items, intents);
    return {...group, items: routes.flatMap((route) => route.items), routes};
  });
}

/** One rung of a topic's level ladder on /learning: what the map holds at
 * that level, and the few entries named on the rung. */
export type LearningRung = {
  level: string;
  /** Exactly what /learning?topic=<t>&level=<level> shows. */
  count: number;
  /** How many rows at this level an editor marked (a pick or a starting
   * point): the pool `named` is cut from, printed so the cut is visible. */
  marked: number;
  /** At most `perRung`, in LADDER_KIND_TIERS order (see learningLadders).
   * Never padded with ordinary rows — a rung with neither names nothing and
   * says only its count. */
  named: LearningItem[];
};

export type LearningLadder = {topic: string; count: number; rungs: LearningRung[]};

/**
 * The order a learner reaches for KINDS of material when asking "what next?":
 * something to follow from start to end (a course, a real class, a site of
 * courses), then single lessons and practice, then documentation, then
 * research, news and benchmarks. A structural order of kinds — the same
 * question the map's "Full courses" route answers — not a judgement
 * of any one entry. Until 2026-10-26 (refinement) the ladder used the map's
 * name order alone, which put "arXiv … listing" before MIT's Missing Semester
 * and cut Stanford CS146S for two benchmarks (critique, fix 1).
 */
export const LADDER_KIND_TIERS: readonly (readonly string[])[] = [
  ['courses-you-can-finish', 'university-class-materials', 'learning-platforms'],
  ['single-lessons-and-material', 'practice-projects', 'guides-cookbooks', 'books', 'video-podcasts'],
  ['official-docs', 'specifications-references', 'forums-qa'],
  ['blogs-newsletters', 'research-benchmarks'],
];

function ladderTier(shelf: string): number {
  const tier = LADDER_KIND_TIERS.findIndex((shelves) => shelves.includes(shelf));
  return tier === -1 ? LADDER_KIND_TIERS.length : tier;
}

/**
 * "What to learn next" per topic: the three levels as rungs (2026-10-26).
 *
 * A projection, not a ranking. The rungs are the map's own Topic and Level
 * filters (selectLearning, so every count is what its link opens); the names
 * on a rung are only rows an editor already marked — a pick (`landmark`,
 * with its sentence) or a shelf's starting point (`routeStart`). They are
 * ordered by kind of material (LADDER_KIND_TIERS), then a pick before a
 * starting point inside a tier, then the board's own name order. Nothing is
 * chosen by popularity or size, and a level with no such row names none.
 */
export function learningLadders(
  items: LearningItem[],
  topics: readonly string[],
  shelfLabels: Record<string, string>,
  perRung = 3,
): LearningLadder[] {
  return topics.map((topic) => {
    const all = selectLearning(items, {...EMPTY_LEARNING_QUERY, topic}, shelfLabels);
    const rungs = LEVEL_ORDER.map((level) => {
      const rows = all.filter((item) => item.level === level);
      // `rows` is already in the board's order; the sort is stable, so that
      // order is the last tie-break.
      const marked = rows
        .filter((item) => item.landmark || item.routeStart)
        .map((item, position) => ({item, position}))
        .sort(
          (a, b) =>
            ladderTier(a.item.shelf) - ladderTier(b.item.shelf) ||
            Number(Boolean(b.item.landmark)) - Number(Boolean(a.item.landmark)) ||
            a.position - b.position,
        )
        .map(({item}) => item);
      return {level, count: rows.length, marked: marked.length, named: marked.slice(0, perRung)};
    });
    return {topic, count: all.length, rungs};
  });
}

/** The URL fields a link into /learning can narrow it by — the filters and
 * the Browse-by axis. */
export const LEARNING_URL_PARAMS: readonly string[] = [
  ...QUERY_PARAMS.map(([, param]) => param),
  'by',
];

/**
 * Did the reader arrive asking for something in the catalogue? A filter or
 * axis in the address, or an address of one row or group (#learn-, #lgrp-,
 * #lroute-). Such a reader came for the list, so /learning folds its guided
 * journeys to one line above it instead of making them scroll past.
 */
export function learningArrivalNarrowed(search: string, hash: string): boolean {
  const params = readSearchParams(search);
  return (
    LEARNING_URL_PARAMS.some((param) => (params.get(param) ?? '') !== '') ||
    /^#(learn|lgrp|lroute)-/.test(hash)
  );
}

/**
 * The same test as an inline script, run while the HTML is still parsing so
 * the first paint already has the journeys folded: it only sets
 * data-learning-arrival on <html>, which the page's CSS reads and the page
 * removes once React has taken over. Written from LEARNING_URL_PARAMS, never
 * by hand.
 */
export function learningArrivalScript(): string {
  const params = JSON.stringify(LEARNING_URL_PARAMS);
  return (
    `(function(){try{var s=new URLSearchParams(location.search.slice(1).replace(/\\?/g,'&'));` +
    `if(${params}.some(function(p){return s.get(p)})||/^#(learn|lgrp|lroute)-/.test(location.hash))` +
    `document.documentElement.setAttribute('data-learning-arrival','narrowed')}catch(e){}})();`
  );
}
