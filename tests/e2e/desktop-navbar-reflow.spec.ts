import {test, expect, chromium, webkit, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

async function textSize(page: Page, percent: number): Promise<void> {
  await page.evaluate((value) => document.documentElement.style.setProperty('font-size', `${value}%`, 'important'), percent);
  await expect.poll(() => page.locator('.navbar__inner .navbar__link').evaluateAll((links) =>
    [...new Set(links.map((link) => getComputedStyle(link).fontSize))],
  )).toEqual([`${16 * percent / 100}px`]);
}

async function headerGeometry(page: Page) {
  return page.locator('nav.navbar').evaluate((nav) => {
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return {x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom};
    };
    const targets = [...nav.querySelectorAll<HTMLElement>('.navbar__inner .navbar__brand, .navbar__inner .navbar__link, .navbar__inner .clean-btn, .navbar__inner input.navbar__search-input')]
      .filter((element) => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
    const title = nav.querySelector<HTMLElement>('.navbar__inner .navbar__title')!;
    const style = getComputedStyle(nav);
    const rows = targets.map((element) => {
      const rect = element.getBoundingClientRect();
      return {name: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '', box: box(element),
        hits: [0.2, 0.5, 0.8].map((fraction) => {
          const hit = document.elementFromPoint(rect.x + rect.width * fraction, rect.y + rect.height / 2);
          // Search's hint/Clear share its field; unrelated navbar controls may not.
          return Boolean(hit && (element.contains(hit) || element.matches('input') && hit.closest('.navbar__search') === element.closest('.navbar__search')));
        })};
    });
    return {nav: box(nav), targets: rows, title: {width: title.clientWidth, fullWidth: title.scrollWidth, font: getComputedStyle(title).fontSize},
      connection: {nav: nav.isConnected, title: title.isConnected, url: location.href,
        heading: document.querySelector('main h1')?.textContent, readyState: document.readyState},
      padding: parseFloat(style.paddingTop) + parseFloat(style.paddingBottom), border: parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth),
      rowGap: parseFloat(getComputedStyle(nav.querySelector('.navbar__inner')!).rowGap) || 0};
  });
}

async function assertHeader(page: Page, width: number, height: number, rows: number, percent: number) {
  const geometry = await headerGeometry(page);
  if (!geometry.connection.nav || !geometry.connection.title || geometry.title.font === '') {
    await test.info().attach('unmounted-header-sample', {body: JSON.stringify(geometry), contentType: 'application/json'});
  }
  expect(geometry.title.font).toBe(`${16 * percent / 100}px`);
  expect(geometry.title.width, 'the complete site name remains readable').toBeGreaterThanOrEqual(geometry.title.fullWidth - 1);
  for (const {name, box, hits} of geometry.targets) {
    expect(box.x, `${name}: left edge`).toBeGreaterThanOrEqual(0);
    expect(box.right, `${name}: configured viewport right edge`).toBeLessThanOrEqual(width);
    expect(box.y, `${name}: top edge`).toBeGreaterThanOrEqual(geometry.nav.y - 1);
    expect(box.bottom, `${name}: inside navbar`).toBeLessThanOrEqual(geometry.nav.bottom + 1);
    expect(box.bottom, `${name}: inside viewport`).toBeLessThanOrEqual(height);
    expect(box.height, `${name}: a useful target remains`).toBeGreaterThanOrEqual(percent === 200 ? 44 : 24);
    expect(hits, `${name}: other controls do not cover its target`).toEqual([true, true, true]);
  }
  for (let a = 0; a < geometry.targets.length; a++) for (let b = a + 1; b < geometry.targets.length; b++) {
    const first = geometry.targets[a], second = geometry.targets[b];
    const horizontal = Math.min(first.box.right, second.box.right) - Math.max(first.box.x, second.box.x);
    const vertical = Math.min(first.box.bottom, second.box.bottom) - Math.max(first.box.y, second.box.y);
    expect(horizontal <= 1 || vertical <= 1, `${first.name} and ${second.name} must not overlap`).toBe(true);
  }
  const largest = Math.max(...geometry.targets.map((target) => target.box.height));
  expect(geometry.nav.height, 'wrapping does not add an unnecessary blank row').toBeLessThanOrEqual(rows * largest + geometry.padding + geometry.border + (rows - 1) * geometry.rowGap + 1);
  return geometry;
}

// The bar is seven plain links since 2026-11-11 (src/data/siteNav.ts). The
// Browse dropdown these tests also drove (its panel bounded in short
// viewports, arrow keys, pointer travel into it) is gone with its code;
// every reflow, target-size and anchor-offset check below is unchanged.
const SUBJECTS = ['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore', 'Landscape'];

async function assertSubjects(page: Page) {
  const links = page.locator('.navbar__inner .navbar__items:not(.navbar__items--right) .navbar__link');
  await expect(links).toHaveText(SUBJECTS);
  await expect(page.locator('.navbar__inner .dropdown')).toHaveCount(0);
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name}: ordinary desktop navigation is the passing control`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'docs/tools/editors/cursor');
      await assertHeader(page, 1280, 900, 1, 100);
      await assertSubjects(page);
      // One lit item, and it says where the page sits.
      await expect(page.locator('.navbar__inner .navbar__link--active')).toHaveText(['Tools']);
      const first = page.locator('.navbar__inner').getByRole('link', {name: 'Start here', exact: true});
      await first.focus();
      await page.keyboard.press(name === 'WebKit' ? 'Alt+Tab' : 'Tab');
      await expect(page.locator('.navbar__inner').getByRole('link', {name: 'Tools', exact: true})).toBeFocused();
    } finally { await context.close(); await browser.close(); }
  });

  for (const [width, height] of [[997, 900], [1280, 900], [1440, 900], [997, 600], [1280, 600]] as const) {
    test(`${name} ${width}x${height}: 200% desktop text wraps into bounded navigation`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height}, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/editors/cursor');
        await textSize(page, 200);
        const enlarged = await assertHeader(page, width, height, 2, 200);
        await assertSubjects(page);
        // Every link of the wrapped bar takes keyboard focus on the screen.
        const links = page.locator('.navbar__inner .navbar__items:not(.navbar__items--right) .navbar__link');
        for (let index = 0; index < SUBJECTS.length; index++) {
          await links.nth(index).focus();
          await expect(links.nth(index)).toBeFocused();
          await expect(links.nth(index)).toBeInViewport({ratio: 1});
        }

        // A tool guide's outline is the Outline menu at the end of its sticky
        // tab row since 2026-10-26 (the TOC column is the About rail now), so
        // the heading must clear the wrapped navbar AND that row, and the row
        // must stick under the measured navbar (e2e-fix 2026-10-26).
        const outline = page.locator('[data-tool-tabs] details');
        await outline.locator(':scope > summary').click();
        await outline.getByRole('link', {name: 'Try one small change', exact: true}).click();
        const heading = page.locator('h2#try-one-small-change');
        await expect(heading).toBeInViewport({ratio: 1});
        const offsets = await page.evaluate(() => ({
          navbar: document.querySelector('nav.navbar')!.getBoundingClientRect().bottom,
          heading: document.querySelector('h2#try-one-small-change')!.getBoundingClientRect().top,
          tabs: document.querySelector('[data-tool-tabs]')!.getBoundingClientRect().top,
          tabsBottom: document.querySelector('[data-tool-tabs]')!.getBoundingClientRect().bottom,
        }));
        expect(offsets.heading, 'native heading navigation clears the actual wrapped header').toBeGreaterThanOrEqual(offsets.navbar);
        expect(offsets.heading, 'and the sticky tab row under it').toBeGreaterThanOrEqual(offsets.tabsBottom - 1);
        expect(offsets.tabs, 'the sticky tab row uses the measured header height').toBeGreaterThanOrEqual(offsets.navbar - 1);

        // Client navigation keeps the measured offset and native Back route.
        // (Through "Start here": Help left the bar on 2026-11-11.)
        await page.locator('.navbar__inner').getByRole('link', {name: 'Start here', exact: true}).click();
        await expect(page).toHaveURL(/\/docs\/start-here\/paths\/the-full-path\/?$/);
        await expect(page.locator('main h1')).toBeVisible();
        await assertHeader(page, width, height, 2, 200);
        await page.goBack();
        await expect(page).toHaveURL(/\/docs\/tools\/editors\/cursor#try-one-small-change$/);
        await expect(page.getByRole('heading', {name: 'Cursor', exact: true, level: 1})).toBeVisible();
        if (width === 1280 && height === 900) {
          await page.locator('.navbar__inner').getByRole('link', {name: 'Landscape', exact: true}).click();
          await expect(page).toHaveURL(/\/landscape\/?$/);
          // A client-side URL change precedes the lazy route's mount. Use the
          // same 15s readiness budget as gotoHydrated before the unchanged
          // visibility and layout assertions; Cursor may still be rendered.
          await page.waitForSelector('main[data-atlas-mode]', {state: 'attached', timeout: 15_000});
          await expect(page.getByRole('heading', {name: 'The AI coding landscape', exact: true, level: 1})).toBeVisible();
          await assertHeader(page, width, height, 2, 200);
          await page.goBack();
          await expect(page).toHaveURL(/\/docs\/tools\/editors\/cursor#try-one-small-change$/);
          await expect(page.getByRole('heading', {name: 'Cursor', exact: true, level: 1})).toBeVisible();
        }
        await textSize(page, 100);
        const smaller = await assertHeader(page, width, height, 1, 100);
        expect(smaller.nav.height, 'the measured minimum does not trap the taller prior height').toBeLessThan(enlarged.nav.height);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });
  }

  for (const family of ['Arial, sans-serif', 'Verdana, sans-serif']) {
    test(`${name}: enlarged navigation fits two rows with ${family}`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 997, height: 600}, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/editors/cursor');
        // The default Apple system face missed the wider fallback metrics
        // that made the same navigation take three rows on the Linux runner.
        await page.evaluate((font) => document.documentElement.style.setProperty('--ifm-font-family-base', font), family);
        await page.evaluate(() => document.fonts.ready);
        await textSize(page, 200);
        await assertHeader(page, 997, 600, 2, 200);
        await assertSubjects(page);
        await textSize(page, 100);
        // Seven links, the repository's mark, the theme toggle and Search
        // share one row at 997px in a wide face too: the field rests as its
        // icon button below 1260px.
        await assertHeader(page, 997, 600, 1, 100);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(997);
        // And where the field becomes a field (2026-11-20: in Verdana the bar
        // wrapped at 1200-1210px once the mark joined it, while the field
        // still opened at 1200px).
        for (const wide of [1259, 1260]) {
          await page.setViewportSize({width: wide, height: 600});
          await assertHeader(page, wide, 600, 1, 100);
        }
      } finally { await context.close(); await browser.close(); }
    });
  }

  test(`${name}: enlarged no-script navigation and anchors stay in normal flow`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 1280, height: 900}, javaScriptEnabled: false, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      await page.goto('docs/tools/editors/cursor');
      await textSize(page, 200);
      await assertHeader(page, 1280, 900, 2, 200);
      await expect(page.locator('nav.navbar')).toHaveCSS('position', 'static');
      await assertSubjects(page);
      // The seven links are plain links: Tab walks them without a script.
      const links = page.locator('.navbar__inner .navbar__items:not(.navbar__items--right) .navbar__link');
      await page.locator('.navbar__inner .navbar__brand').focus();
      for (let index = 0; index < SUBJECTS.length; index++) {
        await page.keyboard.press(name === 'WebKit' ? 'Alt+Tab' : 'Tab');
        const link = links.nth(index);
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport({ratio: 1});
        const box = await link.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
      }
      // The tool guide's Outline menu (2026-10-26) is a native <details>, so it
      // opens without JavaScript too (e2e-fix 2026-10-26).
      const outline = page.locator('[data-tool-tabs] details');
      await outline.locator(':scope > summary').click();
      await outline.getByRole('link', {name: 'Try one small change', exact: true}).click();
      const heading = page.locator('h2#try-one-small-change');
      await expect(heading).toBeInViewport({ratio: 1});
      expect(await heading.evaluate((element) => {
        const box = element.getBoundingClientRect(), hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return Boolean(hit && element.contains(hit));
      }), 'the non-sticky header does not cover native anchor destinations').toBe(true);
      const fallback = page.getByRole('navigation', {name: 'Site navigation without JavaScript'});
      await fallback.locator('summary').click();
      await fallback.getByRole('link', {name: 'Learn', exact: true}).click();
      await expect(page).toHaveURL(/\/learning\/?$/);
      await expect(page.locator('main h1')).toBeVisible();
    } finally { await context.close(); await browser.close(); }
  });
}
