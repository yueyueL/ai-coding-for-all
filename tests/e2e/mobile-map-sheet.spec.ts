import {test, expect, type Page, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

/** Real touch contexts, including WebKit: document overflow alone did not
 * catch a card covering other tiles, two simultaneous labels, or a scroll
 * trap with no Close action. The same native card remains the source of its
 * contents; the phone enhancement must contain that actual card. */
const MAPS = [
  {map: 'landscape', attr: 'data-landscape-id'},
  {map: 'learning', attr: 'data-learn-id'},
  {map: 'people', attr: 'data-person-id'},
] as const;
const ROTATIONS = [
  {name: 'landscape to portrait', from: {width: 844, height: 390}, to: {width: 390, height: 844}},
  {name: 'portrait to landscape', from: {width: 390, height: 844}, to: {width: 844, height: 390}},
] as const;
const rotationCases: {engine: string; map: string; direction: string}[] = [];

async function settled(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  ));
}

async function centerTile(page: Page, tile: Locator) {
  await tile.evaluate((element) => {
    element.scrollIntoView({block: 'center', behavior: 'instant'});
    return new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}

async function assertSheet(page: Page, tile: Locator, width: number, height = 844) {
  // The native top layer does not move the card in the DOM. Resolve this
  // trigger's own card, and still check globally that no second sheet exists.
  const sheet = tile.locator('..').locator(':scope > [data-map-sheet]');
  const close = sheet.locator('[data-map-sheet-close]');
  const primary = sheet.locator('[data-primary-link], a[class*="linkPrimary_"]').first();
  await expect(sheet).toBeVisible();
  // Independent auto-waiting expectations keep their normal budgets and real
  // accessibility/visibility semantics, without serial protocol round trips.
  await Promise.all([
    expect(sheet).toHaveAttribute('role', 'dialog'),
    expect(sheet).toHaveAttribute('aria-modal', 'true'),
    expect(sheet).toHaveAccessibleName(/\S/),
    expect(page.locator('[data-map-sheet]:visible')).toHaveCount(1),
    expect(page.locator('[data-map-name-tag]:not([hidden])')).toHaveCount(0),
    expect(close).toBeVisible(),
    expect(close).toHaveAccessibleName(/Close/i),
    expect(primary).toBeVisible(),
    expect(primary).toHaveAttribute('href', /\S/),
  ]);

  // Read the related layout facts once, after the required controls are
  // visible. This is the same frame/DOM boundary as the native card itself;
  // three separate rectangle requests and another trigger query added work
  // on the complete 56k-element Landscape, especially in shared WebKit runs.
  const snapshot = await sheet.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const closeBox = element.querySelector('[data-map-sheet-close]')!.getBoundingClientRect();
    const primaryBox = element.querySelector('[data-primary-link], a[class*="linkPrimary_"]')!.getBoundingClientRect();
    const trigger = element.parentElement!.querySelector(':scope > summary')!;
    const revealed = [...trigger.querySelectorAll('[data-map-name]')].some((name) => {
      const label = name.getBoundingClientRect();
      // Icons retain a 1px clipped accessible name; that is not a popup.
      return getComputedStyle(name).position === 'absolute' && label.width > 2 && label.height > 2;
    });
    return {
      geometry: {
        left: box.left, right: box.right, top: box.top, bottom: box.bottom,
        viewport: {width: document.documentElement.clientWidth, height: innerHeight},
        scrollWidth: document.documentElement.scrollWidth,
        // The top-layer panel must not leave its card behind as a second copy.
        nativeOpen: element.matches(':popover-open'),
        fixedBody: document.body.style.position,
      },
      close: {width: closeBox.width, height: closeBox.height},
      primary: {width: primaryBox.width, height: primaryBox.height},
      revealed,
      hasGuide: element.querySelector('[data-guide-link]') !== null,
    };
  });
  const {geometry} = snapshot;
  expect(geometry, 'the actual overlay, rather than just the document, must fit').toMatchObject({
    viewport: {width, height}, scrollWidth: width, nativeOpen: true, fixedBody: 'fixed',
  });
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(width);
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(height);

  expect(snapshot.close.width).toBeGreaterThanOrEqual(44);
  expect(snapshot.close.height).toBeGreaterThanOrEqual(44);
  // A programmatically focused summary can still match :hover after a tap.
  // The old CSS-only full-name reveal remained open above the detail card.
  expect(snapshot.revealed, 'the tile full-name popup is competing with its open card').toBe(false);

  expect(snapshot.primary.width).toBeGreaterThanOrEqual(44);
  expect(snapshot.primary.height).toBeGreaterThanOrEqual(44);
  const guide = sheet.locator('[data-guide-link]').first();
  if (snapshot.hasGuide) {
    await Promise.all([
      expect(guide).toBeVisible(),
      expect(guide).toHaveAttribute('href', /\S/),
    ]);
  }
  return {sheet, close};
}

test('desktop source folds leave closed neighboring tiles below the actual open card', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, 'landscape');
  const details = page.locator('details[data-landscape-id="chatgpt"]');
  // Desktop and no-script sources are natively open. Their nested <details>
  // must not make an otherwise closed tile claim the open card's z-index.
  await expect(details).toHaveJSProperty('open', false);
  await expect(details.locator('[data-map-card-more]')).toHaveJSProperty('open', true);
  const promoted = () => page.locator('details[data-landscape-id]:not([open])').evaluateAll((tiles) =>
    tiles.slice(0, 24).filter((tile) => {
      const cell = tile.closest('li');
      return cell && getComputedStyle(cell).zIndex === '40';
    }).map((tile) => tile.getAttribute('data-landscape-id')),
  );
  expect(await promoted(), 'closed neighbors were promoted by a nested sources fold').toEqual([]);
  await details.locator('> summary').click();
  const card = details.locator('[data-standard-card]');
  await expect(card).toBeVisible();
  expect(await promoted(), 'closed neighbors compete with the actual open card').toEqual([]);
  const guide = card.locator('[data-guide-link]');
  const hit = await guide.evaluate((link) => {
    const box = link.getBoundingClientRect();
    return link.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  });
  expect(hit, 'a neighboring tile intercepts the open card action').toBe(true);
});

for (const engine of ['chromium', 'webkit'] as const) {
  test(`${engine}: a phone guide journey releases the map and consumes backdrop taps`, async ({playwright, baseURL}) => {
    test.slow(); // Two real internal guide routes and browser Back journeys.
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, reducedMotion: 'reduce'});
    const page = await context.newPage();
    try {
      for (const [id, title] of [['chatgpt', 'ChatGPT'], ['claude-code', 'Claude Code']]) {
        await gotoHydrated(page, 'landscape');
        const tile = page.locator(`details[data-landscape-id="${id}"] > summary`);
        await centerTile(page, tile);
        await tile.tap();
        const {sheet} = await assertSheet(page, tile, 390);
        const guide = sheet.locator('[data-guide-link]');
        const destination = await guide.getAttribute('href');
        await guide.tap();
        await expect(page).toHaveURL(new RegExp(`${destination!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/?$`));
        await expect(page.locator('h1')).toContainText(title);
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.locator('html')).not.toHaveAttribute('data-map-sheet-open');
        expect(await page.evaluate(() => document.body.style.position)).not.toBe('fixed');
        expect(await page.locator('.navbar').first().evaluate((nav) => nav.closest('[inert]') === null)).toBe(true);

        await page.goBack();
        await expect(page).toHaveURL(/\/landscape\/?$/);
        await expect(page.locator('h1')).toHaveText('The AI coding landscape');
        await centerTile(page, tile);
        const before = await page.evaluate(() => scrollY);
        await tile.tap();
        await assertSheet(page, tile, 390);
        // This point is over the hamburger, beneath the modal backdrop.
        // Dismissal must consume the press rather than opening navigation.
        await page.touchscreen.tap(30, 30);
        await expect(page.locator('[data-map-sheet]')).toHaveCount(0);
        await expect(tile).toBeFocused();
        await expect(page.locator('.navbar__toggle')).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(before, 0);
      }
    } finally {
      await browser.close();
    }
  });

  // Reuse the standard worker browser, with a fresh isolated context for
  // every journey. App navigation, hydration and all interactions remain
  // inside the unchanged case budget; no page or route is preloaded.
  const rotationTest = test.extend({browserName: [engine, {scope: 'worker'}]});
  // One navigation and rotation per case. Six cold map loads and twelve
  // complete sheet checks previously competed for one 90-second budget.
  // Each actual reader journey now has the normal 30-second limit.
  for (const {map, attr} of MAPS) for (const {name, from, to} of ROTATIONS) {
    rotationCases.push({engine, map, direction: name});
    rotationTest(`${engine} ${map} rotation: ${name} retains the sheet and selected row`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: from, hasTouch: true, isMobile: true, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        await test.step(`Load ${map} and reveal its topic`, async () => {
          await gotoHydrated(page, map);
        });
        const tile = map === 'landscape'
          ? page.locator('details[data-landscape-id="claude-code"] > summary')
          // /people (2026-11-11): the first row of the list.
          : page.locator(`details[${attr}] > summary:visible`).first();
        await test.step('Open the real card as a complete contained sheet', async () => {
          await centerTile(page, tile);
          await tile.tap();
          await assertSheet(page, tile, from.width, from.height);
        });
        // The responsive catalogue reflows when rotated: preserving an old
        // absolute document offset can leave the selected row thousands of
        // pixels away. Preserve the actual trigger's visible position.
        const triggerTop = await tile.evaluate((el) => el.getBoundingClientRect().top);
        const {close} = await test.step(`Rotate to ${to.width}×${to.height} with the card open`, async () => {
          await page.setViewportSize(to);
          return assertSheet(page, tile, to.width, to.height);
        });
        await test.step('Close restores focus and the selected row inside the viewport', async () => {
          await close.tap();
          await Promise.all([
            expect(page.locator('[data-map-sheet]')).toHaveCount(0),
            expect(page.locator('html')).not.toHaveAttribute('data-map-sheet-open'),
            expect(tile).toBeFocused(),
          ]);
          const [bodyPosition, target, navBottom] = await Promise.all([
            page.evaluate(() => document.body.style.position),
            tile.boundingBox(),
            page.locator('.navbar').first().evaluate((el) => el.getBoundingClientRect().bottom),
          ]);
          expect(bodyPosition).not.toBe('fixed');
          if (triggerTop >= navBottom && triggerTop + target!.height <= to.height) {
            // Retain the original visible location when it still fits. Native
            // scrollTo rounds to device pixels, including half-pixel endpoints.
            await expect.poll(() => tile.evaluate((el, top) => Math.abs(el.getBoundingClientRect().top - top), triggerTop), {message: `${map}: rotation lost the selected row`}).toBeLessThanOrEqual(0.5);
          }
          // A shorter viewport may require moving the anchor up. The entire
          // selected row must still be visible, rather than below its bottom.
          expect(target!.y).toBeGreaterThanOrEqual(navBottom);
          expect(target!.y + target!.height).toBeLessThanOrEqual(to.height);
        });
      } finally {
        await context.close();
      }
    });
  }
}

test('rotation cases cover both directions once for all three maps in both engines', () => {
  // Check actual registered cases, not just the input Cartesian arrays. A
  // skipped tail, duplicated direction or missing map must fail this
  // coverage guard even if the remaining browser journeys pass.
  expect(rotationCases).toHaveLength(12);
  for (const engine of ['chromium', 'webkit']) for (const map of ['landscape', 'learning', 'people']) {
    expect(rotationCases.filter((item) => item.engine === engine && item.map === map).map((item) => item.direction))
      .toEqual(['landscape to portrait', 'portrait to landscape']);
  }
});

for (const engine of ['chromium', 'webkit'] as const) {
  for (const width of [360, 390, 430]) {
    test.describe(`${engine} touch ${width}px mobile detail cards`, () => {
      for (const {map, attr} of MAPS) {
        test(`/${map}: edge cards stay contained, close clearly and restore the reader's place`, async ({playwright, baseURL}) => {
          test.slow(); // Three distant cards, focus/scroll controls, two browser engines.
          const browser = await playwright[engine].launch();
          const context = await browser.newContext({baseURL, viewport: {width, height: 844}, hasTouch: true, isMobile: true, reducedMotion: 'reduce'});
          const page = await context.newPage();
          try {
          await page.addInitScript((name) => {
            localStorage.setItem('aicfa.mapShow', JSON.stringify({[name]: 'icons'}));
          }, map);
          await gotoHydrated(page, map === 'people' ? 'people?start=everyone' : map);
          // /people's wall is its Faces view (2026-11-11), chosen on the page.
          if (map === 'people') await page.getByRole('group', {name: 'Show people as'}).getByRole('button', {name: 'Faces'}).tap();
          const selector = `details[${attr}] > summary`;
          // The first ordinary row with five icons reaches both edges and
          // the middle without relying on a product shortlist or ordering.
          // CHANGED 2026-11-11: /landscape has no Icons view and no row of
          // marks any more (a Featured entry takes the row); its widest rows
          // on a phone are two names across, which reach both edges, so the
          // first row of two ordinary names stands in for it.
          const landscape = map === 'landscape';
          const faces = map === 'people';
          const row = await page.evaluate(({selector, landscape, faces}) => {
            const all = [...document.querySelectorAll<HTMLElement>(selector)];
            // The Landscape's picks lead their shelf's own grid since
            // 2026-11-11 (no marks row); /people's faces are their own list.
            const lists = faces ? 'main [data-faces-list]' : 'main [data-map-fold-scope] > ul';
            for (const list of document.querySelectorAll(lists)) {
              const rows = new Map<number, HTMLElement[]>();
              for (const child of list.children) {
                if (child.hasAttribute('data-map-pick')) continue;
                const tile = child.querySelector<HTMLElement>(selector);
                if (!tile) continue;
                const box = tile.getBoundingClientRect();
                if (!box.width || !box.height) continue;
                const key = Math.round(box.top);
                rows.set(key, [...(rows.get(key) ?? []), tile]);
              }
              const row = [...rows.values()].find((items) => items.length >= (landscape ? 2 : faces ? 3 : 5));
              if (row) return [row[0], row[Math.floor(row.length / 2)], row[row.length - 1]].map((tile) => all.indexOf(tile));
            }
            return null;
          }, {selector, landscape, faces});
          expect(row, 'there is no ordinary row reaching the phone edges').not.toBeNull();

          for (const [position, index] of row!.entries()) {
            const tile = page.locator(selector).nth(index);
            const details = tile.locator('..');
            await tile.scrollIntoViewIfNeeded();
            await settled(page);
            const before = await page.evaluate(() => scrollY);
            await tile.tap();
            await expect(details).toHaveJSProperty('open', true);
            const {sheet, close} = await assertSheet(page, tile, width);
            if (map === 'people') {
              const smallTopics = await sheet.locator('a[class*="chip_"]').evaluateAll((links) =>
                links.filter((link) => {
                  const box = link.getBoundingClientRect();
                  return box.width < 44 || box.height < 44;
                }).map((link) => link.textContent),
              );
              expect(smallTopics, 'People topic links are too small for touch').toEqual([]);
            }
            const background = await tile.evaluate((element) => {
              let current: HTMLElement | null = element instanceof HTMLElement ? element : null;
              while (current) {
                if (current.inert) return true;
                current = current.parentElement;
              }
              return false;
            });
            expect(background, 'the map behind the sheet is still interactive').toBe(true);

            // Keyboard users on a phone remain within the sheet. The fixed
            // page must not jump when internal content is scrolled.
            await close.focus();
            await page.keyboard.press('Shift+Tab');
            expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
            await sheet.evaluate((el) => { el.scrollTop = el.scrollHeight; });
            await settled(page);
            await expect(close, 'Close disappeared when the full card was scrolled').toBeVisible();
            const closeBottom = await close.evaluate((el) => el.getBoundingClientRect().bottom);
            expect(closeBottom).toBeLessThanOrEqual(844);
            if (position === 0) await page.keyboard.press('Escape');
            else await close.tap();
            await expect(page.locator('[data-map-sheet]')).toHaveCount(0);
            await expect(details).toHaveJSProperty('open', false);
            await expect(tile).toBeFocused();
            await expect(page.locator('html')).not.toHaveAttribute('data-map-sheet-open');
            await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(before, 0);
          }

          // Names use a separate CSS full-label reveal. Exercise it too,
          // after repeated card selections in the compact icon view.
          // (/landscape has no switch since 2026-10-31: its names are drawn.)
          if (map === 'learning') {
            await page.locator('[data-map-show-toggle] button').filter({hasText: /^Names$/}).tap();
          }
          if (map === 'people') {
            await page.getByRole('group', {name: 'Show people as'}).getByRole('button', {name: 'A–Z'}).tap();
          }
          const namedTile = map === 'landscape'
            ? page.locator('details[data-landscape-id="jetbrains-ai"] > summary')
            : page.locator(`${selector}:visible`).first();
          await namedTile.scrollIntoViewIfNeeded();
          await settled(page);
          await namedTile.tap();
          const {sheet, close} = await assertSheet(page, namedTile, width);
          if (map === 'landscape') {
            const more = sheet.locator('[data-map-card-more] > summary');
            await expect(more).toBeVisible();
            await expect(more.locator('..')).not.toHaveJSProperty('open', true);
            await more.tap();
            await expect(more.locator('..')).toHaveJSProperty('open', true);
            await expect(sheet.locator('[data-link-kind]').first()).toHaveAttribute('href', /\S/);
            await sheet.evaluate((el) => { el.scrollTop = el.scrollHeight; });
            const end = sheet.locator('[data-map-card-more] > :last-child');
            await expect(end, 'the end of the full sources/details is unreachable').toBeInViewport();
            await expect(close, 'scrolling the full sources hid Close').toBeInViewport();
            const endBox = await end.boundingBox();
            const sheetBox = await sheet.boundingBox();
            expect(endBox!.y + endBox!.height).toBeLessThanOrEqual(sheetBox!.y + sheetBox!.height);
          }
          if (map === 'people') {
            const similar = sheet.locator('a[href^="#person-"]').first();
            if (await similar.count()) {
              const destination = await similar.getAttribute('href');
              await similar.tap();
              await expect(page).toHaveURL(new RegExp(`${destination}$`));
              await expect(page.locator(`${destination}[open] [data-map-sheet]`)).toBeVisible();
              await expect(page.locator('[data-map-sheet]:visible')).toHaveCount(1);
              await page.locator('[data-map-sheet-close]').tap();
              return;
            }
          }
          await close.tap();
          await expect(page.locator('[data-map-sheet]')).toHaveCount(0);
          } finally {
            await browser.close();
          }
        });
      }
    });
  }
}
