#!/usr/bin/env node

// READ-ONLY maintainer helper. Locate the authoritative record behind a
// landscape row (or a person) without searching or editing the generated
// 69k-line snapshot, and see everything that points at it.
//
//   npm run landscape:find -- termux                 one row, by id
//   npm run landscape:find -- claude code            by name or hub page title
//   npm run landscape:find -- windsurf               by a former name the row still carries
//   npm run landscape:find -- elements-of-ai --json  the record as JSON
//   npm run landscape:find -- person:simon-willison  a person (id or name)
//   npm run landscape:find -- --people simon         rows AND people
//   npm run landscape:find -- tldr-sec --refs        removal preflight: who refers to it
//
// EXIT CODES — the contract scripts/test-landscape-find.mjs pins:
//   0  the query identified exactly one record (an id; a full name or hub
//      page title; a "(formerly X)" name the row still carries; or, for
//      person:, one person) and its card was printed — a hit by NAME also
//      lists the other rows carrying that name ("also matching"), because
//      a name is a brand and its siblings are what a duplicate check is for;
//   1  anything else: near matches only (listed — "no exact id" is not "not
//      present"), an ambiguous name, a retired-id registry entry, nothing at
//      all, a usage error — or, with --refs, references outside the record
//      itself exist, so removing it would break them.
//
// People are a separate id namespace (six people share an id with a row), so
// they are searched only when asked: `person:<id|name>` or `--people`.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {maskProfileNamespace} from './lib/profile-reference-namespace.mjs';
import {generatedSpan} from './lib/readme-landscape.mjs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  LANDSCAPE_SOURCE_DIRECTORY,
  LANDSCAPE_SOURCE_MANIFEST,
} from './lib/landscape-source.mjs';
import {
  buildPages,
  buildRows,
  compareText,
  deriveEdges,
  deriveMentions,
  normalizeName,
  registryMaps,
  resolveDocLinks,
  sectionPagesFor,
} from './lib/relationship-health.mjs';

const require = createRequire(import.meta.url);
const {accountIdentity} = require('../plugins/lib/url-identity.js');

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// Loading. Paths resolve from this script, never the working directory.
// ---------------------------------------------------------------------------

/** `"id": …` / `"permalink": …` -> 1-based line, first occurrence, in one
 * pass. Slicing the text once per row made every run quadratic: 1.3 s of a
 * 1.6 s lookup was spent counting newlines in the same files 3,200 times. */
function lineIndex(text) {
  const index = new Map();
  text.split('\n').forEach((line, offset) => {
    const match = line.match(/^\s*"(id|permalink)": ("(?:[^"\\]|\\.)*")/);
    if (!match) return;
    const key = `${match[1]}:${JSON.parse(match[2])}`;
    if (!index.has(key)) index.set(key, offset + 1);
  });
  return index;
}

function lineOf(index, item) {
  return (item.id ? index.get(`id:${item.id}`) : index.get(`permalink:${item.permalink}`)) ?? null;
}

function walkDocs(directory) {
  const out = [];
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) out.push(...walkDocs(full));
    else if (/\.mdx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

function readJsonIfPresent(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

export function loadModel(root = projectRoot) {
  const sourceRoot = path.join(root, LANDSCAPE_SOURCE_DIRECTORY);
  const manifest = JSON.parse(fs.readFileSync(path.join(sourceRoot, LANDSCAPE_SOURCE_MANIFEST), 'utf8'));
  const shelfText = new Map();
  const categories = (manifest.categories ?? []).map((category) => ({
    key: category.key,
    subcategories: (category.subcategories ?? []).map((relativeFile) => {
      const text = fs.readFileSync(path.join(sourceRoot, relativeFile), 'utf8');
      const shelf = JSON.parse(text);
      shelfText.set(`${LANDSCAPE_SOURCE_DIRECTORY}/${category.key}/${shelf.key}.json`, text);
      return shelf;
    }),
  }));
  const docsRoot = path.join(root, 'docs');
  const pages = buildPages(
    fs.existsSync(docsRoot)
      ? walkDocs(docsRoot).map((file) => ({
          rel: path.relative(root, file).split(path.sep).join('/'),
          source: fs.readFileSync(file, 'utf8'),
        }))
      : [],
  );
  const rows = buildRows({categories}, {pagesByPermalink: new Map(pages.map((page) => [page.permalink, page]))});
  const indexes = new Map([...shelfText].map(([file, text]) => [file, lineIndex(text)]));
  for (const row of rows) row.line = lineOf(indexes.get(row.shelfFile) ?? new Map(), row.item);
  const peopleText = fs.existsSync(path.join(root, 'data', 'people.json'))
    ? fs.readFileSync(path.join(root, 'data', 'people.json'), 'utf8')
    : null;
  const people = peopleText ? JSON.parse(peopleText).people ?? [] : [];
  // data/retired-ids.json may not exist yet; its absence means "nothing has
  // been registered", not an error.
  const registry = registryMaps(readJsonIfPresent(path.join(root, 'data', 'retired-ids.json')));
  return {root, rows, pages, people, peopleText, registry, shelfText};
}

// ---------------------------------------------------------------------------
// Searching. Pure over a model, so the test can hand it a fixture registry.
// ---------------------------------------------------------------------------

const FORMER_NAME = /\((?:formerly|previously|renamed from|aka|a\.k\.a\.)\s+([^)]+)\)/gi;

/** Names a row answers to: its name or hub page title, and any "(formerly X)". */
export function nameAliases(name) {
  if (!name) return [];
  const out = [{alias: normalizeName(name), how: 'name'}];
  for (const match of String(name).matchAll(FORMER_NAME)) {
    for (const part of match[1].split(/\s*(?:,|\/|\bor\b)\s*/)) {
      if (part.trim()) out.push({alias: normalizeName(part), how: 'former name'});
    }
  }
  return out;
}

function registryHits(block, query) {
  const needle = normalizeName(query);
  const exact = [];
  const near = [];
  for (const [id, entry] of block) {
    const name = normalizeName(entry.name ?? '');
    if (id === needle || (name && name === needle)) exact.push({id, ...entry});
    else if (needle.length >= 3 && (id.includes(needle) || (name && name.includes(needle)))) near.push({id, ...entry});
  }
  return {exact, near};
}

function searchRows(model, query) {
  const needle = normalizeName(query);
  const byId = model.rows.filter((row) => row.id.toLowerCase() === needle);
  if (byId.length > 0) return {exact: byId, how: 'id', ambiguous: byId.length > 1 ? byId : []};
  const byName = [];
  for (const row of model.rows) {
    const hit = nameAliases(row.name).find((entry) => entry.alias === needle);
    if (hit) byName.push({row, how: hit.how});
  }
  const live = byName.filter(({row}) => row.state !== 'tombstone');
  const chosen = live.length === 1 ? live : live.length === 0 && byName.length === 1 ? byName : [];
  if (chosen.length === 1) return {exact: [chosen[0].row], how: chosen[0].how, ambiguous: []};
  return {exact: [], how: null, ambiguous: byName.map(({row}) => row)};
}

// How many near rows a report lists. The COUNT it prints is never capped (see
// search): until 2026-09-18 the list was cut to 12 before it was counted, so
// `landscape:find -- copilot` said "12 entries match it" with 14 in the
// catalogue. A count that stops at the cap reads as the whole family, and a
// duplicate check that undercounts is one a contributor stops reading early.
const NEAR_SHOWN = 12;

/** Every row near the query, uncapped; search() keeps the first NEAR_SHOWN. */
function nearRows(model, query, exclude) {
  const needle = normalizeName(query);
  // A query that looks like a URL is never matched by CONTAINING an id.
  // Without this, searching `oer4ai.vercel.app` "finds" the entry whose id
  // is `vercel`, and every *.github.io or *.vercel.app course URL reports a
  // duplicate that does not exist. Reverse containment stays for the case it
  // exists for: `openhands-cli` finding `openhands`.
  const looksLikeUrl = /[./]/.test(needle);
  return model.rows
    .filter((row) => !exclude.has(row))
    .filter((row) => {
      const id = row.id.toLowerCase();
      const name = normalizeName(row.name ?? '');
      const dest = [row.permalink, row.homepage].filter(Boolean).join(' ').toLowerCase();
      return (
        id.includes(needle) ||
        (!looksLikeUrl && id.length >= 4 && needle.includes(id)) ||
        name.includes(needle) ||
        dest.includes(needle)
      );
    });
}

function searchPeople(model, query) {
  const needle = normalizeName(query);
  const exact = model.people.filter(
    (person) => person.id === needle || normalizeName(person.name) === needle,
  );
  const near =
    exact.length > 0
      ? []
      : model.people
          .filter((person) => person.id.includes(needle) || normalizeName(person.name).includes(needle))
          .slice(0, 12);
  return {exact, near};
}

/**
 * The whole search, as data. `query` may carry the `person:` prefix; `people`
 * adds the people namespace to a plain query.
 */
export function search(model, rawQuery, {people: withPeople = false} = {}) {
  const personOnly = /^person:/i.test(rawQuery);
  const query = personOnly ? rawQuery.replace(/^person:/i, '').trim() : rawQuery.trim();
  const result = {
    query,
    namespace: personOnly ? 'person' : withPeople ? 'row+person' : 'row',
    rows: {exact: [], how: null, ambiguous: [], near: [], nearTotal: 0},
    people: {exact: [], near: []},
    registry: {landscape: {exact: [], near: []}, people: {exact: [], near: []}},
  };
  if (!personOnly) {
    const rows = searchRows(model, query);
    const exclude = new Set([...rows.exact, ...rows.ambiguous]);
    // Only an exact ID hides the neighbours. A NAME is a brand, and the
    // other rows carrying the brand are the reason this tool is the repo's
    // duplicate check: `github copilot` identifies the hub row, and someone
    // about to add a "GitHub Copilot …" row still needs to see the five
    // siblings already catalogued under it. (When names became exact hits
    // on 2026-09-18, the first version hid them too.)
    //
    // `near` is the first NEAR_SHOWN; `nearTotal` is how many there are, so
    // a report can say "14 entries (first 12 shown)" instead of "12".
    const near = rows.exact.length > 0 && rows.how === 'id' ? [] : nearRows(model, query, exclude);
    result.rows = {...rows, near: near.slice(0, NEAR_SHOWN), nearTotal: near.length};
    result.registry.landscape = registryHits(model.registry.landscape, query);
  }
  if (personOnly || withPeople) {
    result.people = searchPeople(model, query);
    result.registry.people = registryHits(model.registry.people, query);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

/** Every `checked` / `linksChecked` date on a record, oldest and newest. */
export function evidenceDateRange(item, extra = []) {
  const dates = [...extra];
  const visit = (value, key) => {
    if (Array.isArray(value)) value.forEach((entry) => visit(entry, null));
    else if (value && typeof value === 'object') {
      for (const [childKey, child] of Object.entries(value)) visit(child, childKey);
    } else if ((key === 'checked' || key === 'linksChecked') && /^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
      dates.push(String(value));
    }
  };
  visit(item, null);
  const sorted = dates.filter(Boolean).sort(compareText);
  return sorted.length === 0 ? null : {oldest: sorted[0], newest: sorted.at(-1), count: sorted.length};
}

function landscapeHref(row) {
  const query = row.name ? `?q=${encodeURIComponent(row.name)}` : '';
  return `/landscape${query}#landscape-entry-${row.id}`;
}

/** resolveDocLinks over the whole docs tree, once per model: the card and the
 * --refs preflight read the same resolution, so they cannot disagree about
 * which pages link a row. */
function docLinks(model) {
  if (!model.links) model.links = resolveDocLinks({rows: model.rows, pages: model.pages});
  return model.links;
}

export function rowCard(model, row) {
  const links = docLinks(model);
  const mentions = deriveMentions({rows: model.rows, pages: model.pages, links});
  const edges = deriveEdges({rows: model.rows, people: model.people, registry: model.registry});
  const byId = new Map(model.rows.map((candidate) => [candidate.id, candidate]));
  const person = new Map(model.people.map((entry) => [entry.id, entry]));
  const sectionPage = sectionPagesFor(model.pages).get(row.shelf) ?? null;
  const fm = row.page?.fm ?? {};
  const shares = row.item.sharesDomainWith;
  const aboutIn = edges.aboutIn.get(row.id) ?? [];
  const replacedBy = edges.replacedBy.get(row.id) ?? null;
  return {
    state: row.state,
    lifecycle:
      row.kind === 'hub'
        ? fm.access_status
          ? {value: fm.access_status, date: fm.access_deadline ?? null}
          : null
        : row.item.lifecycle
          ? {value: row.item.lifecycle, date: row.item.lifecycleDate ?? null}
          : null,
    recommendation: row.item.recommendedFor
      ? {recommendedFor: row.item.recommendedFor, landmark: row.item.landmark ?? null, reviewed: row.item.landmarkReviewed ?? null}
      : null,
    topics: row.item.topics ?? [],
    track: row.item.track ?? null,
    skills: row.item.skills ?? [],
    relationships: {
      by: (edges.by.get(row.id) ?? []).map((id) => ({id, name: person.get(id)?.name ?? id})),
      aboutOut: (edges.aboutOut.get(row.id) ?? []).map((id) => ({id, name: byId.get(id)?.name ?? id})),
      learn: aboutIn.filter((entry) => entry.relation === 'learn').map((entry) => entry.id),
      evidence: aboutIn.filter((entry) => entry.relation === 'evidence').map((entry) => entry.id),
      replacedBy: replacedBy ? {id: replacedBy, name: byId.get(replacedBy)?.name ?? replacedBy} : null,
      sharesDomainWith: Array.isArray(shares) ? shares.length : shares ? 1 : 0,
      startsIn: row.starts.map((group) => `${row.placement} · ${group}`),
    },
    linkedFrom: (mentions.get(row.id) ?? []).map((entry) => entry.permalink),
    // Links that exist but are not mentions, with the rule that dropped each
    // (resolveDocLinks.excluded): the difference between a correct link and a
    // missing one, which the bare count cannot show.
    linkedFromExcluded: links.excluded?.get(row.id) ?? [],
    evidenceDates: evidenceDateRange(row.item, fm.last_checked ? [fm.last_checked] : []),
    surfaces: [
      ...(row.state !== 'tombstone' ? [landscapeHref(row)] : []),
      ...(row.state !== 'tombstone' && sectionPage ? [`${sectionPage}#shelf-entry-${row.id}`] : []),
      ...(row.pillar === 'resources' && row.state === 'live' ? [`/learning#learn-${row.id}`] : []),
      ...(row.kind === 'hub' && row.permalink ? [row.permalink] : []),
    ],
    registry: model.registry.landscape.has(row.id) ? {id: row.id, ...model.registry.landscape.get(row.id)} : null,
  };
}

function rowRecord(row) {
  return {
    id: row.id,
    kind: row.kind,
    ...(row.name ? {name: row.name} : {}),
    ...(row.homepage ? {homepage: row.homepage} : {}),
    ...(row.permalink ? {permalink: row.permalink} : {}),
    ...(row.item.status ? {status: row.item.status} : {}),
    pillar: row.pillar,
    shelf: row.shelf,
    shelfLabel: row.shelfLabel,
    source: row.shelfFile,
    line: row.line,
  };
}

function personLine(model, id) {
  if (!model.peopleText) return null;
  const offset = model.peopleText.indexOf(`"id": ${JSON.stringify(id)}`);
  return offset < 0 ? null : model.peopleText.slice(0, offset).split('\n').length;
}

export function personCard(model, person) {
  const rowsById = new Map(model.rows.map((row) => [row.id, row]));
  const mine = new Set(Object.values(person.links ?? {}).map(accountIdentity));
  const sharedWith = [];
  for (const other of model.people) {
    if (other.id === person.id) continue;
    for (const url of Object.values(other.links ?? {})) {
      if (mine.has(accountIdentity(url))) sharedWith.push({id: other.id, url});
    }
  }
  const evidenceChecked = evidenceDateRange({evidence: person.evidence ?? []}, person.checked ? [person.checked] : []);
  return {
    id: person.id,
    name: person.name,
    source: `data/people.json${personLine(model, person.id) ? `:${personLine(model, person.id)}` : ''}`,
    role: person.role ?? null,
    org: person.org ?? null,
    publishes: person.publishes ?? null,
    topics: person.topics ?? [],
    languages: person.languages ?? [],
    region: person.region ?? null,
    links: person.links ?? {},
    avatar: person.avatar ? {path: person.avatar, source: person.avatarSource ?? null, checked: person.avatarChecked ?? null} : null,
    evidence: {count: (person.evidence ?? []).length, checked: person.checked ?? null, range: evidenceChecked},
    works: (Array.isArray(person.works) ? person.works : []).map((id) => {
      const row = rowsById.get(id);
      return row
        ? {id, name: row.name, placement: row.placement, state: row.state}
        : {id, name: null, placement: null, state: 'unresolved'};
    }),
    landmark: person.landmark ?? null,
    startFor: person.startFor ?? [],
    sharesAccountWith: sharedWith.sort((a, b) => compareText(a.id, b.id)),
    sameIdRow: rowsById.has(person.id) ? rowsById.get(person.id).placement : null,
    registry: model.registry.people.has(person.id) ? {id: person.id, ...model.registry.people.get(person.id)} : null,
  };
}

function printRowCard(model, row, how) {
  const card = rowCard(model, row);
  const out = [];
  out.push(
    `${row.id} — ${row.name ?? (row.kind === 'hub' ? '(hub page with no title)' : '(no name)')}${how !== 'id' ? `   [matched by ${how}]` : ''}`,
  );
  out.push(`  source: ${row.shelfFile}${row.line ? `:${row.line}` : ''}`);
  out.push(`  placement: ${row.placement} (${row.shelfLabel})`);
  out.push(`  kind: ${row.kind}${row.page ? ` · page ${row.page.rel}` : ''}${row.item.status ? ` · status: ${row.item.status}` : ''}`);
  out.push(`  destination: ${row.kind === 'hub' ? `${row.permalink}${row.homepage ? ` → ${row.homepage}` : ''}` : row.homepage ?? '—'}`);
  out.push(
    `  state: ${card.state}${card.lifecycle ? ` · lifecycle: ${card.lifecycle.value}${card.lifecycle.date ? ` (${card.lifecycle.date})` : ''}` : ''}`,
  );
  if (card.recommendation) {
    out.push(
      `  recommendation: ${card.recommendation.recommendedFor}${card.recommendation.reviewed ? ` · landmark reviewed ${card.recommendation.reviewed}` : ''}`,
    );
  }
  out.push(
    `  topics: ${card.topics.join(', ') || '—'} · track: ${card.track ?? '—'}${card.skills.length ? ` · skills: ${card.skills.join(', ')}` : ''}`,
  );
  const rel = card.relationships;
  out.push('  relationships:');
  out.push(`    by (people.works): ${rel.by.map((entry) => `person:${entry.id}`).join(', ') || 'none'}`);
  if (rel.aboutOut.length) out.push(`    about →: ${rel.aboutOut.map((entry) => entry.id).join(', ')}`);
  out.push(`    learn ←: ${rel.learn.join(', ') || 'none'} · evidence ←: ${rel.evidence.join(', ') || 'none'}`);
  if (rel.replacedBy) out.push(`    replaced by: ${rel.replacedBy.id} — ${rel.replacedBy.name}`);
  out.push(`    sharesDomainWith: ${rel.sharesDomainWith} row(s)`);
  if (rel.startsIn.length) out.push(`    intents start: ${rel.startsIn.join('; ')}`);
  const dropped = card.linkedFromExcluded ?? [];
  const droppedNote =
    dropped.length === 0
      ? ''
      : `${card.linkedFrom.length ? ';' : ' —'} ${dropped.length} link${dropped.length === 1 ? '' : 's'} on ` +
        `${dropped.map((entry) => `${entry.permalink}, which ${entry.reason}`).join('; ')} and so ` +
        `${dropped.length === 1 ? 'is' : 'are'} not counted as a mention`;
  out.push(
    `  docs pages linking it: ${card.linkedFrom.length}${card.linkedFrom.length ? ` — ${card.linkedFrom.slice(0, 5).join(', ')}${card.linkedFrom.length > 5 ? ', …' : ''}` : ''}${droppedNote}`,
  );
  out.push(
    `  evidence dates: ${card.evidenceDates ? `oldest ${card.evidenceDates.oldest} · newest ${card.evidenceDates.newest} (${card.evidenceDates.count} dated check(s))` : 'none recorded'}`,
  );
  out.push('  surfaces:');
  for (const surface of card.surfaces) out.push(`    ${surface}`);
  if (card.registry) {
    out.push(`  registry: ${formatRegistry(card.registry, model, 'landscape')}`);
  }
  console.log(out.join('\n'));
  return card;
}

function printPersonCard(model, person) {
  const card = personCard(model, person);
  const out = [];
  out.push(`person:${card.id} — ${card.name}`);
  out.push(`  source: ${card.source}`);
  out.push(`  role: ${card.role ?? '—'}${card.org ? ` · org: ${card.org}` : ''}`);
  if (card.publishes) out.push(`  publishes: ${card.publishes}`);
  out.push(`  topics: ${card.topics.join(', ') || '—'} · languages: ${card.languages.join(', ') || '—'}${card.region ? ` · region: ${card.region}` : ''}`);
  out.push('  links:');
  for (const [key, url] of Object.entries(card.links)) out.push(`    ${key}: ${url}`);
  out.push(`  avatar: ${card.avatar ? `${card.avatar.path} (${card.avatar.source ?? '?'}, checked ${card.avatar.checked ?? '?'})` : 'none'}`);
  out.push(`  evidence: ${card.evidence.count} item(s)${card.evidence.checked ? `, checked ${card.evidence.checked}` : ''}`);
  out.push(
    `  works: ${card.works.length ? card.works.map((work) => `${work.id}${work.placement ? ` (${work.placement})` : ' [does not resolve]'}`).join(', ') : 'none declared'}`,
  );
  if (card.landmark) out.push(`  landmark: ${card.landmark}`);
  if (card.startFor.length) out.push(`  startFor: ${card.startFor.join(', ')}`);
  out.push(
    `  identity check: ${card.sharesAccountWith.length ? card.sharesAccountWith.map((entry) => `shares ${entry.url} with person:${entry.id}`).join('; ') : 'no other person shares an account link'}`,
  );
  if (card.sameIdRow) out.push(`  note: a catalogue row also has the id '${card.id}' (${card.sameIdRow}) — a separate namespace`);
  if (card.registry) out.push(`  registry: ${formatRegistry(card.registry, model, 'people')}`);
  console.log(out.join('\n'));
  return card;
}

/**
 * One registry entry as a line. `block` is the registry block the entry came
 * from, and decides where replacedBy is looked up: a landscape entry forwards
 * to a ROW and a people entry to a PERSON. Looking in both used to print a
 * person's name for a landscape entry whose replacedBy happened to be a person
 * id, and a row's name for a people entry pointing at one of the six ids the
 * two namespaces share — each an answer to a question nobody asked.
 */
export function formatRegistry(entry, model, block) {
  const replacement = !entry.replacedBy
    ? null
    : block === 'landscape'
      ? model.rows.find((row) => row.id === entry.replacedBy && row.state !== 'tombstone')
      : block === 'people'
        ? model.people.find((person) => person.id === entry.replacedBy)
        : null;
  return (
    `${block === 'people' ? 'person:' : ''}${entry.id}${entry.name ? ` (${entry.name})` : ''} — retired${entry.removed ? ` ${entry.removed}` : ''}: ${entry.reason ?? 'no reason recorded'}` +
    (entry.replacedBy
      ? `; replaced by ${block === 'people' ? 'person:' : ''}${entry.replacedBy}${replacement ? ` — ${replacement.name ?? replacement.id}` : ' (does not resolve)'}`
      : '')
  );
}

// ---------------------------------------------------------------------------
// --refs: the removal preflight
// ---------------------------------------------------------------------------

/** The fixed strings that name a record somewhere in the repository. */
export function refPatterns(target) {
  if (target.type === 'person') {
    return [`"${target.id}"`, `person-${target.id}`, `person:${target.id}`];
  }
  return [
    `"${target.id}"`,
    // Code and tests quote ids with single quotes and backticks too
    // ('gemini-notebook' in an e2e spec); a preflight that only saw the JSON
    // spelling passed a rename that left a test pinning the old id
    // (found 2026-11-01 by scripts/test-change-requests.mjs).
    `'${target.id}'`,
    `\`${target.id}\``,
    `map-only:${target.id}`,
    `entry-${target.id}`,
    // Explore's word list (design/explore/explore-words.yml) names a row as
    // `node: entry:<id>` (added 2026-11-01 with the page operations).
    `entry:${target.id}`,
    // The permalink WITHOUT its leading slash, so one pattern finds the route
    // however a file spells it: the absolute link `/docs/…/x`, the repo path
    // `docs/…/x.md` that validate-governance reads, and the build artefact
    // `docs/…/x.html` that validate-build reads. Until 2026-09-19 only the
    // absolute form was searched, so removing claude-code passed the preflight
    // with validate-build.mjs:2713 and validate-governance.mjs:903 still
    // naming its page. containsWhole still refuses `…/cursor-hobby` for
    // `…/cursor`.
    ...(target.permalink ? [target.permalink.replace(/^\//, '')] : []),
  ];
}

/** True when `pattern` occurs in `text` as a whole token, not as the prefix
 * of a longer id: entry-claude must not match entry-claude-code. */
export function containsWhole(text, pattern) {
  let from = 0;
  for (;;) {
    const at = text.indexOf(pattern, from);
    if (at < 0) return false;
    const next = text[at + pattern.length] ?? '';
    const after = text[at + pattern.length + 1] ?? '';
    const continuesId = /[A-Za-z0-9_-]/.test(next) || (next === '/' && /[A-Za-z0-9]/.test(after));
    if (pattern.endsWith('"') || !continuesId) return true;
    from = at + 1;
  }
}

const REGISTRY_FILE = 'data/retired-ids.json';

// Where a reference lives decides what removing the record does to it.
// Non-blocking planes are either regenerated (generated), a separate id
// namespace, the record's own registry entry, or dated history that is never
// rewritten. Everything else blocks: a preflight that errs towards "clean" is
// the one failure it exists to prevent.
export const NON_BLOCKING_PLANES = Object.freeze([
  'self',
  'generated',
  'history',
  'person with the same id',
  'row with the same id',
  'retired-id registry, own entry',
  'retired-id registry, other namespace',
  'profile-platform namespace',
]);
const NON_BLOCKING = new Set(NON_BLOCKING_PLANES);

export function classifyRefPath(file) {
  if (/^data\/landscape-source\//.test(file)) return 'shelves';
  if (file === 'data/people.json') return 'people works';
  if (file === 'data/landscape.json' || file === 'data/mention-index.json') return 'generated';
  if (file === REGISTRY_FILE) return 'retired-id registry';
  if (/(^|\/)fixtures\//.test(file)) return 'fixtures';
  if (/^(audits|research|audit-evidence|scratchpad|hub-planning)\//.test(file)) return 'history';
  // Retained proposals, receipts and examples describe a decision at the
  // time it was made. A later rename must not rewrite its evidence or expect
  // values; these are not live catalogue relationships.
  if (/^maintenance\/(?:requests|examples|reviews)\//.test(file)) return 'history';
  if (/^(data|static)\//.test(file)) return 'side files';
  if (/^(docs|blog)\//.test(file) || /^[^/]+\.md$/.test(file)) return 'docs';
  if (/^src\//.test(file)) return 'src';
  if (/^tests\//.test(file) || /^scripts\/test-/.test(file)) return 'tests';
  return 'code';
}

/** The 1-based [start, end] lines of the JSON object that contains `line`,
 * for files written with a fixed indent (shelves: items at 4 spaces; people:
 * records at 4 spaces). */
export function recordSpan(text, line, indent = '    ') {
  const lines = text.split('\n');
  let start = line - 1;
  while (start > 0 && lines[start] !== `${indent}{`) start -= 1;
  let end = line - 1;
  while (end < lines.length - 1 && !new RegExp(`^${indent}\\},?$`).test(lines[end])) end += 1;
  return [start + 1, end + 1];
}

// data/ files whose keys and values are ROW ids and nothing else. A person id
// that is also a row id (six are) matches in them, and none of those lines is
// about the person. data/entities.json and data/people.json are NOT here: they
// name rows among other things, so a hit there is read like any other.
// data/navigator-picks.json (2026-11-01) lists row ids and shelf questions only.
const ROW_KEYED_DATA =
  /^data\/(?:landscape-source\/.+|landscape\.json|mention-index\.json|logos-manifest\.json|logo-[^/]+\.json|track-exemptions\.json|navigator-picks\.json)$/;

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when `content` names the target by a pattern only its own kind of
 * record uses — every refPatterns entry except the bare `"<id>"` both
 * namespaces share — as a whole token, so `entry-dee-old` is not `entry-dee`. */
export function namesOwnNamespace(content, target) {
  const bare = `"${target.id}"`;
  return refPatterns(target).some((pattern) => pattern !== bare && containsWhole(content, pattern));
}

/**
 * For each line of data/retired-ids.json (index = line - 1), the top-level
 * key it sits under: 'landscape', 'people', 'comment', or null before the
 * first key. Read from the JSON structure (depth, strings, escapes), not from
 * the indent, so a hand edit that re-flows the file cannot move a line into
 * the wrong namespace.
 *
 * A line that TOUCHES more than one top-level member is null too, and null
 * blocks (refPlane files it as plain 'retired-id registry'). Until 2026-09-18
 * a line took the key open at its END, so a registry written on one line —
 * `{"landscape": {"dee-old": {"replacedBy": "dee"}}, "people": {…}}` — was
 * all 'people', and the landscape replacedBy that must block removing the
 * row dee was filed as "other namespace" and passed as clean. One line cannot
 * be in two namespaces, so it is read in the one that blocks. A line with
 * nothing of any member on it (a lone brace) keeps the key it sits under.
 */
export function registryBlocksByLine(text) {
  const blocks = [];
  let depth = 0;
  let current = null; // the last top-level key opened
  let member = null; // the top-level member being read; null between members
  let touched = new Set(); // the members this line has content of
  let inString = false;
  let escaped = false;
  let token = '';
  let pendingKey = null;
  const endLine = () => {
    blocks.push(touched.size === 0 ? current : touched.size === 1 ? [...touched][0] : null);
    touched = new Set();
  };
  for (const char of String(text)) {
    if (inString) {
      // A key's own characters are credited when its ':' names the member.
      if (member !== null) touched.add(member);
      if (escaped) {
        escaped = false;
        token += char;
      } else if (char === '\\') escaped = true;
      else if (char === '"') {
        inString = false;
        pendingKey = depth === 1 && member === null ? token : null;
      } else token += char;
      continue;
    }
    if (char === '\n') {
      endLine();
      continue;
    }
    if (/\s/.test(char)) continue;
    if (char === ':' && pendingKey !== null) {
      current = member = pendingKey;
      touched.add(member);
      pendingKey = null;
      continue;
    }
    pendingKey = null;
    // A comma or the closing brace at depth 1 sits BETWEEN members.
    if (depth === 1 && (char === ',' || char === '}' || char === ']')) member = null;
    else if (member !== null) touched.add(member);
    if (char === '"') {
      inString = true;
      token = '';
    } else if (char === '{' || char === '[') depth += 1;
    else if (char === '}' || char === ']') depth -= 1;
  }
  endLine();
  return blocks;
}

/**
 * The plane one grep hit belongs to. Pure, so the namespace rules are tested
 * on their own. `context` carries what the rules need to know about the repo:
 *   rowIds         the ids of every row on the map (a person id only collides
 *                  with a row that EXISTS)
 *   registryBlock  line -> 'landscape' | 'people' | … for data/retired-ids.json
 *
 * The rules, and the false all-clear each one closes:
 *   - data/retired-ids.json is split by BLOCK. A people-block line (a
 *     `replacedBy` naming this person) blocks removing the person, and a
 *     landscape-block line blocks removing the row. The other block is the
 *     other namespace. Before 2026-09-18 every registry line was a person's
 *     "row with the same id" (non-blocking) and a row's "side files"
 *     (blocking) — exactly backwards for a people-block replacedBy.
 *   - ...but only for the BARE id. The other block is the other namespace
 *     because a bare `"cole"` there means the other kind of record; a line
 *     that spells out THIS kind — person-<id> / person:<id> for a person,
 *     entry-<id> / map-only:<id> / the permalink for a row — names this
 *     record whichever block it sits in. Until 2026-09-18 a landscape entry
 *     whose reason linked /people#person-<id> was filed as "other namespace",
 *     so removing that person passed as clean with the anchor still in place.
 *   - "row with the same id" needs a row with that id to exist AND a file
 *     that holds only row ids. Otherwise a person's id in data/ is a
 *     reference like any other.
 */
export function refPlane({file, line, content}, target, {rowIds = new Set(), registryBlock = () => null, profilePlatformLine = () => false, generatedLine = () => false} = {}) {
  const within = (span) => Array.isArray(span) && line >= span[0] && line <= span[1];
  // README.md's landscape section is written by npm run readme:landscape
  // from the records, like data/landscape.json: a name in it that equals its
  // row's id (67 do, 2026-11-19) is not a reference a person has to edit.
  if (generatedLine(file, line)) return 'generated';
  if (target.type === 'row') {
    if (file === target.shelfFile && within(target.span)) return 'self';
    if (target.pageRel && file === target.pageRel) return 'self';
  } else if (file === 'data/people.json' && within(target.span)) {
    return 'self';
  }

  if (file === REGISTRY_FILE) {
    const own = target.type === 'row' ? 'landscape' : 'people';
    const other = target.type === 'row' ? 'people' : 'landscape';
    const block = registryBlock(line);
    if (block === other && !namesOwnNamespace(content, target)) return 'retired-id registry, other namespace';
    // The entry keyed by this very id (a status:"retired" tombstone keeps
    // one): removing the record leaves it exactly where a removal should.
    if (block === own && new RegExp(`^\\s*"${escapeRegExp(target.id)}"\\s*:`).test(content)) {
      return 'retired-id registry, own entry';
    }
    return 'retired-id registry';
  }

  const id = escapeRegExp(target.id);
  if (target.type === 'row' && profilePlatformLine(file, line)) return 'profile-platform namespace';
  if (target.type === 'row' && file === 'data/people.json' && new RegExp(`"id":\\s*"${id}"`).test(content)) {
    return 'person with the same id';
  }
  if (
    target.type === 'person' &&
    rowIds.has(target.id) &&
    ROW_KEYED_DATA.test(file) &&
    !content.includes(`person-${target.id}`) &&
    !content.includes(`person:${target.id}`)
  ) {
    return 'row with the same id';
  }
  return classifyRefPath(file);
}

// Link rules whose link breaks when the row goes. A link to the row's own
// homepage ('homepage') keeps working without the row.
const BREAKING_LINK_RULES = new Set(['fragment', 'query', 'page']);

function findRefs(model, target) {
  const patterns = refPatterns(target);
  const result = spawnSync(
    'git',
    ['-C', model.root, 'grep', '-n', '-I', '-F', ...patterns.flatMap((pattern) => ['-e', pattern])],
    {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
  );
  // git grep exits 1 when nothing matches; only >1 is an error.
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`git grep failed: ${result.stderr.trim()}`);
  }
  const registryPath = path.join(model.root, REGISTRY_FILE);
  const registryLines = fs.existsSync(registryPath) ? registryBlocksByLine(fs.readFileSync(registryPath, 'utf8')) : [];
  const maskedFiles = new Map();
  let readmeSpan;
  const context = {
    generatedLine: (file, line) => {
      if (file !== 'README.md') return false;
      if (readmeSpan === undefined) {
        const readme = path.join(model.root, 'README.md');
        readmeSpan = fs.existsSync(readme) ? generatedSpan(fs.readFileSync(readme, 'utf8')) : null;
      }
      return Boolean(readmeSpan) && line >= readmeSpan[0] && line <= readmeSpan[1];
    },
    rowIds: new Set(model.rows.map((row) => row.id)),
    registryBlock: (line) => registryLines[line - 1] ?? null,
    profilePlatformLine: (file, line) => {
      if (!maskedFiles.has(file)) {
        const source = fs.readFileSync(path.join(model.root, file), 'utf8');
        maskedFiles.set(file, maskProfileNamespace(model.root, file, source, target).split('\n'));
      }
      const masked = maskedFiles.get(file)[line - 1];
      return masked !== undefined && !patterns.some((pattern) => containsWhole(masked, pattern));
    },
  };
  const hits = [];
  for (const line of result.stdout.split('\n')) {
    const match = line.match(/^(.*?):(\d+):(.*)$/);
    if (!match) continue;
    const [, file, lineNumber, content] = match;
    if (!patterns.some((pattern) => containsWhole(content, pattern))) continue;
    const hit = {file, line: Number(lineNumber), content};
    hits.push({file, line: hit.line, plane: refPlane(hit, target, context), text: content.trim().slice(0, 140)});
  }

  // Docs links the fixed strings cannot see: a relative or bare-path link to
  // a hub page (`[Kiro](tools/editors/kiro.md)` — 210 hub rows had one on
  // 2026-09-18) and a `/landscape?q=<Name>` link. The card counts them through
  // resolveDocLinks, so the preflight reads the same resolution; before it
  // did, a hub row whose only inbound links were relative passed as clean.
  if (target.type === 'row') {
    const pageByPermalink = new Map(model.pages.map((page) => [page.permalink, page]));
    const perPage = docLinks(model).linkTargets?.get(target.id) ?? new Map();
    for (const [permalink, links] of [...perPage].sort(([a], [b]) => compareText(a, b))) {
      const page = pageByPermalink.get(permalink);
      if (!page || page.rel === target.pageRel) continue;
      const sourceLines = page.source.split('\n');
      for (const {rule, target: raw} of links) {
        if (!BREAKING_LINK_RULES.has(rule)) continue;
        // The grep already reported this link (an absolute permalink or an
        // #…entry-<id> fragment): one link, one line in the report.
        if (hits.some((hit) => hit.file === page.rel && sourceLines[hit.line - 1]?.includes(raw))) continue;
        const index = sourceLines.findIndex((text) => text.includes(raw));
        hits.push({
          file: page.rel,
          line: index + 1,
          plane: classifyRefPath(page.rel),
          text: index >= 0 ? sourceLines[index].trim().slice(0, 140) : `(links it: ${raw})`,
        });
      }
    }
  }

  // An id hard-coded in PRODUCTION code as a JavaScript string. A
  // double-quoted grep cannot see it: src/lib/nameLanguage.ts keyed its
  // EXPLICIT language overrides by row id (until 2026-11-01, when they became
  // each row's `nameLanguage`), and scripts/test-name-language.mjs asserted
  // every key was a live row, so removing one FAILED `npm run
  // test:name-language` while this preflight called the row clean. Scoped to
  // src/ and plugins/ on purpose — the same single-quoted id in
  // scripts/test-*.mjs is nearly always a synthetic fixture borrowing a real
  // name (36 of them for claude-code), and burying the one line that matters
  // under those is how a preflight stops being read.
  if (target.type === 'row') {
    const quoted = spawnSync(
      'git',
      ['-C', model.root, 'grep', '-n', '-I', '-F', '-e', `'${target.id}'`, '--', 'src', 'plugins'],
      {encoding: 'utf8'},
    );
    for (const line of quoted.stdout.split('\n')) {
      const match = line.match(/^(.*?):(\d+):(.*)$/);
      if (!match) continue;
      const [, file, lineNumber, content] = match;
      if (hits.some((hit) => hit.file === file && hit.line === Number(lineNumber))) continue;
      hits.push({file, line: Number(lineNumber), plane: classifyRefPath(file), text: content.trim().slice(0, 140)});
    }
  }

  // An entity cluster claims its members by HOST, by BRAND or through an
  // alsoIncludes host — never by id — so no grep for this record can see it.
  // data/entities.json is still a hard gate: scripts/validate-entities.mjs
  // fails when a `keys` entry matches no live row, and again when an entity
  // loses its last hub page or its last row in a pillar. Removing
  // gemini-notebook, the only row on notebook.google.com, passed this
  // preflight with one reference and then failed `npm run validate:entities`.
  // Ask the validator instead of recomputing membership here: members are
  // brandGroups u keys u alsoIncludes - excludes, and a second copy of that
  // rule is how the preflight and the gate start disagreeing. --verbose costs
  // ~0.25s and prints one line per member, with the identity it matched on.
  if (target.type === 'row') {
    const verbose = spawnSync(
      process.execPath,
      [path.join(model.root, 'scripts', 'validate-entities.mjs'), '--verbose'],
      {encoding: 'utf8', cwd: model.root},
    );
    const keysByEntity = new Map();
    const entitiesFile = path.join(model.root, 'data', 'entities.json');
    if (fs.existsSync(entitiesFile)) {
      for (const entity of JSON.parse(fs.readFileSync(entitiesFile, 'utf8')).entities ?? []) {
        keysByEntity.set(entity.slug, new Set(entity.keys ?? []));
      }
    }
    let entity = null;
    const members = [];
    for (const line of (verbose.stdout ?? '').split('\n')) {
      const header = line.match(/^([a-z0-9-]+): (\d+) items \/ (\d+) hub pages/);
      if (header) {
        entity = {slug: header[1], items: Number(header[2]), hubPages: Number(header[3]), byIdentity: new Map()};
        members.push(entity);
        continue;
      }
      const member = line.match(/^ {2}(hub|map-only) +(\S+) +(\S+) +id=(\S+)/);
      if (!member || !entity) continue;
      entity.byIdentity.set(member[4], [...(entity.byIdentity.get(member[4]) ?? []), {kind: member[1], pillar: member[2], id: member[3]}]);
    }
    for (const found of members) {
      for (const [identity, rows] of found.byIdentity) {
        const mine = rows.find((row) => row.id === target.id);
        if (!mine) continue;
        const isKey = (keysByEntity.get(found.slug) ?? new Set()).has(identity);
        const lastOnKey = isKey && rows.length === 1;
        const lastHub = mine.kind === 'hub' && found.hubPages === 1;
        const lastInPillar =
          [...found.byIdentity.values()].flat().filter((row) => row.pillar === mine.pillar).length === 1;
        const warnings = [
          lastOnKey ? `THE ONLY LIVE ROW ON keys entry '${identity}'` : null,
          lastHub ? 'ITS ONLY HUB PAGE' : null,
          lastInPillar ? `ITS ONLY ROW IN THE '${mine.pillar}' PILLAR` : null,
        ].filter(Boolean);
        hits.push({
          file: 'data/entities.json',
          line: 0,
          plane: 'side files',
          text:
            `(entity '${found.slug}' claims this row${isKey ? ` through keys '${identity}'` : ` by brand or alsoIncludes, matched on '${identity}'`}` +
            `${warnings.length > 0 ? ` — ${warnings.join(' and ')}` : `; ${found.items - 1} other member(s)`}` +
            `) — re-run npm run validate:entities`,
        });
      }
    }
  }

  // A logo or an avatar is a FILE named after the id, which no content grep
  // can see.
  const namedFiles = target.type === 'row' ? 'static/logos' : 'static/people-avatars';
  const files = spawnSync('git', ['-C', model.root, 'ls-files', '--', namedFiles], {encoding: 'utf8'});
  for (const file of files.stdout.split('\n')) {
    if (file && path.posix.basename(file).replace(/\.[^.]+$/, '') === target.id) {
      hits.push({file, line: 0, plane: 'side files', text: `(${target.type === 'row' ? 'logo' : 'avatar'} file named after the id)`});
    }
  }
  return hits.sort((a, b) => compareText(a.plane, b.plane) || compareText(a.file, b.file) || a.line - b.line);
}

function printRefs(hits, target, json) {
  const blocking = hits.filter((hit) => !NON_BLOCKING.has(hit.plane));
  if (json) {
    console.log(JSON.stringify({target: {type: target.type, id: target.id}, blocking: blocking.length, hits}, null, 2));
    return blocking.length;
  }
  const planes = new Map();
  for (const hit of hits) planes.set(hit.plane, [...(planes.get(hit.plane) ?? []), hit]);
  console.log(
    `\nreferences to ${target.type === 'person' ? 'person:' : ''}${target.id} (fixed-string grep of tracked files${target.type === 'row' ? ', plus docs links resolved the way the card resolves them' : ''}):`,
  );
  for (const [plane, list] of [...planes].sort(([a], [b]) => compareText(a, b))) {
    console.log(`  ${plane}: ${list.length}${NON_BLOCKING.has(plane) ? ' (does not block removal)' : ''}`);
    for (const hit of list.slice(0, 15)) console.log(`    ${hit.file}${hit.line ? `:${hit.line}` : ''}  ${hit.text}`);
    if (list.length > 15) console.log(`    …and ${list.length - 15} more`);
  }
  if (blocking.length > 0) {
    console.log(
      `\n${blocking.length} reference(s) outside the record itself. Removing or renaming it must update each in the same change, ` +
        `then register the old id in data/retired-ids.json (the ${target.type === 'row' ? 'landscape' : 'people'} block; replacedBy when it moved).`,
    );
  } else {
    console.log(
      '\nNo references outside the record itself. A removal still registers the old id in data/retired-ids.json.',
    );
  }
  return blocking.length;
}

/**
 * What removing a PERSON deletes, beside the references printRefs counts.
 *
 * `works` and `startFor` are consequences of the removal, not references to
 * the record, so they are printed apart and never folded into the reference
 * count (scripts/test-landscape-find.mjs pins "N reference(s) outside the
 * record itself" alongside the exit code, and one number cannot mean two
 * things). Without this block the card prints both and the actionable line
 * counts neither, so a maintainer who trusts the count loses a byline.
 *
 * The lane floor is validate-people.mjs's START_MIN_PER_LANE (3): a lane may
 * not fall below it, so a person who starts a lane at the floor cannot be
 * removed without giving the lane somebody else.
 */
const START_MIN_PER_LANE = 3;

function printPersonConsequences(model, person) {
  const card = personCard(model, person);
  const lanes = new Map();
  for (const other of model.people) {
    for (const lane of other.startFor ?? []) lanes.set(lane, (lanes.get(lane) ?? 0) + 1);
  }
  const works = card.works;
  const starts = card.startFor;
  if (works.length === 0 && starts.length === 0) return;
  const parts = [
    ...(works.length ? [`${works.length} byline(s)`] : []),
    ...(starts.length ? [`${starts.length} people route${starts.length === 1 ? '' : 's'}`] : []),
  ];
  console.log(`\nwhat removing this deletes: ${parts.join(', ')}`);
  for (const work of works) {
    console.log(
      `  ${work.id}${work.placement ? ` (${work.placement})` : ' [does not resolve]'} — removing this person deletes the "By ${card.name}" line from this row`,
    );
  }
  for (const lane of starts) {
    const remaining = (lanes.get(lane) ?? 1) - 1;
    console.log(`  '${lane}' would drop to ${remaining} of the ${START_MIN_PER_LANE} a lane must have`);
  }
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const USAGE =
  'usage: npm run landscape:find -- <id | name | person:<id|name>> [--people] [--refs] [--json]\n' +
  '  Searches row ids, names, hub page titles, "(formerly X)" names, homepages and\n' +
  '  hub sources, and data/retired-ids.json. People only with person: or --people.\n' +
  '  Exit 0 when the query identifies exactly one record (its card is printed,\n' +
  '  and a hit by name lists the other rows carrying the name);\n' +
  '  1 otherwise — a near match still exits 1 but lists what it found, because\n' +
  '  "no exact id" is not the same as "not present". With --refs, exit 1 also\n' +
  '  when references outside the record exist (a removal would break them).';

function fail(message) {
  console.error(`landscape:find: ${message}`);
  process.exitCode = 1;
}

/** " (first 12 shown)" when a list was cut, and nothing when it is whole. */
function shownOf(shown, total) {
  return total > shown ? ` (first ${shown} shown)` : '';
}

function describeRow(row) {
  return (
    `  ${row.id} — ${row.name ?? '(hub page)'}${row.state === 'tombstone' ? ' [tombstone]' : ''}\n` +
    `      ${row.placement} · ${row.shelfFile}${row.line ? `:${row.line}` : ''}`
  );
}

/**
 * The CLI. `root` is the repository it reads — the one this script lives in,
 * unless a test hands it a fixture repository (scripts/test-landscape-find.mjs
 * runs --refs against a temporary git repo whose every reference is known).
 */
export function main(args, root = projectRoot) {
  const json = args.includes('--json');
  const refs = args.includes('--refs');
  const withPeople = args.includes('--people');
  const wantsHelp = args.includes('--help') || args.includes('-h');
  // Everything that is not a flag is the query. Joining rather than requiring
  // a single argv is deliberate: a contributor searching a brand types it the
  // way the brand is written, and `landscape:find -- roo code` used to fail
  // the arity check and return a bare usage error.
  const requested = args.filter((arg) => !arg.startsWith('-')).join(' ').trim();
  if (wantsHelp) {
    console.log(USAGE);
    return;
  }
  if (!requested || /^person:\s*$/i.test(requested)) {
    fail(USAGE);
    return;
  }
  const model = loadModel(root);
  const found = search(model, requested, {people: withPeople});
  const rowHit = found.rows.exact.length === 1 && found.rows.ambiguous.length === 0 ? found.rows.exact[0] : null;
  const personHit = found.people.exact.length === 1 ? found.people.exact[0] : null;

  if (found.rows.exact.length > 1) {
    fail(`'${found.query}' resolves to ${found.rows.exact.length} source rows; canonical IDs must be unique`);
    return;
  }

  if (rowHit || personHit) {
    const cards = {};
    // Rows that share the brand with a row identified by NAME. The hit is
    // still exact (exit 0); these are what a contributor about to add a
    // sibling has to read first. An exact id lists none.
    //
    // The count is the uncapped total and the list the first NEAR_SHOWN; --json
    // carries the total beside the ids, so a script can tell a short list from
    // a cut one.
    const alsoMatching = rowHit ? found.rows.near : [];
    const alsoTotal = rowHit ? found.rows.nearTotal : 0;
    if (rowHit) {
      if (json) {
        cards.row = {
          ...rowRecord(rowHit),
          card: rowCard(model, rowHit),
          ...(alsoMatching.length ? {alsoMatching: alsoMatching.map((row) => row.id), alsoMatchingTotal: alsoTotal} : {}),
        };
      } else {
        printRowCard(model, rowHit, found.rows.how);
        if (alsoMatching.length > 0) {
          console.log(
            `  also matching: ${alsoTotal} other ${alsoTotal === 1 ? 'row' : 'rows'}${shownOf(alsoMatching.length, alsoTotal)} by id, name, page title or link — read them before adding a sibling:`,
          );
          for (const row of alsoMatching) console.log(`  ${describeRow(row)}`);
        }
      }
    }
    if (personHit) {
      if (json) cards.person = personCard(model, personHit);
      else {
        if (rowHit) console.log('');
        printPersonCard(model, personHit);
      }
    }
    if (json && !refs) {
      // One record prints as itself (the shape this tool has always had);
      // a row and a person together print as a pair.
      console.log(JSON.stringify(cards.row && cards.person ? cards : cards.row ?? cards.person, null, 2));
    }
    if (refs) {
      const target = rowHit
        ? {
            type: 'row',
            id: rowHit.id,
            permalink: rowHit.permalink,
            shelfFile: rowHit.shelfFile,
            pageRel: rowHit.page?.rel ?? null,
            span: rowHit.line ? recordSpan(model.shelfText.get(rowHit.shelfFile), rowHit.line) : [0, 0],
          }
        : {
            type: 'person',
            id: personHit.id,
            span: model.peopleText && personLine(model, personHit.id)
              ? recordSpan(model.peopleText, personLine(model, personHit.id))
              : null,
          };
      const blocking = printRefs(findRefs(model, target), target, json);
      if (target.type === 'person' && !json) printPersonConsequences(model, personHit);
      if (blocking > 0) process.exitCode = 1;
    }
    return;
  }

  // No single exact record. Say what WAS found before claiming absence: this
  // tool is the repo's documented duplicate check, and a contributor who reads
  // "not found" about a brand that IS in the catalogue under a different slug
  // goes on to add it twice.
  const lines = [];
  if (found.rows.ambiguous.length > 0) {
    lines.push(`'${found.query}' is the name of ${found.rows.ambiguous.length} rows — use the id:`);
    lines.push(...found.rows.ambiguous.map(describeRow));
  }
  if (found.rows.near.length > 0) {
    // The same uncapped count as "also matching": the near list is cut at
    // NEAR_SHOWN, and the count is not (see NEAR_SHOWN for the case).
    const total = found.rows.nearTotal;
    lines.push(
      `${total} ${total === 1 ? 'entry matches' : 'entries match'} it by id, name, page title or link${shownOf(found.rows.near.length, total)}:`,
    );
    lines.push(...found.rows.near.map(describeRow));
  }
  const registered = [...found.registry.landscape.exact, ...found.registry.landscape.near];
  if (registered.length > 0) {
    lines.push('in the retired-id registry (data/retired-ids.json) — not a live row:');
    lines.push(...registered.map((entry) => `  ${formatRegistry(entry, model, 'landscape')}`));
  }
  if (found.people.exact.length > 1 || found.people.near.length > 0) {
    const list = found.people.exact.length > 1 ? found.people.exact : found.people.near;
    lines.push(`${list.length} ${list.length === 1 ? 'person matches' : 'people match'} it:`);
    lines.push(...list.map((person) => `  person:${person.id} — ${person.name}`));
  }
  const retiredPeople = [...found.registry.people.exact, ...found.registry.people.near];
  if (retiredPeople.length > 0) {
    lines.push('in the retired people registry (data/retired-ids.json):');
    lines.push(...retiredPeople.map((entry) => `  ${formatRegistry(entry, model, 'people')}`));
  }
  if (lines.length > 0) {
    // The advice depends on WHAT matched. A live row or person near the query
    // is present under another spelling. A registry entry is the opposite: an
    // id removed on purpose, and "treat these as present" sent a reader who
    // only hit the registry looking for a row that is not there, instead of
    // at the reason it was taken out.
    const liveMatches =
      found.rows.ambiguous.length + found.rows.near.length + (found.people.exact.length > 1 ? found.people.exact.length : found.people.near.length);
    const registryMatches = registered.length + retiredPeople.length;
    const advice = [
      ...(liveMatches > 0
        ? [`  Treat the ${registryMatches > 0 ? 'live matches' : 'matches'} as present. Confirm with a domain grep before adding anything.`]
        : []),
      ...(registryMatches > 0
        ? [
            `  ${liveMatches > 0 ? 'The registry entries were removed' : 'Removed'} on purpose — read the reason (and replacedBy) before re-adding; a live row or person may not reuse a registered id.`,
          ]
        : []),
    ];
    // --refs on an id whose only landscape match is ONE registry entry still
    // runs. The reference machinery is a fixed-string grep keyed on the id
    // (refPatterns/classifyRefPath), so it needs no live row — and a retired
    // or renamed id is exactly when a maintainer needs the list: the rename
    // recipe's preflight is otherwise unrunnable the moment the old id stops
    // being a live row. The registry reason and replacedBy stay above the
    // list, and the exit code stays 1, because the id is still not a live row.
    const refsOnRegistered = refs && registered.length === 1;
    fail(
      `no entry has the exact id or name '${found.query}'${found.namespace === 'person' ? ' among people' : ''}, but:\n` +
        lines.join('\n') +
        `\n${advice.join('\n')}` +
        (refs && !refsOnRegistered ? '\n  --refs needs a query that identifies exactly one record.' : ''),
    );
    if (refsOnRegistered) {
      const entry = registered[0];
      const target = {type: 'row', id: entry.id, permalink: null, shelfFile: null, pageRel: null, span: [0, 0]};
      printRefs(findRefs(model, target), target, json);
    }
    return;
  }
  fail(
    (found.namespace === 'person'
      ? `'${found.query}' matches no person by id or name, and no retired person id.\n`
      : `'${found.query}' matches nothing by id, name, hub page title, former name, link or retired id.\n`) +
      '  This is NOT proof it is absent: a product can sit under its parent brand, inside a\n' +
      '  summary or only in docs prose, and people are searched only with person: or --people.\n' +
      '  Grep the provider domain across data/landscape-source/ and docs/ — or run\n' +
      '  python3 scripts/hubmatch.py --name "…" --url … — before concluding there is a gap.',
  );
}

// A test importing this module for its search functions must not run the CLI.
const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main(process.argv.slice(2));
