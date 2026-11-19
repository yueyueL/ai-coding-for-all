import path from 'node:path';
import {search} from '../../find-landscape.mjs';
import {normalizeName} from '../relationship-health.mjs';
import {createRequire} from 'node:module';
import {rowHomepage, rowName} from './core.mjs';

const require = createRequire(import.meta.url);
const {identityOf, accountIdentity} = require('../../../plugins/lib/url-identity.js');

// ---- add -------------------------------------------------------------------

export function domainMembers(ws, homepage, selfId) {
  const domain = identityOf(homepage);
  if (!domain) return [];
  const members = [];
  for (const row of ws.rows.values()) {
    if (row.id === selfId || row.item.status === 'retired') continue;
    if (row.item.kind === 'map-only' && row.item.homepage && identityOf(row.item.homepage) === domain) {
      members.push(`map-only:${row.id}`);
    }
  }
  for (const page of ws.model.pages) {
    if (page.fm.source && identityOf(page.fm.source) === domain && /^docs\/(tools|learn|opportunities)\//.test(page.rel)) {
      members.push(page.permalink);
    }
  }
  return [...new Set(members)].sort();
}

export const NAME_STOP_WORDS = new Set([
  'a', 'an', 'and', 'by', 'for', 'from', 'in', 'of', 'on', 'the', 'to', 'with', 'your',
  'free', 'offer', 'plan', 'program', 'programme', 'programs', 'course', 'courses',
]);

export function nameTokens(name) {
  return [...new Set(normalizeName(name).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word))
    .filter((word) => !NAME_STOP_WORDS.has(word)))];
}

/** Rows whose names share the candidate's leading (brand) word and most of
 * the rest: "Google AI Pro for students" and "Google AI student offer". The
 * repository search matches whole names and hubmatch ranks prose, so a renamed
 * offer slipped past both on 2026-10-31. Proposes, never decides. */
export function similarNames(ws, name, selfId = null) {
  const wanted = nameTokens(name);
  if (wanted.length < 2) return [];
  const scored = [];
  for (const row of ws.rows.values()) {
    if (row.id === selfId || row.item.status === 'retired') continue;
    const theirs = nameTokens(rowName(ws, row));
    if (!theirs.includes(wanted[0])) continue;
    const shared = wanted.filter((word) => theirs.includes(word)).length;
    if (shared >= 2 && shared / Math.min(wanted.length, theirs.length) >= 0.6) {
      scored.push({id: row.id, name: rowName(ws, row), shared, size: theirs.length});
    }
  }
  return scored.sort((a, b) => b.shared - a.shared || a.size - b.size || (a.id < b.id ? -1 : 1)).slice(0, 5);
}

/**
 * Is this candidate already here, under any name? Every check a new row
 * must pass before its fields are worth reading: the retired-id registry, an
 * open proposal, the same page under another id, the same name, the
 * repository search, and scripts/hubmatch.py's seven planes when available.
 * `acknowledged` (id -> reason, from notDuplicateOf) silences one match a
 * person has read and judged to be a different offer. It never silences the
 * same page for an unattended agent: "Different offer, trust me." once
 * waived an exact duplicate (2026-11-19).
 */
export function identityFindings(ws, {id = null, name = null, homepage = null}, ctx, acknowledged = new Map()) {
  const errors = [];
  const warnings = [];
  const pending = ctx.pending ?? {ids: new Map(), homepages: new Map()};
  if (id) {
    const retired = ws.registry.landscape.get(id);
    if (retired) errors.push(`id '${id}' is in data/retired-ids.json: ${retired.reason} — read it before re-adding; a retired id is never reused`);
    if (pending.ids.has(id)) errors.push(`id '${id}' is already proposed in ${pending.ids.get(id)}`);
  }
  if (typeof homepage === 'string' && homepage) {
    const page = accountIdentity(homepage);
    for (const other of ws.rows.values()) {
      const theirs = rowHomepage(ws, other);
      if (other.id !== id && theirs && accountIdentity(theirs) === page && (ctx.agent || !acknowledged.has(other.id))) {
        const waived = acknowledged.has(other.id) ? '; an unattended agent cannot waive a same-page match with notDuplicateOf — leave it for a person' : '';
        errors.push(`homepage is the same page as '${other.id}' (${theirs}) — the catalogue already has it${waived}`);
      }
    }
    if (pending.homepages.has(page)) errors.push(`homepage is already proposed in ${pending.homepages.get(page)}`);
  }
  // The search index keys on the name and silently drops a repeat
  // (CONTRIBUTING.md: "name … must carry the institution").
  if (typeof name === 'string' && name) {
    const wanted = normalizeName(name);
    for (const other of ws.rows.values()) {
      if (other.id !== id && normalizeName(rowName(ws, other)) === wanted) {
        errors.push(`name '${name}' is already used by '${other.id}' — names must be unique; add the institution`);
      }
    }
    const found = search(ws.model, name);
    const near = [...found.rows.ambiguous, ...found.rows.near].filter((r) => r.id !== id && !acknowledged.has(r.id)).slice(0, 5);
    if (near.length) warnings.push(`rows sharing the name's words — confirm none is the same offer: ${near.map((r) => `${r.id} (${r.name})`).join('; ')}`);
    for (const hit of found.registry.landscape.exact) errors.push(`'${name}' matches retired id '${hit.id}': ${hit.reason}`);
    const similar = similarNames(ws, name, id).filter((r) => !acknowledged.has(r.id));
    if (similar.length) warnings.push(`similar names — the same offer under another name? ${similar.map((r) => `${r.id} (${r.name})`).join('; ')}`);
  }
  if (ctx.hubmatch && typeof name === 'string' && name) {
    // scripts/hubmatch.py searches seven planes, prose and people included.
    // A name, id, exact-URL or account-handle hit is the same thing; a
    // domain hit on a vendor's site is the shared-domain question below.
    const verdict = ctx.hubmatch({name, urls: [homepage].filter(Boolean)});
    for (const hit of verdict?.matched ?? []) {
      const ref = String(hit.ref ?? '');
      const strong = (hit.why ?? []).some((why) => /^(?:name|id|url|handle)==/.test(why));
      const refId = ref.startsWith('landscape:') ? ref.split(':').at(-1)
        : ref.startsWith('docs:') ? path.posix.basename(ref.slice(5)).replace(/\.mdx?$/, '') : ref;
      if (acknowledged.has(refId) || refId === id) continue;
      if (strong && /^(?:landscape|docs|registry):/.test(ref)) {
        errors.push(`hubmatch: ${ref} matches (${hit.why.join(', ')}) — if it is a different offer, say so in notDuplicateOf [{id: '${refId}', reason}]`);
      } else if (strong && /^(?:watchlist|verification-queue):/.test(ref)) {
        warnings.push(`hubmatch: ${ref} is tracked (${hit.why.join(', ')}) — remove that item in the same pull request if this row replaces it`);
      } else if (strong && ref.startsWith('people:')) {
        warnings.push(`hubmatch: ${ref} — a person already carries this (${hit.why.join(', ')}); is it their work?`);
      }
    }
    const possible = (verdict?.possible ?? []).map((hit) => hit.ref ?? hit.name).filter(Boolean);
    if (possible.length) warnings.push(`hubmatch possible matches (fuzzy, never decided): ${possible.slice(0, 4).join('; ')}`);
    // Weak hits are where the false absences hid: "JetBrains free educational
    // licenses" is the JetBrains Student Pack, and only this plane saw it.
    const mentioned = (verdict?.mentioned_in ?? []).map((hit) => hit.ref).filter((ref) => ref && !acknowledged.has(ref.split(/[:/]/).at(-1).replace(/\.mdx?$/, '')));
    if (mentioned.length) warnings.push(`hubmatch: its words appear in ${mentioned.slice(0, 6).join('; ')}${mentioned.length > 6 ? ` and ${mentioned.length - 6} more` : ''} — read them: one may be this offer under another name`);
  }
  const sameSite = typeof homepage === 'string' && homepage ? domainMembers(ws, homepage, id) : [];
  if (sameSite.length) warnings.push(`same site as ${sameSite.slice(0, 8).join(', ')}${sameSite.length > 8 ? ` and ${sameSite.length - 8} more` : ''} — a different offer from each, or one of them under another name?`);
  return {errors, warnings, sameSite};
}

/** PRESENT: a strong match — do not add it. POSSIBLE: same site, same
 * brand words or a weak match — read them before concluding anything.
 * NOT_FOUND: no plane found anything, which is still not proof. */
export function identityVerdict(found) {
  if (found.errors.length) return 'PRESENT';
  if (found.warnings.length || found.sameSite.length) return 'POSSIBLE';
  return 'NOT_FOUND';
}
