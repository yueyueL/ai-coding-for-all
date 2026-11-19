// THE FIELD (/explore) — the landing, a projection of the /explore model.
//
// The landing pairs progressive discovery with compact area cards, six
// practical ways in and the guides' explained connections. Area cards name
// only tools from the area's own start picks; courses and programs remain on
// the full guides. Connection sentences stay in the list below the cards,
// where they cannot cover an area's name.
//
// Zones and areas keep registry order. Tools keep the start picks' order;
// connections keep the zones' order. The component receives presentation
// data and canonical guide destinations, with no second taxonomy.
//
// PURE: the model in, JSON out; no disk, clock or locale.

'use strict';

const {startWithPicks, nameableAtBuild} = require('./explore-model.js');
const {plainLanguageProblems} = require('./explore-words.js');
const {activityFacts} = require('./explore-activities.js');

/** The section this view authors. */
const SECTION = 'doors';
const DOOR_KEYS = ['key', 'chip', 'heading', 'lead', 'links', 'activities', 'areas', 'shelves', 'people'];
const LINK_KEYS = ['to', 'text', 'note'];
/** How many start picks a tile names. */
const TILE_PICKS = 3;
/** How many connections "How the areas connect" shows before its "Show
 * all" tail: the rest are a tap away, and every guide lists its own. */
const CONNECTIONS_SHOWN = 6;
/** The zone tints the stylesheet defines (--hub-explore-hue-0 … 5). */
const ZONE_HUES = 6;
/** Pages outside /docs a door may link: the site's own maps and navigators
 * (src/pages), each a static route; scripts/explore-tests/outline.mjs holds
 * every one to a file that builds it. */
const SITE_PAGES = ['/landscape', '/learning', '/people', '/opportunity-navigator', '/language-navigator'];
const LIMITS = {doors: 8, chip: 36, heading: 60, lead: {min: 40, max: 180}, note: 140, links: 3, activities: 3, areas: 4, people: 4};
/** A door's key is its id on the page; it may not take one another part of
 * the page uses (an area's, a zone's, a section's). */
const DOOR_KEY = /^[a-z][a-z0-9-]{1,30}$/;
/** The page's own section ids, which no door key may take. */
const PAGE_IDS = ['start-from-where-you-are', 'the-field', 'how-the-areas-connect', 'how-this-page-is-made'];

const notes = (value) => value && typeof value === 'object' && !Array.isArray(value);
const own = (object) => Object.keys(object ?? {}).filter((key) => !key.startsWith('_'));

/** A line of reader text: trimmed, within `max`, no digits, plain words. */
function lineProblems(text, where, {min = 1, max, sentence = false}) {
  if (typeof text !== 'string' || text !== text.trim() || !text) return [`${where} must be one trimmed line of text`];
  const out = [];
  if (text.length < min || text.length > max) out.push(`${where} is ${text.length} characters; at most ${max}${min > 1 ? ` and at least ${min}` : ''}`);
  if (/\d/.test(text)) out.push(`${where} holds a digit: a door explains, the links count`);
  if (sentence && !/\.$/.test(text)) out.push(`${where} must end with a full stop`);
  for (const problem of plainLanguageProblems(text)) out.push(`${where} says '${problem.match}': ${problem.instead}`);
  return out;
}

/** Every problem with data/explore/sections/doors.json; [] when clean. */
function doorsProblems(data, context) {
  const problems = [];
  const say = (message) => problems.push(message);
  if (!notes(data)) return ['doors must be an object: {doors: [door]}'];
  for (const key of own(data)) if (key !== 'doors') say(`unknown key '${key}': the section reads only 'doors'`);
  const doors = data.doors;
  if (!Array.isArray(doors) || doors.length === 0) return [...problems, 'doors must be a list of at least one door'];
  if (doors.length > LIMITS.doors) say(`${doors.length} doors: the page has room for ${LIMITS.doors} at most`);
  const {model, known} = context;
  const zoneIds = new Set(model.zones.map((zone) => `zone-${zone.key}`));
  const seen = new Set();
  doors.forEach((door, index) => {
    const where = `doors[${index}]${door?.key ? ` ('${door.key}')` : ''}`;
    if (!notes(door)) {
      say(`${where} must be an object`);
      return;
    }
    for (const key of own(door)) if (!DOOR_KEYS.includes(key)) say(`${where} has an unknown key '${key}'`);
    if (typeof door.key !== 'string' || !DOOR_KEY.test(door.key)) say(`${where}.key must be a lower-case id`);
    else {
      if (seen.has(door.key)) say(`${where}.key is used twice`);
      seen.add(door.key);
      if (known.topics.has(door.key) || zoneIds.has(door.key) || PAGE_IDS.includes(door.key)) say(`${where}.key '${door.key}' is an id another part of the page uses`);
    }
    problems.push(...lineProblems(door.chip, `${where}.chip`, {max: LIMITS.chip}));
    problems.push(...lineProblems(door.heading, `${where}.heading`, {max: LIMITS.heading}));
    problems.push(...lineProblems(door.lead, `${where}.lead`, {...LIMITS.lead, sentence: true}));
    const links = door.links;
    if (!Array.isArray(links) || links.length === 0 || links.length > LIMITS.links) say(`${where}.links must list 1–${LIMITS.links} pages`);
    for (const [at, link] of (Array.isArray(links) ? links : []).entries()) {
      const spot = `${where}.links[${at}]`;
      if (!notes(link)) {
        say(`${spot} must be {to, text?, note?}`);
        continue;
      }
      for (const key of own(link)) if (!LINK_KEYS.includes(key)) say(`${spot} has an unknown key '${key}'`);
      const isDoc = known.docPages.has(link.to);
      if (!isDoc && !SITE_PAGES.includes(link.to)) say(`${spot}.to '${link.to}' is neither a docs page nor one of ${SITE_PAGES.join(', ')}`);
      if (!isDoc && link.text === undefined) say(`${spot} links '${link.to}', which has no docs title: give it a 'text'`);
      if (link.text !== undefined) problems.push(...lineProblems(link.text, `${spot}.text`, {max: LIMITS.heading}));
      if (link.note !== undefined) problems.push(...lineProblems(link.note, `${spot}.note`, {max: LIMITS.note, sentence: true}));
    }
    const activities = door.activities ?? [];
    if (!Array.isArray(activities) || activities.length > LIMITS.activities) say(`${where}.activities must list at most ${LIMITS.activities} pages`);
    for (const page of Array.isArray(activities) ? activities : []) {
      if (!known.docPages.has(page)) say(`${where}.activities names '${page}', which is not a docs page`);
      else if (context.docSource(page) === null) say(`${where}.activities names '${page}', which was not read: the view's docPages must list it`);
      else if (!activityFacts(context.docSource(page))) say(`${where}.activities names '${page}', which states no time in its own fact line`);
    }
    const areas = door.areas ?? [];
    if (!Array.isArray(areas) || areas.length > LIMITS.areas) say(`${where}.areas must list at most ${LIMITS.areas} areas`);
    for (const topic of Array.isArray(areas) ? areas : []) if (!known.topics.has(topic)) say(`${where}.areas names '${topic}', which is not a TOPIC_LABELS key`);
    if (door.shelves !== undefined && !known.pillars.has(door.shelves)) say(`${where}.shelves must name a pillar whose shelves the door lists, got ${JSON.stringify(door.shelves)}`);
    const people = door.people ?? [];
    if (!Array.isArray(people) || people.length > LIMITS.people) say(`${where}.people must list at most ${LIMITS.people} areas`);
    for (const topic of Array.isArray(people) ? people : []) {
      if (!known.topics.has(topic)) say(`${where}.people names '${topic}', which is not a TOPIC_LABELS key`);
      else if ((model.topics[topic]?.people?.picks ?? []).length === 0) say(`${where}.people names '${topic}', where no one is named with a reason`);
    }
  });
  return problems;
}

/** The pages the doors need read: their activities' fact lines. */
function doorDocPages(data) {
  const pages = new Set();
  for (const door of Array.isArray(data?.doors) ? data.doors : []) for (const page of door?.activities ?? []) pages.add(page);
  return [...pages].sort();
}

/** The checked section with every page it names resolved, as the projection
 * reads it (model.sections.doors): each link's text (its docs title unless
 * the door gives one) and each activity's title and own facts. */
function deriveDoors(data, context) {
  const titleOf = new Map((context.docPageLinks ?? []).map((page) => [page.permalink, page.title]));
  return {
    doors: data.doors.map((door) => ({
      key: door.key,
      chip: door.chip,
      heading: door.heading,
      lead: door.lead,
      links: door.links.map((link) => ({href: link.to, text: link.text ?? titleOf.get(link.to) ?? link.to, note: link.note ?? null})),
      activities: (door.activities ?? []).map((page) => ({href: page, title: titleOf.get(page) ?? page, ...activityFacts(context.docSource(page))})),
      areas: [...(door.areas ?? [])],
      shelves: door.shelves ?? null,
      people: [...(door.people ?? [])],
    })),
  };
}

/**
 * The landing's module.
 *
 * @param model        buildExploreModel()
 * @param exploreLinks resolveExploreLinks() for this build (read only to say
 *                     whether the security board is built here)
 * @param sections     model.sections: doors (this view's) and areaChapters
 *                     (the guides view's; without it the cards use each
 *                     area's full meaning)
 */
function projectOutline(model, exploreLinks = null, sections = model.sections ?? {}) {
  const chapters = sections?.areaChapters ?? null;
  const doorsSection = sections?.[SECTION] ?? null;
  const rowById = new Map(model.rows.map((row) => [row.id, row]));

  // --- areas ---------------------------------------------------------------
  const areas = {};
  for (const key of model.topicKeys) {
    const topic = model.topics[key];
    // Tools only, in the guide's start-pick order. Scan the complete pick
    // list before taking three, so a course does not consume a tool's slot.
    const picks = startWithPicks(model, key, topic.start.rowIds.length).rowIds
      .map((id) => rowById.get(id))
      .filter((row) => row && row.pillar === 'tools' && nameableAtBuild(model, row))
      .slice(0, TILE_PICKS)
      .map((row) => ({id: row.id, name: row.name}));
    areas[key] = {
      // A few words on what the area is (the chapter's gist); the area's
      // full sentence only when this build has no chapters to take it from.
      gist: chapters?.areas?.[key]?.gist ?? topic.meaning?.text ?? null,
      picks,
    };
  }

  // --- connections, each pair once, in zone order ---------------------------
  const place = new Map(model.zones.flatMap((zone) => zone.topics).map((key, index) => [key, index]));
  const connections = Object.values(chapters?.connections ?? {})
    .map((pair) => (place.get(pair.a) <= place.get(pair.b) ? pair : {...pair, a: pair.b, b: pair.a}))
    .sort((x, y) => place.get(x.a) - place.get(y.a) || place.get(x.b) - place.get(y.b))
    .map(({a, b, text, source}) => ({a, b, text, source}));

  // --- doors ----------------------------------------------------------------
  const doors = (doorsSection?.doors ?? []).map((door) => {
    const {shelves, people, ...out} = door;
    if (shelves) {
      // Every shelf of the pillar, each its heading on its own page: a
      // static anchor that works without JavaScript. No count beside it;
      // the one number is the link to all of them, the Landscape's own.
      out.shelves = model.shelves
        .filter((shelf) => shelf.pillar === shelves && shelf.sectionPage)
        .map((shelf) => ({key: shelf.key, label: shelf.label ?? shelf.key, href: `${shelf.sectionPage}#shelf-${shelf.key}`}));
      out.all = {href: `/landscape#${shelves}`, count: model.rows.filter((row) => row.pillar === shelves).length};
    }
    if (people.length > 0) {
      // The first person each listed area names with a reason, once each.
      const named = new Set();
      out.people = [];
      for (const topic of people) {
        const pick = model.topics[topic].people.picks.find((person) => !named.has(person.id));
        if (!pick) continue;
        named.add(pick.id);
        out.people.push({id: pick.id, name: pick.name, href: pick.href, avatar: pick.avatar, platform: pick.platform, topic});
      }
      out.all = {href: '/people', count: model.people.total};
    }
    return out;
  });

  // --- which other /explore pages this build holds ---------------------------
  // The security board, when this build holds it: exploreLinks falls back to
  // another page for a view that is not built (resolveExploreLinks).
  let board = false;
  if (exploreLinks) {
    const fallback = model.security.topic ? exploreLinks.area[model.security.topic] : exploreLinks.outline;
    board = Boolean(exploreLinks.security && exploreLinks.security !== fallback && exploreLinks.security !== exploreLinks.outline);
  }

  return {
    // `span`: how many tiles wide the zone is (the grid sets a zone of four
    // beside a zone of two on a wide screen); `hue`: its place in the
    // registry, which picks its tint (--hub-explore-hue-<n>-*). Both
    // presentation, decided here so the component computes nothing.
    zones: model.zones.map((zone, index) => ({key: zone.key, label: zone.label, areas: [...zone.topics], span: zone.topics.length, hue: index % ZONE_HUES})),
    areas,
    connections: {shown: connections.slice(0, CONNECTIONS_SHOWN), more: connections.slice(CONNECTIONS_SHOWN), total: connections.length},
    doors,
    board,
    // The zone that holds the security area, where the board's one line sits.
    securityZone: model.zones.find((zone) => zone.topics.includes(model.security.topic))?.key ?? null,
  };
}

module.exports = {
  SECTION,
  DOOR_KEYS,
  LINK_KEYS,
  TILE_PICKS,
  CONNECTIONS_SHOWN,
  ZONE_HUES,
  SITE_PAGES,
  LIMITS,
  PAGE_IDS,
  doorsProblems,
  doorDocPages,
  deriveDoors,
  projectOutline,
};
