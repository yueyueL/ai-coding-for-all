/**
 * The Language Navigator's language homes: the rules the page renders by,
 * pure so scripts/test-language-navigator.mjs can run them in Node.
 *
 * Discovery round, 2026-10-30 (audits/evidence/discovery-2026-10-30/DESIGN.md,
 * "Language Navigator"). A chosen language is a small home — its own name,
 * one coverage sentence, what exists by kind of help, where to begin, then
 * each kind — instead of a filtered list. Every word a rule here produces is
 * a count or a record's own field; the shared kind map and the "made in"
 * rule live in plugins/lib/language-homes.js, so the build's counts and the
 * page's sections cannot disagree.
 */
import type {MaterialEntry} from '../data/materials.tsx';
import {compareNamesForRender} from './landscapeFilter.ts';
import {languagePicks} from '../data/recommendations.ts';
import {isAssistiveInputRoute} from '../../plugins/lib/navigator-need.js';
import {
  FEW_LISTINGS,
  KIND_KEYS,
  THIN_EMPTY_KINDS,
  isEdition,
  isMadeIn,
  kindKeyOf,
} from '../../plugins/lib/language-homes.js';
import {readAllowedQueryValue} from '../data/navigatorUrlState.ts';

export {FEW_LISTINGS, KIND_KEYS, THIN_EMPTY_KINDS, isEdition, isMadeIn, kindKeyOf};

export type KindKey =
  | 'course'
  | 'platform'
  | 'university'
  | 'watch'
  | 'read'
  | 'lookup'
  | 'practise'
  | 'ask'
  | 'programme';

/** One language's counts, as plugins/language-homes.js writes them. */
export type LanguageCounts = {
  total: number;
  /** Made in the language: listed first, in at most three languages. */
  made: number;
  /** Everything else in it: a translation, a dub, one of many languages. */
  editions: number;
  machine: number;
  school: number;
  /** [made, other] per kind of help. */
  kinds: Record<KindKey, [number, number]>;
};

export type HomePerson = {
  id: string;
  name: string;
  role: string;
  personType: string;
  primaryPlatform: string;
  avatar?: string;
  startFor?: string[];
  startWhy?: string;
};

export type PeopleGroup = {total: number; educators: number; list: HomePerson[]};

export type HomesData = {
  languages: Record<string, LanguageCounts>;
  school: string[];
  machine: string[];
  people: Record<string, PeopleGroup>;
  english: MaterialEntry[];
};

// ------------------------------------------------------------------ atlas

/** Coverage tiers for the atlas, the Wikipedia portal's model: the heading
 * says how much to expect before a reader opens a language. */
export const TIERS: ReadonlyArray<{key: '100' | '25' | '8' | '1'; min: number; max: number}> = [
  {key: '100', min: 100, max: Infinity},
  {key: '25', min: 25, max: 99},
  {key: '8', min: FEW_LISTINGS, max: 24},
  {key: '1', min: 1, max: FEW_LISTINGS - 1},
];

export function tierOf(count: number): (typeof TIERS)[number]['key'] | null {
  return TIERS.find((tier) => count >= tier.min && count <= tier.max)?.key ?? null;
}

/** Codes with listings, in the select's and the People page's order: by
 * English name, with the render-safe comparator (no ICU). */
export function sortCodes(codes: Iterable<string>, labelFor: (code: string) => string): string[] {
  return [...codes].sort((a, b) => compareNamesForRender(labelFor(a), labelFor(b)));
}

/** The find box: a code, English name or own name containing the query. */
export function findLanguages(
  query: string,
  codes: readonly string[],
  names: (code: string) => readonly string[],
): string[] {
  const q = foldLatin(query.trim());
  if (!q) return [...codes];
  return codes.filter((code) => [code, ...names(code)].some((name) => foldLatin(name).includes(q)));
}

/** Lower case, without the accents of Latin letters: a phone keyboard types
 * "espanol" and "francais", and the finder answered "No language we know
 * matches" (review 2026-11-19). Only the combining marks of Latin script go
 * (U+0300 to U+036F): a mark in another script is part of the letter. */
export function foldLatin(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * The browser's preferred languages, mapped to a code this page knows —
 * after hydration only, as a suggestion (never a redirect, never in the
 * server HTML). English is skipped: this page is for other languages.
 * Chinese picks its script from the region (TW/HK/MO → Traditional) and
 * Portuguese its variety (PT → Portugal, otherwise Brazil), because the
 * listings are kept apart that way.
 */
export function browserSuggestion(
  tags: readonly string[],
  codes: readonly string[],
  knownCodes: readonly string[],
): string | null {
  const lower = new Map(codes.map((code) => [code.toLowerCase(), code]));
  const known = new Set(knownCodes);
  for (const tag of tags) {
    if (!tag || /^en(-|$)/i.test(tag)) continue;
    const exact = lower.get(tag.toLowerCase());
    if (exact) return exact;
    const base = tag.split('-')[0].toLowerCase();
    if (base === 'zh') return /-(TW|HK|MO|Hant)\b/i.test(tag) ? 'zh-Hant' : 'zh-Hans';
    if (base === 'pt') return /-PT\b/i.test(tag) ? 'pt-PT' : 'pt-BR';
    const loose = lower.get(base);
    if (loose) return loose;
    if (known.has(base)) return base;
  }
  return null;
}

// ------------------------------------------------------------ the home

export type Coverage = 'full' | 'thin' | 'none';

export function emptyKinds(counts: LanguageCounts | undefined): KindKey[] {
  return (KIND_KEYS as KindKey[]).filter((key) => {
    const [made, other] = counts?.kinds[key] ?? [0, 0];
    return made + other === 0;
  });
}

/** A full home (each kind its own section), the thin route (everything in one
 * list, then a way to keep going), or nothing verified yet. */
export function coverageOf(counts: LanguageCounts | undefined): Coverage {
  if (!counts || counts.total === 0) return 'none';
  if (counts.total < FEW_LISTINGS || emptyKinds(counts).length >= THIN_EMPTY_KINDS) return 'thin';
  return 'full';
}

/** The one coverage sentence, as a template id and its numbers. The page
 * owns the words (Translate); this decides which sentence applies. */
export type CoverageLine =
  | {kind: 'none'}
  | {kind: 'allMade'; total: number}
  | {kind: 'split'; made: number; editions: number; machine: number}
  | {kind: 'allEditions'; total: number; machine: number};

export function coverageLine(counts: LanguageCounts | undefined): CoverageLine {
  if (!counts || counts.total === 0) return {kind: 'none'};
  if (counts.editions === 0) return {kind: 'allMade', total: counts.total};
  if (counts.made === 0) return {kind: 'allEditions', total: counts.total, machine: counts.machine};
  return {kind: 'split', made: counts.made, editions: counts.editions, machine: counts.machine};
}

/** "3 of the 4 are for school classrooms": said only when at least half are. */
export function schoolShare(counts: LanguageCounts | undefined): number | null {
  if (!counts || counts.school === 0) return null;
  return counts.school * 2 >= counts.total ? counts.school : null;
}

/** The rows of a language grouped by kind, each kind in the stated order of
 * `ranked` (rankLanguageMatches). */
export function byKind(ranked: readonly MaterialEntry[]): Map<KindKey, MaterialEntry[]> {
  const map = new Map<KindKey, MaterialEntry[]>((KIND_KEYS as KindKey[]).map((key) => [key, []]));
  for (const entry of ranked) {
    const key = kindKeyOf(entry) as KindKey | null;
    if (key) map.get(key)!.push(entry);
  }
  return map;
}

/**
 * WHERE TO BEGIN, from records only (DESIGN.md, Language Navigator 4):
 *   1. up to two Featured rows MADE in the language (languagePicks);
 *   2. up to two People-map starting points (`startFor`) who publish in it,
 *      topped up with teachers who do (`personType: educator`) so a language
 *      whose only teaching in it is people — Kiswahili — leads with them;
 *   3. unless a pick is already a course, the first course in the stated
 *      order, labelled as an order ("chosen by level, cost and language, not
 *      by quality"), never one made for one way of working.
 * People are ordered by the build (plugins/lib/language-homes.js
 * comparePeople): editorial fields, then name, never reach.
 */
export type Starts = {picks: MaterialEntry[]; people: HomePerson[]; course: MaterialEntry | null};

export function startsFor(
  ranked: readonly MaterialEntry[],
  code: string,
  people: readonly HomePerson[],
): Starts {
  const picks = languagePicks(ranked, code).slice(0, 2);
  const starters = people.filter((person) => person.startFor?.length).slice(0, 2);
  const taken = new Set(starters.map((person) => person.id));
  const teachers = people
    .filter((person) => person.personType === 'educator' && !taken.has(person.id))
    .slice(0, Math.max(0, 2 - starters.length));
  const pickedCourse = picks.some((entry) => kindKeyOf(entry) === 'course');
  const shown = new Set(picks.map((entry) => entry.permalink));
  const course = pickedCourse
    ? null
    : (ranked.find(
        (entry) => kindKeyOf(entry) === 'course' && !shown.has(entry.permalink) && !isAssistiveInputRoute(entry),
      ) ?? null);
  return {picks, people: [...starters, ...teachers], course};
}

/** The first rows a kind shows in full: two by the stated order, skipping the
 * starts already shown above and anything made for one way of working (that
 * stays in the names below). */
export function kindTop(
  rows: readonly MaterialEntry[],
  shown: ReadonlySet<string>,
  count = 2,
): {top: MaterialEntry[]; more: MaterialEntry[]} {
  const rest = rows.filter((entry) => !shown.has(entry.permalink));
  const top = rest.filter((entry) => !isAssistiveInputRoute(entry)).slice(0, count);
  const topLinks = new Set(top.map((entry) => entry.permalink));
  return {top, more: rest.filter((entry) => !topLinks.has(entry.permalink))};
}

// --------------------------------------------------------- a row's facts

/**
 * The language fact a row prints, from its record alone:
 *   - a language note that says more than a list of names is the record's
 *     caveat, printed in full ("English; every lecture is also dubbed into
 *     Spanish and Portuguese with AI…; notes and problem sets are English");
 *   - otherwise the other languages it is in: "Spanish only", "Also in
 *     English", "Also in English and Portuguese", up to five names;
 *   - six or more: "One of 53 languages", the list itself one fold away;
 * and "machine-translated" whenever the record says so.
 */
export type LanguageFact =
  | {kind: 'note'; text: string; machine: boolean}
  | {kind: 'only'; language: string; machine: boolean}
  | {kind: 'also'; languages: string[]; machine: boolean}
  | {kind: 'many'; count: number; list: string; machine: boolean};

const MAX_NAMED = 5;

/** Does the note say only which languages, and nothing else? */
export function noteIsNamesOnly(note: string, knownNames: ReadonlySet<string>): boolean {
  return note
    .split(/,|;|\s+and\s+|\s*\+\s*/)
    .map((part) => part.trim().replace(/^and\s+/i, '').replace(/[.\s]+$/, '').toLowerCase())
    .filter(Boolean)
    .every((part) => knownNames.has(part));
}

export function languageFact(
  entry: MaterialEntry,
  code: string,
  labelFor: (code: string) => string,
  knownNames: ReadonlySet<string>,
  machine: ReadonlySet<string>,
): LanguageFact {
  const isMachine = machine.has(entry.permalink);
  const note = entry.language?.trim() ?? '';
  if (note && !noteIsNamesOnly(note, knownNames)) return {kind: 'note', text: note, machine: isMachine};
  const others = entry.languages.filter((other) => other !== code);
  if (others.length === 0) return {kind: 'only', language: labelFor(code), machine: isMachine};
  if (others.length <= MAX_NAMED) return {kind: 'also', languages: others.map(labelFor), machine: isMachine};
  return {
    kind: 'many',
    count: entry.languages.length,
    list: note || entry.languages.map(labelFor).join(', '),
    machine: isMachine,
  };
}

/** "English", "English and Portuguese", "English, French and German". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// ------------------------------------------------------- keep going in

/** `?also=<code>`: another language the reader says they read, for the thin
 * route's "Keep going in". English when absent, unknown, or the language
 * already chosen. */
export function readAlso(search: string, language: string, codes: readonly string[]): string {
  const value = readAllowedQueryValue(search, 'also', ['en', ...codes]);
  return value && value !== language ? value : 'en';
}

/** The request a reader can give any AI chat tool. Help with a lesson, not a
 * verified translation — the page says so beside it. */
export function helpRequest(languageName: string): string {
  return `Explain this step in ${languageName}, in simple words. Keep code, commands and error messages unchanged. Give me one small thing to try and tell me how to check the result.`;
}
