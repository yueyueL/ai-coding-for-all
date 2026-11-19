// Fails when an entry we present as CURRENTLY OPEN quotes a deadline that has
// already passed.
//
// WHY THIS EXISTS: three times in one night the catalogue told a reader to act
// on a date that was gone. Stanford Code in Place said 29 September when the
// page said 28. Two JetBrains conference entries invited speaker proposals
// through dates in May and August that had closed. A reader who trusts those
// spends their evening on a form that no longer accepts answers — the exact
// harm this catalogue exists to prevent.
//
// SCOPE, deliberately narrow — and the narrowing IS the design.
//
// A first pass flagged every deadline-shaped clause with a past date: 100 hits,
// almost all of them correct history. "Due dates ran from 26 October 2004" on
// an archived RWTH course is an honest description of a past offering, not a
// stale promise. Re-tensing those would make the catalogue worse. Restricting
// to present-tense wording cut it to 20 — still ~90% archives describing their
// own schedules ("the posted schedule runs through 28 November 2025").
//
// What actually distinguishes harm is not the sentence, it is the CLAIM the
// entry makes around it. So this fires only where all three hold:
//
//   1. `lifecycle` is one we publish as live — open, closing, deadline, cohort.
//      An entry marked `check` or `retired` is not telling anyone to hurry.
//   2. the clause invites action in the present tense — no "closed", "ran",
//      "ended", "expired", "no later cycle".
//   3. the date it names is before today.
//
// That is 0 hits today, which is the point: it is a green invariant that fails
// the moment a live entry's window lapses. An imprecise gate that fires on
// correct rows is worse than none, and this repo has deleted two of those.
//
// THE MIRROR CASE, added 2026-08-29. The rule above catches a shut door
// described as open. The opposite shipped the same night and nothing saw it:
// the KAIST scholarship's note read "the Spring 2027 window RAN 18 August to
// 1 September 2026" while that window was open with three days left, and the
// SUTD fellowship said applications "ran ... to 30 September 2026" a month
// before they close. Both were authored wrong rather than rotted, both were
// stamped with the day's date, and both told a reader with no money that a
// fully funded route was finished when they could still apply. That is the
// same harm as a stale deadline, pointing the other way.
//
// Same narrowing discipline. A past-tense verb near a future date is usually
// CORRECT — "applications closed 10 July; results are due 31 August" is honest
// and there are 36 such sentences here. What is never correct is a past-tense
// verb governing a RANGE whose end has not arrived. Measured over the whole
// catalogue that phrasing appears twice, and both were the bug.
//
// This half also reads `lifecycleNote`, which the rule above does not: the
// KAIST error lived there, outside every existing guarantee.
//
// HUB PAGES, added 2026-09-20. Both rules above read data/landscape.json, and
// in that file a hub row carries permalink, links, topics and skills and
// nothing else: every lifecycleNote and every fact this gate counts belongs to
// a map-only row. So the 277 pages that carry the most dated prose on the site
// were invisible to it, and a hub card told readers a grant was shut for
// sixteen days after it reopened. The same two rules now read a hub page's
// `access` and `access_deadline` prose, with `access_status` as the live
// filter: it is the same vocabulary under another name (validate-content.mjs
// defines it as open|cohort|deadline|closing|retired|check, and
// find-landscape.mjs already reads it that way). The machine-readable date is
// left alone — freshness-report.mjs already fails the gate on an
// access_deadline whose every date has passed, and a gate that answers a
// question another gate already answers teaches people to read neither.
//
// THE THIRD CASE, added 2026-09-20: a door described as shut that its own
// prose says has opened. Both rules above exempt `check` because "an entry
// marked check is not telling anyone to hurry" — true for hurrying, false for
// the opposite harm. NLnet's card said "Submissions are closed. New calls open
// 2026-09-03" and stayed that way after 3 September, telling a reader with an
// open-source project that a live EUR 5,000-50,000 route was shut. The rule:
// `check`, a clause naming a date a window OPENS on, and that date now past.
// It PRINTS, it does not fail. The wording it keys on ("open"/"opens"/
// "reopens") is the noisiest in the catalogue — of the four entries it names
// today two are the known cases and two are an "open now" beside an unrelated
// date — so it earns a gate by being read first, the way
// test-landscape-deep-links earned its counts.

import fs from 'node:fs';
import path from 'node:path';
import {
  anywhereOnEarthFloorIso,
  deadlineFloorIso,
  statesAnywhereOnEarth,
} from './lib/deadline-clock.mjs';
import {buildPages} from './lib/relationship-health.mjs';

const landscapePath = path.join(process.cwd(), 'data', 'landscape.json');
if (!fs.existsSync(landscapePath)) {
  console.log('stale deadlines: no data/landscape.json, nothing to check');
  process.exit(0);
}

const LIVE_LIFECYCLES = new Set(['open', 'closing', 'deadline', 'cohort']);
const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const MONTH_NAMES = MONTHS.join('|');
const DEADLINE_CUE =
  '(deadline|applications?\\s+(?:close|are due|due)|apply by|closes?|submissions?\\s+due|accepts?\\s+[^.]{0,20}?(?:through|until)|open until)';
const PROSE_DATE = `(\\d{1,2})\\s+(${MONTH_NAMES})\\s+(\\d{4})`;
const ISO_DATE = '(\\d{4})-(\\d{2})-(\\d{2})';
const prosePattern = new RegExp(`${DEADLINE_CUE}[^.]{0,40}?${PROSE_DATE}`, 'gi');
const isoPattern = new RegExp(`${DEADLINE_CUE}[^.]{0,40}?${ISO_DATE}`, 'gi');
// Wording that makes a past date honest history rather than a live invitation.
const PAST_TENSE =
  /(closed|was |were |ran |has passed|ended|expired|archiv|previous cycle|last cycle|no later cycle|did not)/i;

// UTC deliberately, not local time. In Asia that runs up to a day behind the
// maintainer's clock, which is the safe direction for a gate: a window lapsing
// today is reported tomorrow, never a day early on a date still live.
// Via the shared helper, so this gate and freshness-report.mjs cannot drift
// apart again. They did on 2026-09-11: this one passed on UTC while that one
// failed on the local calendar, and the disagreement blocked a release over a
// window that had not closed. The reasoning that used to live here now lives in
// scripts/lib/deadline-clock.mjs, unchanged.
const today = deadlineFloorIso();

// Anywhere on Earth is UTC-12, so it runs the OTHER way from the comment
// above: an entry whose own evidence says AoE gets ONE extra day. This gate
// learnt that from djangonaut-space on 2026-09-07; the rule, its history and
// its limits now live in scripts/lib/deadline-clock.mjs, shared with
// freshness-report.mjs, which had to learn it again on 2026-09-19. The rule
// the gate exists to enforce is the one in its own failure message — "If a
// window has NOT closed yet, say so in the present tense."
const yesterday = anywhereOnEarthFloorIso();

/** The date an entry must fall before to count as lapsed. */
function lapsedBefore(item) {
  return statesAnywhereOnEarth(item) ? yesterday : today;
}

/** The sentence the match sits in, so past-tense wording is judged in context. */
function clauseAround(text, index, endIndex) {
  const start = text.lastIndexOf('.', index) + 1;
  const stop = text.indexOf('.', endIndex);
  return text.slice(start, stop === -1 ? undefined : stop + 1).trim();
}

function findStaleDates(value, floor = today) {
  const found = [];
  for (const match of value.matchAll(prosePattern)) {
    // Groups: 1 is the cue, then 2 day, 3 month name, 4 year. Reading these one
    // off produced an "iso" beginning "March-", which sorts ABOVE any real date
    // and so silently passed every prose deadline. The break test below caught
    // it; a green run never would have.
    const [, , day, monthName, year] = match;
    const month = MONTHS.indexOf(monthName.toLowerCase()) + 1;
    if (month === 0) continue;
    found.push({
      iso: `${year}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`,
      match,
    });
  }
  for (const match of value.matchAll(isoPattern)) {
    found.push({iso: `${match[2]}-${match[3]}-${match[4]}`, match});
  }
  return found.filter(({iso, match}) => {
    if (iso >= floor) return false;
    const clause = clauseAround(value, match.index, match.index + match[0].length);
    return !PAST_TENSE.test(clause);
  });
}

// "New calls open 2026-09-03", "applications ... open Monday 14 September
// 2026" — a date a window OPENS on, which is a different claim from a deadline
// and so needs its own cue. Validated against both strings above before it
// shipped; the PAST_TENSE filter still applies, so "the window opened 3
// September and closed 10 September" is history, not a reopening.
const OPENS_CUE = '\\b((?:re)?opens?)\\b';
const openProsePattern = new RegExp(`${OPENS_CUE}[^.]{0,40}?${PROSE_DATE}`, 'gi');
const openIsoPattern = new RegExp(`${OPENS_CUE}[^.]{0,40}?${ISO_DATE}`, 'gi');

function findOpenedWindows(value, floor) {
  if (typeof value !== 'string') return [];
  const found = [];
  for (const match of value.matchAll(openProsePattern)) {
    const month = MONTHS.indexOf(match[3].toLowerCase()) + 1;
    if (month === 0) continue;
    found.push({iso: `${match[4]}-${String(month).padStart(2, '0')}-${match[2].padStart(2, '0')}`, match});
  }
  for (const match of value.matchAll(openIsoPattern)) {
    found.push({iso: `${match[2]}-${match[3]}-${match[4]}`, match});
  }
  return found.filter(({iso, match}) => {
    if (iso >= floor) return false;
    return !PAST_TENSE.test(clauseAround(value, match.index, match.index + match[0].length));
  });
}

// "ran 18 August to 1 September 2026" — a past-tense verb governing a range
// whose END is still ahead. Deliberately requires the range: a bare past verb
// beside a future date is ordinary, correct writing.
const backwardsPattern = new RegExp(
  `\\b(ran|was open|were open)\\b[^.]{0,24}?` +
    `(\\d{1,2})\\s+(${MONTH_NAMES})(?:\\s+\\d{4})?\\s*(?:to|–|-|until|through)\\s*${PROSE_DATE}`,
  'gi',
);

function findBackwardsWindows(text) {
  const found = [];
  if (typeof text !== 'string') return found;
  for (const match of text.matchAll(backwardsPattern)) {
    const day = Number(match[4]);
    const month = MONTHS.indexOf(match[5].toLowerCase()) + 1;
    const year = Number(match[6]);
    if (!month) continue;
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (iso >= today) found.push({iso, match});
  }
  return found;
}

const landscape = JSON.parse(fs.readFileSync(landscapePath, 'utf8'));
const errors = [];
const reopened = [];
let liveEntries = 0;
let factsRead = 0;
for (const category of landscape.categories ?? []) {
  for (const subcategory of category.subcategories ?? []) {
    for (const item of subcategory.items ?? []) {
      if (item.lifecycle === 'check') {
        for (const {iso, match} of findOpenedWindows(item.lifecycleNote, lapsedBefore(item))) {
          const clause = clauseAround(item.lifecycleNote, match.index, match.index + match[0].length);
          reopened.push(
            `${item.id}: published as lifecycle "check" while its own note says a window opened on ${iso}, which has passed — confirm the live state and move it to a live lifecycle or re-tense the note — "${clause}"`,
          );
        }
      }
      if (!LIVE_LIFECYCLES.has(item.lifecycle)) continue;
      liveEntries += 1;
      // The card's own machine-readable date. Nothing read this field, so an
      // entry could carry lifecycle "deadline" with a date two days gone and
      // every check stayed quiet — three of them were live on 2026-08-29.
      // Restricted to the two lifecycles where the date can only mean "this
      // shuts then": for "cohort" it may be a start date, and guessing there
      // would cost the precision that makes this worth running.
      if (
        (item.lifecycle === 'deadline' || item.lifecycle === 'closing') &&
        typeof item.lifecycleDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.lifecycleDate) &&
        item.lifecycleDate < lapsedBefore(item)
      ) {
        errors.push(
          `${item.id}: published as lifecycle "${item.lifecycle}" with lifecycleDate ${item.lifecycleDate}, which has passed`,
        );
      }
      for (const {iso, match} of findBackwardsWindows(item.lifecycleNote)) {
        const clause = clauseAround(item.lifecycleNote, match.index, match.index + match[0].length);
        errors.push(
          `${item.id}: lifecycleNote says a window is over that does not close until ${iso} — "${clause}"`,
        );
      }
      for (const fact of item.facts ?? []) {
        factsRead += 1;
        for (const {iso, match} of findBackwardsWindows(fact.value)) {
          const clause = clauseAround(fact.value, match.index, match.index + match[0].length);
          errors.push(
            `${item.id}: a fact says a window is over that does not close until ${iso} — "${clause}"`,
          );
        }
        for (const {iso, match} of findStaleDates(fact.value, lapsedBefore(item))) {
          const clause = clauseAround(fact.value, match.index, match.index + match[0].length);
          errors.push(
            `${item.id}: published as lifecycle "${item.lifecycle}" but still invites a reader to ${iso}, which has passed — "${clause}"`,
          );
        }
      }
    }
  }
}

// The hub half. A page's own front matter is its evidence, so the AoE grace
// reads the same prose the rules do.
function walkDocs(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkDocs(full);
    return /\.mdx?$/.test(entry.name) ? [full] : [];
  });
}

const docsRoot = path.join(process.cwd(), 'docs');
const pages = fs.existsSync(docsRoot)
  ? buildPages(
      walkDocs(docsRoot).map((file) => ({
        rel: path.relative(process.cwd(), file).split(path.sep).join('/'),
        source: fs.readFileSync(file, 'utf8'),
      })),
    )
  : [];
let livePages = 0;
for (const page of pages) {
  const fm = page.fm ?? {};
  const floor = statesAnywhereOnEarth({facts: [{value: fm.access}, {value: fm.access_deadline}]})
    ? yesterday
    : today;
  if (fm.access_status === 'check') {
    for (const field of ['access', 'access_deadline']) {
      for (const {iso, match} of findOpenedWindows(fm[field], floor)) {
        const clause = clauseAround(String(fm[field]), match.index, match.index + match[0].length);
        reopened.push(
          `${page.rel}: published as access_status "check" while its own ${field} says a window opened on ${iso}, which has passed — confirm the live state and move it to a live access_status or re-tense the prose — "${clause}"`,
        );
      }
    }
  }
  if (!LIVE_LIFECYCLES.has(fm.access_status)) continue;
  livePages += 1;
  for (const field of ['access', 'access_deadline']) {
    const value = fm[field];
    if (typeof value !== 'string') continue;
    for (const {iso, match} of findBackwardsWindows(value)) {
      const clause = clauseAround(value, match.index, match.index + match[0].length);
      errors.push(
        `${page.rel}: ${field} says a window is over that does not close until ${iso} — "${clause}"`,
      );
    }
    for (const {iso, match} of findStaleDates(value, floor)) {
      const clause = clauseAround(value, match.index, match.index + match[0].length);
      errors.push(
        `${page.rel}: published as access_status "${fm.access_status}" but its ${field} still invites a reader to ${iso}, which has passed — "${clause}"`,
      );
    }
  }
}

console.log(
  `stale deadlines — ${factsRead} facts on ${liveEntries} entries published as live, and the access prose of ${livePages} hub page(s) published the same way, measured against ${today}`,
);
if (reopened.length > 0) {
  console.log(
    `${reopened.length} entry/entries filed as "check" name a date their own prose says a window opened on, and that date has passed. Read these; nothing here fails on them yet:`,
  );
  for (const notice of reopened) console.log(`- ${notice}`);
}
if (errors.length > 0) {
  console.error(`Stale deadlines failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  console.error(
    'Re-check the source page. If the window really closed, move the entry off a live lifecycle and re-tense the fact; if a new cycle is open, quote its date. If a window has NOT closed yet, say so in the present tense — a reader told a funded route is finished does not apply.',
  );
  process.exit(1);
}
console.log(
  'Stale deadlines passed: no live entry points a reader at a date already gone, and none calls a window finished before it closes.',
);
