import {spawnSync} from 'node:child_process';
import {classifyRefPath} from '../../find-landscape.mjs';
import {childEnv, guardedChange, isObject, QUOTE_MAX, readEvidence, ROW_ID, sameValue, urlProblems} from './core.mjs';

// What a shelf update may set, one field per operation. `intents` and
// `overview` are editorial routing; `label` and `group` are the shelf's place
// in the catalogue's structure. The key (a public address) is none of them.
const SHELF_FIELDS = ['intents', 'overview', 'label', 'group'];
// The longest label on the map when this was written is 45 characters; a
// label is one line of a contents list on a phone.
const LABEL_MAX = 60;
const MANIFEST = 'data/landscape-source/manifest.json';

const OP_KEYS = new Set(['op', 'shelf', 'set', 'expect', 'reason', 'evidence', 'quotes']);
const INTENT_KEYS = new Set(['note', 'restLabel', 'restNote', 'groups']);
const GROUP_KEYS = new Set(['key', 'question', 'hint', 'href', 'match', 'starts']);
const nonemptyText = (value) => typeof value === 'string' && value.trim().length > 0;

function unknownKeys(object, allowed, label, out) {
  for (const key of Object.keys(object)) if (!allowed.has(key)) out.errors.push(`${label} has unknown field '${key}'`);
}

// ShelfRoutes renders these fields as React children and hrefs. The existing
// catalogue validators judge predicates and start membership, but do not
// type-check all display text. Refuse malformed values before apply can write
// content that a later build cannot render.
function textField(object, key, label, out, {required = false} = {}) {
  if ((required || Object.hasOwn(object, key)) && !nonemptyText(object[key])) {
    out.errors.push(`${label}.${key} must be non-empty text`);
  }
}

function localHref(value) {
  if (!nonemptyText(value) || /[\s\\\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.startsWith('#')) return value.length > 1;
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  try {return new URL(value, 'https://hub.invalid').origin === 'https://hub.invalid';}
  catch {return false;}
}

// Planes a label is never re-read in: rebuilt by the generators, or dated
// history that records what a shelf was called when it was written.
const UNREAD_PLANES = new Set(['generated', 'history']);

const SHELF_FILE = /^data\/landscape-source\/[^/]+\/[^/]+\.json$/;

/** [{file, line, plane, text}] for every tracked line that holds one of
 * `needles` as a whole phrase. A file this request has edited is read as it
 * WILL be — a shelf file from the workspace's copy, a page or fixture from
 * its pending text — so the line this very operation rewrote is not
 * reported back to it. */
function mentions(ws, needles, {skip = () => false} = {}) {
  const result = spawnSync('git', ['-C', ws.root, 'grep', '-n', '-I', '-F', ...needles.flatMap((needle) => ['-e', needle])], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: childEnv()});
  const byFile = new Map();
  for (const raw of (result.stdout ?? '').split('\n')) {
    const match = raw.match(/^(.*?):(\d+):(.*)$/);
    if (!match) continue;
    if (!byFile.has(match[1])) byFile.set(match[1], []);
    byFile.get(match[1]).push([Number(match[2]), match[3]]);
  }
  const asItWillBe = (file) => {
    if (SHELF_FILE.test(file)) return `${JSON.stringify(ws.json(file), null, 2)}\n`;
    // Other JSON keeps its own formatting until apply; read it as grep did.
    return file.endsWith('.json') ? undefined : ws.text(file);
  };
  // A phrase, not a fragment of a longer word: "Student offers" is not in
  // "Student offerings".
  const whole = (content, needle) => {
    for (let at = content.indexOf(needle); at !== -1; at = content.indexOf(needle, at + 1)) {
      const before = content[at - 1] ?? ' ';
      const after = content[at + needle.length] ?? ' ';
      if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) return true;
    }
    return false;
  };
  const hits = [];
  for (const [file, grepped] of [...byFile].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const plane = classifyRefPath(file);
    if (UNREAD_PLANES.has(plane) || skip(file)) continue;
    const text = asItWillBe(file);
    if (text === null) continue;
    const lines = text === undefined ? grepped : text.split('\n').map((content, i) => [i + 1, content]);
    for (const [line, content] of lines) {
      if (!needles.some((needle) => whole(content, needle))) continue;
      hits.push({file, line, plane, text: content.trim().slice(0, 120)});
    }
  }
  return hits;
}

/**
 * Every other place that still prints a shelf's old label: page titles,
 * sidebar and category labels that mirror the shelf, label tables in src/,
 * prose, tests and fixtures. A label is copied as text, not referenced by
 * key, so nothing can rewrite these for you — and a sentence that happens to
 * hold the same words is not a copy at all. They are listed for a person to
 * read, and never refuse the change. A copy in an HTML or JSX attribute
 * spells `&` as `&amp;`; both are looked for.
 */
export function labelMentions(ws, label) {
  return mentions(ws, [...new Set([label, label.replace(/&/g, '&amp;')])]);
}

/** Where code and data name a group by its key (a table keyed by group, a
 * fixture, a board binding). The shelf's own files say it in `group`. */
export function groupKeyMentions(ws, pillar, group) {
  return mentions(ws, [`'${group}'`, `"${group}"`, `${pillar}/${group}`, `${pillar}-${group}`], {
    // A test's own fixture is not a table that answers for this shelf.
    skip: (file) => file === MANIFEST || ['shelves', 'tests', 'fixtures'].includes(classifyRefPath(file)),
  });
}

const cleanLabel = (value) => typeof value === 'string' && value.length > 0 && value.length <= LABEL_MAX
  && value === value.trim() && !/[\u0000-\u001f\u007f]|\s{2,}/.test(value);

/** {op: 'update', shelf, set: {label}, expect: {label}, reason}: the name a
 * reader sees. The key, the file and every URL stay. */
function setLabel(op, shelf, ws, out) {
  const label = op.set.label;
  if (!cleanLabel(label)) {
    out.errors.push(`label must be 1-${LABEL_MAX} characters of plain text on one line, without leading, trailing or doubled spaces`); return;
  }
  const twin = [...new Set(ws.shelves.values())].find((other) => other !== shelf && other.shelf.label.toLowerCase() === label.toLowerCase());
  if (twin) {out.errors.push(`label '${label}' is already the label of ${twin.pillar}/${twin.key} — two shelves with one name cannot be told apart in the contents or in search`); return;}
  const before = shelf.shelf.label;
  const verdict = guardedChange('label', before, label, op, out);
  if (verdict !== 'apply') {if (verdict === 'already') out.status = 'already'; return;}
  out.flags.add('shelf-structure');
  out.changes.push({file: shelf.rel, target: op.shelf, field: 'label', from: before, to: label});
  shelf.shelf.label = label;
  shelf.label = label;
  for (const hit of labelMentions(ws, before)) {
    out.warnings.push(`${hit.file}:${hit.line} (${hit.plane}) still prints "${before}": ${hit.text} — give it the new name in the same change if it means this shelf`);
  }
  out.status = 'apply';
}

/** {op: 'update', shelf, set: {group}, expect: {group}, reason}: which group
 * of its pillar the shelf sits in. Groups, their labels and the order of
 * shelves are manifest.json's; this only says which one this shelf is in. */
function setGroup(op, shelf, ws, out) {
  const category = ws.json(MANIFEST).categories.find((entry) => entry.key === shelf.pillar);
  const groups = category?.groups ?? [];
  const group = groups.find((entry) => entry.key === op.set.group);
  if (typeof op.set.group !== 'string' || !group) {
    out.errors.push(`group '${String(op.set.group)}' is not a group of the ${shelf.pillar} pillar — one of: ${groups.map((entry) => entry.key).join(', ')} (a new group is added to ${MANIFEST} by hand first)`); return;
  }
  const before = shelf.shelf.group;
  const verdict = guardedChange('group', before, group.key, op, out);
  if (verdict !== 'apply') {if (verdict === 'already') out.status = 'already'; return;}
  out.flags.add('shelf-structure');
  out.changes.push({file: shelf.rel, target: op.shelf, field: 'group', from: before, to: group.key});
  shelf.shelf.group = group.key;
  // Shelves show in manifest order inside their group; a shelf whose file is
  // listed away from its new neighbours still shows, just where the list
  // has it.
  const order = category.subcategories.map((file) => ws.shelves.get(file.replace(/\.json$/, '')));
  const peers = order.map((entry, index) => (entry?.shelf.group === group.key ? index : -1)).filter((index) => index !== -1);
  if (peers.length > 1 && peers.at(-1) - peers[0] + 1 !== peers.length) {
    out.warnings.push(`${MANIFEST} lists ${shelf.pillar}/${shelf.key}.json apart from the other '${group.label}' shelves; a group shows its shelves in that file's order — move the line by hand if the group should read differently`);
  }
  const named = Object.fromEntries([before, group.key].map((key) => [key, groupKeyMentions(ws, shelf.pillar, key)]));
  for (const [key, hits] of Object.entries(named)) {
    for (const hit of hits) {
      out.warnings.push(`${hit.file}:${hit.line} (${hit.plane}) names the group '${key}': ${hit.text} — a table keyed by group now answers for this shelf differently; read it`);
    }
  }
  // The silent case: a table that has a line for the group the shelf leaves
  // and none for the one it joins answers by its fallback, and says nothing.
  const joins = new Set(named[group.key].map((hit) => hit.file));
  for (const file of new Set(named[before].map((hit) => hit.file))) {
    if (joins.has(file)) continue;
    out.warnings.push(`${file} names the group '${before}' and never '${group.key}' — if it is a table keyed by group, give '${group.key}' its own line, or this shelf answers by the table's fallback`);
  }
  out.status = 'apply';
}

/** Editorial routing is canonical content too: guarded, reviewable and atomic. */
export function updateShelf(op, ws, ctx, out) {
  out.target = op.shelf;
  unknownKeys(op, OP_KEYS, 'shelf update', out);
  const shelf = ws.shelves.get(op.shelf);
  if (!shelf) {out.errors.push(`unknown shelf '${op.shelf}'`); return;}
  const structural = isObject(op.set) && (Object.hasOwn(op.set, 'label') || Object.hasOwn(op.set, 'group'));
  if (ctx.agent) out.errors.push('an unattended agent may not change shelf questions, suggested starting points, overview selections, labels or groups');
  if (typeof op.reason !== 'string' || op.reason.trim().length < 20) {
    out.errors.push(structural
      ? 'a shelf label or group change needs a reason: what a reader could not find or tell apart under the old one'
      : 'shelf routing needs a reason explaining the reader need and selection');
  }
  if (Object.hasOwn(op, 'evidence')) readEvidence(op, ctx, out);
  if (Object.hasOwn(op, 'quotes')) {
    if (!Array.isArray(op.quotes)) out.errors.push('shelf update quotes must be an array');
    else for (const [i, entry] of op.quotes.entries()) {
      const label = `quotes[${i}]`;
      if (!isObject(entry)) {out.errors.push(`${label} must be {url, quote}`); continue;}
      unknownKeys(entry, new Set(['url', 'quote']), label, out);
      for (const problem of urlProblems(entry.url)) out.errors.push(`${label}.url ${problem}`);
      if (!nonemptyText(entry.quote) || entry.quote.length > QUOTE_MAX) out.errors.push(`${label}.quote must be text of at most ${QUOTE_MAX} characters`);
    }
  }
  if (!isObject(op.set) || Object.keys(op.set).length !== 1 || !SHELF_FIELDS.includes(Object.keys(op.set)[0])) {
    out.errors.push('a shelf update may set only intents, overview, label or group, separately'); return;
  }
  const field = Object.keys(op.set)[0];
  if (!isObject(op.expect) || Object.keys(op.expect).length !== 1 || !Object.hasOwn(op.expect, field)) {
    out.errors.push(`a shelf update needs only the current ${field} in expect`); return;
  }
  if (field === 'label' || field === 'group') {
    if (out.errors.length) return;
    return field === 'label' ? setLabel(op, shelf, ws, out) : setGroup(op, shelf, ws, out);
  }
  if (field === 'overview') {
    const ids = op.set.overview;
    if (!Array.isArray(ids) || ids.length > 20 || ids.some((id) => typeof id !== 'string' || !ROW_ID.test(id))) {
      out.errors.push('overview must be an ordered array of at most twenty row ids'); return;
    }
    if (new Set(ids).size !== ids.length) out.errors.push('overview ids must be unique');
    for (const id of ids) {
      const row = ws.rows.get(id);
      if (!row || row.shelf !== shelf || row.item.status === 'retired' || row.item.lifecycle === 'retired' || ws.pageOf(row)?.fm.access_status === 'retired') {
        out.errors.push(`overview '${id}' must be a live row on this shelf`);
      }
    }
    if (out.errors.length) return;
    const verdict = guardedChange(field, shelf.shelf[field], ids, op, out);
    if (verdict !== 'apply') {if (verdict === 'already') out.status = 'already'; return;}
    out.flags.add('editorial');
    out.changes.push({file: shelf.rel, target: op.shelf, field, from: shelf.shelf[field], to: ids});
    shelf.shelf[field] = [...ids];
    out.status = 'apply';
    return;
  }
  const intents = op.set.intents;
  // null takes a shelf's questions away altogether: a small shelf whose rows
  // no honest question divides is listed whole, by track. The same guards
  // apply: the current questions named in expect, and nothing still asking
  // one of them.
  if (intents === null) {
    for (const group of shelf.shelf.intents?.groups ?? []) {
      for (const hit of mentions(ws, [`${shelf.key}/${group.key}`, `shelf-group-${shelf.key}-${group.key}`])) {
        out.errors.push(`${hit.file}:${hit.line} (${hit.plane}) still names the question '${shelf.key}/${group.key}', which this update drops: ${hit.text} — point it at the question's new home, or drop it, in the same change`);
      }
    }
    if (out.errors.length) return;
    if (shelf.shelf.intents === undefined) {out.status = 'already'; return;}
    if (!sameValue(shelf.shelf.intents, op.expect.intents)) {
      out.errors.push('intents: expect does not hold the shelf\'s current questions — the record changed since this proposal was written; re-read and re-propose'); return;
    }
    out.flags.add('editorial');
    out.changes.push({file: shelf.rel, target: op.shelf, field: 'intents', from: shelf.shelf.intents, to: undefined});
    delete shelf.shelf.intents;
    out.status = 'apply';
    return;
  }
  if (!isObject(intents) || !Array.isArray(intents.groups) || !intents.groups.length) {
    out.errors.push('intents needs restLabel and non-empty groups'); return;
  }
  unknownKeys(intents, INTENT_KEYS, 'intents', out);
  textField(intents, 'restLabel', 'intents', out, {required: true});
  textField(intents, 'note', 'intents', out);
  textField(intents, 'restNote', 'intents', out);
  const groupKeys = new Set();
  const starts = new Set();
  for (const group of intents.groups) {
    if (!isObject(group) || typeof group.key !== 'string' || !ROW_ID.test(group.key) || groupKeys.has(group.key) || !nonemptyText(group.question) || !isObject(group.match)) {
      out.errors.push('each shelf question needs a unique key, question and match'); continue;
    }
    unknownKeys(group, GROUP_KEYS, `group '${group.key}'`, out);
    textField(group, 'hint', group.key, out);
    if (Object.hasOwn(group, 'href') && !localHref(group.href)) out.errors.push(`${group.key}.href must be a root-relative site path or #fragment`);
    groupKeys.add(group.key);
    if (group.starts !== undefined && (!Array.isArray(group.starts) || group.starts.length > 3 || group.starts.some((id) => typeof id !== 'string' || !ROW_ID.test(id)))) {
      out.errors.push(`${group.key}: starts must be an array of at most three ids`); continue;
    }
    for (const id of group.starts ?? []) {
      const row = ws.rows.get(id);
      if (!row || row.shelf !== shelf) out.errors.push(`${group.key}: start '${id}' is not on this shelf`);
      if (starts.has(id)) out.errors.push(`start '${id}' is repeated`);
      starts.add(id);
    }
  }
  // A question's key is an address: an audience page asks it
  // (data/navigator-picks.json), an Explore word opens it, a page links its
  // #shelf-group- anchor. Dropping one while something still names it breaks
  // the build later, with the cause far away, so say it here.
  for (const group of shelf.shelf.intents?.groups ?? []) {
    if (groupKeys.has(group.key)) continue;
    for (const hit of mentions(ws, [`${shelf.key}/${group.key}`, `shelf-group-${shelf.key}-${group.key}`])) {
      out.errors.push(`${hit.file}:${hit.line} (${hit.plane}) still names the question '${shelf.key}/${group.key}', which this update drops: ${hit.text} — point it at the question's new home, or drop it, in the same change`);
    }
  }
  if (out.errors.length) return;
  const verdict = guardedChange('intents', shelf.shelf.intents, intents, op, out);
  if (verdict !== 'apply') {if (verdict === 'already') out.status = 'already'; return;}
  out.flags.add('editorial');
  out.changes.push({file: shelf.rel, target: op.shelf, field: 'intents', from: shelf.shelf.intents, to: intents});
  shelf.shelf.intents = structuredClone(intents);
  out.status = 'apply';
}
