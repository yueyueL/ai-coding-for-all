// AREA CHAPTERS — the authored words that make each /explore area a chapter a
// reader can act on: data/explore/sections/areaChapters.json, declared by the
// guides view (plugins/explore-views/guides.js) and read by the landing too.
//
// WHY THIS FILE EXISTS (2026-10-17). The owner judged /explore "not good",
// and the audit behind the rebuild found why: the pages described the
// catalog — counts, shelves, tags — when a reader came for the field. Four
// things a reader needs were nowhere in the derived model, because they are
// judgments, not counts, and each is written here once:
//
//   gist     a few words for the area's tile on the landing ("AI that takes
//            several steps on its own"), a compression of its meaning
//            (areaMeanings.json, which stays the full sentence);
//   why      one sentence on why the area matters to the reader, with the
//            Hub page it is drawn from;
//   doFirst  one hands-on activity: a page that states its own time, device,
//            cost and account need (plugins/lib/explore-activities.js reads
//            them from the page, so none is retyped), or a heading on a page
//            whose name says what to do ("A five-minute fit check");
//   next     a suggested next area, one of its connections;
//
// and, for the field as a whole,
//
//   connections  one sentence per pair of areas saying HOW they connect
//                ("MCP is the standard plug an agent uses to reach a tool that
//                lives outside it"), each with the Hub page it comes from.
//                Every pair the model joins — a tag edge or a guide edge,
//                what the old map drew as numbered lines — must have one, so
//                a page never shows a relation as a count; a pair the Hub's
//                own pages explain together may be added beyond those (MCP and
//                security, the gap a practitioner noticed first).
//
// GROUNDED, NOT INVENTED. Every sentence names its `source`, a docs page (a
// `#heading` on it allowed), and the sentence says what that page says, in
// fewer words: a reviewer opens the source and checks. The check here proves
// what a program can — the page exists, the activity states its own facts,
// the sentence is one plain sentence short enough for its place — and a
// person proves the rest.
//
// ORDER. An area's connections are listed as the model lists its neighbors
// (relationsOf: the pairs its tags join, the most shared entries first, then
// the ones only its guides join), then the authored extras in TOPIC_LABELS
// order. Never by size alone, and the page does not number them.
//
// PURE: the section and the model in, a derived object out.

'use strict';

const {firstSentence, relationsOf} = require('./explore-model.js');
const {plainLanguageProblems} = require('./explore-words.js');
const {activityFacts} = require('./explore-activities.js');

const SECTION = 'areaChapters';
const SECTION_KEYS = ['areas', 'connections'];
const AREA_KEYS = ['gist', 'why', 'doFirst', 'next'];
const SOURCED_KEYS = ['text', 'source'];
/** A tile's gist: a few words, never a sentence. */
const GIST = {min: 12, max: 48};
/** "Why it matters to you": one sentence. */
const WHY = {min: 60, max: 190};
/** A connection: one sentence short enough to sit on a landing tile. */
const CONNECTION = {min: 40, max: 125};

const notes = (value) => value && typeof value === 'object' && !Array.isArray(value);
const own = (object) => Object.keys(object ?? {}).filter((key) => !key.startsWith('_'));
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The pair id two areas share everywhere in the model: 'a--b', a < b. */
function pairId(a, b) {
  return a < b ? `${a}--${b}` : `${b}--${a}`;
}

/** Every pair the model joins: its tag edges and guide edges, by id. */
function joinedPairs(model) {
  return [...new Set([...(model.tagEdges ?? []).map((edge) => edge.id), ...(model.guideEdges ?? []).map((edge) => edge.id)])].sort(byCodeUnit);
}

/** A docs page, or a heading on one: '/docs/x' or '/docs/x#heading'. */
function sourceProblems(source, where, context) {
  if (typeof source !== 'string' || !source.startsWith('/docs/')) return [`${where} source must be a docs page ('/docs/…'), got ${JSON.stringify(source)}`];
  const [page, heading] = source.split('#');
  if (!context.known.docPages.has(page)) return [`${where} source '${page}' is not a docs page`];
  if (heading !== undefined) {
    const ids = context.headingIds(page);
    if (!ids) return [`${where} source '${source}': ${page} was not read, so its heading cannot be checked (the view's docPages must list it)`];
    if (!ids.has(heading)) return [`${where} source '${source}': '${heading}' is not a heading on that page`];
  }
  return [];
}

/** One plain sentence of `bounds` length, ending with a full stop. */
function sentenceProblems(text, where, bounds) {
  if (typeof text !== 'string' || text !== text.trim() || /\s{2,}/.test(text)) return [`${where} must be one trimmed line of text`];
  const out = [];
  if (text.length < bounds.min || text.length > bounds.max) out.push(`${where} is ${text.length} characters; it must be ${bounds.min}–${bounds.max}`);
  if (!/\.$/.test(text)) out.push(`${where} must end with a full stop`);
  if (firstSentence(text) !== text) out.push(`${where} must be one sentence: "${firstSentence(text)}" ends before the rest`);
  if (/\d/.test(text)) out.push(`${where} holds a digit: a chapter's words explain, they do not count`);
  for (const problem of plainLanguageProblems(text)) out.push(`${where} says '${problem.match}': ${problem.instead}`);
  return out;
}

/** {text, source}: a sentence and the page it comes from. */
function sourcedProblems(value, where, bounds, context) {
  if (!notes(value)) return [`${where} must be {text, source}`];
  const out = own(value).filter((key) => !SOURCED_KEYS.includes(key)).map((key) => `${where} has an unknown key '${key}'`);
  out.push(...sentenceProblems(value.text, `${where}.text`, bounds));
  out.push(...sourceProblems(value.source, where, context));
  return out;
}

/** What a heading activity asks, in our words, when its page states no fact
 * line of its own: each of these, a few words. */
const HEADING_FACT_KEYS = ['time', 'device', 'cost', 'account'];
const HEADING_FACT = {min: 4, max: 90};

/** What a doFirst names: a page that states its own facts, or {page,
 * section, facts?}, a heading whose text says what to do, with `facts` — its
 * time, device, cost and account in our words — when the section gives a
 * reader those to judge by. Without them the disability guide's card said
 * "A five-minute fit check →" and nothing more, where every other guide
 * gave all four (explore judge D5). */
function doFirstProblems(value, where, context) {
  if (value === null) return [];
  if (typeof value === 'string') {
    if (!context.known.docPages.has(value)) return [`${where} '${value}' is not a docs page`];
    const source = context.docSource(value);
    if (source === null) return [`${where} '${value}' was not read: the view's docPages must list it`];
    if (!activityFacts(source)) return [`${where} '${value}' states no time in its own fact line ("**Time:** …"), so a page cannot say what it asks of a reader`];
    return [];
  }
  if (!notes(value)) return [`${where} must be a docs page, {page, section} or null`];
  const out = own(value).filter((key) => !['page', 'section', 'facts'].includes(key)).map((key) => `${where} has an unknown key '${key}'`);
  if (value.facts !== undefined) {
    if (!notes(value.facts)) out.push(`${where}.facts must be {${HEADING_FACT_KEYS.join(', ')}}`);
    else {
      for (const key of own(value.facts)) if (!HEADING_FACT_KEYS.includes(key)) out.push(`${where}.facts has an unknown key '${key}'`);
      for (const key of HEADING_FACT_KEYS) {
        const fact = value.facts[key];
        if (typeof fact !== 'string' || fact !== fact.trim() || fact.length < HEADING_FACT.min || fact.length > HEADING_FACT.max) {
          out.push(`${where}.facts.${key} must be ${HEADING_FACT.min}–${HEADING_FACT.max} characters of trimmed text`);
        } else for (const problem of plainLanguageProblems(fact)) out.push(`${where}.facts.${key} says '${problem.match}': ${problem.instead}`);
      }
    }
  }
  if (!context.known.docPages.has(value.page)) return [...out, `${where}.page '${value.page}' is not a docs page`];
  const ids = context.headingIds(value.page);
  if (!ids) out.push(`${where}.page '${value.page}' was not read: the view's docPages must list it`);
  else if (!ids.has(value.section)) out.push(`${where}.section '${value.section}' is not a heading on ${value.page}`);
  return out;
}

/** Every problem with the section, as messages; [] when clean. */
function areaChaptersProblems(data, context) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(data)) return [`${SECTION} must be an object: {areas, connections}`];
  for (const key of own(data)) if (!SECTION_KEYS.includes(key)) say(`unknown key '${key}': the section reads only ${SECTION_KEYS.join(', ')}`);
  const {model, known} = context;
  const topics = model.topicKeys;

  // --- connections first: next stops are checked against them -------------
  const connections = notes(data.connections) ? data.connections : null;
  if (!connections) say('connections must be an object of "<area>--<area>" → {text, source}');
  const pairs = new Set();
  for (const id of own(connections)) {
    const where = `connections['${id}']`;
    const ends = id.split('--');
    if (ends.length !== 2 || !ends.every((topic) => known.topics.has(topic))) {
      say(`${where}: '${id}' is not two TOPIC_LABELS keys joined by '--'`);
      continue;
    }
    if (ends[0] === ends[1]) say(`${where}: an area does not connect to itself`);
    if (pairId(ends[0], ends[1]) !== id) say(`${where}: write the pair in code-unit order, '${pairId(ends[0], ends[1])}', as the model's pair ids are`);
    pairs.add(id);
    problems.push(...sourcedProblems(connections[id], where, CONNECTION, context));
  }
  for (const id of joinedPairs(model)) {
    if (!pairs.has(id)) say(`connections has no sentence for '${id}', a pair the model joins (a tag or guide edge): say how the two areas connect, with the Hub page that says so`);
  }
  const texts = new Map();
  for (const id of pairs) {
    const text = connections[id]?.text;
    if (typeof text !== 'string') continue;
    if (texts.has(text)) say(`connections['${id}'].text repeats connections['${texts.get(text)}']`);
    texts.set(text, id);
  }

  // --- areas ----------------------------------------------------------------
  const areas = notes(data.areas) ? data.areas : null;
  if (!areas) {
    say('areas must be an object of topic → {gist, why, doFirst, next}');
    return problems;
  }
  for (const topic of topics) if (!Object.hasOwn(areas, topic)) say(`areas has no entry for '${topic}': every area needs its gist, why, doFirst and next`);
  const gists = new Map();
  for (const topic of own(areas)) {
    const where = `areas['${topic}']`;
    if (!known.topics.has(topic)) {
      say(`${where}: '${topic}' is not a TOPIC_LABELS key`);
      continue;
    }
    const entry = areas[topic];
    if (!notes(entry)) {
      say(`${where} must be {gist, why, doFirst, next}`);
      continue;
    }
    for (const key of own(entry)) if (!AREA_KEYS.includes(key)) say(`${where} has an unknown key '${key}'`);
    for (const key of AREA_KEYS) if (!(key in entry)) say(`${where} needs '${key}' (null where the area has none)`);
    const gist = entry.gist;
    if (typeof gist !== 'string' || gist !== gist.trim() || /\s{2,}/.test(gist)) say(`${where}.gist must be one trimmed line of a few words`);
    else {
      if (gist.length < GIST.min || gist.length > GIST.max) say(`${where}.gist is ${gist.length} characters; a tile's gist is ${GIST.min}–${GIST.max}`);
      if (/[.!?]$/.test(gist)) say(`${where}.gist is a few words, not a sentence: drop the closing '${gist.slice(-1)}'`);
      if (/\d/.test(gist)) say(`${where}.gist holds a digit: a tile names the area, it does not count`);
      for (const problem of plainLanguageProblems(gist)) say(`${where}.gist says '${problem.match}': ${problem.instead}`);
      if (gists.has(gist.toLowerCase())) say(`${where}.gist repeats areas['${gists.get(gist.toLowerCase())}']`);
      gists.set(gist.toLowerCase(), topic);
    }
    if (entry.why !== null) problems.push(...sourcedProblems(entry.why, `${where}.why`, WHY, context));
    problems.push(...doFirstProblems(entry.doFirst ?? null, `${where}.doFirst`, context));
    if (entry.next !== null && entry.next !== undefined) {
      if (!known.topics.has(entry.next)) say(`${where}.next '${entry.next}' is not a TOPIC_LABELS key`);
      else if (entry.next === topic) say(`${where}.next is the area itself`);
      else if (!pairs.has(pairId(topic, entry.next))) {
        say(`${where}.next '${entry.next}' is not one of its connections: a next stop says how the two connect, so add the pair to connections first`);
      }
    }
  }
  return problems;
}

/** The docs pages the section needs read: every doFirst page (its fact
 * line is parsed, or its headings checked), and every source that names a
 * heading (so a renamed heading fails here, not only in the anchor check). */
function chapterDocPages(data) {
  const pages = new Set();
  const withHeading = (source) => {
    if (typeof source === 'string' && source.includes('#')) pages.add(source.split('#')[0]);
  };
  for (const topic of own(notes(data?.areas) ? data.areas : {})) {
    const entry = data.areas[topic];
    const first = entry?.doFirst;
    if (typeof first === 'string') pages.add(first);
    else if (notes(first) && typeof first.page === 'string') pages.add(first.page);
    withHeading(entry?.why?.source);
  }
  for (const id of own(notes(data?.connections) ? data.connections : {})) withHeading(data.connections[id]?.source);
  return [...pages].sort(byCodeUnit);
}

/**
 * The checked section as the projections read it (model.sections.areaChapters):
 *
 *   areas[topic]   {gist, why: {text, source, sourceTitle} | null, doFirst:
 *                  activity | null, next: topic | null}, where an activity is
 *                  {href, title, time, device, cost, account, status} read
 *                  from the page (time … status null for a heading activity)
 *   connections    {pairId: {a, b, text, source, sourceTitle}}
 *   byTopic[topic] [other] — that area's connections, in the order above
 */
function deriveAreaChapters(data, context) {
  const {model} = context;
  const titleOf = new Map((context.docPageLinks ?? []).map((page) => [page.permalink, page.title]));
  const headingText = (page, id) => (model.docHeadings[page] ?? []).find((heading) => heading.id === id)?.text ?? null;
  const activity = (value) => {
    if (value === null || value === undefined) return null;
    if (typeof value === 'string') {
      const facts = activityFacts(context.docSource(value));
      return {href: value, title: titleOf.get(value) ?? value, ...facts};
    }
    // A heading's facts are ours (`ours`), from what the section asks, and
    // a page's How we chose says so.
    return {
      href: `${value.page}#${value.section}`,
      title: headingText(value.page, value.section) ?? value.section,
      time: value.facts?.time ?? null,
      device: value.facts?.device ?? null,
      cost: value.facts?.cost ?? null,
      account: value.facts?.account ?? null,
      status: null,
      ...(value.facts ? {ours: true} : {}),
    };
  };
  // A source's page title, so a page can say where a sentence comes from.
  const sourceTitle = (source) => titleOf.get(String(source).split('#')[0]) ?? null;
  const connections = {};
  for (const id of own(data.connections).sort(byCodeUnit)) {
    const [a, b] = id.split('--');
    const {text, source} = data.connections[id];
    connections[id] = {a, b, text, source, sourceTitle: sourceTitle(source)};
  }
  const byTopic = {};
  for (const topic of model.topicKeys) {
    const mine = Object.values(connections).filter((pair) => pair.a === topic || pair.b === topic).map((pair) => (pair.a === topic ? pair.b : pair.a));
    // The model's neighbors first, in its order; then the authored extras.
    const neighbors = relationsOf(model, topic).map((relation) => relation.other).filter((other) => mine.includes(other));
    const extras = model.topicKeys.filter((other) => mine.includes(other) && !neighbors.includes(other));
    byTopic[topic] = [...neighbors, ...extras];
  }
  const areas = {};
  for (const topic of model.topicKeys) {
    const entry = data.areas[topic];
    areas[topic] = {
      gist: entry.gist,
      why: entry.why ? {text: entry.why.text, source: entry.why.source, sourceTitle: sourceTitle(entry.why.source)} : null,
      doFirst: activity(entry.doFirst),
      next: entry.next ?? null,
    };
  }
  return {areas, connections, byTopic};
}

/** The connection between two areas, or null: {a, b, text, source}. */
function connectionOf(chapters, a, b) {
  return chapters?.connections?.[pairId(a, b)] ?? null;
}

module.exports = {
  SECTION,
  SECTION_KEYS,
  AREA_KEYS,
  GIST,
  WHY,
  CONNECTION,
  pairId,
  joinedPairs,
  areaChaptersProblems,
  chapterDocPages,
  deriveAreaChapters,
  connectionOf,
};
