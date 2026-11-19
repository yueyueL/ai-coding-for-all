// Audit every node of the /explore discovery graph for minimum content.
//
// It reads what the build ships: the /explore index
// (.docusaurus/explore-pages/default/explore-outline.json) and each node's
// panel, in the detail buckets (.docusaurus/explore-details/default/), so it
// judges exactly what a reader can open. Before the details existed
// (2026-10-22) it read the cards inside the index; it still can.
//
// Minimum content, by kind of node:
//   catalogue entry (tool, resource, opportunity): what it is, who makes it,
//     cost, an official link, and at least 3 related items;
//   organization: what it is, an official link, at least 3 items;
//   every other kind: what it is and at least 3 related items.
// "What it is" does not count a placeholder sentence the projection writes
// when it has nothing to say ("Products and resources grouped under ...").
//
// A node is EMPTY when its panel would show only its title: no meaning and
// nothing related. It is THIN when it misses any part of its minimum.
//
//   node scripts/audit-explore-nodes.mjs            print the summary
//   node scripts/audit-explore-nodes.mjs --list     also list thin nodes
//   node scripts/audit-explore-nodes.mjs --node entry:meta-ai organization:google
//   node scripts/audit-explore-nodes.mjs --json out.json
//   node scripts/audit-explore-nodes.mjs --strict   exit 1 on any empty or thin node

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const after = (name) => {
  const at = argv.indexOf(name);
  return at === -1 ? [] : argv.slice(at + 1).filter((value, index, list) => !value.startsWith('--') && list.slice(0, index).every((v) => !v.startsWith('--')));
};

const modulePath = path.join(root, '.docusaurus/explore-pages/default/explore-outline.json');
if (!fs.existsSync(modulePath)) {
  console.error(`audit-explore-nodes: ${path.relative(root, modulePath)} is missing; run the build first.`);
  process.exit(2);
}
const discovery = JSON.parse(fs.readFileSync(modulePath, 'utf8')).discovery;
const nodes = discovery.nodes;
const detailDir = path.join(root, '.docusaurus/explore-details/default');
const details = {};
if (fs.existsSync(detailDir)) {
  for (const file of fs.readdirSync(detailDir).filter((name) => /^explore-detail-\d+\.json$/.test(name))) {
    Object.assign(details, JSON.parse(fs.readFileSync(path.join(detailDir, file), 'utf8')));
  }
}
const typed = Object.keys(details).length > 0;

const landscape = JSON.parse(fs.readFileSync(path.join(root, 'data/landscape.json'), 'utf8'));
const rowById = new Map();
for (const category of landscape.categories) {
  for (const shelf of category.subcategories) {
    for (const item of shelf.items) {
      if (item.status === 'retired') continue;
      const id = item.id ?? (item.permalink ? item.permalink.split('/').filter(Boolean).pop() : null);
      if (id) rowById.set(id, item);
    }
  }
}

const ENTRY_KINDS = new Set(['tool', 'resource', 'opportunity']);
const PLACEHOLDER = [
  /^Products and resources grouped under .+ in the Hub\.$/,
  /^Explore .+ by purpose, then open an entry or follow a related idea\.$/,
  /^Read .+ on the Hub\.$/,
];

const idsOf = (value) => (Array.isArray(value) ? value : []).map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean);
function relatedOf(node) {
  if (typed) return [...new Set((details[node.id]?.groups ?? []).flatMap((group) => group.items))].filter((id) => id !== node.id && nodes[id]);
  const card = node.card ?? {};
  const ids = [
    ...idsOf(card.curated), ...idsOf(card.similar), ...idsOf(card.learning), ...idsOf(card.access),
    ...idsOf(card.opportunities), ...idsOf(card.ideas), ...idsOf(card.people), ...idsOf(card.organizations),
    ...idsOf(card.related), ...idsOf(card.typed?.flatMap?.((group) => group.items ?? [])),
    ...(card.first?.id ? [card.first.id] : []),
    ...idsOf(node.related), ...idsOf(node.children),
  ];
  return [...new Set(ids)].filter((id) => id !== node.id && nodes[id]);
}
const meaningOf = (node) => {
  const text = (typed ? details[node.id]?.what || node.description : node.card?.what ?? node.description ?? '').trim();
  return text && !PLACEHOLDER.some((pattern) => pattern.test(text)) ? text : '';
};
const makerOf = (node) => (typed ? Boolean(details[node.id]?.maker) : idsOf(node.card?.organizations).length > 0);
const officialOf = (node) => (typed ? Boolean(details[node.id]?.official) : Boolean(node.officialUrl || node.card?.officialUrl));

const results = [];
for (const node of Object.values(nodes)) {
  const entry = ENTRY_KINDS.has(node.kind) && node.id.startsWith('entry:');
  const related = relatedOf(node);
  const missing = [];
  if (!meaningOf(node)) missing.push('meaning');
  if (entry && !makerOf(node)) missing.push('maker');
  if (entry && !node.cost) missing.push('cost');
  if ((entry || node.kind === 'organization') && !officialOf(node)) {
    // Say whether the catalogue had a link to give.
    const row = rowById.get(node.id.replace(/^entry:/, ''));
    missing.push(row?.officialUrl || row?.homepage ? 'official link (in catalogue)' : 'official link');
  }
  if (related.length < 3) missing.push(`related (${related.length})`);
  // An untyped group, a group over the cap, or a panel with no detail at all
  // is a defect of the details themselves.
  const groups = details[node.id]?.groups ?? [];
  if (typed && !details[node.id]) missing.push('detail');
  for (const group of groups) {
    if (!group.type || !group.title) missing.push('untyped group');
    if (group.items.length > 8) missing.push(`over 8 in ${group.title}`);
  }
  if (typed && !details[node.id]?.page?.href) missing.push('full-page link');
  const empty = !meaningOf(node) && related.length === 0;
  results.push({id: node.id, label: node.label, kind: node.kind, related: related.length, missing, empty, thin: missing.length > 0});
}

const byKind = {};
for (const result of results) {
  const bucket = (byKind[result.kind] ??= {nodes: 0, empty: 0, thin: 0, missing: {}});
  bucket.nodes++;
  if (result.empty) bucket.empty++;
  if (result.thin) bucket.thin++;
  for (const part of result.missing) {
    const key = part.replace(/ \(\d+\)$/, '');
    bucket.missing[key] = (bucket.missing[key] ?? 0) + 1;
  }
}
const total = {nodes: results.length, empty: results.filter((r) => r.empty).length, thin: results.filter((r) => r.thin).length};

console.log(`Explore node audit — ${total.nodes} nodes in the shipped graph${typed ? ', read with their panel details' : ''}: ${total.empty} empty, ${total.thin} thin.`);
for (const [kind, bucket] of Object.entries(byKind).sort((a, b) => b[1].nodes - a[1].nodes)) {
  const parts = Object.entries(bucket.missing).sort((a, b) => b[1] - a[1]).map(([part, count]) => `${part} ${count}`).join(', ');
  console.log(`  ${kind.padEnd(12)} ${String(bucket.nodes).padStart(4)} nodes, ${String(bucket.empty).padStart(3)} empty, ${String(bucket.thin).padStart(4)} thin${parts ? ` — missing: ${parts}` : ''}`);
}

const wanted = after('--node');
for (const id of wanted) {
  const result = results.find((r) => r.id === id);
  console.log(result ? `  ${id}: ${result.related} related; missing ${result.missing.join(', ') || 'nothing'}` : `  ${id}: not in the shipped graph`);
}
if (flag('--list')) {
  for (const result of results.filter((r) => r.empty)) console.log(`  EMPTY ${result.id} (${result.kind})`);
  for (const result of results.filter((r) => r.thin && !r.empty)) console.log(`  thin  ${result.id} (${result.kind}): ${result.missing.join(', ')}`);
}
const jsonOut = after('--json')[0];
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({total, byKind, results}, null, 1));
if (flag('--strict') && (total.empty > 0 || total.thin > 0)) process.exit(1);
