// The blog plugin writes its recent-posts list (blog-post-list-prop-default.json)
// during content loading; the homepage's What's new strip reads the newest post
// from it (src/components/HubPulse). Declared here because `npm run check`
// clears `.docusaurus` before `tsc` runs, like the other generated modules.
declare module '@generated/docusaurus-plugin-content-blog/default/blog-post-list-prop-default.json' {
  const value: unknown;
  export default value;
}
