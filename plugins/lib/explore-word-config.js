// The owner's YAML is the only vocabulary and order for the Explore cloud.
// This parser is build-only: the browser receives resolved canonical node ids.
'use strict';

const yaml = require('js-yaml');
const GROUPS = {tools: 'tool', ideas: 'idea', goals: 'goal'};
const own = (value) => value && typeof value === 'object' && !Array.isArray(value);
const error = (message) => { throw new Error(`explore-words: ${message}`); };
const labelOf = (value, where) => {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim()) error(`${where} must be a non-empty, trimmed label`);
  return value;
};
const nodeOf = (value, where) => {
  if (typeof value !== 'string' || !value.trim() || value === '?') error(`${where} needs a resolved existing Hub node id`);
  return value;
};

/** Parse the exact authored order; do not infer additional cloud words. */
function parseExploreWordConfig(source) {
  let input;
  try { input = typeof source === 'string' ? yaml.load(source) : source; }
  catch (cause) { error(`invalid YAML: ${cause.message}`); }
  if (!own(input) || !own(input.starters)) error('starters must contain tools, ideas and goals lists');
  // The cloud uses version 2 only: the evidence-based vocabulary of
  // 2026-10-22 (audits/2026-10-22-explore/vocabulary.md). An older file fails.
  if (input.version !== 2) error(`version must be 2 (found ${input.version ?? 'none'}); version 1 is retired`);
  const nodes = input.nodes ?? {};
  if (!own(nodes)) error('nodes must map labels to existing Hub node ids');
  const kinds = input.kinds ?? {};
  if (!own(kinds)) error('kinds must map labels to tool, idea or goal');
  for (const [label, kind] of Object.entries(kinds)) if (!['tool', 'idea', 'goal'].includes(kind)) error(`${label} has unknown word kind ${kind}`);
  const definitions = new Map();
  const starters = {tool: [], idea: [], goal: []};
  const add = (word, where) => {
    const label = labelOf(word.label, `${where}.label`);
    const node = nodeOf(word.node ?? nodes[label], `${where} (${label})`);
    const previous = definitions.get(label);
    if (previous && previous.node !== node) error(`${label} maps to both ${previous.node} and ${node}`);
    if (!previous) definitions.set(label, {...word, label, node, ...(word.kind ?? kinds[label] ? {kind: word.kind ?? kinds[label]} : {})});
    return definitions.get(label);
  };
  for (const group of Object.keys(input.starters)) if (!GROUPS[group]) error(`unknown starter group ${group}`);
  for (const [group, kind] of Object.entries(GROUPS)) {
    const list = input.starters[group];
    if (!Array.isArray(list) || !list.length) error(`starters.${group} must be a non-empty list`);
    for (const [index, value] of list.entries()) {
      if (!own(value)) error(`starters.${group}[${index}] must have a label and node`);
      if (definitions.has(value.label)) error(`${value.label} appears more than once in starters`);
      const related = value.related ?? [];
      if (!Array.isArray(related)) error(`${value.label}.related must be a list of labels`);
      if (new Set(related).size !== related.length) error(`${value.label}.related repeats a label`);
      if (related.includes(value.label)) error(`${value.label}.related cannot point to itself`);
      // `with`: tools people use together with this one (an authored "Used
      // with" relation in Explore). Optional, labels like `related`.
      const usedWith = value.with ?? [];
      if (!Array.isArray(usedWith)) error(`${value.label}.with must be a list of labels`);
      if (new Set(usedWith).size !== usedWith.length) error(`${value.label}.with repeats a label`);
      if (usedWith.includes(value.label)) error(`${value.label}.with cannot point to itself`);
      const word = add({...value, kind, related: related.map((label, at) => labelOf(label, `${value.label}.related[${at}]`)), with: usedWith.map((label, at) => labelOf(label, `${value.label}.with[${at}]`))}, `starters.${group}[${index}]`);
      starters[kind].push(word);
    }
  }
  if (!Array.isArray(input.more)) error('more must be a list of labels');
  const more = input.more.map((value, index) => {
    const label = labelOf(value, `more[${index}]`);
    if (definitions.has(label)) error(`${label} is repeated in more or already appears in starters`);
    return add({label, related: []}, `more[${index}]`);
  });
  // Related-only words are also resolved, but never silently join the cloud.
  for (const word of Object.values(starters).flat()) {
    for (const label of word.related) if (!definitions.has(label)) add({label, related: []}, `${word.label}.related`);
    for (const label of word.with ?? []) if (!definitions.has(label)) add({label, related: []}, `${word.label}.with`);
  }
  const featuredLabels = input.featured ?? Object.values(starters).flat().map((word) => word.label);
  if (!Array.isArray(featuredLabels) || !featuredLabels.length || new Set(featuredLabels).size !== featuredLabels.length) error('featured must be a non-empty list of distinct labels');
  const featured = featuredLabels.map((label) => definitions.get(label) ?? add({label, related: []}, 'featured'));
  const prominence = input.prominence ?? {};
  if (!own(prominence)) error('prominence must map labels to sizes 2–5');
  for (const [label, weight] of Object.entries(prominence)) {
    if (!definitions.has(label) || !Number.isInteger(weight) || weight < 2 || weight > 5) error(`invalid prominence for ${label}`);
    definitions.get(label).weight = weight;
  }
  for (const label of Object.keys(kinds)) if (!definitions.has(label)) error(`kinds names unused word ${label}`);
  // `aliases`: other names people search for, by node id, for the find box
  // only (they are not cloud words and rename nothing).
  const aliases = input.aliases ?? {};
  if (!own(aliases)) error('aliases must map node ids to lists of names');
  for (const [id, names] of Object.entries(aliases)) {
    nodeOf(id, `aliases.${id}`);
    if (!Array.isArray(names) || !names.length) error(`aliases.${id} must be a non-empty list of names`);
    names.forEach((name, at) => labelOf(name, `aliases.${id}[${at}]`));
  }
  const byNode = new Map();
  for (const word of definitions.values()) {
    if (byNode.has(word.node)) error(`${byNode.get(word.node)} and ${word.label} share ${word.node}; use distinct existing entities or one label`);
    byNode.set(word.node, word.label);
  }
  return {starters, featured, more, words: [...definitions.values()], aliases};
}

module.exports = {parseExploreWordConfig};
