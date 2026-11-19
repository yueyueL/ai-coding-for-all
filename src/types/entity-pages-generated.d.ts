// Created by plugins/entity-pages.js during plugin loading. `npm run check`
// clears `.docusaurus` before running `tsc`, so the declaration has to exist
// independently of that generated cache.
//
// The type is deliberately narrow: /materials imports this module only to say
// how many organisations /made-by describes, and a wider type would invite a
// landing page to pull the whole registry into its bundle for one number.
declare module '@generated/entity-pages/default/entity-index.json' {
  const index: {entities: {slug: string}[]};
  export default index;
}
