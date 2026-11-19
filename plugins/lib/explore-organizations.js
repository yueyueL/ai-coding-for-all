// Explore's organizations: the reviewed /made-by entities, plus what Explore
// needs that they do not carry, from design/explore/explore-organizations.yml.
//
// For an entity in data/entities.json the registry adds only an official link
// and a one-sentence description (the entity's own `summary` describes what
// this site lists, not what the organization is). It never changes membership:
// that is /made-by's reviewed data.
//
// An organization with no entity (Meta on 2026-10-22: its 12 rows fail the
// /made-by promotion gate, which needs all three pillars and a hub page) can
// be declared in the registry with its own reviewed member list. It gets an
// Explore node but no /made-by page, so its node links to its official site.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const FILE = path.join('design', 'explore', 'explore-organizations.yml');

function readRegistry(siteDir) {
  const file = path.join(siteDir, FILE);
  if (!fs.existsSync(file)) return [];
  const data = yaml.load(fs.readFileSync(file, 'utf8')) ?? {};
  const list = data.organizations ?? [];
  if (!Array.isArray(list)) throw new Error(`${FILE}: organizations must be a list`);
  const seen = new Set();
  for (const [index, org] of list.entries()) {
    if (!org?.slug || typeof org.slug !== 'string') throw new Error(`${FILE}: organizations[${index}] needs a slug`);
    if (seen.has(org.slug)) throw new Error(`${FILE}: ${org.slug} appears twice`);
    seen.add(org.slug);
    if (org.official && !/^https:\/\//.test(org.official)) throw new Error(`${FILE}: ${org.slug} official must be an https URL`);
    if (org.what && org.what.length > 220) throw new Error(`${FILE}: ${org.slug} what must be one sentence under 220 characters`);
  }
  return list;
}

/**
 * @param entities discoveryEntities(): [{slug, name, members, start}].
 * @param liveIds  ids of live catalogue rows, to check registry members.
 */
function withExploreOrganizations(siteDir, entities, liveIds = null) {
  const registry = readRegistry(siteDir);
  const bySlug = new Map(registry.map((org) => [org.slug, org]));
  const claimed = new Set(entities.flatMap((entity) => entity.members));
  const merged = entities.map((entity) => {
    const extra = bySlug.get(entity.slug);
    return extra ? {...entity, ...(extra.official ? {officialUrl: extra.official} : {}), ...(extra.what ? {what: extra.what} : {})} : entity;
  });
  for (const org of registry) {
    if (entities.some((entity) => entity.slug === org.slug)) continue;
    if (!org.name || !org.official || !org.what || !Array.isArray(org.members) || !org.members.length) {
      throw new Error(`${FILE}: ${org.slug} has no /made-by entity, so it needs name, official, what and members`);
    }
    for (const member of org.members) {
      if (claimed.has(member)) throw new Error(`${FILE}: ${org.slug} lists ${member}, which already belongs to a /made-by organization`);
      if (liveIds && !liveIds.has(member)) throw new Error(`${FILE}: ${org.slug} lists ${member}, which is not a live catalogue row`);
      claimed.add(member);
    }
    merged.push({slug: org.slug, name: org.name, members: [...org.members], start: org.start ?? org.members[0],
      officialUrl: org.official, what: org.what, hubPage: false, href: org.official});
  }
  return merged;
}

module.exports = {withExploreOrganizations, readRegistry};
