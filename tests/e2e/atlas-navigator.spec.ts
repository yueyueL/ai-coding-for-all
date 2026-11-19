import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// CHANGED 2026-11-11 (the homepage as the catalogue's front desk). The doors
// were the first section after the hero and the first door the page's first
// link; they are the page's third band, "New here? Start from where you
// are", after search and the index. What still protects a beginner: the
// page's first link is their way in — the free guided path, in one line in
// the hero — and the band keeps every door, with the default one first.
test('the homepage’s first link is the guided path, and the doors keep their band', async ({page}) => {
  await gotoHydrated(page, '');
  const scenes = page.locator('[aria-labelledby="find-starting-point"]');
  await expect(scenes).toBeVisible();
  await expect(scenes).toContainText('New here? Start from where you are');
  await expect(scenes.locator('a[data-scene]').first()).toContainText('I have never written code');
  const firstLink = page.getByRole('main').getByRole('link').first();
  await expect(firstLink).toHaveText('New to coding? Start the free guided path');
  await expect(firstLink).toHaveAttribute('href', /\/docs\/start-here\/paths\/the-full-path$/);
  await expect(scenes.getByRole('link', {name: /I have never written code/})).toHaveAttribute('href', /\/docs\/start-here\/paths\/the-full-path$/);
});

// CHANGED 2026-11-11 (whole-site round): "Start here" was a third tab; it is
// the Featured toggle on the Map now. The old address still opens the same
// thing (the situation doors over the Featured entries by area) and is
// rewritten to the toggle's own, ?featured=1.
test('the landscape start route still works for anyone linking to it', async ({
  page,
}) => {
  await gotoHydrated(page, 'landscape?atlas=start');
  await expect(page.locator('[data-atlas-mode="map"]')).toBeVisible();
  await expect(page.getByRole('tab', {name: 'Map', exact: true})).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#landscape-featured')).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/[?&]featured=1/);
  await expect(page).not.toHaveURL(/atlas=start/);
  await expect(page.locator('[data-atlas-featured]')).toContainText(
    'I have never written code',
  );
  await expect(page.locator('[data-atlas-featured]').getByRole('heading', {name: 'Featured, by area'})).toBeVisible();
});

// The first phone screen carries a beginner's way in itself. From 2026-09-23
// that was the first door; since 2026-11-11 it is the hero's line to the
// guided path, a full 44px target, with the search field under it — both end
// well inside 740px at 360px.
test('the phone first screen shows the guided-path link and search', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  await gotoHydrated(page, '');
  const path = page.getByRole('main').getByRole('link', {name: 'New to coding? Start the free guided path', exact: true});
  const box = await path.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.y + box!.height, 'the guided-path link ends inside the first phone screen').toBeLessThanOrEqual(740);
  const field = await page.getByRole('main').getByRole('searchbox').boundingBox();
  expect(field!.y + field!.height, 'the search field ends inside the first phone screen').toBeLessThanOrEqual(740);
});

// HOME-8 (2026-10-25). The phone fold names the doors it holds, so a
// reader looking for the tool chooser can see it is there; opening it moves
// focus to the first door it revealed.
test('the phone fold names what it holds and opens onto it', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, '');
  const fold = page.locator('[data-starting-point] button[aria-expanded="false"]');
  await expect(fold).toContainText('choosing a tool');
  await expect(page.getByRole('link', {name: /Which AI coding tool should I start with/})).toHaveCount(0);
  await fold.click();
  await expect(page.getByRole('link', {name: /Which AI coding tool should I start with/})).toBeFocused();
});

test('the Featured view’s situation labels are unique', async ({page}) => {
  await gotoHydrated(page, 'landscape?atlas=start');
  const start = page.locator('[data-atlas-featured]');
  await expect(
    start.getByRole('link', {name: /I have never written code/}),
  ).toHaveCount(1);
  await expect(
    start.getByRole('link', {name: /Which AI coding tool should I start with/}),
  ).toHaveCount(1);
});

// CHANGED 2026-11-11: the chooser sits under the filter bar now (Featured
// is a filter like any other, so the search field stays), and still starts
// in the upper part of a phone's first screen.
test('the Featured view’s chooser is above the fold on a phone', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  await gotoHydrated(page, 'landscape?atlas=start');
  const start = page.locator('[data-atlas-featured]');
  await expect(start).toBeVisible();
  const box = await start.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeLessThan(480);
  const firstDoor = await start.getByRole('link', {name: /I have never written code/}).boundingBox();
  expect(firstDoor!.y + firstDoor!.height, 'the first door is on the first screen').toBeLessThanOrEqual(740);
  await expect(page.locator('#landscape-q')).toBeVisible();
});

// The "Show measured adoption first" door was removed on 2026-09-23 (a sort
// order, not a situation); Widely used is still one button on the map.
// CHANGED 2026-10-31 (owner decision, DESIGN.md "Landscape" 8): it NARROWS the
// map to the entries with a published, sourced usage number, where it used to
// put them first and hide nothing. The note says what it means; the count
// says how many; pressing it again gives the whole map back.
// CHANGED 2026-10-31 (terms round): a usage number no longer draws a row
// large, so every kept card must say "Widely used:" beside its number, its
// source link and its date, and a kept row is large only when Featured.
test('Widely used is one button that narrows the map to a published usage number', async ({page}) => {
  await gotoHydrated(page, 'landscape?atlas=map&adoption=shortlist');
  await expect(page.locator('[data-atlas-mode="map"]')).toBeVisible();
  await expect(page.locator('#landscape-adoption')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#landscape-sort-note')).toContainText('only the entries whose provider publishes a usage number');
  await expect(page.locator('#landscape-sort-note')).toContainText('doesn’t mean better');
  const status = page.locator('[role="status"]');
  await expect(status).toHaveText(/^[\d,]+ of [\d,]+ shown$/);
  const shown = Number(((await status.textContent()) ?? '').match(/^([\d,]+)/)![1].replace(/,/g, ''));
  expect(shown, 'a handful, not the map').toBeGreaterThan(50);
  expect(shown).toBeLessThan(400);
  await expect(page.locator('details[data-landscape-id]')).toHaveCount(shown);
  // Each card it keeps shows the number and where it comes from.
  const tile = page.locator('details[data-landscape-id]').first();
  await tile.locator('> summary').click();
  await expect(tile.locator('[data-standard-card]')).toContainText(/\(as of \d{1,2} [A-Z][a-z]{2} \d{4}\)/);
  const used = tile.locator('[data-standard-card] [data-widely-used]');
  await expect(used).toHaveText(/^Widely used: [\d,]+%? .+\(as of \d{1,2} [A-Z][a-z]{2} \d{4}\)$/);
  await expect(used.locator('a')).toHaveAttribute('href', /^https:\/\//);
  const sizes = await page.locator('details[data-landscape-id] > summary').evaluateAll((summaries) =>
    summaries.map((summary) => ({
      large: summary.className.includes('tileMark'),
      featured: Boolean(summary.closest('li[data-map-pick]')),
      said: (summary.getAttribute('aria-label') ?? '').includes(', widely used,'),
    })),
  );
  expect(sizes.every((row) => row.large === row.featured), 'a usage number never draws a row large').toBe(true);
  expect(sizes.every((row) => row.said), 'every kept row says widely used in its name').toBe(true);
  expect(sizes.filter((row) => !row.large).length, 'most widely used rows are ordinary size').toBeGreaterThan(sizes.length / 2);
  await page.keyboard.press('Escape');
  await page.locator('#landscape-adoption').click();
  await expect(page.locator('#landscape-adoption')).toHaveAttribute('aria-pressed', 'false');
  await expect(status).toHaveText(/^All [\d,]+ shown$/);
});

// CHANGED 2026-11-11: a ready-made list is the Map with that list's filters
// and Featured off; the way back is the chips' "Clear all filters" and the
// Featured toggle (it was a "Choose a different starting point" bar of a
// mode that no longer exists).
test('a ready-made list shows the map instead of repeating the chooser', async ({
  page,
}) => {
  await gotoHydrated(page, 'landscape?atlas=start');
  await page
    .getByRole('link', {name: /Programming for beginners/})
    .click();
  await expect(page).toHaveURL(/topic=programming-foundations/);
  await expect(page).toHaveURL(/level=newcomer/);
  await expect(page).not.toHaveURL(/featured=1/);
  await expect(page.locator('[data-atlas-featured]')).toHaveCount(0);
  await expect(page.locator('#landscape-featured')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', {name: 'Clear all filters'})).toBeVisible();
  await expect(page.locator('#landscape-q')).toBeVisible();
  await expect(page.getByRole('status')).toContainText(/of \d/);
});

// CHANGED 2026-11-11 (whole-site round): two views, named for what they are,
// Map and List (they were Browse and Directory, with "Start here" as a third
// tab), and Featured as a toggle that composes with both. The old addresses
// open the view they named (map-tiles.spec.ts pins that they heal without a
// history step).
test('the view switch is Map and List, and Featured is a toggle on both', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  await expect(page.locator('[data-atlas-mode="map"]')).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(2);
  await expect(page.getByRole('tab', {name: 'Map', exact: true})).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', {name: 'List', exact: true}).click();
  await expect(page.locator('[data-atlas-mode="directory"]')).toBeVisible();
  await expect(page).toHaveURL(/atlas=directory/);
  // List rows: every entry prints its purpose and its facts.
  await expect(page.locator('main [data-density="rows"]')).toHaveCount(1);
  await expect(page.locator('main summary [class*="line_"]').first()).toBeVisible();
  await expect(page.locator('main summary [class*="fact_"]').first()).toBeVisible();
  // Back returns to the Map.
  await page.goBack();
  await expect(page.locator('[data-atlas-mode="map"]')).toBeVisible();
  await expect(page.locator('main [data-density="map"]')).toHaveCount(1);
  // Arrow keys move between the two and wrap, as in any tablist.
  await page.getByRole('tab', {name: 'Map', exact: true}).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', {name: 'List', exact: true})).toBeFocused();
  await expect(page.locator('[data-atlas-mode="directory"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', {name: 'Map', exact: true})).toBeFocused();
  await expect(page.locator('[data-atlas-mode="map"]')).toBeVisible();

  // Featured: on the Map, the Featured entries by area; the count says how
  // many, and every tile drawn is a Featured one.
  const featured = page.locator('#landscape-featured');
  await expect(featured).toHaveAttribute('aria-pressed', 'false');
  await featured.click();
  await expect(featured).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/[?&]featured=1/);
  const view = page.locator('[data-atlas-featured]');
  await expect(view.getByRole('heading', {name: 'Featured, by area'})).toBeVisible();
  const drawn = await view.locator('details[data-landscape-id]').count();
  expect(drawn).toBeGreaterThan(50);
  expect(await view.locator('li[data-map-pick] > details[data-landscape-id]').count()).toBe(drawn);
  // In the List it narrows like any other filter, and composes with one.
  await page.getByRole('tab', {name: 'List', exact: true}).click();
  await expect(page).toHaveURL(/featured=1/);
  await expect(page).toHaveURL(/atlas=directory/);
  await expect(page.locator('[data-atlas-featured]')).toHaveCount(0);
  const status = page.getByRole('status');
  await expect(status).toHaveText(/^[\d,]+ of [\d,]+ shown$/);
  const all = Number(((await status.textContent()) ?? '').match(/^([\d,]+)/)![1].replace(/,/g, ''));
  expect(all).toBeGreaterThanOrEqual(drawn);
  await expect(page.locator('main details[data-landscape-id]')).toHaveCount(all);
  await page.locator('#landscape-cost').selectOption('free');
  await expect(status).not.toHaveText(new RegExp(`^${all} of`));
  const free = Number(((await status.textContent()) ?? '').match(/^([\d,]+)/)![1].replace(/,/g, ''));
  expect(free).toBeLessThan(all);
  expect(free).toBeGreaterThan(0);
  // Off again: the cost filter stays, Featured goes.
  await featured.click();
  await expect(featured).toHaveAttribute('aria-pressed', 'false');
  await expect(page).not.toHaveURL(/featured=/);
  await expect(page).toHaveURL(/cost=free/);
});

test('compare tray holds two to four named entries', async ({page}) => {
  await gotoHydrated(page, 'landscape?atlas=directory');
  const first = page.locator('details[data-landscape-id]').nth(0);
  const second = page.locator('details[data-landscape-id]').nth(1);
  await first.locator('> summary').click();
  await first.getByRole('button', {name: /Add .+ to compare/}).click();
  await second.locator('> summary').click();
  await second.getByRole('button', {name: /Add .+ to compare/}).click();
  const tray = page.locator('[data-compare-tray]');
  await expect(tray).toBeVisible();
  await expect(tray).toContainText('2 selected');
  // CHANGED 2026-10-17: the tray says what to do next ("you can compare up
  // to 4"), and the dialog says the columns follow the reader's own order,
  // where both used to add "This is not a ranking".
  await expect(tray).toContainText('you can compare up to 4');
  const compareButton = tray.getByRole('button', {
    name: 'Compare',
    exact: true,
  });
  await compareButton.click();
  // CHANGED 2026-10-17: named "Side by side", as on the shelf pages, where it
  // was "Compare entries".
  const dialog = page.getByRole('dialog', {name: 'Side by side'});
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('in the order you picked them');
  const closeButton = dialog.getByRole('button', {name: 'Close comparison'});
  await expect(closeButton).toBeFocused();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await page.keyboard.press('Tab');
  const tabLandedInDialog = await page.evaluate(() =>
    Boolean(document.activeElement?.closest('[role="dialog"]')),
  );
  expect(tabLandedInDialog).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(compareButton).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await compareButton.click();
  await expect(dialog).toBeVisible();
  // The six rows, in the words the cards use (2026-10-17: "Learning fit",
  // "Device / access", "Verified" and "Content status" before).
  await expect(dialog.locator('table')).toContainText('Purpose');
  await expect(dialog.locator('table')).toContainText('Who it suits');
  await expect(dialog.locator('table')).toContainText('Cost');
  await expect(dialog.locator('table')).toContainText('Access');
  await expect(dialog.locator('table')).toContainText('Last checked');
  await expect(dialog.locator('table')).toContainText('Our guide');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('phone filter drawer opens labelled controls and closes on Escape', async ({
  page,
}) => {
  await page.setViewportSize({width: 360, height: 740});
  await gotoHydrated(page, 'landscape');
  const drawer = page.locator('#landscape-filter-drawer');
  const filterButton = page.getByRole('button', {
    name: 'Filters',
    exact: true,
  });
  await expect(page.locator('#landscape-q')).toBeVisible();
  await filterButton.click();
  await expect(drawer).toHaveAttribute('data-open', 'true');
  // toBeVisible() alone was not enough here, and this test's own name is why.
  // The Cost and Topic labels carry `.srOnly` for the desktop toolbar — 1x1px,
  // clip-path: inset(50%) — and Playwright counts a 1x1px element as visible,
  // so "opens labelled controls" passed while a human saw two unlabelled
  // selects. Assert a real rendered size.
  const costLabel = page.locator('label[for="landscape-cost"]');
  await expect(costLabel).toBeVisible();
  const labelBox = await costLabel.boundingBox();
  expect(labelBox?.height ?? 0, 'the label is readable, not screen-reader-only').toBeGreaterThan(12);
  expect(labelBox?.width ?? 0).toBeGreaterThan(24);

  // The PRIMARY filters and the way into the rest are reachable without
  // scrolling. The primary fields kept the toolbar's
  // `flex: 1 1 calc(50% - 0.2rem)` inside a COLUMN container, where that basis
  // becomes a height: each stretched to 344px around a 40px select, and on an
  // 844px viewport that pushed "Get good at" and "Level" to y=847 and y=931.
  //
  // Deliberately not "every control": the drawer scrolls, and the last of
  // its ten selects legitimately sit past the fold on a 740px screen.
  // CHANGED 2026-11-11: the drawer lists every select itself (there is no
  // second "More filters" to press inside it), so what must be above the
  // fold is the primary filter and the first of the rest.
  await expect(drawer.locator('summary', {hasText: 'More filters'})).toBeHidden();
  for (const id of ['landscape-topic', 'landscape-skill', 'landscape-level', 'landscape-maker']) {
    await expect(drawer.locator(`select#${id}`), `${id} is listed in the drawer`).toBeVisible();
  }
  const primaryBelowFold = await drawer.evaluate(
    (el) =>
      [...el.querySelectorAll('[class*="primaryFilterField"] select, select#landscape-topic')].filter(
        (c) => c.getBoundingClientRect().top > window.innerHeight,
      ).length,
  );
  expect(
    primaryBelowFold,
    'the primary filter and the first of the others are above the fold',
  ).toBe(0);

  // Each primary field hugs its control rather than stretching down the panel.
  const tallest = await drawer.evaluate((el) =>
    Math.max(
      ...[...el.querySelectorAll('[class*="primaryFilterField"]')].map(
        (f) => f.getBoundingClientRect().height,
      ),
    ),
  );
  expect(tallest, 'a filter field is label + control, not a stretched column')
    .toBeLessThan(140);
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await expect(drawer.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(drawer).not.toHaveAttribute('data-open');
  await expect(filterButton).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});
