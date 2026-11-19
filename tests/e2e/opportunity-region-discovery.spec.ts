import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

// CHANGED (discovery round, 2026-10-30): a student reaches the students'
// page from the landing's door, and the country is one field on it (there
// is no "Who are you?" select and no Filters drawer any more). The promise
// is the same: the offers that list the country come first and say so, the
// wider ones stay, each row says what it gives, its cost, who and where, and
// Back returns to the same answers with a fold the reader opened still open.
for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390]) {
    test(`${name} ${width}px student country search exposes useful wider matches`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 844},
        isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, '');
        await page.getByRole('link', {name: /I need free access to AI tools/}).click();
        await expect(page).toHaveURL(/\/opportunity-navigator$/);
        await page.locator('[data-door="students"] a').first().click();
        await expect(page).toHaveURL(/\/opportunity-navigator\/for\/students$/);
        const total = await page.locator('[data-kind-section] [data-offer]').count();
        await page.locator('#oppnav-region').fill('Australia');
        await expect(page).toHaveURL(/region=Australia/);
        await expect(page.locator('[data-offer-browser] [role="status"]')).toHaveText(/^\d+ offers? listed$/);
        // CHANGED 2026-11-11: the field says how the rows stand — how many
        // name the country, how many state no limit, how many are hidden.
        await expect(page.locator('#oppnav-region-hint')).toContainText(/\d+ names? Australia; \d+ state no country limit\./);
        const shown = Number((await page.locator('[data-offer-browser] [role="status"]').innerText()).match(/\d+/)![0]);
        expect(shown, 'wider offers stay: a country narrows, it does not empty').toBeGreaterThan(total / 2);
        const first = page.locator('#get-tools ul[role="list"] > li').first();
        await expect(first).toBeVisible();
        await expect(first.locator('[data-cost]')).toHaveCount(1);
        await expect(first.locator('[data-official]')).toHaveAttribute('href', /^https?:\/\//);
        await first.scrollIntoViewIfNeeded();
        const box = await first.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        const firstLink = first.getByRole('link').first();
        const destination = await firstLink.getAttribute('href');
        await firstLink.click();
        await expect(page).toHaveURL(new RegExp(destination!.split('#')[0]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        await page.goBack();
        await expect(page.locator('#oppnav-region')).toHaveValue('Australia');
        await expect(first).toBeVisible();
        // A fold the reader opens stays open through a refinement. CHANGED
        // 2026-11-11: the fold is a kind's "Show all N" (the appended "Open
        // to anyone, too" rows it used to be are now one link to that page).
        const all = page.locator('#get-tools [data-show-all]');
        await all.click();
        await expect(all).toHaveAttribute('aria-expanded', 'true');
        await page.locator('#oppnav-account').check();
        await expect(page).toHaveURL(/account=no-application/);
        await expect(all, 'an explicit fold choice survives a refinement').toHaveAttribute('aria-expanded', 'true');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally {
        await context.close();
        await browser.close();
      }
    });
  }
}
