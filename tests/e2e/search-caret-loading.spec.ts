import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

const INITIAL = /\/search-transport(?!-body)[^/?]*\.json(?:\?|$)/;
const QUERY = 'build a small website with tests';

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [390, 1280]) {
    test(`${name} ${width}px: a cold search download preserves the reader's edited caret`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, hasTouch: width < 760, isMobile: width < 760, reducedMotion: 'reduce'});
      const page = await context.newPage();
      let release!: () => void, started!: () => void;
      const held = new Promise<void>(resolve => { release = resolve; });
      const requested = new Promise<void>(resolve => { started = resolve; });
      await page.route(INITIAL, async route => { started(); await held; await route.continue(); });
      try {
        await gotoHydrated(page, '');
        const input = page.locator('input.navbar__search-input');
        await input.fill('AI');
        await requested;
        await input.fill(QUERY);
        for (let index = 0; index < 8; index++) await input.press('ArrowLeft');
        await expect.poll(() => input.evaluate(element => (element as HTMLInputElement).selectionStart)).toBe(QUERY.length - 8);
        release();
        // This role is assigned when autocomplete wraps the existing input.
        // Wait beyond its synchronous focus restore and the next native frame,
        // so an outstanding phone focus timer cannot make the assertion pass
        // briefly before resetting the reader's caret.
        await expect(input).toHaveAttribute('role', 'combobox');
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await expect(input).toBeFocused();
        await expect(input).toHaveValue(QUERY);
        await expect.poll(() => input.evaluate(element => (element as HTMLInputElement).selectionStart), 'initial-index completion preserves the caret instead of moving it to the end').toBe(QUERY.length - 8);
        await input.press('ArrowLeft');
        await expect.poll(() => input.evaluate(element => (element as HTMLInputElement).selectionStart)).toBe(QUERY.length - 9);
      } finally { release(); await context.close(); await browser.close(); }
    });
  }

  test(`${name}: genuine phone refocus still puts Backspace at the end`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, reducedMotion: 'reduce'});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, '');
      const input = page.locator('input.navbar__search-input');
      await input.fill('AI');
      await expect(input).toHaveAttribute('role', 'combobox');
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await input.press('ArrowLeft');
      await input.press('ArrowLeft');
      await expect.poll(() => input.evaluate(element => (element as HTMLInputElement).selectionStart)).toBe(0);
      await input.press('Escape');
      await page.locator('main h1').click();
      await expect(input).not.toBeFocused();
      await input.tap();
      await expect(input).toBeFocused();
      await expect.poll(() => input.evaluate(element => (element as HTMLInputElement).selectionStart)).toBe(2);
      await input.press('Backspace');
      await expect(input).toHaveValue('A');
    } finally { await context.close(); await browser.close(); }
  });
}
