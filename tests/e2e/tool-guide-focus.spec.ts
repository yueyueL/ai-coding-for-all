import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const engine of ['chromium', 'webkit'] as const) {
  for (const width of [360, 1280]) {
    for (const javaScriptEnabled of [true, false]) {
      test(`${engine} ${width} ${javaScriptEnabled ? 'scripted' : 'no JavaScript'}: the guide is the first panel and the keyboard continues into it from the tabs`, async ({playwright, baseURL}, testInfo) => {
        const browser = await playwright[engine].launch();
        const context = await browser.newContext({baseURL, viewport: {width, height: 900},
          isMobile: width === 360, hasTouch: width === 360,
          javaScriptEnabled, reducedMotion: 'reduce'});
        try {
          const page = await context.newPage();
          const route = 'docs/tools/chat-assistants/claude';
          if (javaScriptEnabled) await gotoHydrated(page, route);
          else await page.goto(route);
          await expect(page.locator('[data-tool-try-first]').getByRole('link', {name: /^Your first conversation with an AI/})).toHaveAttribute('href', /\/tutorials\/first-steps\/your-first-conversation-with-an-ai$/);

          // The guide is the first tab's panel (2026-10-26): no "Full guide"
          // wrapper heading and no "Where next" appendix. The guide's own
          // headings are the outline, and its first h2 is its own.
          await expect(page.getByRole('heading', {name: 'Full guide'})).toHaveCount(0);
          await expect(page.getByRole('heading', {name: 'Where next'})).toHaveCount(0);
          await expect(page.locator('.theme-doc-markdown h2').first()).toHaveAttribute('id', 'why-its-here');
          for (const id of ['why-its-here', 'how-to-access-it', 'lower-risk-starter-configuration',
            'free-and-affordable-access', 'good-to-know', 'related']) {
            await expect(page.locator(`h2#${id}`)).toHaveCount(1);
          }
          // The tab row comes before the guide; the connections' panels after it.
          const tabs = page.locator('[data-tool-tabs]');
          expect(await tabs.evaluate((nav) => Boolean(nav.compareDocumentPosition(document.getElementById('tool-guide')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
          // 2026-11-11: "Related" is in the Compare tab, after Learn.
          expect(await page.locator('h2#related').evaluate((related) => related.closest('[data-tool-panel]')?.id)).toBe('tool-related');
          // The right column (Try it first, About, people) follows the panels
          // in the source, so the keyboard reaches the tabs and the guide
          // first (refinement 2026-10-26); the deciding facts are in the header.
          expect(await tabs.evaluate((nav) => Boolean(nav.compareDocumentPosition(document.querySelector('[data-tool-rail]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
          await expect(page.locator('[data-tool-header] [data-tool-facts]')).toContainText('Level');

          // From the tab row's last control, the keyboard reaches the guide's
          // first link without passing through any connected-content control.
          await tabs.locator(':scope > ul a, :scope > details > summary').last().focus();
          const stops: string[] = [];
          for (let i = 0; i < 8; i++) {
            await page.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab');
            const stop = await page.evaluate(() => {
              const active = document.activeElement as HTMLElement | null;
              return {text: active?.textContent?.trim() ?? '', inGuide: Boolean(active?.closest('#tool-guide > p')),
                inConnections: Boolean(active?.closest('#tool-try, #tool-learn, #tool-access, #tool-related, [data-tool-rail]'))};
            });
            stops.push(stop.text);
            expect(stop.inConnections, `Tab stop ${i + 1} stays out of the other panels`).toBe(false);
            if (stop.inGuide) break;
          }
          await testInfo.attach('tab-stops-to-guide', {body: JSON.stringify(stops, null, 2), contentType: 'application/json'});
          const next = page.locator('#tool-guide > p').nth(1).getByRole('link', {name: 'Claude Code', exact: true});
          await expect(next).toBeFocused();
          await expect(next).toHaveAttribute('href', /\/tools\/terminal-agents\/claude-code$/);

          // The old anchor still lands on the authored introduction.
          await page.goto(`${route}#tool-guide`);
          if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
          const intro = page.locator('#tool-guide > p').first();
          await expect(intro).toContainText('Claude is a conversational assistant');
          await expect(intro).toBeInViewport();
          expect(await intro.evaluate((node) => node.parentElement?.classList.contains('theme-doc-markdown')),
            'the authored introduction is a direct child of the Markdown body').toBe(true);
        } finally {
          await context.close();
          await browser.close();
        }
      });
    }
  }
}
