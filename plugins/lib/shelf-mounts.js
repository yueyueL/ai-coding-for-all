// Which shelves a docs page RENDERS — written once, for the build and the gate.
//
// plugins/materials-index.js resolves every shelf to the section page that
// mounts it (shelf-section-pages.json): that page is the rows' evidence page,
// their #shelf-entry-<id> address and their /learning permalink. A shelf that
// no page mounts loses all three, and until 2026-09-24 only the post-build
// check (scripts/validate-build.mjs) noticed. scripts/validate-landscape.mjs
// now asks the same question BEFORE the build, and it has to ask it with the
// build's own rule, or the two gates could disagree about one page. So the
// rule lives here, CommonJS like the rest of plugins/lib.
//
// THE RULE. A page earns a shelf by rendering it, not by mentioning it: an
// import of shelf-<key>.json counts only when its binding reaches a
// <ShelfLandscape … /> element. A landing page that imports eleven shelves to
// print their sizes in a chooser mounts none of them (it once claimed all
// eleven, and /landscape deep-linked 219 entries to a page that listed none).
// An element that seeds `initialTopic` mounts the shelf SCOPED: an entry
// outside that topic is filtered away after hydration, so such a page is a
// home only when no page mounts the shelf whole.

const IMPORT_SHELF = /import\s+([A-Za-z_$][\w$]*)\s+from\s+['"][^'"]*shelf-([a-z0-9-]+)\.json['"]/g;
const SHELF_ELEMENT = /<ShelfLandscape\b[\s\S]*?\/>/g;

/**
 * The shelves one page's source renders: `rendered` (every shelf key a
 * <ShelfLandscape> element receives) and `scoped` (the subset that some
 * element seeds with `initialTopic`).
 */
function shelfMountsIn(source) {
  const shelfForBinding = new Map();
  for (const match of source.matchAll(IMPORT_SHELF)) {
    shelfForBinding.set(match[1], match[2]);
  }
  const rendered = new Set();
  const scoped = new Set();
  for (const element of source.matchAll(SHELF_ELEMENT)) {
    const seedsTopic = /\binitialTopic\s*=/.test(element[0]);
    for (const [binding, shelfKey] of shelfForBinding) {
      if (new RegExp(`\\b${binding}\\b`).test(element[0])) {
        rendered.add(shelfKey);
        if (seedsTopic) scoped.add(shelfKey);
      }
    }
  }
  return {rendered, scoped};
}

/**
 * The same rule, per element: the shelf keys each <ShelfLandscape> element
 * of one page's source receives, in source order ([[keys], …]). One element
 * opens on the intent axis when any shelf it renders declares intents, and
 * then gives every other shelf it renders a heading per track — which the
 * /explore model needs to know to link a track's own group
 * (plugins/lib/explore-model.js, trackGroupAnchored).
 */
function shelfElementsIn(source) {
  const shelfForBinding = new Map();
  for (const match of source.matchAll(IMPORT_SHELF)) {
    shelfForBinding.set(match[1], match[2]);
  }
  const out = [];
  for (const element of source.matchAll(SHELF_ELEMENT)) {
    const keys = [];
    for (const [binding, shelfKey] of shelfForBinding) {
      if (new RegExp(`\\b${binding}\\b`).test(element[0]) && !keys.includes(shelfKey)) keys.push(shelfKey);
    }
    out.push(keys);
  }
  return out;
}

module.exports = {shelfMountsIn, shelfElementsIn};
