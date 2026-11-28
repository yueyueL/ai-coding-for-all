#!/usr/bin/env node

// The monitoring registry, checked without the network.
//
// maintenance/sources.json lists the places agents watch for changes
// (maintenance/playbooks/monitor.md). It is a list of leads, never evidence,
// but a wrong entry still misleads: a channel nobody verified, a duplicate
// that doubles the reading, a record id that names a row that was renamed.
// This checks:
//
//   - the shape, against maintenance/sources.schema.json itself: the small
//     part of JSON Schema it uses is implemented below, and a keyword this
//     file does not implement is an error, so the schema can never say
//     something that is not enforced;
//   - unique ids, and unique urls (case, "www." and a trailing slash aside);
//   - every date real, and no later than tomorrow (one day of slack: a page
//     read today in Asia is "tomorrow" to a UTC runner);
//   - an X account's url is https://x.com/<handle>, its access is "x", and
//     the page that verifies it (required for an official account) is not
//     on X; no feed is on X;
//   - status and its statusSince date say whether a source is active, on
//     probation or a candidate, never a "Probation since" note; finds is a
//     count, never negative;
//   - every `record` and `informs` id names a live row in
//     data/landscape-source/ (a `record` may be person:<id>, a person in
//     data/people.json); a removed id names its successor when it has one;
//   - no source id is a row id or a person id: a rename, merge or removal of
//     a record is refused while any tracked file still names it, so a source
//     that shared its id would block that change for no reason.
//
//   node scripts/validate-sources.mjs [--file <sources.json>] [--today YYYY-MM-DD]
//
// Exit 0 when valid, 1 when not, 2 on a usage error. Nothing here depends on
// today's date except refusing dates after tomorrow, which time only makes
// truer.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {addDays, localToday} from './lib/change-requests/core.mjs';
import {canonicalRowId} from './lib/relationship-health.mjs';

export const SOURCES_FILE = 'maintenance/sources.json';
export const SCHEMA_FILE = 'maintenance/sources.schema.json';

// ---------------------------------------------------------------------------
// The JSON Schema subset maintenance/sources.schema.json uses
// ---------------------------------------------------------------------------

const ANNOTATIONS = new Set(['$schema', '$id', 'title', 'description', '$comment', 'examples']);
const KEYWORDS = new Set([
  ...ANNOTATIONS, 'type', 'const', 'enum', 'required', 'properties', 'additionalProperties', 'items',
  'minItems', 'uniqueItems', 'pattern', 'minLength', 'maxLength', '$ref', '$defs', 'allOf', 'if', 'then',
]);

const typeOf = (value) => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function resolveRef(root, ref) {
  const match = /^#\/\$defs\/([A-Za-z0-9_-]+)$/.exec(String(ref));
  const target = match ? root.$defs?.[match[1]] : undefined;
  if (!target) throw new Error(`${SCHEMA_FILE}: cannot resolve $ref ${JSON.stringify(ref)} (only #/$defs/<name> is supported)`);
  return target;
}

/** [{at, message}] for `value` against `schema`. Throws on a keyword this
 * function does not implement. */
export function schemaProblems(schema, value, root = schema, at = '') {
  const problems = [];
  const say = (message) => problems.push({at, message});
  for (const keyword of Object.keys(schema)) {
    if (!KEYWORDS.has(keyword)) throw new Error(`${SCHEMA_FILE}: unsupported schema keyword '${keyword}' at ${at || 'the top'}: implement it in scripts/validate-sources.mjs or leave it out`);
  }
  if (schema.$ref !== undefined) problems.push(...schemaProblems(resolveRef(root, schema.$ref), value, root, at));
  const type = typeOf(value);
  if (schema.type !== undefined) {
    const ok = schema.type === type || (schema.type === 'number' && type === 'integer');
    if (!ok) {
      say(`must be ${schema.type === 'array' || schema.type === 'object' ? 'an' : 'a'} ${schema.type}, not ${type}`);
      return problems;
    }
  }
  if (schema.const !== undefined && !same(schema.const, value)) say(`must be ${JSON.stringify(schema.const)}`);
  if (schema.enum !== undefined && !schema.enum.some((option) => same(option, value))) {
    say(`${JSON.stringify(value)} is not one of ${schema.enum.map((option) => JSON.stringify(option)).join(', ')}`);
  }
  if (type === 'string') {
    const length = [...value].length;
    if (schema.minLength !== undefined && length < schema.minLength) say(`must be at least ${schema.minLength} characters`);
    if (schema.maxLength !== undefined && length > schema.maxLength) say(`must be at most ${schema.maxLength} characters (it has ${length})`);
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) say(`${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (type === 'array') {
    if (schema.minItems !== undefined && value.length < schema.minItems) say(`must list at least ${schema.minItems}`);
    if (schema.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) say('lists the same value twice');
    if (schema.items !== undefined) value.forEach((item, index) => problems.push(...schemaProblems(schema.items, item, root, `${at}[${index}]`)));
  }
  if (type === 'object') {
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) say(`is missing ${key}`);
    const properties = schema.properties ?? {};
    for (const [key, item] of Object.entries(value)) {
      if (Object.hasOwn(properties, key)) problems.push(...schemaProblems(properties[key], item, root, at ? `${at}.${key}` : key));
      else if (schema.additionalProperties === false) say(`has a field the schema does not define: ${key}`);
    }
    if (schema.additionalProperties !== undefined && schema.additionalProperties !== false) {
      throw new Error(`${SCHEMA_FILE}: additionalProperties must be false (the only form scripts/validate-sources.mjs implements)`);
    }
  }
  for (const part of schema.allOf ?? []) {
    if (part.if !== undefined) {
      if (schemaProblems(part.if, value, root, at).length) continue;
      const because = Object.entries(part.if.properties ?? {}).map(([key, rule]) => `${key} is ${JSON.stringify(rule.const)}`).join(' and ');
      for (const problem of schemaProblems(part.then ?? {}, value, root, at)) {
        problems.push({...problem, message: because ? `${problem.message} (required when ${because})` : problem.message});
      }
    } else {
      problems.push(...schemaProblems(part, value, root, at));
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// The catalogue the registry points at
// ---------------------------------------------------------------------------

/** Row ids (with whether each is a tombstone), person ids, and the removed
 * ids with their successors, read from the repository at `root`. */
export function loadCatalogue(root) {
  const read = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const rows = new Map();
  for (const category of read('data/landscape-source/manifest.json').categories) {
    for (const rel of category.subcategories) {
      for (const item of read(`data/landscape-source/${rel}`).items) {
        const id = canonicalRowId(item);
        if (id) rows.set(id, {tombstone: item.status === 'retired'});
      }
    }
  }
  const people = new Set(read('data/people.json').people.map((person) => person.id));
  const registry = read('data/retired-ids.json');
  const removed = {
    rows: new Map(Object.entries(registry.landscape ?? {}).map(([id, entry]) => [id, entry?.replacedBy ?? null])),
    people: new Map(Object.entries(registry.people ?? {}).map(([id, entry]) => [id, entry?.replacedBy ?? null])),
  };
  return {rows, people, removed};
}

// ---------------------------------------------------------------------------
// The rules a schema cannot say
// ---------------------------------------------------------------------------

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ROW_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RECORD_ID = /^(?:person:)?[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The same place, whatever the case of the host, "www." or a trailing slash. */
export function urlKey(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.host.toLowerCase().replace(/^www\./, '')}${parsed.pathname.replace(/\/+$/, '')}${parsed.search}`;
  } catch {
    return String(url);
  }
}

function dateProblem(value, today) {
  if (typeof value !== 'string' || !ISO.test(value)) return null; // the schema reports the shape
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return `${value} is not a real date`;
  if (value > addDays(today, 1)) return `${value} is in the future (today is ${today})`;
  return null;
}

const hostOf = (url) => {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return '';
  }
};
const onX = (url) => /(?:^|\.)(?:x\.com|twitter\.com)$/.test(hostOf(url));

function idProblem(id, catalogue, {person = false} = {}) {
  if (typeof id !== 'string') return null;
  if (person && id.startsWith('person:')) {
    const personId = id.slice('person:'.length);
    if (catalogue.people.has(personId)) return null;
    const successor = catalogue.removed.people.get(personId);
    if (catalogue.removed.people.has(personId)) return `names ${id}, who was removed from data/people.json${successor ? `; the successor is person:${successor}` : ''}`;
    return `names ${id}, who is not in data/people.json`;
  }
  const row = catalogue.rows.get(id);
  if (row && !row.tombstone) return null;
  if (row?.tombstone || catalogue.removed.rows.has(id)) {
    const successor = catalogue.removed.rows.get(id);
    return `names '${id}', which was removed (data/retired-ids.json)${successor ? `; its successor is '${successor}'` : ''}`;
  }
  return `names '${id}', which is not a row in data/landscape-source/${person ? ' (a person is person:<id>)' : ''}`;
}

/**
 * Every problem with the registry `doc`, as {at, message}, and a summary.
 * `catalogue` is loadCatalogue()'s answer; `today` is YYYY-MM-DD.
 */
export function validateSources({doc, schema, catalogue, today}) {
  const problems = [...schemaProblems(schema, doc)];
  const sources = Array.isArray(doc?.sources) ? doc.sources : [];
  const label = (index) => {
    const id = sources[index]?.id;
    return `sources[${index}]${typeof id === 'string' ? ` (${id})` : ''}`;
  };
  // Name each schema problem inside a source by its id as well.
  for (const problem of problems) {
    const match = /^sources\[(\d+)\](.*)$/.exec(problem.at);
    if (match) problem.at = `${label(Number(match[1]))}${match[2]}`;
  }
  const say = (index, message) => problems.push({at: index === null ? '' : label(index), message});

  const updated = dateProblem(doc?.updated, today);
  if (updated) problems.push({at: 'updated', message: updated});

  const ids = new Map();
  const urls = new Map();
  sources.forEach((source, index) => {
    if (!source || typeof source !== 'object') return;
    if (typeof source.id === 'string') {
      if (ids.has(source.id)) say(index, `uses the id of ${label(ids.get(source.id))}`);
      else ids.set(source.id, index);
      if (catalogue.rows.has(source.id)) say(index, `has the id of the row '${source.id}': give the source its own id (a rename or removal of the row is refused while a file still names it)`);
      if (catalogue.people.has(source.id)) say(index, `has the id of the person '${source.id}': give the source its own id`);
    }
    if (typeof source.url === 'string') {
      const key = urlKey(source.url);
      if (urls.has(key)) say(index, `has the url of ${label(urls.get(key))} (${source.url})`);
      else urls.set(key, index);
    }
    for (const field of ['checked', 'statusSince', 'lastPost', 'lastUseful']) {
      const problem = dateProblem(source[field], today);
      if (problem) say(index, `${field} ${problem}`);
    }
    // One place says a source is on trial: status and statusSince, which the
    // weekly upkeep sorts by. The old "Probation since" note would say it twice.
    if (typeof source.notes === 'string' && /probation since/i.test(source.notes)) {
      say(index, 'says "Probation since" in notes: use status "probation" and statusSince instead');
    }
    if (Number.isInteger(source.finds) && source.finds < 0) say(index, `finds is a count of verified discoveries, never ${source.finds}`);
    if (source.kind === 'x-account') {
      if (typeof source.url === 'string' && !/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}$/.test(source.url)) say(index, `an X account's url is https://x.com/<handle>, not ${source.url}`);
      if (typeof source.verifiedFrom === 'string' && onX(source.verifiedFrom)) say(index, `verifiedFrom must be an official page off X that links the handle, not ${source.verifiedFrom}`);
      // Only an agent with X access reads x.com; one without it must know to skip.
      if (source.access !== 'x') say(index, `an X account's access is "x" (only an agent with X access can read it), not ${JSON.stringify(source.access ?? 'open')}`);
    }
    // A feed is a way to read a source without a login: never a page on X,
    // and never a service that gets round a login wall.
    if (typeof source.feed === 'string' && onX(source.feed)) say(index, `feed must not be on X (${source.feed}): an X account has no open feed`);
    // An id the schema already refuses (its pattern) is not looked up again.
    const record = RECORD_ID.test(String(source.record)) ? idProblem(source.record, catalogue, {person: true}) : null;
    if (record) say(index, `record ${record}`);
    for (const id of Array.isArray(source.informs) ? source.informs : []) {
      const problem = ROW_ID.test(String(id)) ? idProblem(id, catalogue) : null;
      if (problem) say(index, `informs ${problem}`);
      if (id === source.record) say(index, `informs repeats its record '${id}'`);
    }
  });

  const count = (fn) => sources.filter(fn).length;
  const summary = {
    sources: sources.length,
    priority: [1, 2, 3].map((priority) => count((source) => source?.priority === priority)),
    discovery: count((source) => source?.role === 'discovery'),
    probation: count((source) => source?.status === 'probation'),
    candidates: count((source) => source?.status === 'candidate'),
    withRecord: count((source) => typeof source?.record === 'string'),
    notEnglish: count((source) => Array.isArray(source?.language) && !source.language.includes('en')),
  };
  return {problems, summary};
}

// ---------------------------------------------------------------------------
// Command line
// ---------------------------------------------------------------------------

function main(args) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const option = (name) => {
    const at = args.indexOf(name);
    if (at === -1) return null;
    const value = args[at + 1];
    if (value === undefined || value.startsWith('--')) {
      console.error(`validate-sources: ${name} needs a value`);
      process.exit(2);
    }
    return value;
  };
  const file = option('--file') ?? path.join(root, SOURCES_FILE);
  const today = option('--today') ?? localToday();
  if (!ISO.test(today)) {
    console.error('validate-sources: --today must be YYYY-MM-DD');
    process.exit(2);
  }
  const shown = path.relative(process.cwd(), path.resolve(file)) || file;
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  } catch (error) {
    console.error(`validate-sources: cannot read ${shown}: ${error.message}`);
    process.exit(1);
  }
  const schema = JSON.parse(fs.readFileSync(path.join(root, SCHEMA_FILE), 'utf8'));
  const {problems, summary} = validateSources({doc, schema, catalogue: loadCatalogue(root), today});
  if (problems.length) {
    for (const problem of problems) console.error(`${shown}: ${problem.at ? `${problem.at}: ` : ''}${problem.message}`);
    console.error(`validate-sources: ${problems.length} problem(s) in ${shown}; maintenance/playbooks/monitor.md says how the list is kept`);
    process.exitCode = 1;
    return;
  }
  console.log(`validate-sources: ${summary.sources} sources valid (priority 1/2/3: ${summary.priority.join('/')}; ${summary.discovery} for discovery; ${summary.probation} on probation, ${summary.candidates} candidates; ${summary.withRecord} with a record; ${summary.notEnglish} not in English)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
