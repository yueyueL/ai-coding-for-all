// People and organizations, through the same change requests as rows.
//
// A person is a record in data/people.json; an organization is an entry in
// data/entities.json whose members the site derives from homepage domains
// and brand names (so adding a row on openai.com puts it on /made-by/openai
// without touching this file). The operations name their target with
// `person` or `organization` instead of `id`:
//
//   {op: 'add', person: {…record…}, evidence: [{url, quote}]}
//   {op: 'update', person: '<id>', set: {…}, expect: {…}}
//   {op: 'verify', person: '<id>', checked, urls}       re-read every evidence page
//   {op: 'remove', person: '<id>', reason}
//   {op: 'update', organization: '<slug>', set: {…}, expect: {…}}
//
// What a person is (their topics, kind, platform, evidence sentences) is
// judged by scripts/validate-people.mjs, which `apply` runs; this module only
// refuses what that validator cannot see before the file is written — the
// same two mistakes scripts/merge-people-candidates.mjs exists for: an id that
// collides, and a link that already belongs to somebody else.

import {createRequire} from 'node:module';
import {ISO_DATE, guardedChange, isObject, placeKey, readEvidence, sameValue, setPath, getPath, checkedDateProblems, urlProblems} from './core.mjs';

const require = createRequire(import.meta.url);
const {accountIdentity} = require('../../../plugins/lib/url-identity.js');

const PERSON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// What update may set on a person. Evidence and the avatar fields have their
// own jobs (verify; scripts/fetch-people-avatars.mjs).
const PERSON_FIELDS = new Set([
  'name', 'role', 'publishes', 'primaryPlatform', 'reach', 'topics', 'languages', 'region', 'org',
  'purpose', 'alsoPurpose', 'personType', 'covers', 'note', 'evidence',
]);
const PERSON_EDITORIAL = new Set(['startFor', 'startWhy', 'landmark', 'recommendedFor', 'landmarkReviewed']);
// A person's links are the one nested field: `links.<kind>`. Every other
// field is named whole. Checking only a path's first part let
// `links.__proto__.X` and `name.x` through (2026-11-19).
const PERSON_LINK = /^links\.[a-z]+$/;
const ORGANIZATION_FIELDS = new Set(['name', 'summary', 'keys', 'brandGroups', 'alsoIncludes', 'excludes', 'startHere', 'checked']);

function people(ws) {
  return ws.people().people;
}

// Who someone is, what they made and what an organization includes are a
// person's decisions. An unattended agent may re-date a person's evidence
// (verify, quoting every page, like a row's verify) and nothing else here.
function refuseUnattended(ctx, out, what) {
  if (!ctx.agent) return false;
  out.errors.push(`an unattended agent may not change ${what} — leave it for a person with what you found`);
  return true;
}

function findPerson(ws, id, out) {
  const person = people(ws).find((p) => p.id === id);
  if (!person) {
    const retired = ws.registry.people.get(id);
    out.errors.push(retired ? `person '${id}' was removed: ${retired.reason}` : `no person has id '${id}' — npm run hub -- find person:${id}`);
  }
  return person ?? null;
}

function linkOwners(ws, exceptId) {
  const owners = new Map();
  for (const person of people(ws)) {
    if (person.id === exceptId) continue;
    for (const url of Object.values(person.links ?? {})) owners.set(accountIdentity(url), person.id);
  }
  return owners;
}

function personAdd(op, ws, ctx, out) {
  const record = isObject(op.person) ? structuredClone(op.person) : null;
  if (!record) {
    out.errors.push('person must be the new record');
    return;
  }
  out.target = `person:${record.id}`;
  out.flags.add('new-record');
  if (refuseUnattended(ctx, out, "a person's record")) return;
  if (typeof record.id !== 'string' || !PERSON_ID.test(record.id)) {
    out.errors.push('person.id must be lower-case kebab-case');
    return;
  }
  const existing = people(ws).find((p) => p.id === record.id);
  if (existing) {
    if (sameValue(existing, record)) out.status = 'already';
    else out.errors.push(`person '${record.id}' already exists — update it instead`);
    return;
  }
  const retired = ws.registry.people.get(record.id);
  if (retired) out.errors.push(`person id '${record.id}' was removed and is never reused: ${retired.reason}`);
  const owners = linkOwners(ws, record.id);
  for (const [kind, url] of Object.entries(record.links ?? {})) {
    for (const problem of urlProblems(url)) out.errors.push(`links.${kind} ${problem}`);
    const owner = owners.get(accountIdentity(url));
    if (owner) out.errors.push(`links.${kind} ${url} already belongs to '${owner}' — the same person, or a shared account`);
  }
  for (const key of Object.keys(record)) {
    if (PERSON_EDITORIAL.has(key) && ctx.agent) out.errors.push(`an unattended agent may not set ${key}: it is an editorial judgement`);
  }
  if (ctx.agent) {
    const quoted = new Set((op.evidence ?? []).map((entry) => entry?.url));
    for (const entry of record.evidence ?? []) {
      if (!quoted.has(entry.url)) out.errors.push(`no quote for ${entry.url} — an unattended agent quotes every page it cites`);
    }
  }
  if (record.checked !== undefined) checkedDateProblems(record.checked, ctx, out, 'person.checked');
  if (out.errors.length) return;
  const list = people(ws);
  const at = list.findIndex((p) => p.id > record.id);
  list.splice(at === -1 ? list.length : at, 0, record);
  out.changes.push({file: 'data/people.json', target: record.id, field: '(new person)', to: `${record.name} — ${record.role ?? ''}`});
  out.warnings.push('a new person goes through validate:people (vocabulary, evidence, works ownership); run npm run audit:avatars after adding an avatar');
  out.status = 'apply';
}

function personUpdate(op, ws, ctx, out) {
  out.target = `person:${op.person}`;
  if (refuseUnattended(ctx, out, "a person's record")) return;
  const person = findPerson(ws, op.person, out);
  if (!person) return;
  const set = isObject(op.set) ? op.set : {};
  const unset = Array.isArray(op.unset) ? op.unset : [];
  const planned = [];
  for (const field of [...Object.keys(set), ...unset]) {
    if (PERSON_LINK.test(field)) {
      out.flags.add('identity');
    } else if (PERSON_EDITORIAL.has(field)) {
      out.flags.add('editorial');
      if (ctx.agent) {
        out.errors.push(`an unattended agent may not change ${field}: it is an editorial judgement`);
        continue;
      }
    } else if (!PERSON_FIELDS.has(field)) {
      out.errors.push(`'${field}' is not a person field update may set (${[...PERSON_FIELDS, 'links.<kind>'].join(', ')}; checked: op 'verify')`);
      continue;
    }
    const wanted = Object.hasOwn(set, field) ? set[field] : undefined;
    if (PERSON_LINK.test(field) && wanted !== undefined) for (const problem of urlProblems(wanted)) out.errors.push(`${field} ${problem}`);
    if (guardedChange(field, getPath(person, field), wanted, op, out) === 'apply') planned.push({field, wanted});
  }
  if (ctx.agent || planned.some(({field}) => field === 'evidence')) readEvidence(op, ctx, out, {required: ctx.agent, stamp: false});
  if (out.errors.length) return;
  if (!planned.length) {
    out.status = 'already';
    return;
  }
  const owners = linkOwners(ws, person.id);
  for (const {field, wanted} of planned) {
    if (field.startsWith('links.') && typeof wanted === 'string' && owners.has(accountIdentity(wanted))) {
      out.errors.push(`${field} ${wanted} already belongs to '${owners.get(accountIdentity(wanted))}'`);
      return;
    }
  }
  for (const {field, wanted} of planned) {
    out.changes.push({file: 'data/people.json', target: person.id, field, from: getPath(person, field), to: wanted});
    if (field.includes('.')) setPath(person, field, wanted);
    else if (wanted === undefined) delete person[field];
    else placeKey(person, field, wanted, Object.keys(person));
  }
  out.status = 'apply';
}

function personVerify(op, ws, ctx, out) {
  out.target = `person:${op.person}`;
  const person = findPerson(ws, op.person, out);
  if (!person) return;
  checkedDateProblems(op.checked, ctx, out, 'checked');
  const read = new Set((op.urls ?? []).map((url) => accountIdentity(url)));
  const missing = (person.evidence ?? []).map((entry) => entry.url).filter((url) => !read.has(accountIdentity(url)));
  if (missing.length) out.errors.push(`a person's checked date means every evidence page was re-read; not re-read: ${missing.join(', ')}`);
  if (ctx.agent) {
    const quoted = new Set((op.quotes ?? []).map((q) => q?.url));
    for (const url of op.urls ?? []) if (!quoted.has(url)) out.errors.push(`no quote for ${url}`);
  }
  if (out.errors.length) return;
  if (person.checked >= op.checked) {
    out.status = 'already';
    return;
  }
  out.changes.push({file: 'data/people.json', target: person.id, field: 'checked', from: person.checked, to: op.checked});
  person.checked = op.checked;
  out.status = 'apply';
}

function personRemove(op, ws, ctx, out) {
  out.target = `person:${op.person}`;
  out.flags.add('structural');
  out.flags.add('removal');
  if (refuseUnattended(ctx, out, "a person's record")) return;
  const registry = ws.json('data/retired-ids.json');
  if (!people(ws).some((p) => p.id === op.person) && registry.people[op.person]) {
    out.status = 'already';
    return;
  }
  const person = findPerson(ws, op.person, out);
  if (!person) return;
  if (typeof op.reason !== 'string' || op.reason.trim().length < 20 || op.reason.length > 300) {
    out.errors.push('reason must be 20-300 characters — it is kept in data/retired-ids.json');
    return;
  }
  const list = people(ws);
  list.splice(list.indexOf(person), 1);
  registry.people[person.id] = {name: person.name, reason: op.reason.trim(), removed: ctx.today};
  out.changes.push({file: 'data/people.json', target: person.id, field: '(person removed)', from: person.name, to: undefined});
  out.changes.push({file: 'data/retired-ids.json', target: person.id, field: 'people (registered)', to: op.reason.trim()});
  const refused = ws.exists('data/refused-works.json') ? ws.json('data/refused-works.json') : null;
  if (refused?.refused?.some((entry) => entry.person === person.id)) {
    refused.refused = refused.refused.filter((entry) => entry.person !== person.id);
    out.changes.push({file: 'data/refused-works.json', target: person.id, field: 'refused', to: '(their entries removed)'});
  }
  if (typeof person.avatar === 'string' && person.avatar.startsWith('/people-avatars/') && ws.exists(`static${person.avatar}`)) {
    ws.deleteFile(`static${person.avatar}`);
    out.changes.push({file: `static${person.avatar}`, target: person.id, field: 'avatar', to: undefined});
  }
  for (const page of ws.model.pages) {
    const text = ws.text(page.rel);
    if (text.includes(`#person-${person.id})`) || text.includes(`person:${person.id}`)) {
      out.errors.push(`${page.rel} links to person '${person.id}' — rewrite that sentence in the same change`);
    }
  }
  out.warnings.push('their lines in data/people-avatars/ ledgers are history and stay; npm run audit:avatars confirms nothing still points at the deleted file');
  out.status = out.errors.length ? 'error' : 'apply';
}

function organizationUpdate(op, ws, ctx, out) {
  out.target = `organization:${op.organization}`;
  if (refuseUnattended(ctx, out, 'an organization')) return;
  const doc = ws.json('data/entities.json');
  const entity = doc.entities.find((e) => e.slug === op.organization);
  if (!entity) {
    out.errors.push(`no organization '${op.organization}' in data/entities.json (its page is /made-by/<slug>)`);
    return;
  }
  const set = isObject(op.set) ? op.set : {};
  const planned = [];
  for (const field of Object.keys(set)) {
    if (!ORGANIZATION_FIELDS.has(field)) {
      out.errors.push(`'${field}' is not an organization field (${[...ORGANIZATION_FIELDS].join(', ')}), named whole`);
      continue;
    }
    if (field === 'startHere') {
      out.flags.add('editorial');
      if (ctx.agent) {
        out.errors.push('an unattended agent may not choose an organization\'s suggested starting point');
        continue;
      }
    }
    if (guardedChange(field, getPath(entity, field), set[field], op, out) === 'apply') planned.push(field);
  }
  if (out.errors.length) return;
  if (!planned.length) {
    out.status = 'already';
    return;
  }
  for (const field of planned) {
    out.changes.push({file: 'data/entities.json', target: entity.slug, field, from: getPath(entity, field), to: set[field]});
    setPath(entity, field, set[field]);
  }
  if (typeof set.checked === 'string' && !ISO_DATE.test(set.checked)) out.errors.push('checked must be YYYY-MM-DD');
  out.status = 'apply';
}

export const PERSON_HANDLERS = {add: personAdd, update: personUpdate, verify: personVerify, remove: personRemove};
export const ORGANIZATION_HANDLERS = {update: organizationUpdate};
