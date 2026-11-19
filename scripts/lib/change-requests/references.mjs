// Every place one record names another by id — written down once, and used by
// rename, merge and remove so that changing a record never means hunting for
// the files that name it.
//
// Two kinds of answer for each place:
//   rename / merge  the same thing, under a new id → every reference follows it
//   remove          the thing is gone → relationships to it are dropped;
//                   a reference that cannot be dropped without a decision (a
//                   sentence in a page, a test, a logo another brand uses) is
//                   reported, never guessed
//
// After rewriting, `findResidualReferences` asks the repository itself (the
// same `git grep` patterns `npm run landscape:find -- <id> --refs` uses)
// whether anything else still names the id. Anything it finds outside
// generated files and history blocks the change, so a reference this map does
// not know about is caught rather than left dangling.

import {spawnSync} from 'node:child_process';
import {classifyRefPath, containsWhole, refPatterns} from '../../find-landscape.mjs';
import {childEnv} from './core.mjs';
import {sectionPagesFor} from '../relationship-health.mjs';
import {maskProfileNamespace} from '../profile-reference-namespace.mjs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {identityOf} = require('../../../plugins/lib/url-identity.js');

/** The reference map, as data: what `npm run hub -- model` prints and what
 * the rewriters below implement. Keep the two in step. */
export const ROW_REFERENCE_SITES = Object.freeze([
  {file: 'data/landscape-source/<pillar>/<shelf>.json', at: ['row.about[]', 'row.replacedBy', 'row.sharesDomainWith ("map-only:<id>", or a hub row\'s page path)', 'intents.groups[].starts[]', 'overview[]']},
  {file: 'data/people.json', at: ['people[].works[]', 'people[].covers[]']},
  {file: 'data/entities.json', at: ['entities[].alsoIncludes[]', 'entities[].excludes[]', 'entities[].startHere.slug']},
  {file: 'data/retired-ids.json', at: ['landscape.<old id>.replacedBy']},
  {file: 'data/refused-works.json', at: ['refused[].row']},
  {file: 'data/track-exemptions.json', at: ['items.<id>']},
  {file: 'data/logos-manifest.json', at: ['items[].slug', 'items[].file → static/logos/<file>']},
  {file: 'data/logo-overrides.json', at: ['<id>']},
  {file: 'data/logo-brand-aliases.json', at: ['groups[].asset', 'groups[].items[]']},
  {file: 'data/logo-monogram-reviews.json', at: ['items[]']},
  {file: 'data/logo-simple-icons-aliases.json', at: ['aliases.<id>']},
  {file: 'data/navigator-picks.json', at: ['needs.<need>[]', 'audiences.<audience>[]']},
  {file: 'data/redirects.json', at: ['(page paths, not ids: a hub page that moves gets an entry here)']},
  {file: 'design/explore/explore-words.yml', at: ['node: entry:<id> (and through them the homepage start words)', 'node: doc:<page path>']},
  {file: 'data/search-aliases.json', at: ['rows[].ids.<id> (a renamed row takes its names with it; a merged or removed one leaves them for a person)', '(and page paths: docs[].routes.<path>, pages[].routes.<path>; a moved page takes its aliases with it, a removed one leaves them for a person — the search benchmark freezes this file)']},
  {file: 'docs/**, blog/**', at: ['/landscape?q=<name>#landscape-entry-<id>', '<section page>#shelf-entry-<id>']},
  {file: 'scripts/fixtures/*.json', at: ['"<id>"', 'entry-<id>']},
]);

const json = (ws, rel) => (ws.exists(rel) ? ws.json(rel) : null);

/** The link a page should use for a row: its shelf's section page when one
 * mounts the shelf (survives a rename of the row's name), else the map. */
export function rowLink(ws, id, name) {
  const row = ws.rows.get(id);
  const sectionPage = row && sectionPageFor(ws, row.shelf.key);
  if (sectionPage) return `${sectionPage}#shelf-entry-${id}`;
  return `/landscape?q=${encodeURIComponent(name ?? id)}#landscape-entry-${id}`;
}

let sectionCache = null;
function sectionPageFor(ws, shelfKey) {
  if (!sectionCache || sectionCache.ws !== ws) {
    const permalinks = sectionPagesFor(ws.model.pages);
    const relByPermalink = new Map(ws.model.pages.map((page) => [page.permalink, page.rel]));
    sectionCache = {ws, permalinks, relByPermalink};
  }
  const permalink = sectionCache.permalinks.get(shelfKey);
  const rel = permalink && sectionCache.relByPermalink.get(permalink);
  return rel ? rel.replace(/^docs\//, '') : null;
}

function replaceIn(list, oldId, newId) {
  if (!Array.isArray(list) || !list.includes(oldId)) return null;
  const next = [];
  for (const id of list) {
    const value = id === oldId ? newId : id;
    if (value !== null && !next.includes(value)) next.push(value);
  }
  return next;
}

/**
 * Rewrite every reference to `oldId` that the map knows.
 *   mode 'rename' — newId replaces oldId everywhere (the same record)
 *   mode 'merge'  — newId (an existing record) replaces oldId everywhere
 *   mode 'remove' — references are dropped; a decision a person must make is
 *                   reported in out.errors
 * `names` = {old, new}: the display names, for `/landscape?q=` links.
 */
export function rewriteRowReferences(ws, oldId, {mode, newId = null, names = {}, out}) {
  const follow = mode === 'rename' || mode === 'merge';
  const target = follow ? newId : null;
  const change = (file, field, from, to, who = oldId) => out.changes.push({file, target: who, field, from, to});

  // Shelf rows and route starts.
  for (const shelf of new Set([...ws.shelves.values()])) {
    for (const item of shelf.shelf.items) {
      const self = item.id === oldId || (item.kind === 'hub' && item.permalink?.split('/').at(-1) === oldId);
      if (self) continue;
      const about = replaceIn(item.about, oldId, target);
      if (about) {
        change(shelf.rel, 'about', item.about, about.length ? about : undefined, item.id ?? item.permalink);
        if (about.length) item.about = about;
        else delete item.about;
      }
      if (item.replacedBy === oldId) {
        if (target) {
          change(shelf.rel, 'replacedBy', oldId, target, item.id);
          item.replacedBy = target;
        } else out.errors.push(`'${item.id}' (retired) is replaced by '${oldId}' — name its successor in the same request (update replacedBy) before removing it`);
      }
      if (item.sharesDomainWith !== undefined) {
        const list = Array.isArray(item.sharesDomainWith) ? item.sharesDomainWith : [item.sharesDomainWith];
        // A shared-domain declaration names a row on the SAME site; it follows
        // a merge only when the survivor is on this row's site too.
        const targetHome = target && ws.rows.get(target)?.item.homepage;
        const sameSite = targetHome && item.homepage && identityOf(targetHome) === identityOf(item.homepage);
        const followed = replaceIn(list, `map-only:${oldId}`, target && (mode === 'rename' || sameSite) ? `map-only:${target}` : null);
        // A row never declares itself: merging into a row that declared the
        // removed one leaves the survivor naming itself.
        const next = followed && followed.filter((value) => value !== `map-only:${item.id}`);
        if (next) {
          // A merge onto a row the other already declares, or on another
          // domain, leaves a declaration the validator will judge.
          const value = next.length === 0 ? undefined : Array.isArray(item.sharesDomainWith) ? next : next[0];
          change(shelf.rel, 'sharesDomainWith', item.sharesDomainWith, value, item.id);
          if (value === undefined) delete item.sharesDomainWith;
          else item.sharesDomainWith = value;
        }
      }
    }
    // Overview visibility is shelf-local too. Follow a rename or same-shelf
    // merge; a cross-shelf merge drops the old selection without promoting
    // its survivor on a different shelf.
    const overview = replaceIn(shelf.shelf.overview, oldId, target && ws.rows.get(target)?.shelf === shelf ? target : null);
    if (overview) {
      change(shelf.rel, 'overview', shelf.shelf.overview, overview);
      shelf.shelf.overview = overview;
    }
    for (const group of shelf.shelf.intents?.groups ?? []) {
      // A route start must sit on its own shelf; a merge target elsewhere is
      // not a start here, so it is dropped rather than followed.
      const onShelf = target && ws.rows.get(target)?.shelf === shelf;
      const next = replaceIn(group.starts, oldId, onShelf ? target : null);
      if (!next) continue;
      change(shelf.rel, `intents '${group.key}' starts`, group.starts, next.length ? next : undefined);
      if (next.length) group.starts = next;
      else delete group.starts;
    }
  }

  // People: works (made it) and covers (publishes about it).
  const people = json(ws, 'data/people.json');
  for (const person of people?.people ?? []) {
    for (const field of ['works', 'covers']) {
      const next = replaceIn(person[field], oldId, target);
      if (!next) continue;
      change('data/people.json', field, person[field], next.length ? next : undefined, person.id);
      if (next.length) person[field] = next;
      else delete person[field];
    }
  }

  // Organizations.
  const entities = json(ws, 'data/entities.json');
  for (const entity of entities?.entities ?? []) {
    for (const field of ['alsoIncludes', 'excludes']) {
      const next = replaceIn(entity[field], oldId, target);
      if (!next) continue;
      change('data/entities.json', field, entity[field], next, entity.slug);
      entity[field] = next;
    }
    if (entity.startHere?.slug === oldId) {
      if (target) {
        change('data/entities.json', 'startHere.slug', oldId, target, entity.slug);
        entity.startHere.slug = target;
      } else out.errors.push(`/made-by/${entity.slug} suggests '${oldId}' as its starting point — choose another (update organization ${entity.slug}) in the same request`);
    }
  }

  // The retired-id registry: an older id that forwards here.
  const registry = json(ws, 'data/retired-ids.json');
  for (const [id, entry] of Object.entries(registry?.landscape ?? {})) {
    if (id === oldId || entry.replacedBy !== oldId) continue;
    const forward = target ?? null;
    change('data/retired-ids.json', `landscape.${id}.replacedBy`, oldId, forward ?? undefined, id);
    if (forward) entry.replacedBy = forward;
    else {
      delete entry.replacedBy;
      out.warnings.push(`retired id '${id}' forwarded to '${oldId}'; it now forwards nowhere`);
    }
  }

  const refused = json(ws, 'data/refused-works.json');
  if (refused?.refused?.some((entry) => entry.row === oldId)) {
    const before = refused.refused.length;
    refused.refused = refused.refused.flatMap((entry) => (entry.row !== oldId ? [entry] : target ? [{...entry, row: target}] : []));
    change('data/refused-works.json', 'refused[].row', oldId, target ?? `(${before - refused.refused.length} removed)`);
  }

  const exemptions = json(ws, 'data/track-exemptions.json');
  if (exemptions?.items?.[oldId]) {
    const entry = exemptions.items[oldId];
    delete exemptions.items[oldId];
    // A merge target has its own track question; the exemption was about the
    // old row only.
    if (mode === 'rename') exemptions.items[newId] = entry;
    change('data/track-exemptions.json', `items.${oldId}`, 'exempt', mode === 'rename' ? `items.${newId}` : undefined);
  }

  rewriteLogos(ws, oldId, {mode, newId, out, change});
  rewriteSearchNames(ws, oldId, {mode, newId, out, change});

  const picks = json(ws, 'data/navigator-picks.json');
  for (const block of ['needs', 'audiences']) {
    for (const [key, list] of Object.entries(picks?.[block] ?? {})) {
      const next = replaceIn(list, oldId, target);
      if (!next) continue;
      change('data/navigator-picks.json', `${block}.${key}`, list, next);
      picks[block][key] = next;
    }
  }

  rewriteExploreWords(ws, oldId, {target, out, change});
  rewriteDocsLinks(ws, oldId, {target, names, out, change});
  rewriteFixtures(ws, oldId, {mode, target, out, change});
}

const EXPLORE_WORDS = 'design/explore/explore-words.yml';

/** Explore's word list names rows as `entry:<id>`. A word that follows its
 * record keeps its place; a word whose record is gone is an editorial choice
 * (another word, or none), so a removal names the line. */
function rewriteExploreWords(ws, oldId, {target, out, change}) {
  if (!ws.exists(EXPLORE_WORDS)) return;
  const text = ws.text(EXPLORE_WORDS);
  const pattern = new RegExp(`entry:${oldId.replace(/-/g, '\\-')}(?![A-Za-z0-9_-])`, 'g');
  if (!pattern.test(text)) return;
  if (!target) {
    const lines = text.split('\n').map((line, i) => (new RegExp(pattern.source).test(line) ? i + 1 : null)).filter(Boolean);
    out.errors.push(`${EXPLORE_WORDS}:${lines.join(',')} is an Explore word for '${oldId}' — choose another node for that word, or drop it, in the same change`);
    return;
  }
  ws.setText(EXPLORE_WORDS, text.replace(pattern, `entry:${target}`));
  change(EXPLORE_WORDS, 'Explore word', `entry:${oldId}`, `entry:${target}`);
}

const SEARCH_ALIASES = 'data/search-aliases.json';

/** A catalogue row's other names in search (rows[].ids). A renamed row
 * keeps them; whether a merged row's names belong to the row it joins, or
 * a removed row's to anything, is a person's decision, so those are
 * reported. The search benchmark hashes this file, so any change here asks
 * for its hash to be replaced with evidence (see the file's comment). */
function rewriteSearchNames(ws, oldId, {mode, newId, out, change}) {
  const aliases = json(ws, SEARCH_ALIASES);
  const group = aliases?.rows?.find((entry) => Object.hasOwn(entry.ids ?? {}, oldId));
  if (!group || (mode === 'rename' && newId === oldId)) return;
  if (mode !== 'rename') {
    out.errors.push(`${SEARCH_ALIASES} gives '${oldId}' the search names ${group.ids[oldId].join(', ')} — move them to the row that now answers them, or drop them, in the same change`);
    return;
  }
  group.ids = Object.fromEntries(Object.entries(group.ids).map(([id, names]) => [id === oldId ? newId : id, names]));
  change(SEARCH_ALIASES, `rows[].ids.${oldId}`, group.ids[newId], `rows[].ids.${newId}`);
}

function rewriteLogos(ws, oldId, {mode, newId, out, change}) {
  // A rename that keeps the id ("Kimi K2.x" to "Kimi models") keeps its logo
  // file: moving static/logos/kimi-model.svg onto itself made apply refuse
  // with "already exists" (2026-11-01).
  if (mode === 'rename' && newId === oldId) return;
  const manifest = json(ws, 'data/logos-manifest.json');
  const index = manifest?.items?.findIndex((item) => item.slug === oldId) ?? -1;
  if (index !== -1) {
    const item = manifest.items[index];
    if (mode === 'rename') {
      const file = item.file.replace(new RegExp(`^${oldId.replace(/[-]/g, '\\-')}`), newId);
      ws.moveFile(`static/logos/${item.file}`, `static/logos/${file}`);
      change('data/logos-manifest.json', 'slug / file', `${oldId} / ${item.file}`, `${newId} / ${file}`);
      manifest.items[index] = {...item, slug: newId, file};
      manifest.items.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    } else {
      ws.deleteFile(`static/logos/${item.file}`);
      manifest.items.splice(index, 1);
      change('data/logos-manifest.json', 'logo', item.file, undefined);
    }
  }
  const overrides = json(ws, 'data/logo-overrides.json');
  if (overrides && Object.hasOwn(overrides, oldId)) {
    const value = overrides[oldId];
    delete overrides[oldId];
    if (mode === 'rename') overrides[newId] = value;
    change('data/logo-overrides.json', oldId, 'override', mode === 'rename' ? newId : undefined);
  }
  const aliases = json(ws, 'data/logo-brand-aliases.json');
  for (const group of aliases?.groups ?? []) {
    if (group.asset === oldId) {
      if (mode === 'rename') {
        group.asset = newId;
        change('data/logo-brand-aliases.json', `${group.brand} asset`, oldId, newId);
      } else {
        out.errors.push(`the ${group.brand} brand group draws its logo from '${oldId}' — name another asset in data/logo-brand-aliases.json in the same change`);
      }
    }
    const next = replaceIn(group.items, oldId, mode === 'rename' ? newId : null);
    if (next) {
      change('data/logo-brand-aliases.json', `${group.brand} items`, group.items, next);
      group.items = next;
    }
  }
  if (aliases?.groups) aliases.groups = aliases.groups.filter((group) => group.items.length > 0 || group.asset !== oldId);
  const monograms = json(ws, 'data/logo-monogram-reviews.json');
  const monogramNext = replaceIn(monograms?.items, oldId, mode === 'rename' ? newId : null);
  if (monogramNext) {
    change('data/logo-monogram-reviews.json', 'items', oldId, mode === 'rename' ? newId : undefined);
    monograms.items = mode === 'rename' ? [...monogramNext].sort() : monogramNext;
  }
  const simple = json(ws, 'data/logo-simple-icons-aliases.json');
  if (simple?.aliases && Object.hasOwn(simple.aliases, oldId)) {
    const value = simple.aliases[oldId];
    delete simple.aliases[oldId];
    if (mode === 'rename') simple.aliases[newId] = value;
    change('data/logo-simple-icons-aliases.json', `aliases.${oldId}`, value, mode === 'rename' ? `aliases.${newId}` : undefined);
  }
}

const ENTRY_LINK = (id) => new RegExp(`\\]\\(([^)\\s]*?)#(landscape|shelf)-entry-${id.replace(/[-]/g, '\\-')}\\)`, 'g');

/** One page link, followed to the row's new id or name. A map link stays a
 * map link (with the new name in ?q=); a section-page link stays on its page
 * while the row is still on that page's shelf, else it takes the row's
 * current address. */
function followLink(ws, pathPart, kind, target, name) {
  if (kind === 'landscape') return `](/landscape?q=${encodeURIComponent(name ?? target)}#landscape-entry-${target})`;
  const current = rowLink(ws, target, name);
  const samePage = current.startsWith(`${pathPart.replace(/^\/docs\//, '')}#`) || current.startsWith(`${pathPart}#`);
  return samePage ? `](${pathPart}#shelf-entry-${target})` : `](${current})`;
}

/** Page links to the row: follow it to its new id (and new name), or report
 * each sentence a person must rewrite. */
function rewriteDocsLinks(ws, oldId, {target, names, out, change}) {
  const files = [...ws.model.pages.map((page) => page.rel), ...blogFiles(ws)];
  for (const rel of files) {
    const text = ws.text(rel);
    if (!ENTRY_LINK(oldId).test(text)) continue;
    if (!target) {
      const lines = text.split('\n').map((line, i) => (ENTRY_LINK(oldId).test(line) ? i + 1 : null)).filter(Boolean);
      out.errors.push(`${rel}:${lines.join(',')} links to '${oldId}' — rewrite that sentence (or merge into a successor) in the same change`);
      continue;
    }
    const next = text.replace(ENTRY_LINK(oldId), (_, pathPart, kind) => followLink(ws, pathPart, kind, target, names.new));
    if (next === text) continue;
    // A link now points somewhere new; the words around it did not move.
    // Where they still name the old record, a person reads the sentence.
    if (names.old && names.new && names.old !== names.new) {
      text.split('\n').forEach((line, i) => {
        if (ENTRY_LINK(oldId).test(line) && line.includes(names.old.replace(/\s*\(formerly [^)]*\)/, '')) && !line.includes(names.new)) {
          out.warnings.push(`${rel}:${i + 1} still reads "${names.old}" and now links to '${target}' — read the sentence`);
        }
      });
    }
    ws.setText(rel, next);
    change(rel, 'links', `#…-entry-${oldId}`, `#…-entry-${target}${names.new && names.new !== names.old ? ` ("${names.new}")` : ''}`);
  }
}

export function blogFiles(ws) {
  const result = spawnSync('git', ['-C', ws.root, 'ls-files', 'blog'], {encoding: 'utf8', env: childEnv()});
  return result.stdout.split('\n').filter((file) => /\.mdx?$/.test(file));
}

/** Test fixtures name rows to pin behaviour. A rename follows the row; a
 * removal or merge changes what the test means, so a person decides. */
function rewriteFixtures(ws, oldId, {mode, target, out, change}) {
  const result = spawnSync('git', ['-C', ws.root, 'grep', '-l', '-F', '-e', `"${oldId}"`, '-e', `entry-${oldId}`, '--', 'scripts/fixtures'], {encoding: 'utf8', env: childEnv()});
  for (const rel of result.stdout.split('\n').filter(Boolean)) {
    const text = ws.text(rel);
    const hits = text.split('\n').map((line, i) => ((containsWhole(line, `"${oldId}"`) || containsWhole(line, `entry-${oldId}`)) ? i + 1 : null)).filter(Boolean);
    if (!hits.length) continue;
    if (mode !== 'rename') {
      out.errors.push(`${rel}:${hits.join(',')} pins '${oldId}' in a test — decide what the test should expect now, in the same change`);
      continue;
    }
    const next = text
      .split(`"${oldId}"`).join(`"${target}"`)
      .replace(new RegExp(`entry-${oldId.replace(/[-]/g, '\\-')}(?![A-Za-z0-9_-])`, 'g'), `entry-${target}`);
    ws.setText(rel, next);
    change(rel, 'fixture', oldId, target);
  }
}

// Planes the residual check never blocks on: rebuilt by the generators,
// dated history, or the record's own registry entry.
const IGNORED_PLANES = new Set(['generated', 'history', 'retired-id registry']);

/**
 * What still names `oldId` once every rewrite above is applied — read from
 * the repository with the same patterns `landscape:find --refs` uses, with
 * each edited file read as it WILL be. Returns [{file, line, plane, text}].
 */
export function findResidualReferences(ws, target) {
  const patterns = target.patterns ?? refPatterns(target);
  const result = spawnSync('git', ['-C', ws.root, 'grep', '-n', '-I', '-F', ...patterns.flatMap((p) => ['-e', p])], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: childEnv()});
  const pending = new Map(ws.files().map((file) => [file.rel, file.after]));
  // file -> [[line, content]] as it will read after this request.
  const byFile = new Map();
  for (const raw of result.stdout.split('\n')) {
    const match = raw.match(/^(.*?):(\d+):(.*)$/);
    if (!match || pending.has(match[1])) continue;
    if (!byFile.has(match[1])) byFile.set(match[1], []);
    byFile.get(match[1]).push([Number(match[2]), match[3]]);
  }
  for (const [file, text] of pending) {
    if (text !== null) byFile.set(file, text.split('\n').map((content, i) => [i + 1, content]));
  }
  const hits = [];
  for (const [file, lines] of byFile) {
    const plane = classifyRefPath(file);
    if (IGNORED_PLANES.has(plane)) continue;
    const masked = maskProfileNamespace(ws.root, file, pending.get(file) ?? ws.text(file), target).split('\n');
    for (const [line, content] of lines) {
      if (!patterns.some((pattern) => containsWhole(masked[line - 1] ?? content, pattern))) continue;
      hits.push({file, line, plane, text: content.trim().slice(0, 120)});
    }
  }
  return hits;
}
