// /closing-soon and /new: the catalogue's own dates, as two pages a reader can
// act on, plus the homepage's "What's new" strip and one calendar file per
// dated window.
//
// WHAT IT WRITES (.docusaurus/time-pages/default/):
//   closing-soon.json     every dated window, soonest first — the route module
//                         of /closing-soon (src/components/ClosingSoon)
//   recently-added.json   the 30 days of additions up to the newest one — the
//                         route module of /new (src/components/RecentlyAdded)
//   hub-pulse.json        about 8 KB (with the next deadlines named since
//                         2026-10-25, and five of the newest additions and
//                         the newest Updates post's description since
//                         2026-11-11) for src/components/HubPulse, which
//                         the homepage imports (its own chunk, like
//                         landscape-summary.json)
//   routes-manifest.json  what this plugin registered and the reason each route
//                         argues, for scripts/validate-build.mjs's sitemap gate
// and, at postBuild, build/closing-soon/<id>.ics for each window and
// build/closing-soon/all-dates.ics with every one of them.
//
// The projections are plugins/lib/dated-windows.js (pure; tested by
// scripts/test-hub-time.mjs); the day arithmetic and words are
// plugins/lib/window-dates.js and plugins/lib/day-words.js, shared with the
// browser. This file only reads files, registers routes and writes the
// calendars.
//
// THE BUILD READS NO CLOCK. Every dated window is in the list and in the
// calendar, passed or not; the reader's clock regroups them after the page
// mounts. Rebuilt on another day with the same data, every byte this plugin
// writes is the same.
//
// ORDER. It reads what plugins/materials-index.js wrote, in allContentLoaded,
// exactly as entity-pages.js and explore-pages.js do, so docusaurus.config.ts
// registers it after that plugin.
//
// Routes live at the site root, not under /docs/, like /learning and /people:
// they are views over the catalogue, not documents in it.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const yaml = require('js-yaml');
const {normalizeUrl} = require('@docusaurus/utils');
const {datedWindows, hubPulse, icsCalendar, icsPath, ICS_ALL_PATH, newestChange, recentlyAdded} = require('./lib/dated-windows');

/**
 * The routes this plugin adds, each with the argument for its place in the
 * sitemap — the rule SITEMAP_ROUTE_CEILING in scripts/validate-build.mjs keeps
 * for every route outside /explore. That gate raises its ceiling by exactly
 * the routes this plugin records in routes-manifest.json, and fails if the
 * sitemap and the manifest disagree, so adding a route here is argued once,
 * here, and nowhere else.
 */
const ROUTES = [
  {
    path: '/closing-soon',
    module: 'closing-soon.json',
    component: '@site/src/components/ClosingSoon',
    since: '2026-10-17',
    reason:
      'Lists every dated window on the map in date order — 94 deadlines, cohorts and closing dates across 15 shelves and three pillars, which no shelf page, filter or Navigator view showed together, so windows closing that week sat in a closed fold.',
  },
  {
    path: '/new',
    module: 'recently-added.json',
    component: '@site/src/components/RecentlyAdded',
    since: '2026-10-17',
    reason:
      'Lists what the catalogue added lately, newest first: 3,436 rows carry an added date that no page showed, so a returning reader could not see what changed and a first-time reader could not see that the catalogue is kept up.',
  },
];

/** Every module a route ships whole to the reader is held to validate-build's
 * route-chunk ceiling, which cannot be waived for a generated module, so it is
 * refused here with the route's name rather than there with a chunk hash. */
const MODULE_GZIP_CEILING = 250 * 1024;
const PULSE_MODULE = 'hub-pulse.json';
const ROUTES_MANIFEST = 'routes-manifest.json';

/** The generated materials-index modules this plugin reads. */
const GENERATED_INPUTS = {
  landscape: 'landscape.json',
  facts: 'landscape-facts.json',
  sectionPages: 'shelf-section-pages.json',
};

function readGenerated(generatedFilesDir) {
  const dir = path.join(generatedFilesDir, 'materials-index', 'default');
  const out = {};
  for (const [key, file] of Object.entries(GENERATED_INPUTS)) {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      throw new Error(
        `time-pages: ${path.relative(process.cwd(), full)} is missing. Register this plugin after ` +
          "'./plugins/materials-index.js'; it reads that plugin's output in allContentLoaded.",
      );
    }
    out[key] = JSON.parse(fs.readFileSync(full, 'utf8'));
  }
  return out;
}

/**
 * Everything the three modules hold, from the files on disk. `anywhereOnEarth`
 * is scripts/lib/deadline-clock.mjs's own test, so the page, the calendar and
 * the daily deadline audit agree on which windows run on Anywhere-on-Earth
 * time.
 */
async function buildTimeData(siteDir, generated) {
  const {statesAnywhereOnEarth} = await import(path.join(siteDir, 'scripts', 'lib', 'deadline-clock.mjs'));
  const raw = JSON.parse(fs.readFileSync(path.join(siteDir, 'data', 'landscape.json'), 'utf8'));
  const registryFile = path.join(siteDir, 'data', 'retired-ids.json');
  const registry = fs.existsSync(registryFile) ? JSON.parse(fs.readFileSync(registryFile, 'utf8')) : {};
  const windows = datedWindows({
    landscape: generated.landscape,
    sectionPages: generated.sectionPages,
    facts: generated.facts,
    anywhereOnEarth: statesAnywhereOnEarth,
  });
  const recent = recentlyAdded({landscape: generated.landscape, raw, sectionPages: generated.sectionPages});
  const updated = newestChange({raw, landscape: generated.landscape, registry});
  // A language by its own name, as /new's rows say it (RecentlyAdded's
  // languageWords): the endonym, else the English label, else the code.
  const readData = (name) => JSON.parse(fs.readFileSync(path.join(siteDir, 'src', 'data', name), 'utf8'));
  const endonyms = readData('languageEndonyms.json');
  const labels = readData('languageLabels.json');
  const languageName = (code) => endonyms[code] ?? endonyms[String(code).split('-')[0]] ?? labels[code] ?? code;
  return {
    windows,
    closingSoon: {windows, updated},
    recent: {...recent, updated},
    pulse: hubPulse({windows, recent, updated, languageName, dispatch: newestDispatch(siteDir)}),
  };
}

/**
 * The newest Updates post's day and its own description (its front matter),
 * for the homepage's "Latest update" (2026-11-11). The blog plugin's
 * recent-posts list, which the homepage already reads for the title and the
 * address, carries no description; the homepage joins the two by the day, so
 * a post this function does not see (a draft or unlisted one) shows no
 * borrowed sentence. Null when there is no post with a description.
 */
function newestDispatch(siteDir) {
  const dir = path.join(siteDir, 'blog');
  if (!fs.existsSync(dir)) return null;
  const posts = fs
    .readdirSync(dir)
    .map((name) => /^(\d{4}-\d{2}-\d{2})-.+\.mdx?$/.exec(name))
    .filter(Boolean)
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
  for (const [name, date] of posts) {
    const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(dir, name), 'utf8'));
    const meta = front ? yaml.load(front[1]) ?? {} : {};
    if (meta.draft || meta.unlisted) continue;
    const summary = typeof meta.description === 'string' ? meta.description.trim() : '';
    return summary ? {date, summary} : null;
  }
  return null;
}

function checkedModule(route, data) {
  const json = JSON.stringify(data);
  const gzip = zlib.gzipSync(json, {level: 9}).length;
  if (gzip > MODULE_GZIP_CEILING) {
    throw new Error(
      `time-pages: ${route.module} (${route.path}) is ${(gzip / 1024).toFixed(1)} KiB gzip, over the ${MODULE_GZIP_CEILING / 1024} KiB route-chunk ceiling`,
    );
  }
  return {json, gzip};
}

/** What validate-build reads: each route and the reason it argued. */
function routesManifest(routes = ROUTES) {
  return {routes: routes.map((route) => ({path: route.path, since: route.since, reason: route.reason}))};
}

/**
 * The sitemap against what this plugin registered, for scripts/validate-build.mjs.
 * Pure, so the rules are tested on fixtures (scripts/test-hub-time.mjs).
 *
 * @param manifest      routes-manifest.json from the build's .docusaurus, or
 *                      null when there is none
 * @param sitemapPaths  every sitemap URL's path after the baseUrl
 * @returns {routes: [path], problems: [message]} — `routes` is what the
 *   ceiling may rise by: exactly the routes this plugin declares, registered
 *   and in the sitemap.
 */
function sitemapTimeProblems({manifest, sitemapPaths, routes = ROUTES}) {
  const problems = [];
  const declared = routes.map((route) => route.path);
  if (!manifest) {
    return {routes: [], problems: [`time-pages declares ${declared.join(', ')} but the build left no ${ROUTES_MANIFEST}: build before validating`]};
  }
  const registered = (manifest.routes ?? []).map((route) => route.path);
  if (JSON.stringify(registered) !== JSON.stringify(declared)) {
    problems.push(`${ROUTES_MANIFEST} lists [${registered.join(', ')}] but plugins/time-pages.js declares [${declared.join(', ')}]: the build is stale, rebuild`);
  }
  for (const route of manifest.routes ?? []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(route.since ?? '') || typeof route.reason !== 'string' || route.reason.trim().length < 40) {
      problems.push(`time-pages route '${route.path}' was registered with no dated sitemap reason`);
    }
  }
  const inSitemap = new Set(sitemapPaths.map((p) => (p.length > 1 ? p.replace(/\/+$/, '') : p)));
  const missing = declared.filter((p) => !inSitemap.has(p));
  if (missing.length > 0) problems.push(`sitemap.xml is missing ${missing.join(', ')}, which time-pages registered`);
  return {routes: declared.filter((p) => inSitemap.has(p) && registered.includes(p)), problems};
}

/** The routes the browser suite visits, relative to the baseURL, with the
 * text floor each paints without JavaScript. */
const E2E_ROUTES = [
  {path: 'closing-soon', name: 'closing soon', minChars: 4000},
  {path: 'new', name: 'recently added', minChars: 4000},
];

function timePagesPlugin(context) {
  let windows = [];
  return {
    name: 'time-pages',
    getPathsToWatch() {
      return [
        path.join(context.siteDir, 'data', 'landscape.json'),
        path.join(context.siteDir, 'data', 'retired-ids.json'),
        path.join(context.siteDir, 'docs', '**', '*.{md,mdx}'),
        path.join(context.siteDir, 'blog', '*.{md,mdx}'),
        path.join(context.siteDir, 'plugins', 'lib', 'dated-windows.js'),
        path.join(context.siteDir, 'plugins', 'lib', 'window-dates.js'),
        path.join(context.siteDir, 'plugins', 'lib', 'day-words.js'),
      ];
    },
    async allContentLoaded({actions}) {
      const data = await buildTimeData(context.siteDir, readGenerated(context.generatedFilesDir));
      windows = data.windows;
      const modules = {'closing-soon.json': data.closingSoon, 'recently-added.json': data.recent};
      for (const route of ROUTES) {
        const {json, gzip} = checkedModule(route, modules[route.module]);
        const dataModule = await actions.createData(route.module, json);
        actions.addRoute({
          path: normalizeUrl([context.baseUrl, route.path]),
          component: route.component,
          modules: {data: dataModule},
          exact: true,
        });
        console.log(`time-pages: ${route.path} — ${route.module} ${(gzip / 1024).toFixed(1)} KiB gzip`);
      }
      await actions.createData(PULSE_MODULE, JSON.stringify(data.pulse));
      await actions.createData(ROUTES_MANIFEST, JSON.stringify(routesManifest()));
      console.log(
        `time-pages: ${data.windows.length} dated windows, ${data.recent.total} rows added ${data.recent.from} to ${data.recent.to}, catalogue updated ${data.pulse.updated}`,
      );
    },
    // One calendar file per window, and one with all of them. Static files,
    // so a reader can add a date without an account, a sign-in or any script.
    async postBuild({outDir, siteConfig}) {
      const site = `${siteConfig.url}${siteConfig.baseUrl}`.replace(/\/$/, '');
      fs.mkdirSync(path.join(outDir, 'closing-soon'), {recursive: true});
      for (const window of windows) {
        fs.writeFileSync(path.join(outDir, icsPath(window)), icsCalendar([window], site, window.name));
      }
      fs.writeFileSync(
        path.join(outDir, ICS_ALL_PATH),
        icsCalendar(windows, site, 'AI Coding for All — dated windows'),
      );
      console.log(`time-pages: wrote ${windows.length + 1} calendar files under closing-soon/`);
    },
  };
}

// Helpers ride on the plugin function, as in explore-pages.js, so
// scripts/validate-build.mjs and the specs can read them.
timePagesPlugin.ROUTES = ROUTES;
timePagesPlugin.ROUTES_MANIFEST = ROUTES_MANIFEST;
timePagesPlugin.E2E_ROUTES = E2E_ROUTES;
timePagesPlugin.GENERATED_INPUTS = GENERATED_INPUTS;
timePagesPlugin.buildTimeData = buildTimeData;
timePagesPlugin.newestDispatch = newestDispatch;
timePagesPlugin.readGenerated = readGenerated;
timePagesPlugin.routesManifest = routesManifest;
timePagesPlugin.sitemapTimeProblems = sitemapTimeProblems;

module.exports = timePagesPlugin;
