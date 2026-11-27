// No page may log an error to the console, in either colour scheme.
//
// This exists because a client module shipped a few hours before it threw
// "Cannot assign to read only property 'prefetch'" on every navigation — an
// uncaught page error, invisible to `npm run check`, invisible to the byte
// measurements that had confirmed the fix worked, and invisible to every other
// test here. It was found by rendering pages and listening, which is what this
// does.
//
// A console error is not always a broken page. It is always something a reader
// would see if they opened developer tools, and something the next person
// debugging this code will trip over first.

import {test, expect} from '@playwright/test';
import {EXPLORE_E2E_ROUTES} from './explore-routes';
import {TIME_E2E_ROUTES} from './time-routes';
import {OPPORTUNITY_E2E_ROUTES} from './opportunity-routes';

const ROUTES = [
  '',
  'landscape',
  'materials',
  'language-navigator',
  'opportunity-navigator',
  'docs/tools',
  'docs/start-here/glossary',
];

// Every /explore route a view asks for, walked in a test of its own (since
// 2026-10-17): one walk of all 27 routes ran at the edge of the 30s budget on
// main (it timed out there too, once in two runs), and a failure now says
// which group of pages it came from. /closing-soon and /new
// (plugins/time-pages.js) are a group of their own for the same reasons: /new
// server-renders every row added in its 30 days, and a failure there should
// not read as one on the site's other pages.
const GROUPS: Array<{name: string; routes: string[]}> = [
  {name: 'the site', routes: ROUTES},
  {name: '/explore', routes: EXPLORE_E2E_ROUTES.map((route) => route.path)},
  {name: '/closing-soon and /new', routes: TIME_E2E_ROUTES.map((route) => route.path)},
  // The Opportunity Navigator's group pages and a need view, which loads its
  // rows as a deferred chunk (discovery round, 2026-10-30).
  {
    name: 'the Opportunity Navigator',
    routes: [...OPPORTUNITY_E2E_ROUTES.slice(0, 4).map((route) => route.path), 'opportunity-navigator?need=tools', 'opportunity-navigator?status=apply-now'],
  },
];

for (const scheme of ['light', 'dark'] as const) {
  for (const group of GROUPS) {
    test(`no console or page errors in ${scheme} mode: ${group.name}`, async ({browser}) => {
      const context = await browser.newContext({colorScheme: scheme});
      const page = await context.newPage();
      const problems: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') {
          problems.push(`console: ${message.text()}`);
        }
      });
      page.on('pageerror', (error) => {
        problems.push(`pageerror: ${error.message}`);
      });

      for (const route of group.routes) {
        // The test's own budget is 30s, so any number above it was decoration.
        await page.goto(route, {waitUntil: 'networkidle', timeout: 25_000});
        await page.waitForTimeout(300);
      }

      await context.close();
      expect(
        problems,
        `pages logged errors in ${scheme} mode:\n${problems.slice(0, 6).join('\n')}`,
      ).toEqual([]);
    });
  }
}

// A reader whose browser speaks Estonian (2026-11-28). A sort in render that
// used localeCompare followed the reader's language, and Estonian collation
// puts "zh" before "ta": two languages tied on /made-by/openai came out in
// one order from the server and the other in the browser, and React threw
// #418 there and nowhere in an English browser. These pages sort names and
// language counts while they render; scripts/test-learning-filter.mjs keeps
// localeCompare out of src/.
test('no console or page errors for a reader whose browser speaks Estonian', async ({browser}) => {
  // Five pages, two of them the largest on the site, each held a second past
  // hydration (a recoverable error is reported after the marker is stamped).
  test.slow();
  const context = await browser.newContext({locale: 'et-EE'});
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => {
    problems.push(`pageerror: ${error.message}`);
  });
  for (const route of ['made-by', 'made-by/openai', 'made-by/microsoft', 'landscape', 'people']) {
    await page.goto(route, {waitUntil: 'networkidle', timeout: 25_000});
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 15_000});
    await page.waitForTimeout(1_000);
  }
  await context.close();
  expect(problems, `pages logged errors in et-EE:\n${problems.slice(0, 6).join('\n')}`).toEqual([]);
});
