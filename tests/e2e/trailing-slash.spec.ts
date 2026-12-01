import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {test, expect, type Page} from '@playwright/test';

// GitHub Pages answers a page's address with a trailing slash (/landscape/,
// /docs/tools/, every doc page) with 404.html and an HTTP 404. The reader saw
// "We can't find that page" until the scripts loaded and the router swapped
// the real page in, under the slashed address (accessibility review,
// 2026-11-28). The 404 page's head now replaces such an address with the one
// without the slash before it renders (src/theme/NotFound).
//
// `docusaurus serve` redirects a slashed address itself, so these tests
// answer it the way Pages does: the built 404.html, with a 404.
async function answerLikePages(page: Page, address: RegExp): Promise<void> {
  const body = readFileSync(join(process.cwd(), 'build', '404.html'), 'utf8');
  await page.route(address, (route) => route.fulfill({status: 404, contentType: 'text/html', body}));
}

test('a page address with a trailing slash lands on the page, without the slash', async ({page}) => {
  await answerLikePages(page, /\/docs\/tools\/$/);
  await page.goto('docs/tools/', {waitUntil: 'commit'});
  await expect(page).toHaveURL(/\/docs\/tools$/);
  await expect(page.locator('h1')).toHaveText('AI coding tools: which one to start with');
});

// The hop is remembered only until a page loads at an address without the
// slash (src/lib/slashHop.ts). Remembered for good, a second visit to the
// same address in the tab stayed on the 404 page until the router swapped the
// page in under the slashed address (review, 2026-11-28).
test('opening the same slashed page address again in the same tab lands on the page each time', async ({page}) => {
  await answerLikePages(page, /\/docs\/tools\/$/);
  for (let visit = 1; visit <= 3; visit += 1) {
    if (visit === 3) await page.goto('learning');
    await page.goto('docs/tools/', {waitUntil: 'commit'});
    await expect(page, `visit ${visit}`).toHaveURL(/\/docs\/tools$/);
    await expect(page.locator('h1')).toHaveText('AI coding tools: which one to start with');
  }
});

test('a missing address with a trailing slash is answered once more without it, and stops there', async ({page}) => {
  await answerLikePages(page, /\/no-such-page\/?$/);
  await page.goto('no-such-page/', {waitUntil: 'commit'});
  await expect(page).toHaveURL(/\/no-such-page$/);
  await expect(page.locator('h1')).toHaveText(/can.t find that page/i);
});

// A folder in the build with no page of its own (/docs, /updates/2026,
// /docs/handbook/understand, /opportunity-navigator/for: 85 of them) is the
// one place the slash cannot go. Pages answers the address without it with a
// 301 back to the slashed one (checked on the live site, 2026-11-28), which
// gets 404.html again: the script sent the tab round /docs/, /docs, 301,
// /docs/ without end (final review, 2026-11-28). It now stays put when it
// arrived by a redirect, and never strips the same address twice in a tab.
//
// page.route() is never called for the request a redirect makes ("only for
// the first url if the response is a redirect", Playwright's docs), so this
// answers through the interception page.route() is built on, Chromium's
// Fetch domain, which sees each hop. It counts the documents the tab commits.
async function answerFolderLikePages(page: Page, folder: string): Promise<() => number> {
  const body = readFileSync(join(process.cwd(), 'build', '404.html')).toString('base64');
  const bare = `/ai-coding-for-all/${folder}`;
  const cdp = await page.context().newCDPSession(page);
  let commits = 0;
  cdp.on('Page.frameNavigated', ({frame}) => {
    if (!frame.parentId) commits += 1;
  });
  cdp.on('Fetch.requestPaused', ({requestId, request}) => {
    const url = new URL(request.url);
    const answer =
      url.pathname === bare
        ? cdp.send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 301,
            responseHeaders: [{name: 'Location', value: `${url.origin}${bare}/${url.search}`}],
          })
        : url.pathname === `${bare}/`
          ? cdp.send('Fetch.fulfillRequest', {
              requestId,
              responseCode: 404,
              responseHeaders: [{name: 'Content-Type', value: 'text/html; charset=utf-8'}],
              body,
            })
          : cdp.send('Fetch.continueRequest', {requestId});
    // A request the tab has already left behind cannot be answered.
    answer.catch(() => undefined);
  });
  await cdp.send('Page.enable');
  await cdp.send('Fetch.enable', {patterns: [{urlPattern: `*${bare}`}, {urlPattern: `*${bare}/`}]});
  return () => commits;
}

// Each guard holds alone: a browser that keeps no session storage, and one
// that does not report the redirect (a cross-origin hop reads 0).
const GUARDS = {
  'both guards': null,
  'no session storage': () => {
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new DOMException('Storage is blocked', 'SecurityError');
      },
    });
  },
  'no redirect count': () => {
    const entries = performance.getEntriesByType.bind(performance);
    const hidden = (type: string) =>
      type === 'navigation' ? entries(type).map((entry) => ({...entry.toJSON(), redirectCount: 0})) : entries(type);
    performance.getEntriesByType = hidden as typeof performance.getEntriesByType;
    Object.defineProperty(performance, 'navigation', {configurable: true, get: () => ({type: 0, redirectCount: 0})});
  },
} as const;

const CASES = [
  // A reader who typed the slash: one hop to /docs, which Pages sends back.
  ...Object.entries(GUARDS).map(([guard, init]) => ({start: 'docs/', guard, init})),
  // A link without the slash: Pages' 301 brings the reader to /docs/.
  {start: 'docs', guard: 'both guards', init: null},
];

for (const {start, guard, init} of CASES) {
  test(`/${start} (a folder with no page, ${guard}) stops on the 404 page instead of reloading`, async ({page}) => {
    if (init) await page.addInitScript(init);
    const commits = await answerFolderLikePages(page, 'docs');
    await page.goto(start, {waitUntil: 'commit'});
    // Settled within a few seconds: React runs the head script a second time
    // as it takes over the head, and nothing may follow. (A tab that reloads
    // without end never hydrates.)
    await page
      .waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 8_000})
      .catch(() => undefined);
    await page.waitForTimeout(1_000);
    expect(commits(), 'documents the tab committed: the page, and at most one hop').toBeLessThanOrEqual(2);
    await expect(page).toHaveURL(/\/ai-coding-for-all\/docs\/$/);
    await expect(page.locator('h1')).toHaveText(/can.t find that page/i);
  });
}
