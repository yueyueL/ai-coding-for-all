// Written by plugins/entity-pages.js (makersByPage) during plugin loading:
// which organization page lists each docs page as that organization's own.
// Declared here because `npm run check` clears `.docusaurus` before `tsc`.
declare module '@generated/entity-pages/default/entity-makers.json' {
  const makers: {orgs: Record<string, string>; pages: Record<string, string>};
  export default makers;
}
