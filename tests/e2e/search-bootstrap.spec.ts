import {test, expect} from '@playwright/test';

const QUERY = 'free python course for beginners';
const BOOTSTRAP = /\/assets\/js\/.*\.js(?:\?|$)/;

for (const engine of ['chromium', 'webkit'] as const) {
  const browserTest = test.extend({browserName: [engine, {scope: 'worker'}]});
  for (const mode of ['before hydration', 'through hydration'] as const) {
    browserTest(`${engine}: navbar preserves a query typed ${mode}`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'});
      const page = await context.newPage();
      let release!: () => void;
      let requests = 0;
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route(BOOTSTRAP, async (route) => {
        requests++;
        await held;
        await route.continue();
      });
      try {
        // Interact with the real server-rendered input while bootstrap is held.
        // Waiting for document load here would wait on the deliberately held JS.
        await page.goto(new URL('docs/learn', baseURL!).toString(), {waitUntil: 'commit'});
        const input = page.locator('input.navbar__search-input');
        await input.click();
        await expect.poll(() => requests, 'bootstrap is genuinely held').toBeGreaterThan(0);
        const prefix = mode === 'before hydration' ? QUERY : QUERY.slice(0, 1);
        await page.keyboard.type(prefix, {delay: 30});
        await expect(input).toHaveValue(prefix);
        await expect(page.locator('html')).not.toHaveAttribute('data-has-hydrated', 'true');
        release();
        if (mode === 'through hydration') {
          // Page keyboard events do not refocus a field that loses focus.
          await page.keyboard.type(QUERY.slice(prefix.length), {delay: 150});
        }
        await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
        await expect(input).toHaveAttribute('role', 'combobox');
        await page.evaluate(() => new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ));
        await expect(input).toHaveValue(QUERY);
        await expect(input).toBeFocused();
        await expect(page.getByRole('option').first()).toBeVisible();
        // The whole site on every page (2026-11-11): the section is a chip
        // the reader may turn on, never a silent scope.
        await expect(page.locator('[data-search-scope-chip]')).toHaveText(/Only in Learning resources/);
        await expect(page.locator('[data-search-scope-chip]')).toHaveAttribute('aria-pressed', 'false');
        await expect(input).toHaveAccessibleName('Search');
        await expect(page.getByRole('link', {name: `All results for “${QUERY}”`, exact: true}))
          .toHaveAttribute('href', /search\?q=free\+python\+course\+for\+beginners$/);
        // Explicit URL highlights and later clearing still own their sync.
        await page.goto(new URL('docs/learn?_highlight=Learning', baseURL!).toString());
        await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
        await expect(input).toHaveValue('Learning');
        await expect(page.locator('article mark').first()).toBeVisible();
        await page.getByRole('button', {name: 'Clear the search', exact: true}).click();
        await expect(input).toHaveValue('');
        await expect(page).not.toHaveURL(/_highlight=/);
        await expect(page.locator('article mark')).toHaveCount(0);
        await page.goBack();
        await expect(input).toHaveValue('Learning');
        await expect(page.locator('article mark').first()).toBeVisible();
      } finally {
        release();
        await context.close();
      }
    });
  }
}
