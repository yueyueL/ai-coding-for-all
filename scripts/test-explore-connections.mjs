// CHECK — every /explore node's panel (plugins/lib/explore-connections.js):
//
//   - every node has details, a meaning that is not a placeholder, and a
//     full-page link whose label names where it goes;
//   - every related item sits in a typed group (a relation and its title),
//     never more than 8 to a group, never the node itself, always a node;
//   - every node has at least 3 related items;
//   - a catalogue entry names its maker and, when the catalogue has one, its
//     official link;
//   - "Ideas behind it" comes from authored links only: no glossary word a
//     page merely mentions (ChatGPT's once held HTML);
//   - an organization's groups hold only its reviewed members;
//   - one relation per section, every maker shown, each item listed once,
//     and "Try this first" never repeated inside a section;
//   - the output is the same on every run.
//
// The checker is first shown catching planted defects, so its verdict on the
// real graph can be trusted.
//
//   node scripts/test-explore-connections.mjs   (after a build: reads .docusaurus)

import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const explore = require('../plugins/explore-pages.js');
const {projectDiscoveryWithDetails} = require('../plugins/lib/explore-discovery-input.js');
const {exploreLinksFor} = require('../plugins/explore-details.js');
const {MAX_PER_GROUP, MIN_RELATED} = require('../plugins/lib/explore-connections.js');

const input = explore.readExploreInputs(root, explore.readGenerated(path.join(root, '.docusaurus')));
const model = explore.buildCheckedModel(input);
const links = exploreLinksFor(model, input);
const {discovery, details} = projectDiscoveryWithDetails(model, input, links);
const nodes = discovery.nodes;

const PLACEHOLDER = /^(Products and resources grouped under .+ in the Hub|Explore .+ by purpose, then open an entry or follow a related idea|Read .+ on the Hub)\.$/;

function problemsOf(nodes, details, entities) {
  const problems = [];
  const membersOf = new Map(entities.map((entity) => [`organization:${entity.slug}`, new Set(entity.members.map((id) => `entry:${id}`))]));
  for (const [id, node] of Object.entries(nodes)) {
    const detail = details[id];
    if (!detail) { problems.push(`${id}: no details`); continue; }
    if (!detail.what || PLACEHOLDER.test(detail.what)) problems.push(`${id}: no meaning`);
    if (!detail.page?.href || !detail.page?.label || /^Open full (guide|page)$/.test(detail.page.label)) problems.push(`${id}: the full-page link does not say where it goes`);
    const related = new Set();
    // One section per relation: two "Part of" sections read as a mistake.
    const types = detail.groups.map((group) => group.type);
    if (new Set(types).size !== types.length) problems.push(`${id}: two groups of one relation`);
    // The panel shows the maker in "What it is" and hides the made-by group,
    // so a made-by group without a maker would never be seen.
    if (types.includes('made-by') && !detail.maker) problems.push(`${id}: a maker the panel never shows`);
    // "Try this first" is shown once, above the sections.
    if (detail.first && detail.groups.some((group) => group.items.includes(detail.first.id))) problems.push(`${id}: repeats its first activity in a section`);
    const listed = detail.groups.flatMap((group) => group.items);
    for (const item of new Set(listed.filter((item, at) => listed.indexOf(item) !== at))) problems.push(`${id}: lists ${item} in two sections`);
    for (const group of detail.groups) {
      if (!group.type || !group.title) problems.push(`${id}: an untyped group`);
      if (group.items.length > MAX_PER_GROUP) problems.push(`${id}: ${group.items.length} items in ${group.title}`);
      for (const item of group.items) {
        if (item === id) problems.push(`${id}: lists itself in ${group.title}`);
        if (!nodes[item]) problems.push(`${id}: ${group.title} names ${item}, which is not a node`);
        related.add(item);
      }
      if (membersOf.has(id) && ['tools', 'learn', 'ways-in'].includes(group.type)) {
        for (const item of group.items) if (!membersOf.get(id).has(item)) problems.push(`${id}: ${item} is not a reviewed member`);
      }
    }
    if (related.size < MIN_RELATED) problems.push(`${id}: ${related.size} related`);
    if (id.startsWith('entry:') && !detail.maker) problems.push(`${id}: no maker`);
    if (id === 'entry:chatgpt' && detail.groups.some((group) => group.type === 'ideas' && group.items.includes('term:html'))) problems.push(`${id}: a mentioned word became an idea`);
  }
  return problems;
}

// The checker catches what it claims to.
const planted = structuredClone(details);
const [anyId] = Object.keys(planted);
planted[anyId].groups.push({type: '', title: 'Untyped', items: Object.keys(nodes).slice(0, MAX_PER_GROUP + 1)});
planted['entry:chatgpt'].groups.push({type: 'ideas', title: 'Ideas behind it', items: ['term:html']});
planted['entry:chatgpt'].page = {href: '/docs/tools/chat-assistants/chatgpt', label: 'Open full guide'};
planted['entry:claude'].groups.push({type: 'part-of', title: 'Part of', items: ['pillar:tools']}, {type: 'part-of', title: 'Part of', items: ['pillar:resources']});
delete planted['access:chatgpt'].maker;
const withFirst = Object.keys(planted).find((id) => planted[id].first && planted[id].groups.length);
planted[withFirst].groups[0].items = [planted[withFirst].first.id, ...planted[withFirst].groups[0].items];
planted['entry:claude-code'].groups.push({type: 'learn-more', title: 'Read next', items: [planted['entry:claude-code'].groups.find((group) => group.type === 'similar').items[0]]});
const plantedProblems = problemsOf(nodes, planted, input.entities);
assert.ok(plantedProblems.some((problem) => problem.includes('untyped group')), 'an untyped group is caught');
assert.ok(plantedProblems.some((problem) => problem.includes(`${MAX_PER_GROUP + 1} items`)), 'an over-full group is caught');
assert.ok(plantedProblems.some((problem) => problem.includes('mentioned word became an idea')), 'a mentioned word as an idea is caught');
assert.ok(plantedProblems.some((problem) => problem.includes('does not say where it goes')), 'an unlabelled full-page link is caught');
assert.ok(plantedProblems.includes('entry:claude: two groups of one relation'), 'a repeated relation is caught');
assert.ok(plantedProblems.includes('access:chatgpt: a maker the panel never shows'), 'a hidden maker is caught');
assert.ok(plantedProblems.includes(`${withFirst}: repeats its first activity in a section`), 'a repeated first activity is caught');
assert.ok(plantedProblems.some((problem) => problem.startsWith('entry:claude-code: lists ') && problem.endsWith(' in two sections')), 'an item in two sections is caught');

// The real graph.
const problems = problemsOf(nodes, details, input.entities);
assert.deepEqual(problems, [], `every Explore panel meets its minimum:\n  ${problems.slice(0, 40).join('\n  ')}`);

// Entries with an official link in the catalogue carry it.
const officialOf = new Map();
for (const category of input.landscape.categories) for (const shelf of category.subcategories) for (const item of shelf.items) officialOf.set(item.id, item.officialUrl ?? item.primarySourceUrl);
const missingOfficial = Object.keys(nodes).filter((id) => id.startsWith('entry:') && officialOf.get(id.slice(6)) && !details[id].official);
assert.deepEqual(missingOfficial, [], 'every entry shows the official link the catalogue has');

// Named nodes from the brief.
assert.equal(details['entry:meta-ai'].maker?.id, 'organization:meta', 'Meta AI is made by Meta');
assert.ok(details['organization:meta'].groups.some((group) => group.type === 'tools' && group.items.includes('entry:meta-ai')), 'Meta lists Meta AI');
assert.equal(details['organization:meta'].page.external, true, 'Meta has no /made-by page, so its link is its official site and says so');
assert.equal(details['entry:chatgpt'].page.label, 'Open the ChatGPT guide');
for (const id of ['entry:chatgpt', 'entry:meta-ai', 'organization:google', 'organization:meta']) {
  assert.ok(details[id].groups.length >= 2, `${id} has typed sections`);
}
// A tool's free and affordable access is offered by the tool's maker.
assert.equal(details['access:chatgpt'].maker?.id, 'organization:openai', 'ChatGPT access names OpenAI');

// Without a reviewed maker, the panel names where it is published: on a code
// host that is the account, never the host's own pages.
// Checked over every such entry, not named ones: maker links move entries to
// reviewed organizations as /made-by grows (2026-10-23: the LLM Evaluation
// Guidebook became Hugging Face's).
const HOST_PAGES = {'github.com': ['features', 'sponsors', 'solutions', 'enterprise', 'education', 'marketplace', 'topics', 'collections', 'pricing', 'about', 'security', 'readme', 'events', 'customer-stories', 'resources', 'site', 'team', 'mobile', 'copilot'], 'huggingface.co': ['docs', 'learn', 'blog', 'pricing', 'models', 'tasks', 'posts', 'papers']};
const accountIn = (url) => {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  const account = host === 'huggingface.co' && ['spaces', 'datasets'].includes(parts[0]) ? parts[1] : parts[0];
  return HOST_PAGES[host] && account && !HOST_PAGES[host].includes(account) ? `${host}/${account}` : host;
};
const onCodeHosts = Object.keys(details).filter((id) => id.startsWith('entry:') && details[id].maker?.site && /^(github\.com|huggingface\.co)$/.test(new URL(officialOf.get(id.slice(6)) ?? 'https://x.invalid').hostname.replace(/^www\./, '')));
assert.ok(onCodeHosts.some((id) => details[id].maker.name.startsWith('github.com/')), 'some GitHub project names its account');
for (const id of onCodeHosts) assert.equal(details[id].maker.name, accountIn(officialOf.get(id.slice(6))), `${id}: a code host's account, never the host's own pages`);

// Deterministic.
const again = projectDiscoveryWithDetails(model, input, links).details;
assert.equal(JSON.stringify(again), JSON.stringify(details), 'the details are the same on every run');

const groups = Object.values(details).flatMap((detail) => detail.groups);
const filled = groups.filter((group) => group.fill).length;
console.log(`Explore connections passed: ${Object.keys(details).length} panels, ${groups.length} typed groups (${filled} filled from a maker or group and labelled so), every node at least ${MIN_RELATED} related, at most ${MAX_PER_GROUP} per group.`);
