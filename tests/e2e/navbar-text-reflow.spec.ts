import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430]) {
    test(`${name} ${width}px: enlarged navbar text and Search keep separate space`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 844},
        isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, '');
        const navbar = page.locator('.navbar').first();
        const input = navbar.locator('input.navbar__search-input');
        const titlePaint = () => navbar.evaluate((nav) => {
          const title = nav.querySelector('.navbar__title')!;
          const range = document.createRange();
          range.selectNodeContents(title);
          // Text can be ellipsized inside the title's box. Document overflow
          // alone misses a Search control painted over those visible words.
          const paintedRight = Math.min(range.getBoundingClientRect().right, title.getBoundingClientRect().right);
          return {paintedRight, searchLeft: nav.querySelector('input.navbar__search-input')!.getBoundingClientRect().left};
        });
        const normal = await titlePaint();
        expect(normal.paintedRight, 'ordinary phone text is the passing control').toBeLessThanOrEqual(normal.searchLeft);
        const ordinaryLogoHeight = await navbar.locator('.navbar__logo').first().evaluate((logo) => logo.getBoundingClientRect().height);
        await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
        // WebKit can expose an intermediate descendant layout immediately
        // after changing the root size. Establish that the rem-sized header
        // has actually enlarged before judging the words and controls.
        await expect.poll(() => navbar.locator('.navbar__logo').first().evaluate((logo) =>
          logo.getBoundingClientRect().height),
        ).toBeGreaterThanOrEqual(ordinaryLogoHeight * 1.9);
        const enlarged = await titlePaint();
        expect(enlarged.paintedRight, 'Search must not cover the enlarged site name').toBeLessThanOrEqual(enlarged.searchLeft);
        await expect(navbar.locator('.navbar__brand').first()).toHaveAccessibleName('AI Coding for All');
        await input.tap();
        await expect(input).toBeFocused();
        await expect(navbar.locator('.navbar__title').first()).not.toBeVisible();
        await input.fill('ChatGPT');
        const clear = navbar.getByRole('button', {name: 'Clear the search', exact: true});
        await expect(clear).toBeVisible();
        const boxes = await navbar.evaluate((nav) => {
          const box = (element: Element) => {
            const value = element.getBoundingClientRect();
            return {left: value.left, right: value.right, top: value.top, bottom: value.bottom};
          };
          return {logo: box(nav.querySelector('.navbar__logo')!),
            input: box(nav.querySelector('input.navbar__search-input')!),
            clear: box(nav.querySelector('button[aria-label="Clear the search"]')!)};
        });
        expect(boxes.logo.right, 'the focused field also leaves the logo usable').toBeLessThanOrEqual(boxes.input.left);
        for (const box of [boxes.input, boxes.clear]) {
          expect(box.left).toBeGreaterThanOrEqual(0);
          expect(box.right).toBeLessThanOrEqual(width);
          expect(box.top).toBeGreaterThanOrEqual(0);
          expect(box.bottom).toBeLessThanOrEqual(844);
        }
        await clear.tap();
        await expect(input).toHaveValue('');
        await expect(input).toBeFocused();
        // The empty box now lists destinations under it (2026-11-11), which
        // can cover the heading at 200% text; leaving the box is a tap on
        // the page outside that list (the left gutter, under it).
        const list = (await navbar.locator('[data-search-destinations]').boundingBox())!;
        await page.touchscreen.tap(4, Math.min(840, list.y + list.height + 16));
        await expect(navbar.locator('.navbar__title').first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
