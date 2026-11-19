import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * CHANGED 2026-10-31 (the Map, DESIGN.md "Landscape" 1–4). The map's nested
 * folds (pillar › group › shelf, with Expand all / Collapse all and a Jump to
 * select) are gone: the chapters are flat, and the way around is the
 * contents at the top, the index rail on a wide screen and the index bar's
 * Contents sheet below 1100px. The one fold left is a long shelf's "Show all
 * N" (crowded shelves show one compact list before the complete fold).
 * What these tests protected stays protected
 * in that form: the whole catalogue is always in the page, every destination
 * is reachable and lands in view with its ancestors open, the controls are
 * targets inside the screen (44px on touch and on the index bar, at least
 * 24px on the wide screen's rail), and Back restores the reader's place.
 */

/**
 * CHANGED 2026-11-11 (whole-site round): the text contents at the top (sixty
 * shelf names) is a field map of the areas, so a shelf is reached on
 * a wide screen by its area's cell and then its name in the rail, which
 * lists the shelves of the area in view. Under 1100px the Contents sheet
 * still lists every shelf.
 */
async function goToShelfOnAWideScreen(page: import('@playwright/test').Page, area: string, shelf: string): Promise<void> {
  await page.locator(`#landscape-contents a[href="#${area}"]`).click();
  const link = page.locator(`nav[aria-label="Map index"] a[href="#${shelf}"]`);
  await expect(link).toBeVisible();
  await link.click();
}

for (const width of [1280, 360]) {
  test(`the contents and the index reach every shelf and keep the catalogue at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape');
    const entries = page.locator('details[data-landscape-id]');
    const count = await entries.count();
    expect(count).toBeGreaterThan(3000);
    // No nested folds, no Expand/Collapse, no Jump to.
    await expect(page.locator('details[data-landscape-fold]')).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Collapse all', exact: true})).toHaveCount(0);
    // Every pillar is a chapter after hydration: open, with a heading.
    for (const key of ['tools', 'resources', 'opportunities']) {
      await expect(page.locator(`details[data-landscape-panel="${key}"]`)).toHaveJSProperty('open', true);
      await expect(page.locator(`[id="${key}-label"]`)).toBeVisible();
    }

    // The field map names the areas, never the shelves.
    await expect(page.locator('#landscape-contents a[href="#resources-learning-platforms"]')).toHaveCount(0);
    if (width >= 1100) {
      // A wide screen: the area's cell, then the shelf in the rail.
      await goToShelfOnAWideScreen(page, 'resources-structured-learning', 'resources-learning-platforms');
    } else {
      // A phone: the shelves are in the sheet, which the index bar opens
      // once the map's top has scrolled away.
      await page.locator('#resources-structured-learning').scrollIntoViewIfNeeded();
      const bar = page.locator('[data-landscape-index-bar]');
      await expect(bar).toBeVisible();
      await bar.getByRole('button', {name: /^Contents/}).click();
      const sheet = page.getByRole('dialog', {name: 'Contents'});
      await expect(sheet).toBeVisible();
      const small = await sheet.locator('a').evaluateAll((links) =>
        links.filter((link) => link.getBoundingClientRect().height < 44).map((link) => link.textContent),
      );
      expect(small, 'sheet links under 44px').toEqual([]);
      await sheet.locator('a[href="#resources-learning-platforms"]').click();
      await expect(sheet).toBeHidden();
    }
    await expect(page).toHaveURL(/#resources-learning-platforms$/);
    const heading = page.locator('[id="resources-learning-platforms"]');
    await expect(heading).toBeInViewport();
    // A shelf's title still opens its canonical evidence page.
    await expect(heading.locator('a').first()).toHaveAttribute('href', /\/docs\/learn\/where-to-learn$/);
    await expect(heading.locator('xpath=..').locator('details[data-landscape-id]').first()).toBeVisible();
    await expect(entries).toHaveCount(count);

    // The index's own controls are targets inside the screen: 44px on the
    // index bar (touch), and at least WCAG 2.2's 24px on the wide screen's
    // rail, whose stacked links have no spacing to make up for less. Every
    // drawn one, not a sample.
    const controls =
      width >= 1100
        ? page.locator('nav[aria-label="Map index"] a')
        : page.locator('[data-landscape-index-bar] button');
    const minimum = width >= 1100 ? 24 : 44;
    let measured = 0;
    for (const element of await controls.all()) {
      if (!(await element.isVisible())) continue;
      measured += 1;
      const box = (await element.boundingBox())!;
      expect(box.height, `${(await element.textContent())?.trim()} is a ${minimum}px target`).toBeGreaterThanOrEqual(minimum);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    expect(measured, 'the index draws its controls').toBeGreaterThan(width >= 1100 ? 12 : 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
}

for (const width of [1280, 390]) {
  test(`a long Resources shelf has a compact preview before the complete native fold at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape#resources-learning-platforms');
    const shelf = page.locator('[id="resources-learning-platforms"]').locator('xpath=..');
    // Every name stays in the document. The preview is one ordinary-name
    // list, below Featured entries, bounded consistently at every shelf.
    const names = shelf.locator('[data-map-fold-scope] ul[role="list"] > li');
    const total = await names.count();
    expect(total, 'the learning-platforms shelf is long enough to fold').toBeGreaterThan(24);
    // checkVisibility, not a box: a closed <details> keeps its content laid
    // out on request (content-visibility), so a box says nothing.
    const visible = async () =>
      names.evaluateAll((cells) => cells.filter((cell) => cell.checkVisibility()).length);
    const shown = await visible();
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(total);
    await expect(shelf.locator('[data-map-preview]')).toBeVisible();
    const fold = shelf.locator('details[data-map-fold] > summary');
    const all = await shelf.locator('details[data-landscape-id]').count();
    await expect(fold).toHaveText(`Show all ${all}`, {useInnerText: true});
    // The desktop tail is native details content. On a phone, entries 13–20
    // of the same preview list also become visible when Show all opens.
    const previewCount = await shelf.locator('[data-map-preview] > li').count();
    expect(await shelf.locator('details[data-map-fold] details[data-landscape-id]').count()).toBe(total - previewCount);
    await fold.click();
    expect(await visible()).toBe(total);
    // Keyboard: the reader who opened it continues at the first revealed name.
    await expect(names.nth(shown).locator('> details > summary')).toBeFocused();
  });
}

test('a new search unfolds what it finds', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  await page.locator('#landscape-q').fill('Zed');
  const zed = page.locator('details[data-landscape-id="zed"]');
  await expect(zed).toBeVisible();
  // Nothing folds while a search is on.
  await expect(page.locator('main details[data-map-fold]')).toHaveCount(0);
  await expect(page.locator('#landscape-q')).toHaveValue('Zed');
});

test('same-document entry links open a folded name and its card', async ({page}) => {
  await gotoHydrated(page, 'landscape#landscape-entry-chatgpt');
  const entry = page.locator('details[data-landscape-id="chatgpt"]');
  await expect(entry).toHaveAttribute('open', '');
  // A name past the editor shelf's fold, reached by a same-document link.
  const folded = await page.evaluate(() => {
    const scope = document.getElementById('tools-editor-assistants')!.parentElement!.querySelector('[data-map-fold-scope]')!;
    const cell = [...scope.querySelectorAll('li')].find((c) => !c.checkVisibility());
    return cell?.querySelector('details')?.getAttribute('data-landscape-id') ?? null;
  });
  expect(folded, 'a name past the fold').toBeTruthy();
  await page.evaluate((id) => {window.location.hash = `landscape-entry-${id}`;}, folded);
  const target = page.locator(`details[data-landscape-id="${folded}"]`);
  await expect(target).toHaveAttribute('open', '');
  await expect(target.locator('> summary')).toBeInViewport();
  await page.evaluate(() => {window.location.hash = 'landscape-entry-chatgpt';});
  await expect(entry).toHaveAttribute('open', '');
  await expect(entry.locator('> summary')).toBeInViewport();
});

test('a crowded Tools compact preview, its native fold, and the contents work without JavaScript', async ({browser}) => {
  const context = await browser.newContext({javaScriptEnabled: false, viewport: {width: 390, height: 844}});
  const page = await context.newPage();
  await page.goto('landscape');
  // The field map is there, as links (every pillar's areas, since the tabs
  // need scripts); the index bar and its sheet are not drawn. The bar is in
  // the server HTML since 2026-11-11, so nothing is inserted at hydration,
  // and CSS shows it only where scripts run.
  await expect(page.locator('nav[aria-label="Map sections"] a')).toHaveCount(3);
  await expect(page.locator('#landscape-contents a[href="#tools-work-surfaces"]')).toBeVisible();
  await expect(page.locator('#landscape-contents a[href="#opportunities-credits-access"]')).toBeVisible();
  await expect(page.locator('[data-landscape-index-bar]')).toBeHidden();
  const shelf = page.locator('[id="tools-editor-assistants"]').locator('xpath=..');
  await expect(shelf.locator('[data-map-preview]')).toBeVisible();
  await expect(shelf.locator('[data-map-preview]')).toHaveCount(1);
  await expect(shelf.locator('[data-preview-task]')).toHaveCount(0);
  const fold = shelf.locator('details[data-map-fold]');
  await expect(fold).not.toHaveAttribute('open', '');
  const lastName = shelf.locator('[data-map-fold-scope] ul[role="list"] > li').last().locator('details[data-landscape-id]');
  await expect(lastName).toBeHidden();
  await fold.locator('> summary').press('Enter');
  await expect(fold).toHaveAttribute('open', '');
  await expect(lastName).toBeVisible();
  await context.close();
});

test('Back restores a scrolled position inside a shelf', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, 'landscape');
  await goToShelfOnAWideScreen(page, 'resources-structured-learning', 'resources-learning-platforms');
  const heading = page.locator('[id="resources-learning-platforms"]');
  await expect(heading).toBeInViewport();
  // A gesture releases the short arrival hold. Keep a recognisable position
  // inside the catalogue rather than at the section's heading.
  const arrival = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 700);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(arrival + 650);
  const saved = await page.evaluate(() => window.scrollY);
  // Native fragment navigation adds a history step; going back must restore
  // `saved`, rather than recenter its old heading.
  await page.evaluate(() => {window.location.hash = 'opportunities';});
  await expect(page).toHaveURL(/#opportunities$/);
  await page.goBack();
  await expect(page).toHaveURL(/#resources-learning-platforms$/);
  await expect.poll(() => page.evaluate((position) => Math.abs(window.scrollY - position), saved), {
    message: 'Back restores the position the reader left inside the section',
  }).toBeLessThan(20);
});

const sourceFoldCases = (['chromium', 'webkit'] as const).flatMap((engine) =>
  [false, true].map((missInitialSourceLookup) => ({engine, missInitialSourceLookup})));
for (const {engine, missInitialSourceLookup} of sourceFoldCases) {
  test(`${engine}${missInitialSourceLookup ? ' with a missed initial source lookup' : ''}: nested source details keep the phone card and its pillar open`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
    try {
      const page = await context.newPage();
      if (missInitialSourceLookup) {
        // Grok's source section materializes when its deferred card opens.
        // Exercise a missed one-shot enhancement lookup deterministically:
        // the rendered phone disclosure must already have the right default.
        await page.addInitScript(() => {
          const querySelector = Element.prototype.querySelector;
          Element.prototype.querySelector = function (this: Element, selector: string) {
            if (selector === '[data-map-card-more]' && this.hasAttribute('data-map-sheet') &&
                this.hasAttribute('data-standard-card') &&
                this.closest('[data-landscape-id="grok"]') &&
                !document.documentElement.hasAttribute('data-qa-missed-source-lookup')) {
              document.documentElement.setAttribute('data-qa-missed-source-lookup', '');
              Element.prototype.querySelector = querySelector;
              return null;
            }
            return querySelector.call(this, selector);
          } as typeof Element.prototype.querySelector;
        });
      }
      await gotoHydrated(page, 'landscape?q=Grok');
      await expect(page.locator('#landscape-q')).toHaveValue('Grok');
      const tile = page.locator('details[data-landscape-id="grok"]');
      await expect(tile).toBeVisible();
      await tile.locator('> summary').click();
      const card = tile.locator('[data-standard-card]');
      const more = card.locator('[data-map-card-more]');
      await expect(card).toBeVisible();
      // The existing phone sheet keeps this native control visible and
      // starts its source details folded. The desktop shows sources in full.
      await expect(card).toHaveAttribute('data-map-sheet', '');
      if (missInitialSourceLookup) await expect(page.locator('html')).toHaveAttribute('data-qa-missed-source-lookup', '');
      await expect(more.locator('> summary')).toBeVisible();
      await expect(more).not.toHaveAttribute('open', '');
      const pillar = await tile.evaluate(
        (element) => element.closest('details[data-landscape-panel]')?.getAttribute('data-landscape-panel') ?? null,
      );
      for (const expected of [true, false]) {
        await more.locator('> summary').click();
        await expect(more).toHaveJSProperty('open', expected);
        await expect(tile).toHaveAttribute('open', '');
        await expect(card).toBeVisible();
        if (pillar) await expect(page.locator(`details[data-landscape-panel="${pillar}"]`)).toHaveJSProperty('open', true);
      }
    } finally {
      await context.close();
      await browser.close();
    }
  });
}
