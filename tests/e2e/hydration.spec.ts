import {test, expect} from '@playwright/test';
import {EXPLORE_E2E_ROUTES} from './explore-routes';
import {TIME_E2E_ROUTES} from './time-routes';
import {OPPORTUNITY_E2E_SAMPLE} from './opportunity-routes';

/**
 * React must not report a hydration mismatch on any interactive page.
 *
 * WHY THIS EXISTS: on 2026-08-18 /language-navigator threw React #418 on
 * every load. The cause was invisible to every static gate — the page sorts
 * its list with `title.localeCompare(title, 'en')`, and Node's bundled ICU
 * and Chromium's bundled ICU order CJK titles differently. The server sent
 * 极客时间 before 東京大学…; the browser wanted the opposite. React found the
 * text it did not expect, logged a recoverable error, and regenerated the
 * subtree — 213 rows rebuilt on the client, for nothing.
 *
 * Three of 213 rows moved. A build that "passes" cannot see any of it: the
 * HTML is valid, the links resolve, and the page looks right afterwards.
 */

// The three maps and the largest shelf page joined this list on 2026-09-18,
// when build-time relationship lines ("By", "Learn it:", "Mentioned in:",
// "On the Hub:") started rendering on all of them. Each list is ordered in Node
// at build time precisely so that no engine's collation can reorder it, and
// this is the check that would catch the day one of them is sorted in render
// instead. /people and /learning each sort a thousand-plus names on the client
// with compareNamesForRender; they were never in this list at all.
const ROUTES = [
  {path: '', name: 'home'},
  {path: 'landscape', name: 'landscape'},
  {path: 'people', name: 'people'},
  {path: 'learning', name: 'learning'},
  {path: 'docs/tools', name: 'tools shelf page'},
  {path: 'language-navigator', name: 'language navigator'},
  {path: 'opportunity-navigator', name: 'opportunity navigator'},
  {path: 'materials', name: 'all materials'},
  // Every /explore route a view asks for (plugins/explore-views/<id>.js e2e):
  // each renders a build-time model verbatim, and this is what notices the
  // day one of them sorts or counts in render instead.
  ...EXPLORE_E2E_ROUTES.map((route) => ({path: route.path, name: route.name})),
  // /closing-soon and /new (plugins/time-pages.js): each regroups or annotates
  // its server list on the reader's clock after mount, which is exactly the
  // kind of render that disagrees with the server if it is done during render.
  ...TIME_E2E_ROUTES.map((route) => ({path: route.path, name: route.name})),
  // The Opportunity Navigator's group pages (plugins/opportunity-pages.js):
  // server-rendered rows that the reader's clock and address re-read after
  // mount ("closes in 4 days", ?region=). Two of the twelve; they share one
  // component.
  ...OPPORTUNITY_E2E_SAMPLE.map((route) => ({path: route.path, name: route.name})),
];

for (const route of ROUTES) {
  test(`no React hydration error on ${route.name}`, async ({page}) => {
    const reactErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      // 418/423/425 are the hydration family. Docusaurus surfaces them
      // through onRecoverableError, so they never become page errors.
      if (/Minified React error #(418|421|422|423|425)/.test(text) ||
          /hydrat/i.test(text)) {
        reactErrors.push(text.slice(0, 300));
      }
    });

    await page.goto(route.path);
    await page.waitForSelector('html[data-has-hydrated="true"]', {
      state: 'attached',
      timeout: 15_000,
    });
    // Recoverable errors are reported during hydration, which finishes after
    // the marker is stamped. Without this wait the assertion can pass on a
    // page that errors a moment later.
    await page.waitForTimeout(1_000);

    expect(reactErrors, reactErrors.join('\n')).toHaveLength(0);
  });
}
