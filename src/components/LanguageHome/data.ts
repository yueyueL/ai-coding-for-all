/**
 * The Language Navigator's data, read once: the navigator rows (630, the
 * page has always loaded them), the language homes the build projected
 * (plugins/language-homes.js: counts by kind, the made-in split, school and
 * machine-translation flags, six people per language, the English route),
 * the Learning map's own per-language counts, and the label files. Nothing
 * here sorts with ICU (compareNamesForRender), so the server render and the
 * browser agree.
 */
import rawEntries from '@generated/materials-index/default/language-navigator-entries.json';
import rawHomes from '@generated/language-homes/default/language-homes.json';
import rawLearningCounts from '@generated/materials-index/default/learning-language-counts.json';
import rawLabels from '@site/src/data/languageLabels.json';
import rawEndonyms from '@site/src/data/languageEndonyms.json';
import type {MaterialEntry} from '@site/src/data/materials';
import {rankLanguageMatches} from '@site/src/data/recommendations';
import {languageGroupKey} from '@site/src/lib/learningFilter';
import {
  sortCodes,
  type HomePerson,
  type HomesData,
  type LanguageCounts,
  type PeopleGroup,
} from '@site/src/lib/languageHome';

export const ENTRIES = rawEntries as MaterialEntry[];
export const HOMES = rawHomes as unknown as HomesData;
export const LABELS = rawLabels as Record<string, string>;
export const ENDONYMS = rawEndonyms as Record<string, string>;
const LEARNING_COUNTS = rawLearningCounts as Record<string, number>;

export function labelFor(code: string): string {
  return LABELS[code] ?? code;
}
/** The language's own name, or its English name when we have no other. */
export function endonymFor(code: string): string {
  return ENDONYMS[code] ?? labelFor(code);
}

/** Every language a row is in, by English name. */
export const CODES = sortCodes(Object.keys(HOMES.languages), labelFor);
export const KNOWN_CODES = Object.keys(LABELS);
export const MULTILINGUAL_TOTAL = ENTRIES.filter((entry) => entry.languages.some((code) => code !== 'en')).length;

export const KNOWN_NAMES = new Set(
  [...Object.values(LABELS), ...Object.values(ENDONYMS)].map((name) => name.toLowerCase()),
);
export const MACHINE = new Set(HOMES.machine);
export const SCHOOL = new Set(HOMES.school);

const EMPTY_KINDS = {
  course: [0, 0],
  platform: [0, 0],
  university: [0, 0],
  watch: [0, 0],
  read: [0, 0],
  lookup: [0, 0],
  practise: [0, 0],
  ask: [0, 0],
  programme: [0, 0],
} as LanguageCounts['kinds'];

export function countsFor(code: string): LanguageCounts {
  return HOMES.languages[code] ?? {total: 0, made: 0, editions: 0, machine: 0, school: 0, kinds: EMPTY_KINDS};
}

/** People group languages as the People map does (pt-BR and pt-PT under
 * Portuguese): the key, its group and the name to say it with. */
export function peopleFor(code: string): PeopleGroup & {key: string} {
  const key = languageGroupKey(code);
  return {key, ...(HOMES.people[key] ?? {total: 0, educators: 0, list: [] as HomePerson[]})};
}

/** The Learning map's own count for the hand-off (/learning?language=<key>). */
export function learningFor(code: string): {key: string; count: number} {
  const key = languageGroupKey(code);
  return {key, count: LEARNING_COUNTS[key] ?? 0};
}

const rankedCache = new Map<string, MaterialEntry[]>();
/** A language's rows in the stated order (rankLanguageMatches). */
export function rankedFor(code: string): MaterialEntry[] {
  let ranked = rankedCache.get(code);
  if (!ranked) {
    ranked = rankLanguageMatches(
      ENTRIES.filter((entry) => entry.languages.includes(code)),
      code,
    );
    rankedCache.set(code, ranked);
  }
  return ranked;
}

/** The editors' newcomer picks made in English, in the stated order. */
export const ENGLISH_PICKS = rankLanguageMatches(HOMES.english, '');

export function count(value: number): string {
  return value.toLocaleString('en-US');
}

/** A language in a select: "Español · Spanish (144)". */
export function optionName(code: string): string {
  const own = endonymFor(code);
  const english = labelFor(code);
  return `${own !== english ? `${own} · ${english}` : english} (${count(countsFor(code).total)})`;
}
