import fs from 'node:fs';
import path from 'node:path';
import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * What the Privacy section promises (docs/start-here/how-to-use-this-site.md
 * #privacy, linked from the footer's legal line since 2026-11-28): no
 * cookies, no analytics or tracking, nothing asked of any other website while
 * a reader reads, and in the browser's storage only the keys it names.
 *
 * WHY. The site was clean, but nothing kept it so: one embedded video, a
 * hosted font or an analytics snippet would have made the promise untrue
 * with every check still green (privacy review, 2026-11-28).
 */

/** The keys the Privacy section names, and nothing else may be stored. */
const STORAGE_KEYS = ['ai4se-guided-path-progress-v1', 'aicfa.mapShow', 'theme'];

/** The front doors, the three maps, a tool guide, a guided-path step (it
 * writes its progress key), the Privacy section itself and the report page. */
const ROUTES = [
  '',
  'landscape',
  'learning',
  'people',
  'opportunity-navigator',
  'explore',
  'made-by/openai',
  'closing-soon',
  'new',
  'search?q=cursor',
  'docs/tools/terminal-agents/claude-code',
  'docs/start-here/safety-before-starting',
  'docs/start-here/how-to-use-this-site',
  'docs/help/report-a-problem',
];

for (const route of ROUTES) {
  test(`/${route} asks no other website for anything, sets no cookie, and stores only the named keys`, async ({page, context, baseURL}) => {
    const origin = new URL(baseURL!).origin;
    const outside: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      // data: and blob: URLs never leave the browser.
      if (url.protocol === 'data:' || url.protocol === 'blob:') return;
      if (url.origin !== origin) outside.push(`${request.resourceType()} ${url.origin}${url.pathname}`);
    });
    await gotoHydrated(page, route);
    // Lazy pictures and deferred chunks load as a reader scrolls.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 1500) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    });
    await page.waitForLoadState('networkidle');
    // The last pictures the scroll reached are asked for a moment later.
    await page.waitForTimeout(300);
    expect(outside, 'every request goes to the site itself').toEqual([]);
    expect(await context.cookies(), 'no cookie').toEqual([]);
    const stored = await page.evaluate(() => ({local: Object.keys(localStorage), session: Object.keys(sessionStorage)}));
    expect(stored.local.filter((key) => !STORAGE_KEYS.includes(key)), 'only the keys the Privacy section names').toEqual([]);
    expect(stored.session, 'nothing in session storage').toEqual([]);
  });
}

test('the footer links the Privacy section, and it names every key the site may store', async ({page}) => {
  await gotoHydrated(page, 'closing-soon');
  const link = page.locator('footer .hub-footer-legal').getByRole('link', {name: 'Privacy', exact: true});
  await expect(link).toHaveAttribute('href', /\/ai-coding-for-all\/docs\/start-here\/how-to-use-this-site#privacy$/);
  await link.click();
  await expect(page).toHaveURL(/\/docs\/start-here\/how-to-use-this-site#privacy$/);
  const heading = page.getByRole('heading', {name: 'Privacy', level: 2});
  await expect(heading).toBeVisible();
  // The section's own words, from its heading to the next one: each stored
  // key is named there, so adding a key means saying so first.
  const section = await heading.evaluate((node) => {
    const parts: string[] = [];
    for (let next = node.nextElementSibling; next && next.tagName !== 'H2'; next = next.nextElementSibling) parts.push(next.textContent ?? '');
    return parts.join('\n');
  });
  for (const key of STORAGE_KEYS) expect(section, `the Privacy section names ${key}`).toContain(key);
  // And the source agrees with what is served.
  const source = fs.readFileSync(path.join(process.cwd(), 'docs', 'start-here', 'how-to-use-this-site.md'), 'utf8');
  expect(source).toContain('## Privacy');
});
