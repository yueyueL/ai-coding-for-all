import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {execFileSync} from 'node:child_process';

// Playwright transforms test imports to CommonJS. Read the maintenance model
// in its native ESM process rather than duplicating front-matter resolution.
const catalogue = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e', `
  import fs from 'node:fs';
  import {loadModel} from './scripts/find-landscape.mjs';
  import {loadLandscapeSource} from './scripts/lib/landscape-source.mjs';
  import {previewAvailable} from './src/lib/landscapeFilter.ts';
  import {readerToday} from './src/lib/datePassed.ts';
  const built = JSON.parse(fs.readFileSync('.docusaurus/materials-index/default/landscape.json'));
  const projected = new Map(built.categories.flatMap(c => c.subcategories.flatMap(s => s.items.map(r => [r.id, r]))));
  // Availability is the pillar-aware rule (a tool's version-churn 'check'
  // is available), computed on the projected row the page renders.
  const rows = loadModel(process.cwd()).rows.filter(row => row.state !== 'tombstone').map(row => ({
    id: row.id, placement: row.placement, starts: row.starts,
    landmark: row.item.landmark,
    lifecycle: row.item.lifecycle ?? row.page?.fm.access_status,
    available: previewAvailable(projected.get(row.id), readerToday(), row.placement.split('/')[0]),
  }));
  const shelves = loadLandscapeSource('data/landscape-source').categories.flatMap(category => category.subcategories.map(shelf => ({key: category.key + '/' + shelf.key, overview: (shelf.overview ?? []).filter(id => !projected.get(id).landmark && previewAvailable(projected.get(id), readerToday(), category.key))})));
  console.log(JSON.stringify({rows, shelves}));
`], {encoding: 'utf8'}));

const SHELVES = [
  ['tools', 'terminal-desktop-agents'],
  ['resources', 'learning-platforms'],
  ['opportunities', 'student-programmes'],
] as const;

for (const [pillar, key] of SHELVES) {
  for (const width of [1280, 390]) {
    test(`${pillar}: one compact preview keeps the complete directory at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, `landscape#${pillar}-${key}`);
      const shelf = page.locator(`[id="${pillar}-${key}"]`).locator('..');
      const preview = shelf.locator('[data-map-fold-scope] > ul[data-map-preview]');
      await expect(preview).toHaveCount(1);
      await expect(preview).toBeVisible();
      await expect(shelf.locator('[data-task-preview], [data-preview-task]')).toHaveCount(0);
      expect(await shelf.locator('[data-map-fold-scope]').evaluate((scope) =>
        [...scope.children].map((child) => child.tagName),
      )).toEqual(['UL', 'DETAILS']);

      // One reusable cap for all three pillars; mobile keeps full-size names
      // and shows the rest through the same native control.
      // CHANGED 2026-11-11: the shelf's Featured entries lead this same list
      // (li[data-map-lead]; they were a separate row above it). The preview
      // of NAMES, which is what the overview selects and the fold rule
      // counts, is the cells after them.
      const cells = preview.locator('> li:not([data-map-lead])');
      const overview = catalogue.shelves.find((shelf: any) => shelf.key === `${pillar}/${key}`).overview;
      await expect(cells).toHaveCount(overview.length);
      expect(await cells.evaluateAll((items) => items.filter((item) => item.checkVisibility()).length)).toBe(Math.min(overview.length, width > 700 ? 20 : 12));
      expect(await cells.locator('> details').evaluateAll((items) => items.map(item => item.getAttribute('data-landscape-id')))).toEqual(overview);
      const rows = catalogue.rows.filter((row: any) => row.placement === `${pillar}/${key}`);
      const ids = await shelf.locator('details[data-landscape-id]').evaluateAll((entries) =>
        entries.map((entry) => entry.getAttribute('data-landscape-id')),
      );
      expect(ids.length).toBe(rows.length);
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual(rows.map((row: any) => row.id).sort());

      // A task recommendation must not displace an independently selected
      // category representative. The authored order also defines the phone prefix.
      const uncertain = rows.filter((row: any) => !row.available);
      for (const row of uncertain) await expect(shelf.locator(`details[data-landscape-id="${row.id}"]`)).toBeHidden();

      const names = shelf.locator('[data-map-fold-scope] ul[role="list"] > li:not([data-map-lead])');
      const shown = Math.min(overview.length, width > 700 ? 20 : 12);
      await shelf.locator('details[data-map-fold] > summary').click();
      for (const row of uncertain) await expect(shelf.locator(`details[data-landscape-id="${row.id}"]`)).toBeVisible();
      expect(await names.evaluateAll((items) => items.every((item) => item.checkVisibility()))).toBe(true);
      await expect(names.nth(shown).locator('> details > summary')).toBeFocused();
      await expect(shelf.locator('details[data-landscape-id]')).toHaveCount(rows.length);
      await expect(page.locator('html')).toHaveJSProperty('scrollWidth', await page.locator('html').evaluate((el) => el.clientWidth));
    });
  }
}

test('every crowded shelf uses the same flat preview across the complete Landscape', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  const audit = await page.locator('[data-map-fold-scope]:has(> details[data-map-fold])').evaluateAll((scopes) =>
    scopes.map((scope) => ({
      lists: scope.querySelectorAll(':scope > ul[data-map-preview]').length,
      // The names of the preview; the Featured entries that lead the same
      // list (li[data-map-lead], since 2026-11-11) are not part of its cap.
      size: scope.querySelectorAll(':scope > ul[data-map-preview] > li:not([data-map-lead])').length,
      phoneOnly: scope.querySelector(':scope > details[data-map-fold]')!.hasAttribute('data-phone-only'),
      groups: scope.querySelectorAll('[data-preview-task], [data-task-preview]').length,
      children: [...scope.children].map((child) => child.tagName),
    })),
  );
  expect(audit.length).toBeGreaterThan(30);
  for (const shelf of audit) {
    expect(shelf.lists).toBe(1);
    // A wide preview holds at most twenty names; a shelf that a wide screen
    // shows whole folds on phones only (plugins/lib/fold-rule.js).
    if (!shelf.phoneOnly) expect(shelf.size).toBeLessThanOrEqual(20);
    expect(shelf.groups).toBe(0);
    expect(shelf.children).toEqual(['UL', 'DETAILS']);
  }
});

// CHANGED 2026-11-11: "Start here" is the Featured toggle on the Map
// (?atlas=start still opens it), and the Directory is the List. The rule is
// the same: an uncertain or cohort-only Featured entry is not suggested by
// area, and is in the List with every other Featured entry; the view says
// how many it left there.
test('Featured, by area, excludes uncertain or cohort-only Featured references without losing their directory records', async ({page}) => {
  await gotoHydrated(page, 'landscape?atlas=start');
  const uncertain = catalogue.rows.filter((row: any) => row.landmark && !row.available);
  expect(uncertain.length).toBeGreaterThan(0);
  const view = page.locator('[data-atlas-featured]');
  await expect(view).toBeVisible();
  for (const row of uncertain) await expect(view.locator(`details[data-landscape-id="${row.id}"]`)).toHaveCount(0);
  await expect(view.locator('[data-landscape-mode-switch="directory"]')).toContainText(`${uncertain.length} more`);
  await page.getByRole('tab', {name: 'List', exact: true}).click();
  for (const row of uncertain.slice(0, 3)) await expect(page.locator(`details[data-landscape-id="${row.id}"]`)).toHaveCount(1);
});

// ADDED 2026-11-12 (review round 2): the status said "145 of 4,041 shown"
// over "Featured, by area: 139 entries". It counts what is drawn: the ones
// left out are named by the "N more … in the List" button.
for (const query of ['featured=1', 'featured=1&cost=free']) {
  test(`with Featured on (${query}), the count says how many are drawn, on the Map and in the List`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    const drawn = () =>
      page.evaluate(() => {
        const ids = new Set(
          [...document.querySelectorAll<HTMLElement>('main details[data-landscape-id]')]
            .filter((element) => element.getClientRects().length > 0)
            .map((element) => element.dataset.landscapeId),
        );
        const status = document.querySelector('main [role="status"]')?.textContent ?? '';
        return {drawn: ids.size, said: Number(/^([\d,]+) of/.exec(status.trim())?.[1].replace(/,/g, '') ?? NaN)};
      });
    await gotoHydrated(page, `landscape?${query}`);
    await expect(page.locator('[data-atlas-featured]')).toBeVisible();
    const map = await drawn();
    expect(map.said, 'the Map').toBe(map.drawn);
    await page.getByRole('tab', {name: 'List', exact: true}).click();
    await expect(page.locator('main [data-density="rows"]')).toHaveCount(1);
    const list = await drawn();
    expect(list.said, 'the List').toBe(list.drawn);
    expect(list.drawn, 'the List has the ones the Map leaves out').toBeGreaterThan(map.drawn);
  });
}

test('training keeps representative options and specialist references remain searchable', async ({page}) => {
  await gotoHydrated(page, 'landscape#tools-model-customization-training');
  const shelf = page.locator('[id="tools-model-customization-training"]').locator('..');
  await expect(shelf.locator('> [data-map-fold-scope] > ul[data-map-preview]')).toBeVisible();
  await expect(shelf.getByText('Fine-tune an open model', {exact: true})).toHaveCount(0);
  await expect(shelf.locator('details[data-landscape-id="hugging-face-peft"]')).toBeVisible();
  await expect(shelf.locator('details[data-landscape-id="prime-rl"]')).toBeHidden();
  await page.locator('#landscape-q').fill('Prime-RL');
  await expect(page.locator('details[data-landscape-id="prime-rl"]')).toBeVisible();
  await expect(page.locator('details[data-map-fold]')).toHaveCount(0);
});

test('a short phone preview focuses the native tail when Show all reveals deferred references', async ({page}) => {
  // A long shelf whose reviewed overview is shorter than a phone's twelve.
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'landscape#opportunities-fellowships-mentorships');
  const shelf = page.locator('[id="opportunities-fellowships-mentorships"]').locator('..');
  const preview = shelf.locator('[data-map-preview] > li:not([data-map-lead])');
  expect(await preview.count()).toBeLessThan(13);
  const fold = shelf.locator('details[data-map-fold]');
  const first = fold.locator('> ul > li').first().locator('> details > summary');
  await expect(first).toBeHidden();
  await fold.locator('> summary').click();
  await expect(first).toBeVisible();
  await expect(first).toBeFocused();
});

test('a fragment-revealed phone preview focuses the newly opened tail', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'landscape#tools-terminal-desktop-agents');
  const shelf = page.locator('[id="tools-terminal-desktop-agents"]').locator('..');
  const thirteenth = shelf.locator('[data-map-preview] > li:not([data-map-lead])').nth(12).locator('> details');
  const id = await thirteenth.getAttribute('data-landscape-id');
  await gotoHydrated(page, `landscape#landscape-entry-${id}`);
  await page.keyboard.press('Escape');
  const fold = shelf.locator('details[data-map-fold]');
  if (await fold.evaluate((element: HTMLDetailsElement) => element.open)) await fold.locator('> summary').click();
  await expect(thirteenth).toBeVisible();
  const firstTail = fold.locator('> ul > li').first().locator('> details > summary');
  await expect(firstTail).toBeHidden();
  await fold.locator('> summary').click();
  await expect(firstTail).toBeFocused();
});
