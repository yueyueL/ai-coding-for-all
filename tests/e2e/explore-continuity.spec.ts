import {test, expect, chromium, webkit, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {panelHeadings, wordIds, showWholeCard, findBox} from './explore-graph';

// Re-pinned 2026-11-11 (one stage, one selection): Find a word is a combobox
// whose list sits under the box; "More words" and a lane's "+N" carry
// keyboard focus to the first word they reveal; on a phone the open word's
// summary (name, sentence, guide, Back) stays under the navbar while the
// rest is read.

function discovery(page: Page) {
  return page.getByRole('region', {name: 'Words and areas', exact: true});
}

function panel(page: Page) {
  return discovery(page).locator('[data-discovery-panel]');
}

/** The open word's sections under the stage, "More about …". */
function more(page: Page) {
  return discovery(page).locator('[data-discovery-more]');
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name}: keyboard search reaches a matching word without traversing the previous card`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, 'explore');
      await discovery(page).locator('[data-discovery-node="entry:chatgpt"]').click();
      await expect(panel(page)).toHaveAttribute('data-discovery-panel', 'entry:chatgpt');
      const search = findBox(page);
      await search.fill('Cursor');
      await page.keyboard.press('ArrowDown');
      await expect(search, 'focus stays in the box; the option is announced').toBeFocused();
      await expect(search).toHaveAttribute('aria-activedescendant', 'discovery-option-0');
      await expect(page.locator('#discovery-option-0')).toHaveAttribute('data-discovery-result', 'entry:cursor');
      await page.keyboard.press('Enter');
      await expect(panel(page)).toHaveAttribute('data-discovery-panel', 'entry:cursor');
      await expect(discovery(page).locator('[data-discovery-center]')).toBeFocused();
      await search.fill('zzzz-no-such-discovery-937');
      await expect(page.locator('#discovery-results [data-discovery-result]')).toHaveCount(0);
      await page.keyboard.press('ArrowDown');
      await expect(search).toBeFocused();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(search).toHaveValue('');
      await expect(search).toBeFocused();
      expect(await discovery(page).locator('[data-discovery-node]').count()).toBeGreaterThan(0);
    } finally { await context.close(); await browser.close(); }
  });

  test(`${name}: keyboard discovery continues into newly revealed words and search matches`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, 'explore');
      const words = discovery(page).locator('#discovery-words [data-discovery-node]');
      const startingCount = await words.count();
      await discovery(page).getByRole('button', {name: /^More words/}).focus();
      await page.keyboard.press('Enter');
      await expect.poll(() => words.count()).toBeGreaterThan(startingCount);
      await expect(words.nth(startingCount), 'focus moves to the first new word').toBeFocused();
      const moreWord = await words.nth(startingCount).getAttribute('data-discovery-node');
      await page.keyboard.press('Enter');
      await expect(panel(page)).toHaveAttribute('data-discovery-panel', moreWord!);
      await discovery(page).getByRole('button', {name: 'Go back one discovery', exact: true}).click();
      await expect(panel(page)).toHaveAttribute('data-discovery-panel', '');
      await expect(discovery(page).getByRole('button', {name: /^Fewer words/})).toHaveAttribute('aria-expanded', 'true');
      await findBox(page).fill('agent');
      const options = page.locator('#discovery-results [data-discovery-result]');
      await expect.poll(() => options.count()).toBeGreaterThan(2);
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      const second = await options.nth(1).getAttribute('data-discovery-result');
      await page.keyboard.press('Enter');
      await expect(panel(page)).toHaveAttribute('data-discovery-panel', second!);
    } finally { await context.close(); await browser.close(); }
  });

  for (const width of [360, 390, 430]) {
    test(`${name} touch ${width}px: a long word view keeps its summary and Back in reach`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, 'explore');
        await discovery(page).locator('[data-discovery-node="entry:chatgpt"]').tap();
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', 'entry:chatgpt');
        await showWholeCard(page);
        await more(page).locator('[data-discovery-related="entry:openai-codex"]').first().tap();
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', 'entry:openai-codex');
        await showWholeCard(page);
        // Read on to the card's last section, far below its name.
        await more(page).getByRole('heading', {level: 3, name: panelHeadings('entry:openai-codex').at(-1)!, exact: true}).scrollIntoViewIfNeeded();
        const back = panel(page).getByRole('button', {name: 'Go back one discovery', exact: true});
        const guide = panel(page).locator('[data-discovery-page]');
        await expect(back, 'a reader can return without scrolling back up').toBeVisible();
        const navbarBottom = await page.locator('.navbar').evaluate((element) => element.getBoundingClientRect().bottom);
        // The summary sticks: its top sits on the navbar's foot however far
        // the reader has gone, and its controls lie within it.
        const summary = panel(page).locator('[class*="summaryHead"]');
        const stuck = await summary.evaluate((element) => ({position: getComputedStyle(element).position, top: element.getBoundingClientRect().top, bottom: element.getBoundingClientRect().bottom}));
        expect(stuck.position, 'the summary is sticky').toBe('sticky');
        expect(Math.abs(stuck.top - navbarBottom), 'and stuck under the navbar, far below its own place').toBeLessThanOrEqual(1);
        expect(await page.evaluate(() => window.scrollY), 'read far down the page').toBeGreaterThan(1500);
        for (const control of [back, guide]) {
          const box = (await control.boundingBox())!;
          expect(box.y, 'the summary stays below the fixed phone navigation').toBeGreaterThanOrEqual(navbarBottom - 1);
          expect(box.y + box.height, 'and inside the stuck summary').toBeLessThanOrEqual(stuck.bottom + 1);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          expect(box.height, 'a full phone touch target').toBeGreaterThanOrEqual(44);
          expect(await control.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
          }), 'the visible action is not covered by another overlay').toBe(true);
        }
        await back.tap();
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', 'entry:chatgpt');
        await expect(discovery(page).locator('[data-discovery-center]')).toBeFocused();
        await panel(page).getByRole('button', {name: 'Go back one discovery', exact: true}).tap();
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', '');
        await expect(discovery(page).getByRole('heading', {name: 'Start with a word you know', exact: true})).toBeFocused();
        await expect(discovery(page).locator('#discovery-words')).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      } finally { await context.close(); await browser.close(); }
    });

    test(`${name} touch ${width}px: every connection in a lane is reachable on request and the reveal survives Back`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        const topic = 'topic:ai-agents';
        await gotoHydrated(page, `explore?node=${encodeURIComponent(topic)}`);
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', topic);
        const lane = discovery(page).locator('[data-discovery-ring="1"] [data-lane]', {has: page.locator('button[aria-expanded]')}).first();
        const inLane = lane.locator('[data-discovery-node]');
        const firstBatch = await wordIds(inLane);
        expect(firstBatch.length, 'a lane shows its first five').toBe(5);
        const reveal = lane.locator('button[aria-expanded]');
        await expect(reveal).toHaveAttribute('aria-expanded', 'false');
        const hidden = Number((await reveal.innerText()).match(/\+(\d+)/)![1]);
        await reveal.tap();
        await expect(inLane, 'a reader can reveal every connection the lane holds').toHaveCount(5 + hidden);
        await expect(reveal).toHaveAttribute('aria-expanded', 'true');
        const revealed = await wordIds(inLane);
        expect(new Set(revealed).size, 'revealing more must not repeat earlier words').toBe(revealed.length);
        expect(revealed.slice(0, 5), 'revealing more preserves the order already shown').toEqual(firstBatch);
        const selected = revealed[5]!;
        await inLane.nth(5).tap();
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', selected);
        await panel(page).getByRole('button', {name: 'Go back one discovery', exact: true}).tap();
        await expect(panel(page)).toHaveAttribute('data-discovery-panel', topic);
        await expect(inLane).toHaveCount(5 + hidden);
        expect(await wordIds(inLane), 'Back returns to the same revealed words').toEqual(revealed);
        await reveal.tap();
        await expect(inLane).toHaveCount(5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
