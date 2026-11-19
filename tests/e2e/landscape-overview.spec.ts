import {test, expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {gotoHydrated} from './helpers';

// Read authoritative selections independently of the built projection: losing
// overview during generation must fail just as surely as sorting by starts.
const shelves = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e', `
  import fs from 'node:fs';
  import {loadLandscapeSource} from './scripts/lib/landscape-source.mjs';
  import {createRequire} from 'node:module';
  import {previewAvailable} from './src/lib/landscapeFilter.ts';
  import {readerToday} from './src/lib/datePassed.ts';
  const {foldPlan, FOLD_WIDE} = createRequire(import.meta.url)('./plugins/lib/fold-rule.js');
  const built = JSON.parse(fs.readFileSync('.docusaurus/materials-index/default/landscape.json'));
  const rows = new Map(built.categories.flatMap(c => c.subcategories.flatMap(s => s.items.map(r => [r.id, r]))));
  console.log(JSON.stringify(loadLandscapeSource('data/landscape-source').categories.flatMap(c => c.subcategories.map(s => {
    const all = s.items.filter(r => r.status !== 'retired').map(r => r.id ?? r.permalink.split('/').at(-1));
    const selected = (s.overview ?? []).filter(id => rows.has(id) && !rows.get(id).landmark && previewAvailable(rows.get(id), readerToday(), c.key));
    const featured = s.items.map(r => rows.get(r.id ?? r.permalink.split('/').at(-1))).filter(r => r?.landmark && previewAvailable(r, readerToday(), c.key)).map(r => r.id);
    const names = all.length - featured.length;
    return {key: c.key + '-' + s.key, overview: s.overview, selected, all, featured, names,
      plan: foldPlan(names, Math.min(selected.length, FOLD_WIDE.room))};
  }))));
`], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}));
// The shared fold rule (plugins/lib/fold-rule.js) decides how many names a
// shelf shows; a shelf whose whole directory fits a wide screen but not a
// phone is the shape the two phone tests need.
const phoneOnlyShelf = shelves.find((s: any) => s.plan.wide === s.names && s.plan.phone === 12 && s.selected.length >= 13);

for (const width of [1280, 390]) {
  test(`all categories show reviewed representatives independently of task starts at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape');
    expect(shelves.length).toBeGreaterThan(0);
    const actual = await page.locator('main h4[id]').evaluateAll(headings => headings.map(heading => {
      const shelf = heading.parentElement!;
      const rows = [...shelf.querySelectorAll<HTMLElement>('details[data-landscape-id]')];
      return {
        key: heading.id,
        all: rows.map(r => r.dataset.landscapeId),
        // By position: the cells that lead the grid (li[data-map-lead]) are
        // the available Featured entries; the cells after them hold
        // everything else, including a Featured entry whose round is not
        // open (shown in its place when a shelf shows whole). CHANGED
        // 2026-11-11: the Featured entries lead the names' own list; they
        // were a separate row of marks above it.
        ordinary: rows.filter(r => r.checkVisibility() && !r.closest('li[data-map-lead]')).map(r => r.dataset.landscapeId),
        featured: rows.filter(r => r.checkVisibility() && r.closest('li[data-map-lead]')).map(r => r.dataset.landscapeId),
      };
    }));
    expect(actual).toHaveLength(shelves.length);
    for (const shelf of shelves) {
      expect(Array.isArray(shelf.overview), `${shelf.key}: explicit editorial review`).toBe(true);
      const rendered = actual.find(s => s.key === shelf.key)!;
      expect(rendered, shelf.key).toBeTruthy();
      // How many names show is the fold rule's; the reviewed overview leads
      // them in its authored order, and a shelf shown whole adds the rest.
      const visible = width > 700 ? shelf.plan.wide : shelf.plan.phone;
      expect(rendered.ordinary.length, `${shelf.key}: names shown`).toBe(visible);
      const lead = Math.min(shelf.selected.length, visible, 20);
      expect(rendered.ordinary.slice(0, lead), `${shelf.key}: default order`).toEqual(shelf.selected.slice(0, lead));
      expect([...rendered.featured].sort(), `${shelf.key}: Featured preserved`).toEqual([...shelf.featured].sort());
      expect([...rendered.all].sort(), `${shelf.key}: full catalogue preserved`).toEqual([...shelf.all].sort());
      expect(new Set(rendered.all).size, `${shelf.key}: no duplicates`).toBe(rendered.all.length);
    }
  });
}

test('a shelf that fits a wide screen needs Show all only on phones and reveals the thirteenth name by keyboard', async ({page}) => {
  // Choose by shape so ordinary additions do not pin a particular shelf's
  // preview or require a test edit. This shelf has no desktop directory tail.
  expect(phoneOnlyShelf, 'a shelf with only a phone overflow').toBeTruthy();
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, `landscape#${phoneOnlyShelf.key}`);
  const shelf = page.locator(`#${phoneOnlyShelf.key}`).locator('..');
  const fold = shelf.locator('details[data-map-fold]');
  const control = fold.locator('> summary');
  await expect(control).toBeHidden();
  expect(await shelf.locator('[data-map-preview] > li:not([data-map-lead])').count()).toBeGreaterThan(12);
  await page.setViewportSize({width: 390, height: 900});
  await expect(control).toBeVisible();
  const thirteenth = shelf.locator('[data-map-preview] > li:not([data-map-lead])').nth(12).locator('> details > summary');
  await expect(thirteenth).toBeHidden();
  await control.focus();
  await page.keyboard.press('Enter');
  await expect(thirteenth).toBeVisible();
  await expect(thirteenth).toBeFocused();
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
});

test('a shelf folded only on phones still reveals its thirteenth entry without JavaScript and by bookmark', async ({browser, baseURL}) => {
  const context = await browser.newContext({baseURL, javaScriptEnabled: false, viewport: {width: 390, height: 900}});
  const page = await context.newPage();
  expect(phoneOnlyShelf, 'a shelf with only a phone overflow').toBeTruthy();
  await page.goto(`landscape#${phoneOnlyShelf.key}`);
  const shelf = page.locator(`#${phoneOnlyShelf.key}`).locator('..');
  const thirteenth = shelf.locator('[data-map-preview] > li:not([data-map-lead])').nth(12).locator('> details');
  const id = await thirteenth.getAttribute('data-landscape-id');
  await expect(thirteenth).toBeHidden();
  await shelf.locator('details[data-map-fold] > summary').click();
  await expect(thirteenth).toBeVisible();
  await page.goto(`landscape#landscape-entry-${id}`);
  await page.reload(); // A fresh bookmark, not the already opened document.
  await expect(shelf.locator('details[data-map-fold]')).not.toHaveAttribute('open', '');
  await expect(thirteenth).toBeVisible();
  await context.close();
});

for (const engine of ['chromium', 'webkit'] as const) {
  test(`${engine}: an open native card stays in its shelf and leaves Show all clickable`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    try {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({baseURL, javaScriptEnabled: false, viewport: {width, height: 900}});
        const page = await context.newPage();
        await page.goto('landscape');
        const shelf = page.locator('#tools-general-assistants').locator('..');
        const tile = shelf.locator('details[data-landscape-id="chatgpt"]');
        await tile.locator('> summary').click();
        const card = tile.locator('[data-standard-card]');
        await expect(card).toBeVisible();
        const bounds = await card.evaluate(el => {
          const shelf = document.getElementById('tools-general-assistants')!.parentElement!;
          return {cardBottom: el.getBoundingClientRect().bottom, shelfBottom: shelf.getBoundingClientRect().bottom};
        });
        expect(bounds.cardBottom, `${width}px: an inline card must not overflow its shelf`).toBeLessThanOrEqual(bounds.shelfBottom + 1);
        const fold = page.locator('main details[data-map-fold]:has(> summary:visible)').first();
        await fold.locator('> summary').click();
        await expect(fold).toHaveJSProperty('open', true);
        await expect(tile).toHaveJSProperty('open', true);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  });
}
