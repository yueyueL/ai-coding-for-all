'use strict';

// "Who are you?" — the Opportunity Navigator's front door (discovery round,
// 2026-10-30, DESIGN.md "Opportunity Navigator").
//
// WHY THE AUDIENCE LEADS. People know who they are long before they know our
// shelves, and who they are is the strongest predictor of what they can get:
// a student plan needs proof of enrolment, a research allocation an
// affiliation, an open-source licence a public project. On the page before
// this one "Who are you?" was the second of five selects, defaulting to
// "Prefer not to say", and a student saw two picks and a closed fold of 72.
//
// WHAT AN AUDIENCE PAGE HOLDS (the union rule). The rows whose record names
// the group, PLUS the rows under the group's home reader questions — the
// shelves' own `intents.groups` (HOME_QUESTIONS below, from
// data/navigator-picks.json). PhD funding, NSF ACCESS and open-source grants
// record no "who can apply", and a page that showed only named rows hid them
// from the very readers they are for. A home-question row keeps its own "Who
// can apply" words on the page, so nothing claims it names the reader.
//
// SUGGESTED STARTING POINTS. Featured rows whose "Recommended for" names
// this group (AUDIENCE_PICK_ORDER, reviewed ids in data/navigator-picks.json,
// no sentences of its own) that a reader can start today, then the first
// authored start of each home question in turn — the shelf's own suggestion
// — at most three. Neither is a ranking; both are in the records.
//
// GENERAL TOOLS ARE NOT OFFERS FOR A GROUP (terms round, 2026-10-31; the
// owner's answer: "Missing audience evidence is not evidence of universal
// eligibility"). A tool page's own free plan (ChatGPT, Claude, Gemini…:
// `section: 'tools'`) records no group, and no rule here gives it one: it is
// never on a group page, never "open to anyone", and the need views list it
// apart from the programmes (groupByKind's GENERAL_TOOLS) under its own
// country, age and account rules. The "Open to anyone" page holds only rows
// whose record says `anyone`; a reviewed pick is not enough there.
//
// Pure CommonJS with browser-safe imports only: the build plugin
// (plugins/opportunity-pages.js) and the page components import it.

const {canSuggest} = require('./navigator-need');
const {regionExcludesQuery, startFitsCountry} = require('./access-countries');

// The groups and their words live in audience-doors.js, small enough for
// Closing soon's bundle to share them (review 2, 2026-11-12).
const {AUDIENCES} = require('./audience-doors');
const AUDIENCE_KEYS = AUDIENCES.map((audience) => audience.key);

/**
 * The editorial tables, by key — DATA, NOT CODE since 2026-11-01:
 * data/navigator-picks.json, whose `notes` keep each table's reasons. Until
 * then both were written here, so renaming a row or a shelf question meant
 * editing this file, and a pick whose round closed had to be taken out by
 * hand and put back by hand.
 *
 * HOME_QUESTIONS (`audienceQuestions`): the reader questions that belong to
 * each group, as `<shelf>/<group>` keys of
 * data/landscape-source/opportunities/*.json `intents.groups`, reviewed by
 * hand on 2026-10-30, each read against who the shelf's own hint says the
 * group is for. Order matters: it is the order of the page's kinds and of
 * its starts. scripts/test-opportunity-pages.mjs fails when a key names no
 * group. A group with none (anyone, young people, …) is the rows that name it.
 *
 * AUDIENCE_PICK_ORDER (`audiences`): the Featured rows for each group, by
 * landscape id, reviewed by hand on 2026-10-30: a pick is listed only where
 * its own "Recommended for" names the group (the record's words, read as the
 * reader would). A listed pick is a start only while it can be suggested
 * (audienceStarts asks canSuggest), so one whose round is closed or whose
 * status is "check" (Google Summer of Code for students, EuroHPC for
 * researchers, on 2026-11-01) stays listed and is not shown; the test fails
 * only when an id here is not a Featured row on the group's page.
 */
const PICKS = require('../../data/navigator-picks.json');
const HOME_QUESTIONS = PICKS.audienceQuestions;
const AUDIENCE_PICK_ORDER = PICKS.audiences;

/** How many starts an audience page shows. */
const STARTS_SHOWN = 3;

/** `<shelf>/<group>` of the reader question a row answers, or ''. */
function questionKey(offer) {
  return offer.question?.key ?? '';
}

/** Whether a row's record names the group. */
function namesAudience(offer, audience) {
  return (offer.access?.audience ?? []).includes(audience);
}

/** A product's own free plan from a tool page — a general tool, not a
 * programme anyone qualifies for. */
function isGeneralTool(offer) {
  return offer.section === 'tools';
}

/**
 * The rows of one audience page: named, then home questions (the union rule).
 * A Featured row reviewed for the group (AUDIENCE_PICK_ORDER) is included
 * even when neither rule holds: its own "Recommended for" names the group,
 * and the reviewed table is that judgement — except on the "anyone" page,
 * which only a recorded `anyone` reaches (a pick there is a suggestion, not
 * eligibility evidence), and never for a general tool.
 */
function audienceRows(offers, audience) {
  const homes = new Set(HOME_QUESTIONS[audience] ?? []);
  const picks = new Set(AUDIENCE_PICK_ORDER[audience] ?? []);
  return offers.filter(
    (offer) =>
      namesAudience(offer, audience) ||
      (!isGeneralTool(offer) &&
        (homes.has(questionKey(offer)) || (audience !== 'anyone' && picks.has(offer.id)))),
  );
}

/**
 * "How it works for <group>" (whole-site round, 2026-11-11): the group's own
 * guide pages, which say how to qualify (step 1 of the page's guide strip),
 * and — for students, whose answer was spread over five doors that did not
 * link to each other — the Navigator's other answers a student needs (step
 * 3). Paths only: the build reads each page's title from its front matter
 * (plugins/opportunity-pages.js), and scripts/test-opportunity-pages.mjs fails
 * when a path names no page. A group with no guide of its own has no entry;
 * its rows say who qualifies, in the provider's words.
 *
 * It replaced the "Open to anyone, too" rows appended under each group (117
 * on the students' page, 85 under 11 nonprofit rows): the page now links to
 * /for/anyone instead.
 */
const AUDIENCE_GUIDES = {
  students: {
    pages: ['/docs/opportunities/students/verify-your-student-status', '/docs/opportunities/students'],
    needs: ['tools', 'build', 'experience', 'people'],
  },
  educators: {pages: ['/docs/opportunities/educators']},
  researchers: {pages: ['/docs/opportunities/cloud-compute/public-national-computing', '/docs/opportunities/who-pays-for-a-postgraduate-degree']},
  'oss-maintainers': {pages: ['/docs/opportunities/open-source-maintainers']},
  startups: {pages: ['/docs/opportunities/credits']},
  nonprofits: {pages: ['/docs/opportunities/memberships']},
  'recent-graduates': {pages: ['/docs/opportunities/find-a-paid-tech-apprenticeship']},
  'women-and-gender-minorities': {pages: ['/docs/opportunities/eligibility-routes/women-and-girls']},
  organisations: {pages: ['/docs/opportunities/credits']},
};

/** A guide's title as a link's words: no "(it unlocks a lot)", no ": overview". */
function guideLabel(title) {
  return String(title ?? '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/:\s*overview$/i, '')
    .trim();
}

/** The canonical shelf groups by key, for the starts. */
function groupsByKey(shelves) {
  const out = new Map();
  for (const [shelf, info] of Object.entries(shelves ?? {})) {
    for (const group of info.groups ?? []) out.set(`${shelf}/${group.key}`, group);
  }
  return out;
}

/**
 * Up to three places to start, each with why:
 *   {offer, reason: {kind: 'pick', text: <Recommended for>, reviewed}}
 *   {offer, reason: {kind: 'question', text: <the shelf's question>}}
 * Featured rows for the group first (AUDIENCE_PICK_ORDER), then the first
 * usable authored start of each home question in turn (a question a pick
 * already answers is skipped); a group with no home questions takes the
 * questions its own rows answer, in the order given. A start must be usable
 * (canSuggest: a current intake, not a round its record says is closed) and,
 * with a country entered, list it or have no country limit.
 *
 * @param rows      the page's rows, in the order to read them
 * @param audience  an AUDIENCES key, or null for a need view
 * @param shelves   {shelf: {groups: [{key, question, starts}]}}
 * @param options   {today, region (folded), limit}
 */
function audienceStarts(rows, audience, shelves, {today = null, region = '', limit = STARTS_SHOWN} = {}) {
  const usable = rows.filter(
    (offer) =>
      canSuggest(offer, today) &&
      (region === '' || (!regionExcludesQuery(offer.access, region) && startFitsCountry(offer.access, region))),
  );
  const byId = new Map(usable.map((offer) => [offer.id, offer]));
  const out = [];
  const taken = new Set();
  for (const id of AUDIENCE_PICK_ORDER[audience] ?? []) {
    const offer = byId.get(id);
    if (!offer?.pick) continue;
    out.push({offer, reason: {kind: 'pick', text: offer.pick.reason, ...(offer.pick.reviewed ? {reviewed: offer.pick.reviewed} : {})}});
    if (questionKey(offer)) taken.add(questionKey(offer));
    if (out.length >= limit) return out;
  }
  const groups = groupsByKey(shelves);
  const homes = HOME_QUESTIONS[audience] ?? [...new Set(rows.map(questionKey).filter(Boolean))];
  for (const key of homes) {
    if (out.length >= limit) break;
    if (taken.has(key)) continue;
    const group = groups.get(key);
    const first = (group?.starts ?? [])
      .map((id) => byId.get(id))
      .find((offer) => offer !== undefined && !out.some((start) => start.offer.id === offer.id));
    if (first) {
      out.push({offer: first, reason: {kind: 'question', text: group.question}});
      taken.add(key);
    }
  }
  return out;
}

/**
 * The page's kinds in reading order: the kinds of the group's home questions
 * first, in their order, then the rest in KINDS order. A researcher reads
 * computing, model access and funding before tool plans.
 */
function kindOrder(audience, kindKeys, rows) {
  const first = [];
  for (const key of HOME_QUESTIONS[audience] ?? []) {
    const kind = rows.find((offer) => questionKey(offer) === key)?.kind;
    if (kind && !first.includes(kind)) first.push(kind);
  }
  return [...first, ...kindKeys.filter((kind) => !first.includes(kind))];
}

/** How many rows a kind holds before it is split by the shelves' questions. */
const SPLIT_ABOVE = 8;

/** The group key of a kind's general tools (isGeneralTool). */
const GENERAL_TOOLS = 'general-tools';

/**
 * Rows by kind, then — for a kind of more than SPLIT_ABOVE rows — by the
 * shelf's reader question, in the order the rows come. Rows keep the order
 * given; a question group with no question is "Other routes", after the
 * questions.
 *
 * General tools (isGeneralTool) are never mixed into a programme's group:
 * whenever a kind holds any, they are their own group, GENERAL_TOOLS, last,
 * at any size (terms round, 2026-10-31). Until then ChatGPT, Claude and
 * Gemini sat in "Other routes" beside open-source and nonprofit programmes,
 * as if they were one more thing to qualify for.
 *
 * @param {string[]} [homes] the page's home questions (HOME_QUESTIONS), which lead
 * @returns {{kind: string, rows: object[], groups: {key: string, text: string | null, rows: object[]}[]}[]}
 */
function groupByKind(rows, order, homes = []) {
  // A group's own questions lead its kinds, in the order they were reviewed
  // (HOME_QUESTIONS): a student's computing opens on credit for coursework,
  // not on Europe's national supercomputers (whole-site round, 2026-11-11).
  const homeRank = (key) => (homes.includes(key) ? homes.indexOf(key) : homes.length);
  const out = [];
  for (const kind of order) {
    const inKind = rows.filter((offer) => offer.kind === kind);
    if (inKind.length === 0) continue;
    const programmes = inKind.filter((offer) => !isGeneralTool(offer));
    const general = inKind.filter(isGeneralTool);
    let groups = programmes.length ? [{key: '', text: null, rows: programmes}] : [];
    if (programmes.length > SPLIT_ABOVE) {
      const byQuestion = new Map();
      for (const offer of programmes) {
        const key = questionKey(offer);
        if (!byQuestion.has(key)) byQuestion.set(key, {key, text: offer.question?.text ?? null, rows: []});
        byQuestion.get(key).rows.push(offer);
      }
      groups = [...byQuestion.values()].sort((a, b) => Number(a.key === '') - Number(b.key === '') || homeRank(a.key) - homeRank(b.key));
      if (groups.length === 1) groups = [{key: '', text: null, rows: programmes}];
    }
    if (general.length > 0) groups.push({key: GENERAL_TOOLS, text: null, rows: general});
    out.push({kind, rows: [...programmes, ...general], groups});
  }
  return out;
}

/**
 * The landing's door for one group: how many rows, and the first offers by
 * name and logo — its starts, then its rows in their stated order (editors'
 * picks, then the shelves' suggested starting points, then the rest). No count by
 * kind: a door says what is inside by naming it.
 */
function doorFor(audience, offers, shelves, {names = 3, logos = 5} = {}) {
  const rows = audienceRows(offers, audience);
  const starts = audienceStarts(rows, audience, shelves).map((start) => start.offer);
  const tier = (offer) => (offer.pick ? 0 : offer.start ? 1 : 2);
  const ordered = [
    ...starts,
    ...rows
      .filter((offer) => !starts.includes(offer))
      .map((offer, index) => ({offer, index}))
      .sort((a, b) => tier(a.offer) - tier(b.offer) || (a.offer.start?.rank ?? 0) - (b.offer.start?.rank ?? 0) || a.index - b.index)
      .map(({offer}) => offer),
  ];
  const named = ordered.slice(0, names).map((offer) => ({id: offer.id, title: offer.title}));
  // One mark per maker: two GitHub programmes draw one GitHub logo.
  const seenMakers = new Set();
  const withLogo = ordered
    .filter((offer) => {
      const maker = offer.maker?.slug ?? offer.logo;
      if (!offer.logo || seenMakers.has(maker)) return false;
      seenMakers.add(maker);
      return true;
    })
    .slice(0, logos)
    .map((offer) => ({id: offer.id, title: offer.title, logo: offer.logo}));
  return {key: audience, count: rows.length, named, logos: withLogo};
}

module.exports = {
  AUDIENCES,
  AUDIENCE_KEYS,
  HOME_QUESTIONS,
  AUDIENCE_PICK_ORDER,
  STARTS_SHOWN,
  SPLIT_ABOVE,
  GENERAL_TOOLS,
  isGeneralTool,
  questionKey,
  namesAudience,
  audienceRows,
  AUDIENCE_GUIDES,
  guideLabel,
  audienceStarts,
  kindOrder,
  groupByKind,
  doorFor,
};
