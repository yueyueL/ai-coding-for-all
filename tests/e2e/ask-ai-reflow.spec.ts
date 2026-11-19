import {test, expect, chromium, webkit, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

async function fitsWidth(locator: Locator, width: number): Promise<void> {
  const box = await locator.boundingBox();
  expect(box, 'the opened control has a rendered box').not.toBeNull();
  expect(box!.x, 'the left edge remains inside the configured viewport').toBeGreaterThanOrEqual(-1);
  // Use the configured viewport, not innerWidth: Chromium can expand its
  // mobile layout viewport to fit overflowing absolute content.
  expect(box!.x + box!.width, 'the right edge remains readable without horizontal scrolling').toBeLessThanOrEqual(width + 1);
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 1280]) {
    test(`${name} Ask an AI menu reflows at 200% text in a ${width}px viewport`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900},
        isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools');
        // Resize text without shrinking it to fit or changing the viewport.
        await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
        const details = page.locator('.copy-page-actions');
        const opener = details.locator(':scope > summary');
        await fitsWidth(opener, width);
        await opener.click();
        const menu = details.getByRole('group', {name: 'Ask an AI about this page'});
        await expect(menu).toBeVisible();
        await fitsWidth(menu, width);
        const items = menu.locator(':scope > a, :scope > button');
        await expect(items).toHaveCount(5);
        await expect(items.nth(0)).toContainText('Copy a prompt with this page');
        await expect(items.nth(1)).toContainText('Open Claude');
        await expect(items.nth(2)).toContainText('Open ChatGPT');
        await expect(items.nth(3)).toContainText('Copy the page text');
        await expect(items.nth(4)).toContainText('Open page as Markdown');
        for (const item of await items.all()) {
          await item.scrollIntoViewIfNeeded();
          await fitsWidth(item, width);
          expect(await item.evaluate((element) => element.scrollWidth <= element.clientWidth),
            'each full label wraps rather than clipping').toBe(true);
          const box = await item.boundingBox();
          expect(box!.height, 'enlarged text retains a comfortable touch target').toBeGreaterThanOrEqual(44);
          await expect(item).toBeInViewport();
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth),
          'opening the menu must not widen the document').toBeLessThanOrEqual(width);
        const chat = menu.getByRole('link', {name: /Open ChatGPT/});
        expect(await chat.getAttribute('href')).toBe('https://chatgpt.com/');
        await chat.focus();
        await page.keyboard.press('Escape');
        await expect(details).not.toHaveAttribute('open');
        await expect(opener).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(menu).toBeVisible();
        await fitsWidth(menu, width);
      } finally {
        await context.close();
        await browser.close();
      }
    });
  }
  test(`${name} an open Ask an AI action stays clickable beside the sticky phone outline`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'docs/tools');
      const details = page.locator('.copy-page-actions');
      await details.locator(':scope > summary').click();
      const firstAction = details.getByRole('button', {name: /Copy a prompt with this page/});
      await page.evaluate(() => {
        const menu = document.querySelector('.copy-page-actions [role="group"]')!;
        const navbar = document.querySelector('.navbar')!;
        window.scrollTo({top: menu.getBoundingClientRect().top + scrollY - navbar.getBoundingClientRect().bottom - 2,
          behavior: 'instant'});
      });
      await expect(page.locator('[data-mobile-doc-outline]')).toBeInViewport();
      await expect.poll(() => firstAction.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }), {message: 'the sticky outline must not intercept the visible assistant action'}).toBe(true);
      await firstAction.focus();
      await page.keyboard.press('Escape');
      await expect(details).not.toHaveAttribute('open');
    } finally {
      await context.close();
      await browser.close();
    }
  });

}
