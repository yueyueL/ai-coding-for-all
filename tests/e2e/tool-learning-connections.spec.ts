import fs from 'node:fs';
import path from 'node:path';
import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The guide and the filtered map must agree with every connection in the
// learning index, including new ones added by catalogue maintenance.
const index = JSON.parse(fs.readFileSync(
  path.join(process.cwd(), '.docusaurus', 'materials-index', 'default', 'learning-index.json'),
  'utf8',
)) as {items: Array<{id: string; aboutRows?: Array<{id: string}>}>};
const codexIds = index.items
  .filter((item) => item.aboutRows?.some((row) => row.id === 'openai-codex'))
  .map((item) => item.id)
  .sort();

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
    expect(codexIds).toContain('openai-harness-aware-plugin-evals');
    await learn.getByRole('link', {name: `The ${codexIds.length} catalogue resources about Codex`}).click();
    await expect(page).toHaveURL(/\/learning\?about=openai-codex$/);
    const tiles = page.locator('details[data-learn-id]');
    await expect(tiles).toHaveCount(codexIds.length);
    expect(await tiles.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-learn-id')).sort())).toEqual(codexIds);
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
  // CHANGED 2026-11-28: learn.replit.com and its lessons return 404, so the
  // replit-learn row is "check" with a dated note and no longer about Replit
  // (maintenance/requests/2026-11-28-*). Replit's Learn tab must not send a
  // reader to it; the row itself stays on Where to learn with that note.
  await expect(learn.getByRole('link', {name: 'Replit Learn', exact: true})).toHaveCount(0);
  await gotoHydrated(page, 'docs/learn/where-to-learn#shelf-entry-replit-learn');
  await expect(page.locator('#shelf-entry-replit-learn')).toHaveCount(1);
});
