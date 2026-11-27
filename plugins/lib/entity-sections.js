// The three sections every /made-by/<slug> page leads with (Tools, Learn and
// Ways in) and the picks in its "Start here" card, projected at build from the
// rows plugins/lib/entity-gather.js has already found to be the
// organization's own.
//
// WHY A FILE OF ITS OWN. entity-gather.js answers "whose is this?" and
// describes what exists, so the row-state matrix gives it !isTombstone and
// nothing else (scripts/test-learning-filter.mjs holds it to that). These
// sections answer a reader's next question, "what can I use, learn or apply
// to now?", and that needs isRetired and isLive: a withdrawn course goes last
// in its group, a retired program is never listed as open, and a course by
// someone else counts only while /learning still lists it. A different
// question is a different row in the matrix, so it lives here.
//
// OFFICIAL FIRST. An organization's member rows are its own, and every
// section lists them first. Learn then adds the Hub's own guides that teach
// them (entity-gather's teaching list) and, last, live resources by others
// whose `about` names one of its tools: the reverse of the authored `about`
// edge, as plugins/lib/relationships.js derives it for a tool's card. A page
// already in the teaching list is not listed again among the others.
//
// A WAY IN A READER CAN TAKE. A reader scans openings for one they can use,
// so in Ways in the ones marked "Paid" or "Cost unknown" go last among the
// open ones and among the dated ones (the area guides put paid last the same
// way: explore-model's ownThenPaidLast). The "Start here" card points at one
// way in, so it takes the first open or dated one that is neither, and whose
// access record names no countries, open to anyone before one that names no
// group, before one made for a group; only when there is none does it take
// the first open or dated one at all. Its Try pick is the best-known tool
// not marked "Paid", or none: a free tool nobody knows is not a first step.
//
// WELL-KNOWN FIRST, NEVER BY SIZE. Inside a group, and the groups among
// themselves by their best row: the Featured rows (landmark or recommendedFor), then
// rows with a measured adoption figure, then rows we wrote a guide for (hub
// rows), then the rest; each step by name, in the code-unit order every page
// renders in (compareRowNames). A withdrawn row goes last. Groups go by their
// best row, then in the shelves' own order, because a page shows its first
// few groups and folds the rest: in shelf order alone, a pick on a later
// shelf would sit folded behind groups of lesser-known rows.
//
// THE BUILD READS NO CLOCK (plugins/lib/dated-windows.js says why). An
// opportunity is open when its lifecycle is `open` (standing), or when it is
// a dated window (deadline, closing or cohort, with a day) whose day is on or
// after the newest date anywhere in the data (newestChange, the date
// /closing-soon calls "our last update"). A window whose day is before that
// had passed by our last update, and goes with the retired ones under
// "Closed or ended". `check`, no lifecycle, or a window with no day is "status
// unclear": never called closed, since about half of the `check` notes
// describe a call that is still running. DeadlineNote marks a date the
// reader's own clock has passed, after mount.
//
// Everything a row ships is what the page prints: no summary, no facts, no
// evidence (those stay on the row's own card, one tap away).

const fs = require('fs');
const path = require('path');
const {isLive, isRetired} = require('./row-state');
const {compareRowNames, createRowHref} = require('./row-href');
const {DATED_LIFECYCLES, formatDay, isoDay} = require('./window-dates');
const {newestChange} = require('./dated-windows');
const {eligibilityWords} = require('./explore-words');
const {openToAnyone} = require('./access-countries');

/** The registry's one standing lifecycle (data/explore/registry.json
 * `opportunities.standingLifecycles`): open, with no date to miss. */
const STANDING = 'open';

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The costs CostTag says as "Paid" and "Cost unknown". A row with no cost
 * recorded is unknown too: absence never means free (costCounts, CostTag). */
const PAID_OR_UNKNOWN = new Set(['paid', 'unknown']);

function paidOrUnknown(item) {
  return !item.cost || PAID_OR_UNKNOWN.has(item.cost);
}

/** Its access record names no countries: neither the only ones it is open to
 * nor ones it shuts out. A row with no access record names none. */
function namesNoCountries(item) {
  const access = item.access ?? {};
  const listed = (value) => Array.isArray(value) && value.length > 0;
  return !listed(access.countries) && !listed(access.excludedCountries);
}

/** 0 a Featured row, 1 a measured adoption figure, 2 a row we wrote a
 * guide for, 3 the rest; a withdrawn row after all of them. */
function knownRank(item) {
  if (isRetired(item)) return 4;
  if (item.landmark || item.recommendedFor) return 0;
  if (item.adoption) return 1;
  if (!item.external) return 2;
  return 3;
}

function compareKnown(a, b) {
  return knownRank(a) - knownRank(b) || compareRowNames(a.name, b.name) || byCodeUnit(a.id, b.id);
}

/**
 * One build's row addresses, by the rule every derived row link follows
 * (plugins/lib/row-href.js): a hub row opens our page about it, a map-only
 * row its card on the page that holds its shelf, which works without
 * JavaScript.
 */
function rowHrefFor(joinedLandscape, sectionPageForShelf) {
  const index = new Map();
  for (const category of joinedLandscape.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      for (const item of shelf.items ?? []) {
        if (index.has(item.id)) continue;
        index.set(item.id, {
          kind: item.external ? 'map-only' : 'hub',
          id: item.id,
          name: item.name,
          permalink: item.external ? null : item.onSite?.[0]?.permalink ?? null,
          shelfKey: shelf.key,
        });
      }
    }
  }
  return createRowHref(index, sectionPageForShelf ?? {});
}

/** The newest date the data carries (dated-windows.js newestChange, read the
 * way plugins/time-pages.js reads it), or null when it carries none. */
function dataUpdated({siteDir, raw, joinedLandscape}) {
  const file = path.join(siteDir, 'data', 'retired-ids.json');
  const registry = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  return newestChange({raw, landscape: joinedLandscape, registry});
}

/** What one listed row ships: its name, address, mark and cost, and the
 * labels the page prints after them. */
function rowStub(item, rowHref, {track = false, languages = false} = {}) {
  const row = {id: item.id, name: item.name, href: rowHref(item.id)};
  if (item.logo) row.logo = item.logo;
  if (item.cost) row.cost = item.cost;
  if (track && item.track) row.track = item.track;
  if (languages && Array.isArray(item.languageCodes) && item.languageCodes.length > 0) {
    row.lang = [...item.languageCodes];
  }
  return row;
}

/**
 * A tool's or course's availability, for DeadlineNote to say in the maps'
 * words ("Retired", "Closes 5 Nov 2026", "Status unclear"). Shipped only when
 * there is something to say. A tool's `check` records version churn rather
 * than whether it still works, and the maps print nothing for it either.
 * The day goes with it only for a window or a withdrawal: a `check` row's
 * day is when something about it changed (a repository archived, say), which
 * no map prints and a reader could not place.
 */
function withStatus(row, item, pillar) {
  const lifecycle = item.lifecycle;
  if (!lifecycle || lifecycle === STANDING) return row;
  if (pillar === 'tools' && lifecycle === 'check') return row;
  row.lifecycle = lifecycle;
  const day = DATED_LIFECYCLES.has(lifecycle) || isRetired(item) ? isoDay(item.lifecycleDate) : null;
  if (day) row.lifecycleDate = day;
  return row;
}

/** The pillar's shelves as groups, each group's rows well-known first, and
 * the groups ordered by their best row, then in the shelves' own order. */
function groupsOf(shelves, pillar, toRow) {
  return shelves
    .filter((shelf) => shelf.categoryKey === pillar)
    .map((shelf, index) => {
      const items = [...shelf.items].sort(compareKnown);
      return {
        index,
        best: Math.min(...items.map(knownRank)),
        group: {key: shelf.key, label: shelf.label, rows: items.map(toRow)},
      };
    })
    .sort((a, b) => a.best - b.best || a.index - b.index)
    .map((entry) => entry.group);
}

/** "About Gemini CLI", "About Gemini CLI and Jules", "About A, B and C". */
function aboutWords(names) {
  const list =
    names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `About ${list}`;
}

/** Live resources by others whose `about` names one of these tools, less the
 * pages Learn already lists as our own guides (`teachingHrefs`): one page is
 * listed once. */
function othersAbout({joinedLandscape, memberIds, toolNames, rowHref, teachingHrefs}) {
  const seen = new Set();
  const found = [];
  for (const category of joinedLandscape.categories ?? []) {
    if (category.key !== 'resources') continue;
    for (const shelf of category.subcategories ?? []) {
      for (const item of shelf.items ?? []) {
        if (seen.has(item.id) || memberIds.has(item.id) || !isLive(item)) continue;
        const about = [...new Set((item.aboutRows ?? []).map((target) => target.id))].filter((id) =>
          toolNames.has(id),
        );
        if (about.length === 0) continue;
        seen.add(item.id);
        found.push({item, about: about.map((id) => toolNames.get(id))});
      }
    }
  }
  return found
    .sort((a, b) => compareKnown(a.item, b.item))
    .map(({item, about}) => ({...rowStub(item, rowHref, {languages: true}), about: aboutWords(about)}))
    .filter((row) => !teachingHrefs.has(row.href));
}

/** Who can apply, in the words the area guides use (eligibilityWords): the
 * row's audience, then its countries, then its own region or eligibility
 * words. A map row's facts live in landscape-facts.json, passed as `facts`. */
function whoCanApply(item, facts) {
  const access = item.access ?? {};
  const own = Array.isArray(item.facts) && item.facts.length > 0 ? item.facts : facts?.[item.id] ?? [];
  const eligibility =
    own.find((fact) => fact?.kind === 'eligibility' && typeof fact.value === 'string')?.value ?? null;
  const audience = Array.isArray(access.audience) ? access.audience : [];
  const countries = Array.isArray(access.countries) ? access.countries : [];
  const region = typeof access.region === 'string' && access.region.trim() !== '' ? access.region.trim() : null;
  const words = eligibilityWords({audience, countries, region, eligibility});
  // A way in for a group keeps the limit its record states on where (round 3
  // refinement, fix 3): eligibilityWords says only "For <groups>" once the
  // record names one, so 46 ways in on 13 organization pages hid it — GitHub
  // Education for Teachers, a Featured row, read "For teachers and
  // researchers" where its record says "No complete teacher-programme country
  // list is published; school verification, trade controls and sanctions
  // apply", and Kiro for Startups hid its exclusion list. The region is
  // quoted whole, as the Navigator and a tool's "Who can use it" quote it:
  // cut at its first sentence or 110 characters (recordWords) it lost the
  // very country list on 33 of the 46 ("…exclude applicants established or
  // operating…") and read "U.S" for "U.S. 501(c)(3) organisations …". Only
  // its closing full stop goes, as every other "Who can apply" phrase has
  // none. Not when the region says it is open to all (openToAnyone, the
  // test "No status needed" uses) or a country list already says where.
  if (region && countries.length === 0 && audience.some((value) => value !== 'anyone') && !openToAnyone({region})) {
    words.push(region.replace(/(^|[^A-Z])\.$/, '$1'));
  }
  return words;
}

/**
 * The organization's opportunities: `list` is open ones (standing, then
 * dated windows soonest first; in each part the paid or cost-unknown ones
 * last), then the ones whose status is unclear; `closed` is retired programs
 * and windows that had passed by `updated`. `pick` is the card's way in (see
 * A WAY IN A READER CAN TAKE above), never the "Start here" row; the page
 * reads it from `start`, so it is not shipped with the list.
 */
function waysIn({shelves, updated, rowHref, facts, startId}) {
  const open = [];
  const dated = [];
  const unclear = [];
  const closed = [];
  for (const shelf of shelves) {
    if (shelf.categoryKey !== 'opportunities') continue;
    for (const item of shelf.items) {
      const row = {...rowStub(item, rowHref), shelf: shelf.label, who: whoCanApply(item, facts)};
      const day = DATED_LIFECYCLES.has(item.lifecycle) ? isoDay(item.lifecycleDate) : null;
      if (isRetired(item)) {
        closed.push({item, row: {...row, state: 'closed', ended: 'Retired'}});
      } else if (item.lifecycle === STANDING) {
        open.push({item, row: {...row, state: 'open'}});
      } else if (day && updated && day < updated) {
        closed.push({item, row: {...row, state: 'closed', ended: `Date passed — ${formatDay(day)}`}});
      } else if (day) {
        dated.push({item, day, row: {...row, state: 'dated', lifecycle: item.lifecycle, lifecycleDate: day}});
      } else {
        unclear.push({item, row: {...row, state: 'unclear'}});
      }
    }
  }
  const known = (a, b) => compareKnown(a.item, b.item);
  const paidLast = (a, b) => Number(paidOrUnknown(a.item)) - Number(paidOrUnknown(b.item));
  open.sort((a, b) => paidLast(a, b) || known(a, b));
  dated.sort((a, b) => paidLast(a, b) || byCodeUnit(a.day, b.day) || known(a, b));
  unclear.sort(known);
  closed.sort(known);
  const takeable = [...open, ...dated].filter((entry) => entry.item.id !== startId);
  // Free to take and no country list; then, among those, open to anyone
  // before a route whose record names no group, before one made for a group
  // (a researchers-only program led Anthropic's card before this).
  const reachable = takeable.filter((entry) => !paidOrUnknown(entry.item) && namesNoCountries(entry.item));
  const audienceOf = (entry) => entry.item.access?.audience ?? [];
  const pick =
    reachable.find((entry) => audienceOf(entry).includes('anyone')) ??
    reachable.find((entry) => audienceOf(entry).length === 0) ??
    reachable[0] ??
    takeable[0] ??
    null;
  return {
    list: [...open, ...dated, ...unclear].map((entry) => entry.row),
    closed: closed.map((entry) => entry.row),
    pick: pick ? pick.row : null,
  };
}

/** The card's tool and learning picks: the best-known row (knownRank, then
 * the order the section lists them in); the tool only from the best-known
 * that are not marked "Paid", else none; never the "Start here" item again,
 * and never one whose status needs a caveat. */
function startPicks({tools, learnGroups, startId, rankById}) {
  const usable = (row) => row.id !== startId && !row.lifecycle;
  const rowsOf = (groups) => groups.flatMap((group) => group.rows).filter(usable);
  const best = (rows) => {
    let found = null;
    for (const row of rows) {
      if (found === null || rankById.get(row.id) < rankById.get(found.id)) found = row;
    }
    return found;
  };
  // A tool to try only when one of the best-known (a pick, a measured
  // adoption figure, or a row we wrote a guide for) is not marked "Paid":
  // the next free tool by name was a plugins directory on Anthropic's card.
  const wellKnown = (row) => rankById.get(row.id) <= 2;
  return {
    tool: best(rowsOf(tools).filter((row) => row.cost !== 'paid' && wellKnown(row))),
    learning: best(rowsOf(learnGroups)),
  };
}

/**
 * @param {object} options
 * @param {Array<{categoryKey: string, key: string, label: string, items: object[]}>} options.shelves
 *   the organization's member rows by shelf (entity-gather's shelvesFor).
 * @param {Set<string>} options.memberIds
 * @param {object} options.joinedLandscape the materials-index join.
 * @param {(id: string) => string | null} options.rowHref from rowHrefFor.
 * @param {string | null} options.updated from dataUpdated.
 * @param {Record<string, object[]> | null} [options.facts] landscape-facts.json.
 * @param {string | null} [options.startId] the "Start here" row's id.
 * @param {Iterable<string>} [options.teachingHrefs] the permalinks of the
 *   Hub guides Learn lists as teaching it (entity-gather's teaching list).
 */
function entitySections({
  shelves,
  memberIds,
  joinedLandscape,
  rowHref,
  updated,
  facts = null,
  startId = null,
  teachingHrefs = [],
}) {
  const tools = groupsOf(shelves, 'tools', (item) =>
    withStatus(rowStub(item, rowHref, {track: true}), item, 'tools'),
  );
  const learnGroups = groupsOf(shelves, 'resources', (item) =>
    withStatus(rowStub(item, rowHref, {track: true, languages: true}), item, 'resources'),
  );
  const toolNames = new Map(
    shelves
      .filter((shelf) => shelf.categoryKey === 'tools')
      .flatMap((shelf) => shelf.items.map((item) => [item.id, item.name])),
  );
  const {pick: wayIn, ...ways} = waysIn({shelves, updated, rowHref, facts, startId});
  const rankById = new Map(shelves.flatMap((shelf) => shelf.items.map((item) => [item.id, knownRank(item)])));
  return {
    start: {...startPicks({tools, learnGroups, startId, rankById}), opportunity: wayIn},
    tools,
    learn: {
      groups: learnGroups,
      others: othersAbout({joinedLandscape, memberIds, toolNames, rowHref, teachingHrefs: new Set(teachingHrefs)}),
    },
    waysIn: ways,
    updated: updated ? formatDay(updated) : null,
  };
}

module.exports = {dataUpdated, entitySections, rowHrefFor};
