import fs from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import path from 'node:path';
import {loadModel} from '../../find-landscape.mjs';
import {canonicalRowId, readFrontmatter} from '../relationship-health.mjs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {accountIdentity} = require('../../../plugins/lib/url-identity.js');

export const CHANGE_REQUEST_VERSION = 1;
export const OPERATIONS = Object.freeze([
  'add', 'update', 'fact', 'lifecycle', 'connect', 'disconnect', 'verify', 'watch',
  'rename', 'move', 'remove', 'merge', 'restore', 'move-page', 'remove-page',
]);
// Who is accountable for a request. 'human': a person, or any AI agent a
// person is directing and will review (Claude Code, Codex, a chat session).
// 'agent': an unattended run — a schedule, a CI job — whose output nobody
// watched being made; it gets the stricter evidence rules below.
export const ACTOR_KINDS = new Set(['human', 'agent']);
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const ROW_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const REQUEST_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// A pull request a reviewer can read in one sitting. A discovery wave of fifty
// rows is fifty requests, not one.
export const MAX_OPERATIONS = 25;
// How old an unattended agent's evidence date may be when its request is
// applied. It stamps the day it read the page; a week's queue is normal, a month's is
// a stale proposal.
export const AGENT_EVIDENCE_WINDOW_DAYS = 14;
export const QUOTE_MAX = 1000;
export const LIFECYCLES = new Set(['open', 'cohort', 'deadline', 'closing', 'retired', 'check']);
export const DATED_LIFECYCLES = new Set(['deadline', 'closing']);
export const FACT_KINDS = new Set(['eligibility', 'application', 'commitment', 'region', 'deadline', 'benefit', 'prerequisite']);
export const TRACKING_PARAM = /^(?:utm_|fbclid$|gclid$|mc_|ref$|referrer$|aff|affiliate)/i;

// The key order a new row is written in, and where a key added to an existing
// row is placed: the order most rows already use, so a diff shows the change
// and nothing else.
export const ROW_KEY_ORDER = Object.freeze([
  'kind', 'id', 'permalink', 'name', 'nameLanguage', 'homepage', 'summary', 'cost', 'added', 'costEvidence', 'costNote',
  'lifecycle', 'lifecycleDate', 'lifecycleNote', 'lifecycleEvidence', 'replacedBy', 'status',
  'openness', 'license', 'deployment', 'inferenceLocation', 'modelOpenness', 'links', 'linksChecked',
  'scope', 'level', 'topics', 'skills', 'about', 'languageCodes', 'languageEvidence', 'access', 'facts',
  'sharesDomainWith', 'track', 'madeBy', 'adoption', 'landmark', 'recommendedFor', 'landmarkReviewed',
]);
export const ACCESS_KEY_ORDER = Object.freeze(['region', 'countries', 'excludedCountries', 'account', 'audience', 'url', 'checked']);
export const EDITORIAL_KEYS = new Set(['landmark', 'recommendedFor', 'landmarkReviewed']);
// Property names that reach an object's prototype. Written through a field
// path, `links.__proto__.NODE_OPTIONS` once set NODE_OPTIONS on every object
// in the process, and Node copies inherited keys into every child process's
// environment (2026-11-19). No request may name one, anywhere.
export const PROTOTYPE_NAMES = new Set(['__proto__', 'prototype', 'constructor']);
// The longest a name in a request may be (a row's, a person's, a rename's).
export const MAX_NAME_LENGTH = 300;
const prototypeName = (dotted) => String(dotted).split('.').find((part) => PROTOTYPE_NAMES.has(part));

// What `update` may set on a map-only row, and which dated evidence block a
// change to it re-stamps. Fields with no block carry their quotation in the
// pull request only. Anything not listed has its own operation (lifecycle,
// fact, connect) or is not a field a change request may touch (id).
export const MAP_ONLY_FIELDS = new Map([
  ['name', {human: true, flag: 'identity', why: 'a rename breaks /landscape?q= deep links unless the old name stays in the new one'}],
  ['nameLanguage', {}],
  ['homepage', {human: true, flag: 'identity', why: 'the homepage is how the catalogue tells one record from another — a person confirms the provider moved it'}],
  ['summary', {}],
  ['cost', {evidence: 'costEvidence', flag: 'price'}],
  ['costNote', {evidence: 'costEvidence', flag: 'price'}],
  ['level', {}],
  ['scope', {}],
  ['topics', {}],
  ['skills', {}],
  ['track', {}],
  ['madeBy', {}],
  ['license', {}],
  ['openness', {}],
  ['deployment', {}],
  ['inferenceLocation', {}],
  ['modelOpenness', {}],
  ['languageCodes', {evidence: 'languageEvidence', flag: 'language'}],
  ['access.region', {evidence: 'access', flag: 'eligibility'}],
  ['access.countries', {evidence: 'access', flag: 'eligibility'}],
  ['access.excludedCountries', {evidence: 'access', flag: 'eligibility'}],
  ['access.account', {evidence: 'access', flag: 'eligibility'}],
  ['access.audience', {evidence: 'access', flag: 'eligibility'}],
  ['adoption', {flag: 'adoption'}],
  ['sharesDomainWith', {human: true, flag: 'identity', why: 'a shared-domain declaration says records on one site are different offers — a person confirms it'}],
  ['landmark', {human: true, flag: 'editorial', why: 'Featured is an editorial judgement'}],
  ['recommendedFor', {human: true, flag: 'editorial', why: 'Featured is an editorial judgement'}],
  ['landmarkReviewed', {human: true, flag: 'editorial', why: 'Featured is an editorial judgement'}],
]);
export const REDIRECTED_FIELDS = new Map([
  ['id', 'an id never changes in place — follow "Rename a project" in CONTRIBUTING.md'],
  ['kind', 'a row becomes a hub row only with a docs page — do it by hand'],
  ['lifecycle', "use op 'lifecycle'"],
  ['lifecycleDate', "use op 'lifecycle'"],
  ['lifecycleNote', "use op 'lifecycle'"],
  ['lifecycleEvidence', "use op 'lifecycle'"],
  ['replacedBy', "use op 'lifecycle' with to: 'retired' and replacedBy"],
  ['status', 'tombstones are written by hand'],
  ['facts', "use op 'fact'"],
  ['about', "use op 'connect' / 'disconnect' with relation 'about'"],
  ['costEvidence', 'evidence blocks are written from the operation\'s evidence'],
  ['languageEvidence', 'evidence blocks are written from the operation\'s evidence'],
  ['access.url', 'evidence blocks are written from the operation\'s evidence'],
  ['access.checked', 'evidence blocks are written from the operation\'s evidence'],
  ['linksChecked', 'evidence blocks are written from the operation\'s evidence'],
  ['added', 'the date a row was added does not change'],
]);

// A hub row's facts live in its page's front matter (CONTRIBUTING.md,
// "Front-matter schema"). `update` on a hub row names front-matter keys.
export const HUB_FIELDS = new Map([
  ['cost', {source: 'cost_source', flag: 'price'}],
  ['cost_note', {source: 'cost_source', flag: 'price'}],
  ['access', {flag: 'eligibility'}],
  // The page's "When" line: a date (status deadline/closing, written by op
  // 'lifecycle') or, between rounds, what is known about the next one.
  ['access_deadline', {source: 'access_deadline_source', flag: 'lifecycle'}],
  ['access_region', {source: 'access_region_source', flag: 'eligibility'}],
  // The three fields a page keeps as a list (`list` names the vocabulary its
  // items are checked against); every other field is one string.
  ['access_countries', {source: 'access_region_source', flag: 'eligibility', list: 'country'}],
  ['access_excluded_countries', {source: 'access_region_source', flag: 'eligibility', list: 'country'}],
  ['access_account', {source: 'access_account_source', flag: 'eligibility'}],
  ['access_audience', {flag: 'eligibility', list: 'audience'}],
  ['description', {}],
  // Providers move their official application/home pages independently of
  // this site's page paths. Keep that correction on the guarded write path.
  // It is a hub row's homepage, so a person makes it.
  ['source', {human: true, why: "a hub page's source is its homepage — a person confirms the provider moved it"}],
]);

// Generated from the canonical files, in this order. Each is the repo's own
// npm script or generator; none is re-implemented here.
export const GENERATORS = Object.freeze([
  {when: 'shelves', run: ['npm', 'run', '-s', 'landscape:generate']},
  {when: 'shelves|people', run: ['npm', 'run', '-s', 'people:topics']},
  {when: 'shelves', run: ['node', 'scripts/generate-learn-shelves.mjs']},
  {when: 'docs', run: ['npm', 'run', '-s', 'mention-index']},
]);
// The narrow gates CONTRIBUTING.md names for a catalogue change, plus the
// fast test that pins result counts. Each must run on a fresh checkout with no
// build, which is where an unattended agent applies its change: test:learning-filter needs
// .docusaurus and is left to `npm run check`, which the pull request runs in
// full.
export const VALIDATORS = Object.freeze([
  'landscape:check', 'validate:landscape', 'validate:people', 'validate:content', 'validate:entities',
  'validate:claim-dates', 'check:learn-shelves', 'mention-index:check', 'validate:governance',
  'test:landscape-filter',
]);
// Rollback covers everything a generator may write, not a list of the files
// we expect it to: a generator that grows a new output is still undone.
// Gates that only matter when a request touches their files: a logo moved or
// deleted by a rename or removal, an avatar deleted with a person.
export const CONDITIONAL_VALIDATORS = Object.freeze([
  {when: /^(?:data\/logo|static\/logos\/)/, run: ['audit:logos', 'test:logo-provenance']},
  {when: /^(?:data\/people\.json|static\/people-avatars\/)/, run: ['audit:avatars']},
]);
export const SNAPSHOT_DIRECTORIES = Object.freeze(['data', 'docs', 'src/data']);

export class RequestError extends Error {}

// ---------------------------------------------------------------------------
// Small pure helpers
// ---------------------------------------------------------------------------

export function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** The environment for a child process: a copy with no prototype. Node's
 * child_process copies inherited keys into a child's environment, even when
 * no `env` is given, so a key that reached Object.prototype would become
 * NODE_OPTIONS or GIT_CONFIG_* in every validator and git run. */
export function childEnv(extra = {}) {
  return Object.assign(Object.create(null), process.env, extra);
}

/** Key-order-independent equality for JSON values. */
export function sameValue(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  }
  if (isObject(a) && isObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => sameValue(a[key], b[key]));
  }
  return false;
}

export function show(value) {
  if (value === undefined) return '(absent)';
  const text = JSON.stringify(value);
  return text.length > 140 ? `${text.slice(0, 137)}…` : text;
}

/** A field by its dotted path, through own properties only: an inherited
 * method or prototype is never a field. */
export function getPath(object, dotted) {
  return dotted.split('.').reduce((value, key) => (isObject(value) && Object.hasOwn(value, key) ? value[key] : undefined), object);
}

function refusePrototypeName(dotted) {
  const name = prototypeName(dotted);
  if (name) throw new RequestError(`${dotted} names '${name}', which reaches an object's prototype — never a field`);
}

/** Put `key` into `object` at its canonical position (in place). */
export function placeKey(object, key, value, order = ROW_KEY_ORDER) {
  refusePrototypeName(key);
  if (Object.hasOwn(object, key)) {
    object[key] = value;
    return;
  }
  const entries = Object.entries(object);
  const rank = (k) => {
    const index = order.indexOf(k);
    return index === -1 ? order.length : index;
  };
  let at = entries.length;
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    if (rank(entries[i][0]) <= rank(key)) {
      at = i + 1;
      break;
    }
    at = i;
  }
  entries.splice(at, 0, [key, value]);
  for (const k of Object.keys(object)) delete object[k];
  for (const [k, v] of entries) object[k] = v;
}

/** Set (or with undefined remove) a field by its dotted path, creating only
 * own objects on the way: an inherited object is never written into. */
export function setPath(object, dotted, value) {
  refusePrototypeName(dotted);
  const parts = dotted.split('.');
  let target = object;
  for (const part of parts.slice(0, -1)) {
    if (!Object.hasOwn(target, part) || !isObject(target[part])) placeKey(target, part, {});
    target = target[part];
  }
  const last = parts.at(-1);
  if (value === undefined) {
    if (Object.hasOwn(target, last)) delete target[last];
  } else placeKey(target, last, value, parts.length > 1 && parts[0] === 'access' ? ACCESS_KEY_ORDER : ROW_KEY_ORDER);
}

/** A row in canonical key order, recursively for `access`. */
export function canonicalRow(row) {
  const out = {};
  for (const key of [...ROW_KEY_ORDER, ...Object.keys(row).filter((k) => !ROW_KEY_ORDER.includes(k))]) {
    if (!Object.hasOwn(row, key)) continue;
    if (key === 'access' && isObject(row.access)) {
      const access = {};
      for (const k of [...ACCESS_KEY_ORDER, ...Object.keys(row.access).filter((k) => !ACCESS_KEY_ORDER.includes(k))]) {
        if (Object.hasOwn(row.access, k)) access[k] = row.access[k];
      }
      out.access = access;
    } else if (key === 'facts' && Array.isArray(row.facts)) {
      out.facts = row.facts.map((fact) => ({kind: fact.kind, value: fact.value, url: fact.url, checked: fact.checked}));
    } else {
      out[key] = row[key];
    }
  }
  return out;
}

export function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The site a URL belongs to, for "is this the provider's own page?": the
 * registrable part of the host (help.openai.com and openai.com are one site),
 * with the common two-part public suffixes (ac.uk, com.au, co.jp …). */
export function siteOf(url) {
  try {
    const labels = new URL(url).hostname.toLowerCase().replace(/^www\./, '').split('.');
    if (labels.length <= 2) return labels.join('.');
    const tail2 = labels.slice(-2).join('.');
    const twoPart = /^(?:ac|co|com|edu|gov|govt|org|net|nic|or|ne|go|mil|sch)\.[a-z]{2}$/.test(tail2);
    return labels.slice(twoPart ? -3 : -2).join('.');
  } catch {
    return null;
  }
}

/** Problems with a URL a change request wants to write. */
export function urlProblems(url) {
  if (typeof url !== 'string' || url.trim() === '') return ['is missing'];
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return [`'${url}' is not a URL`];
  }
  const problems = [];
  if (parsed.protocol !== 'https:') problems.push(`'${url}' must be https`);
  const tracking = [...parsed.searchParams.keys()].filter((key) => TRACKING_PARAM.test(key));
  if (tracking.length) problems.push(`'${url}' carries tracking or referral parameter(s) ${tracking.join(', ')}`);
  return problems;
}

/** Every dated evidence URL a row cites, with where it sits. */
export function evidenceBlocks(item) {
  const blocks = [];
  const add = (where, block) => {
    if (isObject(block) && typeof block.url === 'string') blocks.push({where, block});
  };
  add('costEvidence', item.costEvidence);
  add('lifecycleEvidence', item.lifecycleEvidence);
  add('languageEvidence', item.languageEvidence);
  add('access', item.access);
  add('adoption.evidence', item.adoption?.evidence);
  (item.facts ?? []).forEach((fact, index) => add(`facts[${index}]`, fact));
  return blocks;
}

export function sitesOfRow(item, page) {
  const sites = new Set();
  const note = (url) => {
    const site = siteOf(url);
    if (site) sites.add(site);
  };
  note(item.homepage);
  for (const {block} of evidenceBlocks(item)) note(block.url);
  for (const url of Object.values(item.links ?? {})) note(url);
  if (page) {
    for (const key of ['source', 'homepage', 'cost_source', 'access_region_source', 'access_account_source', 'access_deadline_source']) {
      note(page.fm[key]);
    }
  }
  return sites;
}

// ---------------------------------------------------------------------------
// Front matter: line-level edits that leave every other byte alone
// ---------------------------------------------------------------------------

export const BARE_TOKEN = /^[a-z0-9-]+$/;

// A list item YAML reads back unchanged without quotes: a word or name of
// letters, spaces, periods, apostrophes and hyphens ("Côte d’Ivoire"), not a
// YAML keyword.
const PLAIN_ITEM = /^[\p{L}](?:[\p{L}\p{M} .’'-]*[\p{L}\p{M}.])?$/u;
const YAML_WORD = /^(?:true|false|null|yes|no|on|off|y|n)$/i;

/** A front-matter value as YAML on one line. A list's items are written
 * bare only when they are plain words and JSON-quoted otherwise, so no item
 * can close the list or start another key: items were once joined raw, and
 * one reading `France]\n---\n…` ended the front matter and put MDX into
 * the page (2026-11-19). */
export function formatScalar(key, value, previousLine) {
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item !== 'string' || /[\u0000-\u001f\u007f\u2028\u2029]/.test(item)) {
        throw new RequestError(`${key}: each item of a list is one line of text`);
      }
    }
    return `[${value.map((item) => ((BARE_TOKEN.test(item) || PLAIN_ITEM.test(item)) && !YAML_WORD.test(item) ? item : JSON.stringify(item))).join(', ')}]`;
  }
  const text = String(value);
  const wasQuoted = previousLine ? /^[A-Za-z_]+:\s*["']/.test(previousLine) : null;
  if (wasQuoted === false && BARE_TOKEN.test(text)) return text;
  if (wasQuoted === null && BARE_TOKEN.test(text) && !ISO_DATE.test(text)) return text;
  return JSON.stringify(text);
}

/** Set (or with null remove) one front-matter key. New keys go after `after`
 * when it exists, else before `last_checked`, else at the end. */
export function setFrontMatter(source, key, value, {after = null} = {}) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) throw new RequestError('page has no front matter');
  const lines = match[1].split('\n');
  const at = lines.findIndex((line) => line.startsWith(`${key}:`));
  if (value === null || value === undefined) {
    if (at !== -1) lines.splice(at, 1);
  } else if (at !== -1) {
    lines[at] = `${key}: ${formatScalar(key, value, lines[at])}`;
  } else {
    const line = `${key}: ${formatScalar(key, value, null)}`;
    const afterAt = after ? lines.findIndex((l) => l.startsWith(`${after}:`)) : -1;
    const checkedAt = lines.findIndex((l) => l.startsWith('last_checked:'));
    if (afterAt !== -1) lines.splice(afterAt + 1, 0, line);
    else if (checkedAt !== -1) lines.splice(checkedAt, 0, line);
    else lines.push(line);
  }
  const written = lines.find((entry) => entry.startsWith(`${key}:`));
  if (written !== undefined && /[\r\n\u2028\u2029]/.test(written)) throw new RequestError(`${key}: a front-matter value is one line`);
  const next = `---\n${lines.join('\n')}\n---${source.slice(match[0].length)}`;
  // A front-matter edit never reaches the page body: read the result back
  // the way the page is read, and refuse unless the body is byte-identical.
  const reread = next.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!reread || reread[1].split('\n').length !== lines.length || next.slice(reread[0].length) !== source.slice(match[0].length)) {
    throw new RequestError(`${key}: the new value would change the page outside its front matter`);
  }
  return next;
}

export function pageBody(source) {
  return source.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
}

// ---------------------------------------------------------------------------
// The workspace: the canonical files, read once, edited in memory
// ---------------------------------------------------------------------------

/**
 * Everything a request can touch, loaded from `root`. Edits stay in memory
 * until `files()` hands them to apply(); nothing here writes to disk.
 */
export function openWorkspace(root) {
  const model = loadModel(root);
  const texts = new Map();
  const json = new Map();
  const read = (rel) => {
    if (!texts.has(rel)) texts.set(rel, fs.readFileSync(path.join(root, rel), 'utf8'));
    return texts.get(rel);
  };
  const original = new Map();
  const remember = (rel) => {
    if (!original.has(rel)) original.set(rel, read(rel));
  };
  const doc = (rel) => {
    if (!json.has(rel)) {
      remember(rel);
      json.set(rel, JSON.parse(read(rel)));
    }
    return json.get(rel);
  };

  // Rows by canonical id, pointing into the mutable shelf documents.
  const rows = new Map();
  const shelves = new Map();
  const manifest = doc('data/landscape-source/manifest.json');
  for (const category of manifest.categories) {
    for (const relativeFile of category.subcategories) {
      const rel = `data/landscape-source/${relativeFile}`;
      const shelf = doc(rel);
      const entry = {rel, pillar: category.key, key: shelf.key, label: shelf.label, shelf};
      shelves.set(`${category.key}/${shelf.key}`, entry);
      shelves.set(shelf.key, entry);
      for (const item of shelf.items) {
        const id = canonicalRowId(item);
        if (id) rows.set(id, {id, item, shelf: entry});
      }
    }
  }
  const pagesByPermalink = new Map(model.pages.map((page) => [page.permalink, page]));
  const pageText = (page) => {
    remember(page.rel);
    return read(page.rel);
  };
  const setPageText = (page, text) => {
    remember(page.rel);
    texts.set(page.rel, text);
    // The next operation in the same request reads the page as it is now:
    // a lifecycle that drops access_deadline, then an update of the same
    // page, once compared against the deadline already removed.
    page.fm = readFrontmatter(text);
  };
  // Binary files a request moves or deletes (a logo, an avatar), applied
  // after the text edits; text files a request creates have no `before`.
  const binary = [];
  return {
    root,
    model,
    rows,
    shelves,
    /** Any JSON file under the repository, parsed once and edited in place. */
    json: doc,
    /** Any text file (docs, fixtures), read once; setText records an edit. */
    text: (rel) => {
      remember(rel);
      return read(rel);
    },
    setText: (rel, value) => {
      remember(rel);
      texts.set(rel, value);
    },
    exists: (rel) => texts.has(rel) || fs.existsSync(path.join(root, rel)),
    createText: (rel, value) => {
      original.set(rel, null);
      texts.set(rel, value);
    },
    /** The docs pages as they will be after this request: moved and created
     * pages in, deleted ones out. */
    docPages() {
      const rels = new Set(model.pages.map((page) => page.rel));
      for (const [rel, before] of original) if (before === null && /^docs\/.*\.mdx?$/.test(rel)) rels.add(rel);
      for (const [rel, text] of texts) if (text === null) rels.delete(rel);
      return [...rels].sort();
    },
    deleteText: (rel) => {
      remember(rel);
      texts.set(rel, null);
    },
    moveFile: (from, to) => binary.push({op: 'move', from, to}),
    deleteFile: (rel) => binary.push({op: 'delete', from: rel}),
    restoreFile: (to, bytes) => binary.push({op: 'restore', to, base64: bytes.toString('base64')}),
    binary: () => [...binary],
    /** Keep the id index true after a row is renamed, moved or removed. */
    reindex(id, entry) {
      if (entry) rows.set(id, entry);
      else rows.delete(id);
    },
    people: () => doc('data/people.json'),
    watchlist: () => doc('data/watchlist.json'),
    verificationQueue: () => doc('data/verification-queue.json'),
    registry: model.registry,
    pageOf(row) {
      return row.item.kind === 'hub' ? pagesByPermalink.get(row.item.permalink) ?? null : null;
    },
    pageText,
    setPageText,
    touch: remember,
    /** [{rel, before, after}] for every file whose text would change
     * (`before` null: a new file; `after` null: a deleted one). */
    files() {
      const out = [];
      for (const [rel, before] of original) {
        // A JSON file that was only read, or edited back to what it was,
        // keeps its own bytes: data/navigator-picks.json is hand-formatted,
        // and serializing it unchanged once rewrote the whole file.
        if (json.has(rel) && before !== null && isDeepStrictEqual(JSON.parse(before), json.get(rel))) continue;
        const after = json.has(rel) ? `${JSON.stringify(json.get(rel), null, 2)}\n` : texts.get(rel);
        if (after !== before) out.push({rel, before, after});
      }

      return out.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
    },
  };
}

// ---------------------------------------------------------------------------
// Request shape
// ---------------------------------------------------------------------------

/** Structural problems with a request, before anything is resolved. The JSON
 * Schema in maintenance/ describes the same shape for a model's structured
 * output; this is the check that is actually enforced. */
export function requestShapeProblems(request) {
  const problems = [];
  if (!isObject(request)) return ['a change request must be a JSON object'];
  if (request.version !== CHANGE_REQUEST_VERSION) problems.push(`version must be ${CHANGE_REQUEST_VERSION}`);
  if (typeof request.id !== 'string' || !REQUEST_ID.test(request.id) || request.id.length > 80) {
    problems.push('id must be lower-case kebab-case, at most 80 characters (it names the branch)');
  }
  if (typeof request.title !== 'string' || request.title.trim().length < 8 || request.title.length > 120) {
    problems.push('title must be 8-120 characters (it is the pull request title)');
  } else if (/[\u0000-\u001f\u007f\u2028\u2029]/.test(request.title)) {
    // A carriage return in a title once closed the run summary's code block
    // and put a heading and a link below it (2026-11-19).
    problems.push('title must be one line of text, with no control characters (it is the pull request title)');
  }
  if (!isObject(request.actor) || !ACTOR_KINDS.has(request.actor.kind) || typeof request.actor.name !== 'string' || !request.actor.name) {
    problems.push("actor must be {kind: 'human' | 'agent', name} — 'agent' for an unattended run");
  }
  if (!Array.isArray(request.operations) || request.operations.length === 0) {
    problems.push('operations must be a non-empty array');
  } else if (request.operations.length > MAX_OPERATIONS) {
    problems.push(`at most ${MAX_OPERATIONS} operations per request, so a reviewer can read the pull request — split it`);
  } else {
    request.operations.forEach((op, index) => {
      if (!isObject(op) || !OPERATIONS.includes(op.op)) {
        problems.push(`operations[${index}].op must be one of ${OPERATIONS.join(', ')}`);
      }
    });
  }
  for (const key of Object.keys(request)) {
    if (!['$schema', 'version', 'id', 'title', 'actor', 'rationale', 'tasks', 'operations'].includes(key)) {
      problems.push(`unknown top-level key '${key}'`);
    }
  }
  // `npm run hub -- new` writes <placeholders>; one left in is a request
  // nobody finished.
  const placeholders = [];
  const visit = (value, where) => {
    if (typeof value === 'string' && /^<[^<>]+>$/.test(value.trim())) placeholders.push(where);
    else if (Array.isArray(value)) value.forEach((v, i) => visit(v, `${where}[${i}]`));
    else if (isObject(value)) for (const [k, v] of Object.entries(value)) visit(v, `${where}.${k}`);
    if (isObject(value)) for (const k of Object.keys(value)) if (/^<[^<>]+>$/.test(k)) placeholders.push(`${where}.${k}`);
  };
  visit(request, 'request');
  if (placeholders.length) problems.push(`unfilled placeholder(s): ${placeholders.slice(0, 8).join(', ')}${placeholders.length > 8 ? ', …' : ''}`);
  // A prototype name as a key or a key's dotted part, as a field path in
  // `unset`, or as a whole value (an id, a shelf): refused before anything
  // is resolved, whatever the operation.
  const prototypeUses = new Set();
  const longNames = [];
  const scan = (value, where, isPath = false) => {
    if (typeof value === 'string') {
      const name = isPath ? prototypeName(value) : (PROTOTYPE_NAMES.has(value.trim()) ? value.trim() : null);
      if (name) prototypeUses.add(`${where} names '${name}'`);
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => scan(v, `${where}[${i}]`, isPath));
    } else if (isObject(value)) {
      for (const key of Object.keys(value)) {
        const name = prototypeName(key);
        if (name) prototypeUses.add(`${where} key '${key}' names '${name}'`);
        // A name is a title, not a page: one of 32,000 spaces once made the
        // duplicate check's name matching run for most of a minute
        // (2026-11-19). The longest real name is 161 characters.
        if (key === 'name' && typeof value[key] === 'string' && value[key].length > MAX_NAME_LENGTH) longNames.push(`${where}.name`);
        scan(value[key], `${where}.${key}`, key === 'unset');
      }
    }
  };
  scan(request, 'request');
  for (const use of prototypeUses) problems.push(`${use}, which reaches an object's prototype — never a field, key or id`);
  for (const where of longNames) problems.push(`${where} is longer than ${MAX_NAME_LENGTH} characters — a name, not a description`);
  return problems;
}

// ---------------------------------------------------------------------------
// Planning: resolve every operation against the workspace
// ---------------------------------------------------------------------------

/** The calendar date where this runs. A `checked` date is the day a person
 * looked, on their own calendar; CI runs in UTC. */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function context(request, options) {
  const today = options.today ?? localToday();
  return {
    today,
    agent: request.actor?.kind === 'agent',
    hubmatch: options.hubmatch ?? null,
    // Ids and homepages other OPEN proposals already add (id -> where,
    // accountIdentity(homepage) -> where), so two agent runs a day apart do not
    // open two pull requests for one course.
    pending: options.pending ?? {ids: new Map(), homepages: new Map()},
  };
}

/** The `pending` option from pull request bodies (describe() embeds a
 * machine-readable hub-change-request comment in each). The LAST marker is
 * the one describe() wrote: text above it came from the request, and a
 * model once put a marker in its rationale to mark other tasks as already
 * proposed (2026-11-19). */
export function pendingFromBodies(bodies) {
  const pending = {ids: new Map(), homepages: new Map(), tasks: new Map()};
  for (const {where, body} of bodies) {
    const match = [...String(body ?? '').matchAll(/<!-- hub-change-request (\{.*?\}) -->/g)].at(-1);
    if (!match) continue;
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch {
      continue;
    }
    for (const id of data.ids ?? []) pending.ids.set(id, where);
    for (const url of data.homepages ?? []) pending.homepages.set(accountIdentity(url), where);
    for (const task of data.tasks ?? []) pending.tasks.set(task, where);
  }
  return pending;
}

/** The evidence an operation carries, checked. `stamp` is false for
 * relationship evidence, which records no date. */
export function readEvidence(op, ctx, out, {required = true, stamp = true} = {}) {
  const evidence = op.evidence;
  if (evidence === undefined) {
    if (required) out.errors.push('needs evidence {url, checked, quote} from the official page you read');
    return null;
  }
  if (!isObject(evidence)) {
    out.errors.push('evidence must be an object {url, checked, quote}');
    return null;
  }
  for (const problem of urlProblems(evidence.url)) out.errors.push(`evidence.url ${problem}`);
  if (stamp) checkedDateProblems(evidence.checked, ctx, out, 'evidence.checked');
  if (ctx.agent && (typeof evidence.quote !== 'string' || evidence.quote.trim().length < 12)) {
    out.errors.push('evidence.quote is required from an unattended agent: the exact words on the page that support this change');
  }
  if (typeof evidence.quote === 'string' && evidence.quote.length > QUOTE_MAX) {
    out.errors.push(`evidence.quote is over ${QUOTE_MAX} characters — quote the sentence, not the page`);
  }
  return evidence;
}

export function checkedDateProblems(checked, ctx, out, label) {
  if (typeof checked !== 'string' || !ISO_DATE.test(checked)) {
    out.errors.push(`${label} must be the YYYY-MM-DD date you read the page`);
    return;
  }
  // One day of slack: a page read today in Asia is "tomorrow" to a UTC runner.
  if (checked > addDays(ctx.today, 1)) out.errors.push(`${label} ${checked} is in the future (today is ${ctx.today})`);
  if (ctx.agent && checked < addDays(ctx.today, -AGENT_EVIDENCE_WINDOW_DAYS)) {
    out.errors.push(`${label} ${checked} is more than ${AGENT_EVIDENCE_WINDOW_DAYS} days old — re-read the page and re-propose`);
  }
}

export function noteEvidenceSite(url, row, page, out) {
  const site = siteOf(url);
  const known = sitesOfRow(row, page);
  if (site && known.size > 0 && !known.has(site)) {
    out.warnings.push(`evidence is on ${site}, a site this record does not cite yet (${[...known].join(', ')}) — confirm it is the provider's own page`);
    out.flags.add('new-evidence-site');
  }
}

export function needRow(ws, id, out, {live = false} = {}) {
  const row = typeof id === 'string' ? ws.rows.get(id) : null;
  if (!row) {
    const retired = typeof id === 'string' ? ws.registry.landscape.get(id) : null;
    out.errors.push(
      retired
        ? `'${id}' is a retired id (${retired.reason})${retired.replacedBy ? ` — its successor is '${retired.replacedBy}'` : ''}`
        : `no row has id '${id}' — run npm run landscape:find -- ${id}`,
    );
    return null;
  }
  if (row.item.status === 'retired') {
    out.errors.push(`'${id}' is a tombstone; it renders nowhere`);
    return null;
  }
  if (live && isRetiredRow(ws, row)) {
    out.errors.push(`'${id}' is lifecycle 'retired'`);
    return null;
  }
  return row;
}

export function isRetiredRow(ws, row) {
  if (row.item.lifecycle === 'retired') return true;
  const page = ws.pageOf(row);
  return page ? page.fm.access_status === 'retired' : false;
}

export function rowName(ws, row) {
  return row.item.kind === 'hub' ? ws.pageOf(row)?.title ?? row.id : row.item.name ?? row.id;
}

export function rowHomepage(ws, row) {
  return row.item.kind === 'hub' ? ws.pageOf(row)?.fm.source ?? null : row.item.homepage ?? null;
}

/** The value `expect` must name before a field may be replaced. */
export function guardedChange(field, current, wanted, op, out) {
  if (sameValue(current, wanted)) return 'already';
  const expected = isObject(op.expect) ? op.expect[field] : undefined;
  const hasExpect = isObject(op.expect) && Object.hasOwn(op.expect, field);
  if (current === undefined) {
    if (hasExpect && expected !== null && expected !== undefined) {
      out.errors.push(`${field}: expected ${show(expected)}, but the record has no value — it changed since this proposal was written`);
      return 'conflict';
    }
    return 'apply';
  }
  if (!hasExpect) {
    out.errors.push(`${field} already holds ${show(current)} — name it in expect.${field} to replace it (no blind overwrites)`);
    return 'conflict';
  }
  if (!sameValue(current, expected)) {
    out.errors.push(`${field}: expected ${show(expected)}, found ${show(current)} — the record changed since this proposal was written; re-read and re-propose`);
    return 'conflict';
  }
  return 'apply';
}

export function stampBlock(item, where, evidence, out, change) {
  const current = where === 'linksChecked' ? item.linksChecked : getPath(item, where === 'access' ? 'access' : where);
  const previous = where === 'linksChecked' ? current : current?.checked;
  if (typeof previous === 'string' && previous > evidence.checked) {
    out.errors.push(`${where} was checked ${previous}, later than this evidence (${evidence.checked}) — a newer check exists`);
    return;
  }
  if (where === 'linksChecked') {
    placeKey(item, 'linksChecked', evidence.checked);
  } else if (where === 'access') {
    if (!isObject(item.access)) placeKey(item, 'access', {});
    setPath(item, 'access.url', evidence.url);
    setPath(item, 'access.checked', evidence.checked);
  } else {
    placeKey(item, where, {url: evidence.url, checked: evidence.checked});
  }
  change(where, previous ? {checked: previous} : undefined, {url: evidence.url, checked: evidence.checked});
}
