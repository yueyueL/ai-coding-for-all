/**
 * A program's eligibility, split into what a tool page shows on its
 * "Who can apply" line and what waits in the program's fold. Plain functions,
 * so scripts/test-tool-experience.mjs tests them directly.
 *
 * The sentence splitter and "Who can use it" (toolLimits) live in
 * plugins/lib/tool-limits.js (CommonJS, no imports), so the organization
 * pages and the Compare table compute the same lines at build as the tool
 * header does here (craft refinement, 2026-10-27). Re-exported unchanged.
 */
import {eligibilitySentences, toolLimits, ageLimits, AGE_LIMIT, COUNTRY_LIMIT, USE_LIMIT} from '../../../plugins/lib/tool-limits.js';

export {eligibilitySentences, toolLimits, ageLimits, AGE_LIMIT, COUNTRY_LIMIT, USE_LIMIT};

/**
 * A later sentence that states an age or an exclusive limit (round 3 review,
 * fix 1). The owner named "age, students only, one country" as what must be
 * visible outside a fold; the first sentence names the country or the group
 * in nearly every record, but three of 35 programs put the age or the "only"
 * after it ("You must be at least 13…", "…Google AI Pro require 18+",
 * "…only valid for users on the free plan"), and a few put the exclusion
 * there ("Students cannot apply.", "Not for students.").
 */
export const LIMIT_SENTENCE = /\bat least \d|\d\s*\+|\b\d+ or older\b|\bunder \d|\bminimum age\b|\bonly\b|\bcannot apply\b|\bnot for\b|\bexcluded\b/i;

/** Sentences by index, verbatim, with " … " where the record's own order
 * skips one. */
function joinSentences(all: string[], indexes: number[]): string {
  return indexes.map((index, k) => (k === 0 ? '' : index === indexes[k - 1]! + 1 ? ' ' : ' … ') + all[index]).join('');
}

export interface ToolLimit {
  kind: 'region' | 'terms';
  text: string;
}

/**
 * What the "Who can apply" line shows: the first sentence, plus the first
 * later sentence that states a limit, both verbatim and in the record's
 * order. `more` says the record goes on after the last shown sentence (the
 * line ends with " …"); `rest` is every sentence not shown, for the fold.
 */
export function splitEligibility(text: string): {head: string; rest: string; more: boolean} {
  const all = eligibilitySentences(text);
  if (!all.length) return {head: '', rest: '', more: false};
  const limit = all.findIndex((sentence, index) => index > 0 && LIMIT_SENTENCE.test(sentence));
  const shown = limit > 0 ? [0, limit] : [0];
  const hidden = all.map((_, index) => index).filter((index) => !shown.includes(index));
  return {head: joinSentences(all, shown), rest: joinSentences(all, hidden), more: hidden.some((index) => index > shown.at(-1)!)};
}
