import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Wherever the pointer rests, the page follows the wheel (2026-11-19).
//
// Three panels that stay beside the page's main column took the wheel and
// kept it (`overflow-y: auto` with `overscroll-behavior: contain`):
//   - a tool guide's right column ("Try it first", "Beside <tool>", "About");
//   - the Subject column on People;
//   - the detail card on Explore.
// With the pointer over one of them the page moved a notch or not at all:
// Chrome kept the wheel even where the panel had nothing to scroll, Safari
// wherever it had. A person meets this at once (after choosing a subject on
// People the pointer is on that column), and no test did: tests scroll by
// script, or with the pointer over the article.
//
// The tool guide's column no longer scrolls inside itself at all: it stays in
// view only while the window can hold it whole (DocItem/Content marks it
// `data-fits`), and a taller one scrolls away with the page. At 1280×800 its
// last block used to sit under an orphan "About" heading on 15 of the 61
// guides. The People column and the Explore card still scroll inside
// themselves where they are longer than their place, and at their end the
// wheel goes on to the page.

const TALL = 'docs/tools/chatgpt'; // the tallest right column: three blocks
const SHORT = 'docs/tools/aider'; // a column a laptop window holds
const HELD = 'docs/tools/terminal-agents/goose'; // a short column beside a long guide

/** Turn the wheel the way a person does: a burst, a pause when the page does
 * not seem to move, and another burst. A browser keeps one burst on the
 * scroller it started in. */
async function wheel(page: Page, bursts = 3): Promise<void> {
  for (let burst = 0; burst < bursts; burst += 1) {
    for (let tick = 0; tick < 8; tick += 1) await page.mouse.wheel(0, 120);
    await page.waitForTimeout(700);
  }
}

const pageScroll = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

for (const engine of ['chromium', 'webkit'] as const) {
  const wheelTest = test.extend({browserName: [engine, {scope: 'worker'}]});

  for (const [name, route] of [['a column taller than the window', TALL], ['a column the window holds', SHORT]] as const) {
    wheelTest(`${engine}: a tool guide follows the wheel with the pointer over ${name}`, async ({page}) => {
      await page.setViewportSize({width: 1280, height: 800});
      await gotoHydrated(page, route);
      const side = page.locator('[data-tool-side]');
      await expect(side).toBeVisible();
      expect(await side.evaluate((el) => el.scrollHeight - el.clientHeight), 'the column has nothing to scroll inside itself').toBeLessThanOrEqual(1);
      // Bring the column's top a little under the bars and rest the pointer on it.
      const top = await side.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      await page.evaluate((y) => window.scrollTo(0, y), Math.max(0, top - 200));
      const box = (await side.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + 60);
      const before = await pageScroll(page);
      const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight - window.scrollY);
      await wheel(page, 1);
      await expect.poll(() => pageScroll(page), {message: 'the page follows the wheel'}).toBeGreaterThanOrEqual(before + Math.min(900, room - 2));
    });
  }

  wheelTest(`${engine}: a tool guide's column stays in view where the window holds it, and scrolls away whole where it does not`, async ({page}) => {
    await page.setViewportSize({width: 1280, height: 800});
    const side = page.locator('[data-tool-side]');

    // A column the window holds, beside a guide much longer than it: held
    // under the header and the tab row while the guide scrolls, from where
    // the column would have left the screen to where the guide ends.
    await gotoHydrated(page, HELD);
    await expect(side).toHaveAttribute('data-fits', '');
    const place = await side.evaluate((el) => {
      const own = el.getBoundingClientRect();
      const row = el.parentElement!.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(el).top);
      return {top, from: own.top + window.scrollY - top, to: row.bottom + window.scrollY - own.height - top};
    });
    expect(place.to - place.from, 'the guide runs well past its column').toBeGreaterThan(600);
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((place.from + place.to) / 2));
    await expect.poll(async () => Math.abs((await side.boundingBox())!.y - place.top), {message: 'held where its `top` says'}).toBeLessThanOrEqual(1);
    await expect(side).toBeInViewport({ratio: 1});

    // A column taller than the same window: not held, and its last block is
    // reached by scrolling the page.
    await gotoHydrated(page, TALL);
    await expect(side).not.toHaveAttribute('data-fits', '');
    // It leaves with the page: scrolled 300px past the column's top, that top
    // is 300px above the screen (a held column would sit under the header).
    const top = await side.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    await page.evaluate((y) => window.scrollTo(0, y), top + 300);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - (top + 300)), 'the guide is long enough to scroll that far').toBeLessThanOrEqual(1);
    await expect.poll(async () => Math.abs((await side.boundingBox())!.y + 300), {message: 'the column went with the page'}).toBeLessThanOrEqual(1);
    const about = page.locator('[data-tool-about]');
    await about.scrollIntoViewIfNeeded();
    await expect(about).toBeInViewport({ratio: 1});
    await expect(about.getByRole('heading', {name: 'About'})).toBeVisible();
    await expect(about.locator('a').first()).toBeVisible();
  });

  wheelTest(`${engine}: People follows the wheel with the pointer on the Subject column`, async ({page}) => {
    await page.setViewportSize({width: 1280, height: 800});
    await gotoHydrated(page, 'people');
    const subjects = page.locator('[data-rail-subjects]');
    await expect(subjects).toBeVisible();
    const box = (await subjects.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 120);
    // The column scrolls its own filters first; then the list goes on.
    await wheel(page);
    await expect.poll(() => pageScroll(page), {message: 'after the column\'s own end, the page follows'}).toBeGreaterThan(300);

    // A window that holds the whole column: nothing to scroll inside it, so
    // the page follows from the first notch.
    await page.setViewportSize({width: 1280, height: 1750});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(box.x + box.width / 2, box.y + 120);
    await wheel(page, 1);
    await expect.poll(() => pageScroll(page)).toBeGreaterThan(700);
  });

  wheelTest(`${engine}: Explore follows the wheel with the pointer on the detail card`, async ({page}) => {
    await page.setViewportSize({width: 1280, height: 800});
    // A short card (nothing to scroll inside it), then a long one.
    for (const [node, least] of [['term:vibe-coding', 700], ['entry:chatgpt', 300]] as const) {
      await gotoHydrated(page, `explore?node=${encodeURIComponent(node)}`);
      const card = page.locator('#discovery-detail');
      await expect(card).toBeVisible();
      const box = (await card.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + Math.min(300, box.height / 2));
      await wheel(page, node === 'term:vibe-coding' ? 1 : 3);
      await expect.poll(() => pageScroll(page), {message: `${node}: the page follows the wheel`}).toBeGreaterThan(least);
    }
  });
}
