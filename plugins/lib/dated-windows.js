// The catalogue's own dates, as three small projections: every dated window
// (/closing-soon), what was added lately (/new), and the handful of numbers
// the homepage's "What's new" strip prints. Pure functions of the generated
// modules plugins/materials-index.js writes plus data/landscape.json, so
// scripts/test-hub-time.mjs drives them with a fixture and plugins/time-pages.js
// only reads files and registers routes.
//
// WHY THESE EXIST (product-gaps audit, 2026-10-16). The hub recorded time and
// never showed it: 3,436 rows carry an `added` date and nothing a reader sees
// read it; 94 rows and pages carry a dated window and no page listed them in
// date order, so the Commonwealth Master's Scholarships (closing 20 Oct, for
// citizens of low- and middle-income Commonwealth countries) sat in a closed
// "Show the remaining" fold on the Opportunity Navigator while two windows
// closed that day. For a reader who cannot pay, a missed window often costs a
// year.
//
// THE BUILD READS NO CLOCK. Every dated window is listed, passed or not; the
// reader's clock (src/components/ClosingSoon) only annotates and regroups. A
// rebuild with no data change writes the same bytes on any day, and nothing in
// `npm run check` can pass or fail because a date went by. "Recently added"
// is the 30 days up to the NEWEST addition in the data, not up to today, for
// the same reason: the facts come from the data's own dates.
//
// NOTHING HERE RANKS. Windows are in date order, then name; additions newest
// first, then in the map's own order (pillar, shelf). A date is a fact, and
// the order of a fact is not a verdict on anything.

const {isLive} = require('./row-state');
const {DATED_LIFECYCLES, addDays, formatDay, isoDay, splitRecordedDate} = require('./window-dates');
const {AUDIENCE_SHORT_WORDS} = require('./audience');
const {whereToken} = require('./access-countries');

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * What a reader is looking for when they filter /closing-soon, by the shelf a
 * row sits on — the Opportunity Navigator's rule that "the shelf decides"
 * (plugins/lib/navigator-need.js), in the words the page offers.
 * Fellowships pay a stipend more often than not, so they sit with the money;
 * a mentorship season on the same shelf says what it is in its shelf label,
 * which every row prints. Startup and research credit is credit against a
 * cloud or API bill, so it stays with computing though its group is the
 * plans one.
 */
const KIND_FOR_SHELF = {
  'funding-grants': 'money',
  'fellowships-mentorships': 'money',
  'sponsored-training': 'training',
  'bootcamps-apprenticeships': 'training',
  'competitions-hackathons': 'events',
  'communities-networks': 'events',
  'startup-research-credits': 'compute',
};

/** A shelf the table above does not name answers by its manifest group. Every
 * Opportunities group has a line: a student or teacher plan is a plan, not
 * computing, which is what it was counted as while it shared a group with
 * the model and cloud shelves (until 2026-11-11). */
const KIND_FOR_GROUP = {
  'credits-access': 'compute',
  'plans-by-status': 'plans',
  'programmes-pathways': 'training',
  'funding-participation': 'money',
};

/** The kinds a reader can filter by, in the order the page offers them:
 * what a reader looks for, then `tools`, a service shutting down, which
 * has a chip of its own so the kinds add up to Everything. */
const KINDS = ['money', 'training', 'compute', 'plans', 'events', 'tools'];

/**
 * The kind of one row: every Resources row is something to learn from, every
 * Tools row with a date is a service closing, and an Opportunities row goes by
 * its shelf, then by its group. A group this file has no line for stops the
 * build: a guessed kind would file its rows under the wrong chip and say
 * nothing, which is how student plans came to be counted as computing.
 */
function kindFor({pillar, shelf, group}) {
  if (pillar === 'resources') return 'training';
  if (pillar === 'tools') return 'tools';
  const kind = KIND_FOR_SHELF[shelf] ?? KIND_FOR_GROUP[group];
  if (!kind) {
    throw new Error(
      `plugins/lib/dated-windows.js: no /closing-soon kind for the Opportunities shelf '${shelf}' in group '${group}' — add the group to KIND_FOR_GROUP (or the shelf to KIND_FOR_SHELF) with one of ${KINDS.join(', ')}`,
    );
  }
  return kind;
}

/** Every row of the generated landscape module, with where it sits. */
function rowsOf(landscape) {
  const rows = [];
  for (const category of landscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        rows.push({pillar: category.key, shelf: sub.key, shelfLabel: sub.label, group: sub.group, item});
      }
    }
  }
  return rows;
}

/** Where a reader meets the row's card: its own explained page, its shelf's
 * section page (a fraction of the weight of /landscape on a phone: 455 KiB
 * against 1,966 KiB, measured 2026-10-16), or the map itself. */
function cardHref(row, sectionPages) {
  const page = row.item.onSite?.[0]?.permalink;
  if (!row.item.external && page) return page;
  const home = sectionPages[row.shelf];
  if (home) return `${home}#shelf-entry-${row.item.id}`;
  return `/landscape?q=${encodeURIComponent(row.item.name)}#landscape-entry-${row.item.id}`;
}

/**
 * The sentence that says what the date means — its time zone, an earlier gate,
 * who may still join. A map row's own lifecycleNote; on a hub row, the words
 * its page's access_deadline carries after the date ("at 12:00 CET (noon) —
 * the Restack and CodeSupply funds"), first letter raised.
 */
function noteFor(item) {
  if (item.lifecycleNote) return item.lifecycleNote;
  if (item.external) return null;
  const {rest} = splitRecordedDate(item.lifecycleDate);
  if (!rest) return null;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

const MONTH_ABBR = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_WORD = '(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\\.?';
/** "close 15 November", "deadline of 15 September 2026", "due 18 October". */
const CLOSES_ON = new RegExp(
  `\\b(?:closes?|deadline(?: is| of)?|due)(?: on| by)? (?:(\\d{1,2}) ${MONTH_WORD}|${MONTH_WORD} (\\d{1,2}))(?:,? (\\d{4}))?`,
  'gi',
);

/**
 * The note's sentence that names an EARLIER closing than the row's date, or
 * null (fixes/opportunities C1, 2026-11-11): AnAIS's date is 20 November,
 * for Nepal residents, and its note says "International general
 * applications close 15 November" — a reader abroad must see that before
 * the 20th, not inside a fold. Only a closing verb tied to a day counts
 * ("opens 9 September" does not), and never a date the note says has
 * passed; a day without a year is in the row's year.
 * @param {string | null} note
 * @param {string} date  the row's YYYY-MM-DD
 * @returns {string | null}
 */
function earlierClosing(note, date) {
  if (!note) return null;
  for (const sentence of note.match(/[^.;]+[.;]?/g) ?? []) {
    if (/\bpassed\b|\bclosed\b/i.test(sentence)) continue;
    for (const match of sentence.matchAll(CLOSES_ON)) {
      const day = Number(match[1] ?? match[4]);
      const month = MONTH_ABBR.indexOf((match[2] ?? match[3]).slice(0, 3).toLowerCase());
      const year = match[5] ? Number(match[5]) : Number(date.slice(0, 4));
      if (month < 0 || day < 1 || day > 31) continue;
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (iso < date) return sentence.trim().replace(/;$/, '.');
    }
  }
  return null;
}

/** "4 December", "23–25 October", "December 11–12": a day or a day range
 * with its month, either order. */
const DAY_IN_NOTE = new RegExp(
  `(?:\\b(\\d{1,2})(?:\\s*[–-]\\s*(\\d{1,2}))? ${MONTH_WORD}|${MONTH_WORD} (\\d{1,2})(?:\\s*[–-]\\s*(\\d{1,2}))?)\\b`,
  'gi',
);
const APPLY_WORDS = /\b(?:applications?|registrations?|enrol(?:l)?ment|sign-?ups?)\b/i;
const CLOSING_WORDS = /\b(?:deadline|close[sd]?|closing|due|through|until)\b[^.;]{0,30}$/i;
const START_WORDS = /\b(?:starts?|begins?|runs?|from|kicks? off)\b[^.;]{0,25}$/i;

/**
 * What a cohort's date is, read from its own note, or null when the note does
 * not say (whole-site round, review 2, 2026-11-12): the lifecycle `cohort`
 * says only that the programme runs on set dates. AFB's date is the last day
 * to apply ("Applications … run to 4 December"), Skooldio's is the last day
 * of a cohort that runs 8–29 November, OpenCamp's is the day it starts. Only
 * the note's sentence that names the row's own day counts.
 *   'starts'   — "starts 27 September", "runs 23–25 October" (the first day)
 *   'apply-by' — "deadline 1 December", "closes for applications on 1 November",
 *                "applications … run to 4 December", "open through 29 October"
 *   'ends'     — the last day of a range ("8–29 November", "December 11–12")
 * @param {string | null | undefined} note
 * @param {string} date  the row's YYYY-MM-DD
 * @returns {'starts' | 'apply-by' | 'ends' | null}
 */
function cohortDateMeans(note, date) {
  if (!note || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = Number(date.slice(8, 10));
  const month = Number(date.slice(5, 7)) - 1;
  for (const sentence of note.match(/[^.;]+(?:[.;](?!\d)|$)/g) ?? []) {
    for (const match of sentence.matchAll(DAY_IN_NOTE)) {
      const first = Number(match[1] ?? match[5]);
      const second = match[2] ?? match[6] ? Number(match[2] ?? match[6]) : null;
      const named = MONTH_ABBR.indexOf((match[3] ?? match[4]).slice(0, 3).toLowerCase());
      if (named !== month || (first !== day && second !== day)) continue;
      const before = sentence.slice(0, match.index);
      if (CLOSING_WORDS.test(before) || (APPLY_WORDS.test(before) && /\b(?:to|by)\s*$/i.test(before))) return 'apply-by';
      if (second === day && first !== day) return 'ends';
      if (second !== null || START_WORDS.test(before)) return 'starts';
    }
  }
  return null;
}

/** What you get, in the record's words: its benefit fact, else its summary. */
function benefitOf(item) {
  const fact = (item.facts ?? []).find((entry) => entry.kind === 'benefit' && typeof entry.value === 'string');
  return (fact ? fact.value : item.summary ?? '').trim() || null;
}

/**
 * Every dated window on the map, soonest first. A row qualifies when its
 * lifecycle is a deadline, a closing date or a cohort and its date reads as a
 * day: a map row's lifecycleDate, or a hub page's access_deadline (which
 * materials-index carries as the hub row's lifecycleDate). Passed windows are
 * included: only the reader's clock can say which they are.
 *
 * @param {object} input
 * @param {object} input.landscape     the generated materials-index landscape module
 * @param {Record<string, string>} input.sectionPages  shelf key → its section page
 * @param {Record<string, object[]>} [input.facts]  the deferred facts (landscape-facts.json)
 * @param {(item: object) => boolean} input.anywhereOnEarth  whether a row's own
 *   evidence dates its window Anywhere on Earth (scripts/lib/deadline-clock.mjs)
 */
function datedWindows({landscape, sectionPages, facts = {}, anywhereOnEarth}) {
  const windows = [];
  for (const row of rowsOf(landscape)) {
    const {item} = row;
    if (!DATED_LIFECYCLES.has(item.lifecycle)) continue;
    const date = isoDay(item.lifecycleDate);
    if (!date) continue;
    const withFacts = item.facts?.length ? item : {...item, facts: facts[item.id] ?? []};
    const audience = item.access?.audience?.length ? item.access.audience : null;
    windows.push({
      id: item.id,
      name: item.name,
      pillar: row.pillar,
      shelf: row.shelf,
      shelfLabel: row.shelfLabel,
      kind: kindFor(row),
      lifecycle: item.lifecycle,
      date,
      aoe: Boolean(anywhereOnEarth(withFacts)) || undefined,
      note: noteFor(item),
      // What it gives, and an earlier closing its note names (C1), so a
      // compact row answers "what, who, where, when" without opening it.
      get: benefitOf(withFacts),
      earlier: earlierClosing(noteFor(item), date) ?? undefined,
      ...(item.lifecycle === 'cohort' && cohortDateMeans(noteFor(item), date) ? {means: cohortDateMeans(noteFor(item), date)} : {}),
      where: whereToken({region: item.access?.region ?? '', countries: item.access?.countries ?? [], excludedCountries: item.access?.excludedCountries ?? []}),
      region: item.access?.region ?? null,
      audience,
      countries: item.access?.countries?.length ? item.access.countries : undefined,
      excludedCountries: item.access?.excludedCountries?.length ? item.access.excludedCountries : undefined,
      cost: item.cost ?? 'unknown',
      costNote: item.costNote ?? undefined,
      // The provider's own page for the thing, never the evidence URL: one
      // lifecycleEvidence URL is a Firestore API endpoint, and six are PDFs.
      url: item.officialUrl ?? item.primarySourceUrl ?? null,
      // The day someone read the window off the official page.
      checked: item.lifecycleEvidence?.checked ?? item.accessChecked ?? item.lastChecked ?? null,
      href: cardHref(row, sectionPages),
      hub: !item.external || undefined,
      // For the name's language marking (src/components/EntryName).
      homepage: item.officialUrl ?? undefined,
      langs: item.languageCodes?.length ? item.languageCodes : undefined,
    });
  }
  windows.sort((a, b) => byCodeUnit(a.date, b.date) || byCodeUnit(a.name, b.name) || byCodeUnit(a.id, b.id));
  return windows;
}

/** The newest date the catalogue carries of any kind a person sets when they
 * add, re-read or retire something: `added`, every `checked`, `linksChecked`,
 * `landmarkReviewed`, a hub page's `last_checked` (its row's lastChecked) and
 * a registry entry's `removed`. Never `lifecycleDate`, which is a window's
 * date, often in the future. */
const CHANGE_KEYS = new Set(['added', 'checked', 'linksChecked', 'landmarkReviewed', 'removed']);

function newestChange({raw, landscape, registry = {}}) {
  let newest = null;
  const consider = (value) => {
    const day = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? isoDay(value) : null;
    if (day && (newest === null || day > newest)) newest = day;
  };
  const walk = (value, key) => {
    if (Array.isArray(value)) {
      for (const entry of value) walk(entry, key);
    } else if (value && typeof value === 'object') {
      for (const [childKey, child] of Object.entries(value)) walk(child, childKey);
    } else if (CHANGE_KEYS.has(key)) {
      consider(value);
    }
  };
  walk(raw, null);
  for (const namespace of ['landscape', 'shelves']) walk(registry[namespace] ?? {}, null);
  for (const row of rowsOf(landscape)) {
    if (!row.item.external) consider(row.item.lastChecked);
  }
  return newest;
}

/** The non-English languages a row is taught in, first-seen order. */
function otherLanguages(codes) {
  const seen = new Set();
  const out = [];
  for (const code of codes ?? []) {
    const base = String(code).split('-')[0].toLowerCase();
    if (base === 'en' || seen.has(base)) continue;
    seen.add(base);
    out.push(code);
  }
  return out;
}

/** A name with a character outside Latin script, whose language marking
 * (src/lib/nameLanguage.ts) may need the homepage's country domain. Only
 * those names carry the homepage (105 of the 1,088 rows of 2026-09-25): on
 * every row the field was 44 KiB of a module a phone downloads. */
const NON_LATIN = /[^\u0000-ɏḀ-ỿ -⁯₠-⃏]/;

/**
 * What was added in the `days` days up to the newest addition, newest first.
 * Only map rows carry `added` (a hub row's page has no such field), and only
 * live ones are listed: a row added and then withdrawn is not news.
 *
 * No summary: a row's name, shelf, cost and language say what it is at a
 * glance, and its card — one tap — says the rest. Measured on the 1,088 rows
 * of 2026-09-25, the summaries were 140 KiB raw (52 KiB gzip) of the module,
 * and the page's HTML would have carried them again, for a page whose job is
 * "what is new". Without them the module is 39 KiB gzip.
 *
 * @returns {{from: string, to: string, days: number, total: number,
 *   shelves: Record<string, {label: string, pillar: string}>,
 *   homes: Record<string, string>, items: object[]}}
 */
function recentlyAdded({landscape, raw, sectionPages, days = 30}) {
  const addedById = new Map();
  for (const category of raw.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) {
        if (item.id && isoDay(item.added)) addedById.set(item.id, isoDay(item.added));
      }
    }
  }
  const rows = rowsOf(landscape).filter((row) => isLive(row.item) && addedById.has(row.item.id));
  const to = rows.reduce((newest, row) => {
    const added = addedById.get(row.item.id);
    return newest === null || added > newest ? added : newest;
  }, null);
  if (to === null) return {from: null, to: null, days, total: 0, shelves: {}, homes: {}, items: []};
  const from = addDays(to, -(days - 1));
  // The map's own order, so a day's additions read the way the map does.
  const order = new Map(rowsOf(landscape).map((row, index) => [row.item.id, index]));
  const shelves = {};
  const homes = {};
  const items = [];
  for (const row of rows) {
    const added = addedById.get(row.item.id);
    if (added < from) continue;
    shelves[row.shelf] = {label: row.shelfLabel, pillar: row.pillar};
    if (sectionPages[row.shelf]) homes[row.shelf] = sectionPages[row.shelf];
    const langs = otherLanguages(row.item.languageCodes);
    items.push({
      id: row.item.id,
      name: row.item.name,
      added,
      shelf: row.shelf,
      cost: row.item.cost ?? 'unknown',
      langs: langs.length ? langs : undefined,
      homepage: NON_LATIN.test(row.item.name) ? (row.item.officialUrl ?? undefined) : undefined,
    });
  }
  items.sort((a, b) => byCodeUnit(b.added, a.added) || order.get(a.id) - order.get(b.id));
  return {from, to, days, total: items.length, shelves, homes, items};
}

/**
 * The first sentence of a record's eligibility sentence, for a line with room
 * for one, marked as an excerpt when the record says more: "Open to enrolled
 * students worldwide with proof of enrolment; general working adults are
 * excluded. …". A sentence ends at a full stop after a lower-case letter, a
 * digit or a closing bracket or quote, before a capital or the end, so
 * "U.S. House" and "U.S.-based" stay whole.
 *
 * Until the round 2 review (2026-10-25) a semicolon ended it too, which cut
 * off the limit that so often follows one ("…; general working adults are
 * excluded", "…; National Awards also need U.S. citizenship"), and nothing
 * said the line was cut, so it read as the whole rule.
 */
function firstSentence(text) {
  const trimmed = text.trim();
  const match = /^.*?[a-z0-9)\]'"’”]\.(?=\s+[A-Z(“"]|\s*$)/.exec(trimmed);
  const sentence = (match ? match[0] : trimmed).trim();
  return sentence.length < trimmed.length ? `${sentence} …` : sentence;
}

/** How many named deadlines the homepage strip carries: enough that a build
 * read a week or two later still has three ahead of the reader's day, and few
 * enough that the module stays a few kilobytes. */
const PULSE_NEXT_LIMIT = 12;

/** How many additions the homepage names. */
const PULSE_LATEST_LIMIT = 5;

/**
 * The additions the homepage names under "Recently added" (2026-11-11): from
 * /new's own list, so the newest day first, and within a day one row from
 * each pillar in turn, a shelf once — the first five rows of /new are
 * usually one shelf (four of the five on 1 Nov 2026 were personal bots), and
 * a homepage that says "recently added" should show what kinds of thing
 * were. Nothing is chosen by hand: the order inside a pillar is /new's.
 * When a day runs out of new shelves its remaining rows fill in, then the
 * day before.
 */
function latestAdded(recent, limit = PULSE_LATEST_LIMIT) {
  const picked = [];
  const shelves = new Set();
  const days = [...new Set(recent.items.map((item) => item.added))];
  const pillarOf = (item) => recent.shelves[item.shelf]?.pillar ?? '';
  for (const day of days) {
    const rows = recent.items.filter((item) => item.added === day);
    const pillars = [...new Set(rows.map(pillarOf))];
    // First a row from a shelf not shown yet, pillar by pillar; then, if the
    // day still has rows and there is room, the rest in /new's order.
    for (const fresh of [true, false]) {
      let found = true;
      while (found && picked.length < limit) {
        found = false;
        for (const pillar of pillars) {
          if (picked.length >= limit) break;
          const row = rows.find((item) => pillarOf(item) === pillar && !picked.includes(item) && (!fresh || !shelves.has(item.shelf)));
          if (!row) continue;
          picked.push(row);
          shelves.add(row.shelf);
          found = true;
        }
      }
    }
    if (picked.length >= limit) break;
  }
  return picked;
}

/**
 * The homepage strip's facts. `added` is a per-day count over the same span
 * /new lists, so the reader's clock can say "added in the last 30 days" and
 * the page it links to holds every one of them; `windows` is each dated
 * window's day (and whether it runs on Anywhere-on-Earth time), so the
 * reader's clock can count what closes in the next 14 days. Both are a few
 * hundred bytes: the home route must stay light.
 *
 * `next` (2026-10-25, HOME-4) names the first application deadlines on or
 * after our last update, in /closing-soon's order, so the strip can say which
 * three close next on the reader's day: the name, the day, its card here, and
 * who can apply in the record's own words (its first sentence, the line
 * /closing-soon prints in full), or the recorded groups when there is no
 * sentence. Only deadlines: a cohort's date is not a closing, and a tool being
 * shut down takes no applications.
 *
 * `latest` (2026-11-11) names five of the newest additions in /new's row
 * design (latestAdded): the cell under "Recently added" held a count and
 * about 120px of nothing. `languageName` gives a language code its own name
 * (src/data/languageEndonyms.json, read by plugins/time-pages.js). `dispatch`
 * is the newest Updates post's day and description, when the caller has one.
 */
function hubPulse({windows, recent, updated, languageName = (code) => code, dispatch = null}) {
  const perDay = new Map();
  for (const item of recent.items) perDay.set(item.added, (perDay.get(item.added) ?? 0) + 1);
  return {
    updated,
    added: {
      from: recent.from,
      to: recent.to,
      total: recent.total,
      days: [...perDay.entries()].sort((a, b) => byCodeUnit(b[0], a[0])),
    },
    latest: latestAdded(recent).map((item) => {
      const shelf = recent.shelves[item.shelf];
      const home = recent.homes[item.shelf];
      const langs = item.langs ?? [];
      return {
        id: item.id,
        name: item.name,
        // The address /new gives the row (RecentlyAdded's cardHref).
        href: home ? `${home}#shelf-entry-${item.id}` : `/landscape?q=${encodeURIComponent(item.name)}#landscape-entry-${item.id}`,
        pillar: shelf.pillar,
        shelf: shelf.label,
        cost: item.cost,
        // /new's own language tag: the one language by its own name, or how
        // many there are.
        ...(langs.length === 1 ? {language: {text: languageName(langs[0]), lang: langs[0]}} : {}),
        ...(langs.length > 1 ? {language: {text: `${langs.length} languages besides English`}} : {}),
        ...(langs.length ? {lang: langs[0]} : {}),
        ...(item.homepage ? {homepage: item.homepage} : {}),
      };
    }),
    ...(dispatch ? {dispatch} : {}),
    windows: windows.map((window) => (window.aoe ? [window.date, window.lifecycle, 1] : [window.date, window.lifecycle])),
    next: windows
      .filter((window) => window.lifecycle === 'deadline' && (updated === null || window.date >= updated))
      .slice(0, PULSE_NEXT_LIMIT)
      .map((window) => {
        const groups = (window.audience ?? []).map((value) => AUDIENCE_SHORT_WORDS[value] ?? value).join(', ');
        const who = window.region ? firstSentence(window.region) : groups ? `${groups.charAt(0).toUpperCase()}${groups.slice(1)}.` : null;
        return {
          id: window.id,
          name: window.name,
          date: window.date,
          ...(window.aoe ? {aoe: true} : {}),
          href: window.href,
          who,
          // The label over `who` (round 3, 2026-10-26). The line comes from
          // the record's region sentence whenever it has one, and that field
          // says who and where ("Grade 9 to 12 students at schools in the
          // U.S. …") or only where ("In person in Espoo, Finland." for
          // Junction, whose audience is anyone), so it is labelled for both.
          // Only a line made from the recorded groups is "Who can apply".
          ...(window.region ? {whoLabel: 'Who and where'} : {}),
          // What EntryName needs to mark a name's language, as /closing-soon
          // does: the first language besides English, and the homepage only
          // for a non-Latin name (its country domain can tell the language).
          ...((window.langs ?? []).some((code) => !code.startsWith('en'))
            ? {lang: window.langs.find((code) => !code.startsWith('en'))}
            : {}),
          ...(window.homepage && NON_LATIN.test(window.name) ? {homepage: window.homepage} : {}),
        };
      }),
  };
}

// ------------------------------------------------------------------ calendar

/** RFC 5545 TEXT: backslash, semicolon and comma escaped, newlines as \n. */
function icsText(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Lines longer than 75 octets fold onto continuation lines starting with a
 * space (RFC 5545 §3.1), never inside a multi-byte character. */
function foldLine(line) {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const out = [];
  let current = '';
  let size = 0;
  let limit = 75;
  for (const char of line) {
    const width = Buffer.byteLength(char, 'utf8');
    if (size + width > limit) {
      out.push(current);
      current = '';
      size = 0;
      limit = 74; // the leading space counts
    }
    current += char;
    size += width;
  }
  out.push(current);
  return out.join('\r\n ');
}

const COST_WORDS = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

/**
 * One window as a VEVENT: an all-day event on its date, with a reminder three
 * days before. The text says what the page says — the note, who can apply,
 * the cost as recorded, the day the date was read — and that the official
 * page decides. DTSTAMP is that day too, never the build's clock, so the file
 * is the same on every rebuild.
 */
function icsEvent(window, site) {
  const day = window.date.replace(/-/g, '');
  const next = addDays(window.date, 1).replace(/-/g, '');
  const stamp = `${(window.checked ?? window.date).replace(/-/g, '')}T000000Z`;
  const what =
    window.lifecycle === 'cohort' ? 'Cohort date' : window.lifecycle === 'closing' ? 'Service closes' : 'Closes';
  const description = [
    // The note speaks in the present tense of the day it was read, so it says
    // which day: a calendar keeps the event long after "is open" stopped
    // being true (promises judge, 2026-10-17).
    window.note && window.checked ? `Our note, as read on ${formatDay(window.checked)}: ${window.note}` : window.note,
    window.aoe ? 'The date is Anywhere on Earth time (UTC−12).' : null,
    window.region ? `Who can apply: ${window.region}` : null,
    `Cost as recorded: ${COST_WORDS[window.cost] ?? window.cost}${window.costNote ? ` (${window.costNote})` : ''}`,
    window.checked ? `Read on the official page on ${formatDay(window.checked)}. Dates move: check the official page before you apply.` : null,
    window.url ? `Official page: ${window.url}` : null,
    `Listed on AI Coding for All: ${site}/closing-soon`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const lines = [
    'BEGIN:VEVENT',
    // The window and its day, at this site: a re-dated window is a new event
    // in a subscribed calendar, the same one rebuilt is the same event.
    `UID:${window.id}-${day}@${site.replace(/^https?:\/\//, '')}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${icsText(`${what}: ${window.name}`)}`,
    `DESCRIPTION:${icsText(description)}`,
    ...(window.url ? [`URL:${window.url}`] : []),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER;RELATED=START:-P3D',
    `DESCRIPTION:${icsText(`${what} in 3 days: ${window.name}`)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
  return lines;
}

/** A whole calendar of windows, CRLF line ends, folded. */
function icsCalendar(windows, site, name) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AI Coding for All//Closing soon//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(name)}`,
    ...windows.flatMap((window) => icsEvent(window, site)),
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

/** The calendar file's path for one window, under the site root. The id is a
 * catalogue id (lower-case words and hyphens), so it is a safe file name. */
function icsPath(window) {
  return `closing-soon/${window.id}.ics`;
}

/** The one file with every window in it — the same list the page shows, none
 * dropped by date, because the build has no today. */
const ICS_ALL_PATH = 'closing-soon/all-dates.ics';

module.exports = {
  COST_WORDS,
  ICS_ALL_PATH,
  KINDS,
  KIND_FOR_GROUP,
  KIND_FOR_SHELF,
  cardHref,
  datedWindows,
  cohortDateMeans,
  earlierClosing,
  foldLine,
  hubPulse,
  latestAdded,
  icsCalendar,
  icsEvent,
  icsPath,
  icsText,
  kindFor,
  newestChange,
  noteFor,
  otherLanguages,
  recentlyAdded,
  rowsOf,
};
