/**
 * Reader intents: the few real choices a shelf offers, computed from metadata
 * entries already carry.
 *
 * WHY THIS EXISTS. An overview page used to route by hand, and the hand could
 * only reach the entries this site had written a page about — 219 of the 302
 * "Choose this if..." links pointed at a local .md file, and only 277 of 2,910
 * catalogue rows have one. So the courses page named 5 of its 636 courses, and
 * a reader whose need sat in the other 631 was told nothing. An intent is a
 * saved query instead: add an entry to data/landscape-source and it lands in
 * the right group with no page edit.
 *
 * WHAT AN INTENT IS NOT. It is not a quality judgement and it is not a
 * category. It is the question a reader arrives with, answered by fields that
 * are already checked and dated. `question` is written from the reader's side
 * ("I have never written code"), never as a superlative.
 *
 * TWO AXES, DELIBERATELY NOT ONE LIST. Most shelves group by `track` — what
 * KIND of thing this is. Courses cannot: its readers ask both "what shape of
 * course" (a university's materials, a vendor's training, a weekend project)
 * and "what subject" (learn to code, build with AI, how models work), and
 * those axes cross. Flattening them into one list of eight put 409 of 636
 * courses under two headings and 126 under three, which is a filter wearing a
 * decision's clothes. So a shelf declares ONE axis for its groups; the other
 * axis stays available on the filter bar, where overlapping answers are fine.
 *
 * FIRST MATCH WINS, and `rest` is bounded. Groups are exclusive so the page is
 * a decision. Whatever matches nothing lands in one honest "everything else"
 * group that is always last and is capped by scripts/test-shelf-intents.mjs —
 * an unbounded remainder is how "Not yet grouped" happened the first time.
 */

// The matcher itself is plugins/lib/intent-match.js — CommonJS, so the
// pre-build validator (scripts/validate-landscape.mjs) runs the SAME function
// the chooser, the shelf page and scripts/test-shelf-intents.mjs run. The
// exports below are those very function objects, typed; a test asserts it.
import * as intentMatch from '../../plugins/lib/intent-match.js';

export type IntentPredicate = {
  /** Entry's `track` is one of these. */
  track?: readonly string[];
  /** Entry has at least one of these topics. */
  topicsAny?: readonly string[];
  /**
   * One of these topics is among the entry's FIRST `n` topics — what it is
   * mainly about, rather than anything it touches. For subject groups where a
   * broad course lists a specialised topic third (2026-09-24).
   */
  topicsAnyFirst?: {readonly topics: readonly string[]; readonly n: number};
  /** Entry has NONE of these topics. Applied after topicsAny. */
  topicsNone?: readonly string[];
  /** Entry's `level` is one of these. */
  level?: readonly string[];
  /** Entry's `cost` is one of these — e.g. "free all the way through" against
   * "free to start". Never a cost TRACK: cost is already a checked field. */
  cost?: readonly string[];
};

export type IntentGroup = {
  key: string;
  /** The reader's question, in their words. Never a superlative. */
  question: string;
  /** One line: how to tell whether this is you. */
  hint?: string;
  /** Optional guide route when a large group is better searched elsewhere. */
  href?: string;
  match: IntentPredicate;
  /**
   * Up to three entry ids this site puts first in THIS group.
   *
   * These ids affect order in the shelf and Landscape; ShelfRoutes deliberately
   * does not print their names above the shelf. Read the claim precisely: it
   * is about this site's routing, not about the world. The separate
   * measured-adoption ordering states a number a provider published, with a
   * date; this states only that the maintainer named a starting point in a
   * config file that `git log -S` can date and anyone can read.
   */
  starts?: readonly string[];
};

export type ShelfIntents = {
  /**
   * One sentence on WHY this shelf is cut the way it is — the axis the groups
   * below are chosen on. Rendered above the routes by ShelfRoutes since
   * 2026-09-10; before that it was shipped to every reader inside the shelf
   * module and displayed nowhere. Reader voice, no repo paths: it is read.
   */
  note?: string;
  /** Heading for entries matching no group. Always rendered last. */
  restLabel: string;
  restNote?: string;
  groups: readonly IntentGroup[];
};

export type IntentItem = {
  id: string;
  track?: string | null;
  topics?: readonly string[] | null;
  level?: string | null;
  cost?: string | null;
};

/** Does this entry answer this intent? All declared clauses must hold. */
export const matchesPredicate: (item: IntentItem, match: IntentPredicate) => boolean =
  intentMatch.matchesPredicate;

/** The group an entry belongs to, or null for the bounded remainder. */
export const intentKeyFor: (item: IntentItem, intents: ShelfIntents) => string | null =
  intentMatch.intentKeyFor;

/** Ids this shelf names as starting points, across all its groups. */
export function startIdsFor(intents: ShelfIntents | null | undefined): Set<string> {
  const ids = new Set<string>();
  for (const group of intents?.groups ?? []) {
    for (const id of group.starts ?? []) ids.add(id);
  }
  return ids;
}

export type IntentBucket<T> = {
  key: string;
  question: string;
  hint?: string;
  href?: string;
  entries: T[];
  isRest: boolean;
};

/**
 * Bucket a shelf's entries in DECLARED order — never by size.
 *
 * Size order is what put "Not yet grouped" third of eight on the funding
 * shelf, above three real routes. Declared order means the page reads as the
 * maintainer's decision about what to ask first, and the remainder is last
 * because it is the remainder.
 */
export function groupByIntent<T extends IntentItem>(
  items: readonly T[],
  intents: ShelfIntents,
): IntentBucket<T>[] {
  const byKey = new Map<string, T[]>();
  const rest: T[] = [];
  for (const item of items) {
    const key = intentKeyFor(item, intents);
    if (key === null) {
      rest.push(item);
      continue;
    }
    const bucket = byKey.get(key);
    if (bucket) bucket.push(item);
    else byKey.set(key, [item]);
  }
  const buckets: IntentBucket<T>[] = intents.groups
    .map((group) => ({
      key: group.key,
      question: group.question,
      hint: group.hint,
      href: group.href,
      entries: byKey.get(group.key) ?? [],
      isRest: false,
    }))
    .filter((bucket) => bucket.entries.length > 0);
  if (rest.length > 0) {
    buckets.push({
      key: 'rest',
      question: intents.restLabel,
      hint: intents.restNote,
      href: undefined,
      entries: rest,
      isRest: true,
    });
  }
  return buckets;
}
