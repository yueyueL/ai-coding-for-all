// Generated data for the two pillar overview pages, /docs/learn and
// /docs/opportunities. Their sections used to be typed into Markdown: a
// count, a list of picks, a "such as A, B and C". Each went stale the day a
// row was added. Now the pages import one JSON module each, projected here
// from the same rows the maps they link to filter:
//
//   learn-overview.json          plugins/lib/learn-overview.js, from
//                                learning-index.json (the /learning rows)
//   opportunities-overview.json  plugins/lib/opportunities-overview.js, from
//                                opportunity-navigator-entries.json (the
//                                Opportunity Navigator rows)
//
// so a page that says "N on the Learning map" promises the number that map
// then shows. Read in allContentLoaded, after materials-index has written its
// files in contentLoaded (the same order plugins/entity-pages.js relies on).
// The pages import @generated/pillar-overviews/default/<file>.

const fs = require('fs');
const path = require('path');
const {projectLearnOverview} = require('./lib/learn-overview.js');
const {projectOpportunitiesOverview} = require('./lib/opportunities-overview.js');

const omitNulls = (_key, value) => (value === null ? undefined : value);

function materialsReader(generatedFilesDir) {
  const dir = path.join(generatedFilesDir, 'materials-index', 'default');
  return (file) => {
    const full = path.join(dir, file);
    if (!fs.existsSync(full)) {
      throw new Error(
        `pillar-overviews: materials-index has not written ${file} yet. ` +
          "Register this plugin after './plugins/materials-index.js'.",
      );
    }
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  };
}

module.exports = function pillarOverviewsPlugin(context) {
  return {
    name: 'pillar-overviews',
    getPathsToWatch() {
      return [
        path.join(context.siteDir, 'docs', 'learn', '**', '*.{md,mdx}'),
        path.join(context.siteDir, 'docs', 'opportunities', '**', '*.{md,mdx}'),
        path.join(context.siteDir, 'data', 'landscape.json'),
        // The Featured picks the short answer names (suggestedStarts).
        path.join(context.siteDir, 'data', 'navigator-picks.json'),
      ];
    },
    async allContentLoaded({actions}) {
      const {createData} = actions;
      const read = materialsReader(context.generatedFilesDir);
      const input = {siteDir: context.siteDir, read};

      const learn = projectLearnOverview(input);
      const opportunities = projectOpportunitiesOverview(input);
      const learnJson = JSON.stringify(learn, omitNulls);
      const opportunitiesJson = JSON.stringify(opportunities, omitNulls);
      await Promise.all([
        createData('learn-overview.json', learnJson),
        createData('opportunities-overview.json', opportunitiesJson),
      ]);
      const kib = (text) => (Buffer.byteLength(text) / 1024).toFixed(1);
      console.log(
        `pillar-overviews: learn-overview.json ${kib(learnJson)} KiB, ` +
          `opportunities-overview.json ${kib(opportunitiesJson)} KiB`,
      );
    },
  };
};
