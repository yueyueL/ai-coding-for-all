import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

const guides = [
  {slug: 'claude', name: 'Claude', subsection: 'targeted-programs',
    fold: 'Educator, open-source, research and organization programs',
    priceFold: 'Paid prices, usage limits and verification notes',
    offer: 'anthropic-claude-for-teachers', destination: '/docs/opportunities/educators'},
  {slug: 'gemini', name: 'Gemini', subsection: 'learning-and-school-access',
    fold: 'School, student and learning routes',
    priceFold: 'Dated plans, model choices and usage limits',
    offer: 'google-ai-student-offer', destination: '/docs/opportunities/students'},
] as const;
const oldH2s = ['why-its-here', 'how-to-access-it', 'free-and-affordable-access',
  'good-to-know', 'lower-risk-starter-configuration', 'related'];
const lesson = '/docs/tutorials/first-steps/your-first-conversation-with-an-ai';

for (const engine of ['chromium', 'webkit'] as const) for (const width of [360, 1280]) {
  for (const javaScriptEnabled of [true, false]) for (const guide of guides) {
    test(`${engine} ${width} ${javaScriptEnabled ? 'scripted' : 'no JavaScript'}: ${guide.name} keeps the task and brings starter controls before prices`, async ({playwright, baseURL}, testInfo) => {
      const browser = await playwright[engine].launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900},
        hasTouch: width === 360, isMobile: width === 360,
        javaScriptEnabled, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        const route = `docs/tools/chat-assistants/${guide.slug}`;
        if (javaScriptEnabled) await gotoHydrated(page, route);
        else await page.goto(route);
        // "Try it first" names the guided task: in the right column beside the
        // guide on a laptop, and on a phone (where that column follows the
        // guide) as one line in the page header (refinement, 2026-10-26). The
        // header line is server HTML, so a phone without JavaScript has it too
        // (e2e-fix 2026-10-26: the no-script case measured the rail at ~10,600px).
        const first = page.locator(width < 997 ? '[data-tool-try-line]' : '[data-tool-try-first]').getByRole('link', {name: /^Your first conversation with an AI/});
        await expect(first).toHaveAttribute('href', new RegExp(`${lesson}$`));
        const firstBox = await first.boundingBox();
        expect(firstBox).not.toBeNull();
        expect(firstBox!.y, 'the already-useful task remains in the first screen').toBeGreaterThanOrEqual(0);
        expect(firstBox!.y + firstBox!.height).toBeLessThanOrEqual(900);
        await first.click();
        await expect(page).toHaveURL(new RegExp(`${lesson}$`));
        await expect(page.locator('#try-these-in-order')).toBeAttached();
        await page.goBack();
        if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
        await expect(page).toHaveURL(new RegExp(`/${route}$`));
        for (const id of oldH2s) await expect(page.locator(`h2#${id}`)).toHaveCount(1);
        // The authored guide's lead and overview sections are the Overview
        // tab's panel; it keeps the #tool-guide anchor made for "Full guide".
        await expect(page.getByRole('heading', {name: 'Full guide'})).toHaveCount(0);
        await page.goto(`${route}#tool-guide`);
        if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
        await expect(page.locator('#tool-guide > p').first()).toBeInViewport();
        // CHANGED 2026-11-11 (tabs cut by question): the starter choices are
        // in the Start tab and the prices in Access, which comes after it —
        // in the tab row and, stacked without JavaScript, in the page. The
        // promise is the order, so it is read from the document.
        const metrics = await page.evaluate(() => {
          const at = (id: string) => document.getElementById(id)!;
          const before = (a: string, b: string) => Boolean(at(a).compareDocumentPosition(at(b)) & Node.DOCUMENT_POSITION_FOLLOWING);
          const panel = (id: string) => at(id).closest('[data-tool-panel]')?.id ?? null;
          return {starterPanel: panel('lower-risk-starter-configuration'), pricesPanel: panel('free-and-affordable-access'),
            relatedPanel: panel('related'), starterBeforePrices: before('lower-risk-starter-configuration', 'free-and-affordable-access'),
            pageScrollHeight: document.documentElement.scrollHeight};
        });
        await testInfo.attach('actual-default-reading-geometry', {body: JSON.stringify({engine, width, javaScriptEnabled, guide: guide.slug, ...metrics}, null, 2), contentType: 'application/json'});
        expect(metrics.starterBeforePrices, 'practical starter choices precede detailed pricing').toBe(true);
        expect([metrics.starterPanel, metrics.pricesPanel, metrics.relatedPanel], 'each in the tab that asks its question').toEqual(['tool-try', 'tool-access', 'tool-related']);
        const prices = page.locator('summary').filter({hasText: guide.priceFold}).locator('..');
        await expect(prices).toHaveJSProperty('open', false);
        await expect(prices.locator('li').first()).toBeHidden();

        // Preserve the existing subsection's native deep link. Its heading
        // stays outside the fold, so no-script navigation needs no simulated
        // open-attribute writes or browser-specific hidden-target behavior.
        await page.goto(`${route}#${guide.subsection}`);
        if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
        const heading = page.locator(`#${guide.subsection}`);
        await expect(heading).toBeInViewport();
        const summary = page.locator('summary').filter({hasText: guide.fold});
        await summary.scrollIntoViewIfNeeded();
        const summaryBox = await summary.boundingBox();
        expect(summaryBox).not.toBeNull();
        expect(summaryBox!.x).toBeGreaterThanOrEqual(-1);
        expect(summaryBox!.x + summaryBox!.width).toBeLessThanOrEqual(width + 1);
        const fold = summary.locator('..');
        if (!await fold.evaluate((node: HTMLDetailsElement) => node.open)) await summary.click();
        const offer = fold.locator(`a[href$="${guide.destination}#shelf-entry-${guide.offer}"]`);
        await expect(offer).toBeVisible();
        await offer.click();
        await expect(page).toHaveURL(new RegExp(`${guide.destination}#shelf-entry-${guide.offer}$`));
        if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
        const row = page.locator(`#shelf-entry-${guide.offer}`);
        await expect(row).toHaveCount(1);
        for (const ancestor of await page.locator('details').filter({has: row}).all()) {
          if (!await ancestor.evaluate((node: HTMLDetailsElement) => node.open)) await ancestor.locator(':scope > summary').click();
        }
        if (!await row.evaluate((node: HTMLDetailsElement) => node.open)) await row.locator(':scope > summary').click();
        await expect(row.locator('[data-primary-link]').first()).toBeVisible();
        await expect(row.locator('time').first()).toBeAttached();
        await page.goBack();
        if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
        await expect(page).toHaveURL(new RegExp(`/${route}#${guide.subsection}$`));
        await expect(page.locator(`#${guide.subsection}`)).toBeVisible();
        await expect(page.locator('summary').filter({hasText: guide.fold})).toBeVisible();
      } finally { await context.close(); await browser.close(); }
    });
  }
}
