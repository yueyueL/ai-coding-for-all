// AREA GUIDES — /explore/<topic>: one plain chapter per area (rebuilt
// 2026-10-17 as the field guide the owner asked for, after the guides of
// 2026-09-29 read on a phone as "a blind accordion of counts": twelve folded
// rows labeled "People 538 tagged" and "Parts of the field 22 own parts",
// and a third to a half of each page explaining the page).
//
// A chapter answers, in this order, what a reader asks first:
//
//   what it is        the area's sentence (areaMeanings.json) and why it
//                     matters to you (areaChapters.json, with its source);
//   start             "Start here", the area's ordered route (TOPIC_ROUTES:
//                     until now labeled "The Hub's page for this area"),
//                     and "Do this first", one activity with the time,
//                     device, cost and account its own page states;
//   how it works      where the Hub's own route lays the system out as a line
//                     of stages (the RAG pipeline, explore-guides-pipeline.js);
//   tools             the jobs the area's tools do (its parts: the shelf
//                     questions whose home it is), the groups holding its
//                     picks first, each with a few tools, their logos and
//                     their own cost labels; the rest behind "Show all";
//   learn             the Hub's own pages that explain it (free), then the
//                     Learning map by level, free entries first, each tagged
//                     with its language in that language's own name;
//   words             the key words, from the glossary;
//   people            people named with a reason someone wrote, with a face,
//                     where to follow them and their language;
//   ways in           opportunities: who can apply in plain words, dated
//                     windows marked on the reader's own clock;
//   connects          how the area connects to its neighbors, one authored
//                     sentence each (areaChapters.json), and a next stop;
//   how we chose      every selection rule, once, in one closed disclosure.
//
// Every list shows its first few and keeps the rest behind a "Show all N"
// that works without JavaScript. No heading carries a number.
//
// This is a projection of the /explore model (plugins/lib/explore-model.js)
// and of this view's sections, and nothing else: every number is one the
// model derived, every number beside a link comes from the model's hand-off
// helpers (the destination's own predicate), and every list keeps the
// model's order — entry order (picks, then a shelf's starts, then the name),
// reader need for the groups (startWithPicks), relationsOf for the neighbors
// — never by size, adoption or score. Two reorderings are stated rules of
// this page: free entries before the rest within a level (a reader with no
// money scans for them first; the opportunities step has always put paid
// last), and a level names only entries whose MAIN subject is the area (its
// first topic), so a RAG level never shows a general AI course that merely
// touches retrieval. The opportunities it names are namedOpportunities':
// standing ones first, and a dated one only when its day is at least two
// weeks after the build.
//
// The authored inputs are this view's three sections, all checked at every
// build: data/explore/sections/areaGuides.json (key words, the skills a
// person judged to matter, the page that explains which kind of tool is
// which, and the areas whose TOPIC_ROUTES page covers only one part of them),
// pipelines.json (the RAG pipeline strip) and areaChapters.json (gists, why
// it matters, do this first, next stops and the connections; rules in
// ./explore-chapters.js).
//
// WHAT A MODULE CARRIES. Keys, counts and row stubs ({id, name, href}, a
// logo file name, a cost key, language codes, a track key, and a pick's or a
// person's authored line clipped to 140 characters) — no row summaries, no
// labels the site already holds in src/lib (topics, skills, tracks, levels,
// purposes, costs: the component imports those). The catalogue's own names
// for pillars, shelves and opportunity groups ride along from model.labels,
// since no src/lib module holds them.

'use strict';

const {
  GUIDE_MIN_ROWS,
  PART_KINDS,
  learnRung,
  learningHandoff,
  landscapeHandoff,
  peopleHandoff,
  opportunitiesHandoff,
  areaGroupRows,
  groupRow,
  inShelfOrder,
  namedOpportunities,
} = require('./explore-model');
const {DOC_SECTION} = require('./doc-page-links');
const {plainLanguageProblems, eligibilityWords} = require('./explore-words');
const {openToAnyone} = require('./access-countries');
const {SECTION: PIPELINE_SECTION, projectPipeline} = require('./explore-guides-pipeline');
const {SECTION: CHAPTERS_SECTION} = require('./explore-chapters');
const {splitForFold} = require('./fold-rule');

/** The published limits of a guide, each a rule the page states. */
const LIMITS = {
  keyTerms: 6,
  examples: 3,
  perRung: 3,
  explains: 5,
  people: 6,
  opportunitiesNamed: 5,
  skills: 4,
  reason: 140,
  partsLead: 200,
  routeWhy: 200,
};
/** How many of a list a chapter shows before its "Show all N" tail. The rest
 * are in the page (find in page, a deep link and no JavaScript all reach
 * them), one tap away. A tail that would hide only a few shows whole
 * (plugins/lib/fold-rule.js), so "Show all 5 guides" no longer hides two. */
const SHOWN = {
  /** Tool groups shown in full (their tools with logos and costs); the rest
   * are listed after as the jobs alone, each a link to its group. */
  toolGroups: 3,
  guides: 3,
  words: 3,
  people: 3,
  opportunities: 3,
};
/** A skill "matters here" when it is the first skill tag on at least this
 * many of the area's tools and resources, at this lift over the Hub, AND a
 * person has kept it in areaGuides.json `skills` (the rule proposes, a person
 * judges; the check fails a kept skill the rule no longer proposes). */
const SKILL_MIN_ROWS = 5;
const SKILL_MIN_LIFT = 1.5;
/**
 * "The Hub explains this": the docs pages that explain an area, found by rule
 * in the rows each page links (doc-page-links.json, the "Mentioned in:" edge):
 *
 *   - a hand-written page a reader reads, not a list: handbook, skills,
 *     learn routes, tutorials, collections, tool choosers and start-here
 *     paths (EXPLAINER_SECTIONS), or the area's TOPIC_ROUTES page;
 *   - never a page that mounts a shelf (that is the catalogue itself), the
 *     glossary, or a page named after one entry (a single tool's page);
 *   - it links at least GUIDE_MIN_ROWS live rows that carry the area among
 *     their first two topics, and those are at least 1 in EXPLAINER_FOCUS of
 *     the live rows it links, so a 200-row country list does not "explain"
 *     every area it happens to touch.
 *
 * Wider than the model's guide pages (handbook, skills and routes only, which
 * decide the "explained together" edges): the MCP tool chooser and the MCP
 * tutorial explain MCP, and the hand-built accessible-coding collection
 * explains coding with a disability. Ordered fewest linked rows first — the
 * most focused page first.
 */
const EXPLAINER_SECTIONS = [
  DOC_SECTION.handbook,
  DOC_SECTION.skills,
  DOC_SECTION.learnRoute,
  DOC_SECTION.tutorial,
  DOC_SECTION.collection,
  DOC_SECTION.tools,
  DOC_SECTION.startHere,
];
const EXPLAINER_FOCUS = 3;
/**
 * The chapter's sections, in reading order, each with its address on the
 * page. The addresses are the ones the guides of 2026-09-29 used for the
 * same answer, so a link someone kept still lands on it: #parts (now "Tools
 * people use"), #learn, #key-words, #people, #opportunities ("Ways in"),
 * #next ("How it connects") and #how-it-fits ("How it works"). A section
 * shows only when it holds something (`display`), and says nothing when it
 * does not: an empty section is not content (the 2026-10-16 audit, F14).
 */
const SECTIONS = [
  {key: 'start', id: 'start'},
  {key: 'how', id: 'how-it-fits'},
  {key: 'tools', id: 'parts'},
  {key: 'learn', id: 'learn'},
  {key: 'words', id: 'key-words'},
  {key: 'people', id: 'people'},
  {key: 'waysIn', id: 'opportunities'},
  {key: 'connects', id: 'next'},
  {key: 'nextStop', id: 'next-stop'},
];
/** Addresses the 2026-09-29 guides had that now name a part of a section:
 * kept on that part so old links still land (the component collects them). */
const OLD_ANCHORS = {explains: 'learn', skills: 'learn', evidence: 'learn', security: 'parts', 'other-areas': 'next-stop'};
const SECTION = 'areaGuides';
const SECTION_KEYS = ['keyTerms', 'skills', 'partsGuide', 'routeParts'];
const ROUTE_PART_KEYS = ['page', 'why'];

const notes = (value) => value && typeof value === 'object' && !Array.isArray(value);

/** A whole-number percentage, for display: 155 of 206 → 75. */
function percent(part, whole) {
  return whole > 0 ? Math.round((100 * part) / whole) : 0;
}

/** Plain text of at most `max` characters, cut at a word where one is near,
 * with an ellipsis when anything was cut. */
function clip(text, max = LIMITS.reason) {
  const plain = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  const kept = space > max * 0.6 ? cut.slice(0, space) : cut;
  return `${kept.replace(/[\s,;:.—–-]+$/, '')}…`;
}

/** The YYYY-MM-DD a dated window names (the prefix datePassed compares), or
 * the note itself clipped when it names none. */
function windowDate(lifecycleDate) {
  if (lifecycleDate === null || lifecycleDate === undefined) return null;
  const text = String(lifecycleDate);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : clip(text, 60);
}

/** Rows with the free ones first and, within each part, the ones taught in
 * no single language other than English before those that are (the model's
 * rule for picks and people, placeSpecific: still named, only after), each
 * part in the order given. A reader with no money scans a short list for the
 * free ones first; the language tag says which are in another language. A
 * stated rule of the page, never a ranking within any part. */
function freeFirst(rows) {
  const parts = [
    (row) => row.cost === 'free' && !row.nonEnglish,
    (row) => row.cost === 'free' && row.nonEnglish,
    (row) => row.cost !== 'free' && !row.nonEnglish,
    (row) => row.cost !== 'free' && row.nonEnglish,
  ];
  return parts.flatMap((part) => rows.filter(part));
}

// ---------------------------------------------------------------------------
// The skills rule: the candidates a person judges from.

/** The skills the rule proposes for each area: the first skill tag on at
 * least SKILL_MIN_ROWS of the area's live tools and resources, at a lift of
 * SKILL_MIN_LIFT or more over the Hub, compared unrounded. {topic: Map(skill
 * → rows)}. */
function skillCandidates(model) {
  const pool = model.rows.filter((row) => row.live && row.pillar !== 'opportunities' && row.firstSkill);
  const totals = new Map();
  for (const row of pool) totals.set(row.firstSkill, (totals.get(row.firstSkill) ?? 0) + 1);
  const out = {};
  for (const key of model.topicKeys) {
    const inArea = pool.filter((row) => row.topics.includes(key));
    const counts = new Map();
    for (const row of inArea) counts.set(row.firstSkill, (counts.get(row.firstSkill) ?? 0) + 1);
    const passing = new Map();
    for (const [skill, count] of counts) {
      const lift = inArea.length && pool.length ? count / inArea.length / ((totals.get(skill) ?? 0) / pool.length) : 0;
      if (count >= SKILL_MIN_ROWS && lift >= SKILL_MIN_LIFT) passing.set(skill, count);
    }
    out[key] = passing;
  }
  return out;
}

// ---------------------------------------------------------------------------
// "The Hub explains this": the pages, by rule.

/** {topic: [{permalink, title, section, rows}]}, fewest linked rows first. */
function explainerPages(model, docPageLinks, routeTargets) {
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const entryNames = new Set(model.rows.map((row) => row.name.toLowerCase()));
  const candidates = (docPageLinks ?? []).filter(
    (page) =>
      (EXPLAINER_SECTIONS.includes(page.section) || routeTargets.has(page.permalink)) &&
      !page.mountsShelf &&
      page.permalink !== model.glossaryPermalink &&
      !entryNames.has(String(page.title).toLowerCase()),
  );
  const out = Object.fromEntries(model.topicKeys.map((key) => [key, []]));
  for (const page of candidates) {
    const linked = page.rowIds.map((id) => rowById.get(id)).filter((row) => row && row.live);
    for (const key of model.topicKeys) {
      const about = linked.filter((row) => row.topics.slice(0, 2).includes(key)).length;
      if (about >= GUIDE_MIN_ROWS && EXPLAINER_FOCUS * about >= linked.length) {
        out[key].push({permalink: page.permalink, title: page.title, section: page.section, rows: page.rowIds.length});
      }
    }
  }
  for (const key of model.topicKeys) {
    out[key].sort((a, b) => a.rows - b.rows || (a.permalink < b.permalink ? -1 : a.permalink > b.permalink ? 1 : 0));
  }
  return out;
}

// ---------------------------------------------------------------------------
// The authored section: data/explore/sections/areaGuides.json.

/** Every problem with the section, as messages; [] when clean. */
function areaGuidesProblems(data, context) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(data)) return ['areaGuides must be an object: {keyTerms, skills, partsGuide}'];
  for (const key of Object.keys(data)) {
    if (!key.startsWith('_') && !SECTION_KEYS.includes(key)) say(`unknown key '${key}': the section reads only ${SECTION_KEYS.join(', ')}`);
  }
  const {known, model, vocab} = context;
  const byTopic = (field, each) => {
    const value = data[field];
    if (!notes(value)) {
      say(`${field} must be an object of topic → value`);
      return;
    }
    for (const [topic, entry] of Object.entries(value)) {
      if (topic.startsWith('_')) continue;
      if (!known.topics.has(topic)) {
        say(`${field} names '${topic}', which is not a TOPIC_LABELS key`);
        continue;
      }
      each(topic, entry);
    }
  };

  // keyTerms: every area, at most six glossary anchors, never the area's own.
  if (notes(data.keyTerms)) {
    for (const topic of model.topicKeys) {
      if (!Object.hasOwn(data.keyTerms, topic)) say(`keyTerms has no entry for '${topic}' (use [] for none)`);
    }
  }
  byTopic('keyTerms', (topic, list) => {
    if (!Array.isArray(list)) {
      say(`keyTerms['${topic}'] must be a list`);
      return;
    }
    if (list.length > LIMITS.keyTerms) say(`keyTerms['${topic}'] lists ${list.length} terms; a guide shows at most ${LIMITS.keyTerms}`);
    const seen = new Set();
    for (const anchor of list) {
      if (!known.glossaryAnchors.has(anchor)) say(`keyTerms['${topic}'] names '${anchor}', which is not a glossary term anchor`);
      if (seen.has(anchor)) say(`keyTerms['${topic}'] lists '${anchor}' twice`);
      seen.add(anchor);
      if (model.topics[topic]?.areaTerm === anchor) {
        say(`keyTerms['${topic}'] lists '${anchor}', the area's own term, which the guide already links from its one line (areaMeanings.json 'more')`);
      }
    }
  });

  // skills: every area, at most four, each one the rule proposes.
  if (notes(data.skills)) {
    for (const topic of model.topicKeys) {
      if (!Object.hasOwn(data.skills, topic)) say(`skills has no entry for '${topic}' (use [] for none)`);
    }
  }
  const candidates = skillCandidates(model);
  const skillKeys = new Set(vocab?.skillKeys ?? []);
  byTopic('skills', (topic, list) => {
    if (!Array.isArray(list)) {
      say(`skills['${topic}'] must be a list`);
      return;
    }
    if (list.length > LIMITS.skills) say(`skills['${topic}'] lists ${list.length} skills; a guide shows at most ${LIMITS.skills}`);
    const seen = new Set();
    for (const skill of list) {
      if (!skillKeys.has(skill)) say(`skills['${topic}'] names '${skill}', which is not a SKILL_LABELS key`);
      else if (!candidates[topic].has(skill)) {
        say(
          `skills['${topic}'] keeps '${skill}', which the rule no longer proposes (the first skill tag on at least ${SKILL_MIN_ROWS} of the area's tools and resources, clearly more common there than across the Hub): judge the area's skills again`,
        );
      }
      if (seen.has(skill)) say(`skills['${topic}'] lists '${skill}' twice`);
      seen.add(skill);
    }
  });

  // partsGuide: optional per area, a docs page and one plain line.
  if (data.partsGuide !== undefined) {
    byTopic('partsGuide', (topic, entry) => {
      if (!notes(entry)) {
        say(`partsGuide['${topic}'] must be {page, lead}`);
        return;
      }
      for (const key of Object.keys(entry)) if (!key.startsWith('_') && !['page', 'lead'].includes(key)) say(`partsGuide['${topic}']: unknown key '${key}'`);
      if (!known.docPages.has(entry.page)) say(`partsGuide['${topic}'] names '${entry.page}', which is not a docs page`);
      if (typeof entry.lead !== 'string' || !entry.lead.trim()) say(`partsGuide['${topic}'] needs a lead: the one line that says why to open the page`);
      else {
        if (entry.lead.length > LIMITS.partsLead) say(`partsGuide['${topic}'] lead is ${entry.lead.length} characters; at most ${LIMITS.partsLead}`);
        for (const problem of plainLanguageProblems(entry.lead)) say(`partsGuide['${topic}'] lead says '${problem.match}' — ${problem.instead}`);
      }
    });
  }

  // routeParts: optional per area, the areas whose TOPIC_ROUTES page covers
  // one part of them, each with the page it was judged against and why.
  if (data.routeParts !== undefined) {
    const routes = context.vocab?.topicRoutes ?? {};
    byTopic('routeParts', (topic, entry) => {
      if (!notes(entry)) {
        say(`routeParts['${topic}'] must be {page, why}`);
        return;
      }
      for (const key of Object.keys(entry)) if (!key.startsWith('_') && !ROUTE_PART_KEYS.includes(key)) say(`routeParts['${topic}']: unknown key '${key}'`);
      const route = routes[topic];
      if (!route) say(`routeParts['${topic}'] flags a route, but '${topic}' has no TOPIC_ROUTES page (src/lib/topicRoutes.ts)`);
      else if (entry.page !== route) {
        say(`routeParts['${topic}'] was judged against '${entry.page}', but TOPIC_ROUTES now points to '${route}': judge again whether that page covers the whole area`);
      }
      if (typeof entry.why !== 'string' || !entry.why.trim()) say(`routeParts['${topic}'] needs a why: the one line that says which part the page covers`);
      else {
        if (entry.why.length > LIMITS.routeWhy) say(`routeParts['${topic}'] why is ${entry.why.length} characters; at most ${LIMITS.routeWhy}`);
        for (const problem of plainLanguageProblems(entry.why)) say(`routeParts['${topic}'] why says '${problem.match}' — ${problem.instead}`);
      }
    });
  }
  return problems;
}

/** The section as the projection reads it: each key word with its heading and
 * the glossary's definition, the kept skills, the parts guide with its page
 * title, whether each area's route covers only a part of it, and the pages
 * that explain each area (explainerPages). */
function deriveAreaGuides(data, context) {
  const {model} = context;
  const byAnchor = new Map(model.glossary.map((term) => [term.anchor, term]));
  const titleOf = new Map((context.docPageLinks ?? []).map((page) => [page.permalink, page.title]));
  const routeTargets = new Set(Object.values(context.vocab?.topicRoutes ?? {}).map((to) => String(to).split('#')[0]));
  const keyTerms = {};
  const skills = {};
  const partsGuide = {};
  const routeParts = {};
  for (const topic of model.topicKeys) {
    keyTerms[topic] = (data.keyTerms[topic] ?? []).map((anchor) => {
      const term = byAnchor.get(anchor);
      // The glossary's definition as the model reads it (glossaryDefinition):
      // two sentences when the first only frames the term, a short caveat kept.
      return {anchor, heading: term.heading, text: term.definition};
    });
    skills[topic] = [...(data.skills?.[topic] ?? [])];
    const guide = data.partsGuide?.[topic];
    partsGuide[topic] = guide ? {page: guide.page, title: titleOf.get(guide.page) ?? guide.page, lead: guide.lead} : null;
    routeParts[topic] = Object.hasOwn(data.routeParts ?? {}, topic);
  }
  return {keyTerms, skills, partsGuide, routeParts, explainers: explainerPages(model, context.docPageLinks, routeTargets)};
}

// ---------------------------------------------------------------------------
// Lookups the projection shares across the 18 routes, built once per model.

const INDEXES = new WeakMap();

function indexesFor(model) {
  if (INDEXES.has(model)) return INDEXES.get(model);
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const evidenceShelves = new Set(model.evidence.shelves);
  const out = {rowById, evidenceShelves, candidates: skillCandidates(model)};
  INDEXES.set(model, out);
  return out;
}

// ---------------------------------------------------------------------------
// The projection.

/**
 * One area guide's module.
 *
 * @param model        the /explore model
 * @param key          a topic key
 * @param sections     model.sections for this view: {areaGuides, pipelines,
 *                     areaChapters} (deriveAreaGuides, derivePipelines,
 *                     deriveAreaChapters)
 * @param exploreLinks this build's explore links (the neighbours' guides)
 */
function projectAreaGuide(model, key, sections, exploreLinks = null) {
  const topic = model.topics[key];
  if (!topic) throw new Error(`projectAreaGuide: '${key}' is not a topic`);
  const section = sections?.[SECTION];
  if (!section?.keyTerms) throw new Error('projectAreaGuide: the areaGuides section is missing (data/explore/sections/areaGuides.json)');
  const chapters = sections?.[CHAPTERS_SECTION] ?? null;
  const chapter = chapters?.areas?.[key] ?? null;
  const idx = indexesFor(model);
  const row = (id) => idx.rowById.get(id);
  /** A named row: enough to link it, show its mark and say its cost. */
  const stub = (id, {track = false, languages = false} = {}) => {
    const r = row(id);
    const out = {id: r.id, name: r.name, href: r.href, logo: r.logo, shelf: r.shelf ?? null, cost: r.cost};
    if (track) out.track = r.track;
    if (languages && r.languageCodes.length > 0) out.languageCodes = [...r.languageCodes];
    return out;
  };
  /** A group row as the page lists it: the link to the group's heading with
   * that heading's count, its job, and its tools. */
  const groupOf = ({inArea, population, pillar, ...group}) => group;
  const zone = model.zones.find((z) => z.topics.includes(key)) ?? null;
  const zoneIndex = zone ? model.zones.indexOf(zone) : 0;

  // --- what it is, and why it matters ----------------------------------------
  const why = chapter?.why ?? null;

  // --- start here, and do this first ------------------------------------------
  // The area's ordered route (TOPIC_ROUTES), 'part' where a person judged it
  // to answer one part of the area (areaGuides.json routeParts); and one
  // activity whose facts its own page states (areaChapters.json doFirst).
  const routeCovers = topic.route ? (section.routeParts?.[key] ? 'part' : 'whole') : null;
  const doFirst = chapter?.doFirst ?? null;

  // --- tools people use ---------------------------------------------------------
  // The jobs the area's own tools do (areaGroupRows 'parts' on the tools
  // pillar), then the jobs of tools it shares with other areas (questions
  // whose "also in" names it). The groups that hold one of its picks
  // (topics[t].start) come first — the jobs a newcomer meets first — each
  // part in shelf order (refined 2026-11-11, below). Only the first few name
  // their tools; the rest are the job and its link.
  const partRows = areaGroupRows(model, key, 'parts', {examples: LIMITS.examples});
  const strip = projectPipeline(model, key, sections?.[PIPELINE_SECTION], partRows);
  const onStages = new Set(strip?.boundIds ?? []);
  const pipeline = strip ? (({boundIds, ...rest}) => rest)(strip) : null;
  const sharedLines = inShelfOrder(model, [
    ...model.questions.filter((q) => q.alsoIn.includes(key) && PART_KINDS.includes(q.kind) && !idx.evidenceShelves.has(q.shelf)),
    ...model.trackLines.filter((line) => line.alsoIn.includes(key) && PART_KINDS.includes(line.kind) && !idx.evidenceShelves.has(line.shelf)),
  ]).filter((line) => line.anchor && !onStages.has(line.id));
  const startIds = new Set(topic.start.rowIds);
  // In a newcomer's order (2026-11-11): first the jobs whose tools include
  // one of the area's start picks or a Featured entry that belongs to the
  // area, in the catalogue's shelf order whether the job is the area's own
  // or shared (the shelves run from assistants to editors to agents, so AI
  // agents opens on the terminal agents, not on agent infrastructure); then
  // the jobs whose own suggested starting points (a question's `starts`)
  // belong to it; then the rest — these two own before shared, shelf order
  // in each. All from the records: an editorial order, never a count of
  // users.
  const lineById = new Map([...model.questions, ...model.trackLines].map((line) => [line.id, line]));
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  const inArea = (id) => (rowById.get(id)?.topics ?? []).includes(key);
  const newcomerRank = (group) => {
    const line = lineById.get(group.id);
    const ids = line?.rowIds ?? (group.examples ?? []).map((example) => example.id);
    if (ids.some((id) => startIds.has(id) || (rowById.get(id)?.landmark && inArea(id)))) return 0;
    if ((line?.starts ?? []).some(inArea)) return 1;
    return 2;
  };
  // A group a pipeline stage holds is listed there, under "How it works",
  // and not again here: each group once on the page.
  const ownTools = partRows.filter((part) => part.pillar === 'tools' && !onStages.has(part.id));
  const sharedTools = sharedLines
    .filter((line) => line.pillar === 'tools')
    .map((line) => ({...groupRow(model, line, {examples: LIMITS.examples, topic: key}), home: line.home}));
  const shelfPlace = new Map(inShelfOrder(model, [...ownTools, ...sharedTools].map((group) => lineById.get(group.id)).filter(Boolean)).map((line, at) => [line.id, at]));
  const toolGroups = [...ownTools.map((group) => ({group, shared: 0})), ...sharedTools.map((group) => ({group, shared: 1}))]
    .map((entry, index) => ({...entry, index, rank: newcomerRank(entry.group), shelf: shelfPlace.get(entry.group.id) ?? Infinity}))
    .sort((a, b) => a.rank - b.rank || (a.rank === 0 ? a.shelf - b.shelf : 0) || a.shared - b.shared || a.index - b.index)
    .map((entry) => groupOf(entry.group));
  const toolsSplit = splitForFold(toolGroups, SHOWN.toolGroups);
  const toolsFull = toolsSplit.shown;
  const toolsMore = toolsSplit.more.map(({examples, ...group}) => group);
  const tools = {
    shown: toolsFull,
    more: toolsMore,
    total: toolGroups.length,
    // Which kind of tool is which, where a newcomer mixes them up
    // (areaGuides.json partsGuide).
    guide: section.partsGuide?.[key] ?? null,
    // Every tool in the area: the Landscape's tools panel for it, and the
    // number that panel shows.
    all: {href: `/landscape?topic=${key}#tools`, count: topic.byPillar.catalogue.tools ?? 0, needsScript: true},
  };

  // --- learn it -------------------------------------------------------------------
  // The Hub's own pages that explain the area first (free, and written to be
  // read), then the Learning map by level: each level's entries mainly about
  // the area, the free ones first and those in one language other than
  // English after the rest (freeFirst), each tagged with its language. Then the
  // area's guides and practice by subject (its own parts on the resources
  // pillar), the skills a person kept, and the research on it.
  const explainers = section.explainers?.[key] ?? [];
  const guides = explainers.slice(0, LIMITS.explains).map(({permalink, title, section: kind}) => ({permalink, title, section: kind}));
  const rungs = model.levels.map((level) => {
    const rung = learnRung(model, key, level);
    const entries = freeFirst(rung.examples.map(row)).slice(0, LIMITS.perRung).map((r) => stub(r.id, {track: true, languages: true}));
    return {level, count: rung.count, href: rung.href, entries, noneMainly: rung.noneMainly};
  });
  const research = model.evidence.shelves
    .map((shelf) => learningHandoff(model, key, {shelf}))
    .filter((handoff) => handoff.count > 0)
    .map(({href, count}) => ({href, count}));
  const learn = {
    guides: {...splitForFold(guides, SHOWN.guides), total: guides.length},
    rungs: rungs.filter((rung) => rung.count > 0),
    all: learningHandoff(model, key),
    byTopic: partRows.filter((part) => part.pillar === 'resources').map(({examples, ...part}) => groupOf(part)),
    skills: (section.skills?.[key] ?? []).filter((skill) => idx.candidates[key].has(skill)).slice(0, LIMITS.skills),
    research,
    // The same evidence order as the model, with no new quality or popularity
    // ranking. A named sample gives the research route something to inspect
    // before opening the complete Learning map.
    evidenceExamples: topic.evidence.rowIds.slice(0, LIMITS.examples).map((id) => stub(id, {track: true})),
  };

  // --- words you'll meet ------------------------------------------------------------
  const keyWords = section.keyTerms[key] ?? [];
  const words = {...splitForFold(keyWords, SHOWN.words), total: keyWords.length};

  // --- people to follow -------------------------------------------------------------
  // Only people named with a reason a person wrote (topics[t].people.picks),
  // in the model's order; the rest are the count link.
  const picks = topic.people.picks.slice(0, LIMITS.people).map((person) => ({
    id: person.id,
    name: person.name,
    href: person.href,
    tier: person.tier,
    reason: clip(person.reason),
    avatar: person.avatar,
    platform: person.platform,
    languages: person.languages,
  }));
  const people = {
    ...splitForFold(picks, SHOWN.people),
    total: picks.length,
    all: peopleHandoff(model, key),
    // How many of the named are for one language or place: the model lists
    // them after the rest (namedPeople), and "How we chose" says so.
    placeSpecific: topic.people.picks.slice(0, LIMITS.people).filter((person) => person.placeSpecific).length,
  };

  // --- ways in --------------------------------------------------------------------
  // Named (namedOpportunities): the standing ones first, then only dated ones
  // whose day is at least two weeks after this build; in each part the ones
  // whose main subject is this area first and any that cost money last (in
  // the security area, the ones the Hub places on its security shelves before
  // those). Each says who can apply, in the words its own access record
  // gives (eligibilityWords), built here so the page prints them as given.
  // A way in for a group keeps the limit its record states on where (round 4,
  // 2026-10-27): eligibilityWords says only "For <groups>" once the record
  // names one, so /explore/ai-assisted-coding printed "Claude for Startups ·
  // Free · For startups" where its record, its organization page and its
  // Explore card exclude Belarus, China, Cuba, Iran, … The rule and the words
  // are an organization page's (entity-sections.js whoCanApply): the region
  // quoted whole, never cut at 110 characters (that cut lost this very
  // country list), minus its closing full stop; not when it says it is open
  // to all or a country list already says where.
  const oppStub = (id, dated) => {
    const r = row(id);
    const who = eligibilityWords(r);
    const region = typeof r.region === 'string' && r.region.trim() !== '' ? r.region.trim() : null;
    if (region && r.countries.length === 0 && r.audience.some((value) => value !== 'anyone') && !openToAnyone({region})) {
      who.push(region.replace(/(^|[^A-Z])\.$/, '$1'));
    }
    const out = {id: r.id, name: r.name, href: r.href, logo: r.logo, shelf: r.shelf ?? null, cost: r.cost, who};
    if (dated) {
      out.lifecycle = dated.lifecycle;
      out.lifecycleDate = windowDate(dated.lifecycleDate);
    }
    return out;
  };
  const named = namedOpportunities(model, key, LIMITS.opportunitiesNamed);
  const opportunities = [...named.standing.map((id) => oppStub(id, null)), ...named.dated.map((entry) => oppStub(entry.id, entry))];
  const waysIn = {
    ...splitForFold(opportunities, SHOWN.opportunities),
    total: opportunities.length,
    all: opportunitiesHandoff(model, key),
    // The dated windows not named at this build (passed, too close or with
    // no day), and the first day a named one may end on: "How we chose".
    heldBack: named.heldBack,
    namedFrom: named.nameableFrom,
    placedFirst: named.placedFirst,
  };

  // --- how it connects, and a next stop ------------------------------------------------
  // Each connection in the area's order (deriveAreaChapters byTopic: the
  // model's neighbors first, then the authored ones), with its sentence, the
  // page it comes from, and the neighbor's guide.
  const connects = (chapters?.byTopic?.[key] ?? []).map((other) => {
    const pair = chapters.connections[key < other ? `${key}--${other}` : `${other}--${key}`];
    return {other, text: pair.text, source: pair.source, sourceTitle: pair.sourceTitle, href: exploreLinks?.area?.[other] ?? `/landscape?topic=${other}`};
  });
  // The next stop says what that area is and why it matters, in its own
  // chapter's words: "How it connects" above already gives the sentence that
  // joins the two, so the card does not repeat it.
  const nextOther = chapter?.next ?? null;
  const nextLink = connects.find((connection) => connection.other === nextOther) ?? null;
  const nextStop = nextLink
    ? {other: nextOther, href: nextLink.href, gist: chapters.areas[nextOther]?.gist ?? null, why: chapters.areas[nextOther]?.why?.text ?? nextLink.text}
    : null;

  // --- which sections show ---------------------------------------------------------------
  const holds = {
    start: Boolean(topic.route || doFirst),
    how: Boolean(pipeline),
    tools: toolGroups.length > 0,
    learn: learn.guides.total + learn.rungs.length + learn.byTopic.length + learn.skills.length > 0,
    words: keyWords.length > 0,
    people: picks.length > 0 || people.all.count > 0,
    waysIn: opportunities.length > 0 || waysIn.all.count > 0,
    connects: connects.length > 0,
    nextStop: Boolean(nextStop),
  };

  return {
    topic: key,
    zone: zone ? {key: zone.key, label: zone.label, hue: zoneIndex % 6} : null,
    meaning: topic.meaning,
    gist: chapter?.gist ?? null,
    why,
    route: topic.route,
    routeCovers,
    doFirst,
    isSecurityArea: key === model.security.topic,
    pipeline,
    tools,
    learn,
    words,
    people,
    waysIn,
    connects,
    nextStop,
    landscape: landscapeHandoff(model, key),
    sections: SECTIONS.map(({key: name, id}) => ({key: name, id, display: holds[name] ? 'section' : 'none'})),
    oldAnchors: Object.entries(OLD_ANCHORS).map(([id, within]) => ({id, within})),
  };
}

module.exports = {
  LIMITS,
  SHOWN,
  SECTIONS,
  OLD_ANCHORS,
  SKILL_MIN_ROWS,
  SKILL_MIN_LIFT,
  EXPLAINER_SECTIONS,
  EXPLAINER_FOCUS,
  PART_KINDS,
  SECTION,
  clip,
  percent,
  windowDate,
  freeFirst,
  skillCandidates,
  explainerPages,
  areaGuidesProblems,
  deriveAreaGuides,
  projectAreaGuide,
};
