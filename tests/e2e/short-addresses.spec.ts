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

test.describe('the removed Updates feed', () => {
  // data/redirects.json, 2026-11-20: the blog is gone (its lasting facts are
  // on the entries), and none of its 15 addresses may die. The list, its
  // archive, author and tag pages and the multi-topic October round-up
  // forward to What's new; a post about one thing forwards to that thing's
  // page. The old /sw and /zh-Hans copies forward as well (two samples).
  const OLD: Array<[from: string, to: string]> = [
    ['updates', '/new'],
    ['updates/archive', '/new'],
    ['updates/authors', '/new'],
    ['updates/tags', '/new'],
    ...['free-tier', 'models', 'releases', 'students', 'tools'].map((tag): [string, string] => [`updates/tags/${tag}`, '/new']),
    ['updates/2026/10/17/free-ai-coding-october', '/new'],
    ['updates/2024/12/18/github-copilot-free-tier', '/docs/tools/editors/github-copilot'],
    ['updates/2025/05/22/claude-code-generally-available', '/docs/tools/terminal-agents/claude-code'],
    ['updates/2026/07/19/free-ai-coding-mid-2026-check-in', '/docs/handbook/practice/what-ai-coding-costs'],
    ['updates/2026/07/24/two-access-changes-github-models-amazon-q', '/docs/opportunities/model-apis'],
    ['updates/2026/08/04/digiskills-batch-05-chatgpt-prices', '/docs/learn/courses/career-and-regional/digiskills-pk'],
    ['sw/updates', '/new'],
    ['zh-Hans/updates/2025/05/22/claude-code-generally-available', '/docs/tools/terminal-agents/claude-code'],
  ];

  test(`${OLD.length} of its addresses forward to a live page`, async ({page}) => {
    test.setTimeout(240_000);
    for (const [from, to] of OLD) {
      await page.goto(from);
      await expect(page, `/${from}`).toHaveURL(endsWith(to));
      await expect(page.locator('h1').first(), `/${from}`).toBeVisible();
    }
  });

  test('no page links to it any more: the header, the footer and the homepage name no /updates address', async ({page}) => {
    await page.goto('');
    await expect(page.locator('a[href*="/updates"]')).toHaveCount(0);
    await expect(page.locator('footer')).not.toContainText('RSS feed');
  });
});
