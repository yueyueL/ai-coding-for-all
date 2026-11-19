// Conservative provenance for Learning's "official" question constraint.
// Reuse exact, human-reviewed entity URL identities. A company category,
// product-specific track, shared hosting domain or logo is not ownership.
const {identityOf} = require('./url-identity');
const FIRST_PARTY_PUBLISHERS = new Set(['product-company', 'open-project', 'nonprofit', 'government', 'university']);

function officialLearningIds(landscape, entities) {
  const ownersByIdentity = new Map();
  const excludedByOwner = new Map();
  for (const entity of entities ?? []) {
    excludedByOwner.set(entity.slug, new Set(entity.excludes ?? []));
    for (const identity of entity.keys ?? []) {
      if (!ownersByIdentity.has(identity)) ownersByIdentity.set(identity, new Set());
      ownersByIdentity.get(identity).add(entity.slug);
    }
  }
  const owners = item => {
    const url = item?.officialUrl || item?.primarySourceUrl;
    if (!url) return new Set();
    const identity = identityOf(url);
    const tokens = [item.id, identity,
      ...(item.onSite ?? []).map(page => String(page.permalink ?? '').replace(/\/$/, '').split('/').pop())];
    return new Set([...(ownersByIdentity.get(identity) ?? [])].filter(owner =>
      !tokens.some(token => excludedByOwner.get(owner)?.has(token))));
  };
  const tools = new Map((landscape.categories ?? [])
    .filter(category => category.key === 'tools')
    .flatMap(category => category.subcategories.flatMap(shelf => shelf.items.map(item => [item.id, item]))));
  const official = new Set();
  for (const category of landscape.categories ?? []) {
    if (category.key !== 'resources') continue;
    for (const shelf of category.subcategories ?? []) {
      for (const item of shelf.items ?? []) {
        if (!item.aboutRows?.length) continue;
        // An owned community/forum host can publish third-party posts. The
        // recorded publisher category must also establish an institution,
        // project or product maker, not an individual, content publisher or
        // unknown author. This is necessary alongside exact ownership.
        if (!FIRST_PARTY_PUBLISHERS.has(item.madeBy)) continue;
        let common = owners(item);
        for (const about of item.aboutRows) {
          const subjectOwners = owners(tools.get(about.id));
          common = new Set([...common].filter(owner => subjectOwners.has(owner)));
        }
        if (common.size) official.add(item.id);
      }
    }
  }
  return official;
}

module.exports = {officialLearningIds};
