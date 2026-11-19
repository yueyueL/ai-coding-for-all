import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const width of [360, 1280]) {
  test(`Codex exposes its specific course, its lab boundary and all connected resources (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'docs/tools/terminal-agents/openai-codex');
    // The tool-specific course stands beside the guided task, in "Try it
    // first" at the top of About (2026-10-26).
    const course = page.locator('[data-tool-try-first]').getByRole('link', {name: 'Get Started with Codex (OpenAI Academy)'});
    await expect(course).toBeVisible();
    await expect(course).toHaveAttribute('href', /\/docs\/learn\/courses#shelf-entry-openai-academy-get-started-with-codex$/);
    await course.click();
    const row = page.locator('#shelf-entry-openai-academy-get-started-with-codex');
    await expect(row).toBeVisible();
    await expect(row).toHaveJSProperty('open', true);
    await expect(row.locator(':scope > summary')).toBeInViewport();
    await expect(row.getByRole('link', {name: /Open /}).first()).toHaveAttribute('href', 'https://academy.openai.com/public/courses/get-started-with-codex-jkhsq');
    await page.goBack();
    const experience = page.locator('[data-tool-experience="entry:openai-codex"]');
    await experience.locator('[data-tool-tabs]').getByRole('link', {name: /^Learn/}).click();
    const learn = experience.locator('#tool-learn');
    // The guide's "Learn it" section is in this tab too (2026-11-11): the
    // record's row is found in the list.
    await expect(learn.locator('#tool-courses').getByRole('link', {name: 'Get Started with Codex (OpenAI Academy)'})).toBeVisible();
    await expect(learn).toContainText('nor which ChatGPT plan, if any, the hands-on Codex lab needs');
    await expect(learn.locator('#tool-courses').getByRole('link', {name: 'The tool landscape'})).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    // The Learn tab lists every connected item, then one door to the map
    // (2026-11-11: it counts "catalogue resources", which the map lists).
    // CHANGED 2026-11-12: eight since the content round connected another
    // resource to Codex (data/landscape.json, about: openai-codex).
    await learn.getByRole('link', {name: 'The 8 catalogue resources about Codex'}).click();
    await expect(page).toHaveURL(/\/learning\?about=openai-codex$/);
    await expect(page.locator('details[data-learn-id]')).toHaveCount(8);
  });
}

test('Copilot leads with the existing specific course and keeps targeted access separate', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/editors/github-copilot#tool-learn');
  const experience = page.locator('[data-tool-experience="entry:github-copilot"]');
  const learn = experience.locator('#tool-learn');
  await expect(learn.getByRole('link', {name: 'GitHub Copilot Fundamentals (Microsoft Learn)'})).toBeVisible();
  await expect(learn.getByRole('link', {name: 'The tool landscape'})).toHaveCount(0);
  await page.locator('[data-tool-tabs]').getByRole('link', {name: /^Access/}).click();
  await expect(experience.locator('#tool-access')).toBeVisible();
  await expect(experience.locator('#tool-access')).toContainText('degree- or diploma-granting');
  await expect(experience.locator('#tool-access')).toContainText('at least 13');
});

test('Replit distinguishes its specific course from its canonical learning platform', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/app-builders/replit');
  await expect(page.locator('[data-tool-try]')).toHaveCount(0);
  // CHANGED 2026-11-11: Start also holds the guide's own access steps, so
  // Replit has the tab; it has no guided task in it.
  await expect(page.locator('#tool-try [data-tool-first]')).toHaveCount(0);
  const course = page.locator('[data-tool-try-first]').getByRole('link', {name: 'Building Your First App with Replit (Replit on Coursera)'});
  await expect(course).toBeVisible();
  await expect(course).toHaveAttribute('href', /\/docs\/learn\/courses#shelf-entry-coursera-replit-building-your-first-app$/);
  await course.click();
  const courseRow = page.locator('#shelf-entry-coursera-replit-building-your-first-app');
  await expect(courseRow).toHaveJSProperty('open', true);
  await expect(courseRow.locator(':scope > summary')).toBeInViewport();
  await page.goBack();
  await page.locator('[data-tool-tabs]').getByRole('link', {name: /^Learn/}).click();
  const learn = page.locator('[data-tool-experience] #tool-learn');
  await expect(learn.getByRole('link', {name: 'Your first conversation with an AI'})).toHaveCount(0);
  await expect(learn.getByRole('link', {name: 'Building Your First App with Replit (Replit on Coursera)'})).toBeVisible();
  // Replit Learn is a catalogue, so its stable identity now lives with
  // platforms; it must stay discoverable beside the bounded courses.
  const platform = learn.getByRole('link', {name: 'Replit Learn', exact: true});
  await expect(platform).toBeVisible();
  await expect(platform).toHaveAttribute('href', /\/docs\/learn\/where-to-learn#shelf-entry-replit-learn$/);
  await platform.click();
  const platformRow = page.locator('#shelf-entry-replit-learn');
  await expect(platformRow).toHaveJSProperty('open', true);
  await expect(platformRow.locator(':scope > summary')).toBeInViewport();
  await expect(platformRow.getByRole('link', {name: /Open /}).first()).toHaveAttribute('href', 'https://learn.replit.com/');
});
