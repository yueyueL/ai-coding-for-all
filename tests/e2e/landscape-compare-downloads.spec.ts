import {test, expect} from '@playwright/test';
import fs from 'node:fs';
import {gotoHydrated} from './helpers';
import {buildStandardCard, compareFieldRows} from '../../src/lib/atlasNavigator';

const languageLabels: Record<string, string> = JSON.parse(fs.readFileSync('src/data/languageLabels.json', 'utf8'));
const englishName = (code: string) => languageLabels[code] ?? languageLabels[code.split('-')[0].toLowerCase()] ?? code;
const catalogue = JSON.parse(fs.readFileSync('.docusaurus/materials-index/default/landscape.json', 'utf8'));
const rows = catalogue.categories.flatMap((category: any) =>
  category.subcategories.flatMap((shelf: any) => shelf.items));
const fixtures = [
  {method: 'shared URL', ids: ['cursor', 'github-copilot']},
  {method: 'card actions', ids: ['grok', 'gemini-notebook']},
] as const;

for (const engine of ['chromium', 'webkit'] as const) for (const width of [360, 1280]) {
  for (const fixture of fixtures) test(`${engine} ${width}: ${fixture.method} comparison needs no full fact download`, async ({playwright, baseURL}) => {
    const selected = fixture.ids.map((id) => rows.find((row: any) => row.id === id));
    expect(selected.every(Boolean), 'both real comparison entries exist').toBe(true);
    const expectedRows = compareFieldRows(selected.map((row: any) => buildStandardCard(row, englishName)));
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width, height: 900},
      hasTouch: width === 360, isMobile: width === 360, reducedMotion: 'reduce'});
    const factRequests: string[] = [];
    // A complete comparison must remain usable even with this obsolete payload
    // unavailable. Recording attempts also catches restored-URL demand before
    // the reader presses Compare, rather than only successful response bodies.
    await context.route('**/assets/js/landscape-facts*.js', async (route) => {
      factRequests.push(route.request().url());
      await route.abort();
    });
    try {
      const page = await context.newPage();
      if (fixture.method === 'shared URL') {
        await gotoHydrated(page, `landscape?compare=${fixture.ids.join(',')}`);
      } else {
        await gotoHydrated(page, 'landscape');
        for (const item of selected) {
          await page.locator('#landscape-q').fill(item.name);
          // CHANGED 2026-10-31 (discovery round): a short answer lifts the row
          // whose name matches into "Names that match" after a deferred
          // render, so wait for the applied search rather than open the tile
          // in the map just before it moves (1 run in 8 lost the card in
          // WebKit at 1280), as card-cost-notes and landscape-card-words do.
          await expect(page.getByRole('status').first()).toHaveText(/^[\d,]+ of [\d,]+ shown/, {timeout: 20_000});
          const tile = page.locator(`details[data-landscape-id="${item.id}"]`);
          await expect(tile).toBeVisible();
          await tile.locator(':scope > summary').click();
          const card = width === 360 ? page.locator('[data-map-sheet]') : tile.locator('[data-standard-card]');
          await expect(card).toBeVisible();
          const more = card.locator('[data-map-card-more]');
          if (await more.count() && !await more.evaluate((node: HTMLDetailsElement) => node.open)) {
            await more.locator(':scope > summary').click();
          }
          await card.getByRole('button', {name: `Add ${item.name} to compare`, exact: true}).click();
          if (width === 360) await page.locator('[data-map-sheet-close]').click();
          else await tile.locator(':scope > summary').click();
        }
      }
      const compare = page.locator('[data-compare-tray]').getByRole('button', {name: 'Compare', exact: true});
      await expect(compare).toBeEnabled();
      // Keyboard activation gives both engines the same real restore target;
      // WebKit pointer activation intentionally does not focus native buttons.
      await compare.focus();
      await compare.press('Enter');
      const dialog = page.getByRole('dialog', {name: 'Side by side'});
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('columnheader')).toHaveText(['Field', ...selected.map((row: any) => row.name)]);
      await expect(dialog.getByRole('rowheader')).toHaveText(expectedRows.map((row) => row.label));
      for (const row of expectedRows) {
        const tr = dialog.getByRole('rowheader', {name: row.label, exact: true}).locator('..');
        await expect(tr.locator('td')).toHaveText(row.values);
      }
      expect(new URL(page.url()).searchParams.get('compare')).toBe(fixture.ids.join(','));
      await dialog.getByRole('button', {name: 'Close comparison', exact: true}).click();
      await expect(dialog).toHaveCount(0);
      await expect(compare).toBeFocused();
      // Let committed effects and the network scheduler run; no fixed sleep
      // or enlarged timeout hides a deferred import behind an early assertion.
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      expect(factRequests, 'metadata comparison must not request unused full evidence prose').toEqual([]);
    } finally { await context.close(); await browser.close(); }
  });
}
