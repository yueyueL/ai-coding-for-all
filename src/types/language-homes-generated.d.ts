// plugins/language-homes.js writes this during plugin loading (discovery
// round, 2026-10-30). `npm run check` clears .docusaurus before `tsc`, so the
// declaration must exist without it, as materials-index-generated.d.ts says.
declare module '@generated/language-homes/default/language-homes.json' {
  const value: unknown;
  export default value;
}
