import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 1280]) {
    test(`${name} ${width}px a local-model newcomer can read setup before an intermediate course`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/local-models/lm-studio');
        const header = page.locator('[data-tool-about]');
        // The intermediate course is not offered first on a newcomer's tool
        // page: it waits in the Learn tab, whose panel follows the guide.
        await expect(header.getByRole('link', {name: /AI Coding Workflows/})).toHaveCount(0);
        await expect(header.getByRole('link', {name: 'Read guide', exact: true})).toHaveCount(0);
        const setup = page.locator('h2#start-with-one-local-chat');
        const learning = page.locator('[data-tool-experience] #tool-learn');
        expect(await setup.evaluate((heading, list) => Boolean(heading.compareDocumentPosition(list!) & Node.DOCUMENT_POSITION_FOLLOWING), await learning.elementHandle()),
          'setup is read before the course list').toBe(true);
        // 2026-11-11: the setup section is under Start (tabs by question).
        if (!(await setup.isVisible())) await page.locator('[data-tool-tabs] a[data-tool-tab="tool-try"]').click();
        await setup.scrollIntoViewIfNeeded();
        await expect(setup).toBeInViewport();
        await expect(page.getByRole('link', {name: 'Get started with LM Studio', exact: true})).toBeVisible();
        await page.locator('[data-tool-tabs]').getByRole('link', {name: /^Learn/}).click();
        await expect(learning).toBeVisible();
        await expect(learning.locator('#tool-courses').getByRole('link', {name: /AI Coding Workflows/})).toBeVisible();
        await expect(learning).toContainText(/intermediate/i);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });

    test(`${name} ${width}px a Cursor reader can try the existing counter and return to complete guide details`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/editors/cursor');
        // The guide's outline is the Outline menu at the end of the tab row
        // (GitHub's README outline), at every width.
        const outline = page.locator('[data-tool-tabs] details');
        await outline.locator(':scope > summary').click();
        const task = outline.getByRole('link', {name: 'Try one small change', exact: true});
        await expect(task).toBeVisible();
        await task.click();
        await expect(page).toHaveURL(/#try-one-small-change$/);
        const heading = page.locator('h2#try-one-small-change');
        await expect(heading).toBeInViewport();
        await expect(outline).not.toHaveAttribute('open');
        const returnUrl = page.url();
        await heading.locator('xpath=following-sibling::p[1]').locator('a[href*="change-code-you-didnt-write"]').click();
        await expect(page).toHaveURL(/\/tutorials\/basics\/change-code-you-didnt-write#1-meet-the-code$/);
        await expect(page.locator('h2[id="1-meet-the-code"]')).toBeInViewport();
        await expect(page.getByRole('heading', {name: 'Next step', exact: true})).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(returnUrl);
        await expect(heading).toBeInViewport();

        // Authored folds are direct markdown children. Header action menus can
        // open an absolutely positioned panel without growing their own box.
        // Keep actual reading-fold visibility and bounds checks unchanged.
        const folds = page.locator('article .theme-doc-markdown > details:not([data-mobile-doc-outline])');
        expect(await folds.count()).toBeGreaterThan(0);
        for (const fold of await folds.all()) {
          // A fold in another tab (2026-11-11): open that tab first.
          if (!(await fold.isVisible())) {
            const panel = await fold.evaluate((element) => element.closest('[data-tool-panel]')?.id);
            await page.locator(`[data-tool-tabs] a[data-tool-tab="${panel}"]`).click();
          }
          const summary = fold.locator(':scope > summary');
          await summary.scrollIntoViewIfNeeded();
          const closedHeight = (await fold.boundingBox())!.height;
          if (width < 500) await summary.tap();
          else { await summary.focus(); await page.keyboard.press('Enter'); }
          await expect(fold).toHaveAttribute('open');
          await expect(fold.locator(':scope > :not(summary)').first()).toBeVisible();
          await expect.poll(async () => (await fold.boundingBox())!.height).toBeGreaterThan(closedHeight);
          const box = (await fold.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          if (width < 500) await summary.tap();
          else await page.keyboard.press('Enter');
          await expect(fold).not.toHaveAttribute('open');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
