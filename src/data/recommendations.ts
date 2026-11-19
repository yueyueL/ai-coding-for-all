import type {MaterialEntry} from './materials';
import {compareNamesForRender} from '../lib/landscapeFilter.ts';
// Made for one way of working: never the one start for everyone
// (plugins/lib/navigator-need.js, shared with the Opportunity Navigator).
import {isAssistiveInputRoute} from '../../plugins/lib/navigator-need.js';

const LEVEL_RANK: Record<string, number> = {
  newcomer: 0,
  intermediate: 1,
  advanced: 2,
};

const COST_RANK: Record<string, number> = {
  free: 0,
  'free-tier': 1,
  freemium: 2,
  student: 3,
  paid: 4,
};

const FORMAT_RANK: Record<string, number> = {
  interactive: 0,
  mixed: 1,
  video: 2,
  reading: 3,
};

function rank(value: string | null, ranks: Record<string, number>): number {
  return value === null ? 99 : (ranks[value] ?? 98);
}

function compareNumbers(...differences: number[]): number {
  return differences.find((difference) => difference !== 0) ?? 0;
}

/**
 * Sort verified language matches by observable starting friction. This is not
 * a teaching-quality score: the index has evidence for level, cost, and
 * learning format, but not comparable completion or outcome data.
 *
 * Two orderings were wrong until 2026-09-23 and are fixed here, not by a new
 * field. Learning material now comes before programmes: section was the LAST
 * key, so eligibility-gated opportunities (a course for unemployed adults, a
 * training for Paraguayan public servants) filled "primary options" for
 * Spanish and a public-service catalogue was the Portuguese "start here".
 * And material written in the language comes before a translation into fifty:
 * the Japanese, Korean, Arabic, French and Traditional Chinese "start here" was
 * one English curriculum machine-translated into 50+ languages, while native
 * newcomer courses for each sat below it. Only a translation into more than
 * three languages is set back, so a genuinely bilingual or trilingual resource
 * stays level with a single-language one (the first version counted 1 < 2 < 3
 * and dropped freeCodeCamp's Spanish curriculum to sixth). Among equals, a
 * course comes before loose lecture material: eight tied Japanese slide decks
 * were otherwise ordered by name.
 *
 * Written in the language, before the "> 3" key, is the test languagePicks
 * uses: the language is the first the record lists, its original (round 4,
 * 2026-10-27). Without it Harvard CS50x ("English; every lecture is also
 * dubbed into Spanish and Portuguese with AI…; notes and problem sets are
 * English", [en, es, pt]) was the one Portuguese start and sat above two
 * courses made in Spanish, under a note that says "written in your
 * language". freeCodeCamp's Spanish, Portuguese and Chinese curriculum lists
 * es first, so it stays first in Spanish. With no language (`''`) the key
 * is level for every row.
 */
const COURSE_GROUPS = new Set(['courses-you-can-finish', 'courses']);
export function compareLanguageRecommendations(
  a: MaterialEntry,
  b: MaterialEntry,
  language = '',
): number {
  const translated = (entry: MaterialEntry) => Number(language !== '' && entry.languages[0] !== language);
  return (
    compareNumbers(
      Number(a.section !== 'learn') - Number(b.section !== 'learn'),
      rank(a.level, LEVEL_RANK) - rank(b.level, LEVEL_RANK),
      rank(a.cost, COST_RANK) - rank(b.cost, COST_RANK),
      translated(a) - translated(b),
      Number(a.languages.length > 3) - Number(b.languages.length > 3),
      Number(!COURSE_GROUPS.has(a.group ?? '')) - Number(!COURSE_GROUPS.has(b.group ?? '')),
      rank(a.format, FORMAT_RANK) - rank(b.format, FORMAT_RANK),
    ) || compareNamesForRender(a.title, b.title)
  );
}

export function rankLanguageMatches(
  entries: MaterialEntry[],
  language = '',
): MaterialEntry[] {
  return [...entries].sort((a, b) => compareLanguageRecommendations(a, b, language));
}

/**
 * WHERE TO START IN A LANGUAGE (round 3, 2026-10-27; editorial review E2).
 *
 * The Language Navigator's start was the first row of the order above,
 * labelled "Easiest to start", and it ignored the seven Featured rows made
 * for readers of one language: MoureDev was 51st of 144 in Spanish, OKKY 84th
 * in Korean, and the Japanese start for everyone was a data-science course for
 * screen-reader users. Now it leads with the Featured rows for a newcomer in
 * the chosen language, and only where there is none with the order, labelled
 * as an order.
 *
 * A pick qualifies when it is a Featured row (landmark + "Recommended for"),
 * at newcomer level, made for no one way of working (isAssistiveInputRoute),
 * and MADE in the language: the language is the first the record lists, its
 * original. A translation or a dub is not enough: an editor picked MDN for
 * checking what an AI told you, not for readers of Japanese, and Harvard
 * CS50x ("English; every lecture is also dubbed into Spanish and Portuguese
 * with AI…; notes and problem sets are English") for its graded problem
 * sets, which are in English (round 3 critique, fix 6: the first rule, "one
 * of at most three languages", made CS50x a Spanish start, and not a pt-BR
 * one only because its code is `pt`). On 2026-10-27 every one of the 23 picks
 * in the Language Navigator lists its original language first; one that did
 * not would simply not be suggested for that language. Of two picks, the one
 * in fewer languages comes first (one made only in that language before one
 * also translated); otherwise in the order above.
 */
export function languagePicks(ranked: readonly MaterialEntry[], language: string): MaterialEntry[] {
  return ranked
    .filter(
      (entry) =>
        Boolean(entry.landmark && entry.recommendedFor) &&
        entry.level === 'newcomer' &&
        entry.languages[0] === language &&
        !isAssistiveInputRoute(entry),
    )
    .map((entry, index) => ({entry, index}))
    .sort((a, b) => a.entry.languages.length - b.entry.languages.length || a.index - b.index)
    .map(({entry}) => entry);
}

/** The first row of the stated order that is not made for one way of
 * working: the start shown, labelled as an order, when no pick qualifies. */
export function firstInStatedOrder(ranked: readonly MaterialEntry[]): MaterialEntry | null {
  return ranked.find((entry) => !isAssistiveInputRoute(entry)) ?? null;
}

/**
 * The next `count` rows of the stated order after the starts shown, none
 * made for one way of working (they stay in the full list below): the rows
 * the Language Navigator shows under "First in our stated order" when our
 * Featured rows lead, or "Next in our stated order" when the order does
 * (round 3 critique, fix 5: in Japanese its first row was the data-science
 * course for screen-reader users the start had just been kept from).
 */
export function inStatedOrder(
  ranked: readonly MaterialEntry[],
  shown: readonly MaterialEntry[],
  count: number,
): MaterialEntry[] {
  const skip = new Set(shown.map((entry) => entry.permalink));
  return ranked.filter((entry) => !skip.has(entry.permalink) && !isAssistiveInputRoute(entry)).slice(0, count);
}
