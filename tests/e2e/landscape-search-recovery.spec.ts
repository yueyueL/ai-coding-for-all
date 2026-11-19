import {test as base, expect, type Browser, type BrowserContext} from '@playwright/test';
import {gotoHydrated} from './helpers';

const query = 'nonprofit git hosting berlin';
const basePath = 'landscape?cost=free&atlas=directory';
const chunk = /\/landscape-search-tokens\.[^/]+\.js$/;
const failureText = 'Some search data did not load. These results may miss relevant entries.';

async function successfulIds(browser: Browser, baseURL: string | undefined, width: number): Promise<string[]> {
  const context = await browser.newContext({baseURL, viewport: {width, height: 900},
    isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
  let release = () => {};
  const gate = new Promise<void>((resolve) => {release = resolve;});
  try {
    const page = await context.newPage();
    let requests = 0;
    await page.route(chunk, async (route) => {
      requests += 1;
      await gate;
      await route.continue().catch(() => {});
    });
    await gotoHydrated(page, basePath);
    const response = page.waitForResponse((value) => chunk.test(new URL(value.url()).pathname));
    await page.locator('#landscape-q').fill(query);
    await expect.poll(() => requests).toBe(1);
    // Hold the response until the reader-visible loading state exists. Its
    // transition back then follows decoding and the complete search merge.
    await expect(page.getByRole('status')).toContainText('Searching for');
    release();
    await (await response).finished();
    await expect(page.getByRole('status')).not.toContainText('Searching for');
    const ids = await page.locator('details[data-landscape-id]').evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-landscape-id')!));
    expect(ids.length, 'the successful control must exercise real search results').toBeGreaterThan(0);
    return ids;
  } finally {
    release();
    await context.close();
  }
}

for (const [name, engine] of [['Chromium', 'chromium'], ['WebKit', 'webkit']] as const) {
  const test = base.extend({browserName: [engine, {scope: 'worker'}]});
  for (const width of [360, 390, 1280]) {
    test.describe(`${name} ${width}px`, () => {
      let expected: string[];
      // A real successful search is the control for recovery, with its own
      // normal setup budget instead of consuming the recovery journey's 30s.
      test.beforeAll(async ({browser, baseURL}) => {
        expected = await test.step('successful search control', () => successfulIds(browser, baseURL, width));
      });

      test('incomplete Landscape search is explicit, usable and recoverable', async ({browser, baseURL}) => {
        // Keep the diagnostic checkpoint; the worker fixture now owns launch.
        await test.step('Use worker browser', async () => browser);
        let context: BrowserContext | undefined;
        let release = () => {};
        const retryGate = new Promise<void>((resolve) => {release = resolve;});
        try {
          context = await browser.newContext({baseURL, viewport: {width, height: 900},
            isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
          const page = await context.newPage();
          let attempts = 0;
          const failedChunks: string[] = [];
          page.on('requestfailed', (request) => {
            if (chunk.test(new URL(request.url()).pathname)) failedChunks.push(request.url());
          });
          await page.route(chunk, async (route) => {
            if (++attempts === 1) await route.abort('failed');
            else {
              await retryGate;
              await route.continue().catch(() => {});
            }
          });
          const failed = page.waitForEvent('requestfailed', (request) => chunk.test(new URL(request.url()).pathname));
          const direct = width === 1280;
          const recovery = page.locator('[data-landscape-search-recovery]');
          await test.step('first load and hydration', async () => {
            await gotoHydrated(page, direct ? `${basePath}&q=${encodeURIComponent(query)}` : basePath);
          });
          await test.step('initial failed download and recovery banner', async () => {
            if (!direct) await page.locator('#landscape-q').fill(query);
            await failed;
            expect(failedChunks).toHaveLength(1);
            expect(attempts).toBe(1);
            await expect(recovery).toBeVisible();
            await expect(recovery).toContainText(failureText);
          });
          if (!direct) {
            await test.step('query edits and clear preserve the failed state without automatic retries', async () => {
              // A missing download is not a frozen filter bar: another query and
              // a clear remain usable, without pretending the data has recovered.
              await page.locator('#landscape-q').fill('cursor');
              await expect(page).toHaveURL(/q=cursor/);
              await expect(recovery).toContainText(failureText);
              await page.locator('#landscape-q').fill('');
              await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBeNull();
              await expect(recovery).toHaveCount(0);
              await page.locator('#landscape-q').fill(query);
              await expect(recovery).toBeVisible();
              expect(attempts, 'changing a query must not trigger repeated failing downloads').toBe(1);
            });
          }
          const retry = recovery.getByRole('button', {name: 'Retry search', exact: true});
          await test.step('baseline filter state and retry geometry', async () => {
            await expect(page.locator('#landscape-cost')).toHaveValue('free');
            expect(new URL(page.url()).searchParams.get('atlas')).toBe('directory');
            await retry.scrollIntoViewIfNeeded();
            const box = await retry.boundingBox();
            expect(box!.height).toBeGreaterThanOrEqual(44);
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(width);
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          });
          await test.step('real retry, gated loading and complete successful IDs', async () => {
            const response = page.waitForResponse((value) => chunk.test(new URL(value.url()).pathname));
            if (width < 500) await retry.tap();
            else { await retry.focus(); await page.keyboard.press('Enter'); }
            await expect.poll(() => attempts).toBe(2);
            await expect(recovery.getByRole('button', {name: 'Retrying search…', exact: true})).toBeDisabled();
            release();
            await (await response).finished();
            await expect(recovery).toHaveCount(0);
            await expect.poll(async () => page.locator('details[data-landscape-id]').evaluateAll((elements) =>
              elements.map((element) => element.getAttribute('data-landscape-id')!))).toEqual(expected);
            await expect(page.locator('#landscape-q')).toHaveValue(query);
            await expect(page.locator('#landscape-cost')).toHaveValue('free');
            expect(new URL(page.url()).searchParams.get('atlas')).toBe('directory');
            expect(attempts).toBe(2);
            expect(failedChunks).toHaveLength(1);
            if (width >= 500) await expect(page.locator('#landscape-q')).toBeFocused();
          });
        } finally {
          await test.step('cleanup context and browser', async () => {
            release();
            await context?.close();
            // Fresh contexts remain isolated; the worker owns browser teardown.
          });
        }
      });
    });
  }
}
