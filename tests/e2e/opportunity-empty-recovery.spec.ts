import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// A strict set of answers can truthfully return nothing. A reader should be
// able to broaden one answer without losing the others or an integration
// parameter, and without an eligibility claim.
//
// CHANGED (discovery round, 2026-10-30): the premise is re-derived. The old
// address (money · researchers · start now · Russia) now opens the
// researchers' page, which by the union rule holds the funding their records
// leave unlabelled (PhD and research awards), so it is no longer empty; one
// more answer — no application — empties it again. The recovery is the same
// promise: counted, native links, each keeping every other answer.
const query = 'need=money&audience=researchers&status=start-now&account=no-application&region=Russia&_highlight=funding&card=legacy';

for (const engine of ['chromium', 'webkit'] as const) for (const width of [360, 1280]) {
  test(`${engine} ${width}: an empty Navigator offers counted native recovery without losing other answers`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width === 360, isMobile: width === 360});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, `opportunity-navigator?${query}#old-fragment`);
      await expect(page).toHaveURL(/\/opportunity-navigator\/for\/researchers\?/);
      expect(new URL(page.url()).searchParams.get('_highlight'), 'a foreign key rides the redirect').toBe('funding');
      const status = page.locator('[data-offer-browser] [role="status"]');
      await expect(status).toHaveText('0 offers listed');
      const recovery = page.locator('[data-opportunity-recovery]');
      await expect(recovery, 'a real zero-result route has a way to broaden one answer').toBeVisible();
      const choices = recovery.locator('[data-recovery]');
      expect(await choices.count()).toBeGreaterThan(0);
      expect(await choices.count()).toBeLessThanOrEqual(3);
      const applications = choices.filter({hasText: 'Include applications'});
      await expect(applications).toHaveCount(1);
      const href = new URL((await applications.getAttribute('href'))!, baseURL);
      expect(href.pathname).toMatch(/\/opportunity-navigator\/for\/researchers$/);
      expect(href.searchParams.get('account')).toBeNull();
      expect(href.searchParams.get('need')).toBe('money');
      expect(href.searchParams.get('status')).toBe('start-now');
      expect(href.searchParams.get('region')).toBe('Russia');
      expect(href.searchParams.get('_highlight')).toBe('funding');
      expect(href.searchParams.has('card')).toBe(false);
      const expected = Number(/([\d,]+) programs$/.exec((await applications.innerText()).trim())?.[1]?.replace(/,/g, '') ?? '-1');
      expect(expected).toBeGreaterThan(0);
      for (const link of await choices.all()) {
        const box = await link.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.x).toBeGreaterThanOrEqual(-1);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      }
      await applications.click();
      await expect(page.locator('#oppnav-account')).not.toBeChecked();
      await expect(page.locator('#oppnav-status')).toHaveValue('start-now');
      await expect(page.locator('#oppnav-region')).toHaveValue('Russia');
      await expect(page.locator('[data-narrowed]')).toBeVisible();
      await expect(status).toHaveText(expected === 1 ? '1 offer listed' : `${expected.toLocaleString('en-US')} offers listed`);
      await expect(page.locator('#navigator-results')).toBeFocused();
      expect(new URL(page.url()).searchParams.get('_highlight')).toBe('funding');
      await expect(recovery).toHaveCount(0);
      await page.goBack();
      await expect(page.locator('#oppnav-account')).toBeChecked();
      await expect(status).toHaveText('0 offers listed');
      await expect(recovery).toBeVisible();
      // Observe the actual bubble path, preventing the synthetic event only at
      // document, after any product handler. Native modified clicks stay free.
      for (const key of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
        const nativeAllowed = await applications.evaluate((anchor, modifier) => {
          let allowed = false;
          document.addEventListener('click', (event) => {
            allowed = !event.defaultPrevented;
            event.preventDefault();
          }, {once: true});
          anchor.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, button: 0, [modifier]: true}));
          return allowed;
        }, key);
        expect(nativeAllowed, `${key} leaves the complete native href available`).toBe(true);
      }
      const reset = recovery.getByRole('link', {name: 'Start over', exact: true});
      const resetUrl = new URL((await reset.getAttribute('href'))!, baseURL);
      for (const key of ['need', 'audience', 'status', 'account', 'region', 'card']) expect(resetUrl.searchParams.has(key)).toBe(false);
      expect(resetUrl.searchParams.get('_highlight')).toBe('funding');
      await reset.click();
      await expect(page.locator('#oppnav-status')).toHaveValue('any');
      await expect(page.locator('#oppnav-account')).not.toBeChecked();
      await expect(page.locator('#oppnav-region')).toHaveValue('');
      await expect(page.locator('[data-narrowed]')).toHaveCount(0);
      await expect(page.locator('#navigator-results')).toBeFocused();
      await expect(recovery).toHaveCount(0);
    } finally { await context.close(); await browser.close(); }
  });

  test(`${engine} ${width}: no-script Navigator keeps its truthful complete catalogue`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width, height: 900}, javaScriptEnabled: false, hasTouch: width === 360, isMobile: width === 360});
    try {
      const page = await context.newPage();
      // CHANGED: without a script the address cannot be read, so the landing
      // is served: its doors are plain links, and the complete list is in it.
      await page.goto(`opportunity-navigator?${query}`);
      await expect(page.locator('[data-doors] [data-door]').first()).toBeVisible();
      await expect(page.locator('[data-opportunity-recovery]')).toHaveCount(0);
      const all = page.locator('main summary').filter({hasText: 'Browse every free and low-cost program'});
      await all.click();
      await expect(page.locator('main a[href$="/docs/opportunities/fellowships-mentorships/google-summer-of-code"]').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      // A group page says its refinements need a script, and lists everything.
      await page.goto(`opportunity-navigator/for/researchers?${query}`);
      const notice = page.locator('main noscript p');
      await expect(notice).toContainText('needs JavaScript');
      await expect(notice).toBeVisible();
      await expect(page.locator('[data-opportunity-recovery]')).toHaveCount(0);
      expect(await page.locator('[data-kind-section] [data-offer]').count()).toBeGreaterThan(50);
    } finally { await context.close(); await browser.close(); }
  });
}
