import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const engine of ['chromium', 'webkit'] as const) {
  test(`${engine}: a phone sheet follows its card when a pending search relocates it`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    try {
      const context = await browser.newContext({
        baseURL, viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true,
      });
      const page = await context.newPage();
      await gotoHydrated(page, 'landscape');
      const tile = page.locator('details[data-landscape-id="grok"]');
      const originalTile = await tile.elementHandle();
      expect(originalTile).not.toBeNull();

      await test.step('open the existing tile before the deferred search commits', async () => {
        // Put both real DOM events in one turn to deterministically exercise
        // the quick-input window: the search box updates now, while React's
        // deferred filter later moves this entry into "Names that match".
        // No element, browser API or application state is replaced.
        await page.evaluate(() => {
          const input = document.querySelector<HTMLInputElement>('#landscape-q')!;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Grok');
          input.dispatchEvent(new Event('input', {bubbles: true}));
          document.querySelector<HTMLElement>('details[data-landscape-id="grok"] > summary')!.click();
        });
        await expect(page.locator('#landscape-q')).toHaveValue('Grok');
        await expect.poll(() => originalTile!.evaluate((element) => element.isConnected), {
          message: 'the search must actually replace the original tile node',
        }).toBe(false);
        await expect(page.locator('[aria-labelledby="landscape-named-title"]').locator(tile)).toBeVisible();
      });

      const card = tile.locator('[data-standard-card]');
      const more = card.locator('[data-map-card-more]');
      await test.step('keep the replacement card usable as the phone sheet', async () => {
        await expect(tile).toHaveJSProperty('open', true);
        await expect(card).toHaveAttribute('data-map-sheet', '');
        await expect(card).toHaveAttribute('role', 'dialog');
        expect(await card.evaluate((element) => element.matches(':popover-open'))).toBe(true);
        await expect(card.locator('[data-map-sheet-close]')).toBeVisible();
        await expect(page.locator('[data-map-sheet]')).toHaveCount(1);
        await expect(more).toHaveJSProperty('open', false);
        await more.locator('> summary').click();
        await expect(more).toHaveJSProperty('open', true);
        await expect(tile).toHaveJSProperty('open', true);
      });

      await test.step('preserve an expanded disclosure during an ordinary card update', async () => {
        const currentCard = await card.elementHandle();
        const compare = card.getByRole('button', {name: 'Add Grok (assistant) to compare', exact: true});
        await compare.focus();
        // Test keyboard focus across the render, rather than imposing a
        // pointer-focus policy on WebKit's native button activation.
        await compare.press('Enter');
        const selected = card.getByRole('button', {name: 'Remove Grok (assistant) from compare', exact: true});
        await expect(selected).toHaveAttribute('aria-pressed', 'true');
        await expect(selected).toBeFocused();
        expect(await currentCard!.evaluate((element) => element.isConnected)).toBe(true);
        await expect(more).toHaveJSProperty('open', true);
        await expect(card).toBeVisible();
        await more.locator('> summary').click();
        await expect(more).toHaveJSProperty('open', false);
        await expect(tile).toHaveJSProperty('open', true);
      });

      await test.step('release the document and restore focus on dismissal', async () => {
        await page.keyboard.press('Escape');
        await expect(tile).toHaveJSProperty('open', false);
        await expect(tile.locator('> summary')).toBeFocused();
        await expect(page.locator('[data-map-sheet]')).toHaveCount(0);
        await expect(page.locator('html')).not.toHaveAttribute('data-map-sheet-open');
        expect(await page.evaluate(() => document.body.style.position)).not.toBe('fixed');
        expect(await page.locator('.navbar').evaluate((nav) => nav.closest('[inert]'))).toBeNull();
      });
    } finally {
      await browser.close();
    }
  });
}
