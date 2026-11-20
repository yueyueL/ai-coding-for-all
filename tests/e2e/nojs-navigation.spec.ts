import {test, expect} from '@playwright/test';

test.use({javaScriptEnabled: false});

for (const width of [360, 1280]) {
  test(`site navigation works without JavaScript at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 800});
    await page.goto('docs/tutorials/first-steps', {waitUntil: 'domcontentloaded'});

    const navigation = page.getByRole('navigation', {name: 'Site navigation without JavaScript'});
    const disclosure = navigation.locator('summary');
    await expect(disclosure).toBeVisible();
    await expect(navigation.getByRole('link', {name: 'Landscape', exact: true})).toBeHidden();
    // Native details must open by keyboard, without a JS click handler.
    await disclosure.focus();
    await page.keyboard.press('Enter');
    // The drawer's destinations (2026-11-11): the seven subjects, then its
    // shortcuts, from the same data (src/data/siteNav.ts), then the source
    // code on GitHub, as the drawer ends (2026-11-20). It listed the old bar
    // and every door of the Browse panel.
    await expect(navigation.getByRole('link')).toHaveText([
      'Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore', 'Landscape',
      'Tutorials', 'Communities', 'Learn in your language', 'Closing soon', 'What’s new', 'Help',
      'Source code on GitHub',
    ]);
    await expect(navigation.getByRole('link', {name: 'Source code on GitHub', exact: true})).toHaveAttribute('href', 'https://github.com/yueyueL/ai-coding-for-all');
    await expect(navigation.getByRole('link', {name: 'Landscape', exact: true})).toBeVisible();
    await expect(navigation.getByRole('link', {name: 'Tutorials', exact: true})).toHaveAttribute('href', /\/docs\/tutorials\/?$/);
    await expect(navigation.getByRole('link', {name: 'Communities', exact: true})).toHaveAttribute('href', /\/docs\/opportunities\/communities\/?$/);
    await expect(navigation.getByRole('link', {name: 'Learn in your language', exact: true})).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow, 'the expanded menu fits the viewport').toBe(false);

    await navigation.getByRole('link', {name: 'Start here', exact: true}).click();
    await expect(page).toHaveURL(/\/docs\/start-here\/paths\/the-full-path\/?$/);
    await expect(page.locator('main h1')).toBeVisible();
    // A second page still has a usable menu; navigation is not a homepage-only escape.
    const nextNavigation = page.getByRole('navigation', {name: 'Site navigation without JavaScript'});
    await nextNavigation.locator('summary').click();
    await nextNavigation.getByRole('link', {name: 'Learn', exact: true}).click();
    await expect(page).toHaveURL(/\/learning\/?$/);
    await expect(page.locator('main h1')).toBeVisible();
    // On a laptop the bar's seven links are plain links too.
    if (width >= 997) {
      await page.locator('.navbar__inner').getByRole('link', {name: 'Opportunities', exact: true}).click();
      await expect(page).toHaveURL(/\/opportunity-navigator\/?$/);
      await expect(page.locator('main h1')).toBeVisible();
    }
  });
}

test('scripted pages keep their normal navigation without a second menu', async ({browser}) => {
  const context = await browser.newContext({javaScriptEnabled: true});
  const page = await context.newPage();
  await page.goto('docs/tutorials/first-steps', {waitUntil: 'domcontentloaded'});
  await expect(page.getByRole('navigation', {name: 'Site navigation without JavaScript'})).toHaveCount(0);
  await context.close();
});
