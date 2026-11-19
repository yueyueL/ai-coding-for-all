/**
 * Whether the reader is on a page that does not exist (2026-10-27 critique,
 * fix 4). The bar lights the section a page lives in, matched by the start
 * of its address: Tools for /docs/tools/…, Start here for /docs/tutorials/….
 * A mistyped /docs/tools/editors/cursr matched too, so the 404 said the
 * reader was in Tools, with it selected in the drawer. A page that does not
 * exist lives in no section, so nothing is lit there, as on the homepage and
 * /search.
 *
 * Decided from the site's own route table, the way the router chooses what to
 * render: a page that does not exist is one that reaches the catch-all route
 * ("*", the theme's NotFound), or stops at a route whose children all miss
 * (the docs root renders its own "not found" for /docs/<anything unknown>).
 * The table is already in every page's bundle, and the walk stops at the
 * first match, so it costs a handful of comparisons per navigation.
 */
import {useLocation, matchPath} from '@docusaurus/router';
import routes from '@generated/routes';

interface RouteLike {
  path?: string;
  exact?: boolean;
  strict?: boolean;
  routes?: RouteLike[];
}

function unmatched(list: readonly RouteLike[], pathname: string): boolean {
  for (const route of list) {
    if (route.path === undefined) continue;
    if (!matchPath(pathname, {path: route.path, exact: route.exact, strict: route.strict})) continue;
    if (route.path === '*') return true;
    return Array.isArray(route.routes) ? unmatched(route.routes, pathname) : false;
  }
  return true;
}

let last: {pathname: string; notFound: boolean} | null = null;

export function isNotFound(pathname: string): boolean {
  if (last?.pathname !== pathname) {
    last = {pathname, notFound: unmatched(routes as unknown as RouteLike[], pathname)};
  }
  return last.notFound;
}

export function useIsNotFound(): boolean {
  return isNotFound(useLocation().pathname);
}
