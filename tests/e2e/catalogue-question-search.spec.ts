import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const width of [390, 1280]) {
  test(`a question corroborated by a directory name surfaces its offer at ${width}px`, async ({page}) => {
    test.setTimeout(45_000);
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, `search?q=${encodeURIComponent('credits for nonprofit AI projects')}`);
    await expect(page.locator('main [role="status"]').first()).toHaveText(/\d+ pages? found/, {timeout: 20_000});
    const first = page.locator('main article h2 a').first();
    await expect(first).toHaveText('AWS Nonprofit Credit Program');
    await first.click();
    await expect(page).toHaveURL(url => url.pathname.endsWith('/landscape') && url.searchParams.get('q') === 'AWS Nonprofit Credit Program' && url.hash === '#landscape-entry-aws-nonprofit-credit-program');
    // The app's hydration stamp survives client routing. Wait for this heavy
    // destination's URL state and deferred filtering, rather than treating
    // its complete, initially folded catalogue as a settled search result.
    await expect(page.locator('#landscape-q')).toHaveValue('AWS Nonprofit Credit Program', {timeout: 20_000});
    await expect(page.locator('main [role="status"]').first()).not.toHaveText(/^Searching/, {timeout: 15_000});
    await expect(page.locator('#landscape-entry-aws-nonprofit-credit-program')).toBeVisible();
    await expect(page.locator('#landscape-entry-aws-nonprofit-credit-program')).toHaveAttribute('open', '');
    await expect(page.locator('#landscape-entry-aws-nonprofit-credit-program')).toBeInViewport();
  });
}
