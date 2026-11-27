import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Side-by-side comparison on a shelf overview page.
//
// It replaced a hand-written table that the fellowships page carried for
// months — eleven programmes with columns for weekly hours, whether it pays,
// and when applications open. That table was removed because every cell
// duplicated a dated fact the catalogue already held and drifted when the
// entry was re-checked. This builds the same comparison from those records, so
// the properties worth pinning are the ones a hand-written table got wrong:
// the columns follow the reader's selection, the axes are the ones that decide
// an application, and a fact the catalogue does not hold says so out loud
// instead of rendering an empty cell that reads as "no restriction".

const FELLOWSHIPS = 'docs/opportunities/fellowships-mentorships';

async function selectEntries(page: Page, count: number) {
  // Groups are folded by default; open every fold that is not an entry row.
  // CHANGED 2026-11-28: nor the page's own menus, the phone's "On this page"
  // and "Ask an AI", which open over the rows at 390px.
  await page.evaluate(() => {
    document.querySelectorAll('details').forEach((element) => {
      if (element.hasAttribute('data-landscape-id')) return;
      if (element.matches('.theme-doc-toc-mobile, .copy-page-actions')) return;
      element.open = true;
    });
  });
  // CHANGED 2026-11-11 (whole-site round): a shelf page opens one entry at
  // a time, in the drawer at the right (the sheet on a phone), as the
  // Landscape does; several cards were open in the flow before. So a reader
  // opens an entry, adds it, closes it and opens the next.
  const rows = page.locator('details[data-landscape-id]');
  for (let index = 0; index < count; index += 1) {
    const row = rows.nth(index);
    await row.locator('> summary').click();
    await expect(row).toHaveJSProperty('open', true);
    await row.getByRole('button', {name: /Add .* to compare/}).click();
    await expect(row.getByRole('button', {name: /Remove .* from compare/})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(row).toHaveJSProperty('open', false);
  }
}

test('comparing entries builds the table from their recorded facts', async ({page}) => {
  await gotoHydrated(page, FELLOWSHIPS);
  await selectEntries(page, 3);

  // The tray says what /landscape's says (2026-10-17; "3 selected to
  // compare" before).
  await expect(page.getByText('3 selected — you can compare up to 4.')).toBeVisible();
  await page.getByRole('button', {name: 'Compare side by side'}).click();

  const dialog = page.locator('[role="dialog"]');
  await expect(dialog).toBeVisible();

  // The axes that decide whether you can apply. These come from the entries'
  // `facts`, so if the fact kinds ever stop reaching the table this fails.
  const rowHeadings = await dialog.locator('tbody tr th').allTextContents();
  expect(rowHeadings).toContain('Cost');
  expect(rowHeadings).toContain('Who can take it');
  expect(rowHeadings.length).toBeGreaterThanOrEqual(4);

  // One column per selection, plus the field column.
  const columns = await dialog.locator('thead th').count();
  expect(columns).toBe(4);
});

test('a fact the catalogue does not hold is stated, not left blank', async ({page}) => {
  await gotoHydrated(page, FELLOWSHIPS);
  await selectEntries(page, 3);
  await page.getByRole('button', {name: 'Compare side by side'}).click();

  const dialog = page.locator('[role="dialog"]');
  await expect(dialog).toBeVisible();

  // Across three real fellowship entries at least one axis is unrecorded on at
  // least one of them. An empty cell on an eligibility row reads as "no
  // restriction", which is the one misreading that could waste an application.
  await expect(dialog.getByText('Not recorded').first()).toBeVisible();

  const emptyCells = await dialog
    .locator('tbody td')
    .evaluateAll((cells) => cells.filter((cell) => !cell.textContent?.trim()).length);
  expect(emptyCells, 'no comparison cell may render empty').toBe(0);
});

test('the compare dialog is opaque and does not overflow a phone', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, FELLOWSHIPS);
  await selectEntries(page, 2);
  await page.getByRole('button', {name: 'Compare side by side'}).click();

  const inner = page.locator('[role="dialog"] > div').first();
  await expect(inner).toBeVisible();

  // Painted, not see-through. `--ifm-background-color` resolves to transparent
  // in this context and shipped a dialog you could read the page through.
  const background = await inner.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  expect(background).not.toBe('transparent');

  // Wide tables scroll inside their own box; the page body never scrolls
  // sideways.
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
});

// Compare is JavaScript-only, so it must not exist at all without JavaScript.
// The first build of this feature shipped 81 "Add … to compare" buttons into
// the static HTML of one shelf page, where they were dead controls. /landscape
// never had that problem because its own button renders behind React `open`
// state; this card body sits in a native <details>, which has none, so the
// component gates the whole control on having hydrated.
test.describe('without JavaScript', () => {
  test.use({javaScriptEnabled: false});

  test('the compare controls are absent rather than dead', async ({page}) => {
    await page.goto(FELLOWSHIPS);

    // The shelf itself must still be there — that is the standing promise.
    const entries = await page.locator('details[data-landscape-id]').count();
    expect(entries, 'the shelf must still render without JavaScript').toBeGreaterThan(20);

    await expect(page.getByRole('button', {name: /to compare/})).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Compare side by side'})).toHaveCount(0);
  });
});

// The keyboard contract every modal on this site owes a reader. This shipped
// without any of it: focus stayed on the trigger behind the modal, Escape did
// nothing, and eight Tab presses walked out of the dialog into the page it was
// covering. /landscape had all of it already, so the behaviour now comes from
// one shared hook (src/lib/useModalDialog.ts) rather than two implementations.
test('the compare dialog keeps and returns keyboard focus', async ({page}) => {
  await gotoHydrated(page, FELLOWSHIPS);
  await selectEntries(page, 2);

  const trigger = page.getByRole('button', {name: 'Compare side by side'});
  await trigger.click();

  const inDialog = () =>
    page.evaluate(() =>
      document.querySelector('[role="dialog"]')?.contains(document.activeElement) ?? false,
    );

  await expect.poll(inDialog, {message: 'focus must move into the dialog'}).toBe(true);

  // Tab must cycle inside rather than escaping to the page behind.
  for (let index = 0; index < 10; index += 1) await page.keyboard.press('Tab');
  expect(await inDialog(), 'focus must stay trapped in the dialog').toBe(true);

  // The page behind a modal must not scroll under it.
  expect(
    await page.evaluate(() => getComputedStyle(document.body).overflow),
  ).toBe('hidden');

  await page.keyboard.press('Escape');
  await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(
    await page.evaluate(() => getComputedStyle(document.body).overflow),
  ).not.toBe('hidden');
});

// WCAG 2.4.11, Focus Not Obscured (accessibility review, 2026-11-28): once an
// entry is selected the compare bar sticks to the foot of the screen, and Tab
// scrolled each next row to the bottom edge, behind it (on the live shelf, 15
// of the rows Tab reached at 1440, 19 at 390). /landscape's tray has the same
// guard (landscape-judged-defects.spec.ts); both use
// src/lib/useStickyFootPadding.ts: a focused control in <main> keeps the bar's
// height below it as scroll-margin-bottom. The bar's own buttons keep none:
// focusing one, by Tab or as focus comes back from the comparison, must not
// move the page (it scrolled about 400px under the first, scroll-padding
// form of this guard).
for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(`${width}px: with the compare bar shown, no row Tab reaches is behind it`, async ({page}) => {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, FELLOWSHIPS);
    await selectEntries(page, 2);
    await expect(page.locator('[data-compare-bar]')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--foot-bar-room')) || 0))
      .toBeGreaterThan(0);
    await page.locator('details[data-landscape-id]').nth(1).locator('> summary').focus();
    const hidden: string[] = [];
    let rows = 0;
    for (let press = 0; press < 60; press += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (!el.matches('details[data-landscape-id] > summary')) return null;
        const box = el.getBoundingClientRect();
        const bar = document.querySelector('[data-compare-bar]')!.getBoundingClientRect();
        return {id: el.parentElement!.getAttribute('data-landscape-id')!, under: box.bottom - bar.top};
      });
      if (!stop) continue;
      rows += 1;
      if (stop.under > 0.5) hidden.push(`${stop.id} (${Math.round(stop.under)}px under the bar)`);
    }
    expect(rows, 'Tab reached no rows').toBeGreaterThan(20);
    expect(hidden, 'a focused row behind the compare bar').toEqual([]);

    // With the bar stuck under rows that go on below it, its own button.
    await page.locator('details[data-landscape-id]').nth(30).evaluate((row) => row.scrollIntoView({block: 'center'}));
    const moved = await page.evaluate(() => {
      const button = document.querySelector<HTMLElement>('[data-compare-bar] button:not(:disabled)')!;
      const before = window.scrollY;
      button.focus();
      return {focused: document.activeElement === button, by: Math.round(Math.abs(window.scrollY - before))};
    });
    expect(moved.focused, 'the bar\'s button took focus').toBe(true);
    expect(moved.by, 'focusing the bar\'s own button scrolled the page').toBeLessThanOrEqual(1);
    // The room is on the focused control, never on the bar's own button.
    const margin = () => page.evaluate(() => parseFloat(getComputedStyle(document.activeElement as Element).scrollMarginBottom) || 0);
    expect(await margin(), 'the bar\'s own button keeps no room below it').toBe(0);
    await page.locator('details[data-landscape-id]').nth(30).locator('> summary').focus();
    expect(await margin(), 'a focused row keeps the bar\'s room below it').toBeGreaterThan(0);
  });
}

// 2026-11-11 (tools): a Tools shelf compares tools in tool words, through the
// tool page's row builder (src/lib/toolCompareRows.ts): where it runs and
// where the AI runs, what it can see and change, never a program's "Who can
// take it"; each column head carries the logo and, for a guided tool, "Our
// guide"; the tray says why a fifth cannot be added.
test('a tools shelf compares tools in tool words, with our guide in the column head', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/terminal-agents');
  await selectEntries(page, 4);
  await expect(page.getByText(/4 selected — the most columns a table can set side by side and still be read/)).toBeVisible();
  await page.getByRole('button', {name: 'Compare side by side'}).click();
  const dialog = page.locator('[role="dialog"]');
  const rowHeadings = await dialog.locator('tbody tr th').allTextContents();
  expect(rowHeadings[0]).toBe('Cost');
  expect(rowHeadings).toContain('Where it runs');
  expect(rowHeadings).not.toContain('Who can take it');
  expect(rowHeadings).not.toContain('What you get');
  await expect(dialog.locator('tbody')).not.toContainText(/\b20\d\d-\d\d-\d\d\b/);
});

// Review round 1 (2026-11-12): the dialog and a tool page's Compare tab give
// the same rows for the same tools. A guided tool's age and account come
// from its guide in both; the dialog had no "Age in its terms" row for
// ChatGPT, Claude and Gemini, which their tool pages print.
test('a tools shelf dialog prints a guided tool\'s age in its terms, as its tool page does', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/chat-assistants');
  await page.evaluate(() => {
    document.querySelectorAll('details').forEach((element) => {
      if (!element.hasAttribute('data-landscape-id')) element.open = true;
    });
  });
  for (const id of ['chatgpt', 'claude']) {
    const row = page.locator(`details[data-landscape-id="${id}"]`).first();
    await row.locator('summary').first().click();
    await row.getByRole('button', {name: /Add .* to compare/}).click();
  }
  await page.getByRole('button', {name: 'Compare side by side'}).click();
  const dialog = page.locator('[role="dialog"]');
  const age = dialog.locator('tbody tr', {has: page.locator('th', {hasText: /^Age in its terms$/})});
  await expect(age).toHaveCount(1);
  await expect(age.locator('td').first()).toContainText('13');
});
