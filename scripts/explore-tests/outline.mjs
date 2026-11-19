// /explore checks: source-backed doors and activity facts, the field map
// (every area placed, every authored connection drawn once, nothing behind a
// column of labels, deterministic), each area's dossier from its guide's own
// words, readable explained connections (in the list, and under each of its
// two areas), stable guide and fragment links and sentence case. The component renders the projection; browser checks cover
// responsive layout, lighting and focus behavior.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';

export default async function outlineChecks({check, assert, model, input, explore, explorePages, root, view, modules, useBuild}) {
  const require = createRequire(import.meta.url);
  const outline = require('../../plugins/lib/explore-outline.js');
  const chaptersLib = require('../../plugins/lib/explore-chapters.js');
  const activities = require('../../plugins/lib/explore-activities.js');
  const words = require('../../plugins/lib/explore-words.js');

  const moduleName = view.routes[0].module;
  const text = modules[moduleName];
  const data = JSON.parse(text);
  const gzip = zlib.gzipSync(text, {level: 9}).length;
  const doorsSection = input.viewSections.doors;
  const chapters = input.viewSections.areaChapters;
  const titleOf = new Map(input.docPageLinks.map((page) => [page.permalink, page.title]));
  const docSource = (permalink) => input.docSources[permalink] ?? null;
  const context = {...explore.sectionContext(model, input.vocab, {docPageLinks: input.docPageLinks, docSource}), model};
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const order = model.zones.flatMap((zone) => zone.topics);
  const rowById = new Map(model.rows.map((row) => [row.id, row]));

  // --- the doors -------------------------------------------------------------
  check('doors checker: passes the real section and names every problem, one change at a time', () => {
    assert.deepEqual(outline.doorsProblems(doorsSection, context), []);
    const broken = (change) => {
      const next = clone(doorsSection);
      change(next.doors);
      return outline.doorsProblems(next, context).join('\n');
    };
    const [zone] = model.zones;
    const cases = [
      [(doors) => (doors[0].color = 'blue'), "has an unknown key 'color'"],
      [(doors) => (doors[0].key = 'ai-agents'), "is an id another part of the page uses"],
      [(doors) => (doors[0].key = `zone-${zone.key}`), 'is an id another part of the page uses'],
      [(doors) => (doors[0].key = 'how-this-page-is-made'), 'is an id another part of the page uses'],
      [(doors) => (doors[1].key = doors[0].key), 'is used twice'],
      [(doors) => (doors[0].key = 'Not An Id'), 'must be a lower-case id'],
      [(doors) => (doors[0].chip = 'I have 1 hour'), 'holds a digit'],
      [(doors) => (doors[0].heading = 'x'.repeat(outline.LIMITS.heading + 1)), `at most ${outline.LIMITS.heading}`],
      [(doors) => (doors[0].lead = 'A lead long enough to pass the floor but with no full stop'), 'must end with a full stop'],
      [(doors) => (doors[0].lead = 'It is twice what chance would give, so a door may not say it.'), "says 'chance'"],
      [(doors) => (doors[0].links = []), 'must list 1–'],
      [(doors) => (doors[0].links[0].to = 'https://example.com'), 'is neither a docs page nor one of'],
      [(doors) => (doors[0].links[0] = {to: '/people'}), "which has no docs title: give it a 'text'"],
      [(doors) => (doors[0].links[0].note = 'A note with no full stop at its end'), 'must end with a full stop'],
      [(doors) => (doors[0].activities = ['/docs/no-such-page']), "'/docs/no-such-page', which is not a docs page"],
      [(doors) => (doors[0].areas = ['no-such-area']), "'no-such-area', which is not a TOPIC_LABELS key"],
      [(doors) => (doors[0].shelves = 'gadgets'), 'must name a pillar'],
      [(doors) => (doors[0].people = [model.topicKeys.find((key) => model.topics[key].people.picks.length === 0)]), 'where no one is named with a reason'],
    ];
    for (const [change, needle] of cases) assert.ok(broken(change).includes(needle), `missing: ${needle}\n${broken(change)}`);
    // Deliberately mask a known source: coverage changes elsewhere must not
    // turn this unread-source fixture into a no-fact-line fixture.
    const unreadPage = '/docs/start-here/glossary';
    assert.ok(context.known.docPages.has(unreadPage));
    const unread = clone(doorsSection);
    unread.doors[0].activities = [unreadPage];
    const unreadProblems = outline.doorsProblems(unread, {
      ...context,
      docSource: (permalink) => permalink === unreadPage ? null : docSource(permalink),
    });
    assert.ok(unreadProblems.some((problem) => problem.includes('which was not read')), 'a known page with a masked source must be rejected');
    // An activity that is read but states no time.
    const read = Object.keys(input.docSources).find((permalink) => input.docPageLinks.some((page) => page.permalink === permalink) && !activities.activityFacts(docSource(permalink)));
    assert.ok(read, 'some page the views read states no time');
    assert.ok(broken((doors) => (doors[0].activities = [read])).includes('states no time in its own fact line'));
  });
  check("doors: each link says its page's own title unless the door names it; each activity's facts are its page's own line; the opportunities door keeps the old landing's #ways-in", () => {
    assert.deepEqual(data.doors.map((door) => door.key), doorsSection.doors.map((door) => door.key));
    assert.ok(data.doors.some((door) => door.key === 'ways-in'), "the old landing's address for opportunities still lands");
    for (const [index, door] of data.doors.entries()) {
      const authored = doorsSection.doors[index];
      for (const [at, link] of door.links.entries()) {
        const source = authored.links[at];
        assert.equal(link.href, source.to);
        assert.equal(link.text, source.text ?? titleOf.get(source.to), `${door.key}: ${source.to}`);
      }
      for (const [at, activity] of door.activities.entries()) {
        const page = authored.activities[at];
        assert.deepEqual(activity, {href: page, title: titleOf.get(page), ...activities.activityFacts(docSource(page))}, `${door.key}: ${page} says what it asks of a reader in its own words`);
      }
      for (const field of ['chip', 'heading', 'lead']) assert.doesNotMatch(door[field], /\d/, `${door.key}.${field}: a door explains, the links count`);
      for (const link of door.links) if (link.note) assert.doesNotMatch(link.note, /\d/, `${door.key}: ${link.href}`);
    }
    const hour = data.doors.find((door) => door.key === 'one-hour');
    assert.ok(hour && hour.activities.length >= 2 && hour.activities.every((activity) => activity.time), 'the hour door offers activities that state their time');
    assert.ok(hour.links.some((link) => link.href === '/docs/learn/collections/hands-on-activities'), 'and the hands-on activities page');
  });
  check('doors: the opportunities door lists every opportunity shelf by its heading on its own page; the people door, the first person each area names with a reason; each door\'s one number is its destination\'s count', () => {
    const ways = data.doors.find((door) => door.key === 'ways-in');
    const shelves = model.shelves.filter((shelf) => shelf.pillar === 'opportunities' && shelf.sectionPage);
    assert.deepEqual(ways.shelves.map((shelf) => shelf.key), shelves.map((shelf) => shelf.key), 'every opportunity shelf, in shelf order');
    for (const shelf of ways.shelves) assert.equal(shelf.href, `${shelves.find((s) => s.key === shelf.key).sectionPage}#shelf-${shelf.key}`);
    assert.deepEqual(ways.all, {href: '/landscape#opportunities', count: model.rows.filter((row) => row.pillar === 'opportunities').length});
    assert.ok(ways.links.some((link) => link.href === '/opportunity-navigator'), 'the Opportunity Navigator, first in its door');
    const people = data.doors.find((door) => door.key === 'people');
    const seen = new Set();
    for (const person of people.people) {
      const pick = model.topics[person.topic].people.picks.find((candidate) => !seen.has(candidate.id));
      seen.add(pick.id);
      assert.deepEqual({id: person.id, avatar: person.avatar, platform: person.platform}, {id: pick.id, avatar: pick.avatar, platform: pick.platform}, `${person.topic}: its first person named with a reason`);
      if (person.avatar) assert.ok(fs.existsSync(path.join(root, 'static', person.avatar.replace(/^\//, ''))), `${person.avatar} is a file the site serves`);
    }
    assert.equal(new Set(people.people.map((person) => person.id)).size, people.people.length, 'each person once');
    assert.deepEqual(people.all, {href: '/people', count: model.people.total});
    for (const door of data.doors) assert.ok(!door.all || [ways, people].includes(door), `${door.key}: a number only beside a link to all of something`);
  });

  // --- zones and tiles -------------------------------------------------------
  check("zones: the registry's zones in order, each area once; a card's gist is its chapter's, with up to three actual tools from its start picks", () => {
    assert.deepEqual(data.zones.map((zone) => zone.key), input.registry.zones.list.map((zone) => zone.key));
    const listed = data.zones.flatMap((zone) => zone.areas);
    assert.deepEqual([...listed].sort(), [...model.topicKeys].sort());
    assert.equal(new Set(listed).size, listed.length);
    for (const [index, zone] of data.zones.entries()) {
      assert.equal(zone.span, zone.areas.length, `${zone.key}: as many tiles wide as it holds`);
      assert.equal(zone.hue, index % outline.ZONE_HUES);
    }
    for (const key of model.topicKeys) {
      const tile = data.areas[key];
      assert.equal(tile.gist, chapters.areas[key].gist, `${key}: the chapter's gist`);
      assert.doesNotMatch(tile.gist, /\d/, `${key}: a tile names the area, it does not count`);
      // "Tools to try" (2026-10-26): the area's start picks, tools only, in
      // reader-need order, that its own guide shows on arrival, each linked
      // where the guide links it, so the panel never names a tool the guide
      // does not.
      const nameable = model.topics[key].start.rowIds.map((id) => rowById.get(id)).filter((row) => row.pillar === 'tools' && explore.nameableAtBuild(model, row));
      const guideModule = modules[`explore-topic-${key}.json`] ?? null;
      const shownIds = nameable.map((row) => row.id).filter((id) => (guideModule ?? '').includes(`"id":"${id}"`));
      assert.ok(tile.picks.length <= 3, `${key}: at most three tools`);
      // Since 2026-11-11 the guide's own newcomer order leads: from each kind
      // of tool it shows in full, the first named tool that is a start pick
      // or a Featured entry placed in the area.
      const starts = new Set(model.topics[key].start.rowIds);
      const leads = (row) => row && row.pillar === 'tools' && explore.nameableAtBuild(model, row) && (starts.has(row.id) || (row.landmark && (row.topics ?? []).includes(key)));
      const leading = guideModule ? (JSON.parse(guideModule).tools?.shown ?? []).map((group) => (group.examples ?? []).map((example) => rowById.get(example.id)).find(leads)).filter(Boolean).slice(0, 3).map((row) => row.id) : [];
      if (leading.length > 0) {
        assert.deepEqual(tile.picks.map((pick) => pick.id), leading, `${key}: the first Featured or start-pick tool of each kind the guide shows, in its order`);
      } else if (guideModule && shownIds.length > 0) {
        assert.deepEqual(tile.picks.map((pick) => pick.id), shownIds.slice(0, tile.picks.length), `${key}: the guide's own tools, in reader-need order`);
      } else {
        assert.deepEqual(tile.picks.map((pick) => pick.id), nameable.slice(0, outline.TILE_PICKS).map((row) => row.id), `${key}: its own tools, in reader-need order`);
      }
      for (const pick of tile.picks) {
        assert.equal(rowById.get(pick.id).pillar, 'tools', `${key}: ${pick.id} is an actual tool`);
        assert.deepEqual(pick, {id: pick.id, name: rowById.get(pick.id).name, href: rowById.get(pick.id).href ?? null}, `${key}: ${pick.id} links where the guide links it`);
        if (leading.length > 0 || shownIds.length > 0) assert.ok(guideModule.includes(`"href":"${pick.href}"`), `${key}: ${pick.id}'s link is the guide's`);
      }
      assert.ok(!Object.hasOwn(tile, 'rels'), `${key}: no hidden popup content`);
    }
    // The areas a disabled developer looks for are on the first screen and a
    // half of a phone, not the last (2026-10-17: Access moved ahead of
    // Foundations; the phone check is the browser suite's).
    assert.ok(listed.indexOf('coding-with-a-disability') < listed.indexOf('programming-foundations'));
  });

  // --- explained connections -------------------------------------------------
  check('connections: every authored pair once, spread so the first ones name different areas (zone order breaks ties); none holds a digit', () => {
    const authored = Object.keys(chapters.connections).filter((id) => !id.startsWith('_'));
    const listed = [...data.connections.shown, ...data.connections.more];
    assert.equal(data.connections.total, authored.length);
    assert.equal(listed.length, authored.length);
    assert.ok(data.connections.shown.length <= outline.CONNECTIONS_SHOWN);
    assert.deepEqual([...listed.map((pair) => chaptersLib.pairId(pair.a, pair.b))].sort(), [...authored].sort(), 'each pair once');
    const place = new Map(order.map((key, index) => [key, index]));
    for (const pair of listed) assert.ok(place.get(pair.a) < place.get(pair.b), `${pair.a} -- ${pair.b}: the earlier area first`);
    // Spread (2026-10-25, EXP-2): in zone order the shown pairs all began
    // "Coding with AI and…". Each pair is the first, in zone order, of those
    // left that names no area named since the last round began; a new round
    // begins only when every pair left repeats one.
    const zoneOrder = (x, y) => place.get(x.a) - place.get(y.a) || place.get(x.b) - place.get(y.b);
    const left = [...listed].sort(zoneOrder);
    let named = new Set();
    for (const pair of listed) {
      const fresh = left.filter((other) => !named.has(other.a) && !named.has(other.b));
      if (fresh.length === 0) named = new Set();
      const expected = fresh[0] ?? left[0];
      assert.equal(`${pair.a} -- ${pair.b}`, `${expected.a} -- ${expected.b}`, 'spread order');
      left.splice(left.indexOf(expected), 1);
      named.add(pair.a).add(pair.b);
    }

    for (const pair of listed) {
      const source = chapters.connections[chaptersLib.pairId(pair.a, pair.b)];
      assert.deepEqual({text: pair.text, source: pair.source}, {text: source.text, source: source.source});
      assert.doesNotMatch(pair.text, /\d/, `${pair.a} -- ${pair.b}: a relation is said, never counted`);
    }
    // MCP and security are still connected in the readable list.
    assert.ok(listed.some((pair) => [pair.a, pair.b].includes('mcp-and-tools') && [pair.a, pair.b].includes('ai-safety-security')));
    assert.ok(!Object.hasOwn(data, 'highlight'), 'the module carries no dead hover CSS');
  });

  // --- the field map (2026-10-26) --------------------------------------------
  // The areas laid out where they sit among each other, every authored
  // connection drawn (plugins/explore-views/_field.js): a wide layout (zones
  // as columns; the guides' locator draws it) and, since 2026-11-11, the
  // compact one the landing's stage ships (two columns in the registry's
  // reading order, every number a share; a two-line name's tile is taller).
  const fieldLib = require('../../plugins/explore-views/_field.js');
  check('field: every area placed once on every layout, no two labels in a column closer than a row, every connection drawn once on each, none behind a column of labels; the stage ships the compact layout, in the registry\'s reading order; the same data gives the same map', () => {
    const pairs = [...data.connections.shown, ...data.connections.more];
    const geometry = fieldLib.fieldGeometry(JSON.parse(JSON.stringify(data.zones)), pairs, fieldLib.readLabels(), data.begin?.areas ?? []);
    const {wide, compact} = geometry;
    assert.ok(!Object.hasOwn(geometry, 'tall'), 'no layout no page draws');
    assert.deepEqual(JSON.parse(JSON.stringify(compact)), data.field, 'the stage ships the compact layout, deterministically');
    assert.deepEqual(compact.order, data.zones.flatMap((zone) => zone.areas.filter((key) => compact.order.includes(key))), "the stage's map reads zone by zone in the registry's order");
    assert.deepEqual([...compact.order].sort(), [...model.topicKeys].sort(), "the stage's map holds every area once");
    const compactColumns = new Map();
    for (const key of compact.order) {
      const node = compact.nodes[key];
      compactColumns.set(node.col, [...(compactColumns.get(node.col) ?? []), node]);
    }
    assert.deepEqual([...compactColumns.keys()].sort(), [0, 1], 'two columns');
    for (const [col, nodes] of compactColumns) {
      for (let i = 1; i < nodes.length; i += 1) assert.ok(nodes[i].top - nodes[i - 1].top >= nodes[i - 1].h, `column ${col}: rows ${nodes[i - 1].top} and ${nodes[i].top} overlap`);
    }
    // A name that takes two lines gets the taller tile, and only such a name.
    const labels = fieldLib.readLabels();
    for (const key of compact.order) {
      const long = fieldLib.longName(key, labels, data.begin?.areas ?? []);
      assert.ok(long ? compact.nodes[key].h > compact.tile + 1e-6 : Math.abs(compact.nodes[key].h - compact.tile) < 1e-6, `${key}: a ${long ? 'two' : 'one'}-line tile`);
    }
    // The estimate agrees with the names a 30rem pane wraps today (measured
    // 2026-11-12): the three longest, and a marked one just over the room.
    assert.deepEqual(compact.order.filter((key) => fieldLib.longName(key, labels, data.begin?.areas ?? [])).sort(), ['building-accessible-software', 'model-customization', 'programming-foundations', 'software-engineering-practice']);
    assert.deepEqual(compact.edges.map((edge) => chaptersLib.pairId(edge.a, edge.b)).sort(), pairs.map((pair) => chaptersLib.pairId(pair.a, pair.b)).sort(), "the stage's map draws every connection once");
    for (const edge of compact.edges) assert.match(edge.d, /^M[\d.\- ]+C[\d.\- ]+$/, `${edge.a} -- ${edge.b}: a drawn path`);
    assert.deepEqual([...wide.order].sort(), [...model.topicKeys].sort(), 'the wide map holds every area once');
    assert.deepEqual(wide.zones.flatMap((zone) => zone.areas), wide.order, 'the reading order is zone by zone, as the zones are drawn');
    for (const zone of wide.zones) {
      const registry = data.zones.find((z) => z.key === zone.key);
      assert.deepEqual([...zone.areas].sort(), [...registry.areas].sort(), `${zone.key}: a zone keeps its own areas together`);
    }
    // Labels in one column never share a row.
    const byColumn = new Map();
    for (const key of wide.order) {
      const node = wide.nodes[key];
      const list = byColumn.get(node.left) ?? [];
      list.push(node.top);
      byColumn.set(node.left, list);
    }
    for (const [left, tops] of byColumn) {
      const sorted = [...tops].sort((x, y) => x - y);
      for (let i = 1; i < sorted.length; i += 1) assert.ok(sorted[i] - sorted[i - 1] >= fieldLib.WIDE.step, `column at ${left}%: rows ${sorted[i - 1]} and ${sorted[i]} overlap`);
    }
    for (const layout of [wide]) {
      assert.deepEqual(layout.edges.map((edge) => chaptersLib.pairId(edge.a, edge.b)).sort(), pairs.map((pair) => chaptersLib.pairId(pair.a, pair.b)).sort(), 'every connection drawn once, none invented');
      for (const edge of layout.edges) assert.match(edge.d, /^M[\d.\- ]+C[\d.\- CL]+$/, `${edge.a} -- ${edge.b}: a drawn path`);
    }
    // A line between the outer columns runs along the gap between the middle
    // column's zones (an L segment), never straight behind its labels.
    const columnOf = (key) => wide.nodes[key].left;
    const columns = [...new Set(wide.order.map(columnOf))].sort((x, y) => x - y);
    for (const edge of wide.edges) {
      const span = Math.abs(columns.indexOf(columnOf(edge.a)) - columns.indexOf(columnOf(edge.b)));
      if (span > 1) assert.match(edge.d, /L/, `${edge.a} -- ${edge.b} crosses a column through its gap`);
    }
    const again = fieldLib.fieldGeometry(JSON.parse(JSON.stringify(data.zones)), pairs, fieldLib.readLabels(), data.begin?.areas ?? []);
    assert.deepEqual(JSON.parse(JSON.stringify(again)), JSON.parse(JSON.stringify(geometry)), 'deterministic');
    assert.deepEqual(wide.viewBox, `0 0 ${wide.width} ${wide.height}`);
  });
  check("field: each area's dossier says what the guide says — its own sentence and its first activity with that page's time", () => {
    for (const key of model.topicKeys) {
      const area = data.areas[key];
      assert.equal(area.meaning, model.topics[key].meaning?.text ?? null, `${key}: the area's own sentence`);
      const first = chapters.areas[key]?.doFirst ? model.sections.areaChapters.areas[key].doFirst : null;
      assert.deepEqual(area.doFirst, first ? {href: first.href, title: first.title, time: first.time ?? null, ...(activities.needsComputer(first.device) ? {computer: true} : {})} : null, `${key}: the guide's "Do this first", flagged where its page names a computer and no phone route`);
    }
  });

  // --- the words and the map, as one (2026-10-27; craft round 1) --------------
  // The cloud comes first and the map follows; each reads the other through
  // one rule (_words.js): a word sits in an area only where a record or an
  // editor says so. A page's or a list's computed "Related areas" (the topics
  // of the rows it links) never lights the map and never makes a dossier word.
  const {wordPlaces, placedAreas, WAYS} = require('../../plugins/explore-views/_words.js');
  const yaml = require('js-yaml');
  const disc = data.discovery;
  const cloudOrder = [...new Set([...disc.featured, ...disc.starters.tool, ...disc.starters.idea, ...disc.starters.goal, ...disc.more])];
  const flat = (places) => placedAreas(places ?? {});
  // The sources, read here on their own: the catalogue's topics, the area
  // guides' authored lists, the topic routes, the owner's word file.
  const liveTopics = new Map(input.landscape.categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items.map((item) => [`entry:${item.id}`, (item.topics ?? []).filter((key) => model.topicKeys.includes(key))]))));
  const guidesSection = JSON.parse(fs.readFileSync(path.join(root, 'data', 'explore', 'sections', 'areaGuides.json'), 'utf8'));
  const keyWordAreas = (anchor) => model.topicKeys.filter((key) => (guidesSection.keyTerms[key] ?? []).includes(anchor));
  const pageOf = (href) => (href ? href.split('#')[0].replace(/(.)\/$/, '$1') : null);
  const guidePageAreas = (href) => model.topicKeys.filter((key) => {
    const chapter = chapters.areas[key] ?? {};
    const pages = [model.topics[key].route, typeof chapter.doFirst === 'string' ? chapter.doFirst : chapter.doFirst?.page, chapter.why?.source, guidesSection.partsGuide?.[key]?.page].map(pageOf);
    return pages.includes(pageOf(href)) || (href === '/explore/security' && key === model.security.topic);
  });
  const wordFile = yaml.load(fs.readFileSync(path.join(root, 'design', 'explore', 'explore-words.yml'), 'utf8'));
  const labelNode = new Map([...Object.values(wordFile.starters).flat().map((word) => [word.label, word.node]), ...Object.entries(wordFile.nodes)]);
  const relatedPairs = Object.values(wordFile.starters).flat().flatMap((word) => (word.related ?? []).map((label) => [word.node, labelNode.get(label)]));
  const yamlAreas = (id) => [...new Set(relatedPairs.flatMap(([a, b]) => (a === id && b?.startsWith('topic:') ? [b.slice(6)] : b === id && a.startsWith('topic:') ? [a.slice(6)] : [])))];
  check('words and map: the rule, read in the browser — an area\'s own word is that area; a shipped word keeps its places; any other word only the "Part of" area its panel names, never its "Related areas"', () => {
    assert.deepEqual(wordPlaces('topic:rag-and-data'), {part: ['rag-and-data'], guide: [], also: [], related: []}, "an area's own word is that area");
    assert.deepEqual(wordPlaces('entry:x', {areas: {also: ['ai-agents'], part: ['ai-assisted-coding', 'ai-agents']}}), {part: ['ai-assisted-coding', 'ai-agents'], guide: [], also: [], related: []}, 'an area once, in its strongest way');
    assert.deepEqual(
      wordPlaces('entry:x', null, {groups: [{type: 'learn-more', items: ['topic:ai-agents']}, {type: 'part-of', items: ['route:x', 'topic:rag-and-data']}, {type: 'related-areas', items: ['topic:data-and-sql']}]}),
      {part: ['rag-and-data'], guide: [], also: [], related: []},
      'without shipped places only "Part of" counts: a "Related areas" or "Read next" area never',
    );
    assert.deepEqual(WAYS, ['part', 'guide', 'also', 'related']);
  });
  check('words and map: every placed word sits only where a record or an editor puts it — a catalogue entry in its own topics, a term where an area is named for it or its guide lists it as a key word, a page where an area\'s guide names it, and the owner\'s word file; nothing from what a page or a list links', () => {
    let placed = 0;
    for (const [id, node] of Object.entries(disc.nodes)) {
      if (!node.areas) continue;
      placed += cloudOrder.includes(id) ? 1 : 0;
      for (const way of Object.keys(node.areas)) assert.ok(WAYS.includes(way) && node.areas[way].length > 0, `${id}: ${way} is a way, and holds an area`);
      assert.equal(new Set(flat(node.areas)).size, flat(node.areas).length, `${id}: an area once`);
      const places = wordPlaces(id, node);
      if (id.startsWith('topic:')) {
        assert.deepEqual(flat(places), [id.slice(6)], `${id}: its own area`);
        continue;
      }
      if (id.startsWith('entry:')) {
        const topics = liveTopics.get(id) ?? [];
        assert.deepEqual(places, {part: topics.slice(0, 1), guide: [], also: topics.slice(1), related: []}, `${node.label}: its catalogue topics, the first "part of"`);
        continue;
      }
      const anchor = id.startsWith('term:') ? id.slice(5) : null;
      for (const key of places.part) assert.ok(anchor && model.topics[key].areaTerm === anchor, `${node.label}: part of ${key} only as the term the area is named for`);
      for (const key of places.guide) {
        assert.ok(anchor ? keyWordAreas(anchor).includes(key) : id.startsWith('doc:') && guidePageAreas(id.slice(4)).includes(key), `${node.label}: in the ${key} guide, as the guide itself lists it`);
      }
      const person = id.startsWith('person:') ? input.people.find((entry) => `person:${entry.id}` === id) : null;
      for (const key of places.related) {
        const authored = yamlAreas(id).includes(key) || Boolean(person?.topics?.includes(key));
        const termFallback = Boolean(anchor) && places.part.length + places.guide.length === 0 && flat(places).length === 1;
        assert.ok(authored || termFallback, `${node.label}: related to ${key} only by the word file, a person's record, or (a term placed nowhere else) its card's one area`);
      }
      if (/^(shelf|route|group|pillar):/.test(id)) assert.deepEqual([...places.part, ...places.guide, ...places.also], [], `${node.label}: a list sits only where the word file relates it`);
    }
    assert.ok(placed >= cloudOrder.length / 2, `most cloud words sit somewhere (${placed} of ${cloudOrder.length})`);
    // The critique's cases (notes/explore-critique.md, fix 1): lists and pages
    // that only touched areas through the rows they link light nothing now.
    for (const label of ['Under 18', 'Get verified as a student', 'Women in tech', 'Student offers', 'Learn in your language', 'Plan before you build']) {
      assert.equal(disc.nodes[labelNode.get(label)]?.areas, undefined, `${label}: no area from what it links`);
    }
    assert.deepEqual(disc.nodes['entry:chatgpt'].areas, {part: ['ai-assisted-coding'], also: ['ai-agents', 'prompt-engineering']}, 'ChatGPT: as its tool page says');
    assert.deepEqual(disc.nodes['doc:/docs/start-here/paths/the-full-path'].areas, {guide: ['programming-foundations']}, 'Learn to code: the Hub page for Programming foundations');
    assert.ok(disc.nodes['term:hallucination'].areas.guide.includes('ai-evaluation'), 'Hallucination: a key word in Evaluation & benchmarks');
    assert.ok(disc.nodes['term:accessibility'].areas.guide.includes('coding-with-a-disability'), 'Accessibility: a key word for coding with a disability');
  });
  check('words and map: Explore and every tool page name the same areas — a tool with a page of its own ships its catalogue topics, in order, as its tool page\'s About rail does', () => {
    let pages = 0;
    for (const [id, node] of Object.entries(disc.nodes)) {
      if (!id.startsWith('entry:') || node.kind !== 'tool' || !node.href?.startsWith('/docs/tools/') || node.href.includes('#')) continue;
      pages += 1;
      assert.deepEqual(flat(node.areas), liveTopics.get(id) ?? [], `${node.label}: Explore lights what its tool page lists`);
    }
    assert.ok(pages >= 40, `the tool pages are checked (${pages})`);
  });
  check("words and map: each area offers only cloud words placed in it — never a tool its dossier already names, at most two tools, then ideas, then goals (ideas and goals share the room), each in the cloud's order, six at most; its own word opens the rest", () => {
    const rank = {tool: 0, idea: 1, goal: 2};
    for (const key of model.topicKeys) {
      const area = data.areas[key];
      assert.ok(area.words.length <= 6, `${key}: at most six words`);
      assert.equal(area.cloud, `topic:${key}`, `${key}: its own word in the cloud`);
      assert.ok(disc.nodes[area.cloud], `${key}: its own word is a discovery node`);
      const picks = new Set(area.picks.map((pick) => `entry:${pick.id}`));
      for (const word of area.words) {
        assert.ok(cloudOrder.includes(word.id), `${key}: ${word.label} is one of the cloud's own words`);
        assert.ok(!picks.has(word.id), `${key}: ${word.label} is already under "Tools to try"`);
        assert.notEqual(word.id, area.cloud, `${key}: its own word is the way to the rest, not one of them`);
        const node = disc.nodes[word.id];
        assert.deepEqual({label: word.label, kind: word.kind, href: word.href}, {label: node.label, kind: node.wordKind, href: node.href ?? null}, `${key}: ${word.id} as the index has it`);
        assert.ok(flat(node.areas).includes(key), `${key}: ${word.label} is placed in it`);
      }
      const kinds = area.words.map((word) => rank[word.kind] ?? 3);
      assert.deepEqual(kinds, [...kinds].sort((a, b) => a - b), `${key}: tools, then ideas, then goals`);
      assert.ok(kinds.filter((kind) => kind === 0).length <= 2, `${key}: two tools at most`);
      for (const kind of [0, 1, 2]) {
        const at = area.words.filter((_, index) => kinds[index] === kind).map((word) => cloudOrder.indexOf(word.id));
        assert.deepEqual(at, [...at].sort((a, b) => a - b), `${key}: each kind in the cloud's order`);
      }
      // Ideas and goals share the room: neither is cut while the other runs
      // past half of it.
      const placedIn = (kind) => cloudOrder.filter((id) => id !== area.cloud && !picks.has(id) && disc.nodes[id]?.wordKind === kind && flat(disc.nodes[id]?.areas).includes(key)).length;
      const room = 6 - kinds.filter((kind) => kind === 0).length;
      const ideas = kinds.filter((kind) => kind === 1).length;
      const goals = kinds.filter((kind) => kind === 2).length;
      if (ideas < placedIn('idea')) assert.ok(ideas >= Math.min(Math.ceil(room / 2), room - goals), `${key}: ideas keep their share`);
      if (goals < placedIn('goal')) assert.ok(goals >= Math.min(Math.floor(room / 2), room - ideas), `${key}: goals keep their share`);
    }
    const offering = model.topicKeys.filter((key) => data.areas[key].words.length > 0);
    assert.ok(offering.length >= model.topicKeys.length - 2, `most areas offer words of their own (${offering.length} of ${model.topicKeys.length}); every one opens its own word`);
  });

  // --- the component -----------------------------------------------------------
  const componentDir = path.join(root, 'src', 'components', 'ExploreOutline');
  const componentFiles = fs.readdirSync(componentDir).filter((file) => /\.tsx?$/.test(file)).sort();
  const component = fs.readFileSync(path.join(componentDir, 'index.tsx'), 'utf8');
  const strip = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');
  const code = strip(component);
  const fieldDir = path.join(root, 'src', 'components', 'ExploreField');
  const fieldCode = strip(fs.readFileSync(path.join(fieldDir, 'index.tsx'), 'utf8'));
  const fieldStyles = fs.readFileSync(path.join(fieldDir, 'styles.module.css'), 'utf8');
  // Re-pinned 2026-11-11 (one stage, one selection): the stage
  // (ExploreDiscovery) owns the one selection and the address; the map
  // (ExploreField) only renders — its areas, its lighting CSS and the
  // dossiers — and touches nothing in the browser.
  check('component: the page and its map render and never compute — no sort, count, clock or locale; the map touches no browser API; no statistics word, no "open to you"', () => {
    assert.deepEqual(componentFiles, ['index.tsx'], 'the page is one component; the stage is ExploreDiscovery, the map ExploreField');
    for (const [name, source] of [['ExploreOutline', code], ['ExploreField', fieldCode]]) {
      for (const banned of [/\bMath\./, /localeCompare/, /\bIntl\./, /new Date\b/, /Date\.now/, /\.sort\(/, /\.reduce\(/, /\.length\s*\}/, /\.filter\(/]) {
        assert.doesNotMatch(source, banned, `${name} may not ${banned}: values are rendered as the module gives them`);
      }
      assert.deepEqual(words.plainLanguageProblems(source.replace(/([^:])\/\/.*$/gm, '$1')).map((problem) => problem.id), [], `${name}: a statistics word`);
    }
    assert.doesNotMatch(component, /open to you|open now|still open/i, "only a reader's own check can say a window is open to them");
    assert.doesNotMatch(code, /\bwindow\.|\bdocument\./, 'the page itself touches nothing in the browser');
    assert.doesNotMatch(fieldCode, /\bwindow\.|\bdocument\.|useEffect|useState/, 'the map renders; the stage chooses');
    const discoveryCode = strip(fs.readFileSync(path.join(root, 'src', 'components', 'ExploreDiscovery', 'index.tsx'), 'utf8'));
    // One selection, held in the address: ?node= names it (an area is the
    // word topic:<area>), #<area> is still accepted and becomes it, history
    // walks it, Escape steps back one.
    assert.match(discoveryCode, /params\.set\('node', id\)/, 'a choice is ?node=');
    assert.match(discoveryCode, /history\.push\(\{/, 'each choice is a history entry, so Back and Forward walk it');
    assert.match(discoveryCode, /search: `\?node=\$\{encodeURIComponent\(`topic:\$\{hash\}`\)\}`/, '#<area> on arrival becomes the area chosen');
    assert.match(discoveryCode, /addEventListener\('hashchange'/, 'an in-page #<area> link chooses the area');
    assert.match(discoveryCode, /event\.key === 'Escape' && requested[\s\S]{0,200}back\(\)/, 'Escape steps back one selection');
    assert.match(discoveryCode, /data-sel=\{chosenArea \?\? undefined\}/, 'the chosen area lights the map through data-sel');
    // Every state is an address, and works without scripting: an area's link
    // is an in-page link to its dossier; CSS shows the :target dossier.
    assert.match(fieldCode, /href=\{`#\$\{topic\}`\}[^>]*data-node=\{topic\}/, 'an area on the map links its own dossier, /explore#<area>');
    assert.match(fieldCode, /:not\(\[data-sel\]\):has\(\[data-dossier="\$\{key\}"\]:target\)/, 'without scripting, the :target dossier is the chosen area');
    const stageCss = fs.readFileSync(path.join(componentDir, '..', 'ExploreDiscovery', 'styles.module.css'), 'utf8');
    assert.match(stageCss, /\.fieldPane:not\(\[data-js\]\):has\(\[data-dossier\]:target\) \.cardView \{display: block;\}/, "without scripting the :target dossier takes the card's place");
    assert.match(discoveryCode, /dangerouslySetInnerHTML=\{\{__html: fieldCss\(/, 'the one injected style is the lighting');
    assert.match(fieldCode, /aria-hidden="true" focusable="false"/, 'the drawings are hidden from assistive technology');
    assert.match(fieldCode, /collectAnchor\(topic\)/, "each area's address, /explore#<area>, is collected");
    // Every transition sits inside a no-preference block (read by matching
    // its braces), so reduced motion gets none.
    const withoutWelcome = (sheet) => {
      let out = sheet;
      for (let at = out.indexOf('@media (prefers-reduced-motion: no-preference)'); at >= 0; at = out.indexOf('@media (prefers-reduced-motion: no-preference)')) {
        let depth = 0;
        let end = out.indexOf('{', at);
        for (; end < out.length; end += 1) {
          if (out[end] === '{') depth += 1;
          else if (out[end] === '}' && --depth === 0) break;
        }
        out = out.slice(0, at) + out.slice(end + 1);
      }
      return out;
    };
    assert.doesNotMatch(withoutWelcome(fieldStyles), /transition\s*:/, 'motion only where it is welcome');
    assert.match(fieldStyles, /@media \(prefers-reduced-motion: no-preference\)/, 'transitions wait for no-preference');
    const styles = fs.readFileSync(path.join(componentDir, 'styles.module.css'), 'utf8');
    for (const sheet of [styles, fieldStyles, stageCss]) assert.doesNotMatch(sheet, /text-transform:\s*uppercase/, 'labels use sentence case');
    assert.equal(data.areaCount, model.topicKeys.length, "the heading's number is the field's own");
    assert.match(discoveryCode, /The \{field\.areaCount\} areas/, 'the map names the whole field, by the number the module gives');
    assert.match(code, /areaCount: data\.areaCount/, 'and the page passes it on');
    // Seen as "Open the guide" (the area's name is the heading above it, and a
    // long name broke the button over two lines); heard with the name.
    assert.match(fieldCode, /Open the <span className=\{styles\.srOnly\}>\{name\} <\/span>guide/, "the dossier's one way into the guide, named for a screen reader");
    // The words and the map as one (2026-10-27): the open word's areas are
    // lit, a pointed word's are previewed by CSS from its data-areas, and an
    // area's words open in the cloud (their own page before scripting).
    assert.match(fieldCode, /data-lit=\{lit\.includes\(topic\) \? '' : undefined\}/, "the open word's areas are marked on the map");
    assert.match(fieldCode, /\[data-explore\]:has\(a\[data-areas~="\$\{key\}"\]:is\(:hover,:focus-visible\)\) \[data-field\] a\[data-node="\$\{key\}"\]/, 'a pointed word previews its areas, read from its data-areas');
    assert.match(fieldCode, /return ready \? inCloud : href \?\? inCloud;/, "an area's word opens in the cloud, or on its own page before scripting");
    assert.match(discoveryCode, /data-explore=""/, 'the stage is the common ancestor the preview reads');
    assert.match(discoveryCode, /wordPlaces\(active\.id, active, detail\)/, "the open word's places, read with the build's own rule");
    assert.match(discoveryCode, /data-areas=\{areas\}/, 'each placed word carries its areas for the map');
    assert.match(discoveryCode, /const areas = node\.areas && placedAreas\(node\.areas\)\.length \? placedAreas\(node\.areas\)\.join\(' '\) : undefined;/, '… read with the build\'s own rule');
    assert.match(discoveryCode, /placedWays\(onMap\)/, 'the card says how the open word sits, way by way');
    assert.match(discoveryCode, /onClick=\{\(event\) => visit\(`topic:\$\{key\}`, event\)\}[^>]*data-discovery-area=\{key\}/, "the card's \"On the map\" links choose the area");
    assert.doesNotMatch(code, /Ideas connect\. Possibilities unfold\.|See the bigger picture/, 'plain requested copy');
  });
  check("component: a word's card sits beside the words (its guide first, its trust wording whole), its longer sections under the stage in \"More about …\" with its ways in first", () => {
    const discoveryCode = strip(fs.readFileSync(path.join(root, 'src', 'components', 'ExploreDiscovery', 'index.tsx'), 'utf8'));
    const cardAt = discoveryCode.indexOf('const card = selected && !chosenArea');
    const card = discoveryCode.slice(cardAt, discoveryCode.indexOf('</div> : null;', cardAt));
    assert.ok(cardAt > 0, 'the card');
    assert.ok(card.indexOf('{pageLink ??') > 0 && card.indexOf('{pageLink ??') < card.indexOf('data-discovery-section="what"'), 'the guide is the summary\'s action, above What it is');
    assert.doesNotMatch(card, /\.map\(section\)|section\(waysIn\)/, 'the card lists no section of connections');
    assert.match(card, /<dt>\{detail\.who \? 'Who can apply' : 'Who and where'\}<\/dt>/, 'an opportunity says who can apply among its facts');
    assert.match(card, /data-discovery-who-record="">\{detail\.whoRecord\}/, "with the record's own words, whole");
    assert.match(card, /className=\{styles\.pickKicker\}>Featured </, 'a Featured entry says so');
    assert.doesNotMatch(card, /Our editors’ pick/, 'in the old words nowhere');
    assert.match(card, /<strong>Recommended for:<\/strong> \{detail\.pick\.recommendedFor\}/, 'with its reason, quoted');
    assert.match(card, /Reviewed <time dateTime=\{detail\.pick\.reviewed\}>\{recordedDateText\(detail\.pick\.reviewed\)\}<\/time>/, 'the day it was judged, as every date reads');
    assert.match(card, /<strong>Who and where:<\/strong> \{detail\.pick\.where\}/, "a tool's region where it is recommended");
    assert.match(card, /<h3>Do this first<\/h3>/, 'one label for the first step, as the map and the guide say it');
    // The head (name, one sentence, guide, Back) is the phone's sticky summary.
    const head = card.indexOf('className={styles.summaryHead}');
    const body = card.indexOf('className={styles.summaryBody}');
    assert.ok(head > 0 && head < card.indexOf('{pageLink ??') && card.indexOf('{pageLink ??') < body, 'the head holds the name, the sentence and the guide; the body the rest');
    assert.doesNotMatch(discoveryCode, /\b(?:best|Easiest|top pick)\b/, 'no pick is called the best');
    const wordsAt = discoveryCode.indexOf('<div className={styles.wordsPane}');
    const fieldAt = discoveryCode.indexOf('className={`${styles.fieldPane}');
    const moreAt = discoveryCode.indexOf('<section id="discovery-more"');
    assert.ok(wordsAt > 0 && wordsAt < fieldAt && fieldAt < moreAt, 'the reading order is the words, the card, then More about');
    assert.ok(discoveryCode.indexOf('{waysIn ? section(waysIn) : null}') > moreAt && discoveryCode.indexOf('{waysIn ? section(waysIn) : null}') < discoveryCode.indexOf('{later.map(section)}'), 'its ways in come first');
    const discoveryCss = fs.readFileSync(path.join(root, 'src', 'components', 'ExploreDiscovery', 'styles.module.css'), 'utf8');
    assert.match(discoveryCss, /@container explore \(min-width: 72rem\) \{[^@]*\.moreSections \{columns: 2;/, 'two balanced columns beside each other on a wide frame');
    assert.match(discoveryCss, /\.moreSections > \.cardSection \{break-inside: avoid;/, 'a section never splits across them');
    assert.match(discoveryCss, /\.cardView \{display: none; flex: 1; min-height: 0; overflow-y: auto;/, 'what does not fit scrolls inside the card; the stage keeps its size');
    assert.match(discoveryCss, /\.stage\[data-open\] \.summaryHead,\s*\.stage\[data-open\] \[data-dossier-head\] \{order: 1; position: sticky;/, "on a phone the answer's summary holds under the navbar");
    assert.match(discoveryCss, /\.stage\[data-open\] \{display: contents;\}/, '… across "More about …" too (the stage dissolves into the section)');
  });
  check('component: plain headings — no Docusaurus hash link on an h2 (a zero-width tab stop), every h2 id collected, the old addresses rendered', () => {
    for (const source of [code, fieldCode]) assert.doesNotMatch(source, /<Heading\s+as="h[2-6]"/, '@theme/Heading adds a hash link to every h2–h6');
    const plain = [...code.matchAll(/<h2 id=\{([a-zA-Z.]+)\}/g)].map((match) => match[1]);
    assert.deepEqual(plain, ['id'], 'the sections below the field');
    const discoveryCode = strip(fs.readFileSync(path.join(root, 'src', 'components', 'ExploreDiscovery', 'index.tsx'), 'utf8'));
    assert.match(discoveryCode, /<h2 id="field-guides"/, "the map's own heading, on the stage");
    assert.match(discoveryCode, /useBrokenLinks\(\)\.collectAnchor\('field-guides'\)/, '#field-guides is collected');
    assert.match(fieldCode, /collectAnchor\(`zone-\$\{zone\.key\}`\)/, 'each #zone-<key> is collected');
    const body = code.slice(code.indexOf('function SectionHeading('), code.indexOf('function SectionHeading(') + 500);
    assert.match(body, /useBrokenLinks\(\)\.collectAnchor\(id\)/, 'SectionHeading: its id is collected for onBrokenAnchors');
    assert.match(code, /collectAnchor\(door\.key\)/, "each door's address is collected");
  });
  check("the footer holds one /explore door, this page's, and no view builds a retired route", () => {
    const doors = explorePages.FOOTER_LINKS.filter((link) => link.to === '/explore' || link.to.startsWith('/explore/'));
    assert.deepEqual(doors, [{label: 'Explore the field', to: '/explore'}], 'the Reference column keeps one explore door');
    const paths = explorePages.VIEWS.flatMap((v) => (typeof v.routes === 'function' ? v.routes(model) : v.routes).map((route) => route.path));
    for (const retired of ['/explore/map', '/explore/unfold', '/explore/how-it-fits', '/explore/concepts']) assert.ok(!paths.includes(retired), retired);
    assert.equal(data.board, true, 'the security board is built here, and the Trust zone names it');
    assert.equal(data.securityZone, model.zones.find((zone) => zone.topics.includes(model.security.topic)).key);
  });
  check(`budget: the module is ${(gzip / 1024).toFixed(1)} KiB gzip, within the view's ${view.maxGzipKiB} KiB`, () => {
    assert.ok(gzip <= view.maxGzipKiB * 1024);
    assert.equal(data.exploreLinks.outline, '/explore', 'this view is the landing this build links to');
  });

  // --- the built page -----------------------------------------------------------
  if (useBuild) {
    const html = fs.readFileSync(path.join(root, 'build', 'explore.html'), 'utf8');
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    // Text as a reader sees it: tags out, the entities React writes decoded.
    const plain = (fragment) =>
      fragment
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;|&#160;/g, ' ')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();
    // "The 18 areas" since 2026-11-11 (the map's heading beside the words);
    // the head now ends with Find a word, not the two jumps.
    check('built: plain headings and the map\'s "The 18 areas" label, with no statistics in the lede', () => {
      const headings = (main.match(/<h[12][\s>][\s\S]*?<\/h[12]>/g) ?? []).map(plain);
      assert.ok(headings.includes('The 18 areas'));
      for (const heading of headings) if (heading !== 'The 18 areas') assert.doesNotMatch(heading, /\d/, `"${heading}"`);
      const lede = main.match(/<header[\s\S]*?<\/h1>([\s\S]*?)<input/);
      assert.ok(lede, 'the lede follows the title');
      assert.doesNotMatch(plain(lede[1]), /\d/, `the lede: "${plain(lede[1])}"`);
    });
    // Since craft round 1 the map's resting panel shows a pointed area's
    // words, not the six doors again: the head's jump reaches them, and each
    // door keeps its own address.
    check("built: every door keeps its address; every area's link on the map is its dossier's address, and its dossier opens its guide; every zone keeps #zone-<key>; #ways-in and #how-this-page-is-made land", () => {
      const ids = new Set([...main.matchAll(/\sid=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g)].map((match) => match[1] ?? match[2] ?? match[3]));
      const inPage = [...main.matchAll(/<a\b[^>]*href=["']?#([a-z0-9-]+)["'\s>]/g)].map((match) => match[1]);
      // The head's two jumps went on 2026-11-11 (one line of introduction;
      // the situations follow the stage directly); the address still lands.
      assert.ok(inPage.includes(data.begin.door), "the map's key links the first door");
      for (const door of data.doors) assert.ok(ids.has(door.key), `${door.key}: the door exists`);
      for (const key of model.topicKeys) {
        assert.ok(ids.has(key), `/explore#${key} lands`);
        assert.match(main, new RegExp(`<a[^>]*href=["']?#${key}["'\\s][^>]*data-node=["']?${key}["'\\s>]`), `${key}: the map links its dossier`);
        const article = main.slice(main.search(new RegExp(`<article[^>]*id=["']?${key}["'\\s>]`)));
        assert.match(article.slice(0, article.indexOf('</article>')), new RegExp(`href=["']?/ai-coding-for-all/explore/${key}["'\\s>]`), `${key}: its dossier opens its guide`);
      }
      for (const zone of model.zones) assert.ok(ids.has(`zone-${zone.key}`), `#zone-${zone.key} lands`);
      for (const id of ['ways-in', 'how-this-page-is-made', 'start-from-where-you-are', 'how-the-areas-connect', 'field-guides']) assert.ok(ids.has(id), `#${id} lands`);
    });
    check('built: every named person keeps a visible name beside their face, and every connection is said in the list and in each of its two areas', () => {
      const people = data.doors.flatMap((door) => door.people ?? []);
      assert.ok(people.length > 0, 'the people door keeps its actual named people');
      for (const person of people) {
        const renderedName = person.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        assert.match(plain(main), new RegExp(renderedName), `${person.id}: its printed name remains`);
        assert.ok(main.includes(person.href), `${person.id}: its people destination remains`);
      }
      for (const item of main.split(/(?=<li\b)/).slice(1).map((chunk) => chunk.split(/<\/(?:ul|ol)>/)[0])) {
        if (!/data-logo-state=|class=["']?face_/.test(item)) continue;
        const name = item.match(/<a\b[^>]*>([\s\S]*?)<\/a>|<span[^>]*class=["']?[^"'>]*Name[^>]*>([\s\S]*?)<\/span>/);
        assert.ok(name && plain(name[1] ?? name[2]).length > 1, `a picture with no name beside it: ${item.slice(0, 160)}`);
      }
      // An element attribute, not the [data-sel=…] selectors in the page's own <style>.
      assert.doesNotMatch(main.replace(/<style[\s\S]*?<\/style>/g, ''), /<[^>]*\sdata-sel=/, 'no area is chosen in the server page');
      const rels = (main.match(/<li\b[^>]*data-rel=/g) ?? []).length;
      assert.equal(rels, 2 * data.connections.total, "each pair once under each of its two areas");
      const list = main.slice(main.search(/id=["']?how-the-areas-connect["'\s>]/));
      for (const pair of [...data.connections.shown, ...data.connections.more]) assert.ok(plain(list).includes(plain(pair.text)), `the list says "${pair.text}"`);
      // Words first (2026-10-27): the discovery, then the map, then its list.
      const discovery = main.search(/id=["']?discovery["'\s>]/);
      const map = main.search(/data-field=/);
      assert.ok(discovery > 0 && discovery < map, 'the words come before the map');
      assert.ok(map < main.search(/id=["']?how-the-areas-connect["'\s>]/), 'the list follows the map');
      // Without scripting an area's words open their own pages.
      const attribute = (tag, name) => {
        const found = tag.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`));
        return found ? (found[1] ?? found[2] ?? found[3]).replace(/&amp;/g, '&') : null;
      };
      for (const key of model.topicKeys) {
        const article = main.slice(main.search(new RegExp(`<article[^>]*id=["']?${key}["'\\s>]`)));
        const tags = article.slice(0, article.indexOf('</article>')).match(/<a\b[^>]*>/g) ?? [];
        for (const word of data.areas[key].words) {
          const tag = tags.find((candidate) => attribute(candidate, 'data-word') === word.id);
          assert.ok(tag, `${key}: ${word.label} is in its dossier`);
          const href = attribute(tag, 'href') ?? '';
          assert.ok(href.endsWith(word.href ?? `/explore?node=${encodeURIComponent(word.id)}`), `${key}: ${word.label} opens ${word.href} without scripting (${href})`);
          assert.ok(!href.includes('#discovery'), `${key}: ${word.label} needs no script to open`);
        }
      }
    });
  }

  console.log(
    `test-explore: outline — ${data.doors.length} doors, ${model.topicKeys.length} tiles in ${data.zones.length} zones, ` +
      `${data.connections.total} connections (${data.connections.shown.length} shown before "Show all"); module ${(gzip / 1024).toFixed(1)} KiB gzip`,
  );
}
