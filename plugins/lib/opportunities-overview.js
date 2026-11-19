// The /docs/opportunities overview, projected from the rows the Opportunity
// Navigator filters (see plugins/pillar-overviews.js, which writes the result
// to @generated/pillar-overviews/default/opportunities-overview.json for
// src/components/OpportunitiesOverview).
//
// WHY A PROJECTION. The page used to type its answers: a free API key named in
// the short answer, "such as A and B" under each reader, a blurb per shelf that
// named entries. Each went stale the day a row changed, and none of them was
// what the Navigator, the page every answer links to, then showed. Now every
// count and every list on the page is computed here, from the Navigator's own
// rows with the Navigator's own rules, so "All 221 routes open to students" is
// the number the Navigator lists for that answer.
//
// WHERE TO START IS IMPORTED. The short answer's picks come from
// suggestedStarts (plugins/lib/navigator-need.js), the function the
// Navigator's overview and answers use.
//
// THE NAVIGATOR'S OTHER RULES ARE COPIED, NOT IMPORTED. They live in TypeScript
// (src/data/opportunityFilters.ts and src/pages/opportunity-navigator.tsx),
// which a build plugin cannot require. Each copy below names its original:
// change the two together. The parts that are already CommonJS (who can
// apply, what a route answers) are required from the files the Navigator
// imports them from.
//
// WHAT IT CARRIES (since 2026-11-11). The page names its short answer's
// picks, links the Navigator's two questions and Closing soon once each with
// the counts said once ("746 free or low-cost of 1,127 listed"), and lists
// every shelf. Until then it also retold "Who are you?", "What do you need?"
// and "Closing soon" with lists of their own; the pages one click away are
// the answer, so those lists and their rules are gone.
//
// THE BUILD READS NO CLOCK. A pick is named only when the data says it is
// open without one; rebuilt on another day with the same data, this
// projection writes the same bytes.
//
// SMALL ON PURPOSE. The page ships this module whole, so it carries only what
// the page renders. Never the Navigator's rows: those are a module of their
// own.

const fs = require('fs');
const path = require('path');
const {AUDIENCE_SHORT_WORDS} = require('./audience');
const {NEED_VALUES, answersNeed, suggestedStarts} = require('./navigator-need');
const {newestChange, rowsOf, cardHref} = require('./dated-windows');
const {formatDay, isoDay} = require('./day-words');
const {COUNTRIES_NAMED, anyoneWords, formatCount, recordWords} = require('./explore-words');
const {isLive, isRetired} = require('./row-state');
const {projectOffers} = require('./opportunity-offers');
const {audienceRows} = require('./opportunity-audiences');

/** How many Featured rows the short answer names at most, one per need. */
const START_NOW = 4;
/** The pillar this page is the overview of (a category key in landscape.json). */
const PILLAR = 'opportunities';

/**
 * Each group in the few words the Navigator's results print after "Who can
 * apply:" (AUDIENCE_SHORT_LABELS in src/pages/opportunity-navigator.tsx).
 * audience.js's AUDIENCE_SHORT_WORDS says the same but for one word, which
 * the Navigator spells "organizations", so the page follows the Navigator.
 */
const NAVIGATOR_WORDS = {...AUDIENCE_SHORT_WORDS, organisations: 'organizations'};

// ---------------------------------------------------------------------------
// The Opportunity Navigator's rules.

/**
 * The routes the Navigator lists at all: an access record, a settled cost
 * that is not plain paid, and not withdrawn (`classified` in
 * src/pages/opportunity-navigator.tsx). The record's status is the row's
 * lifecycle as plugins/materials-index.js projects it, so row-state.js
 * answers whether it was withdrawn.
 */
function listedByNavigator(route) {
  return (
    route.access != null &&
    route.cost !== null &&
    route.cost !== 'paid' &&
    route.cost !== 'unknown' &&
    !isRetired({lifecycle: route.access.status})
  );
}

// ---------------------------------------------------------------------------
// Words, built here so the page renders them verbatim.

/** "A", "A and B", "A, B and C". */
function andList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Who can apply, in a few words each, from the route's own record: "Anyone
 * can apply", "For students and researchers" (the Navigator's own words for
 * each group, NAVIGATOR_WORDS), "Only in: Kenya, Ghana and Nigeria". When the
 * record names neither groups nor countries, the first sentence of its region
 * words; "not recorded" only when it has none. The same rules, and the same
 * record-words helper, as the area guides' "Ways in" (eligibilityWords,
 * plugins/lib/explore-words.js), which says "teachers" where the Navigator
 * says "educators". Never that a route is open to the reader: only its own
 * page can say that.
 */
function whoWords({audience, countries, region}) {
  const groupsRecorded = audience ?? [];
  const named = countries ?? [];
  const anyone = groupsRecorded.includes('anyone');
  const groups = groupsRecorded
    .filter((value) => value !== 'anyone')
    .map((value) => NAVIGATOR_WORDS[value] ?? value);
  const out = [];
  if (groups.length > 0) out.push(`For ${andList(groups)}`);
  // "No status needed", followed by the region's own words when they name a
  // limit (anyoneWords, plugins/lib/explore-words.js; round 3 E3).
  else if (anyone && named.length === 0) out.push(anyoneWords(region));
  if (named.length > 0) {
    const shown = named.slice(0, COUNTRIES_NAMED);
    const rest = named.length - shown.length;
    const where = rest > 0 ? `${shown.join(', ')} and ${formatCount(rest)} more` : andList(shown);
    out.push(`${anyone && groups.length === 0 ? 'Anyone in' : 'Only in'}: ${where}`);
  }
  if (out.length === 0) out.push(recordWords(region) ?? 'Who can apply is not recorded');
  return out;
}

/** The languages a row is taught in when one is not English, for the maps'
 * language tag; null for an English-only or unrecorded row. */
function otherThanEnglish(codes) {
  const list = (codes ?? []).filter(Boolean);
  return list.some((code) => String(code).split('-')[0].toLowerCase() !== 'en') ? list : null;
}

/** The slug Docusaurus gave a Markdown heading with this text (lower case,
 * punctuation dropped, each space a hyphen): the page typed each shelf
 * group's label as a ### heading until 2026-10-22, so a link to
 * #credits--access still lands on that group. */
function headingSlug(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** A group's heading keeps the id readers already link to when its label
 * changes: the key is the address, the label only a name. These are the ids
 * the three groups had until they were relabelled on 2026-11-11; a group
 * with no line here takes the slug of its label. */
const GROUP_HEADING_IDS = {
  'credits-access': 'credits--access',
  'programmes-pathways': 'programs--pathways',
  'funding-participation': 'funding--participation',
};

// ---------------------------------------------------------------------------

/**
 * @param {{siteDir: string, read: (file: string) => any}} input
 *   `read` returns a parsed file plugins/materials-index.js wrote.
 */
function projectOpportunitiesOverview({siteDir, read}) {
  const navigatorRows = read('opportunity-navigator-entries.json');
  const landscape = read('landscape.json');
  const summaries = read('shelf-summaries.json');
  const sectionPages = read('shelf-section-pages.json');
  const raw = JSON.parse(fs.readFileSync(path.join(siteDir, 'data', 'landscape.json'), 'utf8'));
  const registryFile = path.join(siteDir, 'data', 'retired-ids.json');
  const registry = fs.existsSync(registryFile) ? JSON.parse(fs.readFileSync(registryFile, 'utf8')) : {};
  // The data's newest date: what /closing-soon calls "our last update".
  const updated = newestChange({raw, landscape, registry});

  // A Navigator row's map row (for its logo, its language and whether a
  // maintainer named it as a place to start), by the address both share.
  const itemByHref = new Map();
  const shelfByHref = new Map();
  for (const row of rowsOf(landscape)) {
    itemByHref.set(cardHref(row, sectionPages), row.item);
    shelfByHref.set(cardHref(row, sectionPages), row.shelf);
  }

  // The rows the page names, each stored once; the lists hold their
  // positions in `routes`. A route is named once per part of the page: the
  // short answer and "Who are you?" share one set (the same routes led
  // "learning on my own" one screen below the short answer), and "What do
  // you need?" has its own, so a reader who jumps to their need still finds
  // it answered. Naming each route once on the whole page left Credits
  // empty: every open credit route had already been named for startups.
  const routes = [];
  const positionOf = new Map();
  const routeFor = (route, withReason, need = null) => {
    const item = itemByHref.get(route.permalink) ?? null;
    const langs = otherThanEnglish(item?.languageCodes?.length ? item.languageCodes : route.languages);
    const dated = route.access.status === 'cohort' || route.access.status === 'deadline';
    return {
      name: route.title,
      href: route.permalink,
      id: item?.id ?? route.permalink.split('/').filter(Boolean).pop(),
      logo: item?.logo ?? null,
      // Its shelf, for the icon a row without a logo draws (src/lib/entryGlyph.ts).
      shelf: route.shelf ?? shelfByHref.get(route.permalink) ?? null,
      cost: route.cost,
      who: whoWords(route.access),
      lifecycle: dated ? route.access.status : null,
      lifecycleDate: dated ? isoDay(route.access.deadline) : null,
      langs,
      // The short answer names the Featured rows, each with the record's
      // own words for who it suits ("Recommended for"), the day that was
      // last judged, and who and where, as the Navigator prints them: the
      // groups when the record names some, then its region sentence. A
      // route named there is named nowhere else in its part of the page.
      ...(withReason
        ? {
            // The answer to "What do you need?" this route is the
            // Navigator's first pick for, which the page names above it.
            need,
            reason: typeof route.recommendedFor === 'string' ? route.recommendedFor : null,
            reviewed: isoDay(route.landmarkReviewed),
            groups: (route.access.audience ?? [])
              .filter((value) => value !== 'anyone')
              .map((value) => NAVIGATOR_WORDS[value] ?? value),
            where: typeof route.access.region === 'string' && route.access.region.trim() !== '' ? route.access.region : null,
          }
        : {}),
    };
  };
  /** The first `limit` of `ranked` that no list above it in the same part of
   * the page (`seen`) has named, and whether any was passed over because one
   * had. */
  const nameNext = (ranked, limit, seen, {withReason = false, needs = []} = {}) => {
    const positions = [];
    let namedAbove = false;
    for (const [index, route] of ranked.entries()) {
      if (positions.length === limit) break;
      if (seen.has(route.permalink)) {
        namedAbove = true;
        continue;
      }
      seen.add(route.permalink);
      let position = positionOf.get(route.permalink);
      if (position === undefined) {
        position = routes.length;
        positionOf.set(route.permalink, position);
        routes.push(routeFor(route, withReason, needs[index] ?? null));
      }
      positions.push(position);
    }
    return {positions, namedAbove};
  };
  const namedForWho = new Set();

  const listed = navigatorRows.filter(listedByNavigator);

  // The short answer, named first: for each answer to "What do you need?",
  // in the Navigator's order, the Navigator's FIRST Featured row for it
  // (suggestedStarts, plugins/lib/navigator-need.js, on the rows that answer
  // lists) when that pick is open any time and free; an answer whose first
  // pick is not, or whose first start is a shelf's, is left out — never
  // replaced by a later pick, so this page and the Navigator one click away
  // never disagree about what comes first. START_NOW at most; each names the
  // answer it is the first pick for.
  //
  // WHY (round 3 critique, 2026-10-27, fix 3). Taking the first pick among
  // the free and open rows instead named Kaggle Notebooks for "use or run an
  // AI model", where the Navigator leads with Google AI Studio, and GitHub
  // Education for Teachers — an application with school verification — for
  // students, where it leads with the Student Developer Pack; and the page
  // said "one for each kind of need" over four of eight. Until 2026-10-27 it
  // named the first routes of the list order that were free and had no
  // country limit (PLLuM, AtCoder, Inclusive Design 24, OWASP Local
  // Chapters), a rule no Featured row passed (round 3, S1/E1).
  const startPicks = [];
  const startNeeds = [];
  for (const need of NEED_VALUES) {
    if (startPicks.length === START_NOW) break;
    const {tier, starts} = suggestedStarts(listed.filter((route) => answersNeed(route, need)), need, {today: updated});
    const first = starts[0]?.entry;
    if (tier !== 'editors' || first.access.status !== 'open' || first.cost !== 'free') continue;
    if (startPicks.includes(first)) continue;
    startPicks.push(first);
    startNeeds.push(need);
  }
  const {positions: start} = nameNext(startPicks, START_NOW, namedForWho, {withReason: true, needs: startNeeds});
  // Since 2026-10-30 "Who are you?" in the Navigator is a page per group
  // (/opportunity-navigator/for/<group>), whose rows are audienceRows
  // (plugins/lib/opportunity-audiences.js) over the same Navigator rows, so
  // a count here is the count on the page it links to.
  const {offers: navigatorOffers} = projectOffers({rows: navigatorRows, landscape});
  const groupPageRows = (value) => audienceRows(navigatorOffers, value);
  // The Navigator's view of the same promise: the page for anyone, refined
  // to what starts any time.
  const startNowCount = groupPageRows('anyone').filter((offer) => offer.access.status === 'open').length;

  // The Opportunities shelves, in the map's order, with the need each one
  // answers in the Navigator (the shelf decides, plugins/lib/navigator-need.js).
  const pillar = landscape.categories.find((category) => category.key === PILLAR);
  const shelves = {};
  for (const sub of pillar?.subcategories ?? []) {
    const summary = summaries[sub.key];
    shelves[sub.key] = {
      label: summary?.label ?? sub.label,
      count: summary?.count ?? 0,
      href: sectionPages[sub.key] ?? null,
    };
  }
  const groups = (pillar?.groups ?? []).map((group) => ({
    key: group.key,
    label: group.label,
    description: group.description ?? null,
    anchor: GROUP_HEADING_IDS[group.key] ?? headingSlug(group.label),
    shelves: (pillar.subcategories ?? []).filter((sub) => sub.group === group.key).map((sub) => sub.key),
  }));

  return {
    updatedWords: updated ? formatDay(updated) : null,
    startNowCount,
    // The counts the page says once (2026-11-11): what the Navigator lists,
    // of every Opportunities entry on the Landscape.
    offersTotal: navigatorOffers.length,
    listedTotal: rowsOf(landscape).filter((row) => row.pillar === PILLAR && isLive(row.item)).length,
    routes,
    start,
    shelves,
    groups,
  };
}

module.exports = {projectOpportunitiesOverview};
