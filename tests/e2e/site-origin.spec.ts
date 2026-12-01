import {expect, test} from '@playwright/test';

const SITE = new URL('https://yueyuel.github.io/ai-coding-for-all/');

test('the homepage and guide publish canonical URLs under the GitHub Pages project path', async ({page, request}) => {
  for (const route of ['', 'docs/start-here/paths/the-full-path']) {
    await page.goto(route);
    const canonical = new URL(route, SITE).href;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new URL('img/og-card.png', SITE).href);
  }

  for (const [selector, attribute] of [
    ['link[rel="stylesheet"][href*="/assets/css/"]', 'href'],
    ['script[src*="/assets/js/"]', 'src'],
  ]) {
    const asset = page.locator(selector).first();
    await expect(asset).toHaveAttribute(attribute, new RegExp(`^${SITE.pathname}assets/`));
    await expect(await request.get((await asset.getAttribute(attribute))!)).toBeOK();
  }
});

test('the sitemap uses the GitHub Pages project address for live pages', async ({request}) => {
  const response = await request.get('sitemap.xml');
  await expect(response).toBeOK();
  const urls = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
  expect(urls.find((url) => !url.href.startsWith(SITE.href))).toBeUndefined();
  const paths = urls.map((url) => url.pathname.slice(SITE.pathname.length));
  expect(paths).toEqual(expect.arrayContaining(['', 'landscape', 'docs/start-here/paths/the-full-path']));
  expect(paths).not.toContain('search');
  expect(paths).not.toContain('learn');
});

test('a short address keeps the query and section of a bookmarked page', async ({page}) => {
  const suffix = '?from=bookmark#a-link-on-this-site-gave-me-a-404';
  await page.goto(`help${suffix}`);
  await expect(page).toHaveURL(`${SITE.pathname}docs/help${suffix}`);
  await expect(page.locator('#a-link-on-this-site-gave-me-a-404')).toBeVisible();
});
