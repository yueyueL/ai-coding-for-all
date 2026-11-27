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

test('a missing address with a trailing slash is answered once more without it, and stops there', async ({page}) => {
  await answerLikePages(page, /\/no-such-page\/?$/);
  await page.goto('no-such-page/', {waitUntil: 'commit'});
  await expect(page).toHaveURL(/\/no-such-page$/);
  await expect(page.locator('h1')).toHaveText(/can.t find that page/i);
});
