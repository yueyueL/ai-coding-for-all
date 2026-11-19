import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

const BODY = /\/search-transport-body[^/?]*\.json(?:\?|$)/;

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const [width, action] of [[390, 'click'], [390, 'tap'], [390, 'keyboard'], [1280, 'click']] as const) {
    test(`${name} ${width}px: full-text retry survives ${action} activation`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: width < 760, hasTouch: width < 760});
      const page = await context.newPage();
      let attempts = 0;
      try {
        await page.route(BODY, async (route) => {
          if (++attempts === 1) await route.fulfill({status: 503, body: 'Controlled interruption'});
          else await route.continue();
        });
        await gotoHydrated(page, '');
        const input = page.locator('input.navbar__search-input');
        await input.fill('write regression tests with AI');
        const retry = page.getByRole('button', {name: 'Retry full text', exact: true});
        await expect(retry).toBeVisible();
        if (action === 'keyboard') {
          await input.focus();
          // Dismiss the library-owned suggestions before moving to the
          // persistent retry strip; native button activation is the control.
          await page.keyboard.press('Escape');
          // WebKit's default preference includes links/buttons with Option+Tab.
          const next = name === 'WebKit' ? 'Alt+Tab' : 'Tab';
          await page.keyboard.press(next); // Clear
          await page.keyboard.press(next); // Retry
          await expect(retry).toBeFocused();
          await page.keyboard.press('Enter');
        } else if (action === 'tap') await retry.tap();
        else await retry.click();
        await expect(input, 'activation keeps the continuing reader in the search field').toBeFocused();
        await expect(page.getByRole('option').first(), 'retry must restore usable suggestions, not merely transfer bytes').toBeVisible();
        await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
        await expect(input).toHaveValue('write regression tests with AI');
        expect(attempts).toBe(2);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
