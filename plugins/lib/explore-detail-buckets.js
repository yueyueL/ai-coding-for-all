// Shared by the build and the browser: which chunk holds a node's Explore
// details. Stable node ids keep a node in the same small chunk when others are
// added (the same FNV-1a scheme as plugins/lib/people-evidence-buckets.js).
const EXPLORE_DETAIL_BUCKETS = 24;
function exploreDetailBucket(id) {
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
  return hash % EXPLORE_DETAIL_BUCKETS;
}
function exploreDetailLoaders() {
  return 'export default [\n' + Array.from({length: EXPLORE_DETAIL_BUCKETS}, (_, bucket) =>
    `  () => import(/* webpackChunkName: "explore-detail.${bucket}" */ "./explore-detail-${bucket}.json"),`,
  ).join('\n') + '\n];\n';
}
module.exports = {EXPLORE_DETAIL_BUCKETS, exploreDetailBucket, exploreDetailLoaders};
