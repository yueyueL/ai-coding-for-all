import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

// GitHub Pages serves every page under two URLs: the canonical
// extension-less one (/landscape) and the physical file (/landscape.html).
// The React router only declares extension-less routes, so a reader landing
// on a `.html` URL hydrates against a route that does not exist: React
// abandons the server-rendered DOM and appends a second client-rendered copy
// of the whole page, leaving the visible first copy dead — no filters, no
// theme toggle, no search. Client modules run before React reads the URL,
// so rewriting it here lets hydration match the HTML it was rendered from.
if (
  ExecutionEnvironment.canUseDOM &&
  window.location.pathname.endsWith('.html')
) {
  const {pathname, search, hash} = window.location;
  const normalized = pathname.endsWith('/index.html')
    ? pathname.slice(0, -'index.html'.length)
    : pathname.slice(0, -'.html'.length);
  window.history.replaceState(
    window.history.state,
    '',
    normalized + search + hash,
  );
}
