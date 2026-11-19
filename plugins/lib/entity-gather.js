// Build-time gathering for /made-by pages.
//
// Membership is the same union as scripts/validate-entities.mjs:
//   brandGroups slugs
//   ∪ catalogue rows whose identityOf(url) is in keys
//   ∪ alsoIncludes
//   − excludes
// identityOf is imported from ./url-identity.js, the one module the gate
// (scripts/validate-entities.mjs) and scripts/validate-landscape.mjs import
// too. A second, different identity function would silently disagree with
// the gate; until 2026-09-18 the only guard against that was three
// hand-copied bodies and a comment.
//
// Catalogue display rows come from the materials-index byPermalink join, not
// from a second walk. This module only filters that joined payload.
//
// Mentions:
//   S1 — a markdown/HTML link that resolves to one of the entity's hub
//        permalinks. Bare paths resolve from the docs root (the convention
//        this repo actually uses). Label: "links to this entry".
//   S2 — identityOf() of every URL in the WHOLE file, frontmatter included,
//        matched against keys and alsoIncludes identity tokens. Label:
//        "cites their official site".
// Name-in-prose hits are a backlog artifact only. They are never rendered.

const fs = require('fs');
const path = require('path');
const {identityOf} = require('./url-identity');
// /made-by describes what exists, retired things included: only a tombstone
// is left out. See the consumer matrix in ./row-state.js.
const {isTombstone} = require('./row-state');
// What the page leads with (Tools, Learn, Ways in) asks "what can I use or
// apply to now?", which the matrix answers with other predicates; that
// projection lives in its own module so this one keeps to !isTombstone.
const {dataUpdated, entitySections, rowHrefFor} = require('./entity-sections');

const COST_ORDER = ['free', 'free-tier', 'freemium', 'student', 'paid', 'unknown'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function walkMarkdownFiles(dir, base = dir) {
  const files = [];
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...walkMarkdownFiles(full, base));
    } else if (item.name.endsWith('.md') || item.name.endsWith('.mdx')) {
      files.push(path.relative(base, full));
    }
  }
  return files;
}

function posixRel(from, to) {
  return path.relative(from, to).split(path.sep).join('/');
}

function stripTrailingSlash(value) {
  if (!value || value === '/') return value || '/';
  return value.replace(/\/+$/, '');
}

function unquote(value) {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function permalinkFromDocRel(rel) {
  const withoutExt = rel.replace(/\.mdx?$/, '').split(path.sep).join('/');
  if (withoutExt === 'index' || withoutExt.endsWith('/index')) {
    const parent = withoutExt.replace(/\/?index$/, '');
    return parent ? `/docs/${parent}` : '/docs';
  }
  return `/docs/${withoutExt}`;
}

function readTitle(source, fallback) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return fallback;
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^title:\s*(.+)\s*$/);
    if (!kv) continue;
    return unquote(kv[1].trim());
  }
  return fallback;
}

function hubSource(docsRoot, permalink) {
  if (typeof permalink !== 'string' || !permalink.startsWith('/docs/')) {
    return null;
  }
  const rel = permalink.slice('/docs/'.length);
  for (const ext of ['.md', '.mdx']) {
    const file = path.join(docsRoot, `${rel}${ext}`);
    if (!fs.existsSync(file)) continue;
    const match = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) return null;
    for (const line of match[1].split(/\r?\n/)) {
      const kv = line.match(/^source:\s*(.+)\s*$/);
      if (kv) return unquote(kv[1].trim());
    }
    return null;
  }
  return null;
}

function markdownBody(source) {
  const text = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
}

function stripIgnored(body) {
  return body
    .replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*\r?\n/gm, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`]*`/g, '');
}

function unescapeMarkdown(text) {
  return String(text)
    .replace(/\\([\\`*_{}[\]()#+\-.!|])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMarkdownLinks(source) {
  const body = stripIgnored(markdownBody(source));
  const links = [];

  const refs = new Map();
  for (const match of body.matchAll(/^\[([^\]]+)\]:\s*<?([^\s>]+)>?/gm)) {
    refs.set(match[1].toLowerCase(), match[2]);
  }

  const inline =
    /(!?)\[((?:\\.|[^\]])*)\]\(\s*<?([^>\n)]+)>?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
  for (const match of body.matchAll(inline)) {
    if (match[1] === '!') continue;
    links.push({
      text: unescapeMarkdown(match[2]),
      target: match[3].trim(),
    });
  }

  const refUse = /(!?)\[((?:\\.|[^\]])*)\]\[([^\]]*)\]/g;
  for (const match of body.matchAll(refUse)) {
    if (match[1] === '!') continue;
    const id = (match[3] || match[2]).toLowerCase();
    const target = refs.get(id);
    if (target) {
      links.push({text: unescapeMarkdown(match[2]), target});
    }
  }

  for (const match of body.matchAll(/<((?:https?:\/\/)[^>\s]+)>/gi)) {
    links.push({text: match[1], target: match[1]});
  }

  const htmlA =
    /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of body.matchAll(htmlA)) {
    const target = (match[1] ?? match[2] ?? '').trim();
    if (!target) continue;
    const text = unescapeMarkdown(match[3].replace(/<[^>]+>/g, ''));
    links.push({text, target});
  }

  return links;
}

function resolveLinkTarget(fromFile, rawTarget, docsDirectory) {
  if (!rawTarget) return {kind: 'other'};
  const trimmed = rawTarget.trim();
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('pathname://')
  ) {
    return {kind: 'other'};
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return {kind: 'external', url: trimmed};
  }

  const noHash = trimmed.split('#')[0].split('?')[0];
  if (!noHash) return {kind: 'other'};

  let dest;
  try {
    dest = decodeURI(noHash);
  } catch {
    dest = noHash;
  }

  if (dest.startsWith('/docs/')) {
    return {
      kind: 'internal',
      permalink: stripTrailingSlash(dest) || '/docs',
    };
  }
  if (dest.startsWith('/')) {
    return {kind: 'other'};
  }

  const fromDir = path.dirname(fromFile);
  let resolved;
  if (dest.startsWith('./') || dest.startsWith('../')) {
    resolved = path.normalize(path.join(fromDir, dest));
  } else if (dest.startsWith('docs/')) {
    resolved = path.normalize(path.join(path.dirname(docsDirectory), dest));
  } else {
    // Bare paths resolve from the docs ROOT. File-relative resolution
    // returns ~0 of the 2,273 bare-path links in this corpus.
    resolved = path.normalize(path.join(docsDirectory, dest));
  }

  if (!resolved.startsWith(docsDirectory + path.sep) && resolved !== docsDirectory) {
    return {kind: 'other'};
  }
  const rel = posixRel(docsDirectory, resolved);
  return {
    kind: 'internal',
    permalink: permalinkFromDocRel(rel),
    docRel: rel,
  };
}

function extractUrls(text) {
  const urls = [];
  const re = /https?:\/\/[^\s<>"'`\]]+/gi;
  for (const match of text.matchAll(re)) {
    urls.push(match[0].replace(/[),.;]+$/g, ''));
  }
  return urls;
}

function extractMarkdownTables(source) {
  const tables = [];
  let current = [];
  for (const line of markdownBody(source).split(/\r?\n/)) {
    if (/^\s*\|.*\|\s*$/.test(line)) {
      current.push(line);
    } else {
      if (current.length >= 2) tables.push(current.join('\n'));
      current = [];
    }
  }
  if (current.length >= 2) tables.push(current.join('\n'));
  return tables;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isIdentityToken(token) {
  return typeof token === 'string' && token.includes('.');
}

function runSelfTests(docsRoot) {
  const from = path.join(docsRoot, 'tools/chat-assistants/index.md');
  const cases = [
    ['tools/chat-assistants/chatgpt.md', '/docs/tools/chat-assistants/chatgpt'],
    ['./chatgpt.md', '/docs/tools/chat-assistants/chatgpt'],
    ['../editors/trae.md', '/docs/tools/editors/trae'],
    ['/docs/tools/editors/trae', '/docs/tools/editors/trae'],
    ['tools/chat-assistants/index.md', '/docs/tools/chat-assistants'],
    ['./index.md', '/docs/tools/chat-assistants'],
  ];
  for (const [target, expected] of cases) {
    const got = resolveLinkTarget(from, target, docsRoot);
    if (got.kind !== 'internal' || got.permalink !== expected) {
      throw new Error(
        `entity-gather resolveLinkTarget(${target}) => ${JSON.stringify(got)}, expected ${expected}`,
      );
    }
  }
  if (identityOf('https://www.chatgpt.com/pricing/') !== 'chatgpt.com') {
    throw new Error('entity-gather identityOf(chatgpt.com) drifted');
  }
  if (identityOf('https://github.com/openai/codex') !== 'github.com/openai') {
    throw new Error('entity-gather identityOf(github.com/openai) drifted');
  }
}

function loadLiveCatalogue(landscape, docsRoot) {
  const liveItems = new Map();
  const identityIndex = new Map();
  for (const category of landscape.categories ?? []) {
    for (const shelf of category.subcategories ?? []) {
      for (const item of shelf.items ?? []) {
        if (isTombstone(item)) continue;
        const slug =
          item.kind === 'map-only' ? item.id : item.permalink?.split('/').pop();
        if (!slug) continue;
        const url =
          item.kind === 'map-only'
            ? item.homepage || null
            : hubSource(docsRoot, item.permalink);
        const identity = url ? identityOf(url) : null;
        liveItems.set(slug, {
          slug,
          kind: item.kind,
          pillar: category.key,
          identity,
          permalink: item.permalink ? stripTrailingSlash(item.permalink) : null,
        });
        if (identity) {
          if (!identityIndex.has(identity)) identityIndex.set(identity, []);
          identityIndex.get(identity).push(slug);
        }
      }
    }
  }
  return {liveItems, identityIndex};
}

function resolveOverride(token, liveItems, identityIndex) {
  if (liveItems.has(token)) return [token];
  const byIdentity = identityIndex.get(token);
  if (byIdentity && byIdentity.length > 0) return byIdentity;
  throw new Error(
    `entity-gather: '${token}' matches no live landscape row (registry gate should have caught this)`,
  );
}

function membersOf(entity, liveItems, identityIndex, brandIndex) {
  const members = new Set();
  for (const brand of entity.brandGroups ?? []) {
    for (const slug of brandIndex.get(brand) || []) {
      if (liveItems.has(slug)) members.add(slug);
    }
  }
  for (const key of entity.keys ?? []) {
    for (const slug of identityIndex.get(key) || []) members.add(slug);
  }
  for (const token of entity.alsoIncludes ?? []) {
    for (const slug of resolveOverride(token, liveItems, identityIndex)) {
      members.add(slug);
    }
  }
  for (const token of entity.excludes ?? []) {
    for (const slug of resolveOverride(token, liveItems, identityIndex)) {
      members.delete(slug);
    }
  }
  return members;
}

// The same reviewed identity and brand membership as /made-by, without
// gathering its full evidence payload. Discovery needs identities, not a
// second copy of the catalogue or a hostname-based ownership guess.
function discoveryEntities(siteDir, joinedLandscape) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(siteDir, 'data', file), 'utf8'));
  const {liveItems, identityIndex} = loadLiveCatalogue(read('landscape.json'), path.join(siteDir, 'docs'));
  const byPermalink = new Map((joinedLandscape.categories ?? []).flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items.flatMap((item) => (item.onSite ?? []).map((page) => [page.permalink, item.id])))));
  const idFor = (slug) => {
    const item = liveItems.get(slug);
    if (!item) return undefined;
    if (item.kind === 'map-only') return slug;
    const id = byPermalink.get(item.permalink);
    if (!id) throw new Error(`entity-gather: ${item.permalink} has no canonical joined id`);
    return id;
  };
  const brandIndex = new Map();
  for (const group of read('logo-brand-aliases.json').groups ?? []) {
    if (!group?.brand || !Array.isArray(group.items)) continue;
    brandIndex.set(group.brand, [...(brandIndex.get(group.brand) ?? []), ...group.items]);
  }
  return read('entities.json').entities.map((entity) => ({
    slug: entity.slug, name: entity.name, ...(entity.maker ? {maker: entity.maker} : {}),
    members: [...membersOf(entity, liveItems, identityIndex, brandIndex)].map(idFor),
    start: idFor(entity.startHere?.slug),
  }));
}

function identityKeySet(entity) {
  const keys = new Set(entity.keys ?? []);
  for (const token of entity.alsoIncludes ?? []) {
    if (isIdentityToken(token)) keys.add(token);
  }
  return keys;
}

function oldestCheck(items) {
  const dates = items
    .map((item) => item.lastChecked)
    .filter((value) => DATE.test(value ?? ''));
  if (dates.length === 0) return null;
  return dates.reduce((min, value) => (value < min ? value : min));
}

// Compact because this line repeats on every row of /made-by, and the label
// "Oldest source check in this set:" was 32 of its characters — printed 16
// times on one page while only the date differed. The date itself stays: it is
// how a reader sees how stale the worst row in the set is. "Listings" and
// "learning resources" are the words the page's own lede and the maps use for
// a mixed set (it said "29 entries across tools, resources and opportunities"
// until 2026-10-17).
function identityLine(entryCount, oldest) {
  const head = `${entryCount} listings across tools, learning resources and opportunities`;
  if (!oldest) return `${head}.`;
  return `${head} · oldest source check ${oldest}`;
}

function costCounts(items) {
  const counts = new Map();
  for (const item of items) {
    const key = item.cost || 'unknown';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const keys = [
    ...COST_ORDER.filter((key) => counts.has(key)),
    ...[...counts.keys()].filter((key) => !COST_ORDER.includes(key)).sort(),
  ];
  return keys.map((key) => ({key, count: counts.get(key)}));
}

function officialRows(items) {
  const rows = [];
  for (const item of items) {
    const seen = new Set();
    const links = [];
    const add = (kind, url) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      links.push({kind, url});
    };
    add('official', item.officialUrl);
    add('primary', item.primarySourceUrl);
    for (const [kind, url] of Object.entries(item.links || {})) {
      add(kind, url);
    }
    if (links.length === 0) continue;
    rows.push({id: item.id, name: item.name, links});
  }
  return rows;
}

function accessRows(items) {
  const rows = [];
  for (const item of items) {
    const facts = Array.isArray(item.facts)
      ? item.facts.filter(
          (fact) =>
            fact &&
            (fact.kind === 'region' ||
              fact.kind === 'application' ||
              fact.kind === 'deadline' ||
              fact.kind === 'eligibility') &&
            fact.value &&
            fact.url &&
            DATE.test(fact.checked ?? ''),
        )
      : [];
    const access = item.access;
    if (facts.length === 0 && !access) continue;
    if (
      facts.length === 0 &&
      access &&
      !access.region &&
      !access.account &&
      !access.deadline
    ) {
      continue;
    }
    const row = {
      id: item.id,
      name: item.name,
      facts,
    };
    if (item.onSite?.[0]?.permalink) {
      row.permalink = item.onSite[0].permalink;
    }
    if (DATE.test(item.lastChecked ?? '')) {
      row.lastChecked = item.lastChecked;
    }
    if (facts.length === 0 && access) {
      row.access = {
        region: access.region || null,
        account: access.account || null,
        deadline: access.deadline || null,
      };
      if (item.accessEvidenceUrl) {
        row.accessEvidenceUrl = item.accessEvidenceUrl;
      }
    }
    rows.push(row);
  }
  return rows;
}

function shelvesFor(joinedLandscape, memberIds) {
  const shelves = [];
  const found = new Set();
  for (const category of joinedLandscape.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      const items = (sub.items ?? []).filter((item) => memberIds.has(item.id));
      if (items.length === 0) continue;
      for (const item of items) found.add(item.id);
      shelves.push({
        key: sub.key,
        label: sub.label,
        categoryKey: category.key,
        categoryLabel: category.label,
        group: sub.group,
        items,
      });
    }
  }
  const missing = [...memberIds].filter((id) => !found.has(id));
  if (missing.length > 0) {
    throw new Error(
      `entity-gather: joined landscape is missing member(s): ${missing.join(', ')}`,
    );
  }
  // Walk order is already Tools → Resources → Opportunities, then each
  // pillar's own shelf order. Do not re-sort shelves alphabetically.
  return shelves;
}

function comparePermalink(a, b) {
  return a.localeCompare(b, 'en');
}

// `facts` is materials-index's landscape-facts.json (row id → facts), where a
// map-only row's eligibility words live; without it a row says who can apply
// from its access record alone.
function buildEntityPages({
  siteDir,
  joinedLandscape,
  sectionPageForShelf,
  facts = null,
}) {
  const docsRoot = path.join(siteDir, 'docs');
  runSelfTests(docsRoot);

  const landscape = JSON.parse(
    fs.readFileSync(path.join(siteDir, 'data', 'landscape.json'), 'utf8'),
  );
  const rowHref = rowHrefFor(joinedLandscape, sectionPageForShelf);
  const updated = dataUpdated({siteDir, raw: landscape, joinedLandscape});
  const aliasData = JSON.parse(
    fs.readFileSync(path.join(siteDir, 'data', 'logo-brand-aliases.json'), 'utf8'),
  );
  const registry = JSON.parse(
    fs.readFileSync(path.join(siteDir, 'data', 'entities.json'), 'utf8'),
  );

  const {liveItems, identityIndex} = loadLiveCatalogue(landscape, docsRoot);
  const brandIndex = new Map();
  for (const group of aliasData.groups ?? []) {
    if (!group?.brand || !Array.isArray(group.items)) continue;
    if (!brandIndex.has(group.brand)) brandIndex.set(group.brand, []);
    brandIndex.get(group.brand).push(...group.items);
  }

  const shelfIndexPermalinks = new Set(Object.values(sectionPageForShelf || {}));

  const pages = walkMarkdownFiles(docsRoot)
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((rel) => {
      const file = path.join(docsRoot, rel);
      const source = fs.readFileSync(file, 'utf8');
      const permalink = permalinkFromDocRel(rel);
      const isDocsIndex = /^index\.mdx?$/.test(rel.split(/[\\/]/).pop() ?? '');
      return {
        file,
        rel,
        permalink,
        title: readTitle(source, path.basename(rel).replace(/\.mdx?$/, '')),
        source,
        // Shelf-hosting pages plus every docs index: the latter are choosers
        // and generated comparison tables, not teaching pages.
        isShelfIndex: shelfIndexPermalinks.has(permalink) || isDocsIndex,
      };
    });

  const entities = [];
  const backlogEntities = [];

  for (const entity of registry.entities ?? []) {
    const members = membersOf(entity, liveItems, identityIndex, brandIndex);
    if (members.size === 0) {
      throw new Error(`entity-gather: ${entity.slug} resolved to zero members`);
    }
    const hubPermalinks = new Set();
    const hubNames = [];
    for (const slug of members) {
      const item = liveItems.get(slug);
      if (item?.kind === 'hub' && item.permalink) {
        hubPermalinks.add(item.permalink);
      }
    }

    const keySet = identityKeySet(entity);
    const s1 = new Map();
    const s2 = new Map();

    for (const page of pages) {
      for (const link of extractMarkdownLinks(page.source)) {
        const resolved = resolveLinkTarget(page.file, link.target, docsRoot);
        if (
          resolved.kind === 'internal' &&
          hubPermalinks.has(resolved.permalink) &&
          resolved.permalink !== page.permalink
        ) {
          s1.set(page.permalink, page);
          break;
        }
      }
      for (const url of extractUrls(page.source)) {
        const identity = identityOf(url);
        if (identity && keySet.has(identity)) {
          s2.set(page.permalink, page);
          break;
        }
      }
    }

    const gathered = new Map();
    for (const [permalink, page] of s1) gathered.set(permalink, page);
    for (const [permalink, page] of s2) gathered.set(permalink, page);

    const teaching = [];
    for (const page of gathered.values()) {
      if (hubPermalinks.has(page.permalink) || page.isShelfIndex) continue;
      const signals = [];
      if (s1.has(page.permalink)) signals.push('links-to-this-entry');
      if (s2.has(page.permalink)) signals.push('cites-official-site');
      teaching.push({
        permalink: page.permalink,
        title: page.title,
        signals,
      });
    }
    teaching.sort((a, b) => comparePermalink(a.permalink, b.permalink));

    const comparisons = [];
    for (const page of pages) {
      if (!page.isShelfIndex) continue;
      let hit = false;
      for (const table of extractMarkdownTables(page.source)) {
        for (const link of extractMarkdownLinks(`---\n---\n${table}`)) {
          const resolved = resolveLinkTarget(page.file, link.target, docsRoot);
          if (
            resolved.kind === 'internal' &&
            hubPermalinks.has(resolved.permalink)
          ) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
      if (hit) {
        comparisons.push({permalink: page.permalink, title: page.title});
      }
    }
    comparisons.sort((a, b) => comparePermalink(a.permalink, b.permalink));

    const shelves = shelvesFor(joinedLandscape, members);
    const items = shelves.flatMap((shelf) => shelf.items);
    const oldest = oldestCheck(items);

    for (const item of items) {
      if (!item.external && item.name) hubNames.push(item.name);
    }

    const nameTokens = [...new Set([entity.name, ...hubNames])].filter(
      (token) => typeof token === 'string' && token.trim().length >= 3,
    );
    const named = [];
    for (const page of pages) {
      const hits = [];
      for (const token of nameTokens) {
        const re = new RegExp(`\\b${escapeRegExp(token)}\\b`);
        if (re.test(page.source)) hits.push(token);
      }
      if (hits.length > 0) {
        named.push({
          permalink: page.permalink,
          title: page.title,
          nameHits: hits,
        });
      }
    }
    const backlog = named
      .filter((row) => !gathered.has(row.permalink))
      .sort((a, b) => comparePermalink(a.permalink, b.permalink));

    const startHere = entity.startHere
      ? (() => {
          const item = items.find((row) => row.id === entity.startHere.slug);
          if (!item) {
            throw new Error(
              `entity-gather: ${entity.slug} startHere.slug '${entity.startHere.slug}' is not in the joined payload`,
            );
          }
          const permalink = item.onSite?.[0]?.permalink;
          if (!permalink) {
            throw new Error(
              `entity-gather: ${entity.slug} startHere.slug '${entity.startHere.slug}' has no hub permalink`,
            );
          }
          return {
            slug: entity.startHere.slug,
            permalink,
            title: item.name,
            caveat: entity.startHere.caveat,
          };
        })()
      : null;

    // The page leads with these; the rows themselves (`shelves`) stay here,
    // so the module ships only what the page prints. The teaching list goes
    // in so Learn names a page of ours once, not again among others' pages.
    const sections = entitySections({
      shelves,
      memberIds: members,
      joinedLandscape,
      rowHref,
      updated,
      facts,
      startId: startHere?.slug ?? null,
      teachingHrefs: teaching.map((page) => page.permalink),
    });

    const site = officialSite(entity);
    entities.push({
      slug: entity.slug,
      name: entity.name,
      ...(site ? {site} : {}),
      maker: entity.maker || undefined,
      summary: entity.summary || undefined,
      startHere: startHere || undefined,
      identityLine: identityLine(items.length, oldest),
      entryCount: items.length,
      hubCount: hubPermalinks.size,
      oldestCheck: oldest,
      ...sections,
      costCounts: costCounts(items),
      accessRows: accessRows(items),
      teaching,
      comparisons,
      officialRows: officialRows(items),
      _stats: {
        s1: s1.size,
        s2: s2.size,
        gathered: gathered.size,
        teaching: teaching.length,
        comparisons: comparisons.length,
        named: named.length,
        backlog: backlog.length,
      },
    });

    backlogEntities.push({
      slug: entity.slug,
      name: entity.name,
      namedCount: named.length,
      gatheredCount: gathered.size,
      backlogCount: backlog.length,
      backlog,
    });
  }

  const index = {
    entities: entities.map((entity) => ({
      slug: entity.slug,
      name: entity.name,
      path: `/made-by/${entity.slug}`,
      identityLine: entity.identityLine,
    })),
  };

  const backlog = {
    comment:
      'Docs that name an entity (organisation name or a hub-authored member title) but are gathered by neither a resolved internal link (S1) nor an official-site URL identity (S2). Not rendered. Linking backlog for the maintainer.',
    matchPolicy: 'name-in-prose-not-a-rendered-signal',
    entities: backlogEntities,
  };

  return {entities, index, backlog};
}

/**
 * The organization's own site, for the "openai.com" link in its page header
 * (2026-11-11): from the registry's own keys (data/entities.json), the host
 * whose first label is the organization's name — "openai.com" for OpenAI,
 * "aws.amazon.com" for Amazon and AWS, "huggingface.co" for Hugging Face —
 * preferring a .com, then the name's first word ("anthropic.com" before
 * "claude.com"), then the shorter host. None when no key names it: the
 * header then has no site link rather than a guess (GitLab's keys name
 * gitlab.com only through a path, which still counts).
 */
function officialSite(entity) {
  const words = new Set([
    ...entity.slug.split('-'), entity.slug.replace(/-/g, ''),
    ...String(entity.name).toLowerCase().split(/[^a-z0-9]+/), String(entity.name).toLowerCase().replace(/[^a-z0-9]/g, ''),
  ].filter((word) => word.length > 1 && word !== 'and'));
  const hosts = [...new Set((entity.keys ?? []).map((key) => String(key).split('/')[0].toLowerCase()))]
    .filter((host) => /^[a-z0-9.-]+\.[a-z]+$/.test(host) && words.has(host.split('.')[0]));
  const first = String(entity.name).toLowerCase().split(/[^a-z0-9]+/)[0];
  hosts.sort((a, b) => Number(b.endsWith('.com')) - Number(a.endsWith('.com')) || Number(b.split('.')[0] === first) - Number(a.split('.')[0] === first) || a.split('.').length - b.split('.').length || a.length - b.length || a.localeCompare(b));
  return hosts.length ? `https://${hosts[0]}` : null;
}

module.exports = {
  officialSite,
  identityOf,
  resolveLinkTarget,
  extractMarkdownLinks,
  buildEntityPages,
  discoveryEntities,
};
