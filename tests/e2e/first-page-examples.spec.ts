import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';
const examples = [
  {path: 'docs/tutorials/first-steps/your-first-conversation-with-an-ai', signature: 'document.body.style.background', kind: 'color'},
  {path: 'docs/tutorials/first-steps/build-a-tiny-site-in-chat', signature: '<h1>My subject</h1>', kind: 'reading'},
  {path: 'docs/tutorials/basics/change-code-you-didnt-write', signature: 'id="tapBtn"', kind: 'counter'},
] as const;
for (const [engineName, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430]) {
    test(`${engineName} copied first-page examples stay readable and usable at ${width}px`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 844},
        isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        let copiedHtml = '';
        // Run the exact delivered code in a top-level document, as a saved file
        // or standalone preview would. Do not inject viewport/style fixes here.
        await page.route('https://ai4se-learner-example.test/**', (route) => route.fulfill({
          contentType: 'text/html', body: copiedHtml,
        }));
        for (const example of examples) {
          await gotoHydrated(page, example.path);
          // These continuation headings and three-item fallback lists exist
          // in the pre-change 639e3566 lessons. A copied sample can work even
          // when a broken closing fence swallows the rest of its lesson.
          await expect.poll(async () => ({
            recovery: await page.getByRole('heading', {name: 'If something goes wrong', exact: true}).count(),
            learned: await page.getByRole('heading', {name: 'What you learned', exact: true}).count(),
            next: await page.getByRole('heading', {name: 'Next step', exact: true}).count(),
            fallbackSteps: example.kind === 'counter' ? null : await page
              .locator('h2#if-you-cannot-register-for-anything-today')
              .locator('xpath=following-sibling::ol[1]').locator(':scope > li').count(),
          }), {message: `${example.path}: the lesson must continue after its HTML example`})
            .toEqual({recovery: 1, learned: 1, next: 1, fallbackSteps: example.kind === 'counter' ? null : 3});
          const sample = page.locator('article pre code').filter({hasText: example.signature});
          await expect(sample).toHaveCount(1);
          copiedHtml = await sample.innerText();
          expect(copiedHtml.trim()).toMatch(/^<!DOCTYPE html>/i);
          await page.goto(`https://ai4se-learner-example.test/${example.kind}`);
          const viewport = await page.evaluate(() => ({layout: innerWidth,
            content: document.documentElement.scrollWidth, scale: visualViewport!.scale}));
          expect(viewport.layout, `${example.path}: the learner's page must use the phone width`).toBe(width);
          expect(viewport.content, `${example.path}: the learner's page must fit`).toBeLessThanOrEqual(width);
          expect(viewport.scale).toBeCloseTo(1, 2);
          if (example.kind === 'reading') {
            await expect(page.getByRole('heading', {name: 'My subject', exact: true})).toBeVisible();
            await expect(page.getByRole('heading', {level: 2})).toHaveCount(3);
          } else {
            const button = page.getByRole('button', {name: example.kind === 'color' ? 'Change color' : 'Tap me', exact: true});
            const box = await button.boundingBox();
            expect(box).not.toBeNull();
            expect(box!.height, `${example.path}: the practice button needs touch space`).toBeGreaterThanOrEqual(44);
            expect(box!.width).toBeGreaterThanOrEqual(44);
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(width);
            if (example.kind === 'color') {
              await button.tap();
              expect(await page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor)).toBe('rgb(0, 100, 0)');
              await button.tap();
              expect(await page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor)).toBe('rgb(0, 0, 128)');
            } else {
              for (let tap = 0; tap < 5; tap += 1) await button.tap();
              await expect(page.locator('#output')).toHaveText('Nice! 5 taps. Keep going!');
            }
          }
        }
      } finally {await context.close(); await browser.close();}
    });
  }
}
