import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * /landscape Featured entries (the site's word since 2026-10-31 for what it
 * called "recommended picks") — the one thing on this map drawn at a
 * different size.
 *
 * WHAT A PICK IS: an entry carrying an authored `landmark` sentence in
 * data/landscape-source, saying why it is a strong choice within its group.
 * Its presence draws the tile wider, with its full reason in the opened card,
 * INSIDE its own group (a list of the shelf or of one of the shelf's routes) —
 * never lifted into a featured strip. It is NOT `routeStart`, which is a
 * shelf's routing decision and only orders a list.
 *
 * UPDATED 2026-10-19: picks occupy one ordinary row and differ in width.
 * Their reasons belong in the card, so the catalogue stays easy to scan.
 * Emphasis must stay a minority, lead its own group only, work without sight
 * and JavaScript, and use real text for its name and full recommendation.
 * Geometry across widths and maps is pinned in map-tiles.spec.ts.
 *
 * CHANGED 2026-10-31 (the Map, DESIGN.md "Landscape" 4): a pick is a MARK — a
 * large logo with its complete name under it, its plate ringed in the accent —
 * leading its shelf's row of marks. Not wider tiles in a mosaic any more: the
 * shelf's names are a list of rows below the marks.
 *
 * CHANGED 2026-10-31 (terms round): the marks are the Featured rows and
 * nothing else — a published usage number no longer draws a row large — and
 * the words are "Featured" / "featured" (accessible name) and "Why we feature
 * it:" (card). landscape-map-invariants.spec.ts pins large ⇔ Featured on
 * every tile.
 */

const PICK_CELL = 'main li[data-map-pick]';

test('picks are a small minority of the map', async ({page}) => {
  await page.goto('landscape');
  const measured = await page.evaluate(() => ({
    picks: document.querySelectorAll('li[data-map-pick]').length,
    tiles: document.querySelectorAll('details[data-landscape-id]').length,
  }));
  // A floor as well as a ceiling: an empty field would pass every other
  // assertion in this file by having nothing to check.
  expect(measured.picks, 'pick tiles on /landscape').toBeGreaterThanOrEqual(10);
  expect(
    measured.picks / measured.tiles,
    `${measured.picks} of ${measured.tiles} tiles are emphasized`,
  ).toBeLessThanOrEqual(0.05);
});

test('a pick leads its own list, and only its own list', async ({page}) => {
  await page.goto('landscape');
  // Per LIST — a shelf, or one route of a shelf — not per page: the rule is
  // "picks first within each group". A page-wide check would pass while a pick
  // sat in the middle of its own list, which is the position a reader scans past.
  const offenders = await page.evaluate(() => {
    const bad: string[] = [];
    for (const list of document.querySelectorAll('main ul[class*="marks"], main [data-map-fold-scope] > ul')) {
      const cells = [...list.children] as HTMLElement[];
      const marked = cells.filter((cell) => cell.hasAttribute('data-map-pick'));
      if (marked.length === 0) continue;
      if (cells.slice(0, marked.length).some((cell) => !cell.hasAttribute('data-map-pick'))) {
        bad.push(`${marked.length} pick(s) but the list opens with ${cells[0]?.querySelector('details')?.dataset.landscapeId ?? '?'}`);
      }
    }
    return bad;
  });
  expect(offenders, 'a list whose picks do not lead it').toEqual([]);
});

// CHANGED 2026-11-11 (whole-site round): a pick leads its shelf's own grid
// (it was a tile in a band of marks above the names), and under its name it
// prints who it is for, in the record's words. The ring, the larger logo, the
// whole name and the reason in the opened card are as before.
test('a pick is a large, ringed logo with its whole name and who it is for, and its reason in the opened card', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape');
  const pick = page.locator(PICK_CELL).first();
  // A name row of the same shelf, for scale: the first cell after the picks,
  // in the same list.
  const plain = pick.locator('xpath=ancestor::ul[1]').locator('> li:not([data-map-pick])').first();
  const look = async (cell: typeof pick) =>
    cell.locator('summary > [data-logo-state]').evaluate((plate) => {
      const style = getComputedStyle(plate);
      return {size: plate.getBoundingClientRect().width, ring: parseFloat(style.borderTopWidth), color: style.borderTopColor};
    });
  const big = await look(pick);
  const small = await look(plain);
  expect(big.size / small.size, 'a pick’s logo is at least twice a name row’s').toBeGreaterThanOrEqual(2);
  expect(big.ring, 'a pick’s plate is ringed').toBeGreaterThanOrEqual(2);
  const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ifm-color-primary').trim());
  expect(accent.length).toBeGreaterThan(0);
  // The name is drawn whole, under (or beside) the logo, never cut.
  const whole = await pick.locator('[data-map-name]').evaluate(
    (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
  );
  expect(whole, 'a pick’s name is cut').toBe(true);

  const name = pick.locator('[data-map-name]');
  await expect(name).toHaveCount(1);
  expect(((await name.textContent()) ?? '').trim().length).toBeGreaterThan(1);
  await expect(pick.locator('summary [class*="why_"], summary [class*="line_"]')).toHaveCount(0);
  // Who it is for, on the tile: the record's "Recommended for", which the
  // opened card repeats in full beside the reason.
  const forWhom = pick.locator('summary [class*="tileFor"]');
  await expect(forWhom).toBeVisible();
  const phrase = ((await forWhom.textContent()) ?? '').trim();
  expect(phrase.length, 'the pick says who it is for').toBeGreaterThan(10);
  // At the names' size and heavier: the highlighted name is never the
  // smaller one (it was 12px beside 14.4px).
  const sizes = await pick.evaluate((cell) => {
    const own = getComputedStyle(cell.querySelector('[data-map-name]')!);
    const other = getComputedStyle(cell.parentElement!.querySelector(':scope > li:not([data-map-pick]) [data-map-name]')!);
    return {own: parseFloat(own.fontSize), other: parseFloat(other.fontSize), weight: Number(own.fontWeight)};
  });
  expect(sizes.own, 'a pick’s name is at least an ordinary name’s size').toBeGreaterThanOrEqual(sizes.other);
  expect(sizes.weight).toBeGreaterThanOrEqual(600);
  const summary = pick.locator('> details > summary');
  const reasonId = await summary.getAttribute('aria-describedby');
  expect(reasonId).toMatch(/^why-landscape-/);
  // CHANGED 2026-10-31 (terms round): "Why we feature it:".
  await expect(summary).toHaveAccessibleDescription(/Why we feature it:[\s\S]+Recommended for:/);
  const reason = pick.locator(`[data-standard-card] [id="${reasonId}"]`);
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(reason).toBeVisible();
  await expect(reason).toContainText('Why we feature it:');
  await expect(reason).toContainText('Recommended for:');
  await expect(reason).toContainText(phrase);
  // And when it was judged, as the Navigators print it one click earlier
  // (convention 9; round 4, map-card-picks-no-reviewed): the record's
  // `landmarkReviewed`, a reader's date inside <time dateTime>.
  const reviewed = reason.locator('[data-pick-reviewed]');
  await expect(reviewed).toHaveText(/^Reviewed \d{1,2} [A-Z][a-z]{2} \d{4}$/);
  await expect(reviewed.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
  // The full canonical sentence stays in one place, without a line clamp.
  expect((await reason.textContent())!.trim().length).toBeGreaterThan(50);
  expect(await reason.evaluate((node) => getComputedStyle(node).webkitLineClamp)).toBe('none');
});

// CHANGED 2026-10-31 (terms round): the word is "featured" (it was
// "recommended pick"); the same two-sided check, on both maps.
test('a screen reader hears "featured" where a sighted reader sees size', async ({
  page,
}) => {
  // Size is not available to a screen reader, so the label has to say it —
  // on every map (the same pattern since 2026-09-24).
  for (const [path, tile] of [
    ['landscape', 'details[data-landscape-id]'],
    ['learning', 'details[data-learn-id]'],
  ] as const) {
    await page.goto(path);
    const label =
      (await page.locator(`${PICK_CELL} > ${tile} > summary`).first().getAttribute('aria-label')) ?? '';
    expect(label, `/${path}`).toContain(', featured,');
    expect(label, `/${path}`).not.toContain('recommended pick');
    // And an ordinary tile must not say it, or the word means nothing.
    const plainLabel =
      (await page
        .locator(`main li:not([data-map-pick]) > ${tile} > summary`)
        .first()
        .getAttribute('aria-label')) ?? '';
    expect(plainLabel, `/${path}`).not.toContain('featured');
    expect(plainLabel, `/${path}: the label names the tile and its cost`).toMatch(
      /^.+, (Free|Free tier|Freemium|Student offer|Paid|Cost unknown)/,
    );
  }
});

test('with JavaScript off the picks, their names and their reasons are still in the document', async ({
  browser,
}) => {
  const context = await browser.newContext({javaScriptEnabled: false});
  const page = await context.newPage();
  await page.goto('landscape');
  const cells = page.locator('li[data-map-pick]');
  const count = await cells.count();
  expect(count).toBeGreaterThanOrEqual(10);
  const names = await page.locator('li[data-map-pick] [data-map-name]').allTextContents();
  expect(names.length).toBe(count);
  for (const name of names) expect(name.trim().length).toBeGreaterThan(1);
  await expect(page.locator('li[data-map-pick] summary [class*="why_"]')).toHaveCount(0);
  await expect(page.locator('li[data-map-pick] [data-standard-card] [id^="why-landscape-"]')).toHaveCount(count);
  // Every pick's block carries the day it was reviewed (convention 9: a pick
  // is landmark + recommendedFor + landmarkReviewed), server-rendered too.
  await expect(
    page.locator('li[data-map-pick] [data-standard-card] [id^="why-landscape-"] [data-pick-reviewed] time[datetime]'),
  ).toHaveCount(count);
  const pick = cells.first();
  await pick.locator('> details > summary').click();
  await expect(pick.locator('[data-standard-card] [id^="why-landscape-"]')).toBeVisible();
  await expect(pick.locator('[data-standard-card]')).toContainText('Recommended for:');
  await context.close();
});

test('Tab reaches a pick and Enter opens a card that says why it is a pick', async ({
  page,
}) => {
  await gotoHydrated(page, 'landscape');
  const summary = page.locator(`${PICK_CELL} > details > summary`).first();
  await summary.evaluate((node: HTMLElement) => node.focus());
  await expect(summary).toBeFocused();
  // Keyboard activation, not a click: the tile is a <summary> with a React
  // click handler, and the handler is what keeps one card open at a time.
  await page.keyboard.press('Enter');
  const card = page.locator(`${PICK_CELL} details[open] [data-standard-card]`).first();
  await expect(card).toBeVisible();
  // CHANGED 2026-09-24: one card anatomy on the three maps — the name, what it
  // is, its facts and ONE primary action lead, and the reason follows the
  // summary in its own labelled block ("Why we feature it:" since the terms
  // round of 2026-10-31; Featured rows only).
  // What is pinned is that an opened pick says why, in words, and that an
  // ordinary tile's card does not.
  await expect(card).toContainText('Why we feature it:');
  await expect(card.locator('a[data-primary-link]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  const plain = page.locator('main li:not([data-map-pick]) > details > summary').first();
  await plain.click();
  await expect(page.locator('main li:not([data-map-pick]) > details[open] [data-standard-card]')).not.toContainText(
    'Why we feature it:',
  );
});
