import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// A strict free/low-cost, recorded-audience filter can legitimately return
// zero even when the complete funding shelf has relevant research awards.
// The escape route must name its broader scope, not turn unknown metadata
// into an eligibility or price claim.
// CHANGED (discovery round, 2026-10-30): one more answer (no application)
// keeps the view empty, now that the researchers' page holds the funding
// their records leave unlabelled (opportunity-empty-recovery.spec says why).
const query = 'need=money&audience=researchers&status=start-now&account=no-application&region=Russia&_highlight=funding';
const routeName = 'Browse all grants and scholarships';

for (const engine of ['chromium', 'webkit'] as const) {
  // The worker owns the browser process; each journey still creates its own
  // context/page and performs every navigation inside the same case budget.
  const fundingTest = test.extend({browserName: [engine, {scope: 'worker'}]});
  for (const width of [360, 1280]) {
    fundingTest(`${engine} ${width}: a funding reader can inspect the complete shelf and return to strict answers`, async ({browser, baseURL}) => {
      const context = await test.step('Create isolated reader context', () => browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width === 360, isMobile: width === 360, reducedMotion: 'reduce'}));
      try {
        const page = await test.step('Create reader page', () => context.newPage());
        const {heading, resultText, originalUrl, route} = await test.step('Load strict Navigator and verify complete-shelf recovery', async () => {
          await gotoHydrated(page, `opportunity-navigator?${query}#navigator-results`);
          await expect(page).toHaveURL(/\/opportunity-navigator\/for\/researchers\?/);
          const heading = page.locator('[data-offer-browser] [role="status"]');
          await expect(heading).toHaveText('0 offers listed');
          const resultText = await heading.innerText();
          const originalUrl = page.url();
          const route = page.locator('[data-opportunity-recovery]').getByRole('link', {name: routeName, exact: true});
          await expect(route, 'a truthful zero-result funding view still reaches its complete canonical shelf').toBeVisible();
          await expect(route).toHaveAttribute('href', /\/docs\/opportunities\/funding-grants$/);
          await expect(page.locator('[data-complete-funding]')).toContainText('Your answers are not applied there');
          await expect(page.locator('[data-complete-funding]')).toContainText('Cost unknown');
          await route.scrollIntoViewIfNeeded();
          const box = await route.boundingBox();
          expect(box!.height).toBeGreaterThanOrEqual(44);
          expect(box!.x).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width).toBeLessThanOrEqual(width);
          return {heading, resultText, originalUrl, route};
        });
        await test.step('Preserve native modifier navigation', async () => {
          for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
            const nativeAllowed = await route.evaluate((anchor, key) => {
              let allowed = false;
              document.addEventListener('click', (event) => {
                allowed = !event.defaultPrevented;
                event.preventDefault();
              }, {once: true});
              anchor.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, button: 0, [key]: true}));
              return allowed;
            }, modifier);
            expect(nativeAllowed, `${modifier} preserves native separate-tab navigation`).toBe(true);
          }
        });
        await test.step('Follow native funding link and find the award', async () => {
          await route.focus();
          await page.keyboard.press('Enter');
          await expect(page.locator('h1')).toHaveText('Scholarships, grants & funding: overview');
          // This native link loads a fresh document. Filtering is a scripted
          // enhancement; its separate held-script regression protects early input.
          await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
          await page.locator('#shelf-funding-grants-q').fill('Amazon Research Awards');
        });
        await test.step('Open the award and verify complete evidence', async () => {
          const award = page.locator('#shelf-entry-amazon-research-awards');
          await expect(award).toBeVisible();
          await award.locator(':scope > summary').click();
          await expect(award).toHaveAttribute('open');
          await expect(award).toContainText('Cost unknown');
          await expect(award.getByRole('link', {name: /Open Amazon Research Awards/})).toHaveAttribute('href', /^https:\/\/www\.amazon\.science\//);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        });
        await test.step('Return to strict answers and clear the funding need', async () => {
          await page.goBack();
          await expect(page).toHaveURL(originalUrl);
          await expect(page.locator('h1')).toHaveText('For researchers');
          await expect(page.locator('[data-narrowed]')).toBeVisible();
          await expect(page.locator('#oppnav-status')).toHaveValue('start-now');
          await expect(page.locator('#oppnav-account')).toBeChecked();
          await expect(page.locator('#oppnav-region')).toHaveValue('Russia');
          await expect(heading).toHaveText(resultText);
          await expect(route).toBeVisible();
          // Broadening the need takes the funding route away: it answered money.
          await page.locator('[data-narrowed]').getByRole('button', {name: 'Show every kind'}).click();
          await expect(page.getByRole('link', {name: routeName, exact: true})).toHaveCount(0);
        });
      } finally {
        await test.step('Close isolated context', () => context.close());
      }
    });

    fundingTest(`${engine} ${width}: the no-script opportunities fallback reaches complete funding evidence`, async ({browser, baseURL}) => {
      const context = await test.step('Create isolated no-script context', () => browser.newContext({baseURL, viewport: {width, height: 900}, javaScriptEnabled: false, hasTouch: width === 360, isMobile: width === 360}));
      try {
        const page = await test.step('Create reader page', () => context.newPage());
        await test.step('Load Navigator SSR and verify no-script fallback', async () => {
          // CHANGED: without a script the landing is served (doors, needs and
          // the complete list), with its links to the Opportunity guides.
          await page.goto(`opportunity-navigator?${query}`);
          await expect(page.locator('[data-doors] [data-door]').first()).toBeVisible();
          await expect(page.locator('[data-opportunity-recovery]')).toHaveCount(0);
        });
        await test.step('Follow native Opportunity guides and funding navigation', async () => {
          await page.getByRole('link', {name: 'read our Opportunity guides', exact: true}).click();
          await page.locator('main a[href$="/docs/opportunities/funding-grants"]').first().click();
          await expect(page.locator('h1')).toHaveText('Scholarships, grants & funding: overview');
          await page.waitForLoadState('domcontentloaded');
        });
        const award = page.locator('#shelf-entry-amazon-research-awards');
        await test.step('Open native ancestor summaries and the award', async () => {
          // The title precedes the full catalogue in the streamed HTML. An
          // early zero ancestor count would skip every closed native parent.
          await expect(award).toBeAttached();
          // Follow actual native summaries through every initially folded parent.
          const ancestors = award.locator('xpath=ancestor::details');
          for (let index = 0; index < await ancestors.count(); index++) {
            const fold = ancestors.nth(index);
            if ((await fold.getAttribute('open')) === null) await fold.locator(':scope > summary').click();
          }
          await award.locator(':scope > summary').click();
        });
        await test.step('Verify complete no-script funding evidence and viewport', async () => {
          await expect(award).toHaveAttribute('open');
          await expect(award).toContainText('Cost unknown');
          await expect(award.getByRole('link', {name: /Open Amazon Research Awards/})).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        });
      } finally {
        await test.step('Close isolated context', () => context.close());
      }
    });
  }
}
