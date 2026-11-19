import {statesAnywhereOnEarth, anywhereOnEarthFloorIso} from '../../scripts/lib/deadline-clock.mjs';

/**
 * Whether a dated window is over by the reader's own clock.
 *
 * Only for rows whose date IS the window: a `deadline` closes on it, and a
 * `closing` service shuts on it. A cohort's date may be its start, so cohorts
 * are never marked. `today` is null until the page has mounted, so the server
 * render and the first paint are unchanged and hydration cannot disagree.
 */
export function datePassed(
  item: {lifecycle?: string | null; lifecycleDate?: string | null; lifecycleNote?: string | null;
    access?: {region?: string | null} | null; facts?: unknown; region?: string | null; statusNote?: string | null},
  today: string | null,
): boolean {
  if (!today || !item.lifecycleDate || !['deadline', 'closing'].includes(item.lifecycle ?? '')) return false;
  // Use the gates' evidence rule and conservative extra day for an AoE
  // window. A reader east of UTC must not lose an application still open
  // west of it; an ordinary date never receives this grace.
  // Connected guide offers use flat region/status notes, while directory
  // rows carry access and an evidence array. Comparable tool facts are an
  // object, so must never be passed to the array-only evidence helper.
  const evidence = {lifecycleNote: item.lifecycleNote ?? item.statusNote,
    access: {region: item.access?.region ?? item.region},
    facts: Array.isArray(item.facts) ? item.facts : []};
  const floor = statesAnywhereOnEarth(evidence)
    ? anywhereOnEarthFloorIso(new Date(`${today}T12:00:00Z`))
    : today;
  return item.lifecycleDate.slice(0, 10) < floor;
}

/**
 * Today as YYYY-MM-DD: the EARLIER of the UTC date and the date on the
 * reader's own device — the one day every page uses (the Opportunity
 * Navigator too), so no two pages disagree about a window for a day.
 *
 * Why the earlier one. A day-D deadline is open until D ends where the
 * provider is, and UTC alone ran ahead of every reader west of it: at 22:00
 * in Caracas on 19 October (02:00 UTC on the 20th) /closing-soon said
 * "Closed yesterday" of a call that closed at 23:59 Caracas time, two hours
 * later (promises judge, 2026-10-17). So a date has passed only once it is
 * behind the reader on BOTH clocks: never while it is still that date on the
 * device, and never while it is still that date in UTC. A deadline set for a
 * time earlier in the day can still read "Closes today" after that time, so
 * the pages say to check the time on the official page.
 *
 * Built from numbers rather than a locale format: `toLocaleDateString('en-CA')`
 * depends on the browser's locale data, and any non-ISO result ("9/23/2026")
 * compares greater than every date and would mark every row passed.
 * getFullYear/getMonth/getDate read the device's time zone, not its locale.
 */
export function readerToday(now: Date = new Date()): string {
  const utc = now.toISOString().slice(0, 10);
  const two = (value: number) => String(value).padStart(2, '0');
  const local = `${String(now.getFullYear()).padStart(4, '0')}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return local < utc ? local : utc;
}
