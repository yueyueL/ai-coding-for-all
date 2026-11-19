// Gating checks for data/entities.json — the hand-written register of
// promotion-gated tool / product / institution clusters.
//
// The generator that will emit one page per entity is a later task. This
// gate ships first so a stale, dangling, or silently emptied row fails
// before any page is built. It does not merely parse the file.
//
// Membership of an entity is:
//   brandGroups slugs
//   ∪ catalogue rows whose identityOf(url) is in keys
//   ∪ alsoIncludes (a live slug, or an identityOf() key matching live rows)
//   − excludes
//
// URL for identityOf is map-only `homepage`, or the hub doc's `source:`
// front matter. identityOf / MULTI_TENANT_HOSTS come from
// plugins/lib/url-identity.js, the same module scripts/validate-landscape.mjs
// and plugins/lib/entity-gather.js import — a check that compares two derived
// views is only as good as the proof that both views are derived the same
// way. Until 2026-09-18 that proof was three hand-copied function bodies and
// a comment saying they were character-identical; now it is one import.
//
//   node scripts/validate-entities.mjs
//   node scripts/validate-entities.mjs --verbose

import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const {MULTI_TENANT_HOSTS, identityOf} = require('../plugins/lib/url-identity.js');

const projectRoot = process.cwd();
const docsRoot = path.join(projectRoot, 'docs');
const landscapeFile = path.join(projectRoot, 'data', 'landscape.json');
const aliasFile = path.join(projectRoot, 'data', 'logo-brand-aliases.json');
const entitiesFile = path.join(projectRoot, 'data', 'entities.json');
const verbose = process.argv.includes('--verbose');

const errors = [];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ENTITY_FIELDS = new Set([
  'slug',
  'name',
  // Optional: the maker's own name where the page title names more than the
  // maker ("Anthropic and Claude"), for "Made by …" on entry pages and cards.
  'maker',
  'keys',
  'brandGroups',
  'alsoIncludes',
  'excludes',
  'summary',
  'startHere',
  'checked',
]);
const START_HERE_FIELDS = new Set(['slug', 'caveat']);
const FILE_FIELDS = new Set(['comment', 'checked', 'entities']);
const LANDSCAPE_PILLARS = new Set(['tools', 'resources', 'opportunities']);

const PLATFORM_DENIED_HOSTS = new Set([
  'github.io',
  'youtube.com',
  'arxiv.org',
  'coursera.org',
  'manning.com',
  'readthedocs.io',
  'doi.org',
  'medium.com',
  'substack.com',
  'linkedin.com',
  'europa.eu',
  'udemy.com',
  'edx.org',
]);

function baseHost(identity) {
  return identity.split('/')[0];
}

function isPlatformDenied(identity) {
  if (!identity) return false;
  const host = baseHost(identity);
  if (PLATFORM_DENIED_HOSTS.has(host)) return true;
  if (host.endsWith('.github.io')) return true;
  if (host.endsWith('.substack.com')) return true;
  if (host.endsWith('.readthedocs.io')) return true;
  return false;
}

function isWellFormedIdentity(key) {
  if (typeof key !== 'string' || key.length === 0) return false;
  if (key !== key.toLowerCase()) return false;
  if (/[\s:]/.test(key) || key.includes('://')) return false;
  const slash = key.indexOf('/');
  if (slash === -1) {
    return identityOf(`https://${key}/`) === key;
  }
  const host = key.slice(0, slash);
  const rest = key.slice(slash + 1);
  if (!MULTI_TENANT_HOSTS.has(host) || !rest || rest.includes('/')) return false;
  return identityOf(`https://${host}/${rest}`) === key;
}

function frontmatter(sourceText) {
  const match = sourceText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!match) {
    return out;
  }
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z_]+):\s*(.+)\s*$/);
    if (kv) {
      out[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return out;
}

function hubSource(permalink) {
  if (typeof permalink !== 'string' || !permalink.startsWith('/docs/')) return null;
  const rel = permalink.slice('/docs/'.length);
  for (const ext of ['.md', '.mdx']) {
    const file = path.join(docsRoot, `${rel}${ext}`);
    if (fs.existsSync(file)) {
      return frontmatter(fs.readFileSync(file, 'utf8')).source || null;
    }
  }
  return null;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.error(`${path.relative(projectRoot, file)}: unreadable — ${error.message}`);
    process.exit(1);
  }
}

function stringArray(value, where) {
  if (!Array.isArray(value)) {
    errors.push(`${where} must be an array`);
    return [];
  }
  const out = [];
  const seen = new Set();
  for (const [index, entry] of value.entries()) {
    if (typeof entry !== 'string' || entry.trim() === '') {
      errors.push(`${where}[${index}] must be a non-empty string`);
      continue;
    }
    if (seen.has(entry)) {
      errors.push(`${where} repeats '${entry}'`);
    }
    seen.add(entry);
    out.push(entry);
  }
  return out;
}

const landscape = readJson(landscapeFile);
const aliasData = readJson(aliasFile);
const registry = readJson(entitiesFile);

for (const key of Object.keys(registry)) {
  if (!FILE_FIELDS.has(key)) {
    errors.push(`data/entities.json: unknown field '${key}'`);
  }
}
if (typeof registry.comment !== 'string' || registry.comment.trim() === '') {
  errors.push('data/entities.json: comment must be a non-empty string');
}
if (!DATE.test(registry.checked ?? '')) {
  errors.push('data/entities.json: checked must be YYYY-MM-DD');
}
if (!Array.isArray(registry.entities) || registry.entities.length === 0) {
  errors.push('data/entities.json: entities must be a non-empty array');
}

const liveItems = new Map();
const identityIndex = new Map();
for (const category of landscape.categories ?? []) {
  for (const shelf of category.subcategories ?? []) {
    for (const item of shelf.items ?? []) {
      if (item.status === 'retired') continue;
      const slug = item.kind === 'map-only'
        ? item.id
        : item.permalink?.split('/').pop();
      if (!slug) continue;
      const url = item.kind === 'map-only'
        ? item.homepage || null
        : hubSource(item.permalink);
      const identity = url ? identityOf(url) : null;
      const record = {
        slug,
        kind: item.kind,
        pillar: category.key,
        identity,
      };
      if (liveItems.has(slug)) {
        errors.push(`catalogue: duplicate live slug '${slug}'`);
      }
      liveItems.set(slug, record);
      if (identity) {
        if (!identityIndex.has(identity)) identityIndex.set(identity, []);
        identityIndex.get(identity).push(slug);
      }
    }
  }
}

const brandIndex = new Map();
for (const group of aliasData.groups ?? []) {
  if (!group?.brand || !Array.isArray(group.items)) continue;
  if (!brandIndex.has(group.brand)) brandIndex.set(group.brand, []);
  brandIndex.get(group.brand).push(...group.items);
}

function resolveOverride(token, where) {
  if (liveItems.has(token)) return [token];
  const byIdentity = identityIndex.get(token);
  if (byIdentity && byIdentity.length > 0) return byIdentity;
  errors.push(`${where}: '${token}' matches no live landscape row`);
  return [];
}

const claimedBy = new Map();
const summaries = [];
const entitySlugs = new Set();

for (const [index, entity] of (registry.entities ?? []).entries()) {
  const where = `entities[${index}]`;
  if (!entity || typeof entity !== 'object' || Array.isArray(entity)) {
    errors.push(`${where} must be an object`);
    continue;
  }
  for (const key of Object.keys(entity)) {
    if (!ENTITY_FIELDS.has(key)) {
      errors.push(`${where}: unknown field '${key}'`);
    }
  }
  if (typeof entity.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entity.slug)) {
    errors.push(`${where}: slug must be kebab-case`);
  } else if (entitySlugs.has(entity.slug)) {
    errors.push(`${where}: duplicate entity slug '${entity.slug}'`);
  } else {
    entitySlugs.add(entity.slug);
  }
  const label = entity.slug || where;
  if (typeof entity.name !== 'string' || entity.name.trim() === '') {
    errors.push(`entities: ${label}: name must be a non-empty string`);
  }
  if (entity.maker !== undefined && (typeof entity.maker !== 'string' || entity.maker.trim() === '')) {
    errors.push(`entities: ${label}: maker must be a non-empty string when present`);
  }
  if (!DATE.test(entity.checked ?? '')) {
    errors.push(`entities: ${label}: checked must be YYYY-MM-DD`);
  }
  if (typeof entity.summary !== 'string' || entity.summary.trim() === '') {
    errors.push(`entities: ${label}: summary must be a non-empty string`);
  }

  const keys = stringArray(entity.keys, `entities: ${label}: keys`);
  const brandGroups = stringArray(entity.brandGroups, `entities: ${label}: brandGroups`);
  const alsoIncludes = stringArray(entity.alsoIncludes ?? [], `entities: ${label}: alsoIncludes`);
  const excludes = stringArray(entity.excludes ?? [], `entities: ${label}: excludes`);

  if (keys.length === 0 && !errors.some((e) => e.startsWith(`entities: ${label}: keys`))) {
    errors.push(`entities: ${label}: keys must contain at least one identityOf() output`);
  }

  const members = new Set();
  for (const brand of brandGroups) {
    if (!brandIndex.has(brand)) {
      errors.push(`entities: ${label}: brandGroups name '${brand}' is not in data/logo-brand-aliases.json`);
      continue;
    }
    for (const slug of brandIndex.get(brand)) {
      if (liveItems.has(slug)) members.add(slug);
    }
  }

  for (const key of keys) {
    const keyWhere = `entities: ${label}: keys entry '${key}'`;
    if (!isWellFormedIdentity(key)) {
      errors.push(`${keyWhere} is not a well-formed identityOf() output`);
      continue;
    }
    if (isPlatformDenied(key)) {
      errors.push(`${keyWhere} is a platform-deny host`);
      continue;
    }
    const matches = identityIndex.get(key) || [];
    if (matches.length === 0) {
      errors.push(`${keyWhere} matches no live catalogue row`);
      continue;
    }
    for (const slug of matches) members.add(slug);
  }

  for (const token of alsoIncludes) {
    const resolved = resolveOverride(token, `entities: ${label}: alsoIncludes`);
    const novel = resolved.filter((slug) => !members.has(slug));
    if (resolved.length > 0 && novel.length === 0) {
      errors.push(
        `entities: ${label}: alsoIncludes '${token}' is already in this entity via brandGroups/keys — it is not a hand merge`,
      );
    }
    for (const slug of novel) members.add(slug);
  }

  for (const token of excludes) {
    const resolved = resolveOverride(token, `entities: ${label}: excludes`);
    for (const slug of resolved) {
      if (!members.has(slug)) {
        errors.push(`entities: ${label}: excludes '${token}' is not a member of this entity`);
        continue;
      }
      members.delete(slug);
    }
  }

  const startHere = entity.startHere;
  if (!startHere || typeof startHere !== 'object' || Array.isArray(startHere)) {
    errors.push(`entities: ${label}: startHere must be an object with slug and caveat`);
  } else {
    for (const key of Object.keys(startHere)) {
      if (!START_HERE_FIELDS.has(key)) {
        errors.push(`entities: ${label}: startHere unknown field '${key}'`);
      }
    }
    if (typeof startHere.slug !== 'string' || startHere.slug.trim() === '') {
      errors.push(`entities: ${label}: startHere.slug must be a non-empty string`);
    } else if (!members.has(startHere.slug)) {
      errors.push(`entities: ${label}: startHere.slug '${startHere.slug}' is not a member of this entity`);
    } else if (liveItems.get(startHere.slug)?.kind !== 'hub') {
      errors.push(`entities: ${label}: startHere.slug '${startHere.slug}' is not a hub-authored entry page`);
    }
    if (typeof startHere.caveat !== 'string' || startHere.caveat.trim() === '') {
      errors.push(`entities: ${label}: startHere.caveat must be a non-empty string`);
    }
  }

  const pillars = new Set();
  let hubPages = 0;
  for (const slug of members) {
    const item = liveItems.get(slug);
    if (!item) continue;
    pillars.add(item.pillar);
    if (item.kind === 'hub') hubPages += 1;
    if (claimedBy.has(slug)) {
      errors.push(
        `entities: slug '${slug}' is claimed by ${claimedBy.get(slug)} and ${label}`,
      );
    } else {
      claimedBy.set(slug, label);
    }
  }

  const missingPillars = [...LANDSCAPE_PILLARS].filter((pillar) => !pillars.has(pillar));
  if (missingPillars.length > 0 || hubPages < 1) {
    errors.push(
      `entities: ${label}: promotion gate failed — pillars [${[...pillars].join(', ')}] hubPages=${hubPages}`
        + (missingPillars.length > 0 ? ` missing [${missingPillars.join(', ')}]` : '')
        + (hubPages < 1 ? ' (needs >=1 hub-authored entry page)' : ''),
    );
  }

  summaries.push({
    slug: label,
    name: entity.name,
    items: members.size,
    hubPages,
    pillars: [...pillars],
    members: [...members].sort(),
  });
}

if (verbose) {
  for (const row of summaries) {
    console.log(`${row.slug}: ${row.items} items / ${row.hubPages} hub pages / pillars=${row.pillars.join(',')}`);
    for (const slug of row.members) {
      const item = liveItems.get(slug);
      console.log(`  ${item.kind.padEnd(8)} ${item.pillar.padEnd(14)} ${slug}  id=${item.identity ?? ''}`);
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const itemTotal = summaries.reduce((n, row) => n + row.items, 0);
const hubTotal = summaries.reduce((n, row) => n + row.hubPages, 0);
const parts = summaries.map((row) => `${row.slug} ${row.items}/${row.hubPages}`);
console.log(
  `Entity registry: ${summaries.length} entities, ${itemTotal} items, ${hubTotal} hub pages (${parts.join('; ')}).`,
);
