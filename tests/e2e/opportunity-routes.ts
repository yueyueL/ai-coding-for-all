// The Opportunity Navigator's group pages (/opportunity-navigator/for/<group>),
// as plugins/opportunity-pages.js declares them (E2E_ROUTES), for the
// hydration, no-javascript, heading-order and console-clean specs — the same
// pattern as time-routes.ts, so a group page added there joins every spec.

import {createRequire} from 'node:module';
import path from 'node:path';

export interface OpportunityE2eRoute {
  /** Relative to the site's baseURL: 'opportunity-navigator/for/students'. */
  path: string;
  /** The group's key (plugins/lib/audience.js). */
  key: string;
  name: string;
  /** The floor of main-content characters it paints without JavaScript. */
  minChars: number;
}

const requireFromRoot = createRequire(path.join(process.cwd(), 'package.json'));
const opportunityPages = requireFromRoot('./plugins/opportunity-pages.js') as {E2E_ROUTES: OpportunityE2eRoute[]};

export const OPPORTUNITY_E2E_ROUTES: readonly OpportunityE2eRoute[] = opportunityPages.E2E_ROUTES;

/** The pages most journeys start from, for the slower specs. */
export const OPPORTUNITY_E2E_SAMPLE: readonly OpportunityE2eRoute[] = OPPORTUNITY_E2E_ROUTES.filter((route) =>
  ['students', 'researchers'].includes(route.key),
);
