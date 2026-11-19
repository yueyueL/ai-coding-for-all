import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {node, bucketOf, laneShown, explorer, panel, word, panelStatus, detailChunk, expectOpen} from './explore-graph';

/**
 * How a word's panel arrives in /explore:
 *
 *   - in a browser without URLSearchParams.size (Chrome before 113, Safari
 *     before 17, so every iPhone on iOS 16) a word still opens its panel;
 *   - while the word's details are on their way, or could not load, the word
 *     is already the selection: it alone sits in the middle of the cloud, the
 *     panel's one status line says what is happening where the reader is, and
 *     the page does not jump to its top. A failure offers Try again, focused;
 *   - that status line is what a screen reader hears, not the whole panel;
 *   - a panel that opens after browser Back or Forward, or after Try again,
 *     puts focus on its word in the middle (2026-11-11; the card describes
 *     it), so the next Tab does not start from the top of the page.
 *
 * Slow and failed connections are made with page.route on the one chunk that
 * carries the word's details (explore-graph.ts detailChunk).
 */

const CHATGPT = 'entry:chatgpt';
const open = (id: string) => `explore?node=${encodeURIComponent(id)}`;
const heading = (page: Page, id: string) => panel(page).getByRole('heading', {level: 2, name: node(id).label, exact: true});
/** The chosen word in the middle of the words, which takes focus when it opens. */
const chosen = (page: Page, id: string) => explorer(page).locator(`#discovery-words [data-discovery-center][data-discovery-node="${id}"]`);
const ringWord = (page: Page, id: string) => explorer(page).locator(`#discovery-words [data-discovery-ring="1"] [data-discovery-node="${id}"]`);
const centre = (page: Page) => explorer(page).locator('#discovery-words [data-discovery-ring="0"] [data-discovery-node]');
const retry = (page: Page) => panel(page).getByRole('button', {name: 'Try again', exact: true});

/** A word on show in ChatGPT's lanes whose details are in another chunk than ChatGPT's own. */
const ELSEWHERE = laneShown(CHATGPT).find((id) => bucketOf[id] !== bucketOf[CHATGPT])!;
if (!ELSEWHERE) throw new Error('ChatGPT needs a lane word whose details load from another chunk.');

/** Hold a node's details until the returned function is called. */
async function holdDetails(page: Page, id: string): Promise<() => void> {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(detailChunk(id), async (route) => {
    await held;
    await route.continue();
  });
  return release;
}

test('a word opens its panel in a browser without URLSearchParams.size', async ({page}) => {
  await page.addInitScript(() => Reflect.deleteProperty(URLSearchParams.prototype, 'size'));
  await gotoHydrated(page, 'explore');
  expect(await page.evaluate(() => 'size' in URLSearchParams.prototype), 'this browser is one without the size getter').toBe(false);
  await word(page, CHATGPT).click();
  await expectOpen(page, CHATGPT);
  const connection = panel(page).locator('[data-discovery-related]').first();
  const id = (await connection.getAttribute('data-discovery-related'))!;
  await connection.click();
  await expectOpen(page, id);
  await explorer(page).getByRole('navigation', {name: 'Your discovery trail'}).getByRole('button', {name: 'All words', exact: true}).click();
  await expect(panel(page)).toHaveAttribute('data-discovery-panel', '');
  await expect.poll(() => new URL(page.url()).search, {message: 'the opening words leave no empty query behind'}).toBe('');
});

for (const width of [390, 1280]) {
  test(`${width}px: while a word's details arrive, it is already in the middle, its status is in view and the page stays where it was`, async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, viewport: {width, height: 844}, reducedMotion: 'reduce', ...(width < 760 ? {isMobile: true, hasTouch: true} : {})});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, open(CHATGPT));
      await expectOpen(page, CHATGPT);
      const release = await holdDetails(page, ELSEWHERE);
      // Down in the cloud, where a reader picks the next word (on a phone,
      // far below the panel).
      await page.evaluate(() => scrollBy(0, 200));
      const target = ringWord(page, ELSEWHERE);
      await target.scrollIntoViewIfNeeded();
      if (width < 760) await target.tap();
      else await target.click();
      const status = panelStatus(page);
      await expect(status).toHaveText(`Opening ${node(ELSEWHERE).label}…`);
      await expect(status, 'the status is where the reader is').toBeInViewport();
      expect(await page.evaluate(() => scrollY), 'the page does not jump to its top').toBeGreaterThan(0);
      // Already the selection: the word picked, alone in the middle, and not the opening words.
      await expect(centre(page)).toHaveAttribute('data-discovery-node', ELSEWHERE);
      await expect(explorer(page).getByRole('tablist', {name: 'Kinds of word'})).toHaveCount(0);
      // One status line speaks; the panel is not read out whole on every pick.
      await expect(panel(page)).not.toHaveAttribute('aria-live');
      release();
      await expectOpen(page, ELSEWHERE);
      await expect(status, 'the status line is empty once the panel is open').toHaveText('');
      await expect(chosen(page, ELSEWHERE)).toBeFocused();
      await expect(heading(page, ELSEWHERE)).toBeInViewport();
    } finally {
      await context.close();
    }
  });
}

test('a word whose details cannot load says so in view, with focus on Try again, and Try again opens it', async ({page}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await gotoHydrated(page, open(CHATGPT));
  await expectOpen(page, CHATGPT);
  let fail = true;
  await page.route(detailChunk(ELSEWHERE), (route) => (fail ? route.abort() : route.continue()));
  await ringWord(page, ELSEWHERE).click();
  await expect(panelStatus(page)).toContainText(`Could not load ${node(ELSEWHERE).label}.`);
  await expect(retry(page)).toBeInViewport();
  await expect(retry(page), 'a keyboard reader can try again at once').toBeFocused();
  await expect(centre(page)).toHaveAttribute('data-discovery-node', ELSEWHERE);
  fail = false;
  await page.keyboard.press('Enter');
  await expectOpen(page, ELSEWHERE);
  await expect(chosen(page, ELSEWHERE), 'the word takes focus from the Try again it replaces').toBeFocused();
});

test('a shared link whose details cannot load offers Try again, and the panel takes focus when it opens', async ({page}) => {
  let fail = true;
  await page.route(detailChunk(ELSEWHERE), (route) => (fail ? route.abort() : route.continue()));
  await gotoHydrated(page, open(ELSEWHERE));
  await expect(panelStatus(page)).toContainText(`Could not load ${node(ELSEWHERE).label}.`);
  await expect(retry(page)).toBeFocused();
  fail = false;
  await page.keyboard.press('Enter');
  await expectOpen(page, ELSEWHERE);
  await expect(chosen(page, ELSEWHERE)).toBeFocused();
});

test('browser Back and Forward put focus on the word, or the words, they bring back', async ({page}) => {
  await gotoHydrated(page, 'explore');
  await word(page, CHATGPT).click();
  await expectOpen(page, CHATGPT);
  const connection = panel(page).locator('[data-discovery-related]').first();
  const other = (await connection.getAttribute('data-discovery-related'))!;
  await connection.click();
  await expectOpen(page, other);
  await page.goBack();
  await expectOpen(page, CHATGPT);
  await expect(chosen(page, CHATGPT), 'Back leaves focus on the word, not at the top of the page').toBeFocused();
  await page.goForward();
  await expectOpen(page, other);
  await expect(chosen(page, other)).toBeFocused();
  await page.goBack();
  await expectOpen(page, CHATGPT);
  await page.goBack();
  await expect(panel(page)).toHaveAttribute('data-discovery-panel', '');
  await expect(explorer(page).getByRole('heading', {name: 'Start with a word you know', exact: true})).toBeFocused();
});

/**
 * Round 3 refinement (critique fix 3): a page that names a word opens in one
 * place, whatever brought the reader. Beside the words (1024px and up) the
 * page's top, its head whole; on a phone the section's top just under the
 * navbar. Until then a homepage word landed 82px down at 1440 with the h1
 * cut by the navbar, and a phone at 0, 163 or 240 by route.
 */
for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`${width}px: a word arrives in one place by a full load, by #discovery and from a homepage word`, async ({browser, baseURL}) => {
    const phone = width < 760;
    const context = await browser.newContext({baseURL, viewport: {width, height}, reducedMotion: 'reduce', ...(phone ? {isMobile: true, hasTouch: true} : {})});
    try {
      const page = await context.newPage();
      const place = async () => {
        await expect(heading(page, 'entry:chatgpt')).toBeVisible();
        await page.waitForTimeout(150);
        return page.evaluate(() => {
          const navbar = document.querySelector('.navbar')!.getBoundingClientRect().bottom;
          const h1 = document.querySelector('main h1')!.getBoundingClientRect();
          return {y: Math.round(scrollY), discovery: Math.round(document.querySelector('#discovery')!.getBoundingClientRect().top - navbar), cut: h1.top < navbar - 1 && h1.bottom > navbar + 1};
        });
      };
      const places = [];
      await gotoHydrated(page, open(CHATGPT));
      places.push(await place());
      // A new document each time (a goto that changes only the hash would
      // be a jump inside the page, checked below).
      await page.goto('about:blank');
      await gotoHydrated(page, `${open(CHATGPT)}#discovery`);
      places.push(await place());
      await gotoHydrated(page, '');
      const word = page.locator('a[href*="/explore?node=entry%3Achatgpt"]').first();
      await word.scrollIntoViewIfNeeded();
      if (phone) await word.tap();
      else await word.click();
      await expectOpen(page, CHATGPT);
      places.push(await place());
      for (const where of places) expect(where.cut, 'the navbar never cuts the h1').toBe(false);
      expect(new Set(places.map((where) => where.y)).size, `one place: ${JSON.stringify(places)}`).toBe(1);
      if (phone) expect(places[0]!.discovery, 'the section just under the navbar').toBeLessThanOrEqual(24);
      else expect(places[0]!.y, 'the page\'s top, its head whole').toBe(0);
      await expect(chosen(page, CHATGPT), 'and the word takes focus, as if picked here').toBeFocused();
      // A jump to #discovery inside the page (the address bar, a plain
      // anchor), from far down it, lands in the same place.
      await page.evaluate(() => {
        history.replaceState(history.state, '', `${location.pathname}${location.search}`);
        scrollTo(0, document.documentElement.scrollHeight);
      });
      await page.evaluate(() => { location.hash = 'discovery'; });
      await expect.poll(() => page.evaluate(() => Math.round(scrollY)), {message: 'the same place after a jump inside the page'}).toBe(places[0]!.y);
    } finally {
      await context.close();
    }
  });
}

/**
 * Round 4 (BA2): a homepage word on a slow phone drew the opening words, then
 * the word's view with "Opening GitHub Copilot…", then its card, which pushed
 * the words and the field of areas off the screen: two shifts, 0.485 and
 * 0.505, at 390px with 4× CPU. The page now opens on the word's view (a page
 * opened in the browser is ready from its first render) and holds the room
 * the card will take while its details are on the way.
 */
test('390px with 4× CPU: a homepage word arrives without moving what is on screen', async ({browser, baseURL, browserName}) => {
  test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium DevTools call');
  const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  try {
    const page = await context.newPage();
    await gotoHydrated(page, '');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    const homepageWord = page.locator('main a[href*="node=entry%3Agithub-copilot"]').first();
    await homepageWord.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const shifts: number[] = [];
      (window as unknown as {__shifts: number[]}).__shifts = shifts;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as {value: number; hadRecentInput: boolean}[]) if (!entry.hadRecentInput) shifts.push(entry.value);
      }).observe({type: 'layout-shift'});
    });
    await homepageWord.tap();
    await expectOpen(page, 'entry:github-copilot');
    await page.waitForTimeout(1000);
    const shifts = await page.evaluate(() => (window as unknown as {__shifts: number[]}).__shifts);
    expect(shifts.reduce((sum, value) => sum + value, 0), `layout shifts ${JSON.stringify(shifts)}`).toBeLessThan(0.1);
  } finally {
    await context.close();
  }
});
