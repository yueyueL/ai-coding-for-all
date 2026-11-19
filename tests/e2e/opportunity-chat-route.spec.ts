import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

// CHANGED (discovery round, 2026-10-30): the Navigator opens on "Who are
// you?" and a student reads the students' page, whose offers are the ones
// made for students. ChatGPT, Claude and Gemini record no group, so they are
// not on it; the page says where general tools are (CHANGED 2026-10-31,
// terms round: never as tools that "ask for no status", which read a missing
// audience as universal eligibility), and that need view keeps its guide to
// chat assistants. The principle is the
// same: a student can find a first chat tool without any change to who the
// programs say may apply, and the guide link is not an eligibility shortcut
// on other needs.
for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390]) {
    test(`${name} ${width}px a student can find a first chat tool without changing program eligibility`, async ({baseURL}) => {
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
        const elsewhere = page.locator('[data-tools-elsewhere] a');
        await expect(elsewhere).toHaveAttribute('href', /\/opportunity-navigator\?need=tools$/);
        await elsewhere.click();
        await expect(page).toHaveURL(/need=tools/);
        await expect(page.locator('#oppnav-need')).toHaveValue('tools');
        await page.locator('#oppnav-region').fill('Australia');
        await expect(page).toHaveURL(/region=Australia/);
        const rowsBefore = await page.locator('[data-offer-browser] [data-kind-section] [data-offer]').evaluateAll((items) => items.map((item) => item.getAttribute('data-offer')));
        const chooser = page.getByRole('link', {name: 'Compare chat assistants with free routes', exact: true});
        await expect(chooser).toBeVisible();
        await expect(chooser).toHaveAttribute('href', /\/docs\/tools\/chat-assistants$/);
        await expect(page.locator('[data-chat-chooser]')).toContainText('that guide is separate from these program filters');
        await chooser.scrollIntoViewIfNeeded();
        const box = await chooser.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        await chooser.click();
        await expect(page.locator('h1')).toHaveText('Chat assistants: overview');
        await page.locator('article').getByRole('link', {name: 'ChatGPT', exact: true}).first().click();
        // The official button, in the tool page's header (2026-10-26).
        await expect(page.locator('[data-entry-official]').first()).toHaveAttribute('href', /^https:\/\/chatgpt\.com/);
        await page.goBack();
        await expect(page.locator('h1')).toHaveText('Chat assistants: overview');
        await page.goBack();
        await expect(page.locator('#oppnav-need')).toHaveValue('tools');
        await expect(page.locator('#oppnav-region')).toHaveValue('Australia');
        await expect.poll(() => page.locator('[data-offer-browser] [data-kind-section] [data-offer]').evaluateAll((items) => items.map((item) => item.getAttribute('data-offer')))).toEqual(rowsBefore);
        await expect(chooser).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        // Not a route into unrelated needs, nor drawn on a group's page.
        await page.locator('#oppnav-need').selectOption('learn');
        await expect(page).toHaveURL(/need=learn/);
        await expect(chooser).toHaveCount(0);
        await gotoHydrated(page, 'opportunity-navigator/for/researchers');
        await expect(chooser).toHaveCount(0);
      } finally {
        await context.close();
        await browser.close();
      }
    });
  }
}
