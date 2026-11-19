// Generated /explore pages: one derived model, many views of it.
//
// HOW TO ADD A VIEW. A view is files you ADD, never lines in a shared file, so
// views built on parallel branches merge without touching each other:
//
//   plugins/explore-views/<id>.js         the view: one file, exporting one
//                                         object whose `id` is the file name.
//                                         The plugin loads every *.js here,
//                                         in file-name order: that directory
//                                         IS the VIEWS table.
//   plugins/lib/explore-<id>.js           its projection: a pure function
//                                         (model, {route, exploreLinks}) → the
//                                         JSON its route module ships. It reads
//                                         only the model built by
//                                         lib/explore-model.js, so every view
//                                         prints the same numbers.
//   scripts/explore-tests/<id>.mjs        its own checks, which
//                                         scripts/test-explore.mjs runs (see
//                                         VIEW TESTS there), with its modules
//                                         already built twice and compared.
//   src/components/Explore<Id>/index.tsx  its component: receives the module
//                                         as `data`, renders it verbatim with
//                                         the primitives in src/components/
//                                         Explore, never sorts, counts or
//                                         measures (no Math, localeCompare,
//                                         window).
//   data/explore/sections/<name>.json     only if it needs authored input: its
//                                         own registry section (shelf, track
//                                         and group keys live under data/, never
//                                         in code). The foundation's sections
//                                         stay in data/explore/registry.json,
//                                         which a view does not edit.
//
// The view file, for a single-route view with a section of its own:
//
//   // plugins/explore-views/security.js
//   const {projectSecurity, securityRowsProblems, deriveSecurityRows} = require('../lib/explore-security.js');
//   module.exports = {
//     id: 'security',
//     component: '@site/src/components/ExploreSecurity',
//     routes: [{path: '/explore/security', module: 'explore-security.json', link: 'security'}],
//     project: (model, {exploreLinks}) => projectSecurity(model.sections.securityRows, model, exploreLinks),
//     maxGzipKiB: 20,                       // its own budget (optional; 250 at most)
//     sitemap: {                            // required: the route count it argues for
//       since: '2026-10-01',
//       routes: 1,
//       reason: 'Gathers the security-placed rows of all three pillars by the habits the handbook teaches.',
//     },
//     footer: {label: 'Security board', to: '/explore/security'},   // its one inbound door (optional)
//     e2e: [{path: '/explore/security', name: 'the security board', minChars: 900}],
//     registry: {                           // optional: its own authored input
//       section: 'securityRows',            // → data/explore/sections/securityRows.json
//       check: securityRowsProblems,        // (data, context) → [problem]; [] when clean
//       derive: deriveSecurityRows,         // (data, context) → model.sections.securityRows
//     },
//     docPages: ['/docs/handbook/practice/security-basics-for-ai-coding'],
//   };
//
// and a view with one route per area:
//
//     routes: (model) => model.topicKeys.map((key) => ({
//       path: `/explore/${key}`,
//       module: `explore-topic-${key}.json`,
//       link: {area: key},
//     })),
//     project: (model, {route}) => projectAreaGuide(model, route.link.area),
//     sitemap: {since: '2026-10-01', routes: 18, reason: '…'},
//
// WHAT EACH FIELD BUYS, so no shared file needs an edit:
//
//   routes, link  `link` says which exploreLinks key the route satisfies:
//                 'outline', 'security' or {area: <topic>}. Every module gets an `exploreLinks` object
//                 resolved against the routes THIS build registers, with a
//                 fallback to an existing page for any view that is not built
//                 here (resolveExploreLinks in lib/explore-model.js), so a
//                 view built alone passes onBrokenLinks: 'throw', and its
//                 links upgrade on their own when the views are integrated.
//   registry      the view's section (or a list of sections, each its own
//                 file: a view that adopts another's input), checked at build
//                 by `check` against the
//                 live data (context: sectionContext in lib/explore-model.js —
//                 Sets of every known topic, shelf, group, track, question,
//                 glossary anchor and docs page, plus resolveAnchor, a row's
//                 summary for text matching and a read page's source). A
//                 section file no view declares fails, as does a key in
//                 registry.json the foundation does not read. For patterns
//                 over entry names, lib/explore-model.js has termListProblems
//                 and matchTerms.
//   docPages      docs pages whose headings (context.headingIds,
//                 model.docHeadings) or source (context.docSource) the view
//                 reads — a list, or (sectionData) → list (called with
//                 undefined when the section file is missing, which the model
//                 reports). The glossary and every TOPIC_ROUTES page with an
//                 anchor are always read.
//   sitemap       the argued route count. planRoutes refuses a view whose
//                 routes differ from `routes`, and scripts/validate-build.mjs
//                 raises SITEMAP_ROUTE_CEILING by exactly the routes this
//                 plugin registered (routes-manifest.json), so the ceiling
//                 moves with no edit and still binds everything else.
//   footer        a footer link (docusaurus.config.ts adds FOOTER_LINKS to
//                 the footer's last column unless src/data/siteNav.ts
//                 already places that route): the view's one inbound door
//                 for the orphan gate. `to` must be one of the view's own
//                 routes.
//   e2e           the routes the browser suite visits. tests/e2e/
//                 explore-routes.ts hands them to the hydration, no-javascript
//                 (with the minChars text floor), heading-order, console-clean
//                 (both themes) and mobile (360px, no horizontal overflow)
//                 specs. Each path must be one of the view's own routes. A
//                 list, or ({topicKeys}) => list for a view with one route per
//                 area (the keys of TOPIC_LABELS, read, never retyped).
//
// A view may declare nothing else (VIEW_FIELDS): an unknown field is refused,
// so a field no code reads cannot pass for a rule. A view a decision removes
// is deleted, files and all, not kept behind a flag.
//
// THE DAY. The model names dated windows only when they are far enough off
// (nameableAtBuild in lib/explore-model.js), so it needs the build's day and
// reads no clock itself: buildAsOf() gives it, the UTC day this build runs,
// or EXPLORE_AS_OF (YYYY-MM-DD) when a test sets one.
//
// FOUNDATION FILES. One file in data/explore/sections/ is the foundation's,
// not a view's: areaMeanings.json, the one plain sentence that says what
// each area is. Every view prints it (topics[<area>].meaning), so no view
// declares it; lib/explore-model.js reads and checks it (FOUNDATION_FILES,
// areaMeaningsProblems). It is a file of its own, not a registry.json
// section, because it is owner-edited prose.
//
// A view's /explore/<slug> may not be a topic key (area guides use those),
// and routes, sitemap, footer and e2e are checked together in planRoutes, so a
// view that builds alone is a view that integrates.
//
// Search registration and llms.txt are integration work, not a view's.
// Since 2026-09-29: every built /explore page is a search page of its own in
// data/search-aliases.json `pages` (read by plugins/scalable-search.js; title
// only, compared with the built page's own title by
// scripts/validate-build.mjs), and
// plugins/llms-txt.js lists the pages this plugin's routes manifest names.
// The header's Explore item and the Explore tab row are src/data/siteNav.ts;
// scripts/test-site-nav.mjs holds the footer there to each view's own door.
//
// WITH NO VIEWS THIS PLUGIN IS NOT REGISTERED (docusaurus.config.ts): even a
// plugin that adds nothing is listed in the site metadata that every page's
// main bundle carries, so registering it would change every page for nothing.
// The model is still built and checked on every `npm run check`, by
// scripts/test-explore.mjs, from the same inputs this plugin reads.
//
// Routes live at /explore, not under /docs/, for the reason /made-by does:
// MAX_DOC_DEPTH in scripts/test-click-distance.mjs binds only /docs/.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {normalizeUrl} = require('@docusaurus/utils');
const {buildExploreModel, resolveExploreLinks, checkedDay, RESERVED_SLUGS} = require('./lib/explore-model.js');
const {readExploreVocab, lifecyclesIn} = require('./lib/explore-vocab.js');
const {parseExploreWordConfig} = require('./lib/explore-word-config.js');
const {shelfElementsIn} = require('./lib/shelf-mounts.js');
const {homeStartWords, projectDiscoveryWithDetails} = require('./lib/explore-discovery-input.js');

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Where the views live: one file per view. */
const VIEWS_DIR = path.join(__dirname, 'explore-views');

/**
 * Every view in `dir`, in file-name order: each *.js file (not starting with
 * '_') exports one view whose id is its file name. A missing directory is no
 * views.
 */
function loadViews(dir = VIEWS_DIR) {
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.js') && !name.startsWith('_'))
    .sort(byCodeUnit);
  return files.map((file) => {
    const view = require(path.join(dir, file));
    const id = file.replace(/\.js$/, '');
    if (!view || typeof view !== 'object' || view.id !== id) {
      throw new Error(
        `explore-pages: ${path.relative(process.cwd(), path.join(dir, file))} must export one view whose id is '${id}' (its file name), got ${JSON.stringify(view?.id)}`,
      );
    }
    return view;
  });
}

/** THE extension point: every file in plugins/explore-views/. See the note at
 * the top of this file. */
const VIEWS = loadViews();

/** Every addRoute data chunk ships whole to the reader, and validate-build's
 * 250 KiB route-chunk ceiling cannot be waived for one (HEAVY_ROUTE_CHUNKS
 * matches @site/ modules only), so the build refuses a module over it here,
 * with the view's name, rather than there, with a chunk hash. */
const MODULE_GZIP_CEILING = 250 * 1024;

const GENERATED_INPUTS = {
  landscape: 'landscape.json',
  shelfSectionPages: 'shelf-section-pages.json',
  docPageLinks: 'doc-page-links.json',
  // The fact prose deferred from landscape.json: an opportunity's own words
  // on who may apply, when its structured lists are empty (eligibilityWords).
  facts: 'landscape-facts.json',
};
const GLOSSARY_FILE = ['docs', 'start-here', 'glossary.md'];
const REGISTRY_FILE = ['data', 'explore', 'registry.json'];
const SECTIONS_DIR = ['data', 'explore', 'sections'];
const LINK_KEYS = ['outline', 'security'];
/** Everything a view may declare (HOW TO ADD A VIEW). */
const VIEW_FIELDS = ['id', 'component', 'routes', 'project', 'maxGzipKiB', 'sitemap', 'footer', 'e2e', 'registry', 'docPages'];
/** The variable a test sets to build as of another day. */
const AS_OF_ENV = 'EXPLORE_AS_OF';

/**
 * The day this build is as of, YYYY-MM-DD in UTC — the one clock read of the
 * /explore pages at build (the model takes it as `asOf` and reads none):
 * env.EXPLORE_AS_OF when set (checked), else today's UTC day from `now`.
 */
function buildAsOf(env = process.env, now = new Date()) {
  const set = env?.[AS_OF_ENV];
  if (set !== undefined && set !== '') return checkedDay(set, AS_OF_ENV);
  return now.toISOString().slice(0, 10);
}
/** What this plugin registered, for scripts/validate-build.mjs. A build input
 * only, like doc-page-links.json: no route imports it. Not an explore-*.json
 * name, so no view module can collide with it. */
const ROUTES_MANIFEST = 'routes-manifest.json';
/** The homepage's "Start with a word you know" (homeStartWords), as
 * src/pages/index.tsx imports it: @generated/explore-pages/default/<this>.
 * About 6 KB (the 30 opening words, each with one sentence), so the homepage
 * never loads the cloud's own 745 KB module. */
const HOME_START_WORDS = 'home-start-words.json';
/** What the homepage may spend on it, raw: the module is part of the
 * homepage's own bundle. */
const HOME_START_WORDS_CEILING = 12 * 1024;

/** The modules plugins/materials-index.js wrote, read from disk exactly
 * as entity-pages.js reads the join (register this plugin after it). */
function readGenerated(generatedFilesDir) {
  const dir = path.join(generatedFilesDir, 'materials-index', 'default');
  const out = {};
  for (const [key, file] of Object.entries(GENERATED_INPUTS)) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      throw new Error(
        `explore-pages: ${path.relative(process.cwd(), full)} is missing. Register this plugin after ` +
          "'./plugins/materials-index.js' and read it in allContentLoaded, after every contentLoaded() finishes.",
      );
    }
    out[key] = JSON.parse(fs.readFileSync(full, 'utf8'));
  }
  return out;
}

/** '/docs/a/b' → the file that page is built from, or null. */
function docFileFor(siteDir, permalink) {
  const rel = String(permalink).replace(/^\/docs\/?/, '');
  const base = path.join(siteDir, 'docs', ...rel.split('/').filter(Boolean));
  for (const candidate of [`${base}.md`, `${base}.mdx`, path.join(base, 'index.md'), path.join(base, 'index.mdx')]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/** 'docs/start-here/glossary.md' → '/docs/start-here/glossary', as
 * materials-index spells a permalink. */
function permalinkForDocFile(parts) {
  return `/${parts.join('/').replace(/\.mdx?$/, '').replace(/\/index$/, '')}`;
}

/** Every view section file, data/explore/sections/<name>.json → {name: data}.
 * Whether a view declares each one is the model's check (runExtensions). */
function readViewSections(siteDir) {
  const dir = path.join(siteDir, ...SECTIONS_DIR);
  if (!fs.existsSync(dir)) return {};
  const out = {};
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort(byCodeUnit)) {
    out[file.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  }
  return out;
}

/**
 * What the views declare that the model runs: each view's registry sections
 * (name, check, derive) and the docs pages it reads.
 *
 * `registry` is one section ({section, check, derive}) or, for a view that
 * takes over another's authored input (the guides adopting the RAG pipeline,
 * 2026-09-29), a list of them. docPages may be a function: of the section's
 * data for one section, of {<section name>: data} for a list.
 */
function viewExtensions(views, viewSections = {}) {
  return views.flatMap((view) => {
    const declared = view.registry === undefined || view.registry === null ? [] : Array.isArray(view.registry) ? view.registry : [view.registry];
    const sections = declared.map((entry) => ({name: entry?.section, check: entry?.check, derive: entry?.derive}));
    const data = Array.isArray(view.registry)
      ? Object.fromEntries(sections.map((section) => [section.name, viewSections[section.name]]))
      : sections[0]
        ? viewSections[sections[0].name]
        : undefined;
    const pages = typeof view.docPages === 'function' ? view.docPages(data) : view.docPages;
    const docPages = [...(pages ?? [])].sort(byCodeUnit);
    if (sections.length === 0) return [{owner: view.id, section: null, docPages}];
    // One extension per section; the view's docs pages ride on the first.
    return sections.map((section, index) => ({owner: view.id, section, docPages: index === 0 ? docPages : []}));
  });
}

/**
 * Everything buildExploreModel needs, from the generated modules plus the
 * files only this plugin reads: data/people.json, the glossary, the registry
 * and the views' section files, the TypeScript vocabularies (with which of the
 * catalogue's lifecycles datePassed treats as dated), the source of every
 * page whose headings a view links to (a TOPIC_ROUTES target with an anchor,
 * and every page a view's docPages names), each shelf section page's
 * <ShelfLandscape> elements (shelfElementsIn), and the day it is as of.
 *
 * @param options.asOf  the day (YYYY-MM-DD); default buildAsOf()
 */
function readExploreInputs(siteDir, generated, views = VIEWS, {asOf = buildAsOf()} = {}) {
  const read = (parts) => fs.readFileSync(path.join(siteDir, ...parts), 'utf8');
  const registry = JSON.parse(read(REGISTRY_FILE));
  const viewSections = readViewSections(siteDir);
  const extensions = viewExtensions(views, viewSections);
  const vocab = readExploreVocab(siteDir, {lifecycles: lifecyclesIn(generated.landscape)});
  const glossaryPermalink = permalinkForDocFile(GLOSSARY_FILE);
  const headingPermalinks = new Set(extensions.flatMap((extension) => extension.docPages));
  // Discovery cards reuse each linked page's own tutorial facts and named
  // connections. Sources stay build-only; only the small selected card facts
  // are projected into the route, alongside the existing guide data.
  for (const page of generated.docPageLinks ?? []) headingPermalinks.add(page.permalink);
  for (const to of Object.values(vocab.topicRoutes)) {
    if (String(to).includes('#')) headingPermalinks.add(String(to).split('#')[0]);
  }
  const docSources = {};
  // Pages written as a folder's index.md, whose relative links resolve from
  // that folder (/docs/tools links './terminal-agents/' as /docs/tools/…).
  const docIndexPages = [];
  for (const permalink of [...headingPermalinks].sort(byCodeUnit)) {
    const file = docFileFor(siteDir, permalink);
    if (file) docSources[permalink] = fs.readFileSync(file, 'utf8');
    if (file && /[\\/]index\.mdx?$/.test(file)) docIndexPages.push(permalink);
  }
  const shelfPageElements = {};
  for (const permalink of [...new Set(Object.values(generated.shelfSectionPages ?? {}))].sort(byCodeUnit)) {
    const file = docFileFor(siteDir, permalink);
    if (file) shelfPageElements[permalink] = shelfElementsIn(fs.readFileSync(file, 'utf8'));
  }
  return {
    ...generated,
    wordConfig: parseExploreWordConfig(read(['design', 'explore', 'explore-words.yml'])),
    // /made-by's reviewed organizations, plus Explore's registry
    // (design/explore/explore-organizations.yml) for official links,
    // descriptions and organizations without a /made-by page.
    entities: require('./lib/explore-organizations').withExploreOrganizations(siteDir,
      require('./lib/entity-gather').discoveryEntities(siteDir, generated.landscape),
      new Set((generated.landscape?.categories ?? []).flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items.map((item) => item.id))))),
    people: JSON.parse(read(['data', 'people.json'])).people,
    glossaryMd: read(GLOSSARY_FILE),
    glossaryPermalink,
    registry,
    viewSections,
    extensions,
    vocab,
    docSources,
    docIndexPages,
    shelfPageElements,
    asOf,
  };
}

/** The model, or a build error naming every registry key that no longer
 * matches the data. */
function buildCheckedModel(input) {
  const model = buildExploreModel(input);
  if (model.problems.length > 0) {
    throw new Error(
      `explore-pages: the /explore registry (data/explore/) does not match the live data:\n  ${model.problems.join('\n  ')}`,
    );
  }
  return model;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A view's e2e routes: its list, or its function of the topic keys. */
function viewE2e(view, topicKeys) {
  return typeof view.e2e === 'function' ? view.e2e({topicKeys}) : (view.e2e ?? []);
}

/** A view's sitemap, footer and e2e declarations, against its own routes. */
function checkViewDeclarations(view, paths, topicKeys = []) {
  const fail = (message) => {
    throw new Error(`explore-pages: view '${view.id}' ${message}`);
  };
  const sitemap = view.sitemap;
  if (!sitemap || !DATE.test(sitemap.since ?? '') || typeof sitemap.reason !== 'string' || sitemap.reason.trim().length < 20) {
    fail("needs sitemap: {since: 'YYYY-MM-DD', routes: <its route count>, reason: '<why the Hub needs these routes>'} — the sitemap ceiling rises by exactly what each view argues");
  }
  if (sitemap.routes !== paths.length) {
    fail(`argues for ${JSON.stringify(sitemap.routes)} sitemap route(s) but declares ${paths.length}: update sitemap.routes (with its reason and date) or its routes`);
  }
  if (view.footer !== undefined) {
    if (typeof view.footer?.label !== 'string' || !view.footer.label.trim()) fail('footer needs a label');
    if (!paths.includes(view.footer.to)) fail(`footer links '${view.footer?.to}', which is not one of its routes`);
  }
  for (const route of viewE2e(view, topicKeys)) {
    if (!paths.includes(route?.path)) fail(`e2e names '${route?.path}', which is not one of its routes`);
    if (typeof route.name !== 'string' || !route.name.trim()) fail(`e2e route '${route.path}' needs a name`);
    if (!Number.isInteger(route.minChars) || route.minChars <= 0) fail(`e2e route '${route.path}' needs minChars, the text floor it paints without JavaScript`);
  }
}

/** Every route the views declare, checked: under /explore, unique paths and
 * module names, a valid link key, and each view's own declarations. */
function planRoutes(views, model) {
  const routes = [];
  const paths = new Set();
  const modules = new Set();
  const viewIds = new Set();
  for (const view of views) {
    if (!view.id || viewIds.has(view.id)) throw new Error(`explore-pages: view id ${JSON.stringify(view.id)} is missing or used twice`);
    viewIds.add(view.id);
    const unknown = Object.keys(view).filter((field) => !VIEW_FIELDS.includes(field));
    if (unknown.length > 0) {
      throw new Error(
        `explore-pages: view '${view.id}' declares ${unknown.map((field) => `'${field}'`).join(', ')}, which no code reads ` +
          `(a view declares only ${VIEW_FIELDS.join(', ')}; a view a decision removes is deleted, not flagged)`,
      );
    }
    if (typeof view.project !== 'function' || !view.component) {
      throw new Error(`explore-pages: view '${view.id}' needs a project() function and a component`);
    }
    const declared = typeof view.routes === 'function' ? view.routes(model) : view.routes;
    const own = [];
    for (const route of declared ?? []) {
      if (!/^\/explore(\/[a-z0-9-]+)*$/.test(route.path ?? '')) {
        throw new Error(`explore-pages: view '${view.id}' route '${route.path}' is not a lower-case path under /explore`);
      }
      if (paths.has(route.path)) throw new Error(`explore-pages: route '${route.path}' is declared twice`);
      paths.add(route.path);
      if (!/^explore-[a-z0-9-]+\.json$/.test(route.module ?? '') || modules.has(route.module)) {
        throw new Error(`explore-pages: view '${view.id}' module '${route.module}' must be a unique explore-<name>.json`);
      }
      modules.add(route.module);
      const link = route.link;
      if (link !== undefined) {
        const ok =
          LINK_KEYS.includes(link) || (link && typeof link === 'object' && model.topicKeys.includes(link.area));
        if (!ok) throw new Error(`explore-pages: route '${route.path}' has an unknown link ${JSON.stringify(link)}`);
      }
      const segments = route.path.split('/').filter(Boolean);
      if (link && typeof link === 'object' && RESERVED_SLUGS.includes(segments[1])) {
        throw new Error(`explore-pages: area route '${route.path}' uses a reserved slug`);
      }
      // /explore/<slug> of a view that is not an area guide may not be a topic
      // key: an area view (built on another branch, or later) would register
      // the same path. Caught here, in the branch that adds the view.
      if (segments.length === 2 && !(link && typeof link === 'object') && model.topicKeys.includes(segments[1])) {
        throw new Error(`explore-pages: view '${view.id}' route '${route.path}' is a topic key, which /explore/<topic> area routes use`);
      }
      own.push(route.path);
      routes.push({view, path: route.path, module: route.module, link: link ?? null, anchors: route.anchors ?? []});
    }
    checkViewDeclarations(view, own, model.topicKeys);
  }
  return routes;
}

/** One route's module JSON, with exploreLinks, refused over its budget. */
function projectRoute(route, model, exploreLinks, input = {}) {
  const data = route.view.project(model, {route, exploreLinks, input});
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`explore-pages: view '${route.view.id}' project() must return an object`);
  }
  if ('exploreLinks' in data) {
    throw new Error(`explore-pages: view '${route.view.id}' may not set exploreLinks; the plugin adds it`);
  }
  const json = JSON.stringify({...data, exploreLinks});
  const gzip = zlib.gzipSync(json, {level: 9}).length;
  const ceiling = Math.min(MODULE_GZIP_CEILING, route.view.maxGzipKiB ? route.view.maxGzipKiB * 1024 : Infinity);
  if (gzip > ceiling) {
    throw new Error(
      `explore-pages: ${route.module} (view '${route.view.id}') is ${(gzip / 1024).toFixed(1)} KiB gzip, over its ${(ceiling / 1024).toFixed(0)} KiB budget`,
    );
  }
  return {json, gzip};
}

/** What validate-build reads: each view, what it argued, and its routes. */
function routesManifest(views, routes) {
  return {
    views: views.map((view) => ({
      id: view.id,
      sitemap: {since: view.sitemap.since, routes: view.sitemap.routes, reason: view.sitemap.reason},
      routes: routes.filter((route) => route.view === view).map((route) => route.path),
    })),
  };
}

/**
 * The whole build step, with the Docusaurus actions passed in, so
 * scripts/test-explore.mjs can drive it with a fixture view and fake actions.
 */
async function registerViews({views, model, input, actions, baseUrl}) {
  const routes = planRoutes(views, model);
  const exploreLinks = resolveExploreLinks({
    routes,
    topicKeys: model.topicKeys,
    topicRoutes: input.vocab.topicRoutes,
    glossaryPermalink: model.glossaryPermalink,
    securityTopic: model.security.topic,
  });
  const registered = [];
  for (const route of routes) {
    const {json, gzip} = projectRoute(route, model, exploreLinks, input);
    const dataModule = await actions.createData(route.module, json);
    actions.addRoute({
      path: normalizeUrl([baseUrl, route.path]),
      component: route.view.component,
      modules: {data: dataModule},
      exact: true,
    });
    registered.push({path: route.path, module: route.module, gzip});
  }
  const manifest = routesManifest(views, routes);
  await actions.createData(ROUTES_MANIFEST, JSON.stringify(manifest));
  return {routes: registered, exploreLinks, manifest};
}

/**
 * The sitemap's /explore URLs against what this plugin registered, for
 * scripts/validate-build.mjs. Pure, so the rules are tested on fixtures.
 *
 * @param views        the views in plugins/explore-views/ now
 * @param manifest     routes-manifest.json from the build's .docusaurus, or
 *                     null when there is none
 * @param sitemapPaths every sitemap URL's path after the baseUrl ('/explore/security')
 * @returns {exploreRoutes: [path], problems: [message]} — exploreRoutes is
 *   what the ceiling may rise by: exactly the routes the views argued for and
 *   the plugin registered, never a URL that merely sits under /explore.
 */
function sitemapExploreProblems({views, manifest, sitemapPaths}) {
  const problems = [];
  const trim = (value) => (value.length > 1 ? value.replace(/\/+$/, '') : value);
  const inSitemap = [...new Set(sitemapPaths.map(trim).filter((p) => p === '/explore' || p.startsWith('/explore/')))].sort(byCodeUnit);
  let registered = [];
  if (views.length > 0) {
    const ids = views.map((view) => view.id);
    if (!manifest) {
      problems.push(`explore-pages registered ${ids.length} view(s) but the build left no ${ROUTES_MANIFEST}: build before validating`);
    } else {
      const built = (manifest.views ?? []).map((view) => view.id);
      if (JSON.stringify(built) !== JSON.stringify(ids)) {
        problems.push(`${ROUTES_MANIFEST} lists views [${built.join(', ')}] but plugins/explore-views/ holds [${ids.join(', ')}]: the build is stale, rebuild`);
      }
      for (const view of manifest.views ?? []) {
        if (!DATE.test(view.sitemap?.since ?? '') || !view.sitemap?.reason) problems.push(`view '${view.id}' registered routes with no dated sitemap reason`);
        if (view.sitemap?.routes !== (view.routes ?? []).length) {
          problems.push(`view '${view.id}' argued for ${view.sitemap?.routes} sitemap route(s) and registered ${(view.routes ?? []).length}`);
        }
        registered.push(...(view.routes ?? []));
      }
    }
  }
  registered = [...new Set(registered)].sort(byCodeUnit);
  const extra = inSitemap.filter((p) => !registered.includes(p));
  const missing = registered.filter((p) => !inSitemap.includes(p));
  if (extra.length > 0) {
    problems.push(`sitemap.xml lists ${extra.length} /explore URL(s) no explore view registered (${extra.slice(0, 5).join(', ')}): only a view's argued routes may sit under /explore`);
  }
  if (missing.length > 0) {
    problems.push(`sitemap.xml is missing ${missing.length} route(s) explore-pages registered (${missing.slice(0, 5).join(', ')})`);
  }
  return {exploreRoutes: registered, problems};
}

/** The footer "Reference" links the views ask for, in view order. */
function footerLinks(views = VIEWS) {
  return views.filter((view) => view.footer).map((view) => ({label: view.footer.label, to: view.footer.to}));
}

/** The routes the browser suite visits, in view order: paths relative to the
 * baseURL, as the specs pass them to page.goto. A view whose e2e is a
 * function of the topic keys gets them from TOPIC_LABELS (readExploreVocab,
 * read once and only then). */
function e2eRoutes(views = VIEWS, topicKeys = null) {
  let keys = topicKeys;
  const keysNow = () => {
    if (keys === null) keys = readExploreVocab(path.join(__dirname, '..')).topicKeys;
    return keys;
  };
  return views.flatMap((view) =>
    (typeof view.e2e === 'function' ? viewE2e(view, keysNow()) : (view.e2e ?? [])).map((route) => ({
      path: route.path.replace(/^\//, ''),
      name: route.name,
      minChars: route.minChars,
      view: view.id,
    })),
  );
}

function explorePagesPlugin(context) {
  return {
    name: 'explore-pages',
    getPathsToWatch() {
      return [
        path.join(context.siteDir, 'docs', '**', '*.{md,mdx}'),
        path.join(context.siteDir, 'data', 'landscape.json'),
        path.join(context.siteDir, 'data', 'people.json'),
        path.join(context.siteDir, 'data', 'entities.json'),
        path.join(context.siteDir, 'data', 'logo-brand-aliases.json'),
        path.join(context.siteDir, ...REGISTRY_FILE),
        path.join(context.siteDir, 'design', 'explore', 'explore-words.yml'),
        path.join(context.siteDir, ...SECTIONS_DIR, '*.json'),
        path.join(context.siteDir, 'src', 'lib', 'landscapeFilter.ts'),
        path.join(context.siteDir, 'src', 'lib', 'learningFilter.ts'),
        path.join(context.siteDir, 'src', 'lib', 'topicRoutes.ts'),
        path.join(context.siteDir, 'src', 'lib', 'peopleFilter.ts'),
        path.join(context.siteDir, 'src', 'lib', 'datePassed.ts'),
        path.join(context.siteDir, 'src', 'data', 'languageLabels.json'),
        path.join(context.siteDir, 'data', 'regions.json'),
      ];
    },
    // allContentLoaded, not contentLoaded: it reads what materials-index
    // wrote, exactly as entity-pages.js does.
    async allContentLoaded({actions}) {
      const input = readExploreInputs(context.siteDir, readGenerated(context.generatedFilesDir));
      const model = buildCheckedModel(input);
      const {routes, exploreLinks} = await registerViews({views: VIEWS, model, input, actions, baseUrl: context.baseUrl});
      for (const route of routes) {
        console.log(`explore-pages: ${route.path} — ${route.module} ${(route.gzip / 1024).toFixed(1)} KiB gzip`);
      }
      // The homepage's start words: the cloud's opening words (the `featured`
      // list of design/explore/explore-words.yml, in its order), each with
      // the first sentence of the card it opens. Projected with the details
      // once more here (about a second) rather than shared with
      // plugins/explore-details.js, which builds its own model.
      const {discovery, details} = projectDiscoveryWithDetails(model, input, exploreLinks, {siteDir: context.siteDir});
      const startWords = homeStartWords(discovery, details);
      const startWordsJson = JSON.stringify(startWords);
      if (startWordsJson.length > HOME_START_WORDS_CEILING) {
        throw new Error(
          `explore-pages: ${HOME_START_WORDS} is ${startWordsJson.length} bytes, over the ${HOME_START_WORDS_CEILING} the homepage allows it: the module ships with the homepage, so trim \`featured\` in design/explore/explore-words.yml or the sentences it carries`,
        );
      }
      await actions.createData(HOME_START_WORDS, startWordsJson);
      console.log(`explore-pages: ${startWords.length} start words for the homepage — ${HOME_START_WORDS} ${(startWordsJson.length / 1024).toFixed(1)} KiB`);
      console.log(`explore-pages: ${routes.length} routes from ${VIEWS.length} views, as of ${model.asOf}`);
    },
  };
}

// The helpers ride on the plugin function (rather than on module.exports
// after it is replaced) so TypeScript's allowJs reading of this file, which
// docusaurus.config.ts imports, sees them.
explorePagesPlugin.VIEWS = VIEWS;
explorePagesPlugin.VIEWS_DIR = VIEWS_DIR;
explorePagesPlugin.FOOTER_LINKS = footerLinks(VIEWS);
explorePagesPlugin.MODULE_GZIP_CEILING = MODULE_GZIP_CEILING;
explorePagesPlugin.GENERATED_INPUTS = GENERATED_INPUTS;
explorePagesPlugin.ROUTES_MANIFEST = ROUTES_MANIFEST;
explorePagesPlugin.HOME_START_WORDS = HOME_START_WORDS;
explorePagesPlugin.VIEW_FIELDS = VIEW_FIELDS;
explorePagesPlugin.AS_OF_ENV = AS_OF_ENV;
explorePagesPlugin.buildAsOf = buildAsOf;
explorePagesPlugin.loadViews = loadViews;
explorePagesPlugin.readGenerated = readGenerated;
explorePagesPlugin.readViewSections = readViewSections;
explorePagesPlugin.viewExtensions = viewExtensions;
explorePagesPlugin.readExploreInputs = readExploreInputs;
explorePagesPlugin.buildCheckedModel = buildCheckedModel;
explorePagesPlugin.planRoutes = planRoutes;
explorePagesPlugin.projectRoute = projectRoute;
explorePagesPlugin.registerViews = registerViews;
explorePagesPlugin.routesManifest = routesManifest;
explorePagesPlugin.sitemapExploreProblems = sitemapExploreProblems;
explorePagesPlugin.footerLinks = footerLinks;
explorePagesPlugin.e2eRoutes = e2eRoutes;
explorePagesPlugin.viewE2e = viewE2e;
explorePagesPlugin.docFileFor = docFileFor;

module.exports = explorePagesPlugin;
