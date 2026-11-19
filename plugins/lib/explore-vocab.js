// The closed vocabularies the /explore model needs, read from the TypeScript
// modules that own them — never retyped.
//
// The model orders topics the way TOPIC_LABELS lists them (a tie-break and the
// order every list prints in), treats each TOPIC_ROUTES page as "the Hub's
// ordered route for this area", counts the learning ladder over LEVEL_ORDER
// (the levels /learning?level= filters by), and names people under an area
// through the /people starter lanes — each lane's own homeQuery.topic, plus
// only the extensions registry.startForTopics adds. All of these live in
// src/lib/*.ts, which a CommonJS build plugin
// cannot require, so this runs them under Node's type stripping — the
// technique plugins/people-evidence.js already uses for peopleFilter.ts, and
// the runtime every unit test in scripts/ already requires. Only KEYS and route
// targets come back: labels stay on the React side, where the components import
// them from the same files.
//
// Not pure (it starts a Node process), which is why it is not part of
// explore-model.js: the plugin and scripts/test-explore.mjs call it and hand
// the result to buildExploreModel as `vocab`.
//
// DATED LIFECYCLES. Which lifecycles end on their date is a rule that lives in
// ONE function, datePassed in src/lib/datePassed.ts, which every map and card
// uses to mark a passed window. It is not a list anyone exports, so rather than
// retype it this asks datePassed itself: each lifecycle the catalogue carries
// is tried with a date long gone and a reader far in the future, and the ones
// it marks are dated. The model then never counts such a row as standing, and
// the registry checker refuses one in opportunities.standingLifecycles.

const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

/** Well before and well after any real window: datePassed marks the probe
 * exactly when the lifecycle is one whose date ends it. */
const PROBE_DATE = '0001-01-01';
const PROBE_TODAY = '9999-12-31';

/**
 * @param {string} siteDir
 * @param {{lifecycles?: string[]}} [options]  every lifecycle value the
 *   catalogue carries (lifecyclesIn below); only these are probed.
 * @returns {{
 *   topicKeys: string[],            // TOPIC_LABELS, in its declared order
 *   skillKeys: string[],            // SKILL_LABELS, in its declared order
 *   topicRoutes: Record<string, string>, // TOPIC_ROUTES[key].to
 *   levelKeys: string[],            // LEVEL_ORDER (src/lib/learningFilter.ts)
 *   purposeKeys: string[],          // PURPOSE_LABELS, in its declared order
 *   starterLanes: string[],         // STARTER_LANES keys, in lane order
 *   starterLaneHomeTopics: Record<string, string | null>,
 *                                   // each lane's homeQuery.topic, or null
 *                                   // when its home query names no topic
 *   lifecyclesProbed: string[],     // `lifecycles`, deduplicated and sorted
 *   datedLifecycles: string[],      // of those, the ones datePassed marks
 *   languageNames: string[],        // src/data/languageLabels.json's names,
 *                                   // without a script or country in
 *                                   // brackets ("Portuguese (Brazil)" →
 *                                   // "Portuguese"), sorted, once each
 *   countryNames: string[],         // every country data/regions.json files,
 *                                   // sorted
 * }}
 */
function readExploreVocab(siteDir, {lifecycles = []} = {}) {
  const lib = (name) => JSON.stringify(path.join(siteDir, 'src', 'lib', name));
  const probe = JSON.stringify([...new Set(lifecycles)].sort());
  const source = `
    import {pathToFileURL} from 'node:url';
    const load = (file) => import(pathToFileURL(file).href);
    const {TOPIC_LABELS, SKILL_LABELS} = await load(${lib('landscapeFilter.ts')});
    const {TRACK_LABELS} = await load(${lib('trackLabels.ts')});
    const {TOPIC_ROUTES} = await load(${lib('topicRoutes.ts')});
    const {LEVEL_ORDER} = await load(${lib('learningFilter.ts')});
    const {PURPOSE_LABELS, STARTER_LANES} = await load(${lib('peopleFilter.ts')});
    const {datePassed} = await load(${lib('datePassed.ts')});
    process.stdout.write(JSON.stringify({
      topicKeys: Object.keys(TOPIC_LABELS),
      topicLabels: TOPIC_LABELS,
      trackLabels: TRACK_LABELS,
      skillKeys: Object.keys(SKILL_LABELS),
      topicRoutes: Object.fromEntries(Object.entries(TOPIC_ROUTES).map(([key, route]) => [key, route.to])),
      levelKeys: [...LEVEL_ORDER],
      purposeKeys: Object.keys(PURPOSE_LABELS),
      starterLanes: STARTER_LANES.map((lane) => lane.key),
      starterLaneHomeTopics: Object.fromEntries(
        STARTER_LANES.map((lane) => [lane.key, lane.homeQuery?.topic ?? null]),
      ),
      lifecyclesProbed: ${probe},
      datedLifecycles: ${probe}.filter((lifecycle) =>
        datePassed({lifecycle, lifecycleDate: ${JSON.stringify(PROBE_DATE)}}, ${JSON.stringify(PROBE_TODAY)}),
      ),
    }));
  `;
  const out = execFileSync(
    process.execPath,
    [
      '--experimental-strip-types',
      '--disable-warning=ExperimentalWarning',
      '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
      '--input-type=module',
      '-e',
      source,
    ],
    {cwd: siteDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']},
  );
  return {...JSON.parse(out), ...readPlaceNames(siteDir)};
}

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The languages and countries a "Start with" reason line may name (the
 * model puts such a pick after the language-neutral ones): the language
 * names /learning labels its filter with, and the countries the regions file
 * groups programmes by. Read, never retyped. */
function readPlaceNames(siteDir) {
  const read = (...parts) => JSON.parse(fs.readFileSync(path.join(siteDir, ...parts), 'utf8'));
  const labels = read('src', 'data', 'languageLabels.json');
  const regions = read('data', 'regions.json').regions ?? {};
  const languageNames = [...new Set(Object.values(labels).map((label) => String(label).replace(/\s*\(.*\)\s*$/, '').trim()))]
    .filter(Boolean)
    .sort(byCodeUnit);
  const countryNames = [...new Set(Object.values(regions).flatMap((region) => region.countries ?? []))].sort(byCodeUnit);
  return {languageNames, countryNames};
}

/** Every lifecycle value a row of the generated landscape join carries, sorted:
 * the candidates readExploreVocab asks datePassed about. */
function lifecyclesIn(landscape) {
  const values = new Set();
  for (const category of landscape?.categories ?? []) {
    for (const sub of category.subcategories ?? []) {
      for (const item of sub.items ?? []) if (typeof item.lifecycle === 'string') values.add(item.lifecycle);
    }
  }
  return [...values].sort();
}

module.exports = {readExploreVocab, lifecyclesIn, PROBE_DATE, PROBE_TODAY};
