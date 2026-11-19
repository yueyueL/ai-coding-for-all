import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The shared phone filter drawer (src/components/FilterDrawer) on the two maps
// that use it, /people and /learning.
//
// WHY THIS EXISTS. On a 360px phone the filter bars on these pages were 456px
// and 260px tall, and the first tile sat at y=1203 and y=1035 — the reader met
// six selects and a row of chips before meeting anybody. Folding everything but
// Search behind a "Filters" button is only a win if the fold is a real dialog
// (focus in, Tab wraps, Escape out, focus back), if nothing is lost to a reader
// without JavaScript, and if the page's URL contract survives untouched. All
// of that is pinned here; the pages' own specs keep pinning the filters.
//
// Every geometry assertion is a real box, never toBeVisible() alone: Playwright
// counts a 1x1px screen-reader-only label as visible, and did on /landscape.

const PAGES = [
  {
    route: 'people',
    id: 'people-filter-drawer',
    // Two filters that both live inside the drawer.
    deepLink: 'people?platform=youtube&language=es',
    // CHANGED 2026-11-11 ("People to follow"): the drawer holds the rail's
    // Where and Language lists (toggles), Kind (a select on a phone) and
    // "Region and more". The selects are what this spec measures.
    collapsed: ['people-type-drawer'],
    // Every control the drawer holds, disclosure included — for the no-JS page.
    all: ['people-subject', 'people-type-drawer', 'people-region', 'people-made', 'people-smaller'],
    // At 1024px Kind is the rail's select (from 997 to 1199px the list
    // header keeps one row, review round 1, 2026-11-12); from 1200px it is
    // the header's own #people-type.
    wide: ['people-type-drawer'],
    first: '#people-filter-drawer button[data-filter="platform:x"]',
    select: {id: 'people-type-drawer', value: 'educator', param: 'type=educator'},
    more: 'Region and more',
    // The first person, from the top of the page: on the first screen.
    board: 'details[data-person-id]',
    boardFrom: null,
    boardCeiling: 740,
    controls: '[data-people-filter-bar]',
    statusBeside: false,
  },
  {
    route: 'learning',
    id: 'learning-filter-drawer',
    // The URL spells the shelf `kind`, as the Kind of material select does.
    deepLink: 'learning?level=newcomer&kind=courses-you-can-finish',
    collapsed: ['learning-kind', 'learning-level'],
    all: ['learning-kind', 'learning-level', 'learning-topic', 'learning-cost', 'learning-scope', 'learning-language', 'learning-skill', 'learning-maker'],
    wide: ['learning-kind', 'learning-level'],
    first: '#learning-kind',
    select: {id: 'learning-level', value: 'newcomer', param: 'level=newcomer'},
    more: 'More filters',
    // Measured from the catalogue's own heading since 2026-10-26: the guided
    // journeys sit above it (mobile.spec.ts says why). 328 at 360.
    board: '[class*="board"]',
    boardFrom: '#learning-browse',
    boardCeiling: 450,
    controls: 'section[class*="controls"]',
    statusBeside: true,
  },
] as const;

const PHONE = {width: 360, height: 740};

function toggle(page: Page) {
  return page.getByRole('button', {name: /^Filters/});
}

/** The status line's count: "All 1,855" before a filter, "277 of 1,855" after
 * (2026-10-17; both maps said "1855 of 1855 shown"). */
async function shown(page: Page): Promise<number> {
  const text = (await page.getByRole('status').textContent()) ?? '';
  return Number(/^(?:All )?(\d[\d,]*)/.exec(text.trim())?.[1]?.replace(/,/g, '') ?? '-1');
}

for (const spec of PAGES) {
  test.describe(`/${spec.route} filter drawer`, () => {
    test.use({viewport: PHONE});

    test('1. the toggle is visible, named Filters, and counts the active filters', async ({
      page,
    }) => {
      await gotoHydrated(page, spec.deepLink);
      const button = toggle(page);
      await expect(button).toBeVisible();
      const box = await button.boundingBox();
      expect(box?.height ?? 0, 'a 44px touch target').toBeGreaterThanOrEqual(44);
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(button).toHaveAttribute('aria-controls', spec.id);
      await expect(button.locator('span')).toHaveText('2');
      // The count stays readable with the drawer closed.
      await expect(page.getByRole('status')).toBeVisible();
      const status = await page.getByRole('status').boundingBox();
      expect(status?.height ?? 0).toBeGreaterThan(12);
      // Search never folds.
      await expect(page.locator(`#${spec.route}-search`)).toBeVisible();
      // The drawer starts closed, and the URL knows nothing about it.
      await expect(page.locator(`#${spec.id}`)).not.toHaveAttribute('data-open');
      expect(page.url()).not.toMatch(/drawer|filters=/);
    });

    test('2. opening it is a labelled modal dialog with every control readable', async ({
      page,
    }) => {
      await gotoHydrated(page, spec.route);
      await toggle(page).click();
      const dialog = page.getByRole('dialog', {name: 'Filters'});
      await expect(dialog).toHaveAttribute('aria-modal', 'true');
      await expect(dialog).toHaveAttribute('data-open', 'true');
      await expect(dialog).toHaveAttribute('id', spec.id);
      await expect(dialog.getByRole('heading', {name: 'Filters'})).toBeVisible();
      await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator(spec.first)).toBeFocused();
      await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');

      for (const id of spec.collapsed) {
        const control = page.locator(`#${id}`);
        await expect(control).toBeVisible();
        const controlBox = await control.boundingBox();
        expect(controlBox?.height ?? 0, `#${id} has a real box`).toBeGreaterThan(24);
        const label = page.locator(`label[for="${id}"]`);
        await expect(label).toBeVisible();
        const labelBox = await label.boundingBox();
        expect(labelBox?.height ?? 0, `the label for #${id} is readable, not sr-only`).toBeGreaterThan(12);
        expect(labelBox?.width ?? 0).toBeGreaterThan(24);
        // Label over control, not stretched: the field hugs its content.
        const field = await control.evaluate((el) => el.parentElement!.getBoundingClientRect().height);
        expect(field, `the field around #${id} is label + control, not a stretched column`).toBeLessThan(140);
      }
      // Clear renders only once something is set: on an untouched drawer it
      // was an enabled button that did nothing.
      await expect(dialog.getByRole('button', {name: 'Clear'})).toHaveCount(0);
      await dialog.locator(`#${spec.select.id}`).selectOption(spec.select.value);
      await expect(dialog.getByRole('button', {name: 'Clear'})).toBeVisible();
      await expect(dialog.locator('summary', {hasText: spec.more})).toBeVisible();

      // The Close button is a 44px target, and it is really on top: the drawer
      // is fixed inside a sticky, z-indexed bar, which traps it under the navbar
      // unless the page lifts the bar while the drawer is open.
      const close = dialog.getByRole('button', {name: 'Close filters'});
      const closeBox = await close.boundingBox();
      expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      const onTop = await close.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit === el || el.contains(hit);
      });
      expect(onTop, 'the Close button is the element under its own centre').toBe(true);

      // The backdrop is a button that closes it, named for a screen reader.
      await expect(page.getByRole('button', {name: 'Close filters'})).toHaveCount(2);
    });

    test('3. Escape closes it and focus returns to the toggle', async ({page}) => {
      await gotoHydrated(page, spec.route);
      await toggle(page).click();
      await expect(page.getByRole('dialog', {name: 'Filters'})).toHaveAttribute('data-open', 'true');
      await page.keyboard.press('Escape');
      await expect(page.locator(`#${spec.id}`)).not.toHaveAttribute('data-open');
      await expect(page.locator(`#${spec.id}`)).toBeHidden();
      await expect(toggle(page)).toBeFocused();
      await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
    });

    test('4. Tab wraps inside the dialog in both directions', async ({page}) => {
      await gotoHydrated(page, spec.route);
      await toggle(page).click();
      await expect(page.locator(spec.first)).toBeFocused();
      const drawer = page.locator(`#${spec.id}`);
      const ends = await drawer.evaluate((el) => {
        const all = [
          ...el.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
          ),
        ].filter((n) => !n.hasAttribute('disabled') && n.checkVisibility());
        const mark = (n: HTMLElement, name: string) => n.setAttribute('data-drawer-end', name);
        mark(all[0], 'first');
        mark(all[all.length - 1], 'last');
        return all.length;
      });
      // Clear only renders once a filter is set, so an untouched drawer can
      // hold as few as three stops.
      expect(ends).toBeGreaterThanOrEqual(3);
      await drawer.locator('[data-drawer-end="last"]').focus();
      await page.keyboard.press('Tab');
      await expect(drawer.locator('[data-drawer-end="first"]')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(drawer.locator('[data-drawer-end="last"]')).toBeFocused();
      // And focus never left the dialog in between.
      await expect(drawer.locator(':focus')).toHaveCount(1);
      // The "More filters" disclosure is a stop in the loop, and what it holds
      // is reachable: the trap once wrapped before it, and five of /learning's
      // seven filters could not be reached from the keyboard.
      const more = drawer.locator('summary');
      if ((await more.count()) > 0) {
        await more.first().focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        await expect(drawer.locator('details[open] :is(select, input, button)').first()).toBeFocused();
      }
    });

    test('5. a select in the drawer writes the URL; Back restores it and the control', async ({
      page,
    }) => {
      await gotoHydrated(page, spec.route);
      const before = await shown(page);
      const urlBefore = page.url();
      await toggle(page).click();
      await page.locator(`#${spec.select.id}`).selectOption(spec.select.value);
      await expect.poll(() => page.url()).toContain(spec.select.param);
      // Polled, not read once: /learning routes the push through the Docusaurus
      // router, and its state trails the address bar by a frame.
      await expect
        .poll(() => shown(page), {message: 'the count beside the toggle follows the filter'})
        .toBeLessThan(before);
      const after = await shown(page);
      expect(after).toBeGreaterThan(0);
      await expect(page.locator(`#${spec.select.id}`)).toHaveValue(spec.select.value);
      // Still open: the drawer is not a history entry.
      await expect(page.locator(`#${spec.id}`)).toHaveAttribute('data-open', 'true');

      await page.goBack();
      await expect.poll(() => page.url()).toBe(urlBefore);
      await expect(page.locator(`#${spec.select.id}`)).toHaveValue('');
      await expect.poll(() => shown(page)).toBe(before);
      // Back changed the filter, not the drawer.
      await expect(page.locator(`#${spec.id}`)).toHaveAttribute('data-open', 'true');

      await page.goForward();
      await expect.poll(() => page.url()).toContain(spec.select.param);
      await expect(page.locator(`#${spec.select.id}`)).toHaveValue(spec.select.value);
    });

    test('6. without JavaScript every control is inline and there is no toggle', async ({
      browser,
    }) => {
      const context = await browser.newContext({javaScriptEnabled: false, viewport: PHONE});
      const page = await context.newPage();
      await page.goto(spec.deepLink, {waitUntil: 'domcontentloaded'});
      for (const id of [`${spec.route}-search`, ...spec.all]) {
        await expect(page.locator(`#${id}`), `#${id} is in the server HTML`).toHaveCount(1);
      }
      for (const id of [`${spec.route}-search`, ...spec.collapsed]) {
        const box = await page.locator(`#${id}`).boundingBox();
        expect(box?.height ?? 0, `#${id} is laid out inline`).toBeGreaterThan(24);
      }
      await expect(page.locator(`#${spec.id}`)).toHaveCount(1);
      await expect(page.locator(`#${spec.id}`)).not.toHaveAttribute('role');
      await expect(page.locator('[role="dialog"]')).toHaveCount(0);
      await expect(page.locator(`button[aria-controls="${spec.id}"]`)).toHaveCount(0);
      await expect(page.getByRole('button', {name: /^Filters/})).toHaveCount(0);
      await expect(page.getByRole('button', {name: 'Close filters'})).toHaveCount(0);
      await context.close();
    });

    test('7. a wide screen renders no toggle and keeps the controls inline', async ({page}) => {
      await page.setViewportSize({width: 1024, height: 768});
      await gotoHydrated(page, spec.route);
      await expect(toggle(page)).toHaveCount(0);
      await expect(page.locator('[role="dialog"]')).toHaveCount(0);
      await expect(page.locator('[data-filter-drawer]')).not.toHaveAttribute('data-narrow');
      await expect(page.locator('[data-filter-drawer]')).toHaveCount(1);
      for (const id of [`${spec.route}-search`, ...spec.wide]) {
        const box = await page.locator(`#${id}`).boundingBox();
        expect(box?.height ?? 0, `#${id} is inline`).toBeGreaterThan(24);
      }
      // The count sits on the same row as the selects, as it did before.
      // (/people's count heads its list, beside the subject's name.)
      if (spec.statusBeside) {
        const status = await page.getByRole('status').boundingBox();
        const select = await page.locator(`#${spec.wide[0]}`).boundingBox();
        expect(Math.abs((status!.y + status!.height) - (select!.y + select!.height))).toBeLessThan(12);
      }
    });

    test('8. the board starts higher on a phone than it did', async ({page}) => {
      await gotoHydrated(page, spec.route);
      const boardY = await page.evaluate(([board, from]) => {
        const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
        const origin = from ? top(document.querySelector(from)!) : 0;
        return Math.round(top(document.querySelector(board!)!) - origin);
      }, [spec.board, spec.boardFrom]);
      // Measured before the drawer: 1203 on /people and 1035 on /learning.
      expect(boardY, `the first tiles on /${spec.route} at 360px`).toBeLessThan(spec.boardCeiling);
      const controls = await page.locator(spec.controls).boundingBox();
      expect(controls?.height ?? Infinity, 'the collapsed bar is a strip, not a screen').toBeLessThan(180);
    });

    // ADDED 2026-10-17 (visual D1, weight W1): before hydration the count sat
    // beside the search box; the Filters toggle arrived at hydration and
    // pushed the count under it, and /learning's whole board 42px down — CLS
    // 0.255, at the moment a reader on a slow phone reaches for a tile.
    test('9. nothing on the board moves when the page hydrates', async ({page}) => {
      let release: () => void = () => {};
      const gate = new Promise<void>((resolve) => (release = resolve));
      await page.route(/\/assets\/js\/.*\.js$/, async (route) => {
        await gate;
        await route.continue();
      });
      await page.goto(spec.route, {waitUntil: 'commit'});
      await page.waitForSelector('footer', {state: 'attached'});
      const top = () =>
        page.evaluate((board) =>
          Math.round(document.querySelector(board)!.getBoundingClientRect().top + window.scrollY),
        spec.board);
      const before = await top();
      release();
      await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 30_000});
      await expect(toggle(page)).toBeVisible();
      expect(Math.abs((await top()) - before), `the board on /${spec.route} at 360px, before and after hydration`).toBeLessThanOrEqual(2);
    });
  });
}

// Between 577px and 767px /people's bar is still sticky and /learning's is
// sticky at every width; that is the range where a fixed drawer inside a
// z-indexed bar gets trapped under the navbar. Check the Close button really
// takes the tap there too.
for (const spec of PAGES) {
  test(`/${spec.route}: the open drawer is above the navbar on a small tablet`, async ({page}) => {
    await page.setViewportSize({width: 700, height: 900});
    await gotoHydrated(page, spec.route);
    await toggle(page).click();
    const close = page.getByRole('dialog').getByRole('button', {name: 'Close filters'});
    const onTop = await close.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return hit === el || el.contains(hit);
    });
    expect(onTop).toBe(true);
    await close.click();
    await expect(page.locator(`#${spec.id}`)).not.toHaveAttribute('data-open');
  });
}

// ADDED 2026-09-24 (ui-maps UIM-15): the open phone drawer said nothing about
// what its filters would give, and was 70% empty. On the two maps that pass
// `showLabel` it now ends in one primary button — "Show N of M" — that follows
// the filters live and closes the drawer. People does not pass it, and the
// component's API is unchanged for pages that do not.
for (const [route, drawerId, select] of [
  ['learning', 'learning-filter-drawer', {id: 'learning-level', value: 'newcomer'}],
  ['landscape', 'landscape-filter-drawer', {id: 'landscape-cost', value: 'free'}],
] as const) {
  test(`/${route}: the open drawer shows the live result count and closes on it`, async ({page}) => {
    await page.setViewportSize(PHONE);
    await gotoHydrated(page, route);
    await toggle(page).click();
    const drawer = page.locator(`#${drawerId}`);
    await expect(drawer).toHaveAttribute('data-open', 'true');
    const show = drawer.getByRole('button', {name: /^Show (all [\d,]+|[\d,]+ of [\d,]+)$/});
    await expect(show).toBeVisible();
    // Unfiltered, /landscape's button says "Show all 3,713" rather than
    // "Show 3,713 of 3,713" (2026-10-17); /learning's keeps "Show N of M".
    await expect(show).toHaveText(route === 'landscape' ? /^Show all [\d,]+$/ : /^Show [\d,]+ of [\d,]+$/);
    const before = (await show.textContent()) ?? '';
    await drawer.locator(`#${select.id}`).selectOption(select.value);
    await expect(show, 'the count follows the filter while the drawer is open').not.toHaveText(before);
    const shownInButton = Number(((await show.textContent()) ?? '').replace(/,/g, '').match(/Show (\d+)/)?.[1]);
    const status = Number(((await page.getByRole('status').first().textContent()) ?? '').replace(/,/g, '').match(/^(\d+)/)?.[1]);
    expect(shownInButton, 'the button and the status line agree').toBe(status);
    const box = await show.boundingBox();
    expect(box?.height ?? 0, 'a 44px target').toBeGreaterThanOrEqual(44);
    await show.click();
    await expect(drawer).not.toHaveAttribute('data-open');
    await expect(toggle(page)).toBeFocused();
  });
}
