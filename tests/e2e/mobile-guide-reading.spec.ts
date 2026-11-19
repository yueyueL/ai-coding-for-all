import {test, expect, chromium, webkit, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

async function fits(page: Page, selector: string): Promise<void> {
  const bounds = await page.locator(selector).evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: innerWidth, height: innerHeight};
  });
  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeLessThanOrEqual(bounds.width);
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
}

async function sectionUncovered(page: Page, selector: string): Promise<void> {
  try {
    await expect.poll(() => page.locator(selector).evaluate((heading) => {
      const box = heading.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return hit !== null && (hit === heading || heading.contains(hit));
    }), {message: 'the chosen section must not be covered by the expanded phone outline'}).toBe(true);
  } catch (error) {
    await test.info().attach('covered-section', {body: await page.screenshot(), contentType: 'image/png'});
    console.log('covered section', await page.locator(selector).evaluate((heading) => {
      const box = heading.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const outline = document.querySelector('[data-mobile-doc-outline]');
      return {heading: box.toJSON(), hit: hit?.outerHTML.slice(0, 220), outline: outline?.getBoundingClientRect().toJSON()};
    }));
    throw error;
  }
}

async function readNextFold(page: Page, width: number): Promise<void> {
  const fold = page.locator('#lower-risk-starter-configuration').locator('xpath=following-sibling::details[1]');
  const summary = fold.locator(':scope > summary');
  await summary.scrollIntoViewIfNeeded();
  const closed = (await fold.boundingBox())!.height;
  await summary.tap();
  await expect(fold).toHaveAttribute('open');
  await expect(fold.locator(':scope > :not(summary)').first()).toBeVisible();
  await expect.poll(async () => (await fold.boundingBox())!.height).toBeGreaterThan(closed);
  const box = (await fold.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  await summary.tap();
  await expect(fold).not.toHaveAttribute('open');
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430]) {
    test(`${name} touch ${width}px: choose a tool guide, then navigate a long guide without returning to the top`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, 'docs/tools');
        // CHANGED 2026-10-27 (round 2, entries-docs; SITE-REVIEW.md item 8):
        // "Pick the job" names each guide once — ten rows for the table's
        // fourteen jobs — and the reader's job is the link, each a finger's
        // 44px; the guide's name still opens the guide.
        const chooser = page.locator('[data-job-chooser]');
        await expect(chooser.locator(':scope > ul > li')).toHaveCount(10);
        const job = chooser.getByRole('link', {name: 'Ask questions, understand code, or make one tiny page', exact: true});
        await job.scrollIntoViewIfNeeded();
        expect((await job.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        const chat = chooser.locator(':scope > ul').getByRole('link', {name: 'Chat assistants', exact: true});
        await expect(chat).toBeVisible();
        await chat.scrollIntoViewIfNeeded();
        expect((await chat.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        // CHANGED 2026-11-11: each guide row ends with its guided tools, a
        // finger's 44px each; the fold that repeated the rows as a table is
        // gone, and the kinds table under "How the ways of working differ"
        // is open.
        const chatGPT = chooser.getByRole('link', {name: 'ChatGPT', exact: true});
        await expect(chatGPT).toHaveAttribute('href', /\/docs\/tools\/chat-assistants\/chatgpt$/);
        expect((await chatGPT.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(chooser.locator('details')).toHaveCount(0);
        await expect(page.locator('[data-tool-kinds] table')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await chat.tap();
        await expect(page.locator('h1')).toContainText('Chat assistants');

        // CHANGED 2026-10-26 (e2e-fix): a connected tool guide is a repository
        // page since the design-led rebuild. What stays reachable while
        // reading a long guide on a phone is its tab row (sticky under the
        // navbar), with the guide's Outline menu at its end; "Access and
        // opportunities" is the Access tab. The same promises are pinned on
        // them: reachable after scrolling, inside the screen, a choice lands
        // its target focused and clear of the sticky row.
        await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt');
        await page.locator('#good-to-know').scrollIntoViewIfNeeded();
        const bar = page.locator('[data-tool-tabs]');
        const outline = bar.locator('details');
        await fits(page, '[data-tool-tabs]');
        const top = (await bar.boundingBox())!.y;
        expect(top, 'the tab row stays below the phone navbar while reading').toBeGreaterThanOrEqual(55);
        expect(top, 'the tab row stays reachable after scrolling').toBeLessThan(130);
        await bar.locator('a[data-tool-tab="tool-access"]').tap();
        await expect(page.locator('#tool-access')).toBeVisible();
        await expect(page.locator('#tool-access')).toBeInViewport();
        await expect(page.locator('#tool-access')).toBeFocused();
        expect((await page.locator('#tool-access').boundingBox())!.y, 'chosen content clears the sticky tab row').toBeGreaterThan(100);
        // The outline lists the whole guide by tab (2026-11-11), on every
        // tab; a section in another tab opens it.
        await bar.locator('a[data-tool-tab="tool-guide"]').tap();
        await outline.locator(':scope > summary').tap();
        await fits(page, '[data-tool-tabs] details > div');
        await outline.getByRole('link', {name: 'Lower-risk starter configuration', exact: true}).tap();
        await expect(outline).not.toHaveAttribute('open');
        await expect(page.locator('#lower-risk-starter-configuration')).toBeInViewport();
        await expect(page.locator('#lower-risk-starter-configuration')).toBeFocused();
        expect((await page.locator('#lower-risk-starter-configuration').boundingBox())!.y).toBeGreaterThan(100);
        await sectionUncovered(page, '#lower-risk-starter-configuration');
        await readNextFold(page, width);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      } finally { await context.close(); await browser.close(); }
    });
  }

  for (const width of [360, 390, 430]) {
    test(`${name} ${width}px: phone guide choices and section links work without JavaScript`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: true, hasTouch: true, javaScriptEnabled: false});
      const page = await context.newPage();
      try {
        await page.goto('docs/tools');
        // Without JavaScript the guide rows, their tools and the open kinds
        // table are all in the page (2026-11-11: no fold to open).
        await expect(page.locator('[data-job-chooser]').getByRole('link', {name: 'Claude Code', exact: true})).toBeVisible();
        await expect(page.locator('[data-tool-kinds] table')).toBeVisible();
        // The tool page's tab row and Outline menu (2026-10-26; see above)
        // are links and a native <details>: without JavaScript the tabs jump
        // down the stacked panels and the menu opens natively (e2e-fix).
        await page.goto('docs/tools/chat-assistants/chatgpt');
        const bar = page.locator('[data-tool-tabs]');
        const outline = bar.locator('details');
        await bar.locator('a[data-tool-tab="tool-access"]').tap();
        await expect(page).toHaveURL(/#tool-access$/);
        await expect(page.locator('#tool-access')).toBeVisible();
        await expect(page.locator('#tool-access')).toBeInViewport();
        await outline.locator(':scope > summary').tap();
        await outline.getByRole('link', {name: 'Good to know', exact: true}).tap();
        await expect(page).toHaveURL(/#good-to-know$/);
        await expect(page.locator('#good-to-know')).toBeInViewport();
        await sectionUncovered(page, '#good-to-know');
        await outline.getByRole('link', {name: 'Lower-risk starter configuration', exact: true}).tap();
        await expect(page.locator('#lower-risk-starter-configuration')).toBeInViewport();
        await sectionUncovered(page, '#lower-risk-starter-configuration');
        await readNextFold(page, width);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
