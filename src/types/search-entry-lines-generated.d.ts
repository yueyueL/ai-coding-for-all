// Written by plugins/search-entry-lines.js: one dynamic import per bucket of
// catalogue rows' one-line summaries (plugins/lib/search-entry-line-buckets.js
// decides a row's bucket).
declare module '@generated/search-entry-lines/default/search-entry-line-loaders.js' {
  const loaders: ReadonlyArray<() => Promise<{default: Record<string, string>}>>;
  export default loaders;
}
