import {createRequire} from 'node:module';
import path from 'node:path';
import {guardedChange, isObject, sameValue} from './core.mjs';

const require = createRequire(import.meta.url);
// Loaded on first use, not at import: plugins/explore-pages.js needs the
// installed Docusaurus packages, and the worklist and the agent adapter import
// this engine in jobs that run without `npm ci` (agent-proposals.yml's plan and
// propose jobs). Importing it eagerly crashed both, even in dry-run.
const loadViews = (...args) => require('../../../plugins/explore-pages.js').loadViews(...args);
const SECTION_NAME = /^[a-z][A-Za-z0-9]*$/;
const COLUMNS = ['check', 'evidence', 'practise', 'involved'];
const ROW_BINDINGS = new Set([...COLUMNS, 'alsoSee']);
const FIELDS = new Set(['rows', 'across', 'leftOff']);
const OP_KEYS = new Set(['op', 'exploreSection', 'set', 'expect', 'reason']);

/** Names come from installed view declarations, never from an input path. */
export function exploreSection(ws, name) {
  if (typeof name !== 'string' || !SECTION_NAME.test(name)) throw new Error('exploreSection must be a registered section name, not a path');
  const declared = loadViews(path.join(ws.root, 'plugins/explore-views')).flatMap((view) => (Array.isArray(view.registry) ? view.registry : [view.registry]).filter(Boolean).map((entry) => entry.section));
  if (!declared.includes(name)) throw new Error(`unknown Explore section '${name}'`);
  // Other sections have different authored structures; do not grant a generic
  // JSON editor when the reviewed need is security-board binding maintenance.
  if (name !== 'securityRows') throw new Error(`binding updates currently support only securityRows, not '${name}'`);
  const rel = `data/explore/sections/${name}.json`;
  return {rel, data: ws.json(rel)};
}
const without = (value, keys) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.has(key)));
function unknownKeys(value, allowed, label, out) {
  for (const key of Object.keys(value)) if (!allowed.has(key)) out.errors.push(`${label}: unknown field '${key}'`);
}
function lineProblem(line, ws) {
  if (typeof line !== 'string' || !/^[a-z0-9-]+\/(?:[a-z0-9-]+|track:[a-z0-9-]+)$/.test(line)) return 'must name a shelf question, rest line or fallback track';
  const [shelfKey, key] = line.split('/');
  const shelf = ws.shelves.get(shelfKey)?.shelf;
  if (!shelf) return `unknown shelf '${shelfKey}'`;
  const groups = shelf.intents?.groups ?? [];
  if (key.startsWith('track:')) {
    if (groups.length) return 'a shelf with reader questions has no fallback track lines';
    const track = key.slice(6);
    if (!shelf.items.some((item) => (item.track ?? 'unclassified') === track)) return `unknown fallback track '${track}'`;
  } else if (!groups.some((group) => group.key === key) && !(key === 'rest' && groups.length)) return `unknown reader question '${key}'`;
  return null;
}
function lines(values, label, ws, out) {
  if (!Array.isArray(values)) {out.errors.push(`${label} must be an array of line ids`); return;}
  for (const line of values) {const problem = lineProblem(line, ws); if (problem) out.errors.push(`${label}: ${JSON.stringify(line)} ${problem}`);}
  if (new Set(values).size !== values.length) out.errors.push(`${label} repeats a line`);
}
function bindings(values, label, ws, out) {
  if (!Array.isArray(values)) {out.errors.push(`${label} must be an array of bindings`); return;}
  for (const binding of values) {
    if (!isObject(binding)) {out.errors.push(`${label}: a binding must be an object`); continue;}
    unknownKeys(binding, new Set(['line', 'tracks', 'own', 'scope', 'carve']), label, out);
    const problem = lineProblem(binding.line, ws);
    if (problem) out.errors.push(`${label}: ${JSON.stringify(binding.line)} ${problem}`);
    for (const flag of ['own', 'carve']) if (Object.hasOwn(binding, flag) && binding[flag] !== true) out.errors.push(`${label}.${flag} must be true or absent`);
    if (Object.hasOwn(binding, 'scope') && binding.scope !== 'topic') out.errors.push(`${label}.scope must be 'topic'`);
    if (Object.hasOwn(binding, 'tracks')) {
      if (!Array.isArray(binding.tracks) || !binding.tracks.length || binding.tracks.some((track) => typeof track !== 'string')) out.errors.push(`${label}.tracks must be a non-empty array of track keys`);
      else {
        const shelf = typeof binding.line === 'string' ? ws.shelves.get(binding.line.split('/')[0])?.shelf : null;
        for (const track of binding.tracks) if (!shelf?.items.some((item) => item.track === track)) out.errors.push(`${label}: unknown track '${track}'`);
      }
    }
  }
}
function validateRows(wanted, current, ws, out) {
  if (!Array.isArray(wanted) || wanted.length !== current.length) {out.errors.push('rows must preserve the current rows and chapter order'); return;}
  wanted.forEach((row, index) => {
    if (!isObject(row) || !sameValue(without(row, ROW_BINDINGS), without(current[index], ROW_BINDINGS))) {out.errors.push(`rows[${index}] may change only binding columns and alsoSee; headings, terms and verification metadata are immutable`); return;}
    for (const column of COLUMNS) bindings(row[column], `rows[${index}].${column}`, ws, out);
    if (Object.hasOwn(row, 'alsoSee')) lines(row.alsoSee, `rows[${index}].alsoSee`, ws, out);
  });
}

/** Guarded maintenance of existing board bindings; never a ranking/import API. */
export function updateExploreSection(op, ws, ctx, out) {
  out.target = op.exploreSection;
  unknownKeys(op, OP_KEYS, 'Explore update', out);
  if (ctx.agent) out.errors.push('an unattended agent may not change authored Explore bindings');
  if (typeof op.reason !== 'string' || op.reason.trim().length < 20) out.errors.push('Explore binding updates need a concrete reason of at least 20 characters');
  let target;
  try {target = exploreSection(ws, op.exploreSection);} catch (error) {out.errors.push(error.message); return;}
  if (!isObject(op.set) || !Object.keys(op.set).length || Object.keys(op.set).some((key) => !FIELDS.has(key))) {out.errors.push('Explore update may set only rows, across or leftOff bindings'); return;}
  if (!isObject(op.expect) || !sameValue(Object.keys(op.set).sort(), Object.keys(op.expect).sort())) {out.errors.push('Explore update needs the exact same binding fields in expect'); return;}
  const changes = [];
  for (const [field, wanted] of Object.entries(op.set)) {
    const current = target.data[field];
    const verdict = guardedChange(field, current, wanted, op, out);
    if (verdict !== 'apply') continue;
    if (field === 'rows') validateRows(wanted, current, ws, out);
    else {
      const mutable = new Set(field === 'across' ? COLUMNS : ['lines']);
      if (!isObject(wanted) || !isObject(current) || !sameValue(without(wanted, mutable), without(current, mutable))) out.errors.push(`${field} may change only binding arrays; notes and other metadata are immutable`);
      else for (const key of mutable) bindings(wanted[key], `${field}.${key}`, ws, out);
    }
    changes.push({field, from: current, to: wanted});
  }
  if (out.errors.length) return;
  if (!changes.length) {out.status = 'already'; return;}
  for (const change of changes) {target.data[change.field] = structuredClone(change.to);out.changes.push({file: target.rel, target: op.exploreSection, ...change});}
  out.flags.add('editorial');
  out.status = 'apply';
}
