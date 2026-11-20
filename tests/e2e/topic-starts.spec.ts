import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const width of [360, 1280]) {
  test(`a topic offers learning, research and access without losing the complete chapter (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'explore/ai-assisted-coding');
    const choices = page.getByRole('tablist', {name: 'Choose your next step'});
    await expect(choices).toBeInViewport();
    await expect(page.getByRole('tab', {name: 'Try it', exact: true})).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', {name: 'Learn', exact: true}).click();
    await expect(page).toHaveURL(/#start-learn$/);
    const learn = page.getByRole('tabpanel', {name: 'Learn', exact: true});
    await expect(learn).toBeInViewport();
    // One named start per level: the first marked row of each rung, courses
    // first and a Featured row before a suggested start. Since 2026-11-20 the
    // advanced start is Stanford CS146S, which the owner asked to be easy to
    // find; the newcomer start was GitHub Skills until Claude Code 101 became
    // Featured that day.
    const levels = learn.getByRole('listitem');
    await expect(levels).toHaveCount(3);
    for (const level of await levels.all()) await expect(level.getByRole('link')).toHaveCount(1);
    await expect(learn.getByRole('link', {name: /^Stanford CS146S/})).toBeVisible();
    await expect(learn).toContainText('Newcomer');
    await expect(learn).toContainText('Advanced');
    await page.getByRole('tab', {name: 'Research', exact: true}).click();
    const research = page.getByRole('tabpanel', {name: 'Research', exact: true});
    await research.getByRole('link', {name: 'Early-2025 AI on experienced maintainers'}).click();
    await expect(page.locator('h1')).toHaveText('Early-2025 AI on experienced maintainers');
    await expect(page.locator('[data-entry-header]')).toContainText('Randomized trial');
    await expect(page.locator('[data-entry-header]')).toContainText('Preprint — not peer-reviewed');
    await page.goBack();
    await expect(page).toHaveURL(/#start-research$/);
    await expect(page.getByRole('tab', {name: 'Research', exact: true})).toHaveAttribute('aria-selected', 'true');
    await expect(research).toBeInViewport();
    await page.reload();
    await expect(research).toBeVisible();
    await page.getByRole('tab', {name: 'Access', exact: true}).click();
    const access = page.getByRole('tabpanel', {name: 'Access', exact: true});
    await expect(access).toBeVisible();
    await expect(access.getByRole('link')).toHaveCount(3);
    await access.getByRole('link', {name: 'All access routes and eligibility'}).click();
    await expect(page.locator('h2#opportunities')).toBeInViewport();
    await expect(page.locator('#parts')).toBeVisible();
    await expect(page.locator('#learn')).toBeVisible();
    await expect(page.locator('#people')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}

test('the opening choices support keyboard activation, deep links, Back and focus', async ({page}) => {
  await gotoHydrated(page, 'explore/ai-agents');
  const first = page.getByRole('tab', {name: 'Try it', exact: true});
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', {name: 'Learn', exact: true})).toBeFocused();
  await expect(page.getByRole('tabpanel', {name: 'Learn', exact: true})).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', {name: 'Access', exact: true})).toBeFocused();
  await page.goBack();
  await expect(page.getByRole('tab', {name: 'Learn', exact: true})).toHaveAttribute('aria-selected', 'true');
  await gotoHydrated(page, 'explore/ai-evaluation#start-research');
  await expect(page.getByRole('tabpanel', {name: 'Research', exact: true})).toBeInViewport();
  await page.getByRole('tabpanel', {name: 'Research', exact: true}).getByRole('link', {name: 'Studies, benchmarks and full research lists'}).click();
  await expect(page.locator('#research-evidence')).toBeInViewport();
});

test('a shared research start still opens useful links with scripts disabled', async ({browser}) => {
  const context = await browser.newContext({baseURL: String(test.info().project.use.baseURL), javaScriptEnabled: false, viewport: {width: 360, height: 900}});
  try {
    const page = await context.newPage();
    await page.goto('explore/ai-assisted-coding#start-research');
    const research = page.getByRole('tabpanel', {name: 'Research', exact: true});
    await expect(research).toBeVisible();
    await expect(research).toBeInViewport();
    await research.getByRole('link', {name: 'Early-2025 AI on experienced maintainers'}).click();
    await expect(page.locator('h1')).toHaveText('Early-2025 AI on experienced maintainers');
    await expect(page.locator('[data-entry-header]')).toContainText('Preprint — not peer-reviewed');
  } finally { await context.close(); }
});
