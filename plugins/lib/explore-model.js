// THE /explore MODEL — every number an exploration page prints, derived once.
//
// Several pages (/explore, /explore/<topic>, /explore/security) show the same
// catalogue from different angles. If each derived its own counts,
// two pages would soon print two different sizes for one area. So all of the
// derivation lives here, in one pure function, and a page is only a projection
// of its result (plugins/explore-pages.js, one file per view in
// plugins/explore-views/). Nothing here is authored: the authored input is the
// registry under data/explore/ — registry.json for the foundation's sections,
// sections/<name>.json for each view's own — and every key in it is checked
// against the live data (registryProblems and runExtensions below).
//
// PURE. No disk, no clock, no localeCompare, no randomness: the same inputs
// give byte-identical JSON on every machine (scripts/test-explore.mjs builds
// it twice and compares). Names are ordered with compareRowNames, the
// code-unit twin of the order every page renders in.
//
// ONE DATE, PASSED IN, SO NO "OPEN NOW". The model reads no clock: the build
// hands it `asOf`, the build's own UTC day (plugins/explore-pages.js, which
// EXPLORE_AS_OF overrides for a test). A window that ends on a date (a
// deadline, a closing service: whatever src/lib/datePassed.ts marks) is still
// never counted as open, because a page is read for days after it is built;
// such rows are listed apart with their dates (opportunities.dated) for a
// page to mark on the reader's own clock, after mount, with DeadlineNote, the
// way every map and card already does. `asOf` decides only which rows a page
// may NAME at build (nameableAtBuild): a dated window is named only when its
// day is at least NAMED_DATED_MIN_DAYS after asOf, so a short list never
// carries an entry that will have passed before the next build is read.
// Counts never depend on it.
//
// POPULATIONS. The Hub's pages count different sets (plugins/lib/row-state.js):
//
//   catalogue  every row that is not a tombstone — what /landscape?topic=
//              shows, retired-but-listed rows included (3,713 on 2026-09-29);
//   learning   live rows in the resources pillar — what /learning shows;
//   stats      live rows — the population every lift, z and share uses, so a
//              withdrawn course never makes two topics look related (3,705).
//
// ONE COUNT BASIS (since 2026-09-29). A reader who meets "Coding with AI 760"
// on one /explore page and "756" on the next stops trusting both. So:
//
//   - every number a page prints for an area, a pillar, a placement or the
//     whole field is on the CATALOGUE basis, the one /landscape uses
//     (3,713 entries; Coding with AI 760; AI agents 825; AI safety & security
//     424). In this model such a number is called `count` (or sits under a
//     `catalogue` key of the older multi-basis objects: counts.catalogue,
//     primary.catalogue, byPillar.catalogue, opportunities.count.catalogue);
//   - a live-basis number kept for a decision the page does not print (a
//     share, an edge, a step's thin state) is called `live` or sits under a
//     `stats` key — never `count` — so it cannot be printed by mistake. Two
//     documented exceptions keep their old name: a question's `count` (the
//     route chooser's own number, below) and a pair's `count` (the basis of
//     lift, z and the edge rules; a page prints pair.catalogueCount, through
//     relationBetween);
//   - a row list (`rowIds`) holds live rows only: a page names what a reader
//     can open today, and says "3 of 760" of the catalogue number;
//   - every number beside a LINK is the destination's own count, and comes
//     from a hand-off helper that returns the link and its number together
//     (the "Hand-offs" section at the end): /landscape, /explore/<area> and
//     the opportunities panel count the catalogue, /learning its own live
//     resources, /people its tagged people, a shelf group's anchor its
//     heading's catalogue total.
//
// Two places still hold two counts for one thing, because two destinations
// count differently; each helper hands a view the one to print:
//
//   a question (and a rest or fallback track line)
//     count           live rows: the shelf's route chooser (ShelfRoutes), the
//                     group heading q.anchor lands on (ShelfLandscape's
//                     groupTotals, live since 2026-10-17, so the chooser's
//                     "94 →" opens a group headed 94), and every share, home
//                     and edge in this model. groupRow(model, q) and
//                     questionHandoff(q) print this;
//     catalogueCount  every row that is not a tombstone, retired-but-listed
//                     included: kept for the parity checks, printed nowhere.
//   a topic's learning ladder
//     ladder.learning         live resources: what /learning?topic=&level=
//                             shows, research shelves included — the ONLY
//                             number a page prints for a level (learnRung);
//     ladder.withoutEvidence  the same without registry.evidence's shelves:
//                             it decides a rung's full/thin/omitted STATE and
//                             which entries it names, so a benchmark paper
//                             does not make a rung look full. Never printed:
//                             learnRung does not return it.
//
// scripts/test-explore.mjs holds every module of every view to this: each
// {href, count} it ships must equal what the destination shows, and each area
// total must be the catalogue's.
//
// EXTENSIONS. The model reads the registry's foundation sections
// (FOUNDATION_SECTIONS, in registry.json) and the foundation's own section
// FILES (FOUNDATION_FILES: data/explore/sections/<name>.json, for authored
// prose every view shares and an owner edits by hand — today only
// areaMeanings, the one plain sentence that says what each area is). It reads
// nothing a single view owns. A view that needs its own authored input
// declares a section (plugins/explore-pages.js explains how): the model runs
// the view's check against the live data, with the same lookups the
// foundation checks use (sectionContext), and keeps what the view's derive
// returns at model.sections[<name>]. A top-level registry key or a section
// file that neither the foundation nor a view declares is a problem.
//
// ORDER. Lists of rows are ordered by orderEntries: Featured rows
// (landmark or recommendedFor), then a shelf's own named starts (routeStart),
// then the name. Never by size, adoption or any score. "Start with" is the one
// list ordered by READER NEED instead (topics[t].start, startWithPicks): only
// picks whose main subject is the area (their first topic) or whose
// recommendedFor line names the area's job (registry.startWith.jobWords);
// language-neutral ones before those tied to one language or place; in an
// "understanding" area (registry.startWith.understanding) learning resources
// before tools, newcomer level first; the area's own before the job-word
// ones; then CATALOGUE order (catalogueRank: pillar, group and shelf in
// manifest order, then the shelf's own starts, then the shelf's own order —
// never the name). It is never padded with picks that are about something
// else: an area with few qualifying picks shows few, and says so.
//
// NEIGHBOURS. relationsOf lists an area's neighbours in two bands: first the
// areas its tags file it with (a tag edge: the map's solid and dashed lines,
// the landing's "Next to"), then the ones only the Hub's guides explain it
// with (a guide edge alone: the map's dotted lines, "explained with"); in
// each, the most shared entries first, the TOPIC_LABELS order only as a
// tie-break. The closest area — "Most in common" on a guide, strongest: true,
// strongestNeighbour — is the first of the TAG band, so the landing, the map
// and the guide name the same one: a guide edge alone never makes it, however
// many entries the two share (Coding with AI shares 69 with Evaluation, yet
// no more than their sizes alone would give). An area with no tag edge has no
// closest area. A page still says the list is not an order to learn the areas
// in.
//
// PEOPLE. A person is named under an area only with a reason a person wrote:
// a recommendation (recommendedFor, the area among their first two topics) or
// a starter lane's line (startWhy, when a lane speaks to the area or the area
// is among their first two topics). Nobody is named for merely having work on
// the map; the rest are a count, "N people tagged <area> on the People map".
// They are ordered as "Start with" is on its first key: people tied to no one
// language or place first (they publish in English among other languages, and
// the line printed for them names no language, country or place), then those
// who are — still named, after; within each, recommendations, then starter
// lines, the area's own people first, then the People map's name order.

'use strict';

const {isLive, isTombstone} = require('./row-state');
const {createRowHref, compareRowNames} = require('./row-href');
const {intentKeyFor} = require('./intent-match');
const {extractMarkdownLinks, resolveLinkTarget} = require('./entity-gather');
const {RELATED_TOPIC_MIN_LIFT, RELATED_TOPIC_MIN_ROWS} = require('./topic-pairs');
const {DOC_SECTION, DOC_SECTIONS} = require('./doc-page-links');
const {shareWords, plainLanguageProblems} = require('./explore-words');
const {createSlugger} = require('@docusaurus/utils');

const MODEL_VERSION = 2;

// ---------------------------------------------------------------------------
// Published thresholds. Each is a rule a page states in words; change one and
// the edge-set snapshot in scripts/test-explore.mjs says what moved.

/** URL segments under /explore that a view other than the area guides owns;
 * a topic key may not be one. Only the security board's, since the 20-route
 * decision of 2026-09-29 (the map folded into /explore, which has no #map
 * anchor either, and no other view kept a route). */
const RESERVED_SLUGS = ['security'];
/** A dated window is named at build only when its day is at least this many
 * days after the build's asOf (nameableAtBuild): a page is read for days
 * after it is built, and a short list of five should not carry one that has
 * passed by then. Counts include every dated row whatever its day. */
const NAMED_DATED_MIN_DAYS = 14;
/** A strong tag edge also needs this z against independence. */
const EDGE_MIN_Z = 3;
/** A moderate tag edge: this lift on rows AND on people, on the same row floor.
 * A moderate edge has no z gate of its own unless the registry sets one
 * (tagEdges.moderateMinZ): on 2026-09-29 prompt-engineering × rag-and-data is
 * moderate at z 1.25, which is within chance on rows alone. Whether such an
 * edge is drawn is the map's call, made in that one registry line; every pair
 * the floor holds back says so (heldBackByZ), and strong edges never move. */
const MODERATE_MIN_LIFT = 1.3;
/** A question's home area: the topic on at least half its rows, and at least
 * this many rows. */
const HOME_MIN_ROWS = 3;
/** A guide page explains a topic when this many of its linked live rows carry
 * it among their first two topics. */
const GUIDE_MIN_ROWS = 3;
/** Two areas are "explained together" when at least this many guides do. */
const GUIDE_MIN_PAGES = 2;
/** Which docs pages are guides: handbook and skills pages, plus each area's
 * TOPIC_ROUTES page — but never a page that is a list of entries rather than
 * an explanation of them: a collection, a tool chooser under /docs/tools, or
 * any page that mounts a shelf. (One tool chooser, /docs/tools/mcp-servers,
 * links 34 rows by job; counted as a guide it alone "explains together" seven
 * more pairs, web development with AI safety among them.) */
const GUIDE_SECTIONS = [DOC_SECTION.handbook, DOC_SECTION.skills];
const LIST_SECTIONS = [DOC_SECTION.collection, DOC_SECTION.tools];
for (const section of [...GUIDE_SECTIONS, ...LIST_SECTIONS]) {
  if (!DOC_SECTIONS.includes(section)) {
    throw new Error(`explore-model: '${section}' is not a docSectionOf section (${DOC_SECTIONS.join(', ')})`);
  }
}
/** Where a step stops being worth a section: below this it is a thin note,
 * and at zero it is left out. People are rarer than rows, so their floor is
 * lower. */
const STEP_MIN = {rows: 5, people: 3};
/** Two areas the Hub files apart: at least this many live rows carry both, at
 * under this lift. With a guide edge between them, a page says so in words
 * (apartButExplained) — today only Coding with AI and AI safety & security. */
const APART_MIN_ROWS = 40;
const APART_MAX_LIFT = 0.8;
/** A kind named in a mixed edge's words holds at least 1 in 5 of its rows. */
const MIX_MIN_PARTS = {part: 1, whole: 5};
/** An area meaning: one plain sentence of at most this many characters. */
const AREA_MEANING_MAX = 200;
const AREA_MEANING_MIN = 40;

/** What a shelf's questions are about (registry.questionKinds). */
const QUESTION_KINDS = ['function', 'subject', 'format', 'mechanism'];
/** What an edge between two areas is made of, from its shared rows' question
 * kinds. An edge takes the first kind whose sources cover at least half of the
 * shared rows (exactly half counts); otherwise it is mixed. */
const EDGE_KINDS = [
  {kind: 'used', from: ['function', 'subject']},
  {kind: 'taught', from: ['format']},
  {kind: 'funded', from: ['mechanism']},
];

/** The registry sections the foundation itself reads and checks, and the only
 * top-level keys data/explore/registry.json may hold. Nothing here belongs to
 * one view: a view's own section is declared by that view and lives in its own
 * file (plugins/explore-pages.js, HOW TO ADD A VIEW). */
const FOUNDATION_SECTIONS = [
  'zones',
  'questionKinds',
  'evidence',
  'security',
  'opportunities',
  'startForTopics',
  'tagEdges',
  'startWith',
  'questionHomes',
];
/** The foundation's own section files: data/explore/sections/<name>.json,
 * read and checked by the model (not by a view), because every view prints
 * them and an owner edits them by hand. A view may not declare one. */
const FOUNDATION_FILES = ['areaMeanings'];
/** Registry sections that moved, and where to. */
const MOVED_SECTIONS = {
  areaTerms:
    "moved on 2026-09-29 to data/explore/sections/areaMeanings.json: each area's own plain sentence, with the glossary term for 'more' beside it (a glossary term defines a thing, not the area)",
};
/** The keys the opportunities section may hold (besides '_' notes). */
const OPPORTUNITY_KEYS = ['standingLifecycles'];
/** The keys the startForTopics section may hold. */
const START_FOR_KEYS = ['extend'];
/** The keys the tagEdges section may hold. */
const TAG_EDGE_KEYS = ['moderateMinZ'];
/** The keys the startWith section may hold (startWithPicks says what each
 * does). */
const START_WITH_KEYS = ['understanding', 'jobWords', 'placeWords'];
/** A job word or phrase: letters, digits, spaces and hyphens, 2 to 40
 * characters, matched whole and case-insensitively. */
const JOB_WORD = /^[\p{L}\p{N}][\p{L}\p{N} -]{0,38}[\p{L}\p{N}]$/u;
/** A place word: a capitalised proper adjective or name, matched whole and
 * case-sensitively ("African", "Ugandan"). */
const PLACE_WORD = /^\p{Lu}[\p{L} -]{1,38}\p{Ll}$/u;
/** The keys one questionHomes override may hold. */
const QUESTION_HOME_KEYS = ['home', 'why'];
/** A view section's name: also its file name, data/explore/sections/<name>.json. */
const SECTION_NAME = /^[a-z][A-Za-z0-9]*$/;

// ---------------------------------------------------------------------------
// Small deterministic helpers.

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Round for display and JSON; thresholds are always applied before this. */
const round = (value, places) => Number(value.toFixed(places));
/** share >= 1/2 without a float: 2·part ≥ whole. */
const atLeastHalf = (part, whole) => whole > 0 && 2 * part >= whole;
const notes = (value) => value && typeof value === 'object' && !Array.isArray(value);
const uniq = (values) => [...new Set(values)];

/** A calendar day, YYYY-MM-DD, that exists (2026-02-30 does not); throws
 * otherwise. Pure: Date is used only to validate and add days, never to read
 * the clock. */
function checkedDay(value, what = 'asOf') {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`explore-model: ${what} must be a day as YYYY-MM-DD (UTC), got ${JSON.stringify(value)}`);
  }
  const [year, month, day] = value.split('-').map(Number);
  if (new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !== value) {
    throw new Error(`explore-model: ${what} ${value} is not a calendar day`);
  }
  return value;
}

/** `day` plus `days` calendar days, as YYYY-MM-DD (UTC). */
function addDays(day, days) {
  const [year, month, date] = checkedDay(day, 'a day').split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

const escapeRegExp = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * One pattern that finds any of `words` as a whole word — not inside a longer
 * word ("Git" is not in "GitHub", "MCP" is in "an MCP client") — or null when
 * there are none. Longest first, so a phrase wins over a word inside it.
 */
function wholeWords(words, {caseless = false} = {}) {
  const list = uniq((words ?? []).filter((word) => typeof word === 'string' && word.trim())).sort(
    (a, b) => b.length - a.length || byCodeUnit(a, b),
  );
  if (list.length === 0) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, caseless ? 'iu' : 'u');
}

/** Picks, then a shelf's named starts, then the name, then the id (so the
 * order is total). Never size. */
function compareEntries(a, b) {
  return (
    Number(Boolean(b.pick)) - Number(Boolean(a.pick)) ||
    Number(Boolean(b.start)) - Number(Boolean(a.start)) ||
    compareRowNames(a.name, b.name) ||
    byCodeUnit(a.id, b.id)
  );
}

/** A new array of row stubs in entry order. */
function orderEntries(entries) {
  return [...entries].sort(compareEntries);
}

/** Catalogue order: the row stubs' catalogueRank (pillar, group and shelf in
 * manifest order, then the shelf's starts, then the shelf's own order). */
function compareCatalogue(a, b) {
  return a.catalogueRank - b.catalogueRank;
}

/**
 * The order a row takes in the catalogue, as a tuple: its pillar, its shelf
 * group (the pillar's `groups`, in manifest order), its shelf (the pillar's
 * `subcategories`, in manifest order), its place among the shelf's authored
 * starts (every intents group's `starts`, in group order; a row that is none
 * comes after them), then its place in the shelf's own item order. Never its
 * name. Exported for the tests.
 */
function catalogueKey({pillarIndex, groupIndex, shelfIndex, startIndex, itemIndex}) {
  return [pillarIndex, groupIndex, shelfIndex, startIndex, itemIndex];
}

/** The day a dated window ends, for ordering: the YYYY-MM-DD its lifecycleDate
 * starts with (the prefix datePassed compares), or null when it names none. */
function windowDay(row) {
  const date = row.lifecycleDate ?? '';
  return /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : null;
}

/** Dated windows: earliest day first, a window with no day last, then entry
 * order. A passed day sorts first like any other; the page marks it. */
function compareDated(a, b) {
  const dayA = windowDay(a);
  const dayB = windowDay(b);
  if (dayA !== dayB) {
    if (dayA === null) return 1;
    if (dayB === null) return -1;
    return byCodeUnit(dayA, dayB);
  }
  return compareEntries(a, b);
}

/**
 * How one step of a page renders, by how much the Hub holds for it:
 *   'full'     at or above the floor (rows 5, people 3);
 *   'thin'     1 up to the floor — a one-line note, never an empty section;
 *   'omitted'  0 — left out, and named in the closing "not shown" line.
 */
function stepState(count, unit = 'rows') {
  const min = STEP_MIN[unit];
  if (min === undefined) throw new Error(`stepState: unknown unit '${unit}'`);
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`stepState: count must be a whole number, got ${count}`);
  }
  if (count === 0) return 'omitted';
  return count < min ? 'thin' : 'full';
}

/**
 * States for a page's steps, in the page's order, and the closing line's list:
 * every step not shown in full (thin or omitted), with its count.
 *
 * @param steps [{key, count, unit?}]
 * @returns {steps: [{key, count, unit, state}], notShown: [{key, count, state}]}
 */
function planSteps(steps) {
  const planned = steps.map(({key, count, unit = 'rows'}) => ({
    key,
    count,
    unit,
    state: stepState(count, unit),
  }));
  return {
    steps: planned,
    notShown: planned
      .filter((step) => step.state !== 'full')
      .map(({key, count, state}) => ({key, count, state})),
  };
}

/**
 * What an edge between two areas is made of. `kindCounts` counts the shared
 * rows by question kind; the edge takes the first EDGE_KINDS rule whose kinds
 * cover at least half of them (exactly half counts, and an exact tie between
 * two rules goes to the earlier one), and is 'mixed' when none does.
 */
function edgeKind(kindCounts, total) {
  const kindShares = {};
  let kind = null;
  for (const rule of EDGE_KINDS) {
    const part = rule.from.reduce((sum, from) => sum + (kindCounts[from] ?? 0), 0);
    kindShares[rule.kind] = total ? round(part / total, 3) : 0;
    if (!kind && atLeastHalf(part, total)) kind = rule.kind;
  }
  return {kind: kind ?? 'mixed', kindShares};
}

/**
 * The kinds a page names for an edge's shared rows when they are mixed: every
 * EDGE_KINDS rule whose kinds hold at least 1 in 5 of them, largest first (a
 * tie keeps EDGE_KINDS order). mixWords in explore-words.js says them.
 */
function edgeMix(kindCounts, total) {
  if (!total) return [];
  return EDGE_KINDS.map((rule, index) => ({
    kind: rule.kind,
    index,
    part: rule.from.reduce((sum, from) => sum + (kindCounts[from] ?? 0), 0),
  }))
    .filter((entry) => entry.part * MIX_MIN_PARTS.whole >= total * MIX_MIN_PARTS.part)
    .sort((x, y) => y.part - x.part || x.index - y.index)
    .map((entry) => entry.kind);
}

/**
 * Which area a question (or a fallback track line) belongs to.
 *
 * `share` is [{topic, count, first}] in TOPIC_LABELS order: how many of the
 * question's `total` live rows carry each topic, and how many list it first.
 * home is the topic on the most rows, when that is at least half of them and
 * at least HOME_MIN_ROWS rows; a tie goes to the topic more rows list first,
 * then to TOPIC_LABELS order. alsoIn is every other topic on at least half of
 * the rows. A question with no home belongs to no single area.
 */
function questionHome(share, total) {
  let best = null;
  for (const entry of share) {
    if (!atLeastHalf(entry.count, total) || entry.count < HOME_MIN_ROWS) continue;
    if (!best || entry.count > best.count || (entry.count === best.count && entry.first > best.first)) {
      best = entry;
    }
  }
  const home = best ? best.topic : null;
  return {
    home,
    alsoIn: share.filter((entry) => entry.topic !== home && atLeastHalf(entry.count, total)).map((entry) => entry.topic),
  };
}

// ---------------------------------------------------------------------------
// Markdown: headings (with the ids Docusaurus gives them) and plain text.

/** Inline markdown reduced to the text a reader sees. */
function reduceInline(text) {
  return String(text)
    .replace(/\s+/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[((?:\\.|[^\]])*)\]\([^)]*\)/g, '$1')
    .replace(/\[((?:\\.|[^\]])*)\]\[[^\]]*\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, '$1$2')
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, '$1$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripFrontMatter(source) {
  return String(source).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
}

/**
 * Every markdown heading outside code fences, in document order, with the id
 * the Docusaurus build gives it: an explicit {#id}, or the heading's text run
 * through the same slugger (duplicates get -1, -2, … exactly as on the page).
 *
 * @returns [{depth, text, id, line}] — line is 0-based in the body.
 */
function parseHeadings(source) {
  const slugger = createSlugger();
  const lines = stripFrontMatter(source).split(/\r?\n/);
  const out = [];
  let fence = null;
  lines.forEach((line, index) => {
    const opener = line.match(/^\s*(`{3,}|~{3,})/);
    if (opener) {
      if (!fence) fence = opener[1][0];
      else if (opener[1][0] === fence) fence = null;
      return;
    }
    if (fence) return;
    const match = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!match) return;
    let raw = match[2];
    // `{#id}`, or `\{#id\}` as MDX pages escape it (35 headings in docs/,
    // among them how-we-verify's #navigator-starts): the escaped form read
    // as an id ending in a backslash, so a link to it never resolved here
    // (terms round, 2026-10-31).
    const explicit = raw.match(/\s*\\?\{#([^}\\]+)\\?\}\s*$/);
    if (explicit) raw = raw.slice(0, explicit.index);
    const text = reduceInline(raw);
    const id = explicit ? explicit[1] : slugger.slug(text);
    out.push({depth: match[1].length, text, id, line: index});
  });
  return out;
}

const ABBREVIATIONS = new Set(['e.g', 'i.e', 'etc', 'vs', 'cf', 'approx', 'no']);

/** A paragraph of plain text as its sentences, in order: a sentence ends at
 * . ! or ? (and any closing quote or bracket) before a space and a word that
 * does not start in lower case, never after an abbreviation (e.g., etc.). */
function sentencesOf(text) {
  const plain = String(text).trim();
  const out = [];
  const ender = /([.!?])(["”’)]*)(?=\s|$)/g;
  let start = 0;
  for (const match of plain.matchAll(ender)) {
    const end = match.index + match[0].length;
    const before = plain.slice(start, match.index);
    const word = (before.match(/(\S+)$/)?.[1] ?? '').toLowerCase();
    if (match[1] === '.' && ABBREVIATIONS.has(word)) continue;
    const after = plain.slice(end).trimStart();
    if (after && /^[a-z]/.test(after)) continue;
    out.push(plain.slice(start, end).trim());
    start = end;
  }
  const rest = plain.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** The first sentence of a paragraph of plain text. */
function firstSentence(text) {
  return sentencesOf(text)[0] ?? '';
}

/** A verb that makes a sentence a definition ("X is…", "…means…"). A
 * sentence with none of them can still define a thing as a noun phrase ("The
 * message or instruction you give an AI."): the framing rule below also asks
 * the NEXT sentence to define the term itself. */
const DEFINING_VERB = /\b(?:is|are|means|mean|refers? to|stands? for)\b/i;
/** A finite verb, roughly: a form of be, have or do, a modal, a contraction
 * ("it's", "don't"), or a word after a relative or subject pronoun ("that
 * finds", "you give"). A sentence with none is a FRAGMENT — a noun or -ing
 * phrase, "The looking-up half of RAG, on its own." Rough, both ways: it
 * sees a verb in "that models read" and misses the one in "a chip designed
 * for the heavy math AI models need". Neither can grow a quote on its own:
 * a fragment takes its next sentence only when that sentence defines the
 * term by class (CLASS_DEFINITION), which no such sentence does today. */
const FINITE_VERB = new RegExp(
  [
    String.raw`\b(?:is|are|was|were|am|has|have|had|does|do|did|can|could|will|would|shall|should|may|might|must|means|mean)\b`,
    String.raw`\b(?:it|that|what|there|here|who|he|she)['’]s\b`,
    String.raw`n['’]t\b|['’](?:re|ve|ll|d)\b`,
    String.raw`\b(?:that|which|who|what|you|we|they|it|he|she|I)\s+["“]?(?!(?:a|an|the)\b)[a-z]`,
  ].join('|'),
  'i',
);
/** A sentence that defines by class, in a noun phrase of its own: "Anything
 * that finds relevant text before the model writes: …" — an indefinite
 * pronoun (or "any <thing>") and a relative clause. What a fragment's next
 * sentence must be for a page to quote both (glossaryDefinition). */
const CLASS_DEFINITION = /^(?:Anything|Something|Everything|Whatever|Any\s+[\w-]+)\s+(?:that|which|who)\b/;
/** A short caveat kept after a definition: at most this many characters once
 * a trailing cross-reference ("— see the Handbook chapter") is dropped, and
 * saying a limit or a contrast (CAVEAT_MARK). */
const CAVEAT_MAX = 48;
const CAVEAT_MARK = /;|\b(?:but|only|not|never|risky|usually|rarely)\b/i;
const CROSS_REFERENCE = /\s*(?:[—–]|;|,)\s*see\b.*$|\s+See\b.*$/;

/** The names a glossary heading gives its term: "Few-shot (and zero-shot)" →
 * ["Few-shot", "zero-shot"]; "MCP (Model Context Protocol)" → ["MCP", "Model
 * Context Protocol"]. */
function termNames(heading) {
  return uniq(
    String(heading)
      .split(/[()]|,|\s+and\s+|\s+or\s+|\//)
      .map((part) => part.replace(/^\s*(?:and|or)\s+/i, '').trim())
      .filter((part) => part.length > 1),
  );
}

/** Names a heading gives that describe its term but cannot find it in
 * running text: an everyday word this site also uses in another sense.
 * "RAM (memory)" glosses RAM as memory, while the catalogue and the guides
 * say "memory" of what an assistant keeps between sessions: on 2026-11-19 the
 * word matched 68 rows (Letta, Mem0, the MCP memory servers) against 4 that
 * say RAM, so the hardware term led to agent-memory products in Explore and
 * stood under their guides' "Ideas behind it". Lower case. */
const GLOSS_ONLY_NAMES = new Set(['memory']);

/** The names a heading's term is found by where a row or a page mentions it:
 * termNames without the too-short and the gloss-only ones. */
function termMatchNames(heading) {
  return termNames(heading).filter((name) => name.length >= 3 && !GLOSS_ONLY_NAMES.has(name.toLowerCase()));
}

/**
 * What a glossary entry says its term is, for a page that quotes it (a
 * guide's key words):
 *
 *   - its first sentence, as a rule;
 *   - the first TWO sentences when the first is only a framing line: it has
 *     no defining verb (DEFINING_VERB), and the second begins by naming the
 *     term with one — '"Zero-shot" means asking with no example; …' after
 *     "Prompting jargon you will meet in guides and model docs.";
 *   - the first TWO sentences, too, when the first is a FRAGMENT (no finite
 *     verb: FINITE_VERB) and the second defines the term by class in a noun
 *     phrase of its own (CLASS_DEFINITION) — retrieval's "The looking-up half
 *     of RAG, on its own." then "Anything that finds relevant text before the
 *     model writes: …". A fragment followed by anything else (an example, a
 *     use, another term's definition: "The machinery that makes that possible
 *     is often called the outer loop") stays one sentence, so a noun-phrase
 *     definition that already says what the term is ("An AI tool built
 *     specifically for programming.") is never padded;
 *   - then the next sentence too when it is a short caveat: at most
 *     CAVEAT_MAX characters once a trailing "— see …" is dropped, saying a
 *     limit or a contrast (CAVEAT_MARK) and defining nothing itself (no
 *     DEFINING_VERB) — vibe coding's "Great for starting; risky for
 *     finishing.", open source's "Usually free."
 *
 * scripts/test-explore.mjs holds all 83 terms to this and names the ones it
 * changes.
 */
function glossaryDefinition(paragraph, heading) {
  const sentences = sentencesOf(paragraph);
  if (sentences.length === 0) return '';
  let used = 1;
  const names = termNames(heading).map(escapeRegExp);
  if (sentences.length > 1 && !DEFINING_VERB.test(sentences[0]) && names.length > 0) {
    const namesTerm = new RegExp(`^["“'‘]?(?:${names.join('|')})["”'’]?\\s+(?:is|are|means|refers to)\\b`, 'i');
    if (namesTerm.test(sentences[1])) used = 2;
  }
  if (used === 1 && sentences.length > 1 && !FINITE_VERB.test(sentences[0]) && CLASS_DEFINITION.test(sentences[1])) used = 2;
  const parts = sentences.slice(0, used);
  const next = sentences[used];
  if (next) {
    const caveat = next.replace(CROSS_REFERENCE, '').replace(/[.!]?$/, '.');
    if (caveat.length <= CAVEAT_MAX && CAVEAT_MARK.test(caveat) && !DEFINING_VERB.test(caveat)) parts.push(caveat);
  }
  return parts.join(' ');
}

/**
 * The glossary's terms: every '### ' heading in docs/start-here/glossary.md
 * (83 on 2026-09-29: 71 under '## The terms' and 12 under the section on the
 * words this site uses about its own path), each with its anchor, the '## '
 * section it sits in, its first sentence (markdown reduced to text), its
 * definition as a page quotes it (glossaryDefinition: the first sentence, or
 * two when the first only frames the term or is a fragment the second
 * defines, with a short caveat kept) and the
 * site links in its entry (docs links resolved to permalinks, root-relative
 * links kept as written).
 */
function parseGlossary(source, permalink) {
  const lines = stripFrontMatter(source).split(/\r?\n/);
  const headings = parseHeadings(source);
  const docsDir = '/docs';
  const fromFile = `${permalink}.md`;
  const terms = [];
  let section = null;
  headings.forEach((heading, index) => {
    if (heading.depth <= 2) section = heading.text;
    if (heading.depth !== 3) return;
    const next = headings.slice(index + 1).find((h) => h.depth <= 3);
    const entry = lines.slice(heading.line + 1, next ? next.line : lines.length).join('\n');
    const paragraph = entry.trim().split(/\n\s*\n/)[0] ?? '';
    const internalLinks = [];
    for (const link of extractMarkdownLinks(entry)) {
      const target = link.target.trim();
      const hashAt = target.indexOf('#');
      const hash = hashAt >= 0 ? target.slice(hashAt) : '';
      let href = null;
      if (target.startsWith('/') && !target.startsWith('/docs/')) {
        href = target;
      } else {
        const resolved = resolveLinkTarget(fromFile, target, docsDir);
        if (resolved.kind === 'internal') href = `${resolved.permalink}${hash}`;
      }
      if (href && !internalLinks.some((existing) => existing.href === href)) {
        internalLinks.push({text: reduceInline(link.text), href});
      }
    }
    const text = reduceInline(paragraph);
    terms.push({
      anchor: heading.id,
      heading: heading.text,
      section,
      firstSentence: firstSentence(text),
      // What a page quotes as the term's meaning (glossaryDefinition).
      definition: glossaryDefinition(text, heading.text),
      internalLinks,
    });
  });
  return terms;
}

// ---------------------------------------------------------------------------
// The model.

/**
 * @param input.landscape         the generated join (.docusaurus/materials-index
 *                                /default/landscape.json): tombstones already
 *                                dropped, routeStart stamped.
 * @param input.shelfSectionPages {shelfKey: permalink} (shelf-section-pages.json).
 * @param input.people            data/people.json `people`.
 * @param input.docPageLinks      doc-page-links.json.
 * @param input.glossaryMd        docs/start-here/glossary.md, source text.
 * @param input.glossaryPermalink its permalink.
 * @param input.registry          data/explore/registry.json.
 * @param input.vocab             plugins/lib/explore-vocab.js readExploreVocab().
 * @param input.docSources        {permalink: source} for pages whose headings
 *                                views link to (route pages with an anchor,
 *                                and every page a view's docPages names).
 * @param input.extensions        what the views declare (plugins/explore-pages.js
 *                                viewExtensions): [{owner, section: {name,
 *                                check, derive?} | null, docPages: [permalink]}].
 * @param input.viewSections      {name: data} — each view section's file,
 *                                data/explore/sections/<name>.json.
 * @param input.asOf              the build's day, YYYY-MM-DD (UTC): which dated
 *                                windows a page may name (nameableAtBuild).
 *                                Required — the model reads no clock.
 * @param input.shelfPageElements {permalink: [[shelf keys]]}: each section
 *                                page's <ShelfLandscape> elements and the
 *                                shelves each renders (shelfElementsIn in
 *                                plugins/lib/shelf-mounts.js), for the
 *                                track-group anchors those elements render.
 */
function buildExploreModel(input) {
  const {
    landscape,
    shelfSectionPages,
    // The deferred fact prose materials-index writes beside the landscape
    // (landscape-facts.json, {rowId: [facts]}): read only for an
    // opportunity's own words on who may apply. {} in a fixture.
    facts = {},
    people: peopleInput,
    docPageLinks,
    glossaryMd,
    glossaryPermalink,
    registry,
    vocab,
    docSources = {},
    extensions = [],
    viewSections = {},
    shelfPageElements = {},
  } = input;
  const asOf = checkedDay(input.asOf, 'asOf');
  const nameableFrom = addDays(asOf, NAMED_DATED_MIN_DAYS);
  const topicKeys = [...vocab.topicKeys];
  // The levels /learning filters by (LEVEL_ORDER), read through vocab.
  const levels = [...(vocab.levelKeys ?? [])];
  const topicOrder = new Map(topicKeys.map((key, index) => [key, index]));
  const reserved = topicKeys.filter((key) => RESERVED_SLUGS.includes(key));
  if (reserved.length > 0) {
    throw new Error(
      `explore-model: topic key(s) ${reserved.join(', ')} equal a reserved /explore slug (${RESERVED_SLUGS.join(', ')}); /explore/<topic> would collide with a view`,
    );
  }
  const people = [...(peopleInput ?? [])];
  const zoneList = registry?.zones?.list ?? [];
  const zoneOfTopic = new Map();
  for (const zone of zoneList) for (const topic of zone.topics ?? []) zoneOfTopic.set(topic, zone.key);

  // --- shelves and rows ----------------------------------------------------
  const pillars = [];
  const pillarGroups = [];
  const shelves = [];
  const rows = [];
  const rowById = new Map();
  const summaryById = new Map();
  const duplicateIds = [];
  const kindFor = (pillar, group, shelf) => {
    const kinds = registry?.questionKinds ?? {};
    return (
      kinds.shelves?.[shelf] ?? kinds.groups?.[`${pillar}/${group}`] ?? kinds.pillars?.[pillar] ?? null
    );
  };
  const hrefIndex = new Map();
  const rankKeys = new Map();
  landscape.categories.forEach((category, pillarIndex) => {
    pillars.push(category.key);
    // Labels travel with the keys here because the catalogue authors them
    // (data/landscape.json), not a TypeScript module a component could
    // import: a view that names a pillar group or a shelf prints these.
    for (const group of category.groups ?? []) {
      pillarGroups.push({pillar: category.key, key: group.key, label: group.label ?? null});
    }
    const groupOrder = new Map((category.groups ?? []).map((group, index) => [group.key, index]));
    category.subcategories.forEach((sub, shelfIndex) => {
      const intents = sub.intents?.groups?.length ? sub.intents : null;
      const kind = kindFor(category.key, sub.group, sub.key);
      const startOrder = new Map();
      for (const group of intents?.groups ?? []) {
        for (const id of group.starts ?? []) if (!startOrder.has(id)) startOrder.set(id, startOrder.size);
      }
      const groupIndex = groupOrder.has(sub.group) ? groupOrder.get(sub.group) : groupOrder.size;
      const shelf = {
        key: sub.key,
        // What the shelf is called on its own page and on /landscape (the
        // catalogue's label, verbatim): the only name a view has for "what
        // kind of thing" a question's entries are. Shelves have no label
        // table in src/lib, so it travels with the data, like restLabel.
        label: sub.label ?? null,
        pillar: category.key,
        group: sub.group,
        sectionPage: shelfSectionPages[sub.key] ?? null,
        kind,
        hasIntents: Boolean(intents),
        // Whether its module carries intents at all: what makes a
        // <ShelfLandscape> that renders it open on the intent axis (and so
        // give the other shelves it renders their track-group anchors).
        declaresIntents: Boolean(sub.intents),
        restLabel: intents?.restLabel ?? null,
        catalogue: 0,
        live: 0,
      };
      shelves.push(shelf);
      sub.items.forEach((item, itemIndex) => {
        if (isTombstone(item)) return;
        if (rowById.has(item.id)) {
          duplicateIds.push(item.id);
          return;
        }
        const topics = uniq(item.topics ?? []);
        const live = isLive(item);
        const stub = {
          id: item.id,
          name: item.name,
          pillar: category.key,
          group: sub.group,
          shelf: sub.key,
          kind,
          track: item.track ?? null,
          level: item.level ?? null,
          cost: item.cost ?? null,
          scope: item.scope ?? null,
          topics,
          firstSkill:
            category.key === 'opportunities' ? null : (item.skills ?? [])[0] ?? null,
          skills: uniq(item.skills ?? []),
          pick: Boolean(item.landmark || item.recommendedFor),
          landmark: item.landmark ?? null,
          recommendedFor: item.recommendedFor ?? null,
          start: Boolean(item.routeStart),
          lifecycle: item.lifecycle ?? null,
          lifecycleDate: item.lifecycleDate ?? null,
          // Taught or written only in languages other than English (its
          // verified languageCodes name none of English): a "Start with"
          // pick like this comes after the language-neutral ones.
          nonEnglish:
            Array.isArray(item.languageCodes) &&
            item.languageCodes.length > 0 &&
            !item.languageCodes.some((code) => code === 'en' || String(code).startsWith('en-')),
          // The verified languages it is taught or written in, for a page
          // that tags a pick in the language's own name (MapTile's
          // mapLanguageChip), as /learning does. [] when none are recorded.
          languageCodes: Array.isArray(item.languageCodes) ? [...item.languageCodes] : [],
          // Its logo as every map draws it: the reviewed file materials-index
          // resolved from data/logos-manifest.json, or null. A page shows it
          // beside the row's name, never in place of it.
          logo: item.logo ?? null,
          accessKind: item.access
            ? (item.access.countries ?? []).length > 0
              ? 'countries'
              : 'region'
            : 'none',
          // Who may apply, as the row's own access record says (plugins/lib/
          // audience.js values) — [] when it does not say, never "anyone" —
          // the countries it names, and whether a free account, an
          // application or nothing is needed. A page says these in plain
          // words; it never says an opportunity is open to the reader.
          audience: Array.isArray(item.access?.audience) ? [...item.access.audience] : [],
          countries: Array.isArray(item.access?.countries) ? [...item.access.countries] : [],
          // The record's own words on who may apply, for when those two lists
          // are empty (eligibilityWords): its access region, and the first
          // eligibility fact its evidence carries. Opportunities only.
          region:
            category.key === 'opportunities' && typeof item.access?.region === 'string' ? item.access.region : null,
          eligibility:
            category.key === 'opportunities'
              ? ((item.facts?.length ? item.facts : facts[item.id]) ?? []).find(
                  (fact) => fact?.kind === 'eligibility' && typeof fact.value === 'string',
                )?.value ?? null
              : null,
          account: item.access?.account ?? null,
          question: intents ? intentKeyFor(item, intents) : null,
          live,
          href: null,
          catalogueRank: null,
        };
        rows.push(stub);
        rowById.set(stub.id, stub);
        rankKeys.set(
          stub.id,
          catalogueKey({
            pillarIndex,
            groupIndex,
            shelfIndex,
            startIndex: startOrder.has(item.id) ? startOrder.get(item.id) : startOrder.size,
            itemIndex,
          }),
        );
        summaryById.set(stub.id, item.summary ?? '');
        hrefIndex.set(stub.id, {
          kind: item.external ? 'map-only' : 'hub',
          id: item.id,
          name: item.name,
          permalink: item.external ? null : item.onSite?.[0]?.permalink ?? null,
          shelfKey: sub.key,
        });
        shelf.catalogue += 1;
        if (live) shelf.live += 1;
      });
    });
  });
  const rowHref = createRowHref(hrefIndex, shelfSectionPages);
  for (const row of rows) row.href = rowHref(row.id);
  // Catalogue order, as one whole number per row (compareCatalogue).
  const compareTuples = (x, y) => {
    for (let index = 0; index < x.length; index += 1) if (x[index] !== y[index]) return x[index] - y[index];
    return 0;
  };
  [...rows]
    .sort((a, b) => compareTuples(rankKeys.get(a.id), rankKeys.get(b.id)) || byCodeUnit(a.id, b.id))
    .forEach((row, index) => {
      row.catalogueRank = index;
    });

  // --- display names the catalogue itself authors ---------------------------
  // A pillar's, a shelf group's and a shelf's name are data (landscape.json),
  // not a vocabulary in src/lib, so a view that prints one reads it here
  // rather than importing a generated module or retyping it.
  const labels = {pillars: {}, groups: {}, shelves: {}};
  for (const category of landscape.categories) {
    labels.pillars[category.key] = category.label ?? category.key;
    for (const group of category.groups ?? []) labels.groups[`${category.key}/${group.key}`] = group.label ?? group.key;
    for (const sub of category.subcategories) labels.shelves[sub.key] = sub.label ?? sub.key;
  }

  const catalogue = rows;
  const stats = rows.filter((row) => row.live);
  const learning = stats.filter((row) => row.pillar === 'resources');
  const ordered = (list) => orderEntries(list).map((row) => row.id);
  const shelfByKey = new Map(shelves.map((shelf) => [shelf.key, shelf]));
  // The shelves without questions whose section page gives each track a
  // heading of its own: a <ShelfLandscape> opens on the intent axis when any
  // shelf it renders declares intents, and then groups every other shelf it
  // renders by track, under <details id="shelf-group-<shelf>-<track>">
  // (src/components/ShelfLandscape). Read per element, since one page may
  // hold several. A track line on such a shelf links its own group; any
  // other links its shelf's heading.
  const trackGroupAnchored = new Set();
  for (const shelf of shelves) {
    if (shelf.declaresIntents || !shelf.sectionPage) continue;
    const elements = (shelfPageElements[shelf.sectionPage] ?? []).filter((keys) => keys.includes(shelf.key));
    if (elements.some((keys) => keys.some((key) => shelfByKey.get(key)?.declaresIntents))) trackGroupAnchored.add(shelf.key);
  }

  // --- questions, fallback track lines and the rest ------------------------
  const topicShareOf = (list) => {
    const share = [];
    for (const key of topicKeys) {
      const withTopic = list.filter((row) => row.topics.includes(key));
      if (withTopic.length === 0) continue;
      share.push({
        topic: key,
        count: withTopic.length,
        first: withTopic.filter((row) => row.topics[0] === key).length,
        share: round(withTopic.length / list.length, 3),
      });
    }
    return share;
  };
  const placeLine = (line, list) => {
    const share = topicShareOf(list);
    line.topicShare = share;
    Object.assign(line, questionHome(share, list.length));
  };

  const questions = [];
  const trackLines = [];
  const restLines = [];
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      const shelf = shelfByKey.get(sub.key);
      const shelfRows = rows.filter((row) => row.shelf === sub.key);
      const shelfLive = shelfRows.filter((row) => row.live);
      if (shelf.hasIntents) {
        for (const group of sub.intents.groups) {
          const all = shelfRows.filter((row) => row.question === group.key);
          const list = shelfLive.filter((row) => row.question === group.key);
          const liveIds = new Set(list.map((row) => row.id));
          const line = {
            id: `${sub.key}/${group.key}`,
            shelf: sub.key,
            pillar: category.key,
            group: sub.group,
            key: group.key,
            question: group.question,
            kind: shelf.kind,
            count: list.length,
            catalogueCount: all.length,
            rowIds: ordered(list),
            starts: (group.starts ?? []).filter((id) => liveIds.has(id)),
            anchor:
              shelf.sectionPage && all.length > 0
                ? `${shelf.sectionPage}#shelf-group-${sub.key}-${group.key}`
                : null,
            href: group.href ?? null,
          };
          placeLine(line, list);
          questions.push(line);
        }
        const all = shelfRows.filter((row) => row.question === null);
        const rest = shelfLive.filter((row) => row.question === null);
        if (rest.length > 0) {
          const line = {
            id: `${sub.key}/rest`,
            shelf: sub.key,
            pillar: category.key,
            group: sub.group,
            label: shelf.restLabel,
            kind: shelf.kind,
            count: rest.length,
            catalogueCount: all.length,
            rowIds: ordered(rest),
            anchor:
              shelf.sectionPage && all.length > 0
                ? `${shelf.sectionPage}#shelf-group-${sub.key}-rest`
                : null,
          };
          placeLine(line, rest);
          restLines.push(line);
        }
      } else {
        const tracks = uniq(shelfLive.map((row) => row.track));
        for (const track of tracks) {
          const list = shelfLive.filter((row) => row.track === track);
          const line = {
            id: `${sub.key}/track:${track ?? 'unclassified'}`,
            shelf: sub.key,
            pillar: category.key,
            group: sub.group,
            track,
            kind: shelf.kind,
            count: list.length,
            catalogueCount: shelfRows.filter((row) => row.track === track).length,
            rowIds: ordered(list),
            // The track's own group when the page renders one (the heading
            // that prints catalogueCount, open on arrival), else the shelf's.
            anchor: shelf.sectionPage
              ? trackGroupAnchored.has(sub.key)
                ? `${shelf.sectionPage}#shelf-group-${sub.key}-${track || 'unclassified'}`
                : `${shelf.sectionPage}#shelf-${sub.key}`
              : null,
          };
          placeLine(line, list);
          trackLines.push(line);
        }
      }
    }
  }
  // Where the rule's home is not where the line belongs: registry.
  // questionHomes, each with the reason a person wrote. The rule itself is
  // not changed for one line: registryProblems refuses an override the rule
  // now agrees with, or one whose area holds too few of the line's rows.
  const homeOverrides = notes(registry?.questionHomes) ? registry.questionHomes : {};
  for (const line of [...questions, ...trackLines, ...restLines]) {
    line.homeBy = 'rule';
    const override = homeOverrides[line.id];
    if (!notes(override) || !topicOrder.has(override.home)) continue;
    line.ruleHome = line.home;
    line.home = override.home;
    line.homeBy = 'registry';
    line.alsoIn = line.topicShare
      .filter((entry) => entry.topic !== override.home && atLeastHalf(entry.count, line.count))
      .map((entry) => entry.topic);
  }
  const questionOrder = new Map(questions.map((q, index) => [q.id, index]));
  const questionIdOf = (row) => (row.question === null ? null : `${row.shelf}/${row.question}`);

  // --- pairs (153) ---------------------------------------------------------
  const N = stats.length;
  const topicCount = new Map(topicKeys.map((key) => [key, 0]));
  const pairCount = new Map();
  const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const byPillarN = new Map(pillars.map((pillar) => [pillar, {n: 0, topics: new Map(), pairs: new Map()}]));
  const known = (row) => row.topics.filter((key) => topicOrder.has(key));
  for (const row of stats) {
    const topics = known(row);
    const pillar = byPillarN.get(row.pillar);
    pillar.n += 1;
    for (const key of topics) {
      topicCount.set(key, topicCount.get(key) + 1);
      pillar.topics.set(key, (pillar.topics.get(key) ?? 0) + 1);
    }
    for (let i = 0; i < topics.length; i += 1) {
      for (let j = i + 1; j < topics.length; j += 1) {
        const key = pairKey(topics[i], topics[j]);
        pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
        pillar.pairs.set(key, (pillar.pairs.get(key) ?? 0) + 1);
      }
    }
  }
  // The same pairs on the catalogue basis: what a page prints as "N entries
  // are about both" (relationBetween), beside area totals that are the
  // catalogue's too.
  const cataloguePairCount = new Map();
  for (const row of catalogue) {
    const topics = known(row);
    for (let i = 0; i < topics.length; i += 1) {
      for (let j = i + 1; j < topics.length; j += 1) {
        const key = pairKey(topics[i], topics[j]);
        cataloguePairCount.set(key, (cataloguePairCount.get(key) ?? 0) + 1);
      }
    }
  }
  const PN = people.length;
  const peopleTopicCount = new Map(topicKeys.map((key) => [key, 0]));
  const peoplePairCount = new Map();
  for (const person of people) {
    const topics = uniq(person.topics ?? []).filter((key) => topicOrder.has(key));
    for (const key of topics) peopleTopicCount.set(key, peopleTopicCount.get(key) + 1);
    for (let i = 0; i < topics.length; i += 1) {
      for (let j = i + 1; j < topics.length; j += 1) {
        const key = pairKey(topics[i], topics[j]);
        peoplePairCount.set(key, (peoplePairCount.get(key) ?? 0) + 1);
      }
    }
  }
  const moderateMinZ = typeof registry?.tagEdges?.moderateMinZ === 'number' ? registry.tagEdges.moderateMinZ : null;
  const pairs = [];
  const sortedTopics = [...topicKeys].sort(byCodeUnit);
  for (let i = 0; i < sortedTopics.length; i += 1) {
    for (let j = i + 1; j < sortedTopics.length; j += 1) {
      const a = sortedTopics[i];
      const b = sortedTopics[j];
      const key = `${a}|${b}`;
      const count = pairCount.get(key) ?? 0;
      const na = topicCount.get(a);
      const nb = topicCount.get(b);
      const expected = N ? (na * nb) / N : 0;
      const lift = expected ? count / expected : 0;
      const p0 = N ? (na / N) * (nb / N) : 0;
      const variance = N * p0 * (1 - p0);
      const z = variance > 0 ? (count - N * p0) / Math.sqrt(variance) : 0;
      let within = {obs: 0, exp: 0};
      for (const pillar of byPillarN.values()) {
        if (pillar.n === 0) continue;
        within.obs += pillar.pairs.get(key) ?? 0;
        within.exp += ((pillar.topics.get(a) ?? 0) * (pillar.topics.get(b) ?? 0)) / pillar.n;
      }
      const peopleCount = peoplePairCount.get(key) ?? 0;
      const peopleExpected = PN ? (peopleTopicCount.get(a) * peopleTopicCount.get(b)) / PN : 0;
      const peopleLift = peopleExpected ? peopleCount / peopleExpected : 0;
      const strong = count >= RELATED_TOPIC_MIN_ROWS && lift >= RELATED_TOPIC_MIN_LIFT && z >= EDGE_MIN_Z;
      const moderateByLift =
        !strong && count >= RELATED_TOPIC_MIN_ROWS && lift >= MODERATE_MIN_LIFT && peopleLift >= MODERATE_MIN_LIFT;
      // The optional floor compares the unrounded z, like every other gate.
      const heldBackByZ = moderateByLift && moderateMinZ !== null && z < moderateMinZ;
      const moderate = moderateByLift && !heldBackByZ;
      pairs.push({
        a,
        b,
        id: `${a}--${b}`,
        // Live rows with both: the basis of lift, z and the edge rules. Not
        // printed; catalogueCount is.
        count,
        catalogueCount: cataloguePairCount.get(key) ?? 0,
        expected: round(expected, 2),
        lift: round(lift, 2),
        withinPillarLift: within.exp ? round(within.obs / within.exp, 2) : 0,
        z: round(z, 2),
        bGivenA: na ? round(count / na, 3) : 0,
        aGivenB: nb ? round(count / nb, 3) : 0,
        peopleCount,
        peopleLift: round(peopleLift, 2),
        strength: strong ? 'strong' : moderate ? 'moderate' : null,
        // Moderate by lift, but under registry.tagEdges.moderateMinZ.
        heldBackByZ,
      });
    }
  }
  const pairById = new Map(pairs.map((pair) => [pairKey(pair.a, pair.b), pair]));
  const pairOf = (a, b) => pairById.get(pairKey(a, b)) ?? null;

  // --- tag edges: strong ∪ moderate, with what they are made of ------------
  const tagEdges = pairs
    .filter((pair) => pair.strength)
    .map((pair) => {
      const shared = stats.filter((row) => row.topics.includes(pair.a) && row.topics.includes(pair.b));
      const kindCounts = Object.fromEntries(QUESTION_KINDS.map((kind) => [kind, 0]));
      for (const row of shared) if (row.kind in kindCounts) kindCounts[row.kind] += 1;
      const {kind, kindShares} = edgeKind(kindCounts, shared.length);
      const mix = edgeMix(kindCounts, shared.length);
      const perQuestion = new Map();
      for (const row of shared) {
        const id = questionIdOf(row);
        if (id) perQuestion.set(id, (perQuestion.get(id) ?? 0) + 1);
      }
      const topQuestions = [...perQuestion.entries()]
        .sort((x, y) => y[1] - x[1] || questionOrder.get(x[0]) - questionOrder.get(y[0]))
        .slice(0, 4)
        .map(([id, count]) => ({id, count}));
      return {
        ...pair,
        kind,
        kindCounts,
        kindShares,
        mix,
        questions: topQuestions,
        picks: ordered(shared.filter((row) => row.pick)),
      };
    });

  // --- guide edges: explained together in the Hub's own guides -------------
  const routeTargets = new Set(
    Object.values(vocab.topicRoutes ?? {}).map((to) => String(to).split('#')[0]),
  );
  const guidePages = (docPageLinks ?? [])
    .filter(
      (page) =>
        (GUIDE_SECTIONS.includes(page.section) || routeTargets.has(page.permalink)) &&
        !LIST_SECTIONS.includes(page.section) &&
        !page.mountsShelf,
    )
    .map((page) => {
      const linked = page.rowIds.map((id) => rowById.get(id)).filter((row) => row && row.live);
      const explains = topicKeys.filter(
        (key) => linked.filter((row) => row.topics.slice(0, 2).includes(key)).length >= GUIDE_MIN_ROWS,
      );
      return {permalink: page.permalink, title: page.title, section: page.section, rows: page.rowIds.length, explains};
    })
    .filter((page) => page.explains.length > 0)
    .sort((x, y) => x.rows - y.rows || byCodeUnit(x.permalink, y.permalink));
  const guideEdges = [];
  for (let i = 0; i < sortedTopics.length; i += 1) {
    for (let j = i + 1; j < sortedTopics.length; j += 1) {
      const a = sortedTopics[i];
      const b = sortedTopics[j];
      const pages = guidePages.filter((page) => page.explains.includes(a) && page.explains.includes(b));
      if (pages.length < GUIDE_MIN_PAGES) continue;
      guideEdges.push({a, b, id: `${a}--${b}`, pageCount: pages.length, pages: pages.map((page) => page.permalink)});
    }
  }

  // --- glossary and doc headings -------------------------------------------
  const glossary = parseGlossary(glossaryMd ?? '', glossaryPermalink);
  const glossaryByAnchor = new Map(glossary.map((term) => [term.anchor, term]));
  const docHeadings = {};
  const headingSources = {[glossaryPermalink]: glossaryMd ?? '', ...docSources};
  for (const permalink of Object.keys(headingSources).sort(byCodeUnit)) {
    docHeadings[permalink] = parseHeadings(headingSources[permalink]).map(({depth, text, id}) => ({depth, text, id}));
  }
  // --- what each area is: the foundation's own section file ------------------
  const meaningInput = {
    topicKeys,
    glossaryByAnchor,
    glossaryPermalink,
    docDescriptions: (docPageLinks ?? []).map((page) => ({permalink: page.permalink, description: page.description ?? null})),
  };
  const meaningProblems = Object.hasOwn(viewSections, 'areaMeanings')
    ? areaMeaningsProblems(viewSections.areaMeanings, meaningInput)
    : ['data/explore/sections/areaMeanings.json is missing: every area needs its one plain sentence'];
  const meanings = meaningProblems.length === 0 ? deriveAreaMeanings(viewSections.areaMeanings, meaningInput) : {};

  // --- evidence and security by placement ----------------------------------
  const evidenceShelves = new Set(registry?.evidence?.shelves ?? []);
  const security = registry?.security ?? {};
  const securityShelves = new Set(security.shelves ?? []);
  const securityTracks = new Set(security.tracks ?? []);
  const isEvidence = (row) => evidenceShelves.has(row.shelf);
  const isSecurity = (row) => securityShelves.has(row.shelf) || securityTracks.has(row.track);
  const byTrack = (list) => {
    const counts = new Map();
    for (const row of list) counts.set(row.track, (counts.get(row.track) ?? 0) + 1);
    return [...counts.entries()].map(([track, count]) => ({track, count}));
  };
  const byPlacement = (list) => {
    const counts = new Map();
    for (const row of list) {
      const where = securityShelves.has(row.shelf) ? `shelf:${row.shelf}` : `track:${row.track}`;
      counts.set(where, (counts.get(where) ?? 0) + 1);
    }
    return [...counts.entries()].map(([placement, count]) => ({placement, count}));
  };
  const byQuestion = (list) => {
    const counts = new Map();
    for (const row of list) {
      const id = questionIdOf(row);
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((x, y) => questionOrder.get(x[0]) - questionOrder.get(y[0]))
      .map(([id, count]) => ({id, count}));
  };
  // Counted on the catalogue (what the shelf pages list), named from the live
  // rows (what a reader can open today).
  const evidenceAll = catalogue.filter(isEvidence);
  const evidenceRows = stats.filter(isEvidence);
  const securityAll = catalogue.filter(isSecurity);
  const securityRows = stats.filter(isSecurity);
  const securityTopic = security.topic ?? null;

  // --- skills (first skill, tools and resources, live) ---------------------
  const skillPool = stats.filter((row) => row.pillar !== 'opportunities' && row.firstSkill);
  const skillTotals = new Map();
  for (const row of skillPool) skillTotals.set(row.firstSkill, (skillTotals.get(row.firstSkill) ?? 0) + 1);

  // --- people --------------------------------------------------------------
  const purposeKeys = [...(vocab.purposeKeys ?? [])];
  const personOrder = [...people].sort((a, b) => compareRowNames(a.name, b.name) || byCodeUnit(a.id, b.id));
  // The areas a /people starter lane speaks to: its own homeQuery.topic
  // (STARTER_LANES, through vocab), then the extensions the registry adds.
  const laneTopics = startLaneTopics(vocab, registry);
  // Dated lifecycles come from datePassed (vocab), never from the registry,
  // and a dated row is never standing, whatever the registry says (the
  // checker also refuses it there).
  const datedLifecycles = new Set(vocab.datedLifecycles ?? []);
  const standingLifecycles = new Set(
    (registry?.opportunities?.standingLifecycles ?? []).filter((lifecycle) => !datedLifecycles.has(lifecycle)),
  );
  /** A dated window a page may name at build: its day is at least
   * NAMED_DATED_MIN_DAYS after asOf (nameableAtBuild). */
  const nameableDated = (row) => {
    const day = windowDay(row);
    return day !== null && day >= nameableFrom;
  };

  // --- start with: which picks qualify, and in what order (startWithPicks) --
  const startWith = notes(registry?.startWith) ? registry.startWith : {};
  const understandingAreas = new Set(Array.isArray(startWith.understanding) ? startWith.understanding : []);
  // A language, a country or a place named in a pick's reason line: the
  // languages /learning labels (src/data/languageLabels.json), the countries
  // data/regions.json files, and the place words the registry adds.
  const placePattern = wholeWords([
    ...(vocab.languageNames ?? []),
    ...(vocab.countryNames ?? []),
    ...(Array.isArray(startWith.placeWords) ? startWith.placeWords : []),
  ]);
  /** The line a page prints as a pick's reason: its recommendedFor, or its
   * landmark when it has none. */
  const reasonLine = (row) => row.recommendedFor ?? row.landmark ?? '';
  const placeSpecific = (row) => row.nonEnglish || Boolean(placePattern && placePattern.test(reasonLine(row)));
  const levelRank = (row) => (levels.includes(row.level) ? levels.indexOf(row.level) : levels.length);
  /** A person tied to one language or place, by the same rule as a pick
   * (placeSpecific): every language they publish in (people.json
   * `languages`) is other than English, or the line a page prints for them
   * names a language, a country or a place. */
  const personPlaceSpecific = (person, reason) => {
    const codes = Array.isArray(person.languages) ? person.languages : [];
    const nonEnglish = codes.length > 0 && !codes.some((code) => code === 'en' || String(code).startsWith('en-'));
    return nonEnglish || Boolean(placePattern && placePattern.test(reason));
  };

  // --- topics --------------------------------------------------------------
  const topics = {};
  for (const key of topicKeys) {
    const has = (row) => row.topics.includes(key);
    const first = (row) => row.topics[0] === key;
    const inCatalogue = catalogue.filter(has);
    const inStats = stats.filter(has);
    const inLearning = learning.filter(has);
    const countBy = (list, field, keys) =>
      Object.fromEntries(keys.map((value) => [value, list.filter((row) => row[field] === value).length]));
    const ladderOf = (list) => ({
      ...countBy(list, 'level', levels),
      unstated: list.filter((row) => !levels.includes(row.level)).length,
    });
    // The rungs: live resources without the evidence shelves (see "WHICH
    // NUMBER GOES BESIDE WHICH LINK" at the top).
    const inRungs = inLearning.filter((row) => !isEvidence(row));

    const withTopicPeople = people.filter((person) => (person.topics ?? []).includes(key));
    const picks = namedPeople(personOrder, key, laneTopics, personPlaceSpecific);

    // Start with: the Hub's picks tagged here, off the opportunities pillar
    // and the evidence shelves (each has a step of its own), that QUALIFY —
    // their main subject is the area (first topic), or their recommendedFor
    // line names the area's job (registry.startWith.jobWords, whole words,
    // any case) — in reader-need order (the ORDER note at the top). A pick
    // merely tagged here is never named under it.
    const startRows = inStats.filter((row) => row.pick && row.pillar !== 'opportunities' && !isEvidence(row));
    const jobPattern = wholeWords(notes(startWith.jobWords) ? startWith.jobWords[key] : null, {caseless: true});
    const byJob = (row) => !first(row) && Boolean(jobPattern && row.recommendedFor && jobPattern.test(row.recommendedFor));
    const qualifying = startRows.filter((row) => first(row) || byJob(row));
    const understanding = understandingAreas.has(key);
    const startKey = (row) => [
      placeSpecific(row) ? 1 : 0,
      understanding && row.pillar !== 'resources' ? 1 : 0,
      understanding ? levelRank(row) : 0,
      first(row) ? 0 : 1,
      row.catalogueRank,
    ];
    const startIds = [...qualifying].sort((a, b) => compareTuples(startKey(a), startKey(b))).map((row) => row.id);

    const toolsResources = skillPool.filter(has);
    const skills = [];
    for (const skill of vocab.skillKeys ?? []) {
      const count = toolsResources.filter((row) => row.firstSkill === skill).length;
      if (count === 0) continue;
      const lift =
        (count / toolsResources.length) / ((skillTotals.get(skill) ?? 0) / skillPool.length);
      skills.push({skill, count, lift: round(lift, 2)});
    }

    // Counted on the catalogue, named from the live rows (ONE COUNT BASIS).
    const evidenceAllHere = inCatalogue.filter(isEvidence);
    const evidence = inStats.filter(isEvidence);
    const placedAllHere = inCatalogue.filter(isSecurity);
    const placed = inStats.filter(isSecurity);
    const opportunitiesAllHere = inCatalogue.filter((row) => row.pillar === 'opportunities');
    const opportunities = inStats.filter((row) => row.pillar === 'opportunities');
    const groupsOfOpportunities = pillarGroups.filter((group) => group.pillar === 'opportunities').map((group) => group.key);
    const standingHere = orderEntries(opportunities.filter((row) => standingLifecycles.has(row.lifecycle)));
    const datedHere = [...opportunities.filter((row) => datedLifecycles.has(row.lifecycle))].sort(compareDated);
    const datedEntry = (row) => ({id: row.id, lifecycle: row.lifecycle, lifecycleDate: row.lifecycleDate});
    /** The area's own (first topic) first, and in each part any that cost
     * money last — a reader scans a short list of openings for free ones. */
    const ownThenPaidLast = (list) => {
      const paidLast = (part) => [...part.filter((row) => row.cost !== 'paid'), ...part.filter((row) => row.cost === 'paid')];
      return [...paidLast(list.filter(first)), ...paidLast(list.filter((row) => !first(row)))];
    };
    const ownFirst = (list) => [...list.filter(first), ...list.filter((row) => !first(row))];
    // The security area names the openings the Hub PLACES on its security
    // shelves and tracks (registry.security: the contests, bounties and
    // safety fellowships) before the rest — the helplines and general
    // programmes merely tagged with it — each part in the order above. It
    // is the one area the registry files by placement, so no other area's
    // order moves.
    const placedFirst = key === securityTopic;
    const placedThenRest = (list, order) =>
      placedFirst ? [...order(list.filter(isSecurity)), ...order(list.filter((row) => !isSecurity(row)))] : order(list);
    const datedNameable = datedHere.filter(nameableDated);

    // What the area is: its own authored sentence (areaMeanings), never a
    // route page's description, which says what that page is.
    const meaning = meanings[key] ?? null;
    const areaTerm = meaning?.more?.anchor ?? null;
    const routeTo = vocab.topicRoutes?.[key] ?? null;

    topics[key] = {
      key,
      zone: zoneOfTopic.get(key) ?? null,
      route: routeTo,
      /** {text, more: {anchor, heading, href} | null} — areaMeanings.json. */
      meaning,
      /** The glossary term the meaning's "more" opens, or null. */
      areaTerm,
      counts: {catalogue: inCatalogue.length, learning: inLearning.length, stats: inStats.length},
      primary: {
        catalogue: inCatalogue.filter(first).length,
        learning: inLearning.filter(first).length,
        stats: inStats.filter(first).length,
      },
      byPillar: {
        catalogue: countBy(inCatalogue, 'pillar', pillars),
        stats: countBy(inStats, 'pillar', pillars),
      },
      ladder: {learning: ladderOf(inLearning), withoutEvidence: ladderOf(inRungs)},
      ladderPrimary: {learning: ladderOf(inLearning.filter(first)), withoutEvidence: ladderOf(inRungs.filter(first))},
      // A rung's entries and its full/thin/omitted state, off the evidence
      // shelves. `evidenceFree` is never printed: a page prints a level's
      // /learning count (learnRung).
      rungs: Object.fromEntries(
        levels.map((level) => {
          const onRung = inRungs.filter((row) => row.level === level);
          return [
            level,
            {
              evidenceFree: onRung.length,
              state: stepState(onRung.length),
              rowIds: ordered(onRung),
              // The only entries a page names for the level: those whose
              // main subject is the area (learnRung's examples).
              mainRowIds: ordered(onRung.filter(first)),
            },
          ];
        }),
      ),
      rowIds: ordered(inStats),
      /** Start with (startWithPicks): the qualifying picks in reader-need
       * order, how many are the area's own (first topic) and how many
       * qualify by a job word, how many name a language or place, whether
       * the area is an "understanding" one, and how many picks tagged here
       * do not qualify (about something else; never named here). */
      start: {
        rowIds: startIds,
        own: qualifying.filter(first).length,
        byJob: qualifying.filter(byJob).length,
        placeSpecific: qualifying.filter(placeSpecific).length,
        understanding,
        notQualifying: startRows.length - qualifying.length,
      },
      people: {
        total: withTopicPeople.length,
        byPurpose: Object.fromEntries(
          purposeKeys.map((purpose) => [purpose, withTopicPeople.filter((person) => person.purpose === purpose).length]),
        ),
        picks,
        /** How many of the picks are tied to one language or place (listed
         * after the rest). */
        placeSpecific: picks.filter((pick) => pick.placeSpecific).length,
      },
      skills: {pool: toolsResources.length, byFirstSkill: skills},
      evidence: {
        count: evidenceAllHere.length,
        live: evidence.length,
        primary: evidenceAllHere.filter(first).length,
        byTrack: byTrack(evidenceAllHere),
        rowIds: ordered(evidence),
      },
      security: {
        count: placedAllHere.length,
        live: placed.length,
        byPlacement: byPlacement(placedAllHere),
        byQuestion: byQuestion(placedAllHere),
        rowIds: ordered(placed),
        // Internal: whether the Hub files this area apart from the security
        // area (apartButExplained says it in words). Never printed.
        tagLiftWithSecurityTopic: securityTopic && securityTopic !== key ? pairOf(key, securityTopic)?.lift ?? null : null,
        sharedWithSecurityTopic: securityTopic && securityTopic !== key ? pairOf(key, securityTopic)?.catalogueCount ?? 0 : null,
      },
      opportunities: {
        count: {catalogue: opportunitiesAllHere.length, stats: opportunities.length},
        byGroup: countBy(opportunitiesAllHere, 'group', groupsOfOpportunities),
        // Open with no date that ends them: safe to list as open on any day.
        standing: standingHere.map((row) => row.id),
        // Open until a date: earliest first, verbatim date, for DeadlineNote
        // to mark once it is behind the reader. Never counted as open here.
        dated: datedHere.map(datedEntry),
        // What a page may NAME at build, in the order to name it
        // (namedOpportunities): every standing one first, then the dated
        // ones whose day is at least NAMED_DATED_MIN_DAYS after asOf
        // (earliest first); each part the area's own first, paid last — and,
        // in the security area (placedFirst), the security-placed ones
        // before the rest in each part.
        // heldBack: the dated ones not named — passed, too close, or with
        // no day to judge by. Counted all the same.
        named: {
          standing: placedThenRest(standingHere, ownThenPaidLast).map((row) => row.id),
          dated: placedThenRest(datedNameable, ownFirst).map(datedEntry),
          heldBack: datedHere.length - datedNameable.length,
          placedFirst,
        },
        access: countBy(opportunitiesAllHere, 'accessKind', ['countries', 'region', 'none']),
      },
      questions: {
        home: questions.filter((q) => q.home === key).map((q) => q.id),
        alsoIn: questions.filter((q) => q.alsoIn.includes(key)).map((q) => q.id),
        trackLines: trackLines.filter((line) => line.home === key).map((line) => line.id),
      },
      guides: guidePages.filter((page) => page.explains.includes(key)).map((page) => page.permalink),
    };
  }

  // --- the one absence a page states ----------------------------------------
  // Two areas the Hub's guides explain together while few entries carry both
  // tags (at least APART_MIN_ROWS live rows, under APART_MAX_LIFT): a page
  // says so in words (apartDetail in explore-words.js), so a reader never
  // concludes the two are unrelated. The pairs apart WITHOUT guides are not
  // listed anywhere: "no line" is not a finding a reader can use.
  const guideEdgeById = new Map(guideEdges.map((edge) => [edge.id, edge]));
  const guideTitle = new Map(guidePages.map((page) => [page.permalink, page.title]));
  const apart = pairs
    .filter((pair) => pair.count >= APART_MIN_ROWS && pair.lift < APART_MAX_LIFT && guideEdgeById.has(pair.id))
    .map((pair) => {
      const guide = guideEdgeById.get(pair.id);
      return {
        id: pair.id,
        a: pair.a,
        b: pair.b,
        both: pair.catalogueCount,
        guides: guide.pageCount,
        pages: guide.pages.map((permalink) => ({permalink, title: guideTitle.get(permalink) ?? permalink})),
        security: pair.a === securityTopic || pair.b === securityTopic ? securityTopic : null,
      };
    });

  const model = {
    version: MODEL_VERSION,
    /** The build's day (input.asOf): which dated windows a page may name. */
    asOf,
    thresholds: {
      relatedTopicMinRows: RELATED_TOPIC_MIN_ROWS,
      relatedTopicMinLift: RELATED_TOPIC_MIN_LIFT,
      edgeMinZ: EDGE_MIN_Z,
      moderateMinLift: MODERATE_MIN_LIFT,
      moderateMinZ,
      homeMinRows: HOME_MIN_ROWS,
      guideMinRows: GUIDE_MIN_ROWS,
      guideMinPages: GUIDE_MIN_PAGES,
      stepMin: STEP_MIN,
      apartMinRows: APART_MIN_ROWS,
      apartMaxLift: APART_MAX_LIFT,
      areaMeaningMax: AREA_MEANING_MAX,
      namedDatedMinDays: NAMED_DATED_MIN_DAYS,
    },
    topicKeys,
    zones: zoneList.map((zone) => ({key: zone.key, label: zone.label, topics: [...zone.topics]})),
    populations: {catalogue: catalogue.length, learning: learning.length, stats: stats.length},
    pillars,
    /** {pillars: {key: name}, groups: {'<pillar>/<group>': name}, shelves:
     * {key: name}}: the catalogue's own names, for a view to print. */
    labels,
    /** Each pillar's groups, in catalogue order: {pillar, key, label}. */
    groups: pillarGroups,
    shelves,
    rows,
    topics,
    pairs,
    tagEdges,
    guidePages,
    guideEdges,
    /** Pairs the guides join while the tags keep them apart (apartButExplained). */
    apart,
    questions,
    trackLines,
    restLines,
    // count: the catalogue (printed); live: the live rows rowIds names.
    evidence: {
      shelves: [...evidenceShelves],
      count: evidenceAll.length,
      live: evidenceRows.length,
      byTrack: byTrack(evidenceAll),
      rowIds: ordered(evidenceRows),
    },
    security: {
      topic: securityTopic,
      /** Where the Hub files security (registry.security): these shelves,
       * and these tracks on any shelf. */
      shelves: [...securityShelves],
      tracks: [...securityTracks],
      count: securityAll.length,
      live: securityRows.length,
      byPlacement: byPlacement(securityAll),
      byQuestion: byQuestion(securityAll),
      rowIds: ordered(securityRows),
      // All catalogue: topicTagged is what /landscape?topic=<security topic>
      // shows (landscapeHandoff), so a page prints one number for it.
      topicTagged: catalogue.filter((row) => row.topics.includes(securityTopic)).length,
      placedOrTagged: catalogue.filter((row) => isSecurity(row) || row.topics.includes(securityTopic)).length,
      placedWithoutTopic: securityAll.filter((row) => !row.topics.includes(securityTopic)).length,
    },
    opportunities: {
      standingLifecycles: [...standingLifecycles].sort(byCodeUnit),
      datedLifecycles: [...datedLifecycles].sort(byCodeUnit),
      /** The first day a dated window may end on and still be named at
       * build: asOf plus NAMED_DATED_MIN_DAYS. */
      nameableFrom,
    },
    // "Skill tags cover N% of entries": any skill, any pillar, live rows.
    skillCoverage: {
      withSkill: stats.filter((row) => row.skills.length > 0).length,
      total: stats.length,
    },
    people: {
      total: people.length,
      byPurpose: Object.fromEntries(purposeKeys.map((purpose) => [purpose, people.filter((person) => person.purpose === purpose).length])),
      laneTopics,
    },
    glossary,
    glossaryPermalink,
    docHeadings,
    levels,
    diagnostics: {
      duplicateIds,
      unknownTopics: uniq(rows.flatMap((row) => row.topics.filter((key) => !topicOrder.has(key)))).sort(byCodeUnit),
    },
  };
  const declaredSections = Object.fromEntries(
    extensions.filter((extension) => extension.section?.name).map((extension) => [extension.section.name, extension.owner]),
  );
  model.problems = registryProblems(model, registry, vocab, {docPageLinks, declaredSections});
  model.problems.push(...meaningProblems.map((message) => `data/explore/sections/areaMeanings.json: ${message}`));
  // The views' own sections, each checked by its view and, when clean,
  // derived into model.sections[<name>] for its projection.
  const context = sectionContext(model, vocab, {
    docPageLinks,
    summaryOf: (id) => summaryById.get(id) ?? '',
    docSource: (permalink) => headingSources[permalink] ?? null,
  });
  const {sections, problems} = runExtensions({extensions, viewSections, context});
  model.sections = sections;
  model.problems.push(...problems);
  return model;
}

// ---------------------------------------------------------------------------
// People named under an area: only with a reason a person wrote.

/**
 * The people a page names under `key`, each with the line that says why:
 *
 *   'recommended'  recommendedFor, with the area among their first two topics
 *                  — the reason is that line;
 *   'start'        startWhy, when a /people starter lane they are on speaks
 *                  to the area (laneTopics) and they carry it, or the area is
 *                  among their first two topics — the reason is startWhy.
 *
 * Nobody else: a person who merely has work on the map here is counted
 * (people.total, "N people tagged <area> on the People map"), never named.
 *
 * ORDER, as "Start with" orders its picks first: the people tied to no one
 * language or place first (`placeSpecific(person, reason)` false: the model
 * passes the rule it uses for picks), then those who are — never dropped,
 * only after. Within each band, the recommendations, then the starter lines;
 * within each tier, the people whose first topic is the area, then the rest,
 * each in `personOrder` (compareRowNames: the order the People map lists
 * names in). Exported for the tests.
 *
 * @returns [{id, name, href, tier, reason, placeSpecific, avatar, platform,
 *   languages}] — reason is never empty; avatar is the reviewed photo /people
 *   draws (data/people.json `avatar`, a file in static/people-avatars) or
 *   null, platform the one place to follow them (`primaryPlatform`), and
 *   languages what they publish in, so a page can show a face, where to
 *   follow and the language beside the name.
 */
function namedPeople(personOrder, key, laneTopics, placeSpecific = () => false) {
  const topicsOf = (person) => person.topics ?? [];
  const focusFirst = (list) => [...list.filter((person) => topicsOf(person)[0] === key), ...list.filter((person) => topicsOf(person)[0] !== key)];
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  const recommended = personOrder.filter((person) => text(person.recommendedFor) && topicsOf(person).slice(0, 2).includes(key));
  const start = personOrder.filter(
    (person) =>
      text(person.startWhy) &&
      topicsOf(person).includes(key) &&
      ((person.startFor ?? []).some((lane) => (laneTopics[lane] ?? []).includes(key)) || topicsOf(person).slice(0, 2).includes(key)),
  );
  const out = [];
  const named = new Set();
  const push = (person, tier, reason) => {
    if (named.has(person.id)) return;
    named.add(person.id);
    out.push({
      id: person.id,
      name: person.name,
      href: `/people#person-${person.id}`,
      tier,
      reason,
      placeSpecific: placeSpecific(person, reason),
      avatar: typeof person.avatar === 'string' && person.avatar ? person.avatar : null,
      platform: person.primaryPlatform ?? null,
      languages: Array.isArray(person.languages) ? [...person.languages] : [],
    });
  };
  for (const person of focusFirst(recommended)) push(person, 'recommended', text(person.recommendedFor));
  for (const person of focusFirst(start)) push(person, 'start', text(person.startWhy));
  return [...out.filter((pick) => !pick.placeSpecific), ...out.filter((pick) => pick.placeSpecific)];
}

// ---------------------------------------------------------------------------
// What each area is: data/explore/sections/areaMeanings.json.
//
// A foundation section in a file of its own (FOUNDATION_FILES), not a view's:
// every view prints it (the outline's areas, each guide's "In one line", the
// map's nodes, the security board's own area), and the owner edits it as
// prose. One plain sentence per area that says what the AREA is — never a
// glossary term's definition of one thing in it ("An AI tool built
// specifically for programming" is a coding assistant, not Coding with AI),
// never a route page's description (which says what that page is) — with an
// optional glossary term for "more".
//
//   {"_about": "…", "areas": {"<topic>": {"text": "…", "more": "<glossary anchor>" | null}}}

/** Every problem with the areaMeanings section, as messages; [] when clean.
 *
 * @param input.topicKeys        TOPIC_LABELS keys, in order
 * @param input.glossaryByAnchor Map anchor → glossary term
 * @param input.docDescriptions  [{permalink, description}] of every docs page
 */
function areaMeaningsProblems(data, {topicKeys = [], glossaryByAnchor = new Map(), docDescriptions = []} = {}) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(data)) return ['must be an object: {areas: {<topic>: {text, more}}}'];
  for (const key of Object.keys(data)) if (!key.startsWith('_') && key !== 'areas') say(`unknown key '${key}': the section reads only 'areas'`);
  const areas = data.areas;
  if (!notes(areas)) return [...problems, 'areas must be an object of topic → {text, more}'];
  const known = new Set(topicKeys);
  const normal = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  const descriptions = new Map();
  for (const page of docDescriptions) if (page.description) descriptions.set(normal(page.description), page.permalink);
  const seen = new Map();
  for (const topic of topicKeys) if (!Object.hasOwn(areas, topic)) say(`areas has no entry for '${topic}': every area needs its sentence`);
  for (const [topic, entry] of Object.entries(areas)) {
    if (topic.startsWith('_')) continue;
    const name = `areas['${topic}']`;
    if (!known.has(topic)) say(`${name}: '${topic}' is not a TOPIC_LABELS key`);
    if (!notes(entry)) {
      say(`${name} must be {text, more}`);
      continue;
    }
    for (const key of Object.keys(entry)) if (!key.startsWith('_') && !['text', 'more'].includes(key)) say(`${name} has an unknown key '${key}'`);
    const text = entry.text;
    if (typeof text !== 'string' || text !== text.trim() || /\s{2,}/.test(text)) {
      say(`${name}.text must be one trimmed line of text`);
      continue;
    }
    if (text.length > AREA_MEANING_MAX) say(`${name}.text is ${text.length} characters; an area's meaning is one sentence of at most ${AREA_MEANING_MAX}`);
    if (text.length < AREA_MEANING_MIN) say(`${name}.text is ${text.length} characters: say what the area holds, in at least ${AREA_MEANING_MIN}`);
    if (!/[.]$/.test(text)) say(`${name}.text must end with a full stop`);
    if (firstSentence(text) !== text) say(`${name}.text must be one sentence: "${firstSentence(text)}" ends before the rest`);
    for (const problem of plainLanguageProblems(text)) say(`${name}.text says '${problem.match}': ${problem.instead}`);
    const reused = descriptions.get(normal(text));
    if (reused) say(`${name}.text is the description of ${reused}, which says what that page is, not what the area is`);
    for (const term of glossaryByAnchor.values()) {
      if ([term.firstSentence, term.definition].some((line) => normal(line) === normal(text))) {
        say(`${name}.text is the glossary's definition of '${term.heading}', one thing in the area, not the area`);
      }
    }
    if (seen.has(normal(text))) say(`${name}.text repeats areas['${seen.get(normal(text))}']`);
    seen.set(normal(text), topic);
    const more = entry.more;
    if (more !== null && more !== undefined && !glossaryByAnchor.has(more)) say(`${name}.more '${more}' is not a glossary term anchor (use null for none)`);
    if (!('more' in entry)) say(`${name} needs 'more': a glossary term anchor, or null`);
  }
  return problems;
}

/** The checked section as the model keeps it: {topic: {text, more: {anchor,
 * heading, href} | null}}, in TOPIC_LABELS order. */
function deriveAreaMeanings(data, {topicKeys = [], glossaryByAnchor = new Map(), glossaryPermalink = ''} = {}) {
  const out = {};
  for (const topic of topicKeys) {
    const entry = data.areas[topic];
    const term = entry.more ? glossaryByAnchor.get(entry.more) : null;
    out[topic] = {
      text: entry.text,
      more: term ? {anchor: entry.more, heading: term.heading, href: `${glossaryPermalink}#${entry.more}`} : null,
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// The registry, checked against the live data.

/**
 * The areas each /people starter lane speaks to: the lane's own
 * homeQuery.topic (STARTER_LANES in src/lib/peopleFilter.ts, read through
 * vocab — never retyped here), then each topic registry.startForTopics.extend
 * adds for it. Only known lanes, in lane order; a lane with neither is [].
 */
function startLaneTopics(vocab, registry) {
  const home = vocab.starterLaneHomeTopics ?? {};
  const extend = notes(registry?.startForTopics?.extend) ? registry.startForTopics.extend : {};
  const out = {};
  for (const lane of vocab.starterLanes ?? []) {
    const own = home[lane] ? [home[lane]] : [];
    const more = Array.isArray(extend[lane]) ? extend[lane] : [];
    out[lane] = uniq([...own, ...more]);
  }
  return out;
}

/**
 * The keys every registry check resolves against, from the model: what a
 * foundation section may name, and what a view's own section may name.
 */
function knownKeys(model, docPageLinks = []) {
  return {
    topics: new Set(model.topicKeys),
    zones: new Set(model.zones.map((zone) => zone.key)),
    pillars: new Set(model.pillars),
    shelves: new Set(model.shelves.map((shelf) => shelf.key)),
    /** '<pillar>/<group>' of any shelf. */
    groups: new Set(model.shelves.map((shelf) => `${shelf.pillar}/${shelf.group}`)),
    /** Tracks any row carries. */
    tracks: new Set(model.rows.map((row) => row.track).filter(Boolean)),
    /** '<shelf>/<groupKey>' — every question's id. */
    questions: new Set(model.questions.map((q) => q.id)),
    rows: new Set(model.rows.map((row) => row.id)),
    glossaryAnchors: new Set(model.glossary.map((term) => term.anchor)),
    docPages: new Set(docPageLinks.map((page) => page.permalink)),
    levels: new Set(model.levels),
  };
}

/**
 * Every problem with data/explore/registry.json, as messages; [] when none.
 * A registry key that names nothing (a renamed shelf, track, topic or
 * glossary term) is a problem, never a silent miss.
 *
 * @param options.declaredSections  {name: owner view id} — sections views
 *   declare, so a view section put in registry.json is sent to its own file.
 */
function registryProblems(model, registry, vocab, {docPageLinks = [], declaredSections = {}} = {}) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(registry)) return ['registry must be an object'];
  const known = knownKeys(model, docPageLinks);
  const topicKeys = known.topics;
  const shelfKeys = known.shelves;
  const liveShelves = model.shelves.filter((shelf) => shelf.live > 0);
  const trackKeys = known.tracks;
  const groupKeys = known.groups;
  const pillars = known.pillars;

  for (const section of Object.keys(registry)) {
    if (section.startsWith('_')) continue;
    if (FOUNDATION_SECTIONS.includes(section)) continue;
    if (Object.hasOwn(MOVED_SECTIONS, section)) {
      say(`registry.json holds '${section}', which ${MOVED_SECTIONS[section]}`);
    } else if (FOUNDATION_FILES.includes(section)) {
      say(`registry.json holds '${section}', a foundation section kept in its own file: data/explore/sections/${section}.json`);
    } else if (Object.hasOwn(declaredSections, section)) {
      say(
        `registry.json holds '${section}', the section of view '${declaredSections[section]}': ` +
          `a view's own section lives in data/explore/sections/${section}.json, so parallel views never edit one file`,
      );
    } else {
      say(
        `registry has an unknown section '${section}': registry.json holds only the foundation's sections ` +
          `(${FOUNDATION_SECTIONS.join(', ')}). A view's own section is declared by its view ` +
          `(registry: {section, check} in plugins/explore-views/<id>.js) and lives in data/explore/sections/<section>.json`,
      );
    }
  }
  if (model.levels.length === 0) say('vocab.levelKeys is empty: readExploreVocab reads LEVEL_ORDER from src/lib/learningFilter.ts');

  // zones
  const zones = registry.zones?.list;
  if (!Array.isArray(zones) || zones.length === 0) {
    say('zones.list must be a non-empty list');
  } else {
    const seenZone = new Set();
    const seenTopic = new Map();
    for (const zone of zones) {
      if (!zone?.key || typeof zone.label !== 'string' || !Array.isArray(zone.topics) || zone.topics.length === 0) {
        say(`zone ${JSON.stringify(zone?.key)} needs a key, a label and a non-empty topics list`);
        continue;
      }
      if (seenZone.has(zone.key)) say(`zone '${zone.key}' is listed twice`);
      seenZone.add(zone.key);
      for (const topic of zone.topics) {
        if (!topicKeys.has(topic)) say(`zone '${zone.key}' names '${topic}', which is not a TOPIC_LABELS key`);
        if (seenTopic.has(topic)) say(`topic '${topic}' is in zones '${seenTopic.get(topic)}' and '${zone.key}'`);
        seenTopic.set(topic, zone.key);
      }
    }
    for (const topic of model.topicKeys) {
      if (!seenTopic.has(topic)) say(`topic '${topic}' is in no zone`);
    }
  }

  // questionKinds
  const kinds = registry.questionKinds ?? {};
  for (const [pillar, kind] of Object.entries(kinds.pillars ?? {})) {
    if (!pillars.has(pillar)) say(`questionKinds.pillars names '${pillar}', which is not a pillar`);
    if (!QUESTION_KINDS.includes(kind)) say(`questionKinds.pillars['${pillar}'] = '${kind}' is not one of ${QUESTION_KINDS.join(', ')}`);
  }
  for (const [group, kind] of Object.entries(kinds.groups ?? {})) {
    if (!groupKeys.has(group)) say(`questionKinds.groups names '${group}', which is not a <pillar>/<group> of any shelf`);
    if (!QUESTION_KINDS.includes(kind)) say(`questionKinds.groups['${group}'] = '${kind}' is not one of ${QUESTION_KINDS.join(', ')}`);
  }
  for (const [shelf, kind] of Object.entries(kinds.shelves ?? {})) {
    if (!shelfKeys.has(shelf)) say(`questionKinds.shelves names '${shelf}', which is not a shelf`);
    if (!QUESTION_KINDS.includes(kind)) say(`questionKinds.shelves['${shelf}'] = '${kind}' is not one of ${QUESTION_KINDS.join(', ')}`);
  }
  for (const shelf of liveShelves) {
    if (!shelf.kind) say(`shelf '${shelf.key}' resolves to no question kind (questionKinds)`);
  }

  // evidence / security / opportunities
  const evidenceShelves = registry.evidence?.shelves;
  if (!Array.isArray(evidenceShelves) || evidenceShelves.length === 0) say('evidence.shelves must be a non-empty list');
  for (const shelf of evidenceShelves ?? []) if (!shelfKeys.has(shelf)) say(`evidence.shelves names '${shelf}', which is not a shelf`);
  const security = registry.security ?? {};
  if (!topicKeys.has(security.topic)) say(`security.topic '${security.topic}' is not a TOPIC_LABELS key`);
  for (const shelf of security.shelves ?? []) if (!shelfKeys.has(shelf)) say(`security.shelves names '${shelf}', which is not a shelf`);
  for (const track of security.tracks ?? []) if (!trackKeys.has(track)) say(`security.tracks names '${track}', which no row carries`);
  const opportunities = registry.opportunities ?? {};
  for (const key of Object.keys(opportunities)) {
    if (!key.startsWith('_') && !OPPORTUNITY_KEYS.includes(key)) {
      const was = key === 'openLifecycles' ? ": it was renamed standingLifecycles, and a dated window may not be listed in it" : '';
      say(`opportunities has an unknown key '${key}' — it reads only ${OPPORTUNITY_KEYS.join(', ')}${was}`);
    }
  }
  // The dated set is only as good as the probe: a lifecycle datePassed was
  // never asked about could be a dated one counted as neither.
  const probed = new Set(vocab.lifecyclesProbed ?? []);
  for (const lifecycle of uniq(model.rows.map((row) => row.lifecycle).filter(Boolean)).sort(byCodeUnit)) {
    if (!probed.has(lifecycle)) {
      say(`vocab never asked datePassed about lifecycle '${lifecycle}': pass readExploreVocab every lifecycle the catalogue carries (lifecyclesIn)`);
    }
  }
  const standing = opportunities.standingLifecycles;
  if (!Array.isArray(standing)) say('opportunities.standingLifecycles must be a list');
  const lifecycles = new Set(model.rows.filter((row) => row.pillar === 'opportunities').map((row) => row.lifecycle).filter(Boolean));
  const dated = new Set(vocab.datedLifecycles ?? []);
  for (const lifecycle of Array.isArray(standing) ? standing : []) {
    if (!lifecycles.has(lifecycle)) say(`opportunities.standingLifecycles names '${lifecycle}', which no opportunity carries`);
    if (dated.has(lifecycle)) {
      say(
        `opportunities.standingLifecycles names '${lifecycle}', a window that ends on its date (src/lib/datePassed.ts marks it): ` +
          'a page is read for days after its build, so it would call the window open after it closed. Its rows are listed in opportunities.dated instead',
      );
    }
  }

  // startForTopics: only extensions of each lane's own homeQuery.topic.
  const startFor = registry.startForTopics;
  if (!notes(startFor)) {
    say('startForTopics must be an object: {extend: {lane: [topic keys]}}');
  } else {
    for (const key of Object.keys(startFor)) {
      if (key.startsWith('_') || START_FOR_KEYS.includes(key)) continue;
      const was =
        key === 'map'
          ? ": it became 'extend', which lists only the areas a lane adds to its own homeQuery.topic (read from STARTER_LANES in src/lib/peopleFilter.ts, never copied here)"
          : '';
      say(`startForTopics has an unknown key '${key}' — it reads only ${START_FOR_KEYS.join(', ')}${was}`);
    }
    const extend = startFor.extend;
    if (!notes(extend)) {
      say('startForTopics.extend must be an object of lane → topic keys (omit a lane that adds nothing)');
    } else {
      const lanes = new Set(vocab.starterLanes ?? []);
      const home = vocab.starterLaneHomeTopics ?? {};
      for (const [lane, topics] of Object.entries(extend)) {
        if (lane.startsWith('_')) continue;
        if (!lanes.has(lane)) say(`startForTopics.extend names lane '${lane}', which is not in STARTER_LANES`);
        if (!Array.isArray(topics) || topics.length === 0) {
          say(`startForTopics.extend['${lane}'] must be a non-empty list (omit a lane that adds nothing)`);
          continue;
        }
        const seen = new Set();
        for (const topic of topics) {
          if (!topicKeys.has(topic)) say(`startForTopics.extend['${lane}'] names '${topic}', which is not a TOPIC_LABELS key`);
          if (seen.has(topic)) say(`startForTopics.extend['${lane}'] lists '${topic}' twice`);
          seen.add(topic);
          if (home[lane] === topic) {
            say(
              `startForTopics.extend['${lane}'] repeats '${topic}', the lane's own homeQuery.topic in STARTER_LANES: ` +
                'the model already reads it from src/lib/peopleFilter.ts, so list only the areas it adds',
            );
          }
        }
      }
    }
  }
  // The lanes' own home topics must be areas too, or a lane would name no one.
  for (const [lane, topic] of Object.entries(vocab.starterLaneHomeTopics ?? {})) {
    if (topic !== null && !topicKeys.has(topic)) say(`STARTER_LANES['${lane}'].homeQuery.topic '${topic}' is not a TOPIC_LABELS key`);
  }
  for (const lane of vocab.starterLanes ?? []) {
    if (!Object.hasOwn(vocab.starterLaneHomeTopics ?? {}, lane)) say(`vocab has no homeQuery.topic entry for lane '${lane}' (readExploreVocab starterLaneHomeTopics)`);
  }

  // tagEdges: the optional z floor on moderate edges.
  const tagEdges = registry.tagEdges;
  if (!notes(tagEdges)) {
    say('tagEdges must be an object: {moderateMinZ: null | number}');
  } else {
    for (const key of Object.keys(tagEdges)) {
      if (!key.startsWith('_') && !TAG_EDGE_KEYS.includes(key)) say(`tagEdges has an unknown key '${key}' — it reads only ${TAG_EDGE_KEYS.join(', ')}`);
    }
    const floor = tagEdges.moderateMinZ;
    if (!(floor === null || (typeof floor === 'number' && Number.isFinite(floor) && floor >= 0))) {
      say(`tagEdges.moderateMinZ must be null (no floor) or a number ≥ 0, got ${JSON.stringify(floor)}`);
    }
  }

  problems.push(...startWithProblems(registry.startWith, model, vocab));
  problems.push(...questionHomesProblems(registry.questionHomes, model));
  return problems;
}

/**
 * Every problem with registry.startWith, as messages; [] when clean.
 *
 *   understanding  the areas people come to understand rather than to use a
 *                  tool in: their "Start with" lists learning resources
 *                  first, newcomer level first. Topic keys, each once.
 *   jobWords       {topic: [word or phrase]}: a pick tagged with the area
 *                  whose recommendedFor line holds one (whole, any case)
 *                  qualifies for its "Start with" though its first topic is
 *                  another area. Each word must let in at least one live pick
 *                  today — a word that admits nothing is a key that names
 *                  nothing.
 *   placeWords     capitalised names of places a reason line may name
 *                  besides the languages and countries the model reads
 *                  (languageLabels.json, regions.json): "African". Each must
 *                  occur, whole, in some live row's recommendedFor or
 *                  landmark, and must not repeat a language or country.
 */
function startWithProblems(section, model, vocab) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(section)) return ['startWith must be an object: {understanding: [topic], jobWords: {topic: [word]}, placeWords: [word]}'];
  const topics = new Set(model.topicKeys);
  for (const key of Object.keys(section)) {
    if (!key.startsWith('_') && !START_WITH_KEYS.includes(key)) say(`startWith has an unknown key '${key}' — it reads only ${START_WITH_KEYS.join(', ')}`);
  }
  const understanding = section.understanding;
  if (!Array.isArray(understanding)) say('startWith.understanding must be a list of topic keys ([] for none)');
  else {
    const seen = new Set();
    for (const topic of understanding) {
      if (!topics.has(topic)) say(`startWith.understanding names '${topic}', which is not a TOPIC_LABELS key`);
      if (seen.has(topic)) say(`startWith.understanding lists '${topic}' twice`);
      seen.add(topic);
    }
  }
  const jobWords = section.jobWords;
  if (!notes(jobWords)) say('startWith.jobWords must be an object of topic → [word or phrase] ({} for none)');
  else {
    const picks = model.rows.filter((row) => row.live && row.pick && row.pillar !== 'opportunities' && !model.evidence.shelves.includes(row.shelf));
    for (const [topic, list] of Object.entries(jobWords)) {
      if (topic.startsWith('_')) continue;
      if (!topics.has(topic)) {
        say(`startWith.jobWords names '${topic}', which is not a TOPIC_LABELS key`);
        continue;
      }
      if (!Array.isArray(list) || list.length === 0) {
        say(`startWith.jobWords['${topic}'] must be a non-empty list (omit an area with none)`);
        continue;
      }
      const seen = new Set();
      for (const word of list) {
        if (typeof word !== 'string' || !JOB_WORD.test(word)) {
          say(`startWith.jobWords['${topic}'] has ${JSON.stringify(word)}: a word or phrase of letters, digits, spaces and hyphens`);
          continue;
        }
        if (seen.has(word.toLowerCase())) say(`startWith.jobWords['${topic}'] lists '${word}' twice`);
        seen.add(word.toLowerCase());
        const pattern = wholeWords([word], {caseless: true});
        const admits = picks.filter(
          (row) => row.topics.includes(topic) && row.topics[0] !== topic && row.recommendedFor && pattern.test(row.recommendedFor),
        );
        if (admits.length === 0) {
          say(
            `startWith.jobWords['${topic}'] has '${word}', which no live pick tagged '${topic}' (and mainly about another area) ` +
              'holds in its recommendedFor line: it admits nothing, so remove it',
          );
        }
      }
    }
  }
  const placeWords = section.placeWords;
  if (!Array.isArray(placeWords)) say('startWith.placeWords must be a list ([] for none)');
  else {
    const known = new Set([...(vocab?.languageNames ?? []), ...(vocab?.countryNames ?? [])]);
    const lines = model.rows.filter((row) => row.live).flatMap((row) => [row.recommendedFor, row.landmark].filter(Boolean));
    const seen = new Set();
    for (const word of placeWords) {
      if (typeof word !== 'string' || !PLACE_WORD.test(word)) {
        say(`startWith.placeWords has ${JSON.stringify(word)}: a capitalised place name or adjective`);
        continue;
      }
      if (seen.has(word)) say(`startWith.placeWords lists '${word}' twice`);
      seen.add(word);
      if (known.has(word)) say(`startWith.placeWords repeats '${word}', a language or country the model already reads`);
      const pattern = wholeWords([word]);
      if (!lines.some((line) => pattern.test(line))) say(`startWith.placeWords has '${word}', which no live row's recommendedFor or landmark names`);
    }
  }
  return problems;
}

/**
 * Every problem with registry.questionHomes, as messages; [] when clean.
 *
 * {'<shelf>/<group key>' | '<shelf>/track:<track>': {home, why}} — a line
 * whose rule home (questionHome) is not where it belongs, with the reason a
 * person wrote. Checked so an override never outlives its cause: the line
 * must exist; `home` must be an area on at least HOME_MIN_ROWS of its live
 * rows and the main subject (first topic) of at least one; the rule must
 * still give another home (else the override is stale); `why` is one plain
 * sentence.
 */
function questionHomesProblems(section, model) {
  if (section === undefined) return [];
  if (!notes(section)) return ['questionHomes must be an object: {<line id>: {home, why}} ({} for none)'];
  const problems = [];
  const say = (message) => problems.push(message);
  const lines = new Map([...model.questions, ...model.trackLines, ...model.restLines].map((line) => [line.id, line]));
  const topics = new Set(model.topicKeys);
  for (const [id, entry] of Object.entries(section)) {
    if (id.startsWith('_')) continue;
    const name = `questionHomes['${id}']`;
    const line = lines.get(id);
    if (!line) {
      say(`${name}: '${id}' is not a reader question, rest line or fallback track line`);
      continue;
    }
    if (!notes(entry)) {
      say(`${name} must be {home, why}`);
      continue;
    }
    for (const key of Object.keys(entry)) if (!key.startsWith('_') && !QUESTION_HOME_KEYS.includes(key)) say(`${name} has an unknown key '${key}'`);
    if (!topics.has(entry.home)) {
      say(`${name}.home '${entry.home}' is not a TOPIC_LABELS key`);
      continue;
    }
    const share = line.topicShare.find((item) => item.topic === entry.home) ?? {count: 0, first: 0};
    if (share.count < HOME_MIN_ROWS) say(`${name}.home '${entry.home}' is on ${share.count} of its ${line.count} live rows; a home needs at least ${HOME_MIN_ROWS}`);
    if (share.first < 1) say(`${name}.home '${entry.home}' is the main subject (first topic) of none of its rows`);
    if (line.ruleHome === entry.home) say(`${name}: the rule already gives '${entry.home}' — the override is stale, remove it`);
    if (typeof entry.why !== 'string' || entry.why.trim().length < 20) {
      say(`${name} needs 'why': the sentence that says why the rule's home is wrong for this line`);
    } else {
      for (const problem of plainLanguageProblems(entry.why)) say(`${name}.why says '${problem.match}': ${problem.instead}`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// A view's own authored input: its registry section, checked and derived.

/**
 * What a view section's check(data, context) and derive(data, context)
 * receive: the model and the lookups the foundation's own checks use, plus
 * inputs the model does not ship.
 *
 *   model             the model built so far — read it, never change it
 *   vocab             readExploreVocab()
 *   known             knownKeys(): Sets of topics, zones, pillars, shelves,
 *                     groups ('<pillar>/<group>'), tracks, questions
 *                     ('<shelf>/<key>'), rows, glossaryAnchors, docPages,
 *                     levels — so "names nothing" is one Set lookup
 *   headingIds(page)  the heading ids of a docs page whose source was read
 *                     (the glossary, TOPIC_ROUTES pages with an anchor, and
 *                     every page a view's docPages names), or null
 *   resolveAnchor(r)  whether r is a glossary term anchor, or a
 *                     '<permalink>#<id>' heading of a read page
 *   summaryOf(id)     a row's one-line summary, for matching text (never ship
 *                     it: the pages carry no summaries)
 *   docSource(page)   a read page's markdown source, to parse a list the page
 *                     itself authors (a pipeline's stages) instead of retyping it
 *   docPageLinks      doc-page-links.json as read: every docs page with its
 *                     section, whether it mounts a shelf, and the rows it
 *                     links — for a view that says which pages explain an
 *                     area beyond the guides the model counts (the area
 *                     guides' "The Hub explains this"). Read it, never ship it.
 */
function sectionContext(model, vocab, {docPageLinks = [], summaryOf = () => '', docSource = () => null} = {}) {
  const known = knownKeys(model, docPageLinks);
  const headingIds = (permalink) => {
    const headings = model.docHeadings[permalink];
    return headings ? new Set(headings.map((heading) => heading.id)) : null;
  };
  const resolveAnchor = (ref) => {
    if (typeof ref !== 'string' || ref === '') return false;
    const at = ref.indexOf('#');
    if (at < 0) return known.glossaryAnchors.has(ref);
    return headingIds(ref.slice(0, at))?.has(ref.slice(at + 1)) ?? false;
  };
  return {model, vocab, known, headingIds, resolveAnchor, summaryOf, docSource, docPageLinks};
}

/**
 * Run what the views declare (plugins/explore-pages.js viewExtensions):
 * each view section's check against the live data and, when it is clean, its
 * derive, kept at sections[<name>] for the view's projection (the section's
 * data itself when it has no derive). Also checks every page a view's
 * docPages names. A section file no view declares is a problem, like an
 * unknown key in registry.json.
 *
 * @returns {sections: {name: derived | null}, problems: [message]}
 */
function runExtensions({extensions = [], viewSections = {}, context}) {
  const problems = [];
  const derived = {};
  const owners = {};
  for (const extension of extensions) {
    const owner = extension.owner;
    for (const permalink of extension.docPages ?? []) {
      if (!context.known.docPages.has(permalink)) problems.push(`view '${owner}' docPages names '${permalink}', which is not a docs page`);
      else if (!context.model.docHeadings[permalink]) problems.push(`view '${owner}' docPages names '${permalink}', but its source was not read`);
    }
    const section = extension.section;
    if (!section) continue;
    const name = section.name;
    if (typeof name !== 'string' || !SECTION_NAME.test(name)) {
      problems.push(`view '${owner}' declares a registry section named ${JSON.stringify(name)}: use a camelCase name (it is also the file name)`);
      continue;
    }
    if (FOUNDATION_SECTIONS.includes(name) || FOUNDATION_FILES.includes(name)) {
      problems.push(`view '${owner}' declares '${name}', a foundation section: a view adds a section of its own and never takes over a shared one`);
      continue;
    }
    if (Object.hasOwn(owners, name)) {
      problems.push(`registry section '${name}' is declared by two views, '${owners[name]}' and '${owner}'`);
      continue;
    }
    owners[name] = owner;
    const file = `data/explore/sections/${name}.json`;
    derived[name] = null;
    if (typeof section.check !== 'function') {
      problems.push(`view '${owner}' section '${name}' has no check(data, context): every key a view authors is checked against the live data`);
      continue;
    }
    if (!Object.hasOwn(viewSections, name)) {
      problems.push(`view '${owner}' declares registry section '${name}', but ${file} is missing`);
      continue;
    }
    const data = viewSections[name];
    let found;
    try {
      found = section.check(data, context);
    } catch (error) {
      found = [`check threw: ${error.message}`];
    }
    if (!Array.isArray(found)) found = [`check must return a list of problems, got ${JSON.stringify(found)}`];
    problems.push(...found.map((message) => `${file} (view '${owner}'): ${message}`));
    if (found.length > 0) continue;
    if (typeof section.derive !== 'function') {
      derived[name] = data;
      continue;
    }
    try {
      derived[name] = section.derive(data, context);
    } catch (error) {
      throw new Error(`explore-model: view '${owner}' section '${name}' derive failed: ${error.message}`);
    }
  }
  for (const name of Object.keys(viewSections).sort(byCodeUnit)) {
    if (Object.hasOwn(owners, name)) continue;
    // The foundation's own files are read and checked by buildExploreModel.
    if (FOUNDATION_FILES.includes(name)) continue;
    problems.push(
      FOUNDATION_SECTIONS.includes(name)
        ? `data/explore/sections/${name}.json: '${name}' is a foundation section, which lives in data/explore/registry.json`
        : `data/explore/sections/${name}.json is declared by no view: a view declares its section with registry: {section: '${name}', check} in plugins/explore-views/<id>.js`,
    );
  }
  const sections = {};
  for (const name of Object.keys(derived).sort(byCodeUnit)) sections[name] = derived[name];
  return {sections, problems};
}

// ---------------------------------------------------------------------------
// Terms: a toolkit for a view section that names concepts by pattern.
//
// The foundation reads no terms. A view that lists them (the security board,
// whose rows carve by a verified term) declares its own section and calls these
// from its check and derive, so every such list is held to one rule: a pattern
// with at least 3 positive and 3 negative fixtures it gets right, a definition
// anchor that resolves, and a count only once a person has verified precision.
//
// A term: {key, glossaryAnchor ('<anchor>' or '<permalink>#<heading>'), zone?,
// topic?, notSameAs?, pattern, flags?, excludePillars?, verified,
// fixtures: {pos: [...], neg: [...]}}.

function compileTerm(term) {
  try {
    return new RegExp(term.pattern, term.flags ?? '');
  } catch {
    return null;
  }
}

/** Every problem with a list of terms, as messages; [] when none. */
function termListProblems(list, context) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!Array.isArray(list)) return ['terms must be a list'];
  const {known} = context;
  const seen = new Set();
  for (const term of list) {
    const name = JSON.stringify(term?.key);
    if (!term?.key) {
      say('a term has no key');
      continue;
    }
    if (seen.has(term.key)) say(`term '${term.key}' is listed twice`);
    seen.add(term.key);
    if (!context.resolveAnchor(term.glossaryAnchor)) {
      say(`term ${name}: glossaryAnchor '${term.glossaryAnchor}' is neither a glossary anchor nor a read <permalink>#<heading>`);
    }
    if (term.zone !== undefined && term.zone !== null && !known.zones.has(term.zone)) say(`term ${name}: zone '${term.zone}' is not a zone`);
    if (term.topic !== undefined && term.topic !== null && !known.topics.has(term.topic)) say(`term ${name}: topic '${term.topic}' is not a TOPIC_LABELS key`);
    for (const pillar of term.excludePillars ?? []) if (!known.pillars.has(pillar)) say(`term ${name}: excludePillars names '${pillar}', which is not a pillar`);
    let pattern = null;
    try {
      pattern = new RegExp(term.pattern, term.flags ?? '');
    } catch (error) {
      say(`term ${name}: pattern does not compile (${error.message})`);
    }
    if (typeof term.verified !== 'boolean') say(`term ${name}: verified must be true or false`);
    const pos = term.fixtures?.pos ?? [];
    const neg = term.fixtures?.neg ?? [];
    if (pos.length < 3 || neg.length < 3) say(`term ${name}: needs at least 3 positive and 3 negative fixtures`);
    if (pattern) {
      for (const text of pos) if (!pattern.test(text)) say(`term ${name}: positive fixture does not match: ${JSON.stringify(text)}`);
      for (const text of neg) if (pattern.test(text)) say(`term ${name}: negative fixture matches: ${JSON.stringify(text)}`);
    }
  }
  return problems;
}

/**
 * Each term matched against every live row's name and one-line summary. A
 * count, pillar split and row list only when the term is verified; an
 * unverified term is shown with its definition and no number.
 */
function matchTerms(list, context) {
  const {model, summaryOf} = context;
  const live = model.rows.filter((row) => row.live);
  return list.map((term) => {
    const pattern = compileTerm(term);
    const exclude = new Set(term.excludePillars ?? []);
    const matched = pattern
      ? live.filter((row) => !exclude.has(row.pillar) && pattern.test(`${row.name} ${summaryOf(row.id)}`))
      : [];
    const verified = term.verified === true;
    return {
      key: term.key,
      glossaryAnchor: term.glossaryAnchor ?? null,
      zone: term.zone ?? null,
      topic: term.topic ?? null,
      notSameAs: term.notSameAs ?? null,
      verified,
      count: verified ? matched.length : null,
      byPillar: verified ? Object.fromEntries(model.pillars.map((pillar) => [pillar, matched.filter((row) => row.pillar === pillar).length])) : null,
      rowIds: verified ? orderEntries(matched).map((row) => row.id) : null,
    };
  });
}

// ---------------------------------------------------------------------------
// Where an /explore link goes, in a build that may hold only some views.

/**
 * The link every explore page uses for another explore page, resolved against
 * the routes THIS build registers, so a view built alone never links a page
 * that is not there (onBrokenLinks: 'throw'), and links upgrade on their own
 * when the views are integrated.
 *
 * @param routes [{path, link}] — every explore route in this build, with the
 *   link key it satisfies: 'outline' | 'security' | {area: topicKey}.
 * @returns {outline, security, glossary, area: {topic: href}} — plain JSON,
 *   shipped in every module as `exploreLinks`.
 *
 * Fallbacks, all pages that exist without /explore:
 *   area(key)  its TOPIC_ROUTES page, else /landscape?topic=<key>
 *   outline    /landscape (the whole field)
 *   security   the ai-safety-security area (whose own fallback is its route,
 *              /docs/learn/use-coding-agents-safely)
 */
function resolveExploreLinks({routes, topicKeys, topicRoutes, glossaryPermalink, securityTopic}) {
  const single = {};
  const area = {};
  for (const route of routes ?? []) {
    if (!route.link) continue;
    if (typeof route.link === 'object' && route.link.area) {
      area[route.link.area] = route.path;
      continue;
    }
    single[route.link] = route.path;
  }
  const areaHref = {};
  for (const key of topicKeys) {
    areaHref[key] = area[key] ?? topicRoutes?.[key] ?? `/landscape?topic=${key}`;
  }
  const outline = single.outline ?? '/landscape';
  return {
    outline,
    security: single.security ?? (securityTopic ? areaHref[securityTopic] : outline),
    glossary: glossaryPermalink,
    area: areaHref,
  };
}

// ---------------------------------------------------------------------------
// Hand-offs: a count printed beside a link must be the destination's count.
//
// Every helper here returns {href, count, population} together (and
// needsScript: true when the destination filters in the browser, so a page
// without JavaScript shows everything there: a view says so once, with
// ScriptNote in src/components/Explore, or prefers a static anchor). A view
// prints `count` beside `href` and nothing else beside it. scripts/test-
// explore.mjs recounts every {href, count} a module ships with the
// destination's own code.

/** /landscape?topic=<key>: the catalogue (not tombstones). */
function landscapeHandoff(model, topic) {
  return {href: `/landscape?topic=${topic}`, count: model.topics[topic].counts.catalogue, population: 'catalogue', needsScript: true};
}

/**
 * /learning?topic=<key>[&level=][&skill=][&kind=]: live resources, as that
 * page's selectLearning counts them.
 *
 * @param filter  null, a level key (the old signature), or {level, skill, shelf}
 */
function learningHandoff(model, topic, filter = null) {
  const {level = null, skill = null, shelf = null} = typeof filter === 'string' ? {level: filter} : filter ?? {};
  if (level !== null && !model.levels.includes(level)) throw new Error(`learningHandoff: '${level}' is not one of ${model.levels.join(', ')}`);
  const t = model.topics[topic];
  let count;
  if (skill === null && shelf === null) {
    count = level === null ? t.counts.learning : t.ladder.learning[level];
  } else {
    count = model.rows.filter(
      (row) =>
        row.live &&
        row.pillar === 'resources' &&
        row.topics.includes(topic) &&
        (level === null || row.level === level) &&
        (skill === null || row.skills.includes(skill)) &&
        (shelf === null || row.shelf === shelf),
    ).length;
  }
  const params = [`topic=${topic}`];
  if (level !== null) params.push(`level=${level}`);
  if (skill !== null) params.push(`skill=${skill}`);
  if (shelf !== null) params.push(`kind=${shelf}`);
  return {href: `/learning?${params.join('&')}`, count, population: 'learning', needsScript: true};
}

/**
 * One rung of a topic's learning ladder. ONE printed number: `count`, what
 * /learning?topic=&level= shows (research shelves included), beside `href`.
 * `state` (full, thin or omitted) and `rowIds` come from the rung without the
 * evidence shelves, so a benchmark paper never makes a rung look full — that
 * second count decides, and is never returned.
 *
 * `examples` are the ONLY entries a page names for the level: the rung's
 * entries whose main subject (first topic) is the area, in entry order. When
 * there are none but the level holds entries (`count` > 0), the page says so
 * in one line — "No newcomer entry is mainly about MCP & tool integration;
 * all 19 that touch it →" (noneMainlyWords) — and never names an entry that
 * only touches the area.
 */
function learnRung(model, topic, level) {
  const rung = model.topics[topic].rungs[level];
  if (!rung) throw new Error(`learnRung: '${level}' is not one of ${model.levels.join(', ')}`);
  const handoff = learningHandoff(model, topic, level);
  return {
    level,
    count: handoff.count,
    href: handoff.href,
    population: 'learning',
    needsScript: true,
    state: rung.state,
    rowIds: rung.rowIds,
    examples: rung.mainRowIds,
    noneMainly: rung.mainRowIds.length === 0 && handoff.count > 0,
  };
}

/**
 * Whether a page may name `row` in a list built now: yes, unless it is a
 * window that ends on a date (datePassed marks its lifecycle) whose day is
 * less than NAMED_DATED_MIN_DAYS after the build's asOf, or that has no day
 * to judge by. Such a row is still counted everywhere; it is only never one
 * of a short list's names, which a reader sees for days after the build.
 */
function nameableAtBuild(model, row) {
  if (!model.opportunities.datedLifecycles.includes(row.lifecycle)) return true;
  const day = windowDay(row);
  return day !== null && day >= model.opportunities.nameableFrom;
}

/** `ids` with every row a page may name at build (nameableAtBuild) first,
 * each part in the order given: a list that names its first few and links
 * the rest never leads with a window that closes before it is read. */
function nameableFirst(model, ids) {
  const {rowById} = lineIndexOf(model);
  const ok = (id) => nameableAtBuild(model, rowById.get(id));
  return [...ids.filter(ok), ...ids.filter((id) => !ok(id))];
}

/**
 * The opportunities a page names for an area, at most `limit`: every
 * standing one first (the area's own first, paid last), then the dated ones
 * whose day is at least NAMED_DATED_MIN_DAYS after asOf, earliest first (the
 * area's own first). In the security area each part names the entries the
 * Hub places on its security shelves and tracks first (placedFirst).
 * DeadlineNote still marks a named date on the reader's own clock.
 *
 * @returns {standing: [id], dated: [{id, lifecycle, lifecycleDate}],
 *   heldBack, nameableFrom, placedFirst} — heldBack: the area's dated
 *   windows no page names at this build (passed, too close, or with no day).
 */
function namedOpportunities(model, topic, limit) {
  const named = model.topics[topic].opportunities.named;
  const standing = named.standing.slice(0, limit);
  const dated = named.dated.slice(0, Math.max(0, limit - standing.length));
  return {standing, dated, heldBack: named.heldBack, nameableFrom: model.opportunities.nameableFrom, placedFirst: named.placedFirst};
}

/**
 * An area's "Start with", sized honestly: `count` picks qualify
 * (topics[t].start — their first topic is the area, or their recommendedFor
 * line names its job), `rowIds` are the first `limit` of them in reader-need
 * order, and `state` is stepState(count): below five the page says "only a
 * few" and never pads with picks about another area.
 *
 * `handoff` is always null, and `unlinked` says why: no page lists only the
 * Hub's picks for an area (/landscape and /learning filter by topic, level,
 * skill and kind, not by recommendation), and a shelf anchor would open far
 * more than these. So when more qualify than are shown a page prints
 * "5 of 24" with no link, and says the rest sit on their shelves.
 */
function startWithPicks(model, topic, limit) {
  const start = model.topics[topic].start;
  const count = start.rowIds.length;
  return {
    count,
    rowIds: start.rowIds.slice(0, limit),
    own: start.own,
    byJob: start.byJob,
    placeSpecific: start.placeSpecific,
    understanding: start.understanding,
    state: stepState(count),
    handoff: null,
    unlinked: count > limit ? 'no-page-lists-only-picks' : null,
  };
}

/**
 * The link to a question's group on its shelf page, and the number that goes
 * beside it: what the group heading there prints — q.count, its live rows
 * (ShelfLandscape's groupTotals), the route chooser's number too. The same for
 * a rest line. A fallback track line's anchor is its shelf's heading
 * (#shelf-<key>), under which the track's own heading prints the same count.
 * A static page: it works without JavaScript. Until 2026-10-17 the heading
 * counted the retired rows still drawn in a group, and this printed that
 * (catalogueCount): the board's "Guardrail frameworks — 9" opened a group
 * whose chooser said 8 (promises judge P6).
 */
function questionHandoff(line) {
  const out = {href: line.anchor, count: line.count, population: 'catalogue'};
  // A fallback track line lands on its shelf's heading: say which track's
  // heading under it holds this count.
  if (line.question === undefined && line.label === undefined && line.track !== undefined) out.track = line.track;
  return out;
}

/** /people?topic=<key>[&purpose=<purpose>]: the main purpose only, as /people
 * filters. The link reads "N people tagged <area> on the People map"
 * (peopleCountWords in explore-words.js), never "people to follow". */
function peopleHandoff(model, topic, purpose = null) {
  const people = model.topics[topic].people;
  return {
    href: purpose ? `/people?topic=${topic}&purpose=${purpose}` : `/people?topic=${topic}`,
    count: purpose ? people.byPurpose[purpose] : people.total,
    population: 'people',
    needsScript: true,
  };
}

/** The area's opportunities: /landscape?topic=<key>#<opportunities pillar>,
 * the Opportunities panel of the filtered map, and its catalogue count —
 * never "all N entries in this area", which is every pillar. */
function opportunitiesHandoff(model, topic) {
  return {
    href: `/landscape?topic=${topic}#opportunities`,
    count: model.topics[topic].opportunities.count.catalogue,
    population: 'catalogue',
    needsScript: true,
  };
}

/** The area's own guide, /explore/<key>, and the area's catalogue total,
 * which the guide prints. `count` is null when this build has no guide for it
 * (exploreLinks then falls back to another page, whose number differs). */
function areaHandoff(model, topic, exploreLinks) {
  const href = exploreLinks?.area?.[topic] ?? `/landscape?topic=${topic}`;
  const guide = href === `/explore/${topic}`;
  return {href, count: guide ? model.topics[topic].counts.catalogue : null, population: guide ? 'catalogue' : null};
}

/**
 * The printable facts of one area, all on the catalogue basis except where
 * the destination counts otherwise (the Learning map its live resources, the
 * People map its tagged people), each with the link its number belongs to:
 *
 *   entries        /landscape?topic=            760 for Coding with AI
 *   byPillar       [{pillar, label, count}]     no link: the split of entries
 *   learning       /learning?topic=
 *   levels         [/learning?topic=&level=]    one per LEVEL_ORDER rung; the
 *                                               first is the newcomer rung
 *   people         /people?topic=               "N people tagged <area> …"
 *   opportunities  /landscape?topic=#opportunities
 */
function areaFacts(model, topic) {
  const t = model.topics[topic];
  return {
    entries: landscapeHandoff(model, topic),
    byPillar: model.pillars.map((pillar) => ({pillar, label: model.labels.pillars[pillar] ?? pillar, count: t.byPillar.catalogue[pillar] ?? 0})),
    learning: learningHandoff(model, topic),
    levels: model.levels.map((level) => ({level, ...learningHandoff(model, topic, level)})),
    people: peopleHandoff(model, topic),
    opportunities: opportunitiesHandoff(model, topic),
  };
}

// ---------------------------------------------------------------------------
// Group rows: a shelf group a page names, as a link with its heading's count.

/** The question kinds that are parts of a field: what a tool does (function)
 * and what reference or practice material is about (subject). Courses and
 * media (format) are how it is taught, opportunities (mechanism) how it is
 * reached. */
const PART_KINDS = ['function', 'subject'];

const LINE_INDEXES = new WeakMap();

/** Every line by id — questions, fallback track lines, rest lines — with its
 * place in shelf order. Built once per model. */
function lineIndexOf(model) {
  if (LINE_INDEXES.has(model)) return LINE_INDEXES.get(model);
  const shelfIndex = new Map(model.shelves.map((shelf, index) => [shelf.key, index]));
  const byId = new Map();
  const order = new Map();
  let position = 0;
  for (const [type, list] of [['question', model.questions], ['rest', model.restLines], ['track', model.trackLines]]) {
    for (const line of list) {
      byId.set(line.id, {type, line});
      order.set(line.id, [shelfIndex.get(line.shelf), type === 'question' ? 0 : type === 'rest' ? 1 : 2, position]);
      position += 1;
    }
  }
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const out = {byId, order, rowById};
  LINE_INDEXES.set(model, out);
  return out;
}

/** Lines in shelf order: a shelf's questions (declared order), its rest line,
 * then its fallback track lines. */
function inShelfOrder(model, lines) {
  const {order} = lineIndexOf(model);
  const key = (line) => order.get(line.id);
  return [...lines].sort((x, y) => {
    const a = key(x);
    const b = key(y);
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  });
}

/**
 * One shelf group as a page names it: the link to its heading on its shelf
 * page with that heading's count, and a few example names to read inline —
 * "Run a coding agent in the terminal you already use — 24 · Claude Code,
 * Aider".
 *
 * @param line     a question, fallback track line or rest line (or its id)
 * @param options.examples  how many names (default 3)
 * @param options.topic     name this area's own entries in the group first
 *                          (for a group an area only shares: security);
 *                          otherwise the shelf's authored starts come first,
 *                          then the line's entry order
 * @param options.mainlyAbout  name ONLY entries whose main subject (first
 *                          topic) is this area, with no padding (evidence):
 *                          when none is, `examples` is [] and the row carries
 *                          `mainlyAbout`, for the page to say "none mainly
 *                          about <area>" instead of naming off-topic entries
 * @returns {id, pillar, question | label | track, shelf, href, count,
 *   population, examples: [{id, name, href, logo, cost}], mainlyAbout?}
 */
function groupRow(model, line, {examples = 3, topic = null, mainlyAbout = null} = {}) {
  const index = lineIndexOf(model);
  const entry = typeof line === 'string' ? index.byId.get(line) : index.byId.get(line.id);
  if (!entry) throw new Error(`groupRow: '${typeof line === 'string' ? line : line?.id}' is not a question, track or rest line`);
  const found = entry.line;
  const ids = [];
  const take = (id) => {
    if (ids.length < examples && !ids.includes(id)) ids.push(id);
  };
  if (mainlyAbout) {
    for (const id of found.rowIds) if (index.rowById.get(id).topics[0] === mainlyAbout) take(id);
  } else {
    if (topic) for (const id of found.rowIds) if (index.rowById.get(id).topics.includes(topic)) take(id);
    for (const id of found.starts ?? []) take(id);
    for (const id of found.rowIds) take(id);
  }
  const handoff = questionHandoff(found);
  const out = {id: found.id, pillar: found.pillar};
  if (entry.type === 'question') out.question = found.question;
  else if (entry.type === 'rest') out.label = found.label;
  else out.track = found.track ?? 'unclassified';
  out.shelf = model.labels.shelves[found.shelf] ?? found.shelf;
  out.href = handoff.href;
  out.count = handoff.count;
  out.population = handoff.population;
  // Each name with its logo and its own cost label, so a page that lists a
  // group's tools can show the mark beside the name and say which are free
  // (2026-10-17: "which tools for RAG, and which are free?" had no answer
  // on any page that named them).
  out.examples = ids.map((id) => {
    const row = index.rowById.get(id);
    return {id: row.id, name: row.name, href: row.href, logo: row.logo, cost: row.cost};
  });
  if (mainlyAbout && ids.length === 0) out.mainlyAbout = mainlyAbout;
  return out;
}

/**
 * The group rows of one area's step, in shelf order, each a groupRow with
 * `inArea`: how many of the area's own catalogue entries the group holds.
 * `inArea` orders and decides (a group with none is not listed); it is never
 * printed beside the link, whose number is the group's own.
 *
 *   'parts'     groups whose home is the area, of a PART_KINDS kind, off the
 *               evidence shelves (the parts of the field)
 *   'evidence'  groups on the evidence shelves holding the area's entries,
 *               naming only entries mainly about the area (mainlyAbout)
 *   'security'  groups holding the area's security-placed entries
 */
function areaGroupRows(model, topic, step, {examples = 3} = {}) {
  const index = lineIndexOf(model);
  const evidenceShelves = new Set(model.evidence.shelves);
  const securityShelves = new Set(model.security.shelves ?? []);
  const securityTracks = new Set(model.security.tracks ?? []);
  const shelfByKey = new Map(model.shelves.map((shelf) => [shelf.key, shelf]));
  const lines = [...model.questions, ...model.restLines, ...model.trackLines];
  // The area's catalogue rows by the line they sit in: the model's line for a
  // live row; a retired row's line is its question, rest or track line too.
  const lineOf = (row) => {
    if (shelfByKey.get(row.shelf).hasIntents) return row.question === null ? `${row.shelf}/rest` : `${row.shelf}/${row.question}`;
    return `${row.shelf}/track:${row.track ?? 'unclassified'}`;
  };
  const isSecurity = (row) => securityShelves.has(row.shelf) || securityTracks.has(row.track);
  const inArea = new Map();
  for (const row of model.rows) {
    if (!row.topics.includes(topic)) continue;
    if (step === 'evidence' && !evidenceShelves.has(row.shelf)) continue;
    if (step === 'security' && !isSecurity(row)) continue;
    const id = lineOf(row);
    inArea.set(id, (inArea.get(id) ?? 0) + 1);
  }
  let chosen;
  if (step === 'parts') {
    chosen = lines.filter((line) => line.home === topic && PART_KINDS.includes(line.kind) && !evidenceShelves.has(line.shelf));
  } else if (step === 'evidence' || step === 'security') {
    chosen = lines.filter((line) => (inArea.get(line.id) ?? 0) > 0);
  } else {
    throw new Error(`areaGroupRows: '${step}' is not parts, evidence or security`);
  }
  return inShelfOrder(model, chosen)
    .filter((line) => index.byId.has(line.id) && line.anchor)
    .map((line) => ({
      ...groupRow(
        model,
        line,
        step === 'evidence' ? {examples, mainlyAbout: topic} : {examples, topic: step === 'parts' ? null : topic},
      ),
      inArea: inArea.get(line.id) ?? 0,
    }));
}

// ---------------------------------------------------------------------------
// Relations between areas, in words (explore-words.js says them).

/**
 * How one area relates to another, as a page says it: counts and shares on
 * the catalogue basis, what the shared entries mostly are, and how many of the
 * Hub's guides explain both. No lift and no z leave the model: `tag` is only
 * whether (and how strongly) the Hub's tags join the two.
 *
 * @returns {
 *   other,
 *   both,                  catalogue entries about both
 *   ofThis, ofOther        {phrase, percent}: the share of each area's
 *                          entries that are about both (shareWords)
 *   share                  the larger of the two, said: {of, about, phrase,
 *                          percent} — "3 in 4 <of> entries are also about
 *                          <about>" (a tie speaks for this area)
 *   tag                    null, or {strength: 'strong' | 'moderate', kind:
 *                          'used' | 'taught' | 'funded' | 'mixed', mix}
 *   guides                 how many of the Hub's guides explain both
 *   apart                  the Hub files the two apart: at least
 *                          APART_MIN_ROWS live entries carry both, under
 *                          APART_MAX_LIFT (apartButExplained has the note)
 * }
 */
function relationBetween(model, topic, other) {
  if (topic === other) throw new Error(`relationBetween: '${topic}' twice`);
  const id = topic < other ? `${topic}--${other}` : `${other}--${topic}`;
  const pair = model.pairs.find((p) => p.id === id);
  if (!pair) throw new Error(`relationBetween: no pair '${id}'`);
  const tag = model.tagEdges.find((edge) => edge.id === id) ?? null;
  const guide = model.guideEdges.find((edge) => edge.id === id) ?? null;
  const both = pair.catalogueCount;
  const nThis = model.topics[topic].counts.catalogue;
  const nOther = model.topics[other].counts.catalogue;
  const ofThis = shareWords(both, nThis);
  const ofOther = shareWords(both, nOther);
  // The larger share, compared as whole numbers (both/nThis vs both/nOther).
  const thisLeads = nThis <= nOther;
  return {
    other,
    both,
    ofThis,
    ofOther,
    share: thisLeads ? {of: topic, about: other, ...ofThis} : {of: other, about: topic, ...ofOther},
    tag: tag ? {strength: tag.strength, kind: tag.kind, mix: [...tag.mix]} : null,
    guides: guide ? guide.pageCount : 0,
    apart: pair.count >= APART_MIN_ROWS && pair.lift < APART_MAX_LIFT,
  };
}

/**
 * The areas next to one area: every tag edge and every guide edge it has, the
 * TAG EDGES FIRST (the areas its tags file it with: the landing's "Next to",
 * the map's solid and dashed lines), then the guide edges alone (the ones only
 * the Hub's guides explain it with: "explained with", the dotted lines) — in
 * each band by the catalogue entries the two share (`both`), most first, a
 * tie in TOPIC_LABELS order. Each is a relationBetween with the link to that
 * area's guide (or its fallback in a build without guides): real navigation,
 * so Back works and the page it opens is server-rendered.
 *
 * The first tag edge carries `strongest: true` (strongestNeighbour returns
 * its key): the one area a page calls "Most in common", which the landing
 * names first under "Next to" and the map joins with the solid or dashed line
 * that carries the largest number (a dotted line carries none: "5 guides"). A
 * guide edge alone is never the strongest, so an area with no tag edge has
 * none.
 * The order answers "which area is this one most tied to"; it is not an order
 * to learn the areas in, and a page says so.
 */
function relationsOf(model, topic, exploreLinks = null) {
  const out = [];
  for (const other of model.topicKeys) {
    if (other === topic) continue;
    const id = topic < other ? `${topic}--${other}` : `${other}--${topic}`;
    const tagged = model.tagEdges.some((edge) => edge.id === id);
    const guided = model.guideEdges.some((edge) => edge.id === id);
    if (!tagged && !guided) continue;
    out.push({...relationBetween(model, topic, other), href: exploreLinks?.area?.[other] ?? `/landscape?topic=${other}`});
  }
  // Tag edges, then guide edges alone; a stable sort, so equal counts keep
  // the TOPIC_LABELS order they were built in.
  out.sort((x, y) => (x.tag ? 0 : 1) - (y.tag ? 0 : 1) || y.both - x.both);
  return out.map((relation, index) => ({...relation, strongest: index === 0 && relation.tag !== null}));
}

/** The area one area's tags file it with most — the tag edge with the most
 * shared entries, the first of relationsOf — or null when it has no tag edge
 * (a guide edge alone never counts). */
function strongestNeighbour(model, topic) {
  return relationsOf(model, topic).find((relation) => relation.strongest)?.other ?? null;
}

/**
 * The absences a page states, in words (apartDetail in explore-words.js):
 * pairs the Hub's guides explain together while the tags keep them apart
 * (model.apart). Today exactly one: Coding with AI and AI safety & security,
 * which /explore and both areas' guides say. With `topic`, only its own.
 */
function apartButExplained(model, topic = null) {
  return model.apart.filter((note) => topic === null || note.a === topic || note.b === topic);
}

module.exports = {
  MODEL_VERSION,
  RESERVED_SLUGS,
  NAMED_DATED_MIN_DAYS,
  START_WITH_KEYS,
  CAVEAT_MAX,
  EDGE_MIN_Z,
  MODERATE_MIN_LIFT,
  HOME_MIN_ROWS,
  GUIDE_MIN_ROWS,
  GUIDE_MIN_PAGES,
  GUIDE_SECTIONS,
  LIST_SECTIONS,
  STEP_MIN,
  APART_MIN_ROWS,
  APART_MAX_LIFT,
  AREA_MEANING_MAX,
  QUESTION_KINDS,
  EDGE_KINDS,
  PART_KINDS,
  FOUNDATION_SECTIONS,
  FOUNDATION_FILES,
  OPPORTUNITY_KEYS,
  START_FOR_KEYS,
  TAG_EDGE_KEYS,
  buildExploreModel,
  registryProblems,
  startWithProblems,
  questionHomesProblems,
  checkedDay,
  addDays,
  wholeWords,
  sentencesOf,
  glossaryDefinition,
  termNames,
  termMatchNames,
  nameableAtBuild,
  nameableFirst,
  namedOpportunities,
  startWithPicks,
  strongestNeighbour,
  startLaneTopics,
  namedPeople,
  areaMeaningsProblems,
  deriveAreaMeanings,
  knownKeys,
  sectionContext,
  runExtensions,
  termListProblems,
  matchTerms,
  resolveExploreLinks,
  compareEntries,
  orderEntries,
  compareCatalogue,
  catalogueKey,
  compareDated,
  edgeKind,
  edgeMix,
  questionHome,
  stepState,
  planSteps,
  parseHeadings,
  parseGlossary,
  firstSentence,
  reduceInline,
  landscapeHandoff,
  learningHandoff,
  learnRung,
  questionHandoff,
  peopleHandoff,
  opportunitiesHandoff,
  areaHandoff,
  areaFacts,
  groupRow,
  areaGroupRows,
  inShelfOrder,
  relationBetween,
  relationsOf,
  apartButExplained,
};
