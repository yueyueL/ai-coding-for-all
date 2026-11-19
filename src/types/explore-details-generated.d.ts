// Written by plugins/explore-details.js: one dynamic import per detail bucket
// (plugins/lib/explore-detail-buckets.js decides a node's bucket).
declare module '@generated/explore-details/default/explore-detail-loaders.js' {
  const loaders: ReadonlyArray<() => Promise<{default: Record<string, import('@site/src/components/ExploreDiscovery').DiscoveryDetail>}>>;
  export default loaders;
}
