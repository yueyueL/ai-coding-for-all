// Exercise the discovery projection against fresh in-process Hub data. No
// built files can conceal stale content or stale authored relationships.
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';

const require = createRequire(import.meta.url);
const root = path.join(import.meta.dirname, '..');
const explorePages = require('../plugins/explore-pages.js');
const {buildExploreModel, nameableAtBuild} = require('../plugins/lib/explore-model.js');
const {projectDiscovery} = require('../plugins/lib/explore-discovery.js');
const {activityFacts} = require('../plugins/lib/explore-activities.js');
const {parseExploreWordConfig} = require('../plugins/lib/explore-word-config.js');
const generated = {};
await require('../plugins/materials-index.js')({siteDir: root}).contentLoaded({actions: {
  createData: async (name, value) => { generated[name] = value; return name; },
}});
const input = explorePages.readExploreInputs(root, {
  landscape: JSON.parse(generated['landscape.json']),
  shelfSectionPages: JSON.parse(generated['shelf-section-pages.json']),
  docPageLinks: JSON.parse(generated['doc-page-links.json']),
}, explorePages.VIEWS, {asOf: '2026-10-18'});
const model = buildExploreModel(input);
assert.deepEqual(model.problems, [], 'the projection starts from a valid Explore model');
const options = {entities: input.entities, wordConfig: input.wordConfig, exploreLinks: {security: '/explore/security'}, landscape: input.landscape, docPageLinks: input.docPageLinks, people: input.people, docSource: (href) => input.docSources[href] ?? null, labels: {
  topics: input.vocab.topicLabels, tracks: input.vocab.trackLabels,
}};
const before = JSON.stringify(model);
const graph = projectDiscovery(model, options);
assert.equal(JSON.stringify(graph), JSON.stringify(projectDiscovery(model, options)), 'same input gives byte-identical discovery');
assert.equal(JSON.stringify(model), before, 'discovery never changes the shared Explore model');
const nodes = Object.values(graph.nodes);
const eligible = model.rows.filter((row) => row.live && nameableAtBuild(model, row));
const sourceById = new Map(input.landscape.categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items.map((item) => [item.id, item]))));
assert.ok(nodes.length > 1000, 'the cloud draws from the whole ecosystem');
const topicRoutes = new Set(model.topicKeys.map((key) => String(model.topics[key].route ?? '').split('#')[0]));
for (const page of input.docPageLinks.filter((page) => topicRoutes.has(page.permalink) && !page.mountsShelf)) {
  for (const id of page.rowIds ?? []) {
    const row = model.rows.find((row) => row.id === id);
    if (row?.pillar === 'resources' && row.live && nameableAtBuild(model, row)) assert.ok(graph.nodes[`entry:${id}`], `${page.title}'s explicitly linked learning/research material ${id} must be discoverable`);
  }
}

for (const topic of model.topicKeys) assert.ok(graph.nodes[`topic:${topic}`], `topic ${topic} stays reachable behind familiar words and area guides`);
for (const pillar of model.pillars) assert.ok(graph.nodes[`pillar:${pillar}`], `pillar ${pillar} remains reachable behind specific words`);
assert.ok(!graph.roots.some((id) => ['Tools', 'Resources', 'Opportunities'].includes(graph.nodes[id].label)), 'generic category words stay out of the root cloud, including Show more');
const configured = input.wordConfig;
for (const [kind, words] of Object.entries(configured.starters)) {
  assert.deepEqual(graph.starters[kind], words.map((word) => word.node), `${kind} starters keep the exact YAML order`);
  for (const word of words) assert.equal(graph.nodes[word.node].wordKind, kind, 'starter color comes from its authored group');
}
assert.deepEqual(graph.roots, Object.values(configured.starters).flat().map((word) => word.node), 'the cloud contains only the authored starters');
assert.deepEqual(graph.more, configured.more.map((word) => word.node), 'Show more contains exactly the authored order, without generated extras');
assert.equal(graph.more.length, configured.more.length, 'Show more count follows the file');
assert.deepEqual(graph.mappings.map((word) => word.label), configured.words.map((word) => word.label), 'the mapping report covers every configured label, including related-only words');
assert.ok(graph.mappings.every((word) => word.status === 'found'), 'every current word links to an existing Hub entity; none needs a draft');
for (const word of configured.words) {
  assert.equal(graph.nodes[word.node].label, word.label, `${word.label} keeps the exact authored label`);
  assert.ok(graph.nodes[word.node].href, 'each cloud or related word has a real Hub destination');
  if (word.kind) assert.equal(graph.nodes[word.node].wordKind, word.kind, 'authored kind overrides determine color');
  assert.deepEqual(graph.nodes[word.node].card.curated ?? [], word.related.map((label) => configured.words.find((target) => target.label === label).node), `${word.label} keeps its related words in YAML order`);
}
for (const word of configured.more) assert.ok(!graph.roots.includes(word.node), `${word.label} stays behind Show more rather than joining the starters`);
// Changing the file's order and membership changes the projection directly;
// no production count, brand list or ordering is restamped in the test.
const changedConfig = structuredClone(configured);
changedConfig.starters.tool.reverse();
const changedRelated = changedConfig.words.find((word) => word.related.length > 1);
if (changedRelated) changedRelated.related.reverse();
const promoted = changedConfig.more.shift();
if (promoted) {
  promoted.kind = 'tool';
  changedConfig.starters.tool.push(promoted);
}
const changedGraph = projectDiscovery(model, {...options, wordConfig: changedConfig});
assert.deepEqual(changedGraph.roots, Object.values(changedConfig.starters).flat().map((word) => word.node), 'editing starter order and promoting a word immediately changes the cloud');
assert.deepEqual(changedGraph.more, changedConfig.more.map((word) => word.node), 'promoting a word removes it from Show more');
if (promoted) assert.equal(changedGraph.roots.length, graph.roots.length + 1, 'the starter count follows configuration edits');
if (changedRelated) assert.deepEqual(changedGraph.nodes[changedRelated.node].card.curated, [...graph.nodes[changedRelated.node].card.curated].reverse(), 'editing a related list immediately changes its card order');
// The parser fails closed rather than inventing a replacement for a typo.
const parserFixture = {version: 2, starters: {tools: [{label: 'Tool', node: 'entry:tool', related: ['Idea']}], ideas: [{label: 'Idea', node: 'term:idea'}], goals: [{label: 'Goal', node: 'doc:/docs/goal'}]}, more: ['More'], nodes: {More: 'entry:more'}};
assert.deepEqual(parseExploreWordConfig(parserFixture).more.map((word) => word.label), ['More']);
assert.throws(() => parseExploreWordConfig({...parserFixture, nodes: {}}), /More.*resolved existing Hub node/);
// Only version 2 of the word file is read (2026-10-22); version 1 is retired.
assert.throws(() => parseExploreWordConfig({...parserFixture, version: 1}), /version must be 2/);
assert.throws(() => parseExploreWordConfig({...parserFixture, version: undefined}), /version must be 2/);
// Search-only aliases (2026-10-22): other names by node id; never empty.
assert.deepEqual(parseExploreWordConfig({...parserFixture, aliases: {'entry:tool': ['Old name']}}).aliases, {'entry:tool': ['Old name']});
assert.throws(() => parseExploreWordConfig({...parserFixture, aliases: {'entry:tool': []}}), /non-empty list of names/);
assert.ok(graph.nodes['entry:gemini-notebook'].aliases?.includes('NotebookLM'), 'a search for NotebookLM, its old name, finds Gemini Notebook');
// The entry's own name, read from the data: it may carry its old name in
// brackets ("Gemini Notebook (formerly NotebookLM)"), but never just the alias.
assert.equal(graph.nodes['entry:gemini-notebook'].label, sourceById.get('gemini-notebook').name, 'an alias renames nothing');
assert.notEqual(graph.nodes['entry:gemini-notebook'].label, 'NotebookLM', 'an alias renames nothing');
assert.throws(() => parseExploreWordConfig({...parserFixture, kinds: {More: 'unknown'}}), /unknown word kind/);
assert.throws(() => parseExploreWordConfig({...parserFixture, kinds: {Ghost: 'idea'}}), /unused word Ghost/);
assert.throws(() => parseExploreWordConfig({...parserFixture, starters: {...parserFixture.starters, tools: [{label: 'Tool', node: '?'}]}}), /resolved existing Hub node/);
for (const row of eligible) {
  const node = graph.nodes[`entry:${row.id}`];
  if (!node) {
    assert.ok(!row.pick, `${row.id} is an editorial recommendation and must be discoverable`);
    continue;
  }
  assert.ok(node.label === row.name || node.aliases?.includes(row.name), 'short display aliases retain the original searchable name');
  assert.equal(node.href, row.href);
  assert.equal(node.cost ?? null, row.cost);
  assert.equal(node.logo ?? null, row.logo);
  assert.ok(node.related.includes(`topic:${row.topics[0]}`) || node.related.some((id) => graph.nodes[id].kind === 'category'), `${row.name} leads back into the ecosystem`);
}
assert.ok(eligible.length > nodes.filter((node) => node.id.startsWith('entry:')).length, 'the full inventory stays on Landscape rather than being cloned');
for (const row of model.rows.filter((row) => !row.live || !nameableAtBuild(model, row))) {
  assert.equal(graph.nodes[`entry:${row.id}`], undefined, `${row.id} is not a live discovery recommendation`);
}

const seenKinds = new Set();
for (const node of nodes) {
  seenKinds.add(node.kind);
  assert.equal(graph.nodes[node.id], node, `${node.id} is the canonical node`);
  assert.ok(node.label && node.description, `${node.id} has a name and useful introduction`);
  assert.ok(node.description.length <= 220, `${node.id} keeps the panel readable`);
  assert.ok(node.children.length + node.related.length > 0, `${node.id} never ends discovery`);
  assert.ok(node.related.length <= 8, `${node.id} keeps related ideas manageable`);
  assert.ok(['tool', 'idea', 'goal', 'organization'].includes(node.wordKind), `${node.id} uses the cloud legend`);
  assert.ok(!('resources' in node), 'cards share node ids instead of copying titles, links and logos');
  assert.ok(node.card, `${node.id} has a word card`);
  for (const edge of [...node.children, ...node.related]) {
    assert.ok(graph.nodes[edge], `${node.id} → ${edge} resolves`);
    assert.notEqual(node.id, edge, `${node.id} does not point to itself`);
  }
  const card = node.card;
  const cardIds = [...(card.curated ?? []), ...(card.learning ?? []), ...(card.organizations ?? []), ...(card.similar ?? []), ...(card.ideas ?? []), ...(card.people ?? []), ...(card.access ?? []).map((route) => route.id), ...(card.first?.id ? [card.first.id] : [])];
  for (const id of cardIds) assert.ok(graph.nodes[id]?.href, `${node.id} card word ${id} opens another real Hub-backed card`);
  if (card.first && !card.first.id) {
    // An area's heading activity: a section of a page, with its own facts.
    assert.equal(node.kind, 'topic', `${node.id}: only an area's guide names a heading activity`);
    assert.ok(card.first.href?.includes('#') && card.first.title && card.first.time, `${node.id}: a heading activity carries its link, title and time`);
  } else if (card.first && node.kind === 'topic') {
    assert.ok(graph.nodes[card.first.id]?.href, `${node.id}: its first activity is a page the cloud holds`);
  } else if (card.first) {
    assert.equal(graph.nodes[card.first.id].kind, 'tutorial', 'Try this first is one tutorial');
    assert.ok(card.first.time && card.first.device, 'the first tutorial states its own time and device');
    const facts = activityFacts(input.docSources[graph.nodes[card.first.id].href]);
    assert.equal(card.first.time, facts.time);
    assert.equal(card.first.device, facts.device);
  }
  for (const route of card.access ?? []) {
    assert.ok(route.eligibility, 'an access route states who can use or apply for it');
    assert.notEqual(graph.nodes[route.id].cost, 'paid', 'ordinary paid API billing is not presented as a free or cheaper route');
    if (node.id.startsWith('entry:') && !route.id.startsWith('access:')) {
      const source = sourceById.get(node.id.slice(6));
      const linkedRows = input.docPageLinks.find((page) => page.permalink === node.href)?.rowIds ?? [];
      const authoredHrefs = ['learn', 'evidence', 'about', 'mentionedIn'].flatMap((field) => (source?.[field] ?? []).map((link) => link.href ?? link.permalink));
      const offerMentionsTool = input.docPageLinks.some((page) => page.permalink === graph.nodes[route.id].href && page.rowIds.includes(node.id.slice(6)));
      assert.ok(linkedRows.includes(route.id.slice(6)) || offerMentionsTool || authoredHrefs.includes(graph.nodes[route.id].href), `${node.label} access offer ${graph.nodes[route.id].label} has an authored product relationship, not just a shared topic`);
    }

  }
  for (const id of card.people ?? []) {
    assert.equal(graph.nodes[id].kind, 'person', 'people have their own cards');
    assert.ok(input.people.some((person) => `person:${person.id}` === id), 'people come from the existing People map');
  }
  assert.ok(!('facts' in node) && !('live' in node) && !('stats' in node), 'deferred facts and statistical model internals never ship');
}
for (const kind of ['topic', 'pillar', 'category', 'concept', 'tool', 'resource', 'opportunity', 'tutorial', 'guide']) assert.ok(seenKinds.has(kind), `the ecosystem includes ${kind}`);

// The organization words reuse the same reviewed union/exclusions as their
// complete /made-by pages. No example-name list or generic GitHub host rule.
assert.deepEqual(graph.organizations, input.entities.filter((entity) => entity.members.some((id) => graph.nodes[`entry:${id}`])).map((entity) => `organization:${entity.slug}`));
for (const entity of input.entities) {
  const node = graph.nodes[`organization:${entity.slug}`];
  if (!node) continue;
  // A cloud word may name it more plainly ("Anthropic" for the /made-by page
  // "Anthropic and Claude"); the page's title stays searchable.
  assert.ok(node.label === entity.name || node.aliases?.includes(entity.name), `${entity.slug} keeps its page title`);
  // An organization in Explore's own registry with no /made-by page (Meta,
  // 2026-10-22) names its official site instead.
  assert.equal(node.href, entity.hubPage === false ? entity.href : `/made-by/${entity.slug}`);
  // Since 2026-10-22 every reviewed member that can be named is on the canvas,
  // so the organization lists all it makes (Google showed 8 of 49 before).
  const nameable = entity.members.filter((id) => model.rows.some((row) => row.id === id && row.live && nameableAtBuild(model, row)));
  assert.deepEqual(new Set(nameable.map((id) => `entry:${id}`).filter((id) => !graph.nodes[id])), new Set(), `every nameable ${entity.slug} member is on the canvas`);
  assert.equal(node.wordKind, 'organization');
  assert.deepEqual(new Set(node.children), new Set(entity.members.map((id) => `entry:${id}`).filter((id) => graph.nodes[id])));
  for (const id of node.children) assert.ok(graph.nodes[id].card.organizations.includes(node.id), `${id} can return to its reviewed organization`);
}
assert.throws(() => projectDiscovery(model, {...options, entities: []}), /unknown Hub node organization:/, 'featured organizations must use reviewed entity data');
const noOrganizations = structuredClone(configured);
noOrganizations.words = noOrganizations.words.filter((word) => !word.node.startsWith('organization:'));
noOrganizations.featured = noOrganizations.featured.filter((word) => !word.node.startsWith('organization:'));
const withoutOrganizations = projectDiscovery(model, {...options, wordConfig: noOrganizations, entities: []});
assert.deepEqual(withoutOrganizations.organizations, [], 'removing reviewed entities removes organization words');
assert.ok(!Object.keys(withoutOrganizations.nodes).some((id) => id.startsWith('organization:')));
const excludedEntity = input.entities.find((entity) => entity.members.length > 2);
const removedMember = excludedEntity.members.find((id) => graph.nodes[`entry:${id}`]);
assert.ok(removedMember);
const withoutMember = projectDiscovery(model, {...options, entities: input.entities.map((entity) => entity === excludedEntity ? {...entity, members: entity.members.filter((id) => id !== removedMember)} : entity)});
assert.ok(!withoutMember.nodes[`organization:${excludedEntity.slug}`].children.includes(`entry:${removedMember}`), 'reviewed membership changes immediately reach the canvas');
assert.ok(!withoutMember.nodes[`entry:${removedMember}`].card.organizations?.includes(`organization:${excludedEntity.slug}`), 'an excluded member loses the reciprocal organization claim');

// Every non-empty shelf can unfold its real purpose groups and entries; the
// data, rather than an authored example journey, defines these levels.
for (const shelf of model.shelves.filter((shelf) => eligible.some((row) => row.shelf === shelf.key))) {
  const node = graph.nodes[`shelf:${shelf.key}`];
  assert.ok(node);
  const group = graph.nodes[`group:${shelf.pillar}/${shelf.group}`];
  if (group) assert.ok(group.children.includes(node.id), `${group.label} unfolds ${node.label}`);
  assert.ok(node.children.some((id) => graph.nodes[id].kind === 'category'), `${node.label} offers a deeper purpose or track`);
}
for (const group of model.groups) {
  const node = graph.nodes[`group:${group.pillar}/${group.key}`];
  if (node) assert.equal(node.href, `/landscape#${group.pillar}-${group.key}`, `${node.label} opens its exact group in Landscape`);
}

// One "Do this first" per area everywhere (review 2026-11-12): the word's
// lanes name the very activity the area's guide and the map's dossier name,
// and an area whose guide names none borrows none.
for (const key of model.topicKeys) {
  const chapter = model.sections.areaChapters.areas[key]?.doFirst ?? null;
  const first = graph.nodes[`topic:${key}`].card.first ?? null;
  const firstHref = first ? first.href ?? graph.nodes[first.id]?.href : null;
  assert.equal(firstHref, chapter?.href ?? null, `${key}: the lanes' "do this first" is the guide's own`);
}

const mentionedTutorials = input.docPageLinks.filter((page) => page.section === 'tutorial' && !page.mountsShelf && page.rowIds.some((id) => graph.nodes[`entry:${id}`]));
for (const page of mentionedTutorials) {
  const tutorialId = `doc:${page.permalink}`;
  for (const id of page.rowIds.filter((id) => graph.nodes[`entry:${id}`])) {
    const node = graph.nodes[`entry:${id}`];
    const tutorialReachable = node.related.includes(tutorialId) || node.card.first?.id === tutorialId;
    // A row may be mentioned in many tutorials; cap the panel while keeping
    // the tutorial itself directly searchable and linked back to that row.
    assert.ok(tutorialReachable || graph.nodes[tutorialId]?.related.includes(node.id) || graph.nodes[tutorialId]?.related.some((id) => id.startsWith('topic:')), `${page.title} stays connected to ${node.label}`);
  }
}
for (const term of model.glossary) {
  const node = graph.nodes[`term:${term.anchor}`];
  assert.ok(node.label === term.heading || node.aliases?.includes(term.heading));
  assert.equal(node.href, `${model.glossaryPermalink}#${term.anchor}`);
}
const area = model.topicKeys[0];
const scoped = projectDiscovery(model, {...options, area});
assert.deepEqual(scoped.roots, graph.roots, 'an area parameter never substitutes automatically generated cloud words for the YAML');
assert.deepEqual(scoped.nodes, graph.nodes, 'scoping changes the doorway, so connections can cross into other areas');

// Real product pages provide all requested sections without inventing
// offers, tutorial timing, device support or product-specific people.
const chatgpt = graph.nodes['entry:chatgpt'];
const codex = graph.nodes['entry:openai-codex'];
const claude = graph.nodes['entry:claude'];
const full = projectDiscovery(model, {...options, allEntries: true});
for (const id of ['chatgpt-for-teachers', 'chatgpt-for-academic-researchers']) {
  assert.ok(full.nodes['entry:chatgpt'].card.opportunities.includes(`entry:${id}`), 'a link to a specific mounted opportunity retains its entry fragment');
}
for (const id of ['cursor-ambassadors', 'cursor-campus-leads', 'cursor-hackathon-workshop-support']) {
  assert.ok(full.nodes['entry:cursor'].card.opportunities.includes(`entry:${id}`), 'unknown-cost community opportunities remain available to full tool guides');
}
assert.ok(graph.nodes['entry:github-copilot'].card.learning.includes('entry:github-copilot-screen-reader-guide'), 'an exact typed documentation link retains its canonical learning guide without a duplicate about edge');
assert.ok(chatgpt.card.opportunities.includes('entry:chatgpt-for-academic-researchers'), 'the compact discovery card retains the directly linked researcher programme');
assert.deepEqual(graph.featured, configured.featured.map((word) => word.node), 'the opening mix follows YAML rather than catalogue order');
for (const word of configured.words) assert.equal(graph.nodes[word.node].wordWeight, word.weight, 'editorial emphasis comes only from YAML');
assert.throws(() => parseExploreWordConfig({...parserFixture, prominence: {Tool: 99}}), /invalid prominence/);
// CHANGED 2026-11-01 (words and aliases): the homepage's "Start with a word
// you know" is computed from this graph (homeStartWords, written by
// plugins/explore-pages.js), no longer copied into src/pages/index.tsx as
// START_WORDS.
// CHANGED 2026-11-11 (the homepage as the catalogue's front desk): it is the
// cloud's WHOLE opening — every featured word of the YAML, in the cloud's
// order — where it was the ten of prominence 4 and 5; each with the node it
// opens, the label, kind and weight the cloud draws it with, and what it is
// in one sentence, the first sentence of the card it opens. An organization
// is a start word now (the homepage draws its diamond); a kind the homepage
// has no shape for still fails the build and says what to do.
{
  const {homeStartWords, START_WORD_KINDS, projectDiscoveryWithDetails} = require('../plugins/lib/explore-discovery-input.js');
  const {details} = projectDiscoveryWithDetails(model, input, options.exploreLinks, {siteDir: root});
  const start = homeStartWords(graph, details);
  assert.deepEqual(START_WORD_KINDS, ['tool', 'idea', 'goal', 'organization'], 'the four shapes the homepage draws');
  assert.deepEqual(start.map((word) => word.node), configured.featured.map((word) => word.node),
    'the start words are the cloud\'s opening words, all of them, in featured order');
  for (const word of start) {
    assert.deepEqual(Object.keys(word), ['label', 'node', 'kind', 'weight', 'what'], `${word.label}: the homepage module carries only what the page draws`);
    const node = graph.nodes[word.node];
    // The cloud's own size for a word with no prominence (ExploreDiscovery's data-weight).
    assert.deepEqual([word.label, word.kind, word.weight], [node.label, node.wordKind, node.wordWeight ?? (node.kind === 'topic' ? 3 : 2)], `${word.label}: drawn as the cloud draws it`);
    assert.ok(START_WORD_KINDS.includes(word.kind), `${word.label}: a kind the homepage has a shape for`);
    assert.ok(word.what.length >= 20 && /[.!?]$/.test(word.what), `${word.label}: one sentence saying what it is, got ${JSON.stringify(word.what)}`);
    assert.ok(details[word.node].what.startsWith(word.what), `${word.label}: the sentence its card opens with`);
    assert.doesNotMatch(word.what, /grouped under .+ in the Hub|by purpose, then open an entry/, `${word.label}: never a placeholder`);
  }
  assert.ok(start.length >= 20, 'the hero draws a cloud, not a strip');
  assert.equal(new Set(start.map((word) => word.weight)).size, 4, 'four sizes: anchors, prominent words, standard words and the rest');
  assert.ok(start.some((word) => word.kind === 'organization'), 'an organization the cloud opens with is a start word');
  assert.ok(JSON.stringify(start).length < 12 * 1024, 'a few KB: the module ships with the homepage');
  // Without the details a word still has its label and shape, and no sentence.
  assert.ok(homeStartWords(graph).every((word) => word.what === ''));
  const unknown = structuredClone(graph);
  unknown.nodes[unknown.featured[0]].wordKind = 'person';
  assert.throws(() => homeStartWords(unknown, details), /homepage draws only tool, idea, goal, organization/, 'a featured word in a shape the homepage cannot draw fails the build');
  assert.throws(() => homeStartWords({...graph, featured: []}, details), /would have no start words/, 'a word file with no featured word fails instead of emptying the cloud');
}
for (const id of ['cmu-11-768-ai-agents', 'stanford-cs329z-engineering-ai-agents']) {
  assert.equal(graph.nodes[`entry:${id}`].card.first, undefined, 'a specific advanced course cannot inherit an unrelated beginner chat task from its topic');
}
assert.ok(graph.nodes['organization:openai'].children.includes(codex.id), 'organization membership maps a Hub page slug back to its canonical catalogue id');
assert.ok(codex.card.organizations.includes('organization:openai'), 'Codex reaches its existing organization collection');
assert.equal(codex.card.learning[0], 'entry:openai-academy-get-started-with-codex', 'an existing official tool-specific course is surfaced before broader learning links');
for (const node of [chatgpt, codex, claude]) {
  assert.ok(node.card.first && node.card.access?.length && node.card.similar?.length && node.card.ideas?.length && node.card.people?.length, `${node.label} has every requested data-backed section`);
  assert.equal((node.card.fullGuide ?? node.href), eligible.find((row) => `entry:${row.id}` === node.id).href, 'the full guide is the canonical existing page');
}
assert.ok(chatgpt.card.similar.includes(codex.id), 'ChatGPT can open Codex within its card');
// A tool card's hops to other shelves are the first two Tools tab tools that
// share a topic, in the word file's order. Version 2 put Gemini ahead of
// Claude (2026-10-22), so Codex's card now opens ChatGPT and Gemini; its
// Explore panel lists Claude Code and the other terminal agents as Similar
// tools (scripts/test-explore-connections.mjs).
const codexRow = model.rows.find((row) => row.id === 'openai-codex');
const crossShelf = configured.starters.tool.map((word) => word.node).filter((id) => {
  const other = model.rows.find((row) => `entry:${row.id}` === id);
  return graph.nodes[id]?.kind === 'tool' && other && other.shelf !== codexRow.shelf && other.topics.some((topic) => codexRow.topics.includes(topic));
}).slice(0, 2);
assert.equal(crossShelf.length, 2);
assert.ok(crossShelf.every((id) => codex.card.similar.includes(id)), 'Codex can open the first two Tools tab tools on other shelves within its card');
assert.ok(codex.card.access.some((route) => route.id === 'entry:openai-codex-for-students' && /United States|Canada/.test(route.eligibility)), 'Codex retains its actual country-limited student offer');
assert.ok(claude.card.access.some((route) => /18/.test(route.eligibility)), 'Claude access retains its minimum-age requirement');
assert.ok(graph.nodes['person:tibo-sottiaux'] && codex.card.people.includes('person:tibo-sottiaux'), 'Codex follows the people its own guide explicitly names');

// Authored mentions take precedence when selecting the one first tutorial.
// A synthetic product source with no links isolates that relationship from
// the product's normal source-page links.
const fixtureRow = eligible.find((row) => row.pick && row.pillar === 'tools');
const fixturePages = input.docPageLinks.filter((page) => page.section === 'tutorial' && graph.nodes[`doc:${page.permalink}`] && activityFacts(input.docSources[page.permalink])?.device).slice(0, 4);
assert.equal(fixturePages.length, 4);
const fixtureLandscape = structuredClone(input.landscape);
const fixtureItem = fixtureLandscape.categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items)).find((item) => item.id === fixtureRow.id);
fixtureItem.mentionedIn = fixturePages.map((page) => ({permalink: page.permalink, title: page.title}));
const explicitFixture = projectDiscovery(model, {...options, landscape: fixtureLandscape, docSource: (href) => href === fixtureRow.href ? '' : options.docSource(href)}).nodes[`entry:${fixtureRow.id}`];
assert.equal(explicitFixture.card.first.id, `doc:${fixturePages[0].permalink}`, 'the first explicit tutorial stays ahead of broad topic suggestions');

const unlinkedLandscape = structuredClone(input.landscape);
for (const item of unlinkedLandscape.categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items))) {
  if (item.id === fixtureRow.id) { item.learn = []; item.mentionedIn = []; }
  if (item.aboutRows) item.aboutRows = item.aboutRows.filter((row) => row.id !== fixtureRow.id);
}
const unlinked = projectDiscovery(model, {...options, landscape: unlinkedLandscape,
  docPageLinks: input.docPageLinks.map((page) => ({...page, rowIds: (page.rowIds ?? []).filter((id) => id !== fixtureRow.id)})),
  docSource: (href) => href === fixtureRow.href ? '' : options.docSource(href),
});
assert.equal(unlinked.nodes[`entry:${fixtureRow.id}`].card.first, undefined, 'a tool cannot borrow a timed activity solely because it shares a topic');

// A glossary anchor cannot borrow a tutorial from another term. The first
// control inserts a link into the whole-page source; the positive control
// gives that same link to the selected term's own parsed relationships.
const vibeId = 'term:vibe-coding';
const unrelatedTutorial = fixturePages.find((page) => `doc:${page.permalink}` !== graph.nodes[vibeId].card.first?.id);
assert.ok(unrelatedTutorial);
const unrelatedId = `doc:${unrelatedTutorial.permalink}`;
const pageSourceControl = projectDiscovery(model, {...options, docSource: (href) => href === model.glossaryPermalink
  ? `[Unrelated tutorial](${unrelatedTutorial.permalink})\n\n${options.docSource(href)}` : options.docSource(href)});
assert.deepEqual(pageSourceControl.nodes[vibeId].card, graph.nodes[vibeId].card, "an unrelated glossary-wide tutorial cannot change Vibe coding's card");
const ownTermControl = {...model, glossary: model.glossary.map((term) => term.anchor === 'vibe-coding'
  ? {...term, internalLinks: [...term.internalLinks, {text: 'Own tutorial', href: unrelatedTutorial.permalink}]} : term)};
assert.equal(projectDiscovery(ownTermControl, options).nodes[vibeId].card.first.id, unrelatedId, 'a tutorial authored in the term itself is a valid first step');

// Since 2026-10-22 the route ships an index (plugins/lib/explore-discovery-input.js
// discoveryIndex) and each node's panel loads from a detail bucket
// (plugins/explore-details.js), so the full graph above is build-only. What a
// reader downloads up front is the index: 124 KiB at 1,541 nodes, down from the
// 207 KiB route module that carried every card. Each bucket is opened alone.
const {discoveryIndex, discoveryOptions, projectDiscoveryWithDetails} = require('../plugins/lib/explore-discovery-input.js');
const {detailBuckets} = require('../plugins/explore-details.js');
// Measured as /explore ships it: Explore's own options (every guided tool and
// chat assistant on the canvas), not this test's sample.
const shipped = projectDiscovery(model, discoveryOptions(input, options.exploreLinks));
const bytes = gzipSync(JSON.stringify(discoveryIndex(shipped, {buckets: 24})), {level: 9}).length;
// 140 -> 150 KiB on 2026-10-23 (integration/2026-10-22): every organization
// now lists all its reviewed members (worktree-pages added 144 maker links,
// 315 -> 459) and the learning pass added 93 rows (it had raised the old 205
// KiB graph ceiling to 215 for them). The index measured 143.3 KiB at 1,725
// nodes, 127.0 at 1,570 before the merges; the route ships no cards.
// 150 -> 155 KiB on 2026-11-11 (whole-site round). The base measured 147.9
// KiB at 1,772 nodes. The round's content added 13 nodes (149.5 KiB), and the
// Explore stage gave each cloud word the cloud words its card relates to
// (`near`, already limited to words in the cloud), which the hover needs
// before any detail bucket loads (149.7 KiB on its own). Merged, the index
// measured 151.3 KiB at 1,785 nodes. The route still ships no cards.
assert.ok(bytes < 155 * 1024, 'the shipped discovery index stays within its measured 155 KiB ceiling');
const {details: shippedDetails} = projectDiscoveryWithDetails(model, input, options.exploreLinks);
const largestBucket = Math.max(...detailBuckets(shippedDetails).map((bucket) => gzipSync(JSON.stringify(bucket), {level: 9}).length));
assert.ok(largestBucket < 32 * 1024, `one opened detail bucket stays small (${(largestBucket / 1024).toFixed(1)} KiB)`);
// Round 3 (E4, convention 9): an opportunity's own card says who can apply,
// in eligibilityWords' words, and an editors' pick (a row with a landmark
// and a recommendedFor line) its reason, quoted from the record. Both are
// card-only: the index a reader downloads up front carries neither.
const {eligibilityWords} = require('../plugins/lib/explore-words.js');
const shippedIndex = discoveryIndex(shipped, {buckets: 24});
let opportunities = 0;
let picks = 0;
for (const row of model.rows) {
  const card = shipped.nodes[`entry:${row.id}`];
  if (!card) continue;
  if (row.pillar === 'opportunities') {
    opportunities += 1;
    assert.equal(card.who, eligibilityWords(row).join(' · '), `${row.id}: who can apply, in the maps' words`);
  } else assert.equal(card.who, undefined, `${row.id}: only an opportunity says who can apply`);
  if (row.landmark && row.recommendedFor) {
    picks += 1;
    assert.equal(card.pick?.recommendedFor, row.recommendedFor.replace(/\s+/g, ' ').trim(), `${row.id}: its reason quoted from the record`);
  } else assert.equal(card.pick, undefined, `${row.id}: no pick without an editor's landmark and reason`);
}
assert.ok(opportunities > 50 && picks > 50, `opportunities (${opportunities}) and picks (${picks}) are on the canvas`);
assert.equal(shipped.nodes['entry:github-student-developer-pack'].pick?.recommendedFor, 'Students who can verify enrollment and want the free developer offers', 'the Student Developer Pack is an editors\' pick, with its reason');
for (const node of Object.values(shippedIndex.nodes)) {
  assert.ok(!('who' in node) && !('pick' in node) && !('cardWho' in node), `${node.id}: who can apply and a pick's reason stay out of the index`);
}

// Round 3 refinement (critique fix 4): the word's own card says who can
// apply whole. The maps' line (node.who, kept for lists) cut 40 of 202
// opportunities mid-clause and named only a group for 75 whose record names
// the institutions or countries. The card's words: the few words for the
// record's groups and countries, then the record's own words in full.
const {reduceInline} = require('../plugins/lib/explore-model.js');
const recordText = (text) => reduceInline(String(text ?? '')).replace(/\s+/g, ' ').trim();
let cut = 0;
let grouped = 0;
for (const row of model.rows) {
  const node = shipped.nodes[`entry:${row.id}`];
  if (!node || row.pillar !== 'opportunities') continue;
  const {who, whoRecord} = node.cardWho ?? {};
  assert.ok(who || whoRecord, `${row.id}: its card says who can apply`);
  if (who) assert.ok(node.who.startsWith(who) && !who.endsWith('…'), `${row.id}: the card's few words are the maps' own, uncut ("${who}")`);
  const record = recordText(row.region) || recordText(row.eligibility);
  assert.equal(whoRecord ?? '', record, `${row.id}: the record's words in full, its region first`);
  // Where the maps' line ends mid-clause, the card carries the clause whole.
  const last = node.who.split(' · ').at(-1);
  if (last.endsWith('…')) {
    cut += 1;
    assert.ok(whoRecord?.replace(/^["'“‘]+/, '').startsWith(last.slice(0, -1).replace(/^["'“‘]+/, '').trimEnd()), `${row.id}: the cut line "${last}" is whole on the card`);
  }
  if (row.audience.some((group) => group !== 'anyone') && row.region) {
    grouped += 1;
    assert.ok(who?.startsWith('For ') && whoRecord === recordText(row.region), `${row.id}: a group and the record's region both`);
  }
}
// This test's model has no evidence facts (only the region cuts, 11 on
// 2026-10-27; the site's 40 include 29 cut eligibility facts).
assert.ok(cut >= 10 && grouped > 50, `cut lines (${cut}) and grouped rows with a region (${grouped}) are on the canvas`);
assert.match(shipped.nodes['entry:microsoft-copilot-bounty'].cardWho.whoRecord, /current or recent Microsoft employees\.$/, 'the Copilot Bounty keeps its employee exclusion');
assert.deepEqual(shipped.nodes['entry:chatgpt-for-academic-researchers'].cardWho.who, 'For researchers');
assert.match(shipped.nodes['entry:chatgpt-for-academic-researchers'].cardWho.whoRecord, /^Applicants must be at a participating institution in an OpenAI-supported country/, 'a group and the record\'s own condition');
// Critique fix 5: a pick reads as the Navigator's does. A tool's own region
// in full, never on an opportunity's pick (its card says who can apply just
// above); the day it was judged only when the record carries one.
for (const row of model.rows) {
  const pick = shipped.nodes[`entry:${row.id}`]?.pick;
  if (!pick) continue;
  const source = sourceById.get(row.id);
  const region = row.pillar === 'opportunities' ? '' : recordText(source?.access?.region);
  assert.equal(pick.where ?? '', region, `${row.id}: a pick's region is its record's, for a tool or a course only`);
  const reviewed = row.landmarkReviewed ?? source?.landmarkReviewed;
  if (pick.reviewed) assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(pick.reviewed) && reviewed?.startsWith(pick.reviewed), `${row.id}: reviewed as recorded`);
  else assert.ok(!reviewed, `${row.id}: its record's landmarkReviewed reaches the card`);
}
assert.equal(shipped.nodes['entry:chatgpt'].pick?.where, 'OpenAI-supported countries and territories', 'ChatGPT\'s pick says where, as the Opportunity Navigator\'s does');

// Critique fix 1: what the card shows reaches the chunk a reader loads.
// connectDiscovery copies only the fields it names; withCardFacts adds who
// can apply, the pick and an organization's Ways-in notes.
const {withCardFacts} = require('../plugins/lib/explore-discovery.js');
const cardFacts = (details, label) => {
  for (const row of model.rows) {
    const id = `entry:${row.id}`;
    if (!details[id]) continue;
    if (row.pillar === 'opportunities') assert.ok(details[id].who || details[id].whoRecord, `${label}: ${id}'s detail says who can apply`);
    if (row.landmark && row.recommendedFor) assert.deepEqual(details[id].pick, shipped.nodes[id].pick, `${label}: ${id}'s detail carries its pick`);
  }
  const ways = details['organization:github'].groups.find((group) => group.type === 'ways-in');
  assert.ok(ways.items.length > 0 && ways.items.every((item) => !shipped.nodes[item]?.who || ways.notes?.[item] === shipped.nodes[item].who), `${label}: GitHub's ways in say who can apply to each, in the maps' line`);
};
cardFacts(withCardFacts(shipped, structuredClone(shippedDetails)), 'withCardFacts');
// The build's own chunks (plugins/explore-details.js). Until
// plugins/lib/explore-discovery-input.js returns
// `withCardFacts(discovery, details)`, this fails here, loudly, instead of a
// build quietly dropping "Who can apply", the pick and the Ways-in notes.
cardFacts(shippedDetails, 'projectDiscoveryWithDetails (wire withCardFacts into plugins/lib/explore-discovery-input.js)');
console.log(`test-explore-discovery: ${nodes.length} nodes, ${graph.roots.length} starting keywords, ${graph.roots.length} authored starters and ${graph.more.length} more words, connected cards, real relationships, no dead ends; ${(bytes / 1024).toFixed(1)} KiB gzip`);
