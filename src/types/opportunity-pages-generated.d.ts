// plugins/opportunity-pages.js writes these during plugin loading (discovery
// round, 2026-10-30). `npm run check` clears .docusaurus before `tsc`, so the
// declarations must exist without it, as materials-index-generated.d.ts says.
declare module '@generated/opportunity-pages/default/opportunity-front.json' {
  const value: unknown;
  export default value;
}

declare module '@generated/opportunity-pages/default/opportunity-need-build.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-tools.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-learn.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-students.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-credits.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-money.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-experience.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-people.json' {
  const value: unknown;
  export default value;
}
declare module '@generated/opportunity-pages/default/opportunity-need-other.json' {
  const value: unknown;
  export default value;
}
