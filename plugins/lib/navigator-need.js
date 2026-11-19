// "What do you need?" — the Opportunity Navigator's first question, answered
// once for every reader of it (the page, its unit tests and the post-build
// projection test).
//
// WHY THIS MOVED OUT OF THE PAGE (2026-09-24, opp-access audit). The
// homepage door "I need free access: API keys, compute, programmes" opens the
// Navigator, and its answers did not match the shelves. The purpose was read
// from a mix of docs folders and shelf keys, and every Tools page counted as
// "APIs, compute, hosting, or data": measured on the local build, that
// question's first answer was Gitleaks, a secret scanner, followed by
// Cursorless. "Funding or student support" held 181 routes — startup credits,
// grants, tool plans, communities and student offers together — and its first
// answer was a digital-security helpline. So the purpose now follows the
// row's SHELF (what the thing is), with one question per shelf family, and
// the old answer keys keep working for links already in the wild.

const {startFitsCountry} = require('./access-countries');

/** In the order the Navigator asks them: get something running first. */
const NEED_VALUES = ['build', 'tools', 'learn', 'students', 'credits', 'money', 'experience', 'people'];

/**
 * Answers that older links still carry. `support` was "funding or student
 * support"; it now means the three needs it was trying to name, and no longer
 * sweeps in tool plans or communities.
 */
const NEED_ALIASES = {
  support: ['credits', 'money', 'students'],
};

/**
 * The shelf decides. Keys are landscape shelf keys (a public address, see
 * data/landscape-source/README.md) — a rename or split that forgets this
 * table fails scripts/test-shelf-key-literals.mjs, and a shelf missing here
 * falls back to its pillar group below.
 */
const NEED_FOR_SHELF = {
  'model-api-access': 'build',
  'cloud-compute-gpu': 'build',
  'research-computing': 'build',
  'developer-memberships': 'tools',
  'student-programmes': 'students',
  'educator-programmes': 'students',
  'startup-research-credits': 'credits',
  'sponsored-training': 'learn',
  'funding-grants': 'money',
  'fellowships-mentorships': 'experience',
  'competitions-hackathons': 'experience',
  'communities-networks': 'people',
};

/**
 * A new Opportunities shelf not yet in the table answers by its manifest
 * group, so a shelf split off free training (bootcamps, coding schools)
 * still answers "learn" before anyone edits this file. Only the group whose
 * shelves share one purpose has a fallback.
 */
const NEED_FOR_PILLAR_GROUP = {
  'programmes-pathways': 'learn',
};

/**
 * Hub pages that sit on no shelf (guides with their own access block) and
 * rows the plugin could not place answer by their docs folder.
 */
const NEED_FOR_FOLDER = {
  'model-apis': 'build',
  'cloud-compute': 'build',
  memberships: 'tools',
  students: 'students',
  credits: 'credits',
  'free-training': 'learn',
  bootcamps: 'learn',
  'funding-grants': 'money',
  'fellowships-mentorships': 'experience',
  'competitions-hackathons': 'experience',
  communities: 'people',
};

/** Top-level Opportunities guides, by their page slug. */
const NEED_FOR_GUIDE = {
  educators: 'students',
  'open-source-maintainers': 'tools',
  'find-a-paid-tech-apprenticeship': 'learn',
  'who-pays-for-a-postgraduate-degree': 'money',
};

/**
 * Tools pages count as "call or run a model, or host code" only when they
 * host, store or run a model; an editor or an assistant is a tool to use. A
 * scanner or an eval harness is neither: it is not an access route at all, and
 * is listed only under "every kind of access" (on 2026-09-24 a secret scanner
 * was the first answer to "APIs, compute", then to "a free tool", purely
 * because it needs no account).
 */
const BUILD_TOOL_FOLDERS = ['hosting-deployment', 'backend-data', 'local-models'];
const USE_TOOL_FOLDERS = ['editors', 'terminal-agents', 'chat-assistants', 'app-builders'];

/**
 * The need one navigator row answers, or null when nothing says (it is then
 * listed only under "every kind of access").
 *
 * @param {{section: string, group: string | null, shelf?: string | null,
 *   shelfGroup?: string | null, permalink?: string}} entry
 */
function needFor(entry) {
  if (entry.section === 'learn') return 'learn';
  if (entry.section === 'tools') {
    if (BUILD_TOOL_FOLDERS.includes(entry.group ?? '')) return 'build';
    if (USE_TOOL_FOLDERS.includes(entry.group ?? '')) return 'tools';
    return null;
  }
  if (entry.shelf && NEED_FOR_SHELF[entry.shelf]) return NEED_FOR_SHELF[entry.shelf];
  if (entry.shelfGroup && NEED_FOR_PILLAR_GROUP[entry.shelfGroup]) {
    return NEED_FOR_PILLAR_GROUP[entry.shelfGroup];
  }
  if (entry.group && NEED_FOR_FOLDER[entry.group]) return NEED_FOR_FOLDER[entry.group];
  if (entry.section === 'opportunities' && entry.permalink) {
    const slug = entry.permalink.split('#')[0].split('/').pop();
    if (NEED_FOR_GUIDE[slug]) return NEED_FOR_GUIDE[slug];
  }
  return null;
}

/** Does this row answer the reader's need (an alias covers several)? */
function answersNeed(entry, need) {
  if (need === 'any') return true;
  const own = needFor(entry);
  if (own === null) return false;
  const wanted = NEED_ALIASES[need] ?? [need];
  return wanted.includes(own);
}

// ---------------------------------------------------------------------------
// WHERE TO START (round 3, 2026-10-27).
//
// Every "start here" for an opportunity — the Navigator's overview, its
// answer box on ?need=, and the short answer on /docs/opportunities — comes
// from suggestedStarts below, so the browser and the build cannot disagree.
//
// WHY. Until this date each of those surfaces took the first row of the
// Navigator's list order (open any time → no application → fully free →
// newcomer level → name) that had no country limit, and called it "Easiest
// to start". That is a tie-break, not advice, and it read as advice: PLLuM, a
// Polish language model, answered "use or run an AI model" on a phone's first
// screen; Liberapay, a donations platform, answered "grants and
// scholarships" (it passed the country test on the words "Liberapay's Global
// page"); Aiven for Startups, whose own row says it is not open to unbacked
// teams, answered "credits". None of the Featured rows passed that filter,
// because the picks that answer these needs name where they are open
// ("Google-supported countries and territories"). Round 3's three reviews
// (journeys, phones, editorial) all ranked it first.
//
// So a start is now chosen by people, from evidence the records carry:
//   1. The Featured rows: rows with a landmark and a "Recommended for"
//      (validate-landscape.mjs, LANDMARK RULES), listed per need in
//      NEED_PICK_ORDER (data/navigator-picks.json) — a reviewed list of
//      ids, no sentences of its own — and shown while they can be suggested.
//   2. Only where no Featured row fits: the shelf's own suggested starting points
//      (its intents' `starts` in data/landscape-source), one per question,
//      each labelled with that question.
//   3. Otherwise none: the list, in its stated order, and no pick.
// Neither tier requires "open to anyone": a pick keeps its own "Who and
// where" beside it, and that is where Colab's "Provider-supported
// jurisdictions" belongs. No popularity or count heuristic enters.

/**
 * `check` (status unclear) and `closing` do not establish a route a reader
 * can start now. Keep them browseable, but never present either as a place
 * to start. (Moved here from src/data/opportunityFilters.ts, which
 * re-exports it.)
 * @param {{status?: string | null}} access
 */
function isRecommendationCandidate(access) {
  return access.status !== 'check' && access.status !== 'closing';
}

/** The landscape shelf "Voice, screen readers & alternative input". */
const ASSISTIVE_INPUT_SHELF = 'accessible-input';

/**
 * Tools built for voice, screen-reader or switch input — the landscape shelf
 * "Voice, screen readers & alternative input" — and material whose main
 * subject (its first topic) is coding with a disability, such as a
 * data-science course for screen-reader users. They answer a need for the
 * reader who needs them, so they stay in every list; they are never the one
 * start suggested to everyone, because no Navigator asks who needs them.
 *
 * WHY (reader journeys, 2026-10-16). "A free AI coding tool, plan or
 * sandbox" answered "try this first: Cursorless" — a structural-editing
 * grammar for voice coding that needs Talon. Its page sits in
 * docs/tools/editors/, so it answered as an editor; on the map its row sits
 * on this shelf. And on 2026-10-27 the Language Navigator's start for every
 * Japanese reader was "Introduction to Data Science for Screen Reader Users"
 * (round 3 editorial review, E2), whose shelf is an ordinary course shelf:
 * plugins/materials-index.js marks such a row `assistive` from its first
 * topic. (Moved here from src/data/opportunityFilters.ts, which re-exports
 * it.)
 * @param {{shelf?: string | null, group?: string | null, assistive?: boolean}} entry
 */
function isAssistiveInputRoute(entry) {
  return entry.assistive === true || entry.shelf === ASSISTIVE_INPUT_SHELF || entry.group === ASSISTIVE_INPUT_SHELF;
}

/** A row's landscape id: the anchor of a shelf row (#shelf-entry-<id>), or
 * the last part of an authored page's address (a hub row's id is its page's
 * slug, as plugins/materials-index.js gives it). */
function rowId(entry) {
  const anchor = '#shelf-entry-';
  const at = entry.permalink.indexOf(anchor);
  if (at !== -1) return entry.permalink.slice(at + anchor.length);
  return entry.permalink.split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? entry.permalink;
}

/** A Featured row: the row carries both halves of the judgement. */
function isEditorsPick(entry) {
  return Boolean(entry.landmark && entry.recommendedFor);
}

/**
 * The Featured rows for each answer to "What do you need?", in the order the
 * page shows them, by landscape id: `needs` in data/navigator-picks.json,
 * which keeps the reason for each list in its `notes` (reviewed by hand,
 * 2026-10-27: each pick's own "Recommended for" read against the need's
 * question as a newcomer asks it). Six at most per need: the ?need= answer
 * shows them all.
 *
 * DATA, NOT CODE (2026-11-01). The lists were written here until this date,
 * so renaming or removing a row meant editing this file. And a pick whose
 * round closed had to be deleted by hand and put back by hand when the next
 * round opened (Outreachy, Google Summer of Code, EuroHPC, JetBrains'
 * non-commercial licences), because the tests refused a listed pick that
 * could not be suggested. Now the list is the editorial choice and the page
 * decides what is current: suggestedStarts below keeps only rows that
 * canSuggest today, so a closed pick stays listed and is not shown. The
 * tests refuse only what no date can fix — an id that is not one Featured
 * row answering its need, or a pick made for one way of working.
 */
const PICKS = require('../../data/navigator-picks.json');
const NEED_PICK_ORDER = PICKS.needs;

/** How many starts one answer shows at most. */
const STARTS_SHOWN = 6;

/** The first YYYY-MM-DD of a recorded deadline, or null. */
function deadlineDay(access) {
  const match = /^\s*(\d{4}-\d{2}-\d{2})/.exec(typeof access.deadline === 'string' ? access.deadline : '');
  return match ? match[1] : null;
}

/**
 * A dated round whose own record says this round is closed: "Initial
 * applications for the December 2026 cohort are closed" (Outreachy), "The
 * July 2026 window has closed" (GitHub Campus Experts). Its status is still
 * "cohort" — it runs on set dates — and the list keeps it, with that
 * sentence; it is not a place to start now (round 3 critique, fix 2).
 */
const ROUND_CLOSED = /\b(?:applications?|window|call|intake|enrol?lment)\b[^.;]*\b(?:are|is|has|have)(?: now)?(?: been)? closed\b/i;

/**
 * Whether a row may be suggested as a place to start at all: a current
 * intake (not "check" or "closing"; not a round its own record says is
 * closed; and, once a day is known, not a fixed deadline that has passed),
 * and not made for one way of working.
 * @param {string | null} today YYYY-MM-DD, or null when no day is known
 */
function canSuggest(entry, today) {
  if (!entry.access || !isRecommendationCandidate(entry.access)) return false;
  if (isAssistiveInputRoute(entry)) return false;
  if (typeof entry.access.deadline === 'string' && ROUND_CLOSED.test(entry.access.deadline)) return false;
  if (today && entry.access.status === 'deadline') {
    const day = deadlineDay(entry.access);
    if (day !== null && day < today) return false;
  }
  return true;
}

/**
 * Where to start, for one answer to "What do you need?".
 *
 * `rows` are the routes the reader's answers already keep — who they are,
 * when they can start, applications, and their country when they entered one
 * (the Navigator's own country fit) — so a start never contradicts an answer.
 * With a country entered, pass it as `region` (foldRegion of the reader's
 * words): a start must then also list that country or have no country limit
 * (startFitsCountry, plugins/lib/access-countries.js), because the list's
 * own fit keeps "supported countries" routes, which may not include it.
 * With `need` 'any', one Featured row per need, in the Navigator's need
 * order; with an alias (`support`), the picks of each need it covers.
 *
 * A listed pick that cannot be suggested today (canSuggest: a status to
 * check, a closed round, a deadline passed) is not among the starts, and the
 * next listed pick moves up; it is shown again, in its listed place, once
 * its record says a reader can start. Nothing in the list changes.
 *
 * A shelf's suggested starting point that our editors picked, but left out of this
 * need's NEED_PICK_ORDER, is not suggested either: that pick was read
 * against this question and does not answer it (GitHub Sponsors, which the
 * funding shelf names for "Fund a community event or group", is a
 * sponsorship platform, not a grant or a scholarship; round 3 critique,
 * fix 7).
 *
 * Returns the tier that answered and its starts, at most STARTS_SHOWN:
 *   {tier: 'editors', starts: [{entry, question: null}]}
 *   {tier: 'shelf', starts: [{entry, question: "<the shelf group's question>"}]}
 *   {tier: null, starts: []}
 *
 * @template {{permalink: string, access: object | null, landmark?: string | null,
 *   recommendedFor?: string | null, start?: {group: string, question: string, rank: number} | null}} T
 * @param {readonly T[]} rows
 * @param {string} need
 * @param {{today?: string | null, limit?: number, region?: string}} [options]
 * @returns {{tier: 'editors' | 'shelf' | null, starts: Array<{entry: T, question: string | null}>}}
 */
function suggestedStarts(rows, need, {today = null, limit = STARTS_SHOWN, region = ''} = {}) {
  const usable = rows.filter(
    (entry) => canSuggest(entry, today) && (region === '' || startFitsCountry(entry.access, region)),
  );
  const needs = need === 'any' ? NEED_VALUES : (NEED_ALIASES[need] ?? [need]);
  const byId = new Map();
  for (const entry of usable) {
    if (isEditorsPick(entry) && !byId.has(rowId(entry))) byId.set(rowId(entry), entry);
  }
  const picks = [];
  for (const value of needs) {
    const found = (NEED_PICK_ORDER[value] ?? [])
      .map((id) => byId.get(id))
      .filter((entry) => entry !== undefined && answersNeed(entry, value));
    picks.push(...(need === 'any' ? found.slice(0, 1) : found));
  }
  if (picks.length > 0) {
    return {tier: 'editors', starts: picks.slice(0, limit).map((entry) => ({entry, question: null}))};
  }
  // A shelf's suggested starting points: the first of each of its questions, in the
  // map's order (the shelves, then their groups, then the starts as
  // authored); with 'any', the first for each need, in the need order.
  const needRank = (entry) => NEED_VALUES.indexOf(needFor(entry));
  const leftOut = (entry) => {
    const own = needFor(entry);
    return isEditorsPick(entry) && own !== null && !(NEED_PICK_ORDER[own] ?? []).includes(rowId(entry));
  };
  const shelfStarts = usable
    .filter((entry) => entry.start && !leftOut(entry) && needs.some((value) => answersNeed(entry, value)))
    .sort((a, b) => (need === 'any' ? needRank(a) - needRank(b) : 0) || a.start.rank - b.start.rank);
  const seen = new Set();
  const starts = [];
  for (const entry of shelfStarts) {
    const key = need === 'any' ? needFor(entry) : entry.start.group;
    if (seen.has(key)) continue;
    seen.add(key);
    starts.push({entry, question: entry.start.question});
    if (starts.length === limit) break;
  }
  return starts.length > 0 ? {tier: 'shelf', starts} : {tier: null, starts: []};
}

module.exports = {
  NEED_VALUES,
  NEED_ALIASES,
  NEED_FOR_SHELF,
  BUILD_TOOL_FOLDERS,
  USE_TOOL_FOLDERS,
  NEED_PICK_ORDER,
  STARTS_SHOWN,
  needFor,
  answersNeed,
  isRecommendationCandidate,
  isAssistiveInputRoute,
  isEditorsPick,
  rowId,
  canSuggest,
  ROUND_CLOSED,
  suggestedStarts,
};
