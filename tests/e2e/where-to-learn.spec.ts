import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// CHANGED 2026-11-04: Where to learn is six open cards, each showing its
// reviewed starting points and one link to the whole category, instead of six
// closed disclosures that hid every place behind a click.
for (const width of [360, 1280]) {
  test(`Where to learn opens a canonical category and preserves its address at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'learning');
    await page.getByRole('link', {name: 'Where to learn', exact: true}).click();
    const places = page.locator('#where-to-learn');
    await expect(places).toBeVisible();
    await expect(places.locator('[data-learning-place]')).toHaveCount(6);
    await expect(places.locator('details')).toHaveCount(0);
    const academy = places.locator('[data-learning-place="product-academies"]');
    // The starting points are visible without opening anything.
    // CHANGED 2026-11-12: the entry's title since the 2026-11-11 content
    // round, which read the new name on academy.claude.com.
    await expect(academy.getByRole('link', {name: 'Claude Academy (formerly Anthropic Academy)', exact: true})).toBeVisible();
    await academy.getByRole('link', {name: /^Browse all \d+ places/}).click();
    await expect(page).toHaveURL(/\?kind=learning-platforms#lroute-learning-platforms-product-academies$/);
    const heading = page.locator('#lroute-learning-platforms-product-academies');
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    await expect(page.locator('#learning-kind')).toHaveValue('learning-platforms');
    await page.reload();
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 15_000});
    await expect(heading).toBeInViewport();
    await expect(page.locator('[data-journeys]')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`a university starting point opens its existing learning card at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'learning');
    const university = page.locator('[data-learning-place="universities"]');
    await university.getByRole('link', {name: 'MIT OpenCourseWare', exact: true}).click();
    await expect(page.locator('#learn-mit-opencourseware')).toHaveAttribute('open', '');
    await expect(page.locator('#learn-mit-opencourseware')).toBeInViewport();
    await page.keyboard.press('Escape');
    await page.goBack();
    await university.getByRole('link', {name: /^Browse all \d+ places/}).click();
    await expect(page).toHaveURL(/kind=learning-platforms&maker=university#lgrp-learning-platforms$/);
    // The URL and controls update immediately; the expensive tile board is
    // deliberately deferred so typing and category navigation stay responsive.
    await expect.poll(() => page.locator('details[data-learn-id]').count()).toBeLessThan(100);
    expect(await page.locator('details[data-learn-id]').count()).toBeGreaterThan(5);
  });
}

test('Where to learn shows its places and canonical links without JavaScript', async ({browser}) => {
  const context = await browser.newContext({javaScriptEnabled: false, viewport: {width: 360, height: 900}});
  const page = await context.newPage();
  await page.goto('learning');
  const free = page.locator('[data-learning-place="free-academies"]');
  await expect(free.getByRole('link', {name: 'freeCodeCamp', exact: true})).toBeVisible();
  const browse = free.getByRole('link', {name: /^Browse all \d+ places/});
  // A native navigation can commit its URL while the large no-script HTML is
  // still parsing. Wait for the destination document before measuring it.
  await Promise.all([
    page.waitForURL(/\?kind=learning-platforms#lroute-learning-platforms-free-academies$/, {waitUntil: 'domcontentloaded'}),
    browse.click(),
  ]);
  // Without scripting the server cannot apply ?kind=; the task link lands on
  // its kind's list in the overview.
  await expect(page.locator('#lroute-learning-platforms-free-academies')).toBeAttached();
  await expect(page.locator('#lroute-learning-platforms-free-academies ~ [data-map-fold-scope]').first()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.close();
});
