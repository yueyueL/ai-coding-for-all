/**
 * What a dated row's day is, and the words for it, read one way on every
 * page that prints one: the Opportunity Navigator's rows and receipts
 * (src/components/OpportunityViews), the Landscape's tiles and cards, and
 * the shelf cards on category pages (final review, 2026-11-12: the Landscape
 * said "Starts on set dates" of Code the Dream, whose applications closed on
 * 1 November, while the Navigator said "Closed 1 Nov 2026").
 *
 * A deadline or a closing service closes on its day. A cohort's day is what
 * its own note says it is — plugins/lib/dated-windows.js cohortDateMeans,
 * read at build — or only "a cohort date": never assumed to be a start.
 *
 * Small and pure on purpose: the Landscape tiles and every shelf page import
 * it, and scripts/test-day-words.mjs runs it under Node (so a relative
 * import, and plain words: the site has one locale, as MapTile's chip words
 * and Closing soon's have).
 */
import {formatDay, isoDay, needsYear} from '../../plugins/lib/day-words.js';

export type DateMeans = 'starts' | 'apply-by' | 'ends';

/** What a dated row's day is: a deadline or a service's closing "closes";
 * a cohort's day is what its note says it is, else only "a cohort date" —
 * never assumed to be a start (review 2, 2026-11-12: AFB's "Starts 4 Dec"
 * was its last day to apply). */
export type DayKind = 'closes' | DateMeans | 'cohort';
export function dayKind(status: string | null | undefined, means?: DateMeans | null): DayKind {
  if (status !== 'cohort') return 'closes';
  return means ?? 'cohort';
}

/** The word before a dated row's day, [ahead, passed], by its kind. */
const DAY_WORDS: Record<DayKind, readonly [string, string]> = {
  closes: ['Closes', 'Closed'],
  'apply-by': ['Apply by', 'Closed'],
  starts: ['Starts', 'Started'],
  ends: ['Ends', 'Ended'],
  // CHANGED 2026-11-28: "Cohort date" read as jargon on AWS re:Invent and
  // others (first-visit review, ux-8).
  cohort: ['Next date', 'Date passed'],
};

export function dayWordText(kind: DayKind, passed: boolean): string {
  return DAY_WORDS[kind][passed ? 1 : 0];
}

/**
 * Whether a day is behind the reader: on the reader's own clock once it is
 * known (src/lib/datePassed.ts readerToday, after mount), and before that —
 * the server, a reader without JavaScript, the first paint — only when the
 * build found it before the catalogue's last update, so the server never
 * says "Closes" of a window the data alone knows had closed, and hydration
 * changes nothing.
 */
export function dayIsPast(day: string, today: string | null, passedAtBuild = false): boolean {
  return today !== null ? day < today : passedAtBuild;
}

/** A cohort's day read for a face: its kind, the day, whether it is behind
 * the reader, and the word for that. */
export interface CohortDay {
  kind: DayKind;
  date: string;
  passed: boolean;
  word: string;
}

/**
 * A cohort row's day, or null when the row is not a cohort or has no day (a
 * cohort without one keeps the generic "Starts on set dates"). `means` and
 * `passedAtBuild` are what plugins/materials-index.js wrote on the row
 * (cohortMeans, cohortPassed).
 */
export function cohortDay(
  item: {lifecycle?: string | null; lifecycleDate?: string | null; means?: DateMeans | null; passedAtBuild?: boolean | null},
  today: string | null,
): CohortDay | null {
  if (item.lifecycle !== 'cohort') return null;
  const date = isoDay(item.lifecycleDate);
  if (!date) return null;
  const kind = dayKind('cohort', item.means);
  const passed = dayIsPast(date, today, Boolean(item.passedAtBuild));
  return {kind, date, passed, word: dayWordText(kind, passed)};
}

/** "Apply by 1 Dec 2026", "Closed 1 Nov 2026", "Starts 30 Nov": a cohort
 * day as a status chip says it. The year is printed until the reader's clock
 * is known and outside the reader's own year (closesChipText's rule), and
 * always once the day has passed, as the Navigator prints it. */
export function cohortChipText(day: CohortDay, today: string | null): string {
  return `${day.word} ${formatDay(day.date, {year: day.passed || needsYear(day.date, today)})}`;
}
