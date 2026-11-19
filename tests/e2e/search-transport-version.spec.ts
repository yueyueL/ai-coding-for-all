import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';

const TRANSPORT = /\/search-transport[^/?]*\.json(?:\?|$)/;
const INITIAL_V2 = /\/search-transport-v2[^/?]*\.json(?:\?|$)/;
const BODY_V2 = /\/search-transport-body-v2[^/?]*\.json(?:\?|$)/;

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name}: a first search uses only versioned stages and a shared data stamp`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      const requested: string[] = [];
      page.on('request', (request) => { if (/\/search-(?:transport|download)/.test(request.url())) requested.push(request.url()); });
      await gotoHydrated(page, '');
      const input = page.locator('input.navbar__search-input');
      await input.focus();
      await input.fill('explain a JavaScript error');
      await expect(page.getByRole('option').first()).toBeVisible();
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
      const stages = requested.filter((url) => TRANSPORT.test(url));
      expect(stages.map((url) => new URL(url).pathname.split('/').pop()).sort(), 'new clients do not also download legacy stages').toEqual(['search-transport-body-v2.json', 'search-transport-v2.json']);
      const manifest = requested.find((url) => new URL(url).pathname.endsWith('/search-download-sizes-v2.json'));
      expect(manifest, 'new sizes describe v2 bytes rather than the larger v1 companions').toBeTruthy();
      const stamps = [...stages, manifest!].map((url) => new URL(url).searchParams.get('transport'));
      expect(stamps.every((stamp) => /^[a-f0-9]{16}$/.test(stamp ?? ''))).toBe(true);
      expect(new Set(stamps).size).toBe(1);
      for (const url of stages) {
        const legacy = url.replace(/-v2(?=-|\.json)/, '');
        const response = await context.request.get(legacy);
        expect(response.ok(), 'old workers still have their original asset').toBe(true);
        expect((await response.json()).format).toBe(1);
      }
    } finally { await context.close(); await browser.close(); }
  });

  for (const body of [false, true]) {
    test(`${name}: corrupt ${body ? 'body' : 'initial'} data can retry a legacy payload without losing the query`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
      const page = await context.newPage();
      let attempts = 0;
      try {
        await page.route(body ? BODY_V2 : INITIAL_V2, async (route) => {
          attempts++;
          if (attempts === 1) {
            const response = await route.fetch();
            const payload = await response.json();
            // Syntactically valid JSON, but an entire row has gone missing.
            // The declared count must fail instead of silently shrinking recall.
            payload.partitions[0].index.counts[0]++;
            await route.fulfill({response, json: payload});
          } else {
            const legacy = route.request().url().replace(/-v2(?=-|\.json)/, '');
            const response = await route.fetch({url: legacy});
            expect((await response.json()).format).toBe(1);
            await route.fulfill({response});
          }
        });
        await gotoHydrated(page, '');
        const input = page.locator('input.navbar__search-input');
        await input.fill('write regression tests with AI');
        const retry = body
          ? page.getByRole('button', {name: 'Retry full text', exact: true})
          : page.locator('[data-search-error]').getByRole('button', {name: 'Try again', exact: true});
        await expect(retry).toBeVisible();
        await expect(input).toHaveValue('write regression tests with AI');
        await retry.click();
        await expect(page.getByRole('option').first()).toBeVisible();
        await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
        await expect(retry).toHaveCount(0);
        await expect(input).toHaveValue('write regression tests with AI');
        expect(attempts).toBe(2);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
