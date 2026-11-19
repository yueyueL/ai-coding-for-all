import {test, expect, chromium, webkit, type Page, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

const BODY = /\/search-transport-body[^/?]*\.json(?:\?|$)/;
const menuFor = (page: Page) => page.locator('.navbar__search [class*="dropdownMenu"]').first();
const retryFor = (page: Page) => page.getByRole('button', {name: 'Retry full text', exact: true});
// On a section page the strip also holds the scope chip, off by default
// (2026-11-11: the navbar searches the whole site; the chip narrows it).
const chipFor = (page: Page) => page.getByRole('button', {name: 'Only in Tools', exact: true});
const allResultsFor = (page: Page) => page.getByRole('link', {name: 'All results', exact: true});

async function interruptedSearch(page: Page) {
  let attempts = 0;
  await page.route(BODY, async (route) => {
    if (++attempts === 1) await route.fulfill({status: 503, body: 'Controlled interruption'});
    else await route.continue();
  });
  await gotoHydrated(page, 'docs/tools');
  await page.locator('input.navbar__search-input').fill('AI');
  await expect(retryFor(page)).toBeVisible();
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(page.locator('[data-search-body-loading="false"]'), 'the final interrupted callback has replaced its pending footer').toBeVisible();
}

async function expectInsideViewport(locator: Locator) {
  const rect = await locator.boundingBox();
  expect(rect).not.toBeNull();
  const configured = locator.page().viewportSize()!;
  const visual = await locator.page().evaluate(() => ({left: visualViewport?.offsetLeft ?? 0, top: visualViewport?.offsetTop ?? 0, width: visualViewport?.width ?? null, height: visualViewport?.height ?? null}));
  const ceiling = {left: visual.left, top: visual.top, right: Math.min(configured.width, visual.left + (visual.width ?? configured.width)), bottom: Math.min(configured.height, visual.top + (visual.height ?? configured.height))};
  expect(rect!.x).toBeGreaterThanOrEqual(ceiling.left - 1);
  expect(rect!.x + rect!.width).toBeLessThanOrEqual(ceiling.right + 1);
  expect(rect!.y).toBeGreaterThanOrEqual(ceiling.top - 1);
  expect(rect!.y + rect!.height, 'the visible overlay must fit the configured or smaller visual viewport').toBeLessThanOrEqual(ceiling.bottom - 7);
  return rect!;
}

async function expectSeparatePanels(page: Page) {
  const strip = retryFor(page).locator('..');
  const stripRect = await expectInsideViewport(strip);
  const menu = menuFor(page);
  const menuRect = await expectInsideViewport(menu);
  // Since 2026-11-12 the strip is the panel's first row (one surface, their
  // hairlines shared), so the panel starts at the strip's bottom edge; it
  // must still never cover any of the strip.
  expect(menuRect.y, 'the entire suggestions panel starts below the action strip').toBeGreaterThanOrEqual(stripRect.y + stripRect.height - 1);
  expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)), 'CSS overflow must not enlarge the measured viewport ceiling').toBeLessThanOrEqual(page.viewportSize()!.width);
  return {strip, menu};
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430, 1280]) {
    test(`${name} ${width}px: enlarged search actions and suggestions remain separate and scrollable`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: width < 760, hasTouch: width < 760});
      const page = await context.newPage();
      try {
        await interruptedSearch(page);
        // Enlarge root text after the panel exists: the measured strip must
        // adapt to real wrapping, not just a first-render desktop reservation.
        const title = page.getByRole('option').first().locator('[class*="hitTitle"]');
        const ordinaryTitleHeight = (await title.boundingBox())!.height;
        await page.evaluate(() => document.documentElement.style.fontSize = '200%');
        // WebKit can paint an intermediate descendant layout after a root
        // size change. Judge real doubled text geometry, not computed style.
        await expect.poll(async () => (await title.boundingBox())!.height).toBeGreaterThanOrEqual(ordinaryTitleHeight * 1.9);
        const {menu} = await expectSeparatePanels(page);
        const first = page.getByRole('option').first();
        const option = (await first.boundingBox())!;
        for (const words of await first.locator('[class*="hitTitle"], [class*="hitPath"]').all()) {
          const rect = (await words.boundingBox())!;
          expect(rect.y, 'large text starts inside its own suggestion').toBeGreaterThanOrEqual(option.y);
          expect(rect.y + rect.height, 'large text cannot paint onto the next suggestion').toBeLessThanOrEqual(option.y + option.height);
        }
        const options = page.getByRole('option');
        // Nothing is chosen until the arrows choose it (2026-11-11), so the
        // first ArrowDown selects the first row and one more per row after.
        for (let index = 0; index < await options.count(); index++) await page.keyboard.press('ArrowDown');
        await expect(options.last()).toHaveAttribute('aria-selected', 'true');
        const selected = (await options.last().boundingBox())!;
        const visibleMenu = (await menu.boundingBox())!;
        expect(selected.y, 'the library keeps the keyboard cursor visible in the scrollable menu').toBeGreaterThanOrEqual(visibleMenu.y);
        expect(selected.y + selected.height).toBeLessThanOrEqual(visibleMenu.y + visibleMenu.height);
        await expect(page.locator('input.navbar__search-input')).toBeFocused();
        await menu.evaluate((element) => { element.scrollTop = element.scrollHeight; });
        const footer = menu.getByRole('link', {name: /^All results for/});
        await expect(footer).toBeVisible();
        const bottom = (await footer.boundingBox())!;
        const bounds = (await menu.boundingBox())!;
        expect(bottom.y).toBeGreaterThanOrEqual(bounds.y);
        expect(bottom.y + bottom.height).toBeLessThanOrEqual(bounds.y + bounds.height);
        // A smaller available viewport must update an already-open panel.
        await page.setViewportSize({width, height: 568});
        await expect.poll(async () => {
          const r = (await menu.boundingBox())!;
          return r.y + r.height;
        }).toBeLessThanOrEqual(561);
        await expectSeparatePanels(page);
        await menu.evaluate((element) => { element.scrollTop = element.scrollHeight; });
        const footerAfter = (await footer.boundingBox())!;
        const menuAfter = (await menu.boundingBox())!;
        expect(footerAfter.y + footerAfter.height).toBeLessThanOrEqual(menuAfter.y + menuAfter.height);
      } finally { await context.close(); await browser.close(); }
    });
  }

  test(`${name}: ordinary-size search actions meet the phone target and leave useful results visible`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      await interruptedSearch(page);
      const retry = retryFor(page);
      for (const action of [chipFor(page), retry, allResultsFor(page)]) {
        const rect = (await action.boundingBox())!;
        expect(rect.height, 'actual action hit area').toBeGreaterThanOrEqual(44);
        expect(rect.width).toBeGreaterThanOrEqual(44);
        expect(await action.evaluate((element) => {const r = element.getBoundingClientRect(); return element.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));})).toBe(true);
      }
      await expectSeparatePanels(page);
      await retry.tap();
      await expect(page.getByRole('option').first()).toBeVisible();
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
      await expect(page.locator('input.navbar__search-input')).toBeFocused();
      await expectInsideViewport(menuFor(page));
    } finally { await context.close(); await browser.close(); }
  });

  for (const [width, height] of [[360, 360], [390, 390]] as const) {
    test(`${name} ${width}×${height}: enlarged actions retain useful results and native access in a short viewport`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height}, isMobile: true, hasTouch: true});
      const page = await context.newPage();
      try {
        await interruptedSearch(page);
        const title = page.getByRole('option').first().locator('[class*="hitTitle"]');
        const ordinaryTitleHeight = (await title.boundingBox())!.height;
        await page.evaluate(() => document.documentElement.style.fontSize = '200%');
        // WebKit can paint an intermediate descendant layout after a root
        // size change. Judge real doubled text geometry, not computed style.
        await expect.poll(async () => (await title.boundingBox())!.height).toBeGreaterThanOrEqual(ordinaryTitleHeight * 1.9);
        const {strip, menu} = await expectSeparatePanels(page);
        expect(await strip.evaluate((element) => element.scrollHeight > element.clientHeight), 'a tall action strip scrolls instead of consuming every result').toBe(true);
        expect((await menu.boundingBox())!.height, 'retain space for useful suggestions').toBeGreaterThanOrEqual(56);
        const input = page.locator('input.navbar__search-input');
        await input.focus();
        const next = name === 'WebKit' ? 'Alt+Tab' : 'Tab';
        await page.keyboard.press(next); // Clear
        await page.keyboard.press(next); // The scope chip, first in the persistent strip
        await expect(chipFor(page)).toBeFocused();
        await page.keyboard.press(next); // Retry, scrolled into the persistent strip
        const retry = retryFor(page);
        await expect(retry).toBeFocused();
        for (const action of [retry, allResultsFor(page)]) {
          if (action !== retry) await page.keyboard.press(next);
          await expect(action).toBeFocused();
          const rect = await expectInsideViewport(action);
          const clip = (await strip.boundingBox())!;
          expect(rect.y).toBeGreaterThanOrEqual(clip.y);
          expect(rect.y + rect.height).toBeLessThanOrEqual(clip.y + clip.height);
          expect(await action.evaluate((element) => {const r = element.getBoundingClientRect(); return element.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));})).toBe(true);
        }
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/search\?q=AI$/);
        await expect(page.locator('#search-page-query')).toHaveValue('AI');
      } finally { await context.close(); await browser.close(); }
    });
  }

  test(`${name}: enlarged initial-download recovery has a usable phone target`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 568}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    let attempts = 0;
    try {
      await page.route(/\/search-transport(?!-body)[^/?]*\.json(?:\?|$)/, async (route) => {
        if (++attempts === 1) await route.fulfill({status: 503, body: 'Controlled interruption'});
        else await route.continue();
      });
      await gotoHydrated(page, '');
      await page.evaluate(() => document.documentElement.style.fontSize = '200%');
      const input = page.locator('input.navbar__search-input');
      await input.fill('AI');
      const retry = page.locator('[data-search-error]').getByRole('button', {name: 'Try again', exact: true});
      await expect(retry).toBeVisible();
      const rect = await expectInsideViewport(retry);
      expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.width).toBeGreaterThanOrEqual(44);
      await retry.tap();
      await expect(input).toBeFocused();
      await expect(page.getByRole('option').first()).toBeVisible();
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
      expect(attempts).toBe(2);
    } finally { await context.close(); await browser.close(); }
  });

  test(`${name}: a short phone viewport scrolls search suggestions instead of losing its footer`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 480}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      await interruptedSearch(page);
      const {menu} = await expectSeparatePanels(page);
      expect(await menu.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
      await menu.evaluate((element) => { element.scrollTop = element.scrollHeight; });
      const footer = menu.getByRole('link', {name: /^All results for/});
      await expectInsideViewport(footer);
      await footer.click();
      // The whole site: the chip was never turned on.
      await expect(page).toHaveURL(/search\?q=AI$/);
      await expect(page.locator('#search-page-query')).toHaveValue('AI');
      await expect(page.locator('[data-search-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
    } finally { await context.close(); await browser.close(); }
  });

  for (const width of [390, 1280]) for (const interrupted of [false, true]) {
    test(`${name} ${width}px: native ${name === 'WebKit' ? 'Option+Tab' : 'Tab'} reaches persistent ${interrupted ? 'Retry' : 'All results'} without Escape`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: width < 760, hasTouch: width < 760});
      const page = await context.newPage();
      try {
        if (interrupted) await interruptedSearch(page);
        else {
          await gotoHydrated(page, 'docs/tools');
          await page.locator('input.navbar__search-input').fill('AI');
          await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
        }
        const input = page.locator('input.navbar__search-input');
        await input.focus();
        await expect(page.getByRole('option').first()).toBeVisible();
        const before = page.url();
        const next = name === 'WebKit' ? 'Alt+Tab' : 'Tab';
        await page.keyboard.press(next);
        await expect(page.getByRole('button', {name: 'Clear the search', exact: true})).toBeFocused();
        await expect(menuFor(page)).toBeHidden();
        expect(page.url()).toBe(before);
        await page.keyboard.press(next);
        await expect(chipFor(page)).toBeFocused();
        await page.keyboard.press(next);
        const action = interrupted ? retryFor(page) : allResultsFor(page);
        await expect(action).toBeFocused();
        await page.keyboard.press('Enter');
        if (interrupted) {
          await expect(input).toBeFocused();
          await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
          await expect(page.getByRole('option').first()).toBeVisible();
        } else {
          await expect(page).toHaveURL(/search\?q=AI$/);
          await expect(page.locator('#search-page-query')).toHaveValue('AI');
        }
      } finally { await context.close(); await browser.close(); }
    });
  }

  test(`${name}: composing Option+Tab does not dismiss suggestions or submit the query`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      await interruptedSearch(page);
      const input = page.locator('input.navbar__search-input');
      const before = page.url();
      for (const mode of ['composing', '229'] as const) {
        // Browser-event preservation control for the component guard; this
        // does not simulate a physical language-specific IME implementation.
        await input.evaluate((element, mode) => element.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Tab', altKey: true, bubbles: true, isComposing: mode === 'composing', keyCode: mode === '229' ? 229 : 9,
        })), mode);
        await expect(input).toBeFocused();
        await expect(page.getByRole('option').first()).toBeVisible();
        expect(page.url()).toBe(before);
      }
    } finally { await context.close(); await browser.close(); }
  });

  test(`${name}: reverse native Tab leaves suggestions without activating a result`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 1280, height: 844}});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, 'docs/tools');
      const input = page.locator('input.navbar__search-input');
      await input.fill('AI');
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
      await input.focus();
      const before = page.url();
      await page.keyboard.press(name === 'WebKit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
      await expect(menuFor(page)).toBeHidden();
      expect(page.url()).toBe(before);
      expect(await page.evaluate(() => document.activeElement?.closest('.navbar') !== null && document.activeElement?.tagName !== 'INPUT')).toBe(true);
    } finally { await context.close(); await browser.close(); }
  });
}
