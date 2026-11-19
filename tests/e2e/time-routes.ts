// The routes plugins/time-pages.js adds (/closing-soon, /new), as the browser
// suite visits them — declared once, in the plugin (E2E_ROUTES, with the text
// floor each paints without JavaScript), and spread into the hydration,
// no-javascript, heading-order, console-clean and mobile specs beside the
// /explore routes, so a route this plugin adds joins all five by itself.

import {createRequire} from 'node:module';
import path from 'node:path';

export interface TimeE2eRoute {
  /** Relative to the site's baseURL, as page.goto takes it: 'closing-soon'. */
  path: string;
  /** How the test names it. */
  name: string;
  /** The floor of main-content characters it paints without JavaScript. */
  minChars: number;
}

// Read from the repository root, where Playwright runs, as explore-routes.ts
// reads explore-pages.js.
const requireFromRoot = createRequire(path.join(process.cwd(), 'package.json'));
const timePages = requireFromRoot('./plugins/time-pages.js') as {E2E_ROUTES: TimeE2eRoute[]};

export const TIME_E2E_ROUTES: readonly TimeE2eRoute[] = timePages.E2E_ROUTES;
