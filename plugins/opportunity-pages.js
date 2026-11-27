// The Opportunity Navigator's audience pages (/opportunity-navigator/for/<audience>)
// and the data the navigator's front door and need views read (discovery
// round, 2026-10-30; DESIGN.md "Opportunity Navigator").
//
// WHAT IT WRITES (.docusaurus/opportunity-pages/default/):
//   opportunity-for-<audience>.json  one per audience route: its rows with the
//                                    full open state (who qualifies, how to
//                                    get it, limits, sources), the group's
//                                    guide pages, how many offers need no
//                                    status (a link, not rows), and the shelf
//                                    groups its starts come from
//   opportunity-front.json           the landing: the doors, the needs and
//                                    their counts, every dated window, and the
//                                    complete catalogue's closed rows for its
//                                    no-JS "Browse every…" fold
//   opportunity-need-<need>.json     one need's rows with the open state, a
//                                    named chunk the landing loads only when
//                                    ?need= asks for it
//   routes-manifest.json             the routes and the reason each argues,
//                                    for scripts/validate-build.mjs's sitemap
//                                    gate (as time-pages and explore-pages)
//
// The projections are plugins/lib/opportunity-offers.js and
// plugins/lib/opportunity-audiences.js (pure; scripts/test-opportunity-pages.mjs).
// This file reads, joins, registers and writes.
//
// ORDER. Docusaurus runs every plugin's allContentLoaded at once
// (Promise.all), so this plugin may NOT read what tool-experiences.js or
// entity-pages.js write there: on a clean build the files are not there yet,
// and on a rebuild they are last run's. It reads only what
// plugins/materials-index.js wrote in contentLoaded, and builds the tool
// guides' "related programs" lists itself with the same pure pipeline
// tool-experiences.js runs, so an offer's "Related tool guide" is exactly the guides
// that list it.
//
// THE BUILD READS NO CLOCK. Deadlines are passed through as recorded; the
// reader's clock decides "closes in 4 days" and "passed" after mount.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {normalizeUrl} = require('@docusaurus/utils');
const {projectOffers, slimOffer, KINDS} = require('./lib/opportunity-offers');
const {AUDIENCES, AUDIENCE_GUIDES, audienceRows, doorFor, guideLabel, HOME_QUESTIONS} = require('./lib/opportunity-audiences');
const {NEED_VALUES} = require('./lib/navigator-need');
const {frontMatterField} = require('./lib/explore-activities');
const {newestChange} = require('./lib/dated-windows');
const {addDays} = require('./lib/window-dates');

function readJsonIfPresent(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

/** The base path every route of this plugin sits under. */
const BASE = '/opportunity-navigator/for';
const ROUTES_MANIFEST = 'routes-manifest.json';
const FRONT_MODULE = 'opportunity-front.json';
/** The needs a deferred module is written for; `other` holds the rows that
 * answer none (listed only under "every kind"). */
const NEED_MODULES = [...NEED_VALUES, 'other'];

/** Route modules and deferred need chunks are held to validate-build's
 * route-chunk ceiling; refused here, with the module's name. */
const MODULE_GZIP_CEILING = 250 * 1024;

/**
 * Why each audience page has its own address, for the sitemap gate
 * (SITEMAP_ROUTE_CEILING in scripts/validate-build.mjs keeps every route
 * argued). One reason for all twelve, since they share it; each route
 * records it with its own count at build.
 */
const SINCE = '2026-10-30';
const REASON =
  'Who you are decides what you can get: a student plan needs proof of enrolment, a research allocation an affiliation. ' +
  'This page lists every free and low-cost offer made for this group, grouped by what you receive, each with who qualifies, ' +
  'how to apply, where and when — rows the Navigator held behind a second select set to "Prefer not to say".';

/** The routes, one per audience (all twelve values of plugins/lib/audience.js). */
const ROUTES = AUDIENCES.map((audience) => ({
  key: audience.key,
  path: `${BASE}/${audience.key}`,
  module: `opportunity-for-${audience.key}.json`,
  component: '@site/src/components/OpportunityAudience',
  since: SINCE,
  reason: REASON,
}));

/** The materials-index modules this plugin reads (written in contentLoaded). */
const GENERATED_INPUTS = {
  rows: 'opportunity-navigator-entries.json',
  landscape: 'landscape.json',
  facts: 'landscape-facts.json',
};

function readGenerated(generatedFilesDir) {
  const dir = path.join(generatedFilesDir, 'materials-index', 'default');
  const out = {};
  for (const [key, file] of Object.entries(GENERATED_INPUTS)) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      throw new Error(
        `opportunity-pages: ${path.relative(process.cwd(), full)} is missing. Register this plugin after ` +
          "'./plugins/materials-index.js'; it reads that plugin's output in allContentLoaded.",
      );
    }
    out[key] = JSON.parse(fs.readFileSync(full, 'utf8'));
  }
  return out;
}

/**
 * The tool guides' modules and the organizations, from the same pipeline
 * plugins/tool-experiences.js runs (that file says why each step is there).
 * About two seconds; required lazily so a test of the projections alone does
 * not load the Explore model.
 */
function readConnections(siteDir, generatedFilesDir) {
  const explore = require('./explore-pages');
  const {projectDiscovery} = require('./lib/explore-discovery');
  const {toolExperienceModules} = require('./lib/tool-experience');
  const {isLive} = require('./lib/row-state');
  const input = explore.readExploreInputs(siteDir, explore.readGenerated(generatedFilesDir));
  const model = explore.buildCheckedModel(input);
  const docSource = (href) => input.docSources[href] ?? '';
  const discovery = projectDiscovery(model, {
    allEntries: true,
    landscape: input.landscape,
    docPageLinks: input.docPageLinks,
    docSource,
    people: input.people,
    wordConfig: input.wordConfig,
    entities: input.entities,
    labels: {topics: input.vocab.topicLabels, tracks: input.vocab.trackLabels},
  });
  const docFiles = [];
  const collect = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (entry.name.startsWith('_')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(full);
      else if (/\.mdx?$/.test(entry.name)) {
        const relative = path.relative(path.join(siteDir, 'docs'), full).replace(/\\/g, '/');
        docFiles.push({relative, href: `/docs/${relative.replace(/\.mdx?$/, '').replace(/\/index$/, '')}`});
      }
    }
  };
  collect(path.join(siteDir, 'docs', 'tools'));
  const evidenceIds = new Set(model.evidence.rowIds.map((id) => `entry:${id}`));
  const catalogue = new Map(
    input.landscape.categories.flatMap((category) =>
      category.subcategories.flatMap((shelf) =>
        shelf.items.filter(isLive).map((item) => [item.id, {...item, facts: input.facts?.[item.id] ?? item.facts}]),
      ),
    ),
  );
  const toolGuides = toolExperienceModules({discovery, docFiles, evidenceIds, catalogue, people: input.people ?? [], docSource})
    .map((module) => module.data)
    .filter(Boolean);
  const organizations = Object.values(discovery.nodes).filter((node) => node.kind === 'organization');
  return {toolGuides, organizations, frontMatter: (permalink, field) => frontMatterField(docSource(permalink), field)};
}

/** Only the shelf groups a page's starts read: {shelf: {groups: [{key, question, starts}]}}. */
function shelvesFor(shelves, rows) {
  const used = new Set(rows.map((offer) => offer.question?.key).filter(Boolean));
  for (const keys of Object.values(HOME_QUESTIONS)) for (const key of keys) used.add(key);
  const out = {};
  for (const [shelf, info] of Object.entries(shelves)) {
    const groups = info.groups
      .filter((group) => used.has(`${shelf}/${group.key}`))
      .map(({key, question, starts}) => ({key, question, starts}));
    if (groups.length) out[shelf] = {groups};
  }
  return out;
}

/** A guide page's title, as a link's words (guideLabel), from its front
 * matter; a path that names no page fails the build here, not on the page. */
function guideTitle(siteDir, permalink) {
  const base = path.join(siteDir, permalink.replace(/^\//, ''));
  const file = [`${base}.md`, `${base}.mdx`, path.join(base, 'index.md'), path.join(base, 'index.mdx')].find((candidate) => fs.existsSync(candidate));
  if (!file) throw new Error(`opportunity-pages: AUDIENCE_GUIDES names ${permalink}, which is no page under docs/`);
  const title = frontMatterField(fs.readFileSync(file, 'utf8'), 'title');
  if (!title) throw new Error(`opportunity-pages: ${path.relative(siteDir, file)} has no title`);
  return guideLabel(title);
}

/** The first YYYY-MM-DD of a recorded deadline. */
function deadlineDay(access) {
  return /^\s*(\d{4}-\d{2}-\d{2})/.exec(typeof access?.deadline === 'string' ? access.deadline : '')?.[1] ?? null;
}

/**
 * Everything this plugin writes, from the files on disk. Exported for
 * scripts/test-opportunity-pages.mjs, which checks it against the records.
 * `statesAnywhereOnEarth` is scripts/lib/deadline-clock.mjs's own test, as
 * time-pages reads it, so the Navigator and /closing-soon give the same
 * windows an extra day.
 */
async function buildOpportunityData(siteDir, generatedFilesDir, connections = readConnections(siteDir, generatedFilesDir)) {
  const {statesAnywhereOnEarth} = await import(path.join(siteDir, 'scripts', 'lib', 'deadline-clock.mjs'));
  const generated = readGenerated(generatedFilesDir);
  const {offers, shelves} = projectOffers({
    rows: generated.rows,
    landscape: generated.landscape,
    facts: generated.facts,
    toolGuides: connections.toolGuides,
    organizations: connections.organizations,
    frontMatter: connections.frontMatter,
    anywhereOnEarth: statesAnywhereOnEarth,
  });
  // The catalogue's own day (as Closing soon's): a row dated before it is
  // passed before any reader's clock is known (review 2, 2026-11-12).
  const updated = newestChange({
    raw: JSON.parse(fs.readFileSync(path.join(siteDir, 'data', 'landscape.json'), 'utf8')),
    landscape: generated.landscape,
    registry: readJsonIfPresent(path.join(siteDir, 'data', 'retired-ids.json')),
  });
  for (const offer of offers) {
    const day = deadlineDay(offer.access);
    // An Anywhere-on-Earth deadline is open until the day after its date.
    const last = day && offer.aoe && ['deadline', 'closing'].includes(offer.access.status) ? addDays(day, 1) : day;
    if (updated && day && last < updated) offer.datePassed = true;
  }
  const anyone = audienceRows(offers, 'anyone').length;
  const audiences = ROUTES.map((route) => {
    const rows = audienceRows(offers, route.key);
    const guide = AUDIENCE_GUIDES[route.key] ?? {};
    return {
      route,
      rows,
      guides: (guide.pages ?? []).map((to) => ({to, title: guideTitle(siteDir, to)})),
      needs: guide.needs ?? [],
      anyone: route.key === 'anyone' ? 0 : anyone,
    };
  });
  const needs = NEED_MODULES.map((need) => ({
    need,
    rows: offers.filter((offer) => (need === 'other' ? offer.need === null : offer.need === need)),
  }));
  const front = {
    total: offers.length,
    doors: AUDIENCES.map((audience) => doorFor(audience.key, offers, shelves)),
    needs: needs.filter(({need}) => need !== 'other').map(({need, rows}) => ({need, count: rows.length})),
    // Every dated window in the Navigator's scope, soonest first; the
    // reader's clock picks the next three after mount.
    windows: offers
      .filter((offer) => deadlineDay(offer.access) !== null && ['deadline', 'closing', 'cohort'].includes(offer.access.status))
      .map((offer) => ({id: offer.id, title: offer.title, permalink: offer.permalink, date: deadlineDay(offer.access), cost: offer.cost, status: offer.access.status, ...(offer.dateMeans ? {means: offer.dateMeans} : {}), ...(offer.aoe ? {aoe: true} : {}), audience: offer.access.audience}))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.title.localeCompare(b.title, 'en'))),
    catalogue: offers.map(slimOffer),
    kinds: KINDS,
  };
  return {offers, shelves, audiences, needs, front};
}

function checkedJson(name, data) {
  const json = JSON.stringify(data);
  const gzip = zlib.gzipSync(json, {level: 9}).length;
  if (gzip > MODULE_GZIP_CEILING) {
    throw new Error(
      `opportunity-pages: ${name} is ${(gzip / 1024).toFixed(1)} KiB gzip, over the ${MODULE_GZIP_CEILING / 1024} KiB route-chunk ceiling`,
    );
  }
  return {json, gzip};
}

/** What validate-build reads: each route, the reason it argued, its rows. */
function routesManifest(counts = {}) {
  return {
    routes: ROUTES.map((route) => ({
      path: route.path,
      since: route.since,
      reason: route.reason,
      ...(counts[route.key] !== undefined ? {rows: counts[route.key]} : {}),
    })),
  };
}

/**
 * The sitemap against what this plugin registered, for
 * scripts/validate-build.mjs — the same contract as time-pages'
 * sitemapTimeProblems: the ceiling may rise by exactly the routes declared
 * here, registered in this build and present in the sitemap.
 */
function sitemapOpportunityProblems({manifest, sitemapPaths, routes = ROUTES}) {
  const problems = [];
  const declared = routes.map((route) => route.path);
  if (!manifest) {
    return {routes: [], problems: [`opportunity-pages declares ${declared.length} routes but the build left no ${ROUTES_MANIFEST}: build before validating`]};
  }
  const registered = (manifest.routes ?? []).map((route) => route.path);
  if (JSON.stringify(registered) !== JSON.stringify(declared)) {
    problems.push(`${ROUTES_MANIFEST} lists [${registered.join(', ')}] but plugins/opportunity-pages.js declares [${declared.join(', ')}]: the build is stale, rebuild`);
  }
  for (const route of manifest.routes ?? []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(route.since ?? '') || typeof route.reason !== 'string' || route.reason.trim().length < 40) {
      problems.push(`opportunity-pages route '${route.path}' was registered with no dated sitemap reason`);
    }
  }
  const inSitemap = new Set(sitemapPaths.map((p) => (p.length > 1 ? p.replace(/\/+$/, '') : p)));
  const missing = declared.filter((p) => !inSitemap.has(p));
  if (missing.length > 0) problems.push(`sitemap.xml is missing ${missing.join(', ')}, which opportunity-pages registered`);
  return {routes: declared.filter((p) => inSitemap.has(p) && registered.includes(p)), problems};
}

/** The routes the browser suite visits without JavaScript, relative to the
 * baseURL, with the text floor each paints. */
const E2E_ROUTES = ROUTES.map((route) => ({path: route.path.slice(1), key: route.key, name: `opportunities for ${route.key}`, minChars: 1500}));

function opportunityPagesPlugin(context) {
  return {
    name: 'opportunity-pages',
    getPathsToWatch() {
      return [
        path.join(context.siteDir, 'data', 'landscape-source', '**', '*.json'),
        path.join(context.siteDir, 'data', 'people.json'),
        path.join(context.siteDir, 'design', 'explore', 'explore-words.yml'),
        path.join(context.siteDir, 'plugins', 'lib', 'opportunity-offers.js'),
        path.join(context.siteDir, 'plugins', 'lib', 'opportunity-audiences.js'),
        path.join(context.siteDir, 'data', 'navigator-picks.json'),
      ];
    },
    async allContentLoaded({actions}) {
      const data = await buildOpportunityData(context.siteDir, context.generatedFilesDir);
      const counts = {};
      for (const {route, rows, guides, needs, anyone} of data.audiences) {
        counts[route.key] = rows.length;
        const {json, gzip} = checkedJson(route.module, {
          audience: route.key,
          rows,
          guides,
          needs,
          anyone,
          shelves: shelvesFor(data.shelves, rows),
          kinds: KINDS,
        });
        const dataModule = await actions.createData(route.module, json);
        actions.addRoute({
          path: normalizeUrl([context.baseUrl, route.path]),
          component: route.component,
          modules: {data: dataModule},
          exact: true,
        });
        console.log(`opportunity-pages: ${route.path} — ${rows.length} rows, ${(gzip / 1024).toFixed(1)} KiB gzip`);
      }
      for (const {need, rows} of data.needs) {
        const name = `opportunity-need-${need}.json`;
        const {json} = checkedJson(name, {need, rows, shelves: shelvesFor(data.shelves, rows)});
        await actions.createData(name, json);
      }
      const front = checkedJson(FRONT_MODULE, data.front);
      await actions.createData(FRONT_MODULE, front.json);
      await actions.createData(ROUTES_MANIFEST, JSON.stringify(routesManifest(counts)));
      console.log(
        `opportunity-pages: ${data.offers.length} offers, ${data.offers.filter((offer) => offer.tools).length} linked from a tool guide; ` +
          `front ${(front.gzip / 1024).toFixed(1)} KiB gzip`,
      );
    },
  };
}

// Helpers ride on the plugin function, as in time-pages.js, so
// scripts/validate-build.mjs and the specs can read them.
opportunityPagesPlugin.ROUTES = ROUTES;
opportunityPagesPlugin.ROUTES_MANIFEST = ROUTES_MANIFEST;
opportunityPagesPlugin.E2E_ROUTES = E2E_ROUTES;
opportunityPagesPlugin.NEED_MODULES = NEED_MODULES;
opportunityPagesPlugin.buildOpportunityData = buildOpportunityData;
opportunityPagesPlugin.readConnections = readConnections;
opportunityPagesPlugin.routesManifest = routesManifest;
opportunityPagesPlugin.sitemapOpportunityProblems = sitemapOpportunityProblems;

module.exports = opportunityPagesPlugin;
