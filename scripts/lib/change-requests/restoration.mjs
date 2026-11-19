import {execFileSync} from 'node:child_process';
import {checkedDateProblems, childEnv, EDITORIAL_KEYS, isObject, sameValue, urlProblems} from './core.mjs';
import {opAdd} from './ops.mjs';

const REVISION = /^[a-f0-9]{40}$/;
const ALLOWED = new Set(['op', 'id', 'shelf', 'fromRevision', 'expectRetired', 'row', 'reason', 'evidence', 'assessment', 'notDuplicateOf']);

// Only a fixed Git object and paths derived from the selected canonical shelf
// or its historical logo manifest are read. No request supplies a file path.
function blob(ws, revision, rel) {
  return execFileSync('git', ['show', `${revision}:${rel}`], {cwd: ws.root, maxBuffer: 8 * 1024 * 1024, timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'], env: childEnv()});
}
function historicalJson(ws, revision, rel) { return JSON.parse(blob(ws, revision, rel).toString('utf8')); }

function restoreLogo(ws, op, out) {
  const oldManifest = historicalJson(ws, op.fromRevision, 'data/logos-manifest.json');
  const oldLogo = oldManifest.items.find((item) => item.slug === op.id);
  if (oldLogo) {
    if (!new RegExp(`^${op.id}\\.(?:png|svg|webp|jpg|ico)$`).test(oldLogo.file)) throw new Error('historical logo filename is not the matching bounded asset');
    const manifest = ws.json('data/logos-manifest.json');
    if (manifest.items.some((item) => item.slug === op.id || item.file === oldLogo.file)) throw new Error('logo metadata already exists; cannot overwrite concurrent changes');
    const rel = `static/logos/${oldLogo.file}`;
    if (ws.exists(rel)) throw new Error('logo file already exists; cannot overwrite concurrent changes');
    const bytes = blob(ws, op.fromRevision, rel);
    if (bytes.length > 1024 * 1024) throw new Error('historical logo exceeds the 1MB restoration limit');
    ws.restoreFile(rel, bytes);
    manifest.items.push(oldLogo);
    manifest.items.sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
    out.changes.push({file: 'data/logos-manifest.json', target: op.id, field: 'restored original logo', to: oldLogo.file});
  }
  for (const [rel, nested] of [['data/logo-overrides.json', null], ['data/logo-simple-icons-aliases.json', 'aliases']]) {
    const old = historicalJson(ws, op.fromRevision, rel);
    const value = (nested ? old[nested] : old)?.[op.id];
    if (value === undefined) continue;
    const current = ws.json(rel);
    const table = nested ? current[nested] : current;
    if (Object.hasOwn(table, op.id) && !sameValue(table[op.id], value)) throw new Error(`${rel} already has a different identity entry`);
    table[op.id] = value;
    out.changes.push({file: rel, target: op.id, field: 'restored original identity metadata', to: value});
  }
  const monoRel = 'data/logo-monogram-reviews.json';
  if (historicalJson(ws, op.fromRevision, monoRel).items.includes(op.id)) {
    const current = ws.json(monoRel);
    if (!current.items.includes(op.id)) current.items.push(op.id);
    current.items.sort();
    out.changes.push({file: monoRel, target: op.id, field: 'restored original monogram review', to: op.id});
  }
}

/** Correct an erroneous removal of the SAME product. This is not reuse of
 * a retired id for another product, and never restores Featured or starts. */
export function opRestore(op, ws, ctx, out) {
  out.target = op.id;
  out.flags.add('structural');
  for (const key of Object.keys(op)) if (!ALLOWED.has(key)) out.errors.push(`unknown restore field '${key}'`);
  if (ctx.agent) out.errors.push('restore requires a human-directed review');
  if (!REVISION.test(op.fromRevision ?? '')) out.errors.push('fromRevision must be a fixed 40-character lowercase Git revision');
  const shelf = ws.shelves.get(op.shelf);
  if (!shelf || !/^data\/landscape-source\/(tools|resources|opportunities)\/[a-z0-9-]+\.json$/.test(shelf.rel)) out.errors.push('restore needs an existing canonical shelf');
  if (!isObject(op.expectRetired) || !isObject(op.row)) out.errors.push('restore needs the exact expectRetired registry entry and corrected row');
  if (typeof op.reason !== 'string' || op.reason.trim().length < 20 || op.reason.length > 1000) out.errors.push('restore reason must be 20-1000 characters');
  if (!Array.isArray(op.evidence) || op.evidence.length === 0) out.errors.push('restore needs dated official evidence and quotations');
  for (const entry of Array.isArray(op.evidence) ? op.evidence : []) {
    if (!isObject(entry)) { out.errors.push('restore evidence must be an object'); continue; }
    checkedDateProblems(entry.checked, ctx, out, 'restore evidence.checked');
    out.errors.push(...urlProblems(entry.url).map((problem) => `restore evidence.url ${problem}`));
    if (typeof entry.quote !== 'string' || entry.quote.trim().length < 12 || entry.quote.length > 1000) out.errors.push('restore evidence needs a 12-1000 character official quote');
  }
  if (out.errors.length) return;
  let original;
  try { original = historicalJson(ws, op.fromRevision, shelf.rel).items.find((item) => item.id === op.id); }
  catch { out.errors.push('cannot read the original record at this fixed revision and canonical shelf'); return; }
  if (original?.kind !== 'map-only') { out.errors.push('source revision must contain the original map-only record on this shelf'); return; }
  for (const key of ['id', 'name', 'homepage', 'added']) {
    if (!sameValue(op.row[key], original[key])) out.errors.push(`restoration must preserve the original ${key}; a retired id cannot identify another product`);
  }
  if (op.row.kind !== 'map-only') out.errors.push('restored row must be map-only');
  for (const field of EDITORIAL_KEYS) if (Object.hasOwn(op.row, field)) out.errors.push(`restore does not grant ${field}; review prominence separately`);
  if (op.expectRetired.name !== original.name) out.errors.push('expectRetired name must match the original identity');
  if (Object.hasOwn(op.expectRetired, 'replacedBy')) out.errors.push('cannot restore a removal that forwards to a successor');
  if (out.errors.length) return;
  const registry = ws.json('data/retired-ids.json');
  const existing = ws.rows.get(op.id);
  if (existing) {
    if (!registry.landscape[op.id] && existing.shelf === shelf && sameValue(existing.item, op.row)) out.status = 'already';
    else out.errors.push('live id already exists with different content or registry state; restore cannot overwrite it');
    return;
  }
  if (!sameValue(registry.landscape[op.id], op.expectRetired)) { out.errors.push('expectRetired does not exactly match the current registry entry'); return; }
  if (registry.landscape[op.id].replacedBy) { out.errors.push('cannot restore a removal that forwards to a successor'); return; }
  delete registry.landscape[op.id];
  ws.registry.landscape.delete(op.id);
  // Hubmatch reads the on-disk registry. Ignore exactly this acknowledged
  // historical reservation while retaining all other duplicate findings.
  const hubmatch = ctx.hubmatch && ((query) => {
    const result = ctx.hubmatch(query);
    return {...result, matched: (result?.matched ?? []).filter((hit) => !(String(hit.ref).startsWith('registry:') && String(hit.ref).split(':').at(-1) === op.id))};
  });
  opAdd({...op, op: 'add'}, ws, {...ctx, hubmatch}, out);
  if (out.errors.length) return;
  try { restoreLogo(ws, op, out); }
  catch (error) { out.errors.push(`original logo restoration: ${error.message}`); return; }
  out.changes.push({file: 'data/retired-ids.json', target: op.id, field: 'corrected erroneous removal', from: op.expectRetired, to: op.reason});
  out.status = 'apply';
}
