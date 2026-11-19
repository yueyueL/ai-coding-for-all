/**
 * "Who can apply" on a course or opportunity entry (round 2, 2026-10-27).
 *
 * The whole-site review found the limit a reader decides on buried in the
 * third block of the old fact box: the Student Developer Pack's "You must be
 * at least 13 and enrolled…" sat mid-paragraph under "How to get it", and
 * LFX Mentorship's "(18+; local work authorization required)" was the last
 * line of the box (SITE-REVIEW.md items 4 and 5). The owner: "keep important
 * regional or eligibility restrictions immediately discoverable".
 *
 * So the entry header sets them as one decision block under the facts, in
 * the record's own words — the sibling of the tool header's "Who can use
 * it", and the wording Closing soon and the Navigator already use ("Who can
 * apply", "Who and where"):
 *
 *   who     the groups the record names (`access_audience`), in the
 *           Navigator's short words; "anyone, no status needed" only when
 *           nothing else is said (never beside a sentence: Closing soon's
 *           rule, where it read as a contradiction);
 *   terms   each `access` sentence that states an age, a country or a use
 *           limit (plugins/lib/tool-limits.js decides which, for tools and
 *           entries alike);
 *   where   `access_region`, verbatim — on an opportunity always (it is the
 *           "where" of who and where, and "Global" answers "can I, from
 *           here?"); on a course whenever it says anything but "Global" or
 *           "Worldwide" (refinement, critique fix 1: "Malaysia (citizens)",
 *           "Thai national ID" and "a Pakistani +92 mobile number" are
 *           limits a reader decides on, and the tool regexes, written for
 *           "supported countries" and "sanctions", missed all seven).
 *
 * NOTHING IS PRINTED TWICE. A terms sentence moves out of "How to get it"
 * into the block, whole — the record's words in the record's order, minus
 * the sentences now above them — so the reader meets each sentence once
 * (docs-pages.spec: the access paragraph is printed exactly once). A
 * sentence longer than LONG is not moved: the block quotes the clause that
 * states the limit, with "…", as the tool header does, and the full sentence
 * stays where it was. The region moves too: "Where" leaves the details when
 * the block prints it.
 *
 * Pure, so the server and the first client render agree and
 * scripts/test-entry-who.mjs can test it.
 */
import {eligibilitySentences, toolLimits, AGE_LIMIT, COUNTRY_LIMIT, USE_LIMIT} from '../../../plugins/lib/tool-limits.js';
import {AUDIENCE_SHORT_WORDS} from '../../../plugins/lib/audience.js';

export type WhoRow = {kind: 'who' | 'terms' | 'where'; text: string};

export interface EntryWho {
  /** "Who and where" or "Who can apply" (an opportunity, as Closing soon
   * labels it), or "Who can use it" (anything else, as the tool header). */
  title: string;
  rows: WhoRow[];
  /** The `access` text without the sentences the block now holds; null when
   * nothing is left, undefined when there was no `access`. */
  access: string | null | undefined;
  /** Whether the block prints the region (so the details leave it out). */
  regionShown: boolean;
}

/** A sentence longer than this is quoted in part where it has a clause to
 * cut at, and stays whole under "How to get it". */
const LONG = 240;

/** An age written with a plus, as entries write it: "You must be 18+",
 * "Applicants must be 18+", "competition use is 18+". Only after a verb of
 * being or "aged", so "15+ providers" and "macOS 14+" never read as an age.
 * Kept here, not in plugins/lib/tool-limits.js, which tools share and whose
 * guides do not write ages this way (refinement, critique fix 1: MLH
 * Fellowship, Google Summer of Code and Campus Experts kept their 18+ only
 * because their region repeated it). */
const PLUS_AGE = /\b(?:be|is|are|aged?|ages)\s+1\d\+/i;

const LIMIT = new RegExp(`${AGE_LIMIT.source}|${COUNTRY_LIMIT.source}|${USE_LIMIT.source}|${PLUS_AGE.source}`, 'i');

/** A region that limits no one: "Global" or "Worldwide", alone or before a
 * clause that describes the platform ("Global; German university platform
 * with German and English courses"). */
const EVERYWHERE = /^(?:global|worldwide)\b/i;

function sentenceCase(words: string): string {
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

export function entryWho({
  access,
  region,
  audience,
  opportunity,
}: {
  access?: string;
  region?: string;
  audience?: readonly string[];
  /** A page under /docs/opportunities: who can apply, and where, always. */
  opportunity: boolean;
}): EntryWho {
  const rows: WhoRow[] = [];
  const terms: WhoRow[] = [];
  const kept: string[] = [];
  for (const sentence of access ? eligibilitySentences(access) : []) {
    if (!LIMIT.test(sentence)) {
      kept.push(sentence);
    } else if (sentence.length <= LONG) {
      terms.push({kind: 'terms', text: sentence});
    } else {
      // Quoted in part — the tool header's own cut, with "…" — and the whole
      // sentence stays under "How to get it". A long sentence with no clause
      // to cut at moves whole, rather than being printed twice.
      const [cut] = toolLimits({access: sentence});
      if (cut && cut.text !== sentence) {
        terms.push({kind: 'terms', text: cut.text});
        kept.push(sentence);
      } else {
        terms.push({kind: 'terms', text: sentence});
      }
    }
  }
  const regionText = (region ?? '').trim();
  const regionLimits = regionText ? toolLimits({region: regionText}).some((limit) => limit.kind === 'region') : false;
  const regionShown = Boolean(regionText) && (opportunity || regionLimits || !EVERYWHERE.test(regionText));
  const groups = (audience ?? []).filter((value) => value !== 'anyone');
  if (groups.length) {
    const words = groups.map((value) => (AUDIENCE_SHORT_WORDS as Record<string, string>)[value] ?? value).join(', ');
    rows.push({kind: 'who', text: sentenceCase(words)});
  }
  rows.push(...terms);
  if (regionShown) rows.push({kind: 'where', text: regionText});
  if (!rows.length && audience?.includes('anyone')) {
    rows.push({kind: 'who', text: sentenceCase((AUDIENCE_SHORT_WORDS as Record<string, string>).anyone ?? 'anyone')});
  }
  // Closing soon's own label: "Who and where" when the line names a place.
  const placed = regionShown && rows.some((row) => row.kind === 'where');
  return {
    title: !opportunity ? 'Who can use it' : placed ? 'Who and where' : 'Who can apply',
    rows,
    access: access === undefined ? undefined : kept.length ? kept.join(' ') : null,
    regionShown: placed,
  };
}
