/**
 * A row's recorded day and "When can you start?", pure so
 * scripts/test-opportunity-filters.mjs runs them under Node (model.ts reads
 * the site's aliases and translations, so Node cannot load it). model.ts
 * re-exports them; the page imports them from there.
 */
import {addDays} from '../../../plugins/lib/window-dates.js';
import type {OfferAccess} from './model';

export type StatusFilter = 'any' | 'start-now' | 'apply-now' | 'cohort';
export const STATUS_VALUES: readonly StatusFilter[] = ['any', 'start-now', 'apply-now', 'cohort'];

/** A deadline or a closing ends on its day; a cohort's day may be a start. */
export function closesOnItsDay(access: Pick<OfferAccess, 'status'>): boolean {
  return access.status === 'deadline' || access.status === 'closing';
}

/** The first YYYY-MM-DD of a recorded deadline. */
export function deadlineDay(access: OfferAccess): string | null {
  const match = /^\s*(\d{4}-\d{2}-\d{2})/.exec(typeof access.deadline === 'string' ? access.deadline : '');
  return match ? match[1]! : null;
}

/**
 * "When can you start?", the Navigator's rule since 2026-09-23: "apply now"
 * promises a published deadline still ahead, so an undated row is listed
 * under the other answers; a fixed deadline the reader's clock says is over
 * is no longer a window. `today` is null until mount (the build reads no
 * clock), which skips only the date comparison.
 *
 * `aoe`: the row's own evidence dates its window Anywhere on Earth
 * (plugins/lib/opportunity-offers.js, by scripts/lib/deadline-clock.mjs's
 * test), so a deadline or a closing stays open one day past its date, as on
 * /closing-soon. A cohort's day may be its start, and gets no grace there
 * either.
 */
export function matchesStatus(access: OfferAccess, filter: StatusFilter, today: string | null, aoe = false): boolean {
  if (filter === 'any') return true;
  if (filter === 'start-now') return access.status === 'open';
  const applicationShaped = access.status === 'cohort' || access.status === 'deadline' || access.status === 'closing';
  const when = deadlineDay(access);
  const last = when !== null && aoe && closesOnItsDay(access) ? addDays(when, 1) : when;
  if (filter === 'apply-now') {
    return applicationShaped && last !== null && (today === null || last >= today);
  }
  if (access.status === 'cohort') return true;
  return access.status === 'deadline' && !(today !== null && last !== null && last < today);
}
