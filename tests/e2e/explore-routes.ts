// The /explore routes the browser suite visits, declared by the views
// themselves.
//
// Each view in plugins/explore-views/ lists the routes it wants driven
// (`e2e: [{path, name, minChars}]`, checked against its own routes when the
// site builds). The hydration, no-javascript, heading-order, console-clean and
// mobile specs each spread this list into their own, so a view joins all five
// by adding its file — no spec is edited, and views built on parallel
// branches never conflict here. With no view, the list is empty and every
// spec runs exactly the routes it always has.

import {createRequire} from 'node:module';
import path from 'node:path';

export interface ExploreE2eRoute {
  /** Relative to the site's baseURL, as page.goto takes it: 'explore/map'. */
  path: string;
  /** How the test names it. */
  name: string;
  /** The floor of main-content characters it paints without JavaScript. */
  minChars: number;
  /** The view that declared it. */
  view: string;
}

// Read the way docs-pages.spec.ts reads .docusaurus: from the repository
// root, which is where Playwright runs.
const requireFromRoot = createRequire(path.join(process.cwd(), 'package.json'));
const explorePages = requireFromRoot('./plugins/explore-pages.js') as {
  e2eRoutes: () => ExploreE2eRoute[];
};

export const EXPLORE_E2E_ROUTES: readonly ExploreE2eRoute[] = explorePages.e2eRoutes();
