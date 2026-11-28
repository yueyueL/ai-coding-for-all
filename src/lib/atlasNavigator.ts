/**
 * Atlas + starting-point navigator — the pure logic behind / and /landscape.
 *
 * The page components render; this module decides modes, starting-point
 * scenes, standard card fields, and the compare-tray selection rules.
 * scripts/test-atlas-navigator.mjs executes these functions against real
 * landscape records so a wording or bound change cannot silently rot.
 *
 * Nothing here ranks. A scene is a saved query or an existing guided path.
 * A compare table is a side-by-side of recorded fields, in selection order.
 */

import {SKILL_LABELS} from './landscapeFilter.ts';
// The account words, shared with the plugin that writes each row's account
// fact (CommonJS, as learningFilter.ts reads made-by.js).
import {ACCOUNT_WORDS} from '../../plugins/lib/account-words.js';
import {readSearchParams} from './searchParams.ts';

/**
 * TWO VIEWS, named for what they are, since the whole-site round of
 * 2026-11-11: the Map (the ecosystem map, key `map`) and the List (a row per
 * entry with what it is and the facts that tell two entries apart, key
 * `directory`). The keys are the old ones, so every ?atlas=map and
 * ?atlas=directory link and the page's own history keep their meaning.
 *
 * "Start here" was a third mode until then. It is a state of the Map now:
 * the Featured toggle (`featuredFromSearch`), which composes with search,
 * every filter and the List. ?atlas=start still resolves: it is read as the
 * Map with Featured on.
 *
 * History: on 2026-09-24 the logo mosaic and Directory folded into one Browse
 * of named rows with a fact on every tile (Direction A). The owner used it
 * and preferred the map it replaced: Browse should read as an ecosystem map
 * first (logos, anchors, category size) and a database second. So the map is
 * a compact map whose tiles say more as a search narrows it (see
 * `mapDensityFor`), and the list is a real view.
 */
export const ATLAS_MODES = ['map', 'directory'] as const;
export type AtlasMode = (typeof ATLAS_MODES)[number];

export const ATLAS_MODE_LABELS: Record<AtlasMode, string> = {
  map: 'Map',
  directory: 'List',
};

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;

export const CONTENT_STATUS = {
  guide: 'explained-guide',
  directory: 'verified-directory-entry',
} as const;

export type ContentStatus =
  (typeof CONTENT_STATUS)[keyof typeof CONTENT_STATUS];

const COST_TEXT: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

// The words every map, filter and card uses for these values, in the order a
// card prints them. /landscape's selects and chips read the same maps, so a
// filter and the card it narrows to never say a thing two ways.
export const LEVEL_TEXT: Record<string, string> = {
  newcomer: 'Newcomer — no experience needed',
  intermediate: 'Intermediate — you can already code',
  advanced: 'Advanced — assumes a strong background',
};

export const SCOPE_TEXT: Record<string, string> = {
  course: 'A course you can finish',
  single: 'One thing to read or use',
  catalog: 'A catalog to browse',
};

// plugins/lib/account-words.js: the same object plugins/materials-index.js
// writes a row's "How to get it" fact from, so the fact under a card's strip
// can only say what the strip says.
export const ACCOUNT_TEXT: Record<string, string> = ACCOUNT_WORDS;

/** Where the software runs, read after "Where it runs:" on a card and as a
 * select option. Local software can still send prompts to a company's
 * servers; that is INFERENCE_TEXT's question. ("On your device", not "on
 * your computer": TalkBack is local software on a phone.) */
export const DEPLOYMENT_TEXT: Record<string, string> = {
  hosted: 'Online',
  local: 'On your device',
  'self-hosted': 'On your own server',
  hybrid: 'Online or on your device',
};

/** Where the model runs ("inference" is the field's word, not a reader's). */
export const INFERENCE_TEXT: Record<string, string> = {
  'on-device': 'The AI can run on your device',
  'vendor-cloud': 'The AI runs on the company’s servers',
  'your-choice': 'You choose where the AI runs',
};

export const ENTRY_ROUTES: {
  key: string;
  label: string;
  detail: string;
  filters: {topic?: string; level?: string};
}[] = [
  {
    key: 'from-zero',
    label: 'Programming for beginners',
    detail: 'Courses and practice for people who have never coded',
    filters: {topic: 'programming-foundations', level: 'newcomer'},
  },
  {
    key: 'pick-a-tool',
    label: 'AI coding tools',
    detail: 'Assistants, editors and agents, and ways to learn them',
    filters: {topic: 'ai-assisted-coding'},
  },
  {
    key: 'build-agents',
    label: 'Building with AI agents',
    detail: 'Frameworks, courses and programs, in one list',
    filters: {topic: 'ai-agents'},
  },
  {
    key: 'safer',
    label: 'Safer AI-written code',
    detail: 'Security tools, guardrails, attack testing and research',
    filters: {topic: 'ai-safety-security'},
  },
  {
    key: 'disability',
    label: 'Coding with a disability',
    detail: 'Screen readers, voice coding and accessible tools',
    filters: {topic: 'coding-with-a-disability'},
  },
];

export type StartingPointScene = {
  id: string;
  label: string;
  detail: string;
  href: string;
  filters?: {topic?: string; level?: string; adoption?: string};
};

/**
 * Situation doors, not a ranked shortlist. Each href is an existing path or
 * a landscape query the page already knows how to apply.
 */
export const STARTING_POINT_SCENES: StartingPointScene[] = [
  // Order, 2026-09-23: the four a phone shows before "more situations" are the
  // widest-reach needs of the readers this site is for — never coded, only a
  // phone, no money, not English. Before, the phone fold hid the access and
  // language doors behind a tap and showed three identity doors instead.
  {
    // The detail line carries the placement check deliberately: a reader who
    // wrote a little code years ago bounces off "never written code" unless
    // the door says they may skip ahead. Keep it short: a longer line cost a
    // wrapped line at 360px.
    id: 'never-coded',
    label: 'I have never written code',
    detail: 'Five free stages to a shared project. Skip ahead if you already code.',
    href: '/docs/start-here/paths/the-full-path',
  },
  {
    id: 'limited-device',
    label: 'I only have a phone or a slow connection',
    detail: 'The same free path, made for a phone or slow connection.',
    href: '/docs/start-here/paths/limited-device',
  },
  {
    id: 'need-access',
    label: 'I need free access to AI tools, computing or programs',
    detail: 'Free and low-cost options, matched to what you need and where you live.',
    href: '/opportunity-navigator',
  },
  {
    id: 'learn-in-my-language',
    label: 'I learn best in my own language',
    detail: 'Courses and lessons taught in your language.',
    href: '/language-navigator',
  },
  {
    // Was /landscape?atlas=start&topic=ai-assisted-coding: 634 mixed rows
    // (342 of them resources, 101 opportunities) on the heaviest page on the
    // site, whose only route hint pointed at LEARNING. The tool chooser gives
    // the answer in its first sentence and links the filtered map.
    id: 'pick-a-tool',
    label: 'Which AI coding tool should I start with?',
    detail: 'A one-line answer, then the tradeoffs: cost, privacy, what it can change.',
    href: '/docs/tools',
  },
  {
    id: 'build-now',
    label: 'I want to build something now',
    detail: 'A tested tutorial, from a first page to a useful project.',
    href: '/docs/tutorials',
  },
  {
    id: 'cs-student',
    label: 'I am a first-year CS student',
    detail: 'The same five stages, fitted around your classes.',
    href: '/docs/start-here/paths/first-year-cs-student',
  },
  {
    id: 'working-developer',
    label: 'I already write software',
    detail: 'A shorter route that starts from work you already do.',
    href: '/docs/start-here/paths/working-developer',
  },
  // No "Show measured adoption first" door (removed 2026-09-23): it is a sort
  // order, not a situation, and the Landscape's "Widely used" button does it.
];

export function isAtlasMode(value: string | null | undefined): value is AtlasMode {
  return value === 'map' || value === 'directory';
}

/**
 * Read the atlas mode from a query string.
 *
 * `atlas=` is the canonical key. The old view parameters are legacy addresses
 * and open the mode they always meant: `?view=card` was the Directory, and
 * `?view=grid` (with or without `?tile=`, its size control) was the map.
 * Anything else, including an empty or stale value, is the Map, so existing
 * `/landscape` and `/landscape?q=` links keep their map. `atlas=start`, the
 * old third mode, is the Map too, with Featured on (featuredFromSearch).
 */
export function atlasModeFromSearch(search: string): AtlasMode {
  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search,
  );
  const atlas = params.get('atlas');
  if (isAtlasMode(atlas)) {
    return atlas;
  }
  // The old third mode: the Map (atlas= wins over a legacy view=).
  if (atlas === 'start') {
    return 'map';
  }
  if (params.get('view') === 'card') {
    return 'directory';
  }
  return 'map';
}

/**
 * Whether the Featured toggle is on in an address: `featured=1`, or the old
 * `atlas=start` (the "Start here" mode it replaced), which the page rewrites
 * to `featured=1` as a replace.
 */
export function featuredFromSearch(search: string): boolean {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return params.get('featured') === '1' || params.get('atlas') === 'start';
}

/** The legacy view parameters, which the page drops from the address once it
 * has read them — writing `atlas=` for the mode they named, as a replace. */
export const LEGACY_VIEW_PARAMS = ['view', 'tile'] as const;

const LANDSCAPE_QUERY_DEFAULTS = {
  q: '',
  pillar: 'all',
  group: 'all',
  cost: 'all',
  coverage: 'all',
  topic: 'all',
  level: 'all',
  scope: 'all',
  skill: 'all',
  lifecycle: 'all',
  deployment: 'all',
  inference: 'all',
  maker: 'all',
  adoption: 'all',
  featured: '',
  atlas: 'map',
  compare: '',
} as const;

export type LandscapeQueryState = {
  [K in keyof typeof LANDSCAPE_QUERY_DEFAULTS]: string;
};

/**
 * One URL writer for chosen filters and links that refine those filters.
 * A refinement must keep the reader's cost, topic, search and compare tray;
 * rebuilding just ?topic=&level= would silently discard their choices.
 * Unknown integration parameters survive, as they do in the history writer.
 */
export function landscapeSearchFor(
  search: string,
  state: LandscapeQueryState,
): string {
  const params = readSearchParams(search);
  params.delete('state');
  params.delete('card');
  for (const key of LEGACY_VIEW_PARAMS) params.delete(key);
  for (const key of Object.keys(LANDSCAPE_QUERY_DEFAULTS) as (keyof LandscapeQueryState)[]) {
    if (state[key] === LANDSCAPE_QUERY_DEFAULTS[key]) params.delete(key);
    else params.set(key, state[key]);
  }
  return params.toString();
}

/** What a /landscape address is read against: the values each control has,
 * the section its ?pillar= and ?group= name (readLandscapeSection), and the
 * rows ?compare= can name. The page passes its own, so this stays pure. */
export type LandscapeAddressVocabulary = {
  cost: readonly string[];
  topic: readonly string[];
  level: readonly string[];
  scope: readonly string[];
  skill: readonly string[];
  lifecycle: readonly string[];
  deployment: readonly string[];
  inference: readonly string[];
  maker: readonly string[];
  section: (pillar: string | null, group: string | null) => {pillar: string; group: string};
  /** Every row id the map draws. */
  rows: ReadonlySet<string>;
  /** Retired ids, each with the row that replaced it (data/retired-ids.json). */
  aliases: Readonly<Record<string, string>>;
};

/**
 * The state a /landscape address asks for, which the page sets on arrival and
 * on Back and Forward: a value no control has reads as that control's
 * default, and each legacy spelling as what it meant (?state=reviewed and
 * ?coverage=map-only, ?adoption=widely-used, ?view= and ?tile=, ?atlas=start).
 * `typed` is a search typed before the page hydrated, which wins over an
 * address that names none.
 *
 * The page records landscapeSearchFor(address, this) as the address it has
 * already written, so the write its state change sets off is a replace
 * (historyModeForChange). Until 2026-11-28 it recorded the address with only
 * the section, mode and Featured keys tidied, while the writer also dropped
 * ?state= and ?card=, renamed the legacy values, dropped values no control
 * has and deduplicated compare ids. Each such address then PUSHED a second
 * entry on arrival, and Back returned to the old address, which pushed again:
 * a reader who arrived by an old shared link could not leave with Back.
 */
export function landscapeStateFromSearch(
  search: string,
  vocabulary: LandscapeAddressVocabulary,
  typed = '',
): LandscapeQueryState & {atlas: AtlasMode} {
  const params = readSearchParams(search);
  const known = (key: string, allowed: readonly string[]) => {
    const value = params.get(key);
    return value && allowed.includes(value) ? value : 'all';
  };
  const section = vocabulary.section(params.get('pillar'), params.get('group'));
  const legacyState = params.get('state');
  const coverage = params.get('coverage') ?? (legacyState === 'reviewed' ? 'site-page' : legacyState);
  // The old measured-only ?adoption=widely-used is the "Widely used" shortcut.
  const adoption = params.get('adoption');
  return {
    q: typed.trim() ? typed : params.get('q') ?? '',
    pillar: section.pillar,
    group: section.group,
    cost: known('cost', vocabulary.cost),
    coverage:
      coverage === 'map-only'
        ? 'landscape-only'
        : coverage === 'site-page' || coverage === 'landscape-only'
          ? coverage
          : 'all',
    topic: known('topic', vocabulary.topic),
    level: known('level', vocabulary.level),
    scope: known('scope', vocabulary.scope),
    skill: known('skill', vocabulary.skill),
    lifecycle: known('lifecycle', vocabulary.lifecycle),
    deployment: known('deployment', vocabulary.deployment),
    inference: known('inference', vocabulary.inference),
    maker: known('maker', vocabulary.maker),
    adoption: adoption === 'widely-used' || adoption === 'shortlist' ? 'shortlist' : 'all',
    featured: featuredFromSearch(search) ? '1' : '',
    atlas: atlasModeFromSearch(search),
    compare: serializeCompareParam(resolveCompareIds(params.get('compare'), vocabulary.rows, vocabulary.aliases)),
  };
}

/**
 * How much each tile says, from the mode and what the filters left.
 *
 *   map     the ecosystem map: a logo and a name of at most two lines. No
 *           filter, or a broad one that still leaves most of the catalogue
 *           on screen.
 *   labels  a medium result set — a search of two characters or more, or
 *           a filter, that leaves 300 or fewer: the name in full and a
 *           one-line summary say what each ordinary tile is.
 *   rows    a very small result set, and Directory mode: one row per entry
 *           with its purpose and the facts that tell two entries apart.
 *
 * Pure, so scripts/test-atlas-navigator.mjs pins the thresholds. The page
 * holds back a change that typing caused until the typing pauses, so the
 * tiles do not change shape under a reader's keystrokes.
 */
export type MapDensity = 'map' | 'labels' | 'rows';
/** This many results or fewer read as a directory. */
export const DENSITY_ROWS_MAX = 12;
/** A filter or a search that leaves more than this stays a map. */
export const DENSITY_LABELS_MAX = 300;
/** A text query shorter than this (in characters, not UTF-16 units) does not
 * label the tiles on its own: it is a keystroke, not yet a search. */
export const DENSITY_QUERY_MIN = 2;

/**
 * CHANGED 2026-09-27 (judged): a text query used to label the tiles whatever
 * it left, so the first keystroke — "o", which matches all 3,713 entries —
 * turned the map into a 78,000px list of labelled tiles. A query now labels
 * only what a filter would: 300 results or fewer, and only once it is two
 * characters long. A one-character query that a non-text filter already
 * narrowed (`otherFilters`) keeps that filter's labels, so the keystroke does
 * not take them away either.
 */
export function mapDensityFor({
  mode,
  query,
  filterActive,
  shown,
  otherFilters = false,
}: {
  mode: AtlasMode;
  query: string;
  filterActive: boolean;
  shown: number;
  /** A filter other than the text query is on. */
  otherFilters?: boolean;
}): MapDensity {
  if (mode === 'directory') return 'rows';
  if (!filterActive) return 'map';
  if (shown <= DENSITY_ROWS_MAX) return 'rows';
  if (shown > DENSITY_LABELS_MAX) return 'map';
  const typed = [...query.trim()].length;
  if (typed > 0 && typed < DENSITY_QUERY_MIN && !otherFilters) return 'map';
  return 'labels';
}

/**
 * THE TILE FACE'S SHORT NAME, for names that lead with an institution word.
 *
 * A compact map tile prints two lines of about ten characters, and 94 class
 * materials on /landscape read only "University of…" there (judged
 * 2026-09-27): "University of Southampton Coding with AI" and "University of
 * Southampton AI Fundamentals" were the same tile. The leading word — and the
 * "of" / "de" after it — becomes "U.", so the institution's own name and then
 * the course code or title reach the face: "U. Southampton Coding with AI".
 *
 * The FACE only. The accessible name, the hover and focus reveal, labelled
 * tiles, Directory rows and the card all print the name in full; the page
 * keeps the full name in the document as the tile's name node.
 *
 * Returns null when the name does not start with such a word, or when too
 * little would be left to name anything.
 */
// Longest first: an alternation takes the first word that matches, and
// "Universita" would otherwise claim "Universitas", "Universidad" claim
// "Universidade".
const INSTITUTION_WORDS = [
  'university',
  'universidad',
  'universidade',
  'universität',
  'universitat',
  'universitatea',
  'université',
  'universite',
  'università',
  'universita',
  'universitas',
  'universiteit',
  'universitet',
  'universiti',
  'univerzita',
  'uniwersytet',
].sort((a, b) => b.length - a.length);
const INSTITUTION_LEAD = new RegExp(
  `^(?:the\\s+)?(?:${INSTITUTION_WORDS.join('|')})` +
    '(?:\\s+(?:of\\s+the|of|de\\s+la|de\\s+los|de\\s+las|del|de|della|degli|delle|dello|di|da|do|dos|das|du|des|zu)(?=\\s)|\\s+d[\'’](?=\\S))?' +
    '\\s*',
  'iu',
);

export function tileFaceName(name: string): string | null {
  const match = INSTITUTION_LEAD.exec(name);
  if (!match) return null;
  const rest = name.slice(match[0].length).trim();
  // "University" alone, or a word glued to it ("Universityland"), is left be.
  if ([...rest].length < 2 || !/\s|[’']$/u.test(match[0])) return null;
  // "University of" and nothing else: nothing to name.
  if (/^(?:of|de|del|di|da|do|du|des|zu)$/iu.test(rest)) return null;
  return `U. ${rest}`;
}

/**
 * The languages a Landscape tile's accessible name says (judged 2026-09-27).
 * It used to list the non-English ones alone — "Cursor, Freemium, Chinese
 * (Simplified), Japanese, Spanish, …" — which sounds as if Cursor exists only
 * in those, when the card says English too. English alone says nothing, as
 * before; other languages beside English are "also in …"; without English
 * they are "in …". Three names at most, then a count, in first-seen order and
 * one per base language, the words the other maps' labels use.
 */
export function languageLabelPhrase(
  codes: readonly string[] | null | undefined,
  englishName: (code: string) => string,
): string | null {
  const base = (code: string) => code.split('-')[0].toLowerCase();
  const seen = new Set<string>();
  const others: string[] = [];
  let english = false;
  for (const code of codes ?? []) {
    const key = base(code);
    if (key === 'en') {
      english = true;
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    others.push(code);
  }
  if (others.length === 0) return null;
  const names = others.slice(0, 3).map(englishName);
  const list =
    others.length > 3 ? `${names.join(', ')} and ${others.length - 3} more languages` : names.join(', ');
  return `${english ? 'also in' : 'in'} ${list}`;
}

export function contentStatusKind(external: boolean): ContentStatus {
  return external ? CONTENT_STATUS.directory : CONTENT_STATUS.guide;
}

/** The answer under "Our guide" (a filter, a chip, a compare row): whether
 * we have written a page about it. Never "verified": every row is checked at
 * its source, with or without a guide (renamed 2026-10-17 from "Explained
 * guide" / "Verified directory entry", which implied the opposite). */
export function contentStatusLabel(external: boolean): string {
  return external ? 'Not yet' : 'Yes';
}

export type StandardCardInput = {
  id: string;
  name: string;
  summary?: string | null;
  external: boolean;
  cost?: string | null;
  costNote?: string | null;
  lastChecked?: string | null;
  linksChecked?: string | null;
  level?: string | null;
  scope?: string | null;
  skills?: string[] | null;
  access?: {
    region?: string | null;
    account?: string | null;
    countries?: string[] | null;
  } | null;
  deployment?: string | null;
  inferenceLocation?: string | null;
  languageCodes?: string[] | null;
};

export type StandardCard = {
  id: string;
  name: string;
  purpose: string;
  audience: string;
  cost: string;
  deviceAccess: string;
  verifiedOn: string;
  contentStatus: ContentStatus;
  contentStatusLabel: string;
};

// What a compare cell says when the record has no value: the words the shelf
// pages' compare table uses. Never "none" — no value is not a "no".
const NOT_RECORDED = 'Not recorded';
const PURPOSE_MISSING = NOT_RECORDED;
export const AUDIENCE_MISSING = NOT_RECORDED;
const DEVICE_MISSING = NOT_RECORDED;
const VERIFIED_MISSING = NOT_RECORDED;

function dateLike(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : value || null;
}

/**
 * The exact countries a provider names, as the card's Access line and the
 * compare table say them: "Countries: Kenya, Nigeria", or a count past six.
 * "Countries or territories", because the lists hold Hong Kong, Puerto Rico
 * and Réunion. Never "open to you": a reader checks who can apply on the
 * provider's own page.
 */
export function exactCountriesText(countries: readonly string[]): string {
  return countries.length <= 6
    ? `Countries: ${countries.join(', ')}`
    : `${countries.length} countries or territories, listed by the provider`;
}

export function audienceLine(item: StandardCardInput): string {
  const parts: string[] = [];
  if (item.level) {
    parts.push(LEVEL_TEXT[item.level] ?? item.level);
  }
  if (item.scope) {
    parts.push(SCOPE_TEXT[item.scope] ?? item.scope);
  }
  const skills = (item.skills ?? []).map((key) => SKILL_LABELS[key] ?? key);
  if (skills.length > 0) {
    parts.push(skills.join(', '));
  }
  return parts.join(' · ') || AUDIENCE_MISSING;
}

export function deviceAccessLine(
  item: StandardCardInput,
  /** A language's name for its code; the page passes the cards' own. */
  languageName: (code: string) => string = (code) => code,
): string {
  const parts: string[] = [];
  if (item.deployment) {
    parts.push(DEPLOYMENT_TEXT[item.deployment] ?? item.deployment);
  }
  if (item.inferenceLocation && item.inferenceLocation !== 'n/a') {
    parts.push(INFERENCE_TEXT[item.inferenceLocation] ?? item.inferenceLocation);
  }
  if (item.access?.account) {
    parts.push(ACCOUNT_TEXT[item.access.account] ?? item.access.account);
  }
  if (item.access?.region) {
    parts.push(item.access.region);
  }
  const countries = item.access?.countries ?? [];
  if (countries.length > 0) {
    parts.push(exactCountriesText(countries));
  }
  if ((item.languageCodes ?? []).length > 0) {
    parts.push(`Languages: ${(item.languageCodes ?? []).map(languageName).join(', ')}`);
  }
  return parts.join(' · ') || DEVICE_MISSING;
}

/** Where it runs — deployment and inference only — for the Landscape card,
 * which prints account, region, eligibility and language on lines of their
 * own. Empty when neither is recorded. */
export function deviceLine(item: StandardCardInput): string {
  const parts: string[] = [];
  if (item.deployment) {
    parts.push(DEPLOYMENT_TEXT[item.deployment] ?? item.deployment);
  }
  if (item.inferenceLocation && item.inferenceLocation !== 'n/a') {
    parts.push(INFERENCE_TEXT[item.inferenceLocation] ?? item.inferenceLocation);
  }
  return parts.join(' · ');
}

export function costLine(item: StandardCardInput): string {
  const label = item.cost ? (COST_TEXT[item.cost] ?? item.cost) : COST_TEXT.unknown;
  return item.costNote ? `${label} — ${item.costNote}` : label;
}

export function verifiedOnLine(item: StandardCardInput): string {
  return (
    dateLike(item.lastChecked) ?? dateLike(item.linksChecked) ?? VERIFIED_MISSING
  );
}

/** Build the six-field card every atlas surface is supposed to show. */
export function buildStandardCard(
  item: StandardCardInput,
  languageName?: (code: string) => string,
): StandardCard {
  const external = Boolean(item.external);
  return {
    id: item.id,
    name: item.name,
    purpose: item.summary?.trim() || PURPOSE_MISSING,
    audience: audienceLine(item),
    cost: costLine(item),
    deviceAccess: deviceAccessLine(item, languageName),
    verifiedOn: verifiedOnLine(item),
    contentStatus: contentStatusKind(external),
    contentStatusLabel: contentStatusLabel(external),
  };
}

/**
 * Add or remove an id. A fifth add is ignored so the tray cannot grow past
 * four; removing always works. Order is selection order, never a rank.
 */
export function toggleCompareSelection(
  ids: readonly string[],
  id: string,
  max = COMPARE_MAX,
): string[] {
  if (!id) {
    return [...ids];
  }
  if (ids.includes(id)) {
    return ids.filter((entry) => entry !== id);
  }
  if (ids.length >= max) {
    return [...ids];
  }
  return [...ids, id];
}

export function canOpenCompare(
  ids: readonly string[],
  min = COMPARE_MIN,
  max = COMPARE_MAX,
): boolean {
  return ids.length >= min && ids.length <= max;
}

export function parseCompareParam(raw: string | null | undefined): string[] {
  if (!raw) {
    return [];
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const part of raw.split(',')) {
    const id = part.trim();
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    ids.push(id);
    if (ids.length >= COMPARE_MAX) {
      break;
    }
  }
  return ids;
}

export function serializeCompareParam(ids: readonly string[]): string {
  return parseCompareParam(ids.join(',')).join(',');
}

/**
 * The ids a ?compare= address puts in the tray: a retired id forwarded to the
 * row that replaced it (as the #landscape-entry- handler forwards one), an id
 * the map does not draw dropped, then deduplicated and capped like any
 * selection. The tray lists only rows it can draw, and an id it cannot draw
 * counted toward "N selected", the cap of four and the Compare button while
 * the reader had no way to remove it but "Clear selection".
 */
export function resolveCompareIds(
  raw: string | null | undefined,
  rows: ReadonlySet<string>,
  aliases: Readonly<Record<string, string>> = {},
): string[] {
  const ids = (raw ?? '')
    .split(',')
    .map((part) => part.trim())
    .map((id) => (!rows.has(id) && Object.hasOwn(aliases, id) ? aliases[id] : id))
    .filter((id) => rows.has(id));
  return parseCompareParam(ids.join(','));
}

export const COMPARE_FIELDS = [
  {key: 'purpose', label: 'Purpose'},
  {key: 'audience', label: 'Who it suits'},
  {key: 'cost', label: 'Cost'},
  {key: 'deviceAccess', label: 'Access'},
  {key: 'verifiedOn', label: 'Last checked'},
  {key: 'contentStatusLabel', label: 'Our guide'},
] as const;

export type CompareFieldKey = (typeof COMPARE_FIELDS)[number]['key'];

export type CompareFieldRow = {
  key: CompareFieldKey;
  label: string;
  values: string[];
};

/** Side-by-side rows in selection order. Not a score. */
export function compareFieldRows(cards: StandardCard[]): CompareFieldRow[] {
  return COMPARE_FIELDS.map((field) => ({
    key: field.key,
    label: field.label,
    values: cards.map((card) => card[field.key]),
  }));
}

