// Structural operations on a landscape row: it keeps being the same thing
// under a new id or name (rename), on another shelf (move), turns out to be a
// record already here (merge), or leaves the catalogue (remove).
//
// Each writes the record, the retired-id registry entry that keeps every old
// address forwarding, and every reference the map in references.mjs knows;
// then asks the repository whether anything else still names the old id, and
// refuses while something does. The jobs CONTRIBUTING.md describes as
// "Rename a project", "Move a row to another shelf", "Merge two records" and
// "Remove" — each a page of steps across six or more files — are one
// operation each.
//
// Retiring (the thing existed and still has reference value) is not here: it
// is `lifecycle to: retired`, which keeps the row on the map with a badge.

import {
  ROW_ID,
  needRow,
  placeKey,
  readEvidence,
  rowName,
  setFrontMatter,
} from './core.mjs';
import {findResidualReferences, rewriteRowReferences, rowLink} from './references.mjs';
import {permalinkOf, redirectProblem, removePageAndForward} from './pages.mjs';

const REASON_MIN = 20;
const REASON_MAX = 300;

/** Renames, moves, merges and removals rewrite references across the
 * repository and change where readers find a record: a person's decision,
 * never an unattended run's. True when the operation is refused. */
export function refuseUnattended(ctx, out, what) {
  if (!ctx.agent) return false;
  out.errors.push(`an unattended agent may not ${what} — leave it for a person with what you found (maintenance/playbooks/restructure.md)`);
  return true;
}

function requireReason(op, out) {
  if (typeof op.reason !== 'string' || op.reason.trim().length < REASON_MIN || op.reason.length > REASON_MAX) {
    out.errors.push(`reason must be ${REASON_MIN}-${REASON_MAX} characters — it is kept in data/retired-ids.json for the next person who wonders where this went`);
    return false;
  }
  return true;
}

function registerRetired(ws, id, entry, out) {
  const registry = ws.json('data/retired-ids.json');
  if (registry.landscape[id]) {
    out.errors.push(`'${id}' is already in data/retired-ids.json`);
    return;
  }
  registry.landscape[id] = entry;
  out.changes.push({file: 'data/retired-ids.json', target: id, field: 'registered', to: entry.replacedBy ? `→ ${entry.replacedBy}` : entry.reason});
}

function refuseResiduals(ws, id, out) {
  for (const hit of findResidualReferences(ws, {type: 'row', id})) {
    out.errors.push(`${hit.file}:${hit.line} (${hit.plane}) still names '${id}': ${hit.text} — edit it in the same change`);
  }
}

/** Already done on an earlier run: the old id is registered as forwarding to
 * the new one and the new one is live. */
function alreadyForwarded(ws, oldId, newId) {
  const entry = ws.json('data/retired-ids.json').landscape[oldId];
  return Boolean(entry && (newId === undefined || entry.replacedBy === newId) && (newId === undefined || ws.rows.has(newId)));
}

// ---- rename ------------------------------------------------------------------

/**
 * {op: 'rename', id, to?: '<new id>', name?: '<new name>', formerName?: true, reason}
 * A new name keeps the old one visible as "New (formerly Old)" unless
 * formerName is false: readers still search the old name, and links written
 * with it stay legible (the deep-link check compares a link's words with the
 * row's name).
 */
export function opRename(op, ws, ctx, out) {
  out.target = op.id;
  out.flags.add('structural');
  if (refuseUnattended(ctx, out, 'rename a record: its name and id are how readers find it')) return;
  const newId = op.to ?? op.id;
  if (newId !== op.id && !ws.rows.has(op.id) && alreadyForwarded(ws, op.id, newId)) {
    out.status = 'already';
    return;
  }
  const row = needRow(ws, op.id, out);
  if (!row || !requireReason(op, out)) return;
  if (op.to === undefined && op.name === undefined) {
    out.errors.push('rename needs to (a new id), name (a new name), or both');
    return;
  }
  const oldName = rowName(ws, row);
  let newName = oldName;
  if (typeof op.name === 'string') {
    newName = op.formerName === false || op.name.includes(oldName) || /\(formerly /.test(op.name) ? op.name : `${op.name} (formerly ${oldName})`;
  }
  if (newId === op.id && newName === oldName) {
    out.status = 'already';
    return;
  }
  if (row.item.kind === 'hub') {
    if (newId !== op.id) {
      out.errors.push(`a hub row's id is its page path (${row.item.permalink}) — move the page by hand: CONTRIBUTING.md, "Rename a project"`);
      return;
    }
    const page = ws.pageOf(row);
    ws.setPageText(page, setFrontMatter(ws.pageText(page), 'title', newName));
    out.changes.push({file: page.rel, target: op.id, field: 'front matter title', from: oldName, to: newName});
  } else {
    if (newId !== op.id) {
      if (!ROW_ID.test(newId)) out.errors.push(`to '${newId}' must be lower-case kebab-case`);
      if (ws.rows.has(newId)) out.errors.push(`'${newId}' is already a row`);
      if (ws.registry.landscape.get(newId)) out.errors.push(`'${newId}' is a retired id; a retired id is never reused`);
      if (out.errors.length) return;
    }
    if (newName !== oldName) {
      placeKey(row.item, 'name', newName);
      out.changes.push({file: row.shelf.rel, target: op.id, field: 'name', from: oldName, to: newName});
    }
    if (newId !== op.id) {
      row.item.id = newId;
      out.changes.push({file: row.shelf.rel, target: op.id, field: 'id', from: op.id, to: newId});
      ws.reindex(op.id, null);
      ws.reindex(newId, {...row, id: newId});
      registerRetired(ws, op.id, {name: oldName, reason: op.reason.trim(), removed: ctx.today, replacedBy: newId}, out);
    }
  }
  rewriteRowReferences(ws, op.id, {mode: 'rename', newId, names: {old: oldName, new: newName}, out});
  if (newId !== op.id) refuseResiduals(ws, op.id, out);
  if (newName !== oldName && op.formerName === false) {
    out.warnings.push(`the old name '${oldName}' is gone: page links written with it now read differently — check their wording`);
  }
  if (!out.errors.length) out.status = 'apply';
}

// ---- move ----------------------------------------------------------------------

// Only Opportunities rows carry the `access` block; a Tools or Resources row
// with one fails validation. A move is not a fresh verification, so require
// authored facts to preserve every access value with at least the original
// source/date before removing that incompatible block. This is a mechanical
// loss guard, not semantic or source verification.
function preservedToolAccess(access, facts) {
  const eligible = (facts ?? []).filter((fact) => fact.url === access.url &&
    typeof fact.checked === 'string' && typeof access.checked === 'string' && fact.checked >= access.checked);
  const missing = [];
  if (!eligible.length) missing.push('original access URL and checked provenance');
  const accountPhrases = {none: ['no account', 'without an account'], free: ['free account'], paid: ['paid account'], application: ['application']};
  for (const [field, value] of Object.entries(access)) {
    if (['url', 'checked'].includes(field)) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const part of values) {
      const phrases = field === 'account' ? accountPhrases[part] ?? [] : typeof part === 'string' ? [part.toLowerCase()] : [];
      if (!phrases.length || !eligible.some((fact) => phrases.some((phrase) => String(fact.value ?? '').toLowerCase().includes(phrase)))) missing.push(`${field}: ${JSON.stringify(part)}`);
    }
  }
  return missing;
}

const SCOPES = new Set(['single', 'course', 'catalog']);

/** {op: 'move', id, to: '<pillar>/<shelf>', track?, scope?, reason} */
export function opMove(op, ws, ctx, out) {
  out.target = op.id;
  out.flags.add('structural');
  if (refuseUnattended(ctx, out, 'move a record to another shelf')) return;
  const row = needRow(ws, op.id, out);
  if (!row) return;
  const shelf = ws.shelves.get(op.to);
  if (!shelf) {
    out.errors.push(`shelf '${op.to}' does not exist — npm run hub -- fields lists them`);
    return;
  }
  if (shelf === row.shelf && (op.track === undefined || op.track === row.item.track)) {
    out.status = 'already';
    return;
  }
  if (!requireReason(op, out)) return;
  const routed = new Set((shelf.shelf.intents?.groups ?? []).flatMap((group) => group.match?.track ?? []));
  const used = new Set(shelf.shelf.items.map((item) => item.track).filter(Boolean));
  const track = op.track ?? row.item.track;
  if (track !== undefined && routed.size + used.size > 0 && !routed.has(track) && !used.has(track)) {
    out.errors.push(`track '${track}' is not used on ${op.to}; give one of: ${[...new Set([...routed, ...used])].sort().join(', ')}`);
    return;
  }
  const from = row.shelf;
  // A row arriving on Resources must say what unit it is (one piece, a
  // course, a catalogue). A map-only row can take it from a later update; a
  // hub row keeps scope on the row, where update does not reach, so the move
  // carries it.
  if (op.scope !== undefined) {
    if (shelf.pillar !== 'resources' || from.pillar === 'resources') {
      out.errors.push('scope belongs to a move that arrives on a Resources shelf from another pillar; a row already there changes scope with update');
      return;
    }
    if (!SCOPES.has(op.scope)) {
      out.errors.push(`scope '${String(op.scope)}' must be one of ${[...SCOPES].join(', ')}`);
      return;
    }
  }
  const removeAccess = from.pillar === 'opportunities' && shelf.pillar !== 'opportunities' && row.item.access;
  if (removeAccess) {
    const missing = preservedToolAccess(row.item.access, row.item.facts);
    if (missing.length) {
      out.errors.push(`moving out of Opportunities would lose access context (${missing.join('; ')}); preserve each value in dated facts with the original access source/provenance before moving`);
      return;
    }
  }
  const index = from.shelf.items.indexOf(row.item);
  from.shelf.items.splice(index, 1);
  if (op.track !== undefined && op.track !== row.item.track) {
    out.changes.push({file: shelf.rel, target: op.id, field: 'track', from: row.item.track, to: op.track});
    placeKey(row.item, 'track', op.track);
  }
  // Completion scope, learner level and teaching-language evidence describe
  // Resources. They cannot follow an executable utility into Tools. Keep
  // factual descriptions and authored relationships for the reviewer to judge.
  if (from.pillar === 'resources' && shelf.pillar === 'tools') {
    for (const field of ['scope', 'level', 'languageCodes', 'languageEvidence']) {
      if (!Object.hasOwn(row.item, field)) continue;
      out.changes.push({file: shelf.rel, target: op.id, field, from: row.item[field]});
      delete row.item[field];
    }
  }
  if (op.scope !== undefined) {
    out.changes.push({file: shelf.rel, target: op.id, field: 'scope', from: row.item.scope, to: op.scope});
    placeKey(row.item, 'scope', op.scope);
  }
  if (removeAccess) {
    out.flags.add('eligibility');
    out.changes.push({file: shelf.rel, target: op.id, field: 'access (preserved in dated facts)', from: row.item.access});
    delete row.item.access;
  }
  // An explicit track resolves an old ungrouped-placement exception. Leaving
  // its exemption behind would make this otherwise valid move fail validation.
  if (op.track !== undefined) {
    const exemptions = ws.json('data/track-exemptions.json');
    if (exemptions.items?.[op.id]) {
      const previous = exemptions.items[op.id];
      delete exemptions.items[op.id];
      out.changes.push({file: 'data/track-exemptions.json', target: op.id, field: `items.${op.id}`, from: previous});
    }
  }
  shelf.shelf.items.push(row.item);
  out.changes.push({file: from.rel, target: op.id, field: '(moved)', from: `${from.pillar}/${from.key}`, to: `${shelf.pillar}/${shelf.key}`});
  // Moving to another shelf invalidates its old shelf's starts. A track
  // change on the same shelf must preserve the reviewed task assignment.
  if (from !== shelf && from.shelf.overview?.includes(op.id)) {
    const before = from.shelf.overview;
    from.shelf.overview = before.filter((id) => id !== op.id);
    out.changes.push({file: from.rel, target: op.id, field: 'overview', from: before, to: from.shelf.overview});
  }
  for (const group of from !== shelf ? from.shelf.intents?.groups ?? [] : []) {
    if (!group.starts?.includes(op.id)) continue;
    out.changes.push({file: from.rel, target: op.id, field: `intents '${group.key}' starts`, from: group.starts, to: group.starts.filter((id) => id !== op.id)});
    group.starts = group.starts.filter((id) => id !== op.id);
    if (!group.starts.length) delete group.starts;
  }
  const moved = {...row, shelf};
  ws.reindex(op.id, moved);
  // Page links that reach the row through its old section page.
  const fromPage = `#shelf-entry-${op.id}`;
  for (const page of ws.model.pages) {
    const text = ws.text(page.rel);
    if (!text.includes(fromPage)) continue;
    const next = text.replace(new RegExp(`\\]\\(([^)\\s]*?)#shelf-entry-${op.id.replace(/-/g, '\\-')}\\)`, 'g'), () => `](${rowLink(ws, op.id, rowName(ws, moved))})`);
    if (next === text) continue;
    ws.setText(page.rel, next);
    out.changes.push({file: page.rel, target: op.id, field: 'links', from: fromPage, to: rowLink(ws, op.id, rowName(ws, moved))});
  }
  if (from.pillar !== shelf.pillar) out.warnings.push(`moves from ${from.pillar} to ${shelf.pillar}: the fields each pillar requires differ — the validators will say which`);
  out.status = 'apply';
}

// ---- remove and merge -----------------------------------------------------------

/**
 * {op: 'remove', id, reason, replacedBy?}   it should not be in the catalogue
 * {op: 'merge', id, into, reason}           it is the same thing as `into`
 *
 * Both delete the row and register its id. A merge repoints every reference
 * to the survivor; a removal drops relationships and reports each sentence,
 * test or logo group that needs a person's decision. `replacedBy` on a
 * removal only says where an old bookmark should forward.
 */
export function opRemove(op, ws, ctx, out, {merge = false} = {}) {
  out.target = op.id;
  out.flags.add('structural');
  out.flags.add('removal');
  if (refuseUnattended(ctx, out, merge ? 'merge records' : 'remove a record (an offer that ended is lifecycle to: retired, quoting the provider)')) return;
  const successorId = merge ? op.into : op.replacedBy;
  if (!ws.rows.has(op.id) && alreadyForwarded(ws, op.id, successorId)) {
    out.status = 'already';
    return;
  }
  const row = needRow(ws, op.id, out);
  if (!row || !requireReason(op, out)) return;
  if (merge && !successorId) {
    out.errors.push('merge needs into: the id of the record it duplicates');
    return;
  }
  if (successorId !== undefined) {
    const successor = needRow(ws, successorId, out, {live: true});
    if (successor && successor.id === op.id) out.errors.push('a record cannot replace itself');
    if (out.errors.length) return;
  }
  // A hub row's page goes with it, and its URL must lead somewhere: the
  // survivor of a merge, or the redirectTo a removal names.
  let pageForward = null;
  if (row.item.kind === 'hub') {
    const survivor = merge ? ws.rows.get(successorId) : null;
    const target = op.redirectTo ?? (survivor ? (survivor.item.kind === 'hub' ? survivor.item.permalink : redirectTargetFor(ws, survivor)) : null);
    const problem = op.redirectTo !== undefined ? redirectProblem(ws, op.redirectTo, row.item.permalink) : null;
    if (problem) {
      out.errors.push(problem);
      return;
    }
    if (!target || !target.startsWith('/')) {
      out.errors.push(`'${op.id}' has its own page (${row.item.permalink}) — give redirectTo: the live page its URL should forward to (or retire it instead: lifecycle to: retired)`);
      return;
    }
    const page = ws.pageOf(row);
    pageForward = {rel: page.rel, permalink: row.item.permalink, target};
  }
  if (ctx.agent) readEvidence(op, ctx, out, {required: !merge, stamp: false});
  const name = rowName(ws, row);
  const successorName = successorId ? rowName(ws, ws.rows.get(successorId)) : undefined;
  row.shelf.shelf.items.splice(row.shelf.shelf.items.indexOf(row.item), 1);
  ws.reindex(op.id, null);
  out.changes.push({file: row.shelf.rel, target: op.id, field: '(row removed)', from: `${name} — ${row.item.summary ?? ''}`, to: undefined});
  registerRetired(ws, op.id, {name, reason: op.reason.trim(), removed: ctx.today, ...(successorId ? {replacedBy: successorId} : {})}, out);
  if (pageForward) removePageAndForward(ws, pageForward.rel, pageForward.permalink, pageForward.target, op.reason.trim(), out);
  rewriteRowReferences(ws, op.id, {mode: merge ? 'merge' : 'remove', newId: merge ? successorId : null, names: {old: name, new: successorName}, out});
  refuseResiduals(ws, op.id, out);
  if (!merge && successorId) {
    out.warnings.push(`old bookmarks to '${op.id}' forward to '${successorId}'; its relationships were dropped, not moved — if they are really the same thing, merge instead`);
  }
  if (!out.errors.length) out.status = 'apply';
}

/** Where a removed hub page's URL forwards when it merges into a map-only
 * row: the survivor on its shelf's section page. */
function redirectTargetFor(ws, survivor) {
  const link = rowLink(ws, survivor.id, rowName(ws, survivor));
  if (link.startsWith('/')) return null;
  const [file, anchor] = link.split('#');
  return `${permalinkOf(`docs/${file}`)}${anchor ? `#${anchor}` : ''}`;
}

export const LIFECYCLE_HANDLERS = {
  rename: opRename,
  move: opMove,
  remove: (op, ws, ctx, out) => opRemove(op, ws, ctx, out),
  merge: (op, ws, ctx, out) => opRemove(op, ws, ctx, out, {merge: true}),
};
