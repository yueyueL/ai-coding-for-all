import {test, expect, chromium, webkit, type Page} from '@playwright/test';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const requireAtRepo = createRequire(resolve(process.cwd(), 'package.json'));
const {encodeSearchTransport, decodeSearchTransport} = requireAtRepo('./plugins/lib/search-transport');
const INITIAL = /\/search-transport-v2\.json(?:\?|$)/;
const BODY = /\/search-transport-body-v2\.json(?:\?|$)/;
const QUERY = 'Grades Russian schools';
const TITLE = 'Russian Artificial Intelligence Junior Contest 2026';

async function hydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 15_000});
}

// Start with this server's actual valid current body. Change one document's
// parent identity, then re-encode it through the supported wire codec. No
// cross-build fixture, invented posting, malformed count or changed query.
function incompatibleBody(payload: unknown, kind: 'url' | 'parent') {
  const parts = decodeSearchTransport(payload);
  expect(parts).toHaveLength(1);
  const document = parts[0].documents.find((entry: {u: string; t: string}) =>
    /\/ru-artificial-intelligence-junior-contest-2026$/.test(entry.u) && entry.t.includes('Russian schools'));
  expect(document, 'the current corpus contains the real eligibility passage').toBeTruthy();
  if (kind === 'url') document.u += '--incompatible-stage';
  else {
    const other = parts[0].documents.find((entry: {p: number; u: string}) =>
      entry.p !== document.p && entry.u !== document.u);
    expect(other, 'the alternate parent is an actual current page ID').toBeTruthy();
    document.p = other.p;
  }
  const changed = encodeSearchTransport(parts);
  expect(decodeSearchTransport(changed), 'the deliberately mismatched file is a valid transport').toEqual(parts);
  return changed;
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const surface of ['navbar', 'page'] as const) {
    for (const kind of ['url', 'parent'] as const) {
      test(`${name} ${surface}: mismatched body ${kind} stays partial and retries coherent stages`, async ({}, info) => {
        const browser = await engine.launch();
        const context = await browser.newContext({baseURL: String(info.project.use.baseURL),
          viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
        const page = await context.newPage();
        let initialAttempts = 0;
        let bodyAttempts = 0;
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        try {
          await page.route(INITIAL, async route => { initialAttempts++; await route.continue(); });
          await page.route(BODY, async route => {
            bodyAttempts++;
            if (bodyAttempts === 1) {
              const response = await route.fetch();
              await route.fulfill({response, json: incompatibleBody(await response.json(), kind)});
            } else await route.continue();
          });
          await hydrated(page, surface === 'navbar' ? '' : `search?q=${encodeURIComponent(QUERY)}`);
          const input = surface === 'navbar' ? page.locator('input.navbar__search-input') : page.locator('main input[type="search"]');
          if (surface === 'navbar') await input.fill(QUERY);
          const retry = page.getByRole('button', {name: surface === 'navbar' ? 'Retry full text' : 'Try full page search again', exact: true});
          await expect(retry, 'a valid but incoherent body must not be announced as complete').toBeVisible({timeout: 15_000});
          await expect(input).toHaveValue(QUERY);
          expect(bodyAttempts).toBe(1);
          expect(initialAttempts, 'available initial matches do not trigger an automatic refresh').toBe(1);
          if (surface === 'navbar') await expect(page.locator('[data-search-announcer]')).not.toContainText('Full page text searched');
          else await expect(page.locator('main [role="status"]').first()).toContainText('Full page text did not load');
          expect(await page.locator('a[href*="--incompatible-stage"]').count(), 'mismatched destinations are never exposed').toBe(0);

          await retry.tap();
          if (surface === 'navbar') {
            await expect(input).toBeFocused();
            await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched', {timeout: 15_000});
            await expect(page.getByRole('option').filter({hasText: TITLE}).first()).toBeVisible();
          } else {
            await expect(page.locator('main [role="status"]').first()).toHaveText(/\d+ pages? found/, {timeout: 15_000});
            await expect(page.locator('main article h2 a').filter({hasText: TITLE}).first()).toBeVisible();
          }
          await expect(retry).toHaveCount(0);
          await expect(input).toHaveValue(QUERY);
          expect(initialAttempts, 'Retry refreshes initial after a parent mismatch').toBe(2);
          expect(bodyAttempts).toBe(2);
          expect(errors).toEqual([]);
        } finally { await context.close(); await browser.close(); }
      });
    }
  }

  test(`${name} navbar: a failed refreshed initial remains retryable without an unhandled fallback request`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL),
      viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    const page = await context.newPage();
    let initialAttempts = 0;
    let bodyAttempts = 0;
    const errors: string[] = [];
    let releaseInitial = () => {};
    const heldInitial = new Promise<void>(resolve => { releaseInitial = resolve; });
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.route(INITIAL, async route => {
        initialAttempts++;
        if (initialAttempts === 2) {
          await heldInitial;
          await route.fulfill({status: 503, body: 'Controlled refreshed-initial interruption'});
        } else await route.continue();
      });
      await page.route(BODY, async route => {
        bodyAttempts++;
        if (bodyAttempts === 1) {
          const response = await route.fetch();
          await route.fulfill({response, json: incompatibleBody(await response.json(), 'url')});
        } else await route.continue();
      });
      await hydrated(page, '');
      const input = page.locator('input.navbar__search-input');
      await input.fill(QUERY);
      const retry = page.getByRole('button', {name: 'Retry full text', exact: true});
      await expect(retry).toBeVisible({timeout: 15_000});
      expect(initialAttempts, 'mismatch fallback reuses only already rendered safe matches').toBe(1);
      await retry.tap();
      await expect.poll(() => initialAttempts).toBe(2);
      const root = page.locator('.navbar__search').filter({has: input});
      await expect(retry, 'the old Retry is removed while this new attempt is held').toHaveCount(0);
      await expect(root).toHaveAttribute('data-search-body-pending', 'true');
      await expect(input).toBeFocused();
      await expect(input).toHaveValue(QUERY);
      const box = await input.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
      releaseInitial();
      await expect(retry, 'the new 503 has settled before accepting its recovery').toBeVisible();
      await expect(root).not.toHaveAttribute('data-search-body-pending', 'true');
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text did not load');
      await expect(input).toHaveValue(QUERY);
      expect(bodyAttempts, 'a failed initial cannot start another body request').toBe(1);
      expect(errors, 'the initial refresh failure is handled, rather than escaping a fallback await').toEqual([]);

      await retry.tap();
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched', {timeout: 15_000});
      await expect(page.getByRole('option').filter({hasText: TITLE}).first()).toBeVisible();
      await expect(retry).toHaveCount(0);
      await expect(input).toHaveValue(QUERY);
      expect(initialAttempts).toBe(3);
      expect(bodyAttempts).toBe(2);
      expect(errors).toEqual([]);
    } finally { releaseInitial(); await context.close(); await browser.close(); }
  });

  test(`${name} navbar: a coherent initial preview remains visible through a mismatched body`, async ({}, info) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL: String(info.project.use.baseURL),
      viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    const page = await context.newPage();
    let initialAttempts = 0;
    let bodyAttempts = 0;
    let releaseBody = () => {};
    const heldBody = new Promise<void>(resolve => { releaseBody = resolve; });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.route(INITIAL, async route => { initialAttempts++; await route.continue(); });
      await page.route(BODY, async route => {
        bodyAttempts++;
        if (bodyAttempts === 1) {
          const response = await route.fetch();
          const mismatched = incompatibleBody(await response.json(), 'url');
          await heldBody;
          await route.fulfill({response, json: mismatched});
        } else await route.continue();
      });
      await hydrated(page, '');
      const input = page.locator('input.navbar__search-input');
      // The separate identity control has an independently known title-stage
      // answer; the eligibility query above is left unchanged in its tests.
      await input.fill('Grok');
      const safePreview = page.getByRole('option').filter({hasText: 'Grok (assistant)'}).first();
      await expect(safePreview, 'a useful real initial result is shown before the held body').toBeVisible({timeout: 15_000});
      await expect.poll(() => bodyAttempts, 'the held full-text request has started').toBe(1);
      expect(bodyAttempts).toBe(1);
      await expect(safePreview, 'the coherent preview remains visible while full text is held').toBeVisible();
      releaseBody();
      const retry = page.getByRole('button', {name: 'Retry full text', exact: true});
      await expect(retry).toBeVisible();
      await expect(safePreview, 'failure preserves the already rendered coherent preview').toBeVisible();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('Grok');
      expect(initialAttempts).toBe(1);
      await retry.tap();
      await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched', {timeout: 15_000});
      await expect(safePreview).toBeVisible();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('Grok');
      expect(initialAttempts).toBe(2);
      expect(bodyAttempts).toBe(2);
      expect(errors).toEqual([]);
    } finally { releaseBody(); await context.close(); await browser.close(); }
  });
}
