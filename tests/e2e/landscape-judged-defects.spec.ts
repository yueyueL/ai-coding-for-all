import fs from 'node:fs';
import path from 'node:path';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * WHAT THREE JUDGES FOUND WRONG WITH THE HYBRID /landscape (2026-09-27).
 *
 * Three independent judges performed reader tasks on the hybrid map (an
 * ecosystem map first, a database interface second) and scored it the best of
 * four variants — and each wrote down what still went wrong. Every test here
 * is one of those findings, pinned where the reader met it: on a phone with a
 * touch screen, in the rows a narrow search draws, from the keyboard. Each was
 * seen failing against the build the judges used before the fix it guards was
 * written (the repo's house rule, playwright.config.ts).
 */

/** An open card has come to rest when two frames in a row agree on its box. */
async function cardAtRest(page: Page, id: string) {
  return page.evaluate(async (tileId) => {
    const card = document.querySelector<HTMLElement>(
      `details[data-landscape-id="${CSS.escape(tileId)}"] [data-standard-card]`,
    );
    let last = '';
    for (let frame = 0; frame < 30; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const box = card?.getBoundingClientRect();
      const now = box ? `${box.left},${box.right},${box.top}` : '';
      if (box && box.height > 0 && now === last) break;
      last = now;
    }
    const box = card!.getBoundingClientRect();
    return {
      left: box.left,
      right: box.right,
      top: box.top,
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.scrollingElement!.scrollWidth,
    };
  }, id);
}

/** The tiles of the first list that draws two columns or more, by column.
 * CHANGED 2026-11-11 (whole-site round): a phone's widest list is two
 * columns of names (a Featured entry takes the row; the four-across row of
 * marks is gone), so the columns measured are the first and the last. The
 * defect guarded is unchanged: a card opened from the right-hand column must
 * be whole on the screen. */
async function tilesByColumn(page: Page) {
  return page.evaluate(() => {
    for (const ul of document.querySelectorAll('main [data-map-fold-scope] > ul')) {
      const cells = [...ul.children].filter((li) => li.getClientRects().length > 0);
      const lefts = [...new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().left)))].sort(
        (a, b) => a - b,
      );
      if (lefts.length < 2) continue;
      const at = (column: number) =>
        cells
          .filter((cell) => !cell.hasAttribute('data-map-pick'))
          .find((cell) => Math.round(cell.getBoundingClientRect().left) === lefts[column])
          ?.querySelector('details')
          ?.getAttribute('data-landscape-id') ?? null;
      return {columns: lefts.length, first: at(0), last: at(lefts.length - 1)};
    }
    return null;
  });
}

/** Arrive at an address and wait until its tiles are drawn at `density` with
 * the words that density prints (they follow the attribute by one render). */
async function gotoRows(page: Page, path: string) {
  await gotoHydrated(page, path);
  await page.waitForSelector('main [data-density="rows"]', {state: 'attached', timeout: 20_000});
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
  await page.waitForSelector('main summary [class*="fact_"]', {state: 'attached', timeout: 20_000});
}

/** Every drawn row: its name box against the row, the name's lines, and any
 * part of the row drawn past its right edge. */
async function measureRows(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main details[data-landscape-id] > summary')]
      .filter((row) => row.getClientRects().length > 0)
      .map((row) => {
        const box = row.getBoundingClientRect();
        const name = row.querySelector<HTMLElement>('[data-map-name]')!;
        const nameBox = name.getBoundingClientRect();
        const past = [...row.querySelectorAll<HTMLElement>('*')]
          .map((el) => el.getBoundingClientRect().right - box.right)
          .reduce((a, b) => Math.max(a, b), 0);
        return {
          id: row.parentElement!.getAttribute('data-landscape-id')!,
          share: nameBox.width / box.width,
          lines: Math.round(nameBox.height / parseFloat(getComputedStyle(name).lineHeight)),
          past,
        };
      }),
  );
}

// HIGH. On a phone, tapping any tile outside the first column opened its card
// off the right edge of the screen and widened the page to 507-635px (Meta AI
// and Duck.ai almost entirely off-screen, so the tap seemed to do nothing).
// The card is measured against the layout viewport now, and <main> clips
// anything that still reaches past the edge.
for (const [width, height, scheme] of [
  [390, 844, 'light'],
  [360, 740, 'light'],
  [360, 740, 'dark'],
] as const) {
  test.describe(`a phone at ${width}px (${scheme})`, () => {
    test.use({viewport: {width, height}, isMobile: true, hasTouch: true, colorScheme: scheme});

    test('a card tapped open from the first or last column is fully on the screen, and nothing scrolls sideways', async ({
      page,
    }) => {
      await gotoHydrated(page, 'landscape');
      const columns = await tilesByColumn(page);
      expect(columns, 'no list with two columns of tiles on the phone map').not.toBeNull();
      for (const id of [columns!.first, columns!.last]) {
        expect(id, 'no tile in that column').toBeTruthy();
        const tile = page.locator(`details[data-landscape-id="${id}"]`);
        await tile.locator('> summary').scrollIntoViewIfNeeded();
        await tile.locator('> summary').tap();
        await expect(tile, `${id}: the tap did not open its card`).toHaveJSProperty('open', true);
        const box = await cardAtRest(page, id!);
        const where = `${id}: card ${Math.round(box.left)}-${Math.round(box.right)}, page ${box.scrollWidth}px wide in a ${width}px screen`;
        expect(box.innerWidth, `${where}: the page zoomed out`).toBe(width);
        expect(box.scrollWidth, `${where}: the page scrolls sideways`).toBe(width);
        expect(box.left, `${where}: the card starts off the left edge`).toBeGreaterThanOrEqual(0);
        expect(box.right, `${where}: the card runs off the right edge`).toBeLessThanOrEqual(width);
        expect(box.top, `${where}: the card opened below the screen`).toBeLessThan(height);
        // Phone details are modal; their background tile is inert until the
        // reader uses Close. Keep every original edge/overflow assertion.
        await page.locator('[data-map-sheet-close]').tap();
        await expect(tile).toHaveJSProperty('open', false);
      }
    });
  });
}

// HIGH. In rows — a search that leaves 12 or fewer, and all of Directory — the
// cost, language, level and format chips sat beside the name and took the
// row, so on a phone names read one to three characters per line ("C u r s o
// r", "Harv ard CS5 0x"). The chips drop under the name on a narrow list, and
// the name keeps the row.
test.describe('rows on a 360px phone', () => {
  test.use({viewport: {width: 360, height: 740}, isMobile: true, hasTouch: true});

  for (const path of ['landscape?q=harvard', 'landscape?q=supabase', 'landscape?atlas=directory&q=cursor']) {
    test(`${path}: every name has at least 60% of its row and three lines at most`, async ({page}) => {
      await gotoRows(page, path);
      const rows = await measureRows(page);
      expect(rows.length, 'no rows drawn').toBeGreaterThan(4);
      const crushed = rows
        .filter((row) => row.share < 0.6 || row.lines > 3)
        .map((row) => `${row.id}: ${Math.round(row.share * 100)}% of the row, ${row.lines} lines`);
      expect(crushed, 'a name squeezed by the facts beside it').toEqual([]);
      const spilling = rows.filter((row) => row.past > 1).map((row) => `${row.id} +${Math.round(row.past)}px`);
      expect(spilling, 'a row drawn past its own edge').toEqual([]);
    });
  }

  test('the NPTEL pick row in Directory keeps its description inside its card at 390 and 360', async ({page}) => {
    for (const width of [390, 360]) {
      await page.setViewportSize({width, height: 780});
      await gotoRows(page, 'landscape?atlas=directory&q=nptel');
      const row = (await measureRows(page)).find((one) => one.id === 'nptel-programming-with-generative-ai');
      expect(row, 'the NPTEL pick is not in the rows').toBeTruthy();
      expect(row!.past, `at ${width}px the row is drawn ${Math.round(row!.past)}px past its card`).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBe(width);
    }
  });
});

// MEDIUM. At 1440 a narrow search drew its six results as cards about 445px
// wide in the left third of the page, each under four heading levels (pillar
// band, group band, shelf bar, route question): 1,300px for six entries and
// two-thirds of the width empty, and Directory the same. Rows are a list now:
// full-width rows, one slim line per shelf naming its pillar and group.
for (const path of ['landscape?q=supabase', 'landscape?atlas=directory&q=supabase']) {
  test(`${path} at 1440: a handful of results is a list of full-width rows, not cards under four bands`, async ({
    page,
  }) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoRows(page, path);
    const list = await page.evaluate(() => {
      const map = document.querySelector<HTMLElement>('main [data-density]')!;
      const style = getComputedStyle(map);
      const content = map.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // Drawn: a real box, and not inside a visually hidden (1px, clipped)
      // wrapper, which is how the bands stay for a screen reader.
      const drawn = (el: Element) => {
        const box = el.getBoundingClientRect();
        if (box.width <= 2 || box.height <= 2) return false;
        for (let up = el.parentElement; up && up !== map; up = up.parentElement) {
          const wrapper = up.getBoundingClientRect();
          if (wrapper.width <= 1 && getComputedStyle(up).clipPath !== 'none') return false;
        }
        return true;
      };
      const rows = [...map.querySelectorAll('details[data-landscape-id] > summary')].filter(drawn);
      const boxes = rows.map((row) => row.getBoundingClientRect());
      return {
        rows: rows.length,
        span: Math.max(...boxes.map((box) => box.bottom)) - Math.min(...boxes.map((box) => box.top)),
        narrowest: Math.min(...boxes.map((box) => box.width)) / content,
        // The pillar and group bands, drawn. They stay in the document.
        // ("Names that match", the results' own heading since 2026-10-31,
        // is not a band over the rows: it is the first of them.)
        bands: [...map.querySelectorAll('h2, h3')]
          .filter(drawn)
          .map((h) => (h.textContent ?? '').trim())
          .filter((text) => text !== 'Names that match'),
        shelves: [...map.querySelectorAll('h4')].filter(drawn).map((h) => h.id),
      };
    });
    expect(list.rows, 'a narrow search has between 5 and 12 results').toBeGreaterThanOrEqual(5);
    expect(list.rows).toBeLessThanOrEqual(12);
    expect(list.span, `${list.rows} results span ${Math.round(list.span)}px`).toBeLessThanOrEqual(2 * 900);
    expect(list.narrowest, 'a row narrower than 60% of the list').toBeGreaterThanOrEqual(0.6);
    expect(list.bands, 'a pillar or group band is still drawn over the rows').toEqual([]);
    // One line per shelf, naming its pillar and group: "Tools › Write, run &
    // ship › Databases & sign-in", heard as "Tools, Write, run & ship, …".
    expect(list.shelves.length).toBeGreaterThan(0);
    for (const id of list.shelves) {
      const shelf = page.locator(`[id="${id}"]`);
      await expect(shelf, `${id} does not name its pillar and group`).toHaveAccessibleName(
        /^(Tools|Resources|Opportunities), .+, /,
      );
      const box = await shelf.boundingBox();
      expect(box!.height, `${id} takes more than one line`).toBeLessThan(40);
    }
    // Heading navigation still has the pillar and the group.
    await expect(page.getByRole('heading', {level: 2, name: /^Tools/})).toHaveCount(1);
    await expect(page.getByRole('heading', {level: 3}).first()).toBeAttached();
  });
}

// MEDIUM. In labels every shelf took the full width even with one hit, so
// ?q=cursor's 22 results covered about 2,600px and two were on the first
// screen. The shelves pack side by side again, never narrower than 20rem.
// CHANGED 2026-10-31 (DESIGN.md "Landscape" 5): a typed question with 60 or
// fewer answers reads as rows — "Names that match" first, then one full-width
// row per entry by shelf — so ?q=cursor is rows now; what is pinned stays:
// at least six results on the first screen, names whole, none squeezed.
test('?q=cursor at 1440 shows at least six results on the first screen, their names and summaries whole', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape?q=cursor');
  await page.waitForSelector('main [data-density="rows"]', {state: 'attached', timeout: 20_000});
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
  await page.waitForSelector('main summary [class*="line_"]', {state: 'attached', timeout: 20_000});
  const screen = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll<HTMLElement>('main details[data-landscape-id] > summary')].filter(
      (tile) => tile.getClientRects().length > 0,
    );
    const onScreen = tiles.filter((tile) => {
      const name = tile.querySelector('[data-map-name]')!.getBoundingClientRect();
      return name.top >= 0 && name.bottom <= window.innerHeight;
    });
    return {
      results: tiles.length,
      first: tiles[0]?.querySelector('[data-map-name]')?.textContent?.trim(),
      onScreen: onScreen.map((tile) => tile.parentElement!.getAttribute('data-landscape-id')),
      // The squeeze this must not bring back: tiles of 180-250px that cut
      // both the name and the summary.
      narrowest: Math.min(...tiles.map((tile) => tile.getBoundingClientRect().width)),
      cut: tiles.filter((tile) => {
        const name = tile.querySelector<HTMLElement>('[data-map-name]')!;
        return name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 1;
      }).length,
      sideways: document.scrollingElement!.scrollWidth - window.innerWidth,
    };
  });
  expect(screen.results, 'the search no longer leaves a medium result set').toBeGreaterThan(12);
  expect(screen.first, 'the name typed comes first').toBe('Cursor');
  expect(screen.onScreen.length, `on the first screen: ${screen.onScreen.join(', ')}`).toBeGreaterThanOrEqual(6);
  expect(screen.narrowest, 'a result row squeezed below 256px').toBeGreaterThanOrEqual(256);
  expect(screen.cut, 'a result whose name is cut').toBe(0);
  expect(screen.sideways).toBeLessThanOrEqual(0);
});

// MEDIUM. Any non-empty query labelled the tiles, so the first keystroke —
// "o", which matches all 3,713 entries — turned the map into a 78,000px list
// once the typing paused. A search labels the tiles only when it leaves 300 or
// fewer and is two characters long (mapDensityFor; the rule itself is pinned
// in scripts/test-atlas-navigator.mjs).
test('one keystroke in the search box does not relayout the map', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape');
  const density = () => page.locator('main [data-density]').getAttribute('data-density');
  const height = () => page.evaluate(() => document.scrollingElement!.scrollHeight);
  const before = await height();
  await page.locator('#landscape-q').click();
  await page.keyboard.type('o');
  await expect.poll(() => page.evaluate(() => location.search), {timeout: 10_000}).toContain('q=o');
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
  // An assertion that something does NOT happen needs the time it would take:
  // the switch waits for a 450ms pause in typing, then for an idle moment.
  await page.waitForTimeout(1500);
  expect(await density(), 'one keystroke changed the density').toBe('map');
  expect(await page.locator('main summary [class*="line_"]').count(), 'a summary line after one keystroke').toBe(0);
  const after = await height();
  expect(Math.abs(after - before) / before, `the page went from ${before}px to ${after}px`).toBeLessThan(0.05);
});

// MEDIUM. From the keyboard, a card left open after Tab moved on to the next
// tiles covered them (at 390, elementFromPoint at the focused tile's centre
// returned the card), and Escape then sent focus back to the tile that had
// opened it. A keyboard move to another tile now closes the card; a press on
// another tile still hands over, as before.
for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(width < 768
    ? `${width}px: a modal card contains Tab until Close, then the next tile can open`
    : `${width}px: Tab from an open card to the next tile closes the card, and a press still hands over`, async ({
    page,
  }) => {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, 'landscape');
    const first = page.locator('main details[data-landscape-id] > summary').first();
    const opener = await first.evaluate((el) => el.parentElement!.getAttribute('data-landscape-id')!);
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(`details[data-landscape-id="${opener}"]`)).toHaveJSProperty('open', true);
    if (width < 768) {
      // The former phone popover let focus leave through neighboring tiles.
      // A modal sheet keeps the reader inside until an explicit dismissal.
      const sheet = page.locator('[data-map-sheet]');
      await expect(sheet).toBeVisible();
      const close = sheet.locator('[data-map-sheet-close]');
      await close.focus();
      await page.keyboard.press('Shift+Tab');
      expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      await close.click();
      await expect(page.locator(`details[data-landscape-id="${opener}"]`)).toHaveJSProperty('open', false);
      await expect(first).toBeFocused();
      await page.keyboard.press('Tab');
      const next = page.locator('details[data-landscape-id] > summary:focus');
      const nextId = await next.evaluate((el) => el.parentElement!.getAttribute('data-landscape-id'));
      expect(nextId).not.toBe(opener);
      await page.keyboard.press('Enter');
      await expect(page.locator(`details[data-landscape-id="${nextId}"]`)).toHaveJSProperty('open', true);
      await expect(page.locator('main details[data-landscape-id][open]')).toHaveCount(1);
      return;
    }
    // Through the card's links and on to the next tile.
    let reached: string | null = null;
    for (let press = 0; press < 40 && !reached; press += 1) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate((openerId) => {
        const el = document.activeElement;
        const id = el?.matches('details[data-landscape-id] > summary')
          ? el.parentElement!.getAttribute('data-landscape-id')
          : null;
        return id && id !== openerId ? id : null;
      }, opener);
    }
    expect(reached, 'Tab never left the card for another tile').toBeTruthy();
    await expect(page.locator('main details[data-landscape-id][open]'), 'the stale card stayed open').toHaveCount(0);
    const covered = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit && !el.contains(hit) ? (hit.closest('details')?.getAttribute('data-landscape-id') ?? hit.tagName) : null;
    });
    expect(covered, 'the focused tile is covered').toBeNull();
    // Escape has no stale card to close, so focus stays where the reader is.
    await page.keyboard.press('Escape');
    await expect(page.locator(`details[data-landscape-id="${reached}"] > summary`)).toBeFocused();

    // A press on another tile while a card is open still hands over.
    await page.locator(`details[data-landscape-id="${opener}"] > summary`).click();
    await expect(page.locator(`details[data-landscape-id="${opener}"]`)).toHaveJSProperty('open', true);
    await page.locator(`details[data-landscape-id="${reached}"] > summary`).click();
    await expect(page.locator(`details[data-landscape-id="${reached}"]`)).toHaveJSProperty('open', true);
    await expect(page.locator(`details[data-landscape-id="${opener}"]`)).toHaveJSProperty('open', false);
  });

  // LOW, and a WCAG 2.4.11 failure: with the compare tray open, Tab landed on
  // tiles entirely behind it (24 of 60 focus stops at 390, 5 at 1440). While
  // the tray is shown a focused tile keeps the tray's height below it
  // (src/lib/useStickyFootPadding.ts, since 2026-11-28 as scroll-margin-bottom).
  test(`${width}px: with the compare tray open, no tile Tab reaches is behind the tray`, async ({page}) => {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, 'landscape?compare=cursor,zed');
    const tray = page.locator('[data-compare-tray]');
    await expect(tray).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--foot-bar-room')) || 0))
      .toBeGreaterThan(0);
    await page.locator('main details[data-landscape-id] > summary').first().focus();
    const hidden: string[] = [];
    let tiles = 0;
    for (let press = 0; press < 60; press += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (!el.matches('details[data-landscape-id] > summary')) return null;
        const box = el.getBoundingClientRect();
        const bar = document.querySelector('[data-compare-tray]')!.getBoundingClientRect();
        return {id: el.parentElement!.getAttribute('data-landscape-id')!, under: box.bottom - bar.top};
      });
      if (!stop) continue;
      tiles += 1;
      if (stop.under > 0.5) hidden.push(`${stop.id} (${Math.round(stop.under)}px under the tray)`);
    }
    expect(tiles, 'Tab reached no tiles').toBeGreaterThan(20);
    expect(hidden, 'a focused tile behind the compare tray').toEqual([]);
  });
}

// MEDIUM. 94 class-material tiles read only "University of…" on the map: the
// two lines a compact tile printed never reached the institution, let alone
// the course. From 2026-09-27 the face printed "U. …" (tileFaceName) and a
// focused tile revealed the whole name over its neighbours.
// CHANGED 2026-10-31 (the Map): names are full-name rows that wrap, so the
// face prints the whole name at rest — no "U.", no reveal on focus, no
// four-line label over the next tile. What these two tests protected is
// pinned in that form: an institution-led name is whole on the face, in the
// accessible name and on the card, the longest names of the shelf wrap whole
// inside their rows at 1440 and 390, and no name hyphenates into fragments.
test('an institution-led name is whole on the map face, in its accessible name and on its card', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape#resources-university-class-materials');
  // This is a complete-name contract, independent of which courses the
  // category overview selects. Reveal the directory before choosing a sample.
  await page.locator('#resources-university-class-materials').locator('..').locator('details[data-map-fold] > summary').click();
  const found = await page.evaluate(() => {
    const shelf = document.getElementById('resources-university-class-materials')!.parentElement!;
    for (const summary of shelf.querySelectorAll<HTMLElement>('li:not([data-map-pick]) > details > summary')) {
      const full = (summary.querySelector('[data-map-name]')?.textContent ?? '').trim();
      if (full.startsWith('University of ') && summary.checkVisibility()) {
        return {id: summary.parentElement!.getAttribute('data-landscape-id')!, full};
      }
    }
    return null;
  });
  expect(found, 'no "University of …" tile drawn in class materials').not.toBeNull();
  const {id, full} = found!;
  const summary = page.locator(`details[data-landscape-id="${id}"] > summary`);
  const face = summary.locator('[data-map-name]');
  await summary.scrollIntoViewIfNeeded();
  expect(await face.evaluate((el) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim())).toBe(full);
  expect(await face.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await expect(summary.locator('[class*="nameFace"]')).toHaveCount(0);
  expect(await summary.getAttribute('aria-label')).toMatch(new RegExp(`^${full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, `));
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(`details[data-landscape-id="${id}"] [data-standard-card]`)).toContainText(full);
  await page.keyboard.press('Escape');
});

test('the longest names wrap whole inside their rows, and never hyphenate into fragments', async ({page}) => {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, 'landscape#resources-university-class-materials');
    await page.locator('#resources-university-class-materials').locator('..').locator('details[data-map-fold] > summary').click();
    const audit = await page.evaluate(() => {
      const shelf = document.getElementById('resources-university-class-materials')!.parentElement!;
      const rows = [...shelf.querySelectorAll<HTMLElement>('details[data-landscape-id] > summary')].filter(
        (summary) => summary.checkVisibility(),
      );
      const longest = [...rows]
        .sort(
          (a, b) =>
            (b.querySelector('[data-map-name]')?.textContent ?? '').length -
            (a.querySelector('[data-map-name]')?.textContent ?? '').length,
        )
        .slice(0, 5);
      return {
        rows: rows.length,
        hyphens: rows.filter((row) => getComputedStyle(row.querySelector('[data-map-name]')!).hyphens === 'auto').length,
        spill: longest
          .filter((row) => {
            const name = row.querySelector<HTMLElement>('[data-map-name]')!;
            const box = name.getBoundingClientRect();
            const tile = row.getBoundingClientRect();
            return (
              name.scrollHeight > name.clientHeight + 1 ||
              box.right > tile.right + 0.5 ||
              box.bottom > tile.bottom + 0.5 ||
              tile.right > document.documentElement.clientWidth
            );
          })
          .map((row) => row.querySelector('[data-map-name]')!.textContent),
      };
    });
    expect(audit.rows, `no rows drawn at ${width}px`).toBeGreaterThan(10);
    expect(audit.hyphens, 'names hyphenate into fragments').toBe(0);
    expect(audit.spill, `long names spilling at ${width}px`).toEqual([]);
  }
});

// LOW. The search box grew and shrank while a reader typed (432 -> 441 -> 458
// -> 577px for "supabase" at 1440), because the count beside it changed
// length, and the related-entries sentence then pushed the chips down a line.
// The count has a fixed slot; the sentence is drawn in the chip row and still
// read with the count.
test('the search box keeps its width while the count beside it changes', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape');
  const box = page.locator('#landscape-q');
  await box.click();
  const widths: number[] = [];
  const chipTops: number[] = [];
  for (const letter of 'supabase') {
    await page.keyboard.type(letter);
    await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
    await expect(page.getByRole('status')).not.toContainText('Searching');
    widths.push(Math.round((await box.boundingBox())!.width));
    chipTops.push(Math.round((await page.locator('[class*="chipRow"]').boundingBox())!.y));
  }
  expect(new Set(widths).size, `the search box measured ${widths.join(', ')}px`).toBe(1);
  expect(new Set(chipTops).size, `the chips moved: ${chipTops.join(', ')}`).toBe(1);
  // The related-entries sentence is drawn beside the chips and read with the
  // count ("2 exact matches, plus 8 related", 2026-10-17).
  await expect(page.locator('[class*="chipRow"]')).toContainText('exact match');
  await expect(page.getByRole('status')).toContainText('exact match');
});

// LOW. A tile's accessible name listed only its non-English languages ("Cursor,
// Freemium, Chinese (Simplified), Japanese, Spanish, …"), which sounds as if
// Cursor were only in those; the card says English too. Beside English the
// label now says "also in"; without it, "in".
test('a tile says its other languages as "also in" when it is in English too', async ({page}) => {
  await page.goto('landscape');
  await expect(page.locator('details[data-landscape-id="cursor"] > summary')).toHaveAttribute(
    'aria-label',
    /^Cursor, Freemium, also in Chinese \(Simplified\), Japanese, Spanish, /,
  );
  const counts = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('main details[data-landscape-id] > summary')].map(
      (summary) => summary.getAttribute('aria-label') ?? '',
    );
    return {
      also: labels.filter((label) => label.includes(', also in ')).length,
      only: labels.filter((label) => label.includes(', in ')).length,
    };
  });
  expect(counts.also, 'labels saying "also in"').toBeGreaterThan(100);
  expect(counts.only, 'labels saying "in" for an entry without English').toBeGreaterThan(100);
});

// ADDED 2026-10-17 (newcomer judge S7): the Side by side table named Cursor,
// GitHub Copilot and Claude Code as plain text, with "Our guide: Yes" in a
// row below and no link anywhere in the dialog. Each name now opens its guide.
test('Side by side: an entry with our guide is named with a link to it', async ({page}) => {
  test.slow(); // /landscape hydrates slowly under load
  await gotoHydrated(page, 'landscape?compare=cursor,github-copilot,claude-code');
  await page.locator('[data-compare-tray]').getByRole('button', {name: 'Compare', exact: true}).click();
  const dialog = page.locator('#compare-dialog');
  await expect(dialog).toBeVisible();
  const headers = dialog.locator('thead th[scope="col"]').filter({hasNot: page.locator('text=Field')});
  const linked = await dialog.locator('thead th[scope="col"] a').evaluateAll((links) =>
    links.map((link) => link.getAttribute('href') ?? ''),
  );
  expect(await headers.count()).toBeGreaterThanOrEqual(3);
  expect(linked.length, 'each compared guide is linked from its column').toBe(3);
  for (const href of linked) expect(href).toMatch(/\/docs\/tools\//);
});

// ADDED 2026-11-28: ?compare= ids were never checked against the catalogue.
// A retired id (a comparison shared before a rename or a merge) or an unknown
// one was left out of the tray's list and the table, yet counted in "N
// selected", toward the cap of four and for the Compare button, and only
// "Clear selection" could remove it. A retired id is forwarded to the row
// that replaced it, as a #landscape-entry- address is, and the address heals
// without a history step.
test('a retired ?compare= id is forwarded, an unknown one dropped, and only what the tray lists is counted', async ({page}) => {
  test.slow(); // /landscape hydrates slowly under load
  const aliases =
    (
      JSON.parse(
        fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'materials-index', 'default', 'retired-aliases.json'), 'utf8'),
      ) as {landscape?: Record<string, string>}
    ).landscape ?? {};
  const forward = Object.entries(aliases).find(([, live]) => live !== 'claude-code');
  test.skip(!forward, 'no retired Landscape row id is registered');
  const [old, live] = forward!;
  await gotoHydrated(page, 'docs/start-here/glossary');
  const start = await page.evaluate(() => history.length);
  await gotoHydrated(page, `landscape?compare=${old},not-a-row,claude-code`);
  const tray = page.locator('[data-compare-tray]');
  await expect(tray.locator('li')).toHaveCount(2);
  await expect(tray.locator('p').first()).toHaveText(/^2 selected/);
  await expect(tray.getByRole('button', {name: 'Compare', exact: true})).toBeEnabled();
  await expect
    .poll(() => page.evaluate(() => new URLSearchParams(location.search).get('compare')), {timeout: 15_000})
    .toBe(`${live},claude-code`);
  expect(await page.evaluate(() => history.length), 'the heal pushed a history entry').toBe(start + 1);
});

// Added 2026-11-19. The dialog sat under the navbar (its title covered), and
// focus on Close, its last element, opened it scrolled to its end: four tools
// showed "Who it suits" to "Our guide" with no column names in view. Its
// title and Close keep their places now and the rows scroll between them, in
// a box a keyboard can reach.
test('Side by side: the title, the names and Close are in view together, and the rows scroll from the keyboard', async ({page}) => {
  test.slow(); // /landscape hydrates slowly under load
  await page.setViewportSize({width: 1280, height: 800});
  await gotoHydrated(page, 'landscape?compare=claude-code,openai-codex,cursor,github-copilot');
  await page.locator('[data-compare-tray]').getByRole('button', {name: 'Compare', exact: true}).click();
  const dialog = page.locator('#compare-dialog');
  await expect(dialog).toBeVisible();
  const title = dialog.getByRole('heading', {name: 'Side by side'});
  await expect(title).toBeInViewport({ratio: 1});
  expect(
    await title.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(box.x + 5, box.y + box.height / 2));
    }),
    'nothing lies over the title',
  ).toBe(true);
  await expect(dialog.getByRole('columnheader').nth(1), 'the first name').toBeInViewport({ratio: 1});
  await expect(dialog.getByRole('rowheader', {name: 'Purpose', exact: true}), 'the table opens at its top').toBeInViewport({ratio: 1});
  await expect(dialog.getByRole('button', {name: 'Close comparison', exact: true})).toBeInViewport({ratio: 1});
  // The rows' own box: longer than it shows, focusable, moved by the keys.
  const rows = dialog.locator('[data-compare-rows]');
  expect(await rows.evaluate((element) => element.scrollHeight - element.clientHeight), 'four tools are more than the box shows').toBeGreaterThan(50);
  await rows.focus();
  await expect(rows).toBeFocused();
  await page.keyboard.press('End');
  await expect.poll(() => rows.evaluate((element) => element.scrollTop), {message: 'the keyboard scrolls the rows'}).toBeGreaterThan(50);
  await expect(dialog.getByRole('rowheader', {name: 'Our guide', exact: true})).toBeInViewport({ratio: 1});
  await expect(dialog.getByRole('columnheader').nth(1), 'the names stay over their columns').toBeInViewport({ratio: 1});
  await expect(title).toBeInViewport({ratio: 1});
});
