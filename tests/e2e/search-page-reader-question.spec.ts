import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

const question = 'The chatbot gave me a page of code. How can I actually try it on my phone?';

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430, 1280]) {
    test(`${name} ${width}px: a reader question leaves search results near the top`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: width < 760, hasTouch: width < 760});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, `search?q=${encodeURIComponent(question)}`);
        await expect(page.locator('main [role="status"]').first()).toHaveText(/\d+ pages? found/);
        const first = page.locator('main article').first();
        await expect(first).toBeVisible();
        const box = (await first.boundingBox())!;
        expect(box.y, 'ordinary natural-language questions must not push useful results below the phone fold').toBeLessThan(600);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await expect(page.locator('main h1')).toHaveText('Search results');
        await expect(page.getByRole('searchbox', {name: 'Search tools, courses, people and pages', exact: true})).toHaveValue(question);
        expect(await page.title(), 'the query remains useful in browser history and tab titles').toContain(question);
        // The Landscape's description search is offered only when no
        // catalogue row is already in the results (2026-11-11: the banner
        // contradicted the rows under it), and then with the whole query.
        const catalogueRows = await page.locator('main article h2 a[href*="/landscape?q="]').count();
        const bridge = page.locator('[data-search-landscape-bridge] a');
        if (catalogueRows > 0) {
          await expect(bridge).toHaveCount(0);
        } else {
          await expect(bridge).toHaveText('Search descriptions in the Landscape');
          const destination = new URL((await bridge.getAttribute('href'))!, page.url());
          expect(destination.pathname).toBe('/ai-coding-for-all/landscape');
          expect(destination.searchParams.get('q')).toBe(question);
        }
        expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });
  }

  test(`${name}: an old scoped address opens on its kind, and Back keeps query and filter`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 1280, height: 844}});
    const page = await context.newPage();
    try {
      // ?ctx=docs/tutorials was the docs-section select; the page now filters
      // by what a result is, and the old address lands on Guides. "git
      // commit" always has guides (the first-commit tutorial among them).
      await gotoHydrated(page, 'search?q=git%20commit&ctx=docs%2Ftutorials');
      await expect(page.locator('main [role="status"]').first()).toHaveText(/^[1-9]\d* of \d+ pages: Guides$/);
      await expect(page.locator('[data-search-filter="guides"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('main article').first()).toBeVisible();
      for (const kind of await page.locator('main article').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-search-result-kind')))) {
        expect(['g', 'a'], 'Guides shows guides and pages only').toContain(kind);
      }
      await page.locator('[data-search-filter="all"]').click();
      await expect(page).toHaveURL((url) => !url.searchParams.has('ctx') && !url.searchParams.has('kind') && url.searchParams.get('q') === 'git commit');

      // Native link navigation and Back, on a filter that is never empty: a
      // tool's own name under Tools.
      await gotoHydrated(page, 'search?q=cursor');
      await page.locator('[data-search-filter="tools"]').click();
      await expect(page).toHaveURL((url) => url.searchParams.get('kind') === 'tools');
      await expect(page.locator('main [role="status"]').first()).toHaveText(/^[1-9]\d* of \d+ pages: Tools$/);
      const before = page.url();
      const first = page.locator('main article h2 a').first();
      await expect(first).toBeVisible();
      const popupPromise = context.waitForEvent('page');
      await first.click({modifiers: ['ControlOrMeta']});
      const popup = await popupPromise;
      expect(page.url()).toBe(before);
      await popup.close();
      await first.click();
      await expect(page).not.toHaveURL(before);
      await page.goBack();
      await expect(page).toHaveURL(before);
      await expect(page.locator('#search-page-query')).toHaveValue('cursor');
      await expect(page.locator('[data-search-filter="tools"]')).toHaveAttribute('aria-pressed', 'true');

      // A search with no match says so, keeps the kind in the address, and
      // shows no filter row (nothing to filter).
      await gotoHydrated(page, 'search?q=zzqxvj&kind=tools');
      await expect(page.locator('main [role="status"]').first()).toHaveText('No pages match “zzqxvj”');
      await expect(page.locator('[data-search-dead-end]')).toBeVisible();
      await expect(page.locator('[data-search-filters]')).toHaveAttribute('data-pending', 'true');
      await expect(page.locator('[data-search-filter="tools"]')).toBeHidden();
    } finally { await context.close(); await browser.close(); }
  });
}
