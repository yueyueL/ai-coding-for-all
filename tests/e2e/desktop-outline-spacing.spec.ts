import {test, expect, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

async function shortWordLineSpan(link: Locator): Promise<number> {
  return link.evaluate((element) => {
    const content = element.textContent ?? '';
    const word = /\b[a-z]{3}\b/i.exec(content) ?? /[a-z]{3}/i.exec(content);
    if (!word) throw new Error('The real outline fixture needs three consecutive letters');
    const chars: Array<{node: Text; offset: number}> = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      for (let offset = 0; offset < node.length; offset++) chars.push({node, offset});
    }
    const tops = chars.slice(word.index, word.index + 3).map(({node, offset}) => {
      const range = document.createRange();
      range.setStart(node, offset); range.setEnd(node, offset + 1);
      return range.getBoundingClientRect().top;
    });
    return Math.max(...tops) - Math.min(...tops);
  });
}

for (const engine of ['chromium', 'webkit'] as const) {
  for (const width of [997, 1280]) {
    // CHANGED 2026-10-26 (e2e-fix): a connected tool guide is a repository
    // page since the design-led rebuild, and its outline is the Outline menu at
    // the end of its sticky tab row (GitHub's README outline), not the TOC
    // column. The same promise is pinned there: same links at both sizes, the
    // text scales, a real short word stays on one line, the menu stays inside
    // the screen, the focus ring shows, and Enter lands the heading clear of
    // the navbar AND the sticky tab row. The handbook page keeps the nested
    // TOC column and its unchanged test below.
    test(`${engine} ${width}: a tool guide's Outline menu stays readable at ordinary and doubled text on docs/tools/editors/cursor`, async ({playwright, baseURL}, testInfo) => {
      const route = 'docs/tools/editors/cursor';
      const browser = await playwright[engine].launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, route);
        const menu = page.locator('[data-tool-tabs] details');
        const links = menu.locator('ul a');
        const paragraph = page.locator('.theme-doc-markdown > p').first();
        const baseline = await page.evaluate(() => ({
          root: parseFloat(getComputedStyle(document.documentElement).fontSize),
          article: parseFloat(getComputedStyle(document.querySelector('.theme-doc-markdown > p')!).fontSize),
          outline: parseFloat(getComputedStyle(document.querySelector('[data-tool-tabs] details ul a')!).fontSize),
        }));
        const identities = await links.evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.getAttribute('href')]));
        expect(identities.length, 'the guide has an outline').toBeGreaterThan(2);
        for (const scale of [1, 2]) {
          await page.evaluate((size) => document.documentElement.style.setProperty('font-size', `${size}px`, 'important'), baseline.root * scale);
          await expect.poll(async () => ({
            root: await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)),
            article: await paragraph.evaluate((node) => parseFloat(getComputedStyle(node).fontSize)),
            // To the hundredth: WebKit reports 0.85rem at 32px as 27.200001.
            outline: await links.first().evaluate((node) => Math.round(parseFloat(getComputedStyle(node).fontSize) * 100) / 100),
          })).toEqual({root: baseline.root * scale, article: baseline.article * scale, outline: Math.round(baseline.outline * scale * 100) / 100});
          expect(await links.evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.getAttribute('href')]))).toEqual(identities);
          // Opened from the keyboard, as a keyboard reader opens it.
          await menu.locator(':scope > summary').focus();
          await page.keyboard.press('Enter');
          await expect(menu).toHaveJSProperty('open', true);
          const tallest = await links.evaluateAll((nodes) => nodes.map((node) => ({href: node.getAttribute('href')!, height: node.getBoundingClientRect().height})).sort((a, b) => b.height - a.height));
          const link = menu.locator(`ul a[href="${tallest[0]!.href}"]`);
          await link.focus();
          await expect(link).toBeFocused();
          const bounds = await link.evaluate((node) => ({
            label: node.textContent, link: node.getBoundingClientRect().toJSON(),
            pane: node.closest('ul')!.getBoundingClientRect().toJSON(),
            outlineWidth: parseFloat(getComputedStyle(node).outlineWidth),
            outlineStyle: getComputedStyle(node).outlineStyle,
          }));
          await testInfo.attach(`real-outline-${scale}x`, {body: JSON.stringify({engine, width, route, scale, ...bounds}), contentType: 'application/json'});
          expect(await shortWordLineSpan(link), 'three consecutive letters of the real label must fit on one line').toBeLessThan(1);
          expect(bounds.pane.left, 'the menu stays inside the screen').toBeGreaterThanOrEqual(0);
          expect(bounds.pane.right, 'the menu stays inside the screen').toBeLessThanOrEqual(width);
          expect(bounds.link.left).toBeGreaterThanOrEqual(bounds.pane.left);
          expect(bounds.link.right).toBeLessThanOrEqual(bounds.pane.right);
          // Permit one fractional layout pixel, never a clipped label section.
          expect(bounds.link.top).toBeGreaterThanOrEqual(bounds.pane.top - 1);
          expect(bounds.link.bottom).toBeLessThanOrEqual(bounds.pane.bottom + 1);
          expect(bounds.outlineWidth).toBeGreaterThan(0);
          expect(bounds.outlineStyle).not.toBe('none');
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          await page.keyboard.press('Enter');
          await expect(page).toHaveURL(new RegExp(`${tallest[0]!.href}$`));
          const heading = page.locator(`[id="${tallest[0]!.href.slice(1)}"]`);
          await expect(heading).toBeInViewport();
          await expect(heading, 'the choice hands focus to the heading it names').toBeFocused();
          await expect.poll(async () => {
            const target = await heading.boundingBox();
            const navbar = await page.locator('.navbar').boundingBox();
            const tabs = await page.locator('[data-tool-tabs]').boundingBox();
            return Boolean(target && navbar && tabs && target.y >= navbar.y + navbar.height && target.y >= tabs.y + tabs.height - 1);
          }, {message: 'the heading clears the navbar and the sticky tab row'}).toBe(true);
          await page.goBack();
          await expect(page).toHaveURL(new RegExp(`${route}$`));
        }
      } finally {await context.close(); await browser.close();}
    });

    for (const route of ['docs/handbook/practice/security-basics-for-ai-coding']) {
      test(`${engine} ${width}: nested article outline stays readable at ordinary and doubled text on ${route}`, async ({playwright, baseURL}, testInfo) => {
        const browser = await playwright[engine].launch();
        const context = await browser.newContext({baseURL, viewport: {width, height: 900}, reducedMotion: 'reduce'});
        try {
          const page = await context.newPage();
          await gotoHydrated(page, route);
          const toc = page.locator('.theme-doc-toc-desktop');
          const paragraph = page.locator('.theme-doc-markdown > p').first();
          const baseline = await page.evaluate(() => ({
            root: parseFloat(getComputedStyle(document.documentElement).fontSize),
            article: parseFloat(getComputedStyle(document.querySelector('.theme-doc-markdown > p')!).fontSize),
            toc: parseFloat(getComputedStyle(document.querySelector('.theme-doc-toc-desktop a')!).fontSize),
          }));
          const identities = await toc.locator('a').evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.getAttribute('href')]));
          for (const scale of [1, 2]) {
            await page.evaluate((size) => document.documentElement.style.setProperty('font-size', `${size}px`, 'important'), baseline.root * scale);
            await expect.poll(async () => ({
              root: await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)),
              article: await paragraph.evaluate((node) => parseFloat(getComputedStyle(node).fontSize)),
              toc: await toc.locator('a').first().evaluate((node) => parseFloat(getComputedStyle(node).fontSize)),
            })).toEqual({root: baseline.root * scale, article: baseline.article * scale, toc: baseline.toc * scale});
            expect(await toc.locator('a').evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.getAttribute('href')]))).toEqual(identities);
            const nested = await toc.locator('ul ul a').evaluateAll((nodes) => nodes.map((node) => ({href: node.getAttribute('href')!, height: node.getBoundingClientRect().height})).sort((a, b) => b.height - a.height));
            expect(nested.length).toBeGreaterThan(0);
            const link = toc.locator(`a[href="${nested[0]!.href}"]`);
            await link.focus();
            await expect(link).toBeFocused();
            const bounds = await link.evaluate((node) => ({
              label: node.textContent, link: node.getBoundingClientRect().toJSON(),
              pane: node.closest('.theme-doc-toc-desktop')!.getBoundingClientRect().toJSON(),
              outlineWidth: parseFloat(getComputedStyle(node).outlineWidth),
              outlineStyle: getComputedStyle(node).outlineStyle,
            }));
            await testInfo.attach(`real-outline-${scale}x`, {body: JSON.stringify({engine, width, route, scale, ...bounds}), contentType: 'application/json'});
            // Read an actual short word rather than enforcing a chosen padding
            // value. One-letter vertical columns fail this unchanged assertion.
            expect(await shortWordLineSpan(link), 'three consecutive letters of the real label must fit on one line').toBeLessThan(1);
            expect(bounds.link.left).toBeGreaterThanOrEqual(bounds.pane.left);
            expect(bounds.link.right).toBeLessThanOrEqual(bounds.pane.right);
            // Permit one fractional layout pixel, never a clipped label section.
            expect(bounds.link.top).toBeGreaterThanOrEqual(bounds.pane.top - 1);
            expect(bounds.link.bottom).toBeLessThanOrEqual(bounds.pane.bottom + 1);
            expect(bounds.outlineWidth).toBeGreaterThan(0);
            expect(bounds.outlineStyle).not.toBe('none');
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
            await page.keyboard.press('Enter');
            await expect(page).toHaveURL(new RegExp(`${nested[0]!.href}$`));
            const heading = page.locator(`[id="${nested[0]!.href.slice(1)}"]`);
            await expect(heading).toBeInViewport();
            await expect.poll(async () => {
              const target = await heading.boundingBox();
              const navbar = await page.locator('.navbar').boundingBox();
              return Boolean(target && navbar && target.y >= navbar.y + navbar.height);
            }).toBe(true);
            await page.goBack();
            await expect(page).toHaveURL(new RegExp(`${route}$`));
          }
        } finally {await context.close(); await browser.close();}
      });
    }
  }
}
