import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Safari 17.0 shipped popovers; checkVisibility arrived in 17.4. Removing
// only that later API exercises the real older-engine path after the sheet
// locks the page, including whether Close and Escape release that lock.
for (const engine of ['chromium', 'webkit'] as const) {
  test(`${engine}: phone sheets close cleanly without checkVisibility`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({
      baseURL, viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true,
      reducedMotion: 'reduce',
    });
    await context.addInitScript(() => {
      Object.defineProperty(Element.prototype, 'checkVisibility', {value: undefined, configurable: true});
    });
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await gotoHydrated(page, 'landscape?q=ChatGPT');
      // The search applied: since 2026-10-31 a short answer lifts ChatGPT into
      // "Names that match", so tap it there, not in the map it moves out of.
      await expect(page.getByRole('status').first()).toHaveText(/^[\d,]+ of [\d,]+ shown/, {timeout: 20_000});
      expect(await page.evaluate(() => typeof HTMLElement.prototype.checkVisibility)).toBe('undefined');
      const tile = page.locator('details[data-landscape-id="chatgpt"] > summary');
      const sheet = page.locator('[data-map-sheet]');
      for (const dismiss of ['Close', 'Escape']) {
        await tile.tap();
        await expect(sheet).toBeVisible();
        await expect(sheet).toHaveAttribute('aria-modal', 'true');
        expect(await page.evaluate(() => document.body.style.position)).toBe('fixed');
        await sheet.locator('[data-map-sheet-close]').focus();
        const reached = new Set<string>();
        for (let step = 0; step < 12 && reached.size < 2; step++) {
          await page.keyboard.press('Tab');
          const action = await page.evaluate(() => {
            const focused = document.activeElement;
            return focused?.hasAttribute('data-primary-link') ? 'Open'
              : focused?.hasAttribute('data-guide-link') ? 'Guide' : null;
          });
          if (action) reached.add(action);
        }
        expect([...reached].sort(), 'Tab must reach both Open and Guide, including Safari touch contexts').toEqual(['Guide', 'Open']);
        if (dismiss === 'Close') await sheet.locator('[data-map-sheet-close]').tap();
        else await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        await expect(page.locator('html')).not.toHaveAttribute('data-map-sheet-open');
        expect(await page.evaluate(() => document.body.style.position)).not.toBe('fixed');
        expect(await page.locator('.navbar').evaluate((nav) => nav.closest('[inert]'))).toBeNull();
      }
      expect(errors, 'the compatibility path must not throw after locking the document').toEqual([]);
    } finally {
      await context.close();
      await browser.close();
    }
  });
}
