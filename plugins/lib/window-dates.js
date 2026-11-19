// Dates for windows that close on a day — one set of rules for the build, the
// pages and the tiles.
//
// WHY ONE SET OF RULES. A window's date is now read in six places: the tile chip, the
// map and shelf cards, an entry page's header (ResourceMeta), the Opportunity
// Navigator, /closing-soon and the homepage's "What's new" strip — in two
// runtimes. The build writes the list and the calendar files; the browser
// judges them on the reader's clock. Every place that did its own arithmetic
// would be a place to disagree with the others by a day, and a day is the
// whole question ("closes today" or "closed yesterday").
//
// NOTHING HERE READS A CLOCK. Every function that needs today takes it as an
// argument — YYYY-MM-DD, the reader's UTC day (readerToday in
// src/lib/datePassed.ts) — so the build, which must not depend on the day it
// runs (README, "Nothing in npm run check depends on today's date"), and the
// tests pass their own. Nothing here uses Intl or toLocale*: the server and the
// browser must print the same words, or React reports hydration error #418,
// which this repo has shipped twice through localeCompare.
//
// THE DAY IS UTC, the floor scripts/lib/deadline-clock.mjs argues for: a
// window lapsing today is called closed tomorrow, never a day early while its
// own page still takes applications. A window whose own evidence says
// Anywhere on Earth runs one day later again (`aoe`), the same one-day grace
// that module gives the audits.
//
// TWO FILES, ONE SET OF RULES. How a day is read and printed — isoDay,
// formatDay, the "Closes 20 Oct" chip, a recorded date in words — lives in
// day-words.js, which this file re-exports: a map tile, a shelf card and an
// entry page's header import that file alone, because they are bundled into
// dozens of route chunks and need none of the counting below (day-words.js
// says what importing this whole file cost them). Everything here that counts
// days — how far off a date is, which week it falls in, how many close soon —
// is for /closing-soon, /new, the Opportunity Navigator and the homepage
// strip.
//
// CommonJS, like row-state.js, so the build plugins require it and TypeScript
// under src/ imports it as '@site/plugins/lib/window-dates' (allowJs).

const words = require('./day-words');

const {CLOSES_ON_DATE, MONTHS_LONG, MONTHS_SHORT, WEEKDAYS_LONG, WEEKDAYS_SHORT, dayParts} = words;
const DAY_MS = 86_400_000;

/** Every lifecycle /closing-soon lists when it carries a date. */
const DATED_LIFECYCLES = new Set(['deadline', 'closing', 'cohort']);

/** Whole days since 1970-01-01 for a YYYY-MM-DD (UTC, so no daylight saving
 * can make a day 23 hours long). */
function dayIndex(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** The YYYY-MM-DD `days` after `iso` (negative: before). */
function addDays(iso, days) {
  return new Date((dayIndex(iso) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** How many days from `today` until `iso`: 0 is today, -1 yesterday. */
function daysUntil(today, iso) {
  return dayIndex(iso) - dayIndex(today);
}

/** "Tue", or "Tuesday" with `long`. */
function weekdayName(iso, long = false) {
  const {weekday} = dayParts(iso);
  return (long ? WEEKDAYS_LONG : WEEKDAYS_SHORT)[weekday];
}

/** "Oct", or "October" with `long`. */
function monthName(iso, long = false) {
  return (long ? MONTHS_LONG : MONTHS_SHORT)[dayParts(iso).month];
}

/** "October 2026" — the month a day falls in, for a list grouped by month. */
function monthLabel(iso) {
  const p = dayParts(iso);
  return `${MONTHS_LONG[p.month]} ${p.year}`;
}

/** A count of days in plain words: "today", "tomorrow", "in 4 days",
 * "in 5 weeks", "in 3 months", "yesterday", "12 days ago". Days up to a month,
 * because a deadline is planned in days; weeks, then months, after that. */
function relativeDayWords(days) {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  const n = Math.abs(days);
  let span;
  if (n <= 31) span = `${n} days`;
  else if (n < 61) span = `${Math.floor(n / 7)} weeks`;
  else if (n < 365) {
    const months = Math.floor(n / 30.44);
    span = `${months} months`;
  } else {
    const years = Math.floor(n / 365.25);
    span = years === 1 ? 'a year' : `${years} years`;
  }
  return days > 0 ? `in ${span}` : `${span} ago`;
}

/**
 * Days from today until the window's last day, counted on the reader's UTC
 * day. An Anywhere-on-Earth window closes at 11:59 UTC the day after its
 * printed date, so it counts one day more.
 *
 * @param {{date: string, aoe?: boolean}} window
 * @param {string} today
 */
function daysLeft(window, today) {
  return daysUntil(today, window.date) + (window.aoe ? 1 : 0);
}

/**
 * Whether a dated window is behind the reader. A deadline or closing date is
 * passed the day after it (AoE: the day after that). A cohort's date may be
 * its START, so it is passed as soon as the day is behind — and callers word
 * that as "the cohort date has passed", never as "closed".
 *
 * @param {{lifecycle: string, date: string, aoe?: boolean}} window
 * @param {string | null} today  null before the page has mounted: nothing is passed
 */
function windowPassed(window, today) {
  if (!today) return false;
  if (CLOSES_ON_DATE.has(window.lifecycle)) return daysLeft(window, today) < 0;
  return daysUntil(today, window.date) < 0;
}

/**
 * Which part of /closing-soon a window belongs in on the reader's clock:
 * 'this-week' (closes today or within the next 6 days), 'next-week' (7 to 13
 * days), 'later', or 'passed'. Rolling weeks from today, not calendar weeks:
 * on a Sunday "this week" would otherwise be one day long. The page prints
 * the date range beside each heading so "week" needs no interpreting.
 */
function weekGroup(window, today) {
  if (windowPassed(window, today)) return 'passed';
  const days = CLOSES_ON_DATE.has(window.lifecycle) ? daysLeft(window, today) : daysUntil(today, window.date);
  if (days <= 6) return 'this-week';
  if (days <= 13) return 'next-week';
  return 'later';
}

/**
 * Rows added in the 30 days ending `today`, from per-day counts
 * ([[YYYY-MM-DD, n], …], the homepage strip's module): the reader's own
 * "last 30 days", today included.
 */
function addedInLast30Days(days, today) {
  let total = 0;
  for (const [day, n] of days) {
    const ago = daysUntil(day, today);
    if (ago >= 0 && ago <= 29) total += n;
  }
  return total;
}

/**
 * Deadlines and closing dates from today to 13 days ahead — the two weeks
 * /closing-soon heads "This week" and "Next week" — from [date, lifecycle]
 * pairs ([date, lifecycle, 1] for an Anywhere-on-Earth window). Cohort dates
 * are not counted: the claim is "close", and a cohort's date may be a start.
 */
function closingWithin14Days(windows, today) {
  let total = 0;
  for (const [date, lifecycle, aoe] of windows) {
    if (!CLOSES_ON_DATE.has(lifecycle)) continue;
    const days = daysLeft({date, aoe: aoe === 1}, today);
    if (days >= 0 && days <= 13) total += 1;
  }
  return total;
}

module.exports = {
  ...words,
  DATED_LIFECYCLES,
  addDays,
  addedInLast30Days,
  closingWithin14Days,
  dayIndex,
  daysLeft,
  daysUntil,
  monthLabel,
  monthName,
  relativeDayWords,
  weekGroup,
  weekdayName,
  windowPassed,
};
