/**
 * What an Opportunity Navigator address asks for (discovery round,
 * 2026-10-30) — pure, so scripts/test-navigator-url-state.mjs runs it.
 *
 *   ?audience=<group>     → that group's page, every other key kept
 *   ?need=students        → the students' page (it was "Offers for students
 *                           and teachers"; the page links teachers)
 *   ?need=<other> (support included), or ?status= / ?account=
 *                         → the need view on the landing ('any' with no need)
 *   ?region= alone        → the landing, its doors carrying the country
 *   anything else         → the landing
 *
 * Unknown values are ignored, as the navigators always have; keys this page
 * does not own survive every redirect.
 */
import {readAllowedQueryValue, updateQueryString} from '../../data/navigatorUrlState.ts';
import {NEED_FILTER_VALUES, type NeedFilter} from '../../data/opportunityFilters.ts';
import {AUDIENCE_KEYS} from '../../../plugins/lib/opportunity-audiences.js';

export type View = {kind: 'landing'} | {kind: 'need'; need: NeedFilter};

/** `redirect` is the group page's path after /opportunity-navigator/for/,
 * with its query, or null. */
export function readView(search: string): {view: View; redirect: string | null} {
  const params = new URLSearchParams(search);
  const audience = readAllowedQueryValue(search, 'audience', AUDIENCE_KEYS as readonly string[]);
  const need = readAllowedQueryValue(search, 'need', NEED_FILTER_VALUES);
  if (audience) {
    const rest = updateQueryString(search, {audience: {value: '', fallback: ''}});
    return {view: {kind: 'landing'}, redirect: `${audience}${rest ? `?${rest}` : ''}`};
  }
  if (need === 'students') {
    const rest = updateQueryString(search, {need: {value: 'any', fallback: 'any'}, audience: {value: '', fallback: ''}});
    return {view: {kind: 'landing'}, redirect: `students${rest ? `?${rest}` : ''}`};
  }
  // A country alone is the reader's profile, not a question: it stays on the
  // landing (the tab row carries it there), where the doors carry it on.
  const refined = ['status', 'account'].some((key) => (params.get(key) ?? '').trim() !== '');
  if (need || refined) return {view: {kind: 'need', need: need ?? 'any'}, redirect: null};
  return {view: {kind: 'landing'}, redirect: null};
}
