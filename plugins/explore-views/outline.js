// /explore combines progressive discovery with the existing field guides.
// Since 2026-10-26 the areas are a drawn map (src/components/ExploreField):
// `field` is its build-time geometry (_field.js), and each area carries its
// own sentence and first activity for the map's panel. Since 2026-10-27 the
// word cloud comes first and the two are joined by one relation, where the
// site's own records and editors place a word (_words.js): each placed word
// carries its places, each area the cloud words placed in it
// (joinCloudAndMap).
// Both are projections of the same model and source content: no catalogue or
// hand-authored journey is added. The outline retains its guide anchors,
// situation doors and explained connections; discovery adds scoped words,
// specific-entry details and cross-topic links.

const {projectOutline, doorsProblems, deriveDoors, doorDocPages, SECTION} = require('../lib/explore-outline.js');
const {discoveryOf, discoveryIndex} = require('../lib/explore-discovery-input.js');
const {EXPLORE_DETAIL_BUCKETS} = require('../lib/explore-detail-buckets.js');
const {fieldGeometry} = require('./_field.js');
const {WAYS, normalise, placedAreas} = require('./_words.js');
const {projectAreaGuide} = require('../lib/explore-guides.js');
const {nameableAtBuild} = require('../lib/explore-model.js');
const {needsComputer} = require('../lib/explore-activities.js');

/** How many of an area's cloud words its dossier names; the rest are one
 * click away in the cloud, around the area's own word. At most AREA_TOOLS of
 * them are tools (the dossier names its "Tools to try" already). */
const AREA_WORDS = 6;
const AREA_TOOLS = 2;

// The discovery graph comes from discoveryOf (explore-discovery-input.js),
// once per model: the index the route ships, the cards the owner's word list
// relates (placeEvidence), and, read by plugins/explore-pages.js, the
// homepage's start words. Since craft round 1 the map reads no panel here.

/** The cloud's own words in the cloud's order: the opening words, each
 * tab's starting words, then More words. */
function cloudWords(discovery) {
  return [...new Set([...discovery.featured, ...discovery.starters.tool, ...discovery.starters.idea, ...discovery.starters.goal, ...discovery.more])];
}

/** A site path without its hash or a trailing slash. */
const pagePath = (href) => (typeof href === 'string' && href ? href.split('#')[0].replace(/(.)\/$/, '$1') : null);

/**
 * What the site already says about where pages, terms and people belong
 * (2026-10-27, craft round 1). Every list here is authored or a record:
 * nothing is counted or inferred. See _words.js for what each way means.
 */
function placeEvidence(model, discovery, input, exploreLinks) {
  const keys = new Set(model.topicKeys);
  const push = (map, from, key) => {
    if (!from || !keys.has(key)) return;
    if (!map.has(from)) map.set(from, []);
    if (!map.get(from).includes(key)) map.get(from).push(key);
  };
  const areaTerm = new Map();
  const keyWord = new Map();
  const guidePage = new Map();
  const guides = model.sections?.areaGuides ?? {};
  const chapters = model.sections?.areaChapters?.areas ?? {};
  for (const key of model.topicKeys) {
    const topic = model.topics[key];
    push(areaTerm, topic.areaTerm, key);
    for (const term of guides.keyTerms?.[key] ?? []) push(keyWord, typeof term === 'string' ? term : term?.anchor, key);
    // The guide's "Hub page" (TOPIC_ROUTES), its first activity, the page its
    // one line cites, and the page that tells its kinds of tool apart.
    const chapter = chapters[key];
    const parts = guides.partsGuide?.[key];
    for (const href of [topic.route, chapter?.doFirst?.href, chapter?.why?.source, parts?.page ?? parts?.href]) push(guidePage, pagePath(href), key);
  }
  // The security board belongs to the security area's guide.
  if (model.security?.topic) push(guidePage, pagePath(exploreLinks.security ?? '/explore/security'), model.security.topic);
  // The owner's own word list, either way round: a word related to an area's
  // word ("Build a website" → Web development), or an area's word related to
  // it (AI agents → Coding agents).
  const curated = new Map();
  for (const node of Object.values(discovery.nodes)) {
    for (const other of node.card?.curated ?? []) {
      if (typeof other !== 'string') continue;
      if (other.startsWith('topic:')) push(curated, node.id, other.slice(6));
      if (node.id.startsWith('topic:')) push(curated, other, node.id.slice(6));
    }
  }
  const personTopics = new Map((input.people ?? []).map((person) => [`person:${person.id}`, (person.topics ?? []).filter((key) => keys.has(key))]));
  return {keys, rowById: new Map(model.rows.map((row) => [row.id, row])), areaTerm, keyWord, guidePage, curated, personTopics};
}

/** Where one word sits, by the evidence above (each area once, strongest way). */
function placesOf(id, node, evidence) {
  const places = {part: [], guide: [], also: [], related: []};
  if (id.startsWith('topic:')) {
    places.part.push(id.slice(6));
    return normalise(places);
  }
  if (id.startsWith('entry:')) {
    // A catalogue entry: its own topics, as its tool page's About rail.
    const topics = (evidence.rowById.get(id.slice(6))?.topics ?? []).filter((key) => evidence.keys.has(key));
    places.part.push(...topics.slice(0, 1));
    places.also.push(...topics.slice(1));
    return normalise(places);
  }
  if (id.startsWith('term:')) {
    places.part.push(...(evidence.areaTerm.get(id.slice(5)) ?? []));
    places.guide.push(...(evidence.keyWord.get(id.slice(5)) ?? []));
  }
  if (id.startsWith('doc:')) places.guide.push(...(evidence.guidePage.get(pagePath(id.slice(4))) ?? []));
  places.related.push(...(evidence.personTopics.get(id) ?? []), ...(evidence.curated.get(id) ?? []));
  // A glossary term nothing above places keeps the one area its card names.
  if (id.startsWith('term:') && WAYS.every((way) => places[way].length === 0) && evidence.keys.has(node.topic)) places.related.push(node.topic);
  return normalise(places);
}

/** A word's places as the index ships them: only the ways that hold an area. */
const shipped = (places) => Object.fromEntries(WAYS.filter((way) => places[way].length > 0).map((way) => [way, places[way]]));

/**
 * Where the cloud and the map meet (2026-10-27; its evidence refined in craft
 * round 1). Placed words carry their places in the index (`areas`, see
 * _words.js): every cloud word and area, every glossary term, page, list and
 * person the evidence places, and every tool with a tool page of its own (so
 * Explore and that page name the same areas). Any other catalogue entry
 * shows the "Part of" area its panel names, its first topic, in the browser.
 *
 * Each area carries the cloud words placed in it (`words`, the area's own
 * word left out, as it is the area), so its dossier can offer them, and
 * `cloud`, its own word, which opens the area in the cloud ringed by its
 * tools, ideas and learning.
 */
function joinCloudAndMap(index, discovery, evidence, topicKeys) {
  const cloud = new Set(cloudWords(index));
  for (const [id, node] of Object.entries(index.nodes)) {
    const own = discovery.nodes[id] ?? {};
    const toolPage = id.startsWith('entry:') && node.kind === 'tool' && typeof node.href === 'string' && node.href.startsWith('/docs/tools/') && !node.href.includes('#');
    if (id.startsWith('entry:') && !cloud.has(id) && !toolPage) continue;
    if (!/^(entry|topic|term|doc|shelf|route|group|pillar|person):/.test(id)) continue;
    const places = placesOf(id, own, evidence);
    if (placedAreas(places).length > 0) node.areas = shipped(places);
  }
  const words = [...cloud].filter((id) => index.nodes[id]);
  return Object.fromEntries(
    topicKeys.map((key) => [
      key,
      {
        words: words
          .filter((id) => id !== `topic:${key}` && placedAreas(index.nodes[id].areas).includes(key))
          .map((id) => {
            const node = index.nodes[id];
            return {id, label: node.label, kind: node.wordKind, href: node.href ?? null};
          }),
        cloud: index.nodes[`topic:${key}`] ? `topic:${key}` : null,
      },
    ]),
  );
}

/**
 * An area's words as its dossier offers them (craft round 1): never a tool it
 * already names under "Tools to try", then at most two tools, and ideas and
 * goals sharing the rest (each takes half, and what one cannot fill the other
 * may), six in all; shown tools, then ideas, then goals, each in the cloud's
 * order. A long run of tools no longer hides an area's own ideas and goals.
 */
function dossierWords(join, picks) {
  const named = new Set(picks.map((pick) => `entry:${pick.id}`));
  const open = join.words.filter((word) => !named.has(word.id));
  const ofKind = (kind) => open.filter((word) => word.kind === kind);
  const tools = ofKind('tool').slice(0, AREA_TOOLS);
  const ideas = ofKind('idea');
  const goals = ofKind('goal');
  const others = open.filter((word) => !['tool', 'idea', 'goal'].includes(word.kind));
  const room = AREA_WORDS - tools.length;
  const ideaShare = Math.min(ideas.length, Math.max(Math.ceil(room / 2), room - goals.length));
  const goalShare = Math.min(goals.length, room - ideaShare);
  const chosen = [...tools, ...ideas.slice(0, ideaShare), ...goals.slice(0, goalShare)];
  return {words: [...chosen, ...others.slice(0, AREA_WORDS - chosen.length)], cloud: join.cloud};
}

/**
 * "How the areas connect" shows its first few pairs before "Show all". In
 * zone order those were six pairs that all began "Coding with AI and…"
 * (EXP-2), so the reader met one area six times. Spread them: each next pair
 * is the first, in zone order, that names no area the pairs since the last
 * reset have named; when none is left, start a new round. Every pair stays,
 * once; only the order changes, and the shown/more split keeps its size.
 */
function spreadConnections({shown, more, total}) {
  const rest = [...shown, ...more];
  const spread = [];
  let named = new Set();
  while (rest.length > 0) {
    let index = rest.findIndex((pair) => !named.has(pair.a) && !named.has(pair.b));
    if (index < 0) {
      named = new Set();
      index = 0;
    }
    const [pair] = rest.splice(index, 1);
    named.add(pair.a).add(pair.b);
    spread.push(pair);
  }
  return {shown: spread.slice(0, shown.length), more: spread.slice(shown.length), total};
}

/** Every row a guide names where a reader sees it at once: its "How it
 * works" stages and its first tool groups (not the jobs behind "Show all"). */
function rowsGuideShows(guide) {
  const seen = new Set();
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      if (typeof value.id === 'string' && typeof value.href === 'string' && typeof value.name === 'string') seen.add(value.id);
      Object.values(value).forEach(walk);
    }
  };
  walk(guide.pipeline);
  walk(guide.tools?.shown);
  return seen;
}

/**
 * What the map's panel says about one area, beside what its card said: the
 * area's own sentence (the guide's first line) and the one activity its guide
 * puts first, with the time its page states. Both from the sections the
 * guides read (areaMeanings, areaChapters), so the panel and the guide agree.
 *
 * Its "Tools to try" follow the guide's own newcomer order (2026-11-11):
 * from each kind of tool the guide shows in full, in its order, the first
 * named tool that is one of the area's start picks or a Featured entry
 * placed in the area, up to three — so AI agents names Claude Code where it
 * named Jules, OpenHands and Basic Memory. Where the guide's kinds name none,
 * the area's start picks (tools only, in pick order) that its guide shows,
 * then the card's picks. Each keeps the link the guide gives it, so the panel
 * never names a tool the guide does not (2026-10-26: the card's picks named
 * LlamaIndex and MCP Inspector, which their guides do not show).
 */
function dossierOf(model, key, area, exploreLinks) {
  const chapter = model.sections?.areaChapters?.areas?.[key] ?? null;
  const first = chapter?.doFirst ?? null;
  const rowById = new Map(model.rows.map((row) => [row.id, row]));
  let shown = null;
  let leading = [];
  try {
    const guide = projectAreaGuide(model, key, model.sections, exploreLinks);
    shown = rowsGuideShows(guide);
    const starts = new Set(model.topics[key].start.rowIds);
    const leads = (row) => row && row.pillar === 'tools' && nameableAtBuild(model, row) && (starts.has(row.id) || (row.landmark && (row.topics ?? []).includes(key)));
    leading = (guide.tools?.shown ?? [])
      .map((group) => (group.examples ?? []).map((example) => rowById.get(example.id)).find(leads))
      .filter(Boolean)
      .slice(0, 3);
  } catch {
    shown = null;
  }
  const visible = leading.length > 0 ? leading : shown
    ? model.topics[key].start.rowIds
        .map((id) => rowById.get(id))
        .filter((row) => row && row.pillar === 'tools' && nameableAtBuild(model, row) && shown.has(row.id))
        .slice(0, area.picks.length || 3)
    : [];
  const picks = (visible.length > 0 ? visible : area.picks.map((pick) => rowById.get(pick.id) ?? pick)).map((row) => ({
    id: row.id,
    name: row.name,
    href: row.href ?? null,
  }));
  return {
    picks,
    meaning: model.topics[key]?.meaning?.text ?? null,
    // "45–75 minutes" alone did not tell a phone reader that the first task
    // needs a computer (review 2026-11-19). One flag, where the page's own
    // device line names a computer and no phone route: the module is within
    // a few hundred bytes of its budget, and the line itself is on the page.
    doFirst: first ? {href: first.href, title: first.title, time: first.time ?? null, ...(needsComputer(first.device) ? {computer: true} : {})} : null,
  };
}

function projectLanding(model, exploreLinks, joined = {}) {
  const outline = projectOutline(model, exploreLinks, model.sections);
  const connections = spreadConnections(outline.connections);
  // The map's one "begin here" cue: the areas the first door (the page's
  // first way in, "I have never written code" today) suggests, marked on the
  // map with that door's own words. Authored (doors.json), not ranked.
  const door = outline.doors.find((d) => (d.areas ?? []).length > 0);
  const begin = door ? {door: door.key, chip: door.chip, areas: [...door.areas]} : null;
  const areas = Object.fromEntries(
    Object.entries(outline.areas).map(([key, area]) => {
      const dossier = dossierOf(model, key, area, exploreLinks);
      return [key, {...area, ...dossier, ...dossierWords(joined[key] ?? {words: [], cloud: null}, dossier.picks)}];
    }),
  );
  return {
    ...outline,
    areas,
    // The heading's "All N areas", from the field the page draws.
    areaCount: Object.keys(outline.areas).length,
    begin,
    connections,
    // Where each area sits on the stage's map and how each connection is
    // drawn (_field.js, the compact layout: two columns, every number a share
    // of the map's box, so one drawing fits every pane and the card's
    // thumbnail; the begin mark takes room from its areas' names). The wide
    // layout is the guides' locator's alone.
    field: fieldGeometry(outline.zones, [...connections.shown, ...connections.more], undefined, begin?.areas ?? []).compact,
  };
}

module.exports = {
  id: 'outline',
  component: '@site/src/components/ExploreOutline',
  routes: [{path: '/explore', module: 'explore-outline.json', link: 'outline'}],
  project: (model, {exploreLinks, input = {}}) => {
    // The route ships the index; each node's panel loads from
    // plugins/explore-details.js, projected with the same options.
    const discovery = discoveryOf(model, input, exploreLinks);
    const index = discoveryIndex(discovery, {buckets: EXPLORE_DETAIL_BUCKETS, landscape: input.landscape});
    const joined = joinCloudAndMap(index, discovery, placeEvidence(model, discovery, input, exploreLinks), model.topicKeys);
    return {...projectLanding(model, exploreLinks, joined), discovery: index};
  },
  // Discovery starts with the ordered YAML word list and unfolds a compact graph
  // with data-backed word cards. Full inventories and deferred evidence stay
  // on existing catalogue pages. Keep the combined outline and graph within
  // the existing budget; area guides link here without shipping it again.
  //
  // 210 -> 150 on 2026-10-22: the route now ships the discovery index only
  // (every node's name, kind, link and one line); each node's panel loads from
  // a detail bucket (plugins/explore-details.js). The module fell from 207.2 to
  // 129.1 KiB gzip while the graph grew from 1,335 to 1,541 nodes (every
  // reviewed organization member is now on it). The ceiling keeps that gain.
  //
  // 150 -> 160 on 2026-10-23 (integration/2026-10-22): with every branch
  // merged, the module measured 148.4 KiB gzip at 1,725 nodes. Organizations
  // now list all their reviewed members (worktree-pages: 315 -> 459 maker
  // links) and the learning pass added 93 rows (it had raised the old
  // single-module budget to 220 for them). Still well under the 207 KiB the
  // route shipped before the split.
  //
  // 2026-10-26 (the field map): the map's geometry (both layouts, ~3 KiB
  // gzip) and each area's sentence and first activity for its dossier (~1
  // KiB) took the module from 148.5 to 152.1 KiB; the ceiling holds.
  //
  // 2026-10-27 (the words and the map as one): each cloud word's areas and
  // each area's words for its dossier (~2 KiB) took it from 152.3 to 154.4
  // KiB; the ceiling holds.
  //
  // 160 -> 165 on 2026-11-11 (whole-site round). Two changes grew it. The
  // round's content (353 applied requests, with new rows) took the module
  // from 160.0 to 161.5 KiB: one index line per node. The Explore stage (one
  // stage, one selection) gave each cloud word the words the word file
  // relates to it (`near`), so pointing at a word keeps its neighbours
  // bright, while its compact map replaced the wide and tall layouts the
  // module shipped (only the guides' locator draws those now). Merged, the
  // module measured 162.4 KiB. Still well under the 207 KiB the route
  // shipped before the split.
  //
  // 165 -> 170 on 2026-11-28 (pre-launch round). The round's content (about
  // 200 applied requests, among them about 45 new rows: tools, AI-assisted
  // development courses and opportunities) took the module to 165.7 KiB
  // gzip, one index line per new node; no code change grew it. 170 leaves
  // room for about twenty more rows before the next review of this budget,
  // still well under the 207 KiB the route shipped before the split.
  maxGzipKiB: 170,
  sitemap: {
    since: '2026-09-29',
    routes: 1,
    reason:
      'The shared discovery space: connected topics, concepts, named tools, learning and opportunities unfold from existing Hub relationships, alongside the complete area guides and six practical ways in. No additional routes are created for discovery nodes.',
  },
  // The one /explore door in the footer (2026-09-29): every other explore page
  // is reached from here — the area guides from their tiles, the security
  // board from the Trust zone.
  footer: {label: 'Explore the field', to: '/explore'},
  e2e: [{path: '/explore', name: 'the field', minChars: 2500}],
  // The doors (data/explore/sections/doors.json): this view's own section
  // since 2026-10-17, when it replaced the map's layout file.
  registry: {
    section: SECTION,
    check: doorsProblems,
    derive: deriveDoors,
  },
  // The activities the doors name: their fact lines are read at build.
  docPages: (data) => doorDocPages(data),
};
