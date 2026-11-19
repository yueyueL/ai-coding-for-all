// plugins/time-pages.js writes these during plugin loading; the route modules
// of /closing-soon and /new reach their components as the `data` prop, and the
// homepage strip imports the pulse module directly. Declared here because
// `npm run check` clears `.docusaurus` before `tsc` runs.
declare module '@generated/time-pages/default/hub-pulse.json' {
  const value: unknown;
  export default value;
}
