import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// CHANGED 2026-11-04: Where to learn is six open cards, each showing its
// reviewed starting points and one link to the whole category, instead of six
// closed disclosures that hid every place behind a click.
// CHANGED 2026-11-20: a lead card comes first, across the row: university
// classes on coding with AI, with its route's own starting points.
for (const width of [360, 1280]) {
  test(`Where to learn leads with classes on coding with AI at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'learning');
    const places = page.locator('#where-to-learn [data-learning-place]');
    const lead = places.first();
    await expect(lead).toHaveAttribute('data-learning-place', 'ai-coding-classes');
    await expect(lead.getByRole('heading', {level: 3})).toHaveText('University classes on coding with AI');
    // The route's first suggested start: Stanford CS146S (2026-11-20).
    const first = lead.getByRole('list').getByRole('link').first();
    await expect(first).toContainText('Stanford CS146S');
    await expect(lead.getByRole('list').getByRole('link')).toHaveCount(3);
    // Above the six places, and as wide as the row they sit in.
    const [leadBox, nextBox] = await Promise.all([lead.boundingBox(), places.nth(1).boundingBox()]);
    expect(leadBox!.y + leadBox!.height).toBeLessThanOrEqual(nextBox!.y + 1);
    const rowWidth = await page.locator('#where-to-learn > ul').evaluate((list) => list.getBoundingClientRect().width);
    expect(Math.abs(leadBox!.width - rowWidth)).toBeLessThanOrEqual(1);
    // Its three starting points side by side where there is room, so the
    // card adds one short row; stacked on a phone.
    const starts = await lead.getByRole('list').getByRole('link').evaluateAll((links) =>
      links.map((link) => ({x: Math.round(link.getBoundingClientRect().x), y: Math.round(link.getBoundingClientRect().y)})),
    );
    if (width > 700) {
      expect(new Set(starts.map((start) => start.y)).size, 'three across, on one line').toBe(1);
      expect(starts[0]!.x).toBeLessThan(starts[1]!.x);
      expect(starts[1]!.x).toBeLessThan(starts[2]!.x);
    } else {
      expect(starts[0]!.y).toBeLessThan(starts[1]!.y);
      expect(starts[1]!.y).toBeLessThan(starts[2]!.y);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll').toBe(true);
    await first.click();
    await expect(page.locator('#learn-stanford-modern-software-developer')).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await lead.getByRole('link', {name: /^Browse all \d+ classes/}).click();
    await expect(page).toHaveURL(/\?kind=university-class-materials#lroute-university-class-materials-ai-assisted-coding$/);
    await expect(page.locator('#lroute-university-class-materials-ai-assisted-coding')).toBeFocused();
  });


  test(`Where to learn opens a canonical category and preserves its address at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'learning');
    await page.getByRole('link', {name: 'Where to learn', exact: true}).click();
    const places = page.locator('#where-to-learn');
    await expect(places).toBeVisible();
    await expect(places.locator('[data-learning-place]')).toHaveCount(7);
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
