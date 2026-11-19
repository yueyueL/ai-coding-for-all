import {test, expect} from '@playwright/test';

const BASE = '/ai-coding-for-all';
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const endsWith = (to: string) => new RegExp(`${escape(BASE + to)}$`);

test.describe('the short addresses a reader guesses', () => {
  // data/redirects.json, 2026-11-11: the plain word for a subject or one of
  // its tabs opens that page. /tools moved from /landscape to the chooser.
  const SHORT: Array<[from: string, to: string]> = [
    ['tools', '/docs/tools'],
    ['learn', '/learning'],
    ['opportunities', '/opportunity-navigator'],
    ['communities', '/docs/opportunities/communities'],
    ['courses', '/docs/learn/courses'],
    ['tutorials', '/docs/tutorials'],
    ['help', '/docs/help'],
    ['glossary', '/docs/start-here/glossary'],
  ];

  test(`${SHORT.length} short addresses forward to the page the header gives that word`, async ({page}) => {
    test.setTimeout(120_000);
    for (const [from, to] of SHORT) {
      await page.goto(from);
      await expect(page, `/${from}`).toHaveURL(endsWith(to));
      await expect(page.locator('main h1'), `/${from}`).toBeVisible();
    }
  });
});
