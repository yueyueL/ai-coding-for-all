// Pages: move or rename a docs page, or remove one, with its redirect and
// every link to it updated — the job CONTRIBUTING.md used to describe as
// "move the file, add a redirect, fix every link `--refs` lists".
//
//   {op: 'move-page', page: '<docs path or /docs/ permalink>', to: '<new docs path>', reason}
//   {op: 'remove-page', page: '<docs path or permalink>', redirectTo: '/docs/…', reason}
//
// A move writes the page at its new path and deletes the old file; adds a
// redirect from the old URL (and its retired /sw and /zh-Hans copies, as every
// entry in data/redirects.json does) and repoints any redirect that led to the
// old URL; rewrites every link to the page in the form it was written
// (`/docs/…`, a bare content-root path, a relative path, a JSX `to=`), and the
// moved page's own relative links so they still resolve from its new folder;
// and, when the page is a hub row's home, updates the row's permalink — and if
// the file name changed, the row's id with it, through the same rename every
// row gets (references.mjs). Sidebars are generated from the folders, so the
// page moves in the navigation by itself.
//
// A removal deletes a page that is not a row's home (a row's page goes with
// the row: `remove` with `redirectTo`), forwards its URL, and points links at
// the redirect target — listing each sentence, because a link that now leads
// somewhere else may need its words changed.
//
// Either refuses while anything else still names the old path (the same
// residual check as a rename), so a link in code or a test is never left
// pointing at a page that is gone.

import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {childEnv, placeKey, rowName} from './core.mjs';
import {blogFiles, findResidualReferences, rewriteRowReferences} from './references.mjs';
import {refuseUnattended} from './lifecycle.mjs';

const REASON_MIN = 20;
const LOCALE_PREFIXES = ['/sw', '/zh-Hans'];
// Where a page may move: inside docs/, lower-case kebab-case folders and
// file name, .md or .mdx. `to: "docs/../../x.md"` once planned a page two
// folders above the repository (2026-11-19).
const PAGE_PATH = /^docs\/(?:[a-z0-9][a-z0-9-]*\/)*[a-z0-9][a-z0-9-]*\.mdx?$/;
// A link in a page: Markdown `](target)` or a JSX attribute to="/docs/…".
const LINK = /(\]\()([^)\s]+)(\))|((?:to|href)=["'])(\/docs\/[^"']*)(["'])/g;

export function permalinkOf(rel) {
  const within = rel.replace(/^docs\//, '').replace(/\.mdx?$/, '');
  if (within === 'index') return '/docs';
  return `/docs/${within.replace(/\/index$/, '')}`;
}

/** 'docs/x/y.md' from a docs path or a /docs/ permalink. */
function pageRel(ws, ref) {
  if (typeof ref !== 'string') return null;
  const rels = ws.docPages();
  if (ref.startsWith('/docs')) return rels.find((rel) => permalinkOf(rel) === ref.replace(/\/$/, '')) ?? null;
  const rel = ref.startsWith('docs/') ? ref : `docs/${ref}`;
  return rels.includes(rel) ? rel : null;
}

function linkIndex(ws) {
  const rels = ws.docPages();
  return {rels, relSet: new Set(rels), relByPermalink: new Map(rels.map((rel) => [permalinkOf(rel), rel]))};
}

// Where a removed page's URL may forward: a live docs page, optionally an
// anchor on it. `//attacker.example/phish` once passed as a path, and every
// link to the removed page was rewritten to it (2026-11-19).
const REDIRECT_TARGET = /^\/docs\/[a-z0-9/_-]+(?:#[a-z0-9-]+)?$/;

/** Why `target` cannot be where a removed page forwards, or null. */
export function redirectProblem(ws, target, fromPermalink = null) {
  const page = typeof target === 'string' ? target.split('#')[0] : null;
  if (!REDIRECT_TARGET.test(target ?? '') || !linkIndex(ws).relByPermalink.has(page) || page === fromPermalink) {
    return `redirectTo must be a live /docs page (/docs/…, optionally #anchor), not another site or the page being removed: ${JSON.stringify(target)}`;
  }
  return null;
}

function splitSuffix(target) {
  const at = target.search(/[#?]/);
  return at === -1 ? [target, ''] : [target.slice(0, at), target.slice(at)];
}

/** The docs file a link from `fromRel` resolves to, or null. Docusaurus
 * resolves a file link against the linking file's folder first and the docs
 * root second; a /docs/ path is a permalink. */
function resolveLink(ws, fromRel, target, relSet, relByPermalink) {
  if (/^[a-z]+:/i.test(target) || target.startsWith('#')) return null;
  const [pathPart] = splitSuffix(target);
  if (pathPart.startsWith('/docs')) return relByPermalink.get(pathPart.replace(/\/$/, '')) ?? null;
  if (!/\.mdx?$/.test(pathPart)) return null;
  const local = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), pathPart));
  if (/^\.\.?\//.test(pathPart)) return relSet.has(local) ? local : null;
  if (relSet.has(local)) return local;
  const rooted = path.posix.join('docs', pathPart);
  return relSet.has(rooted) ? rooted : null;
}

/** Rewrite every link in every page (and blog post) that resolves to `fromRel`. */
function rewriteLinksTo(ws, fromRel, {toRel = null, toPath = null, out, warn = false, skip = null}) {
  const {rels, relSet, relByPermalink} = linkIndex(ws);
  relSet.add(fromRel);
  relByPermalink.set(permalinkOf(fromRel), fromRel);
  let count = 0;
  for (const page of [...rels.map((rel) => ({rel})), ...blogFiles(ws).map((rel) => ({rel}))]) {
    if (page.rel === skip) continue;
    const text = ws.text(page.rel);
    let changed = false;
    const next = text.replace(LINK, (whole, open1, target1, close1, open2, target2, close2) => {
      const target = target1 ?? target2;
      if (resolveLink(ws, page.rel, target, relSet, relByPermalink) !== fromRel) return whole;
      const [pathPart, suffix] = splitSuffix(target);
      const absolute = pathPart.startsWith('/docs');
      const replacement = toRel
        ? (absolute ? permalinkOf(toRel) : toRel.replace(/^docs\//, ''))
        : toPath;
      changed = true;
      count += 1;
      const kept = toRel ? suffix : (toPath.includes('#') ? '' : suffix);
      return target1 !== undefined ? `${open1}${replacement}${kept}${close1}` : `${open2}${replacement}${kept}${close2}`;
    });
    if (!changed) continue;
    ws.setText(page.rel, next);
    out.changes.push({file: page.rel, target: fromRel, field: 'links', to: toRel ? permalinkOf(toRel) : toPath});
    if (warn) out.warnings.push(`${page.rel} linked ${permalinkOf(fromRel)}, now ${toPath} — read the sentence`);
  }
  return count;
}

/** The moved page's own relative links, rewritten as content-root paths so
 * they resolve the same from its new folder. */
function rootOwnLinks(ws, oldRel, text) {
  const {relSet, relByPermalink} = linkIndex(ws);
  const problems = [];
  const next = text.replace(LINK, (whole, open1, target1, close1, open2, target2, close2) => {
    const target = target1 ?? target2;
    if (target2 !== undefined || target.startsWith('/') || /^[a-z]+:/i.test(target) || target.startsWith('#')) return whole;
    const [pathPart, suffix] = splitSuffix(target);
    if (!/\.mdx?$/.test(pathPart)) {
      if (/^\.\.?\//.test(pathPart)) problems.push(target);
      return whole;
    }
    const resolved = resolveLink(ws, oldRel, target, relSet, relByPermalink);
    if (!resolved) return whole;
    const rooted = resolved.replace(/^docs\//, '');
    return rooted === pathPart ? whole : `${open1}${rooted}${suffix}${close1}`;
  });
  return {text: next, problems};
}

function addRedirect(ws, from, to, note, out) {
  const doc = ws.json('data/redirects.json');
  const froms = [from, ...LOCALE_PREFIXES.map((prefix) => `${prefix}${from}`)];
  // A redirect may never lead to another redirect, and a live page may not
  // sit at a redirect's source.
  for (const entry of doc.redirects) {
    const list = Array.isArray(entry.from) ? entry.from : [entry.from];
    if (entry.to === from || entry.to.startsWith(`${from}#`)) {
      out.changes.push({file: 'data/redirects.json', target: list[0], field: 'to', from: entry.to, to: entry.to.replace(from, to.split('#')[0])});
      entry.to = entry.to.replace(from, to.split('#')[0]);
    }
    const target = to.split('#')[0];
    if (list.includes(target)) {
      const kept = list.filter((value) => value !== target && !LOCALE_PREFIXES.some((prefix) => value === `${prefix}${target}`));
      out.changes.push({file: 'data/redirects.json', target, field: 'from (a live page again)', from: list, to: kept});
      entry.from = Array.isArray(entry.from) ? kept : kept[0];
    }
  }
  doc.redirects = doc.redirects.filter((entry) => (Array.isArray(entry.from) ? entry.from.length : entry.from));
  const existing = doc.redirects.find((entry) => (Array.isArray(entry.from) ? entry.from : [entry.from]).includes(from));
  if (existing) {
    if (existing.to !== to) out.errors.push(`data/redirects.json already forwards ${from} to ${existing.to}`);
    return;
  }
  doc.redirects.push({from: froms, to, note});
  out.changes.push({file: 'data/redirects.json', target: from, field: 'redirect', to});
}

/** The site's navigation names pages by path: the header, the tab rows, the
 * drawer and the footer are src/data/siteNav.ts (since 2026-11-11), the
 * blog and plugin routes the site config. */
const NAVIGATION_FILES = ['docusaurus.config.ts', 'src/data/siteNav.ts'];

/** Literal mentions of the old path in the site's navigation and in test
 * fixtures, which name pages by path. */
function rewritePathStrings(ws, oldPermalink, newPermalink, oldRel, newRel, out, files = null) {
  const escaped = oldPermalink.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const pathPattern = new RegExp(`${escaped}(?![A-Za-z0-9_/-])`, 'g');
  for (const rel of files ?? [...NAVIGATION_FILES, 'design/explore/explore-words.yml', ...fixtureFiles(ws)]) {
    if (!ws.exists(rel)) continue;
    const text = ws.text(rel);
    let next = text.replace(pathPattern, newPermalink);
    if (newRel) next = next.split(oldRel).join(newRel);
    if (next === text) continue;
    ws.setText(rel, next);
    out.changes.push({file: rel, target: oldPermalink, field: 'path', to: newPermalink});
  }
}

/** A map-only row declares a hub row it shares a domain with by the hub's
 * page path; that declaration follows the page (or goes with it). */
function rewriteSharesDomain(ws, oldPermalink, newPermalink, out) {
  for (const shelf of new Set(ws.shelves.values())) {
    for (const item of shelf.shelf.items) {
      if (item.sharesDomainWith === undefined) continue;
      const list = Array.isArray(item.sharesDomainWith) ? item.sharesDomainWith : [item.sharesDomainWith];
      if (!list.includes(oldPermalink)) continue;
      const next = list.flatMap((value) => (value !== oldPermalink ? [value] : newPermalink ? [newPermalink] : []));
      const value = next.length === 0 ? undefined : Array.isArray(item.sharesDomainWith) ? next : next[0];
      out.changes.push({file: shelf.rel, target: item.id, field: 'sharesDomainWith', from: item.sharesDomainWith, to: value});
      if (value === undefined) delete item.sharesDomainWith;
      else item.sharesDomainWith = value;
    }
  }
}

/** Search aliases are keyed by page path. A moved page takes its aliases
 * along; the search benchmark freezes that file (routes included), so the
 * reviewer is told the freeze needs its deliberate review. A removed page's
 * aliases are a person's decision (where should those words lead now?). */
function rewriteSearchAliases(ws, oldPermalink, newPermalink, out) {
  const rel = 'data/search-aliases.json';
  if (!ws.exists(rel)) return;
  const doc = ws.json(rel);
  for (const block of ['docs', 'pages']) {
    for (const group of doc[block] ?? []) {
      if (!group.routes || !Object.hasOwn(group.routes, oldPermalink)) continue;
      if (!newPermalink) {
        out.errors.push(`${rel} gives ${oldPermalink} search aliases — move them to the page that now answers those words, or drop them, in the same change`);
        continue;
      }
      // Keep the key's place: the index keeps document order.
      group.routes = Object.fromEntries(Object.entries(group.routes).map(([key, value]) => [key === oldPermalink ? newPermalink : key, value]));
      out.changes.push({file: rel, target: oldPermalink, field: `${block} route`, from: oldPermalink, to: newPermalink});
      out.flags.add('search-benchmark');
      out.warnings.push(`${rel}: the search benchmark freezes this file (scripts/test-search-benchmark.mjs, FIXED_SEMANTIC_MAP_SHA256); a moved route changes it — review the holdout and update the hash deliberately in this pull request`);
    }
  }
}

function fixtureFiles(ws) {
  const result = spawnSync('git', ['-C', ws.root, 'ls-files', 'scripts/fixtures'], {encoding: 'utf8', env: childEnv()});
  return result.stdout.split('\n').filter((file) => file.endsWith('.json'));
}

function refuseResidualPaths(ws, oldPermalink, out) {
  const tail = oldPermalink.replace(/^\//, '');
  for (const hit of findResidualReferences(ws, {type: 'page', patterns: [tail]})) {
    if (hit.file === 'data/redirects.json') continue;
    out.errors.push(`${hit.file}:${hit.line} (${hit.plane}) still names ${oldPermalink}: ${hit.text} — edit it in the same change`);
  }
}

export function opMovePage(op, ws, ctx, out) {
  out.flags.add('structural');
  out.target = op.page;
  if (refuseUnattended(ctx, out, 'move or remove a page')) return;
  const fromRel = pageRel(ws, op.page);
  const asked = typeof op.to === 'string' ? (op.to.startsWith('docs/') ? op.to : `docs/${op.to.replace(/^\/docs\//, '')}`) : null;
  const toRel = asked !== null && path.posix.normalize(asked) === asked && PAGE_PATH.test(asked) ? asked : null;
  out.target = op.page;
  if (!toRel) {
    out.errors.push("to must be a docs path: docs/<folders>/<name>.md (or .mdx), lower-case words and hyphens, no '.' or '..' parts (for example 'docs/tools/agents/kiro.md')");
    return;
  }
  if (!fromRel) {
    // A repeat run: the page already lives at its new path and the old one forwards there.
    const doc = ws.json('data/redirects.json');
    const oldPermalink = op.page?.startsWith('/docs') ? op.page : permalinkOf(op.page?.startsWith('docs/') ? op.page : `docs/${op.page}`);
    const forwarded = doc.redirects.some((entry) => (Array.isArray(entry.from) ? entry.from : [entry.from]).includes(oldPermalink));
    if (ws.exists(toRel) && forwarded) {
      out.status = 'already';
      return;
    }
    out.errors.push(`no docs page at ${op.page}`);
    return;
  }
  if (typeof op.reason !== 'string' || op.reason.trim().length < REASON_MIN) {
    out.errors.push(`reason must be at least ${REASON_MIN} characters — it becomes the redirect's note`);
    return;
  }
  if (ws.exists(toRel)) {
    out.errors.push(`${toRel} already exists`);
    return;
  }
  const oldPermalink = permalinkOf(fromRel);
  const newPermalink = permalinkOf(toRel);
  const {text: moved, problems} = rootOwnLinks(ws, fromRel, ws.text(fromRel));
  if (problems.length) {
    out.errors.push(`${fromRel} links files beside it (${problems.join(', ')}) — move those files by hand first`);
    return;
  }
  ws.createText(toRel, moved);
  ws.deleteText(fromRel);
  out.changes.push({file: fromRel, target: oldPermalink, field: '(page moved)', from: oldPermalink, to: newPermalink});
  rewriteLinksTo(ws, fromRel, {toRel, out, skip: fromRel});
  addRedirect(ws, oldPermalink, newPermalink, op.reason.trim(), out);
  rewritePathStrings(ws, oldPermalink, newPermalink, fromRel, toRel, out);
  rewriteSharesDomain(ws, oldPermalink, newPermalink, out);
  rewriteSearchAliases(ws, oldPermalink, newPermalink, out);

  // A hub row whose home this page is follows it.
  const row = [...ws.rows.values()].find((candidate) => candidate.item.kind === 'hub' && candidate.item.permalink === oldPermalink);
  if (row) {
    const oldId = row.id;
    const newId = newPermalink.split('/').at(-1);
    placeKey(row.item, 'permalink', newPermalink);
    out.changes.push({file: row.shelf.rel, target: oldId, field: 'permalink', from: oldPermalink, to: newPermalink});
    if (newId !== oldId) {
      if (ws.rows.has(newId) || ws.registry.landscape.get(newId)) {
        out.errors.push(`the new file name makes this row's id '${newId}', which is taken or retired — choose another name`);
        return;
      }
      ws.reindex(oldId, null);
      ws.reindex(newId, {...row, id: newId});
      const registry = ws.json('data/retired-ids.json');
      registry.landscape[oldId] = {name: rowName(ws, row), reason: op.reason.trim(), removed: ctx.today, replacedBy: newId};
      out.changes.push({file: 'data/retired-ids.json', target: oldId, field: 'registered', to: `→ ${newId}`});
      rewriteRowReferences(ws, oldId, {mode: 'rename', newId, names: {old: rowName(ws, row), new: rowName(ws, row)}, out});
    }
  }
  refuseResidualPaths(ws, oldPermalink, out);
  if (!out.errors.length) out.status = 'apply';
}

export function opRemovePage(op, ws, ctx, out) {
  out.flags.add('structural');
  out.flags.add('removal');
  out.target = op.page;
  if (refuseUnattended(ctx, out, 'move or remove a page')) return;
  const fromRel = pageRel(ws, op.page);
  const oldPermalink = fromRel ? permalinkOf(fromRel)
    : typeof op.page !== 'string' ? null
      : op.page.startsWith('/docs') ? op.page.replace(/\/$/, '')
        : permalinkOf(op.page.startsWith('docs/') ? op.page : `docs/${op.page}`);
  if (!fromRel) {
    const doc = ws.json('data/redirects.json');
    const forwarded = oldPermalink && doc.redirects.some((entry) => (Array.isArray(entry.from) ? entry.from : [entry.from]).includes(oldPermalink));
    if (forwarded) {
      out.status = 'already';
      return;
    }
    out.errors.push(`no docs page at ${op.page}`);
    return;
  }
  const row = [...ws.rows.values()].find((candidate) => candidate.item.kind === 'hub' && candidate.item.permalink === oldPermalink);
  if (row) {
    out.errors.push(`${fromRel} is the page of row '${row.id}' — remove the row with {op: 'remove', id: '${row.id}', redirectTo, reason}, which removes its page too`);
    return;
  }
  if (typeof op.reason !== 'string' || op.reason.trim().length < REASON_MIN) {
    out.errors.push(`reason must be at least ${REASON_MIN} characters — it becomes the redirect's note`);
    return;
  }
  const target = typeof op.redirectTo === 'string' ? op.redirectTo : null;
  if (!target) {
    out.errors.push('redirectTo is required: the live page old links should reach (/docs/…, optionally #anchor) — a removed page never leaves a dead URL');
    return;
  }
  const problem = redirectProblem(ws, target, oldPermalink);
  if (problem) {
    out.errors.push(problem);
    return;
  }
  removePageAndForward(ws, fromRel, oldPermalink, target, op.reason.trim(), out);
  refuseResidualPaths(ws, oldPermalink, out);
  if (!out.errors.length) out.status = 'apply';
}

/** Delete a page, forward its URL, and point links at the destination. */
export function removePageAndForward(ws, fromRel, oldPermalink, target, reason, out) {
  ws.deleteText(fromRel);
  out.changes.push({file: fromRel, target: oldPermalink, field: '(page removed)', from: oldPermalink, to: target});
  addRedirect(ws, oldPermalink, target, reason, out);
  rewriteSharesDomain(ws, oldPermalink, null, out);
  rewriteSearchAliases(ws, oldPermalink, null, out);
  rewriteLinksTo(ws, fromRel, {toPath: target, out, warn: true, skip: fromRel});
  // The site's own navigation follows the redirect; an Explore word or a
  // test that named the page is a decision, left to the residual check.
  rewritePathStrings(ws, oldPermalink, target.split('#')[0], null, null, out, NAVIGATION_FILES);
}

export const PAGE_HANDLERS = {
  'move-page': opMovePage,
  'remove-page': opRemovePage,
};
