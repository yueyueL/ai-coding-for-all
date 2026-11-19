'use strict';

// /explore's node details, loaded when a reader opens a node.
//
// The /explore route ships a small index (every node's name, kind, link and
// one line, for the words and the find box). What a node's panel shows — its
// typed connections, maker, official link, "Open full page" destination and
// the next ring of words — lives here, in small bucketed chunks, one request
// per opened bucket (plugins/lib/explore-detail-buckets.js). This is the
// pattern People evidence already uses. Its own build-data namespace: these
// are not Explore views or routes.

const path = require('node:path');
const explore = require('./explore-pages');
const {resolveExploreLinks} = require('./lib/explore-model');
const {projectDiscoveryWithDetails} = require('./lib/explore-discovery-input');
const {EXPLORE_DETAIL_BUCKETS, exploreDetailBucket, exploreDetailLoaders} = require('./lib/explore-detail-buckets');

function exploreLinksFor(model, input) {
  return resolveExploreLinks({
    routes: explore.planRoutes(explore.VIEWS, model),
    topicKeys: model.topicKeys,
    topicRoutes: input.vocab.topicRoutes,
    glossaryPermalink: model.glossaryPermalink,
    securityTopic: model.security.topic,
  });
}

function detailBuckets(details) {
  const buckets = Array.from({length: EXPLORE_DETAIL_BUCKETS}, () => ({}));
  for (const id of Object.keys(details).sort()) buckets[exploreDetailBucket(id)][id] = details[id];
  return buckets;
}

module.exports = function exploreDetails(context) {
  return {
    name: 'explore-details',
    getPathsToWatch: () => [
      path.join(context.siteDir, 'design', 'explore', '*.yml'),
      path.join(context.siteDir, 'data', 'landscape-source', '**', '*.json'),
      path.join(context.siteDir, 'docs', '**', '*.md*'),
    ],
    // allContentLoaded: it reads what materials-index wrote, as explore-pages does.
    async allContentLoaded({actions}) {
      const input = explore.readExploreInputs(context.siteDir, explore.readGenerated(context.generatedFilesDir));
      const model = explore.buildCheckedModel(input);
      const {details} = projectDiscoveryWithDetails(model, input, exploreLinksFor(model, input), {siteDir: context.siteDir});
      const buckets = detailBuckets(details);
      await Promise.all([
        actions.createData('explore-detail-loaders.js', exploreDetailLoaders()),
        ...buckets.map((bucket, index) => actions.createData(`explore-detail-${index}.json`, JSON.stringify(bucket))),
      ]);
      console.log(`explore-details: ${Object.keys(details).length} nodes in ${EXPLORE_DETAIL_BUCKETS} buckets`);
    },
  };
};

module.exports.detailBuckets = detailBuckets;
module.exports.exploreLinksFor = exploreLinksFor;
