import {test, expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * Where an opened entry's details are drawn on a wide screen, and what stays
 * usable around them.
 *
 * CHANGED 2026-11-11 (whole-site round, DESIGN.md §4.1 item 5). The details
 * were a 368px popover anchored to the tile, placed above or below it by
 * measurement; this file pinned that it never slid behind the sticky filter
 * bar (it did on 2026-08-22: a card with its top sliced off). The popover
 * covered an entry's neighbours and the heading above it, so two entries
 * could never be read together. The details are now a DRAWER: a panel fixed
 * at the right of the screen, in the browser's top layer, under the navbar
 * and the sticky bar, with the map beside it visible and scrolling.
 *
 * What is protected is the same thing in the new form: the details are never
 * behind the site's own chrome, they are whole on the screen, and the bar
 * above them stays one row of controls.
 */

async function drawerBox(page: Page) {
  return page.evaluate(() => {
    const drawer = document.querySelector<HTMLElement>('[data-map-drawer]');
    if (!drawer) return null;
    const box = drawer.getBoundingClientRect();
    const bar = document.querySelector('[data-landscape-filter-bar]')!.getBoundingClientRect();
    const nav = document.querySelector('.navbar')!.getBoundingClientRect();
    return {
      top: box.top,
      bottom: box.bottom,
      left: box.left,
      right: box.right,
      width: box.width,
      position: getComputedStyle(drawer).position,
      topLayer: drawer.matches(':popover-open'),
      barBottom: bar.bottom,
      barStuck: bar.top <= nav.bottom + 1,
      // The bar still in the flow near the top of the page, and on screen.
      barShown: bar.height > 0 && bar.bottom > nav.bottom && bar.top < window.innerHeight / 2,
      navBottom: nav.bottom,
      viewport: {width: document.documentElement.clientWidth, height: window.innerHeight},
      id: drawer.parentElement?.getAttribute('data-landscape-id') ?? null,
    };
  });
}

test.describe('the details drawer on a wide screen', () => {
  test.beforeEach(async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
  });

  test('an opened entry is a panel at the right, under the bars and whole on the screen, wherever its tile is', async ({page}) => {
    test.slow();
    // At the top of the page (the bar not yet stuck), and deep in the map
    // (the bar stuck under the navbar), from a tile high and a tile low on
    // the screen: the four cases the old popover placed four ways.
    for (const [scroll, bands] of [
      [0, [[600, 890]]],
      [1_600, [[160, 520], [560, 860]]],
    ] as const) {
      await page.evaluate((y) => window.scrollTo(0, y), scroll);
      for (const band of bands) {
        const id = await page.evaluate(([lo, hi]) => {
          const summaries = [...document.querySelectorAll<HTMLElement>('details[data-landscape-id] > summary')];
          const target = summaries.find((summary) => {
            const rect = summary.getBoundingClientRect();
            // checkVisibility: a name inside a shelf's closed fold keeps a
            // box on request and cannot be pressed.
            return rect.top > lo && rect.bottom < hi && rect.width > 0 && summary.checkVisibility();
          });
          return target?.parentElement?.getAttribute('data-landscape-id') ?? null;
        }, band);
        expect(id, `no tile between y=${band[0]} and y=${band[1]} at scroll ${scroll}`).toBeTruthy();
        const tile = page.locator(`details[data-landscape-id="${id}"]`).first();
        await tile.locator('> summary').click();
        await expect(tile).toHaveJSProperty('open', true);
        await expect(page.locator('[data-map-drawer]')).toHaveCount(1);
        const box = (await drawerBox(page))!;
        const where = `${id} at scroll ${scroll}`;
        expect(box.id, where).toBe(id);
        expect(box.topLayer, `${where}: the drawer is in the top layer`).toBe(true);
        expect(box.position, where).toBe('fixed');
        expect(box.right, `${where}: flush with the right edge`).toBeGreaterThanOrEqual(box.viewport.width - 1);
        expect(box.width, `${where}: about 400px`).toBeGreaterThanOrEqual(380);
        expect(box.width, `${where}: about 400px`).toBeLessThanOrEqual(420);
        expect(box.top, `${where}: under the navbar`).toBeGreaterThanOrEqual(box.navBottom - 1);
        // Under the filter bar whenever the bar is on screen, stuck or still
        // in the flow (review 2026-11-12: at the top of the page the drawer
        // covered More filters and the count).
        if (box.barStuck || box.barShown) {
          expect(box.top, `${where}: under the filter bar, never over it`).toBeGreaterThanOrEqual(box.barBottom - 1);
        }
        expect(box.bottom, `${where}: ends on the screen`).toBeLessThanOrEqual(box.viewport.height + 1);
        // Its head (the entry's name and Close) is the element under its own
        // top edge: nothing is painted over it.
        const onTop = await page.evaluate(() => {
          const close = document.querySelector('[data-map-drawer] [data-map-sheet-close]')!;
          const rect = close.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return hit === close || close.contains(hit);
        });
        expect(onTop, `${where}: Close is covered`).toBe(true);
        await page.keyboard.press('Escape');
        await expect(page.locator('[data-map-drawer]')).toHaveCount(0);
      }
    }
  });

  test('the map beside the drawer stays visible and scrolls; a press on another entry hands over', async ({page}) => {
    await page.evaluate(() => window.scrollTo(0, 900));
    const first = page.locator('details[data-landscape-id="chatgpt"]');
    await first.locator('> summary').click();
    await expect(page.locator('[data-map-drawer]')).toBeVisible();
    // Not modal: nothing is inert, the body is not locked, no backdrop.
    const state = await page.evaluate(() => ({
      inert: document.querySelectorAll('[inert]').length,
      body: document.body.style.position,
      sheet: document.documentElement.hasAttribute('data-map-sheet-open'),
    }));
    expect(state).toEqual({inert: 0, body: '', sheet: false});
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.move(500, 500);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 500);
    await expect(page.locator('[data-map-drawer]'), 'scrolling the map closed the drawer').toBeVisible();
    await expect(first).toHaveJSProperty('open', true);
    // Another entry, left of the drawer: one press, and the drawer shows it.
    const other = await page.evaluate(() => {
      const drawerLeft = document.querySelector('[data-map-drawer]')!.getBoundingClientRect().left;
      const summary = [...document.querySelectorAll<HTMLElement>('details[data-landscape-id]:not([open]) > summary')].find((s) => {
        const rect = s.getBoundingClientRect();
        return rect.top > 200 && rect.bottom < 800 && rect.right < drawerLeft - 20 && rect.width > 0 && s.checkVisibility();
      });
      return summary?.parentElement?.getAttribute('data-landscape-id') ?? null;
    });
    expect(other).toBeTruthy();
    await page.locator(`details[data-landscape-id="${other}"] > summary`).first().click();
    await expect(page.locator('[data-map-drawer]')).toHaveCount(1);
    expect((await drawerBox(page))!.id).toBe(other);
    await expect(first).toHaveJSProperty('open', false);
    // A press on the page outside the drawer and outside any entry (the gap
    // between the rail and the map) closes it.
    await page.mouse.click(264, 500);
    await expect(page.locator('[data-map-drawer]')).toHaveCount(0);
  });

  // ADDED 2026-11-12 (review round 1): the drawer covered the entry it was
  // opened from whenever that entry sat in the right-hand third of a plate,
  // so its highlighted tile read "OpenC… / Switchi…" under its own details.
  // While the drawer is open the board is narrowed by the overlap and the
  // pressed entry keeps its place on screen; closing gives the room back.
  for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
    test(`at ${width}px an entry from a plate's right-hand third opens beside its drawer, not under it`, async ({page}) => {
      await page.setViewportSize({width, height});
      await gotoHydrated(page, 'landscape');
      await page.evaluate(() => window.scrollTo(0, 1_400));
      const id = await page.evaluate(() => {
        const summary = [...document.querySelectorAll<HTMLElement>('[data-map-plate] details[data-landscape-id] > summary')].find((s) => {
          const rect = s.getBoundingClientRect();
          return rect.left > window.innerWidth * 0.68 && rect.top > 250 && rect.bottom < window.innerHeight - 100 && s.checkVisibility();
        });
        return summary?.parentElement?.getAttribute('data-landscape-id') ?? null;
      });
      expect(id, 'an entry in the right-hand third of a plate').toBeTruthy();
      const summary = page.locator(`[data-map-plate] details[data-landscape-id="${id}"] > summary`).first();
      const before = (await summary.boundingBox())!;
      await summary.click();
      await expect(page.locator('[data-map-drawer]')).toHaveCount(1);
      await expect
        .poll(async () => {
          const drawer = (await drawerBox(page))!;
          const box = (await summary.boundingBox())!;
          return box.x + box.width <= drawer.left;
        }, {message: `${id}: the entry ends left of its drawer`})
        .toBe(true);
      const after = (await summary.boundingBox())!;
      expect(Math.abs(after.y - before.y), `${id}: the entry stays where it was pressed`).toBeLessThanOrEqual(2);
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-map-drawer]')).toHaveCount(0);
      expect(await page.locator('[data-map-board="landscape"]').evaluate((el) => el.style.paddingInlineEnd)).toBe('');
      const closed = (await summary.boundingBox())!;
      expect(Math.abs(closed.y - before.y), `${id}: closing keeps it in place too`).toBeLessThanOrEqual(2);
    });
  }

  test('Previous and Next walk the shelf, keep focus on the step, and Escape returns focus to the entry', async ({page}) => {
    const shelf = page.locator('[data-map-shelf="general-assistants"]');
    const ids = await shelf.locator('details[data-landscape-id]').evaluateAll((entries) =>
      entries.map((entry) => entry.getAttribute('data-landscape-id')),
    );
    expect(ids.length).toBeGreaterThan(5);
    await shelf.locator(`details[data-landscape-id="${ids[0]}"] > summary`).click();
    const drawer = page.locator('[data-map-drawer]');
    await expect(drawer).toBeVisible();
    // The drawer's head is the entry's name.
    await expect(drawer.locator('[data-map-sheet-controls]')).toContainText(
      ((await shelf.locator(`details[data-landscape-id="${ids[0]}"] [data-map-name]`).first().textContent()) ?? '').trim(),
    );
    const previous = drawer.locator('[data-map-card-step="previous"]');
    const next = drawer.locator('[data-map-card-step="next"]');
    // The first of the shelf: Previous is there, and says it does nothing.
    await expect(previous).toHaveAttribute('aria-disabled', 'true');
    await expect(next).not.toHaveAttribute('aria-disabled', 'true');
    await next.click();
    await expect(page.locator('[data-map-drawer]')).toHaveCount(1);
    expect((await drawerBox(page))!.id).toBe(ids[1]);
    // Focus is on the new card's Next, so Enter steps again.
    await expect(page.locator('[data-map-drawer] [data-map-card-step="next"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await drawerBox(page))?.id).toBe(ids[2]);
    await expect(page.locator('[data-map-drawer] [data-map-card-step="next"]')).toBeFocused();
    await page.locator('[data-map-drawer] [data-map-card-step="previous"]').click();
    await expect.poll(async () => (await drawerBox(page))?.id).toBe(ids[1]);
    await expect(page.locator('[data-map-drawer] [data-map-card-step="previous"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-map-drawer]')).toHaveCount(0);
    await expect(shelf.locator(`details[data-landscape-id="${ids[1]}"] > summary`)).toBeFocused();
  });

  test('Next reaches a name behind "Show all N" by opening the shelf', async ({page}) => {
    const shelf = page.locator('[data-map-shelf="terminal-desktop-agents"]');
    const fold = shelf.locator('details[data-map-fold]');
    await expect(fold).toHaveJSProperty('open', false);
    const lastShown = shelf.locator('[data-map-preview] > li').last().locator('> details');
    const firstFolded = fold.locator('> ul > li').first().locator('> details');
    const foldedId = await firstFolded.getAttribute('data-landscape-id');
    await lastShown.locator('> summary').click();
    await page.locator('[data-map-drawer] [data-map-card-step="next"]').click();
    await expect.poll(async () => (await drawerBox(page))?.id).toBe(foldedId);
    await expect(fold).toHaveJSProperty('open', true);
    await expect(firstFolded.locator('> summary')).toBeInViewport();
  });

  test('the card reads in one order, and its sources wait behind one dated line', async ({page}) => {
    await page.locator('details[data-landscape-id="chatgpt"] > summary').click();
    const drawer = page.locator('[data-map-drawer]');
    await expect(drawer).toBeVisible();
    // what it is → cost → who can use it → Open / Our guide / Evidence →
    // why it is Featured → what connects to it → Checked … · sources.
    const order = await drawer.evaluate((card) => {
      const at = (selector: string) => {
        const el = card.querySelector(selector);
        return el ? [...card.querySelectorAll('*')].indexOf(el) : -1;
      };
      return {
        summary: at('[class*="cardSummary"]'),
        cost: at('[data-map-cost]'),
        who: at('[data-who-where]'),
        open: at('[data-primary-link]'),
        why: at('[id^="why-landscape-"]'),
        more: at('[data-map-card-more]'),
        nav: at('[data-map-card-nav]'),
      };
    });
    const sequence = [order.summary, order.cost, order.who, order.open, order.why, order.more, order.nav];
    expect(sequence.every((index) => index >= 0), `a part is missing: ${JSON.stringify(order)}`).toBe(true);
    expect([...sequence].sort((a, b) => a - b), `out of order: ${JSON.stringify(order)}`).toEqual(sequence);
    const more = drawer.locator('[data-map-card-more]');
    await expect(more).toHaveJSProperty('open', false);
    await expect(more.locator('> summary')).toHaveText(/^Checked \d{1,2} [A-Z][a-z]{2} \d{4} · sources and details$/);
    // One date before the fold opens (the Featured review aside): the four
    // stamps are inside it.
    await expect(drawer.locator('[data-fact-kind]').first()).toBeHidden();
    await more.locator('> summary').click();
    await expect(more).toHaveJSProperty('open', true);
    await expect(drawer.locator('[data-link-kind]').first()).toBeVisible();
    await expect(drawer.locator('[data-fact-kind="cost"]')).toBeVisible();
    await expect(drawer).toBeVisible();
  });
});

test.describe('the sticky filter bar', () => {
  test.beforeEach(async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
  });

  // It was 142px with the pillar anchors pinned, ~180px with the mode tabs
  // too, 111px with one filter chosen (a row of chips) and 488px with "More
  // filters" open. One row now, whatever is chosen.
  test('is one row of controls with filters chosen and with More filters open', async ({page}) => {
    await gotoHydrated(page, 'landscape?cost=paid&topic=ai-agents&level=intermediate');
    const bar = page.locator('[data-landscape-filter-bar]');
    const height = async () => (await bar.boundingBox())!.height;
    const oneRow = await height();
    expect(oneRow, 'the sticky filter bar is more than one row').toBeLessThan(70);
    // The chips are on the page, under the bar, and not inside it.
    const chips = page.locator('[data-landscape-filter-chip]');
    await expect(chips).toHaveCount(3);
    expect(await bar.locator('[data-landscape-filter-chip]').count(), 'chips inside the sticky bar').toBe(0);
    expect(await page.locator('[data-landscape-filter-below] [data-landscape-filter-chip]').count()).toBe(3);
    // Scrolled: the bar sticks, the chips scroll away.
    await page.evaluate(() => window.scrollTo(0, 1_200));
    await expect.poll(async () => (await bar.boundingBox())!.y).toBeLessThan(70);
    expect(await height()).toBe(oneRow);
    await expect(chips.first()).not.toBeInViewport();

    // More filters: a popover under the bar, over the map.
    const more = page.locator('[data-landscape-more-filters]');
    const button = more.locator('> summary');
    await expect(button).toContainText('2');
    await button.click();
    await expect(more).toHaveJSProperty('open', true);
    const panel = more.locator('> div');
    await expect(panel).toBeVisible();
    expect(await height(), 'opening More filters grew the sticky bar').toBe(oneRow);
    const panelBox = (await panel.boundingBox())!;
    const barBox = (await bar.boundingBox())!;
    expect(panelBox.y, 'the popover hangs under the bar').toBeGreaterThanOrEqual(barBox.y + barBox.height - 12);
    expect(panelBox.x).toBeGreaterThanOrEqual(0);
    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(1440);
    expect(panelBox.y + panelBox.height, 'the popover ends on the screen').toBeLessThanOrEqual(900);
    // Every select it holds has a drawn label.
    for (const id of ['landscape-topic', 'landscape-skill', 'landscape-level', 'landscape-scope', 'landscape-coverage', 'landscape-lifecycle', 'landscape-deployment', 'landscape-inference', 'landscape-maker']) {
      await expect(panel.locator(`select#${id}`)).toBeVisible();
      const label = (await panel.locator(`label[for="${id}"]`).boundingBox())!;
      expect(label.height, `the label for ${id}`).toBeGreaterThan(12);
    }
    // A choice keeps it open (several can be set); Escape closes it and
    // gives focus back to its button.
    await panel.locator('select#landscape-level').selectOption('all');
    await expect(more).toHaveJSProperty('open', true);
    await panel.locator('select#landscape-skill').focus();
    await page.keyboard.press('Escape');
    await expect(more).toHaveJSProperty('open', false);
    await expect(button).toBeFocused();
    // A press outside closes it.
    await button.click();
    await expect(more).toHaveJSProperty('open', true);
    await page.mouse.click(300, 600);
    await expect(more).toHaveJSProperty('open', false);
  });

  // ADDED 2026-11-12 (review round 2): at 200% text on a laptop the bar
  // wraps to two rows and, stuck under a two-row navbar, left about 500px of
  // a 900px screen for the map. A bar that wraps stays in the flow, as it
  // does under 1100px; one row sticks again.
  test('a bar that wraps to a second row does not stick', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    const bar = page.locator('[data-landscape-filter-bar]');
    await expect(bar).toHaveCSS('position', 'sticky');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expect(bar).toHaveCSS('position', 'static');
    await page.evaluate(() => window.scrollTo(0, 2_500));
    expect((await bar.boundingBox())!.y + (await bar.boundingBox())!.height, 'the bar scrolled away').toBeLessThan(0);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await expect(bar).toHaveCSS('position', 'sticky');
  });

  // ADDED 2026-11-12 (review round 2): between 768 and 1099px the cap meant
  // for the bar's cost select reached the popover's selects too, which read
  // "Any fo…" beside half-empty columns.
  for (const width of [768, 1024]) {
    test(`at ${width}px More filters’ selects fill their columns`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'landscape');
      const more = page.locator('[data-landscape-more-filters]');
      await more.locator('> summary').click();
      const panel = more.locator('> div');
      await expect(panel).toBeVisible();
      const fields = await panel.locator('select').evaluateAll((selects) =>
        selects.map((select) => ({
          id: select.id,
          width: select.getBoundingClientRect().width,
          column: select.parentElement!.getBoundingClientRect().width,
        })),
      );
      expect(fields.length).toBeGreaterThan(5);
      for (const field of fields) {
        expect(field.width, `${field.id} fills its column`).toBeGreaterThanOrEqual(field.column - 1);
        expect(field.width, `${field.id} is wide enough to read`).toBeGreaterThan(150);
      }
      // The bar's own cost select keeps its cap, so the bar stays one row.
      expect((await page.locator('#landscape-cost').boundingBox())!.width).toBeLessThanOrEqual(6.75 * 16 + 1);
    });
  }

  test('the rail starts under the bar, never behind it', async ({page}) => {
    await gotoHydrated(page, 'landscape?level=newcomer');
    await page.evaluate(() => window.scrollTo(0, 1_500));
    const clear = await page.evaluate(() => {
      const bar = document.querySelector('[data-landscape-filter-bar]')!.getBoundingClientRect();
      const first = document.querySelector('nav[aria-label="Map index"] a')!.getBoundingClientRect();
      return {barBottom: bar.bottom, first: first.top};
    });
    expect(clear.first, 'the rail’s first line is under the sticky bar').toBeGreaterThanOrEqual(clear.barBottom - 1);
  });
});
