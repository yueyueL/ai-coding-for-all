// doc-page-links.json: every docs page, what kind of page it is, and every
// catalogue row it LINKS — uncapped, by the build's own link rules.
//
// plugins/materials-index.js already resolves which rows each docs page links
// (resolveDocPageLinks in ./relationships.js, the rule behind "Mentioned in:"),
// but it only ever shipped the capped, per-row result. The /explore pages need
// the page side of the same edge: "the Hub explains this area in these
// guides", and which two areas one guide explains together. Re-walking docs/
// to get it would be a second reader of the link graph that could disagree
// with the first, so materials-index writes this module from the pass it runs
// anyway, and plugins/explore-pages.js reads the file it wrote. It is a build
// input only: no route imports it, so no reader downloads it.
//
// Pure: no disk, no clock. CommonJS like the rest of plugins/lib.

const {pageLabel} = require('./relationships');

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * What kind of page a docs permalink is, by path prefix. A closed list, so a
 * consumer can say "handbook and skills pages" without parsing paths itself —
 * and names a kind through DOC_SECTION below, never by retyping the string:
 *
 *   handbook     /docs/handbook/…
 *   skills       /docs/skills and /docs/skills/…
 *   collection   /docs/learn/collections and below
 *   learn-route  a page written directly in docs/learn/ (not a folder's
 *                index): the ordered routes such as use-coding-agents-safely
 *   tutorial     /docs/tutorials/…
 *   start-here   /docs/start-here/…
 *   tools        /docs/tools/…
 *   other        everything else (opportunities, help, the learn shelves)
 */
const DOC_SECTION = Object.freeze({
  handbook: 'handbook',
  skills: 'skills',
  collection: 'collection',
  learnRoute: 'learn-route',
  tutorial: 'tutorial',
  startHere: 'start-here',
  tools: 'tools',
  other: 'other',
});
/** Every value docSectionOf can return, in the order above. */
const DOC_SECTIONS = Object.freeze(Object.values(DOC_SECTION));

/**
 * @param permalink '/docs/…' as materials-index spells it (no /index).
 * @param isIndex   whether the page is a folder's index.md(x).
 * @returns one of DOC_SECTIONS.
 */
function docSectionOf(permalink, isIndex) {
  const parts = String(permalink).split('/').filter(Boolean);
  if (parts[0] !== 'docs') return DOC_SECTION.other;
  const [, top, second] = parts;
  if (top === 'handbook') return DOC_SECTION.handbook;
  if (top === 'skills') return DOC_SECTION.skills;
  if (top === 'tutorials') return DOC_SECTION.tutorial;
  if (top === 'start-here') return DOC_SECTION.startHere;
  if (top === 'tools') return DOC_SECTION.tools;
  if (top === 'learn') {
    if (second === 'collections') return DOC_SECTION.collection;
    if (parts.length === 3 && !isIndex) return DOC_SECTION.learnRoute;
  }
  return DOC_SECTION.other;
}

/**
 * @param docPages  [{permalink, file, title, description, mounts: Set}], the
 *   walk materials-index already runs.
 * @param pageLinks resolveDocPageLinks(...) over the same docPages, in the
 *   same order: [{permalink, title, mounts, links: Map<rowId, …>}].
 * @returns [{permalink, title, description, section, mountsShelf, rowIds}],
 *   sorted by permalink as code units (the walk's directory order is the
 *   filesystem's, not ours).
 */
function buildDocPageLinks({docPages, pageLinks}) {
  const pageByPermalink = new Map((docPages ?? []).map((page) => [page.permalink, page]));
  return (pageLinks ?? [])
    .map((page) => {
      const source = pageByPermalink.get(page.permalink) ?? {};
      const file = String(source.file ?? '');
      return {
        permalink: page.permalink,
        title: pageLabel(page.title),
        description: source.description ?? null,
        section: docSectionOf(page.permalink, /(^|[\\/])index\.mdx?$/.test(file)),
        mountsShelf: (page.mounts?.size ?? 0) > 0,
        rowIds: [...page.links.keys()].sort(byCodeUnit),
      };
    })
    .sort((a, b) => byCodeUnit(a.permalink, b.permalink));
}

module.exports = {buildDocPageLinks, docSectionOf, DOC_SECTION, DOC_SECTIONS};
