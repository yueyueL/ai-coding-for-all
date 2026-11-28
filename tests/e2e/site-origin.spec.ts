import {expect, test} from '@playwright/test';

const ORIGIN = 'https://aicodingforall.org';

test('the homepage and guide publish canonical URLs on the custom domain', async ({page}) => {
  for (const route of ['/', '/docs/start-here/paths/the-full-path']) {
    await page.goto(route.slice(1));
    const canonical = `${ORIGIN}${route}`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${ORIGIN}/img/og-card.png`);
  }
});

test('the sitemap uses the custom domain root for live pages', async ({request}) => {
  const response = await request.get('sitemap.xml');
  await expect(response).toBeOK();
  const urls = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
  expect(urls.find((url) => url.origin !== ORIGIN || /^\/ai-coding-for-all(?:\/|$)/.test(url.pathname))).toBeUndefined();
  const paths = urls.map((url) => url.pathname);
  expect(paths).toEqual(expect.arrayContaining(['/', '/landscape', '/docs/start-here/paths/the-full-path']));
  expect(paths).not.toContain('/search');
  expect(paths).not.toContain('/learn');
});

test('a short address keeps the query and section of a bookmarked page', async ({page}) => {
  const suffix = '?from=bookmark#a-link-on-this-site-gave-me-a-404';
  await page.goto(`help${suffix}`);
  await expect(page).toHaveURL(`/docs/help${suffix}`);
  await expect(page.locator('#a-link-on-this-site-gave-me-a-404')).toBeVisible();
});
