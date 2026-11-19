import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The complete shelf is useful before its scripts arrive. A reader can enter
// native filter values in that interval; hydration must adopt their work
// rather than repainting the empty initial React state over it.
for (const engine of ['chromium', 'webkit'] as const) for (const width of [390, 1280]) {
  test(`${engine} ${width}: shelf hydration preserves an early query and cost choice`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width === 390, isMobile: width === 390, reducedMotion: 'reduce'});
    let releaseScripts!: () => void;
    const scriptsHeld = new Promise<void>((resolve) => { releaseScripts = resolve; });
    let heldRequests = 0;
    try {
      const page = await context.newPage();
      // CHANGED (discovery round, 2026-10-30): the empty funding view that
      // links the complete shelf is the researchers' page narrowed to money
      // with no application (opportunity-empty-recovery.spec says why).
      await gotoHydrated(page, 'opportunity-navigator?need=money&audience=researchers&status=start-now&account=no-application&region=Russia#navigator-results');
      await expect(page.locator('[data-offer-browser] [role="status"]')).toHaveText('0 offers listed');
      // Install only after the starting page is ready. Follow its native link
      // into a fresh document and hold that destination's external scripts.
      await page.route('**/assets/js/*.js', async (route) => {
        heldRequests++;
        await scriptsHeld;
        await route.continue().catch(() => {});
      });
      const link = page.getByRole('link', {name: 'Browse all grants and scholarships', exact: true});
      await link.focus();
      const navigation = page.keyboard.press('Enter');
      await expect(page.locator('h1')).toHaveText('Scholarships, grants & funding: overview');
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'false');
      await expect.poll(() => heldRequests).toBeGreaterThan(0);
      const search = page.locator('#shelf-funding-grants-q');
      const cost = page.locator('#shelf-funding-grants-cost');
      const typed = search.fill('Amazon Research Awards');
      await expect(search).toHaveValue('Amazon Research Awards');
      await cost.selectOption('unknown');
      await expect(cost).toHaveValue('unknown');
      const group = page.locator('#shelf-funding-grants-group');
      const topic = page.locator('#shelf-funding-grants-topic');
      const more = page.locator('[data-shelf-filter-bar] > details');
      await group.selectOption('none');
      await more.locator(':scope > summary').click();
      await topic.selectOption('career-and-community');
      releaseScripts();
      await typed;
      await navigation;
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await expect(search, 'hydration retains the query actually entered into server-rendered HTML').toHaveValue('Amazon Research Awards');
      await expect(cost, 'hydration retains the native Cost selection').toHaveValue('unknown');
      await expect(group, 'hydration retains the reader\'s grouping').toHaveValue('none');
      await expect(topic, 'hydration retains a native advanced filter').toHaveValue('career-and-community');
      await expect(more).toHaveAttribute('open');
      // This career topic excludes the research award; clearing that one
      // constraint must reveal the retained query's actual matching card.
      await expect(page.getByText('Nothing matches. Clear a filter, or search everything on')).toBeVisible();
      await topic.selectOption('');
      const award = page.locator('#shelf-entry-amazon-research-awards');
      await expect(award).toBeVisible();
      await expect(page.locator('[data-shelf-filter-bar] ~ [role="status"]')).toContainText('1 of');
      await award.locator(':scope > summary').click();
      await expect(award).toHaveAttribute('open');
      await expect(award.getByRole('link', {name: /Open Amazon Research Awards/})).toBeVisible();
      await expect(award).toContainText('Cost unknown');
      // Adopted values remain ordinary, editable controls after hydration.
      // CHANGED 2026-11-11 (whole-site round): on a phone the entry opens in
      // the bottom sheet, which keeps the page behind it inert, so the reader
      // closes it before going back to the search field.
      if (width === 390) {
        await page.keyboard.press('Escape');
        await expect(award).toHaveJSProperty('open', false);
      }
      await search.fill('no-such-funding-program-unique');
      await expect(page.getByText('Nothing matches. Clear a filter, or search everything on')).toBeVisible();
      await search.fill('Amazon Research Awards');
      await expect(award).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    } finally { releaseScripts(); await context.close(); await browser.close(); }
  });
}

for (const engine of ['chromium', 'webkit'] as const) for (const readerChoosesTopic of [false, true]) {
  test(`${engine}: a seeded course shelf ${readerChoosesTopic ? 'keeps a topic selected before scripts' : 'still applies its untouched page topic'}`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 900}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    let releaseScripts!: () => void;
    const scriptsHeld = new Promise<void>((resolve) => { releaseScripts = resolve; });
    let heldRequests = 0;
    try {
      const page = await context.newPage();
      await page.route('**/assets/js/*.js', async (route) => {
        heldRequests++;
        await scriptsHeld;
        await route.continue().catch(() => {});
      });
      await page.goto('docs/learn/courses/coding-foundations', {waitUntil: 'commit'});
      await expect(page.locator('h1')).toHaveText('Coding foundations');
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'false');
      await expect.poll(() => heldRequests).toBeGreaterThan(0);
      const topic = page.locator('#shelf-courses-you-can-finish-topic');
      const more = page.locator('[data-shelf-filter-bar] > details');
      const mlCourse = page.locator('#shelf-entry-caltech-learning-from-data');
      const codingCourse = page.locator('#shelf-entry-android-basics-with-compose');
      // Both subjects remain in the complete server-rendered catalogue.
      await expect(mlCourse).toBeAttached();
      await expect(codingCourse).toBeAttached();
      if (readerChoosesTopic) {
        await more.locator(':scope > summary').click();
        await topic.selectOption('machine-learning');
        await expect(topic).toHaveValue('machine-learning');
      }
      releaseScripts();
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated', 'true');
      await expect(topic, 'the page seed must respect an actual earlier reader selection').toHaveValue(readerChoosesTopic ? 'machine-learning' : 'programming-foundations');
      await expect(more).toHaveAttribute('open');
      await expect(readerChoosesTopic ? mlCourse : codingCourse).toBeVisible();
      await expect(readerChoosesTopic ? codingCourse : mlCourse).toHaveCount(0);
      await page.locator('[data-shelf-filter-bar]').getByRole('button', {name: 'Clear filter', exact: true}).click();
      await expect(topic).toHaveValue('');
      await expect(mlCourse).toBeAttached();
      await expect(codingCourse).toBeAttached();
    } finally { releaseScripts(); await context.close(); await browser.close(); }
  });
}
