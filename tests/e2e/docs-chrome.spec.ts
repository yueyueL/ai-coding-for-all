import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The chrome every docs page shares: what a heading says to a screen reader,
// and the "Ask an AI about this page" control beside the title. Both were
// found on a reader walk on 2026-10-16 (Chromium's accessibility tree and real
// key presses); both live in src/theme and src/components, so a swizzle
// deleted to "reduce customization" brings each one back silently.

const DOC = 'docs/tools';

type HeadingInfo = {id: string; level: number; text: string};

/** The article's anchored headings, with their visible words. */
async function anchoredHeadings(page: Page): Promise<HeadingInfo[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('article .markdown :is(h2, h3, h4, h5, h6)[id]')].map(
      (heading) => ({
        id: heading.id,
        level: Number(heading.tagName.slice(1)),
        text: (heading.textContent ?? '').replace(/​/g, '').trim(),
      }),
    ),
  );
}

test.describe('a heading says its own name, and its section link stays reachable', () => {
  // Upstream @theme/Heading put a zero-width link INSIDE every h2–h6, named
  // "Direct link to …": a screen reader jumping by heading heard "Short
  // answer Direct link to Short answer", and each heading was a Tab stop that
  // showed nothing until focused. src/theme/Heading hides that link from both.

  test('every heading is named by its words alone', async ({page}) => {
    await gotoHydrated(page, DOC);
    const headings = await anchoredHeadings(page);
    expect(headings.length, 'the page has anchored sections').toBeGreaterThan(3);
    for (const heading of headings) {
      await expect(
        page.getByRole('heading', {level: heading.level, name: heading.text, exact: true}),
        `"${heading.text}" is announced with something after its own words`,
      ).toHaveCount(1);
    }
    const tree = await page.locator('article').ariaSnapshot();
    expect(tree, 'no heading link is read out').not.toContain('Direct link');
  });

  test('Tab never stops on a heading permalink', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, DOC);
    // Start inside the article, then walk past several sections.
    await page.locator('article .markdown h2').first().scrollIntoViewIfNeeded();
    await page.locator('article header h1').evaluate((h1) => {
      h1.setAttribute('tabindex', '-1');
      (h1 as HTMLElement).focus();
    });
    const stops: string[] = [];
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab');
      stops.push(
        await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          return el?.classList.contains('hash-link')
            ? `hash-link ${el.getAttribute('href')}`
            : (el?.tagName ?? 'NONE');
        }),
      );
    }
    expect(stops.filter((stop) => stop.startsWith('hash-link'))).toEqual([]);
  });

  test('"On this page" links every section by its name, and the "#" still shows for a pointer', async ({
    page,
  }) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, DOC);
    const headings = (await anchoredHeadings(page)).filter((heading) => heading.level <= 3);
    const toc = page.locator('.theme-doc-toc-desktop');
    for (const heading of headings) {
      await expect(
        toc.getByRole('link', {name: heading.text, exact: true}),
        `no keyboard route to the #${heading.id} section link`,
      ).toHaveAttribute('href', `#${heading.id}`);
    }
    // A pointer reader keeps the "#": it appears on hover, and it is a real
    // link to the section.
    const first = headings[0]!;
    const hash = page.locator(`article [id="${first.id}"] > a.hash-link`);
    await expect(hash).toHaveAttribute('href', `#${first.id}`);
    await page.locator(`article [id="${first.id}"]`).hover();
    await expect.poll(() => hash.evaluate((a) => getComputedStyle(a).opacity)).toBe('1');
  });
});

test.describe('"Ask an AI about this page" is named for what it does', () => {
  // The control beside every title was "Copy page", and its two chat links
  // came second and third behind that developer label.

  for (const width of [1440, 390]) {
    test(`it is visible and named at ${width}px, with a prompt before the chats`, async ({page}) => {
      await page.setViewportSize({width, height: width > 500 ? 900 : 844});
      await gotoHydrated(page, DOC);
      const control = page.locator('article details.copy-page-actions > summary');
      await expect(control).toBeVisible();
      await expect(control).toHaveAccessibleName('Ask an AI about this page');
      // CHANGED 2026-10-25: a phone used to give the control a row of its
      // own and spell out "about this page"; it now shares the row with "On
      // this page" (DOC-1), so it draws "Ask an AI" at every width and the
      // full phrase stays its accessible name (asserted above).
      // textContent includes the hidden words, so assert they are clipped.
      await expect(control).toHaveText(/^\s*Ask an AI/);
      const more = control.locator('span > span');
      await expect(more).toHaveText(' about this page');
      await expect(more).toHaveCSS('position', 'absolute');
      expect((await more.boundingBox())?.width ?? 0, '"about this page" is not drawn').toBeLessThanOrEqual(1);
      await control.click();
      const menu = page.locator('article details.copy-page-actions [role="group"]');
      const items = menu.locator(':scope > a, :scope > button');
      await expect(items.nth(0)).toContainText('Copy a prompt with this page');
      await expect(items.nth(1)).toContainText('Open Claude');
      await expect(items.nth(2)).toContainText('Open ChatGPT');
      await expect(items.nth(3)).toContainText('Copy the page text');
      await expect(items.nth(1)).toHaveAttribute('href', 'https://claude.ai/new');
    });
  }

  test('the question asks for answers in the browser\'s language', async ({browser}) => {
    const context = await browser.newContext({locale: 'es-CO'});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, DOC);
      await page.locator('article details.copy-page-actions > summary').click();
      const copy = page.getByRole('button', {name: /Copy a prompt with this page/});
      await expect(copy).toContainText('asks for answers in Spanish');
      // Deny clipboard access to inspect the same prompt in its usable fallback.
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {configurable: true, value: undefined}));
      await copy.click();
      const prompt = page.getByRole('textbox', {name: 'Text to copy manually'});
      await expect(prompt).toHaveValue(/Please answer in Spanish \(español\)/);
      await expect(prompt).toHaveValue(/keep any code and error messages exactly as they are/);
    } finally {
      await context.close();
    }
  });
});

// Round 4: an open map tile (MapTile's open cell, z-index 40) painted over the
// sticky "On this page / Ask an AI" row on phones, so the controls that lead
// out of a card could not be reached while it was open: at 390, after the
// Language Navigator's Japanese pick lands on the open JMOOC card, every
// point across the row hit the card. The row stands above an open tile.
//
// CHANGED 2026-11-12: on a phone an open shelf entry is now the Landscape
// round's sheet (MobileMapSheet), in the top layer with a backdrop over the
// whole page and its own Close: modal by design, so nothing behind it is
// meant to be pressed while it is open, the row included. What this protects
// now: the arrival opens the sheet, Escape closes it, and the docked row is
// then whole under every point across it.
test('the sticky page controls are whole once the phone sheet over a shelf entry closes', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'docs/learn/where-to-learn#shelf-entry-jmooc');
  const sheetOpen = () => page.evaluate(() => document.documentElement.hasAttribute('data-map-sheet-open'));
  await expect.poll(sheetOpen, 'the arrival opens the entry as the phone sheet').toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(sheetOpen, 'Escape closes it').toBe(false);
  await page.mouse.wheel(0, 500);
  const bar = page.locator('[data-doc-page-controls]');
  await expect.poll(async () => (await bar.boundingBox())?.y ?? -1, 'the row docks under the navbar').toBeLessThan(80);
  const hits = await bar.evaluate((row) => {
    const box = row.getBoundingClientRect();
    const points: boolean[] = [];
    for (let i = 0; i <= 8; i++) {
      const x = box.left + 6 + ((box.width - 12) * i) / 8;
      points.push(row.contains(document.elementFromPoint(x, box.top + box.height / 2)));
    }
    return points;
  });
  expect(hits, 'every point across the row hits the row, not the card').toEqual(hits.map(() => true));
});
