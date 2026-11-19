// One definition of "has this deadline passed?", shared by every gate that asks.
//
// WHY THIS FILE EXISTS. On 2026-09-11 two gates disagreed about the same row and
// blocked a release. `audit-stale-deadlines.mjs` used UTC and passed;
// `freshness-report.mjs` used `toLocaleDateString('en-CA')` — the maintainer's
// local calendar — and failed, because at 01:14 CST it was already the 12th
// locally while UTC was still the 11th. Each file carried a comment defending
// its own choice, and the two comments argue in opposite directions.
//
// The tie-breaker is not developer convenience, it is what a wrong answer costs
// a reader. Being a day LATE calling a window closed costs a maintainer one
// stale line. Being a day EARLY tells a reader that a funded route is finished
// while its own page is still accepting applications — and the failure message
// on the sibling gate instructs the maintainer to go and re-tense exactly that
// row. That is the expensive direction, so the floor is UTC: a window lapsing
// today is reported tomorrow, never a day early on a date still live.
//
// Anywhere-on-Earth is UTC-12 and runs later still, so an entry whose OWN
// evidence says AoE gets one extra day on top of this floor. That is a property
// of a particular row's wording rather than of the clock, which is why the
// caller says so (`anywhereOnEarth`) instead of this module guessing.
export function deadlineFloorIso(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

// A window that closes "6 September 2026 Anywhere on Earth" is still open until
// 2026-09-07T11:59Z, and a gate comparing plain UTC dates calls it closed a
// full day early. audit-stale-deadlines.mjs did exactly that to
// djangonaut-space at 08:00 SGT on 2026-09-07, while the programme's own page
// still showed an Apply button, and learnt the extra day. freshness-report.mjs
// never did: at 03:08 UTC on 2026-09-19 it failed `npm run check` on ICLR
// 2027's abstract deadline, "Sep 18, 2026 11:59 PM AOE", with nine hours of the
// window still to run. The rule lives here now so the two gates share it.
//
// The grace is ONE day and only for an entry that says AoE; an entry that does
// not is judged to the day, exactly as before.
export const ANYWHERE_ON_EARTH = /anywhere on earth|\bAoE\b/i;

/** The floor for an AoE window: one day behind the UTC floor. */
export function anywhereOnEarthFloorIso(now = new Date()) {
  return new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
}

/** Whether a landscape row's own evidence says its window is Anywhere on Earth. */
export function statesAnywhereOnEarth(item) {
  const stated = [
    item?.lifecycleNote,
    item?.access?.region,
    ...(item?.facts ?? []).map((fact) => fact?.value),
  ]
    .filter((value) => typeof value === 'string')
    .join(' ');
  return ANYWHERE_ON_EARTH.test(stated);
}

/**
 * True when `iso` (YYYY-MM-DD) names a day that is fully behind us — in UTC,
 * or, for a window its own evidence dates Anywhere on Earth, in AoE.
 */
export function hasDeadlinePassed(iso, now = new Date(), {anywhereOnEarth = false} = {}) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return iso < (anywhereOnEarth ? anywhereOnEarthFloorIso(now) : deadlineFloorIso(now));
}
