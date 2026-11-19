import {test, expect, chromium, webkit} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {detail, node, showWholeCard, findBox} from './explore-graph';

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [390, 1280]) {
    test(`${name} ${width}px: choosing the current word returns to its card without another history entry`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: width < 760, hasTouch: width < 760, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, 'explore');
        const discovery = page.getByRole('region', {name: 'Words and areas', exact: true});
        const panel = discovery.locator('[data-discovery-panel]');
        await discovery.locator('[data-discovery-node="entry:chatgpt"]').click();
        await expect(panel).toHaveAttribute('data-discovery-panel', 'entry:chatgpt');
        const historyLength = await page.evaluate(() => history.length);
        const selectedURL = page.url();
        const search = findBox(page);
        await search.fill('ChatGPT');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(search).toHaveValue('');
        // Focus goes to the word in the middle, which its card describes (2026-11-11).
        const title = discovery.locator('[data-discovery-center][data-discovery-node="entry:chatgpt"]');
        await expect(title, 'returning to the current word moves focus off the search list').toBeFocused();
        await expect(title).toBeInViewport();
        expect(page.url()).toBe(selectedURL);
        expect(await page.evaluate(() => history.length), 'same-word selection does not add a redundant Back step').toBe(historyLength);
        // The card's similar tools sit under the words ("More about ChatGPT",
        // round 3); on a phone behind its one button.
        await showWholeCard(page);
        await discovery.locator('[data-discovery-more] [data-discovery-related="entry:claude"]').first().click();
        await expect(panel).toHaveAttribute('data-discovery-panel', 'entry:claude');
        await search.fill('Gemini');
        // On a phone the open list spans the column (review 2026-11-12) and
        // lies over the summary's Back: a reader puts the list away first,
        // and the query stays until Back clears it.
        if (width < 760) {
          await search.press('Escape');
          await expect(page.getByRole('listbox')).toHaveCount(0);
          await expect(search).toHaveValue('Gemini');
        }
        await discovery.getByRole('button', {name: 'Go back one discovery', exact: true}).click();
        await expect(panel).toHaveAttribute('data-discovery-panel', 'entry:chatgpt');
        await expect(title, 'Back while searching still focuses the previous card after the query clears').toBeFocused();
        await expect(title).toBeInViewport();
        await expect(search).toHaveValue('');
        await page.goBack();
        await expect(panel).toHaveAttribute('data-discovery-panel', '');
        await expect(discovery.locator('[data-discovery-node="entry:chatgpt"]')).toBeVisible();
      } finally { await context.close(); await browser.close(); }
    });

    test(`${name} ${width}px: canonical short names and spacing variants find their actual tool`, async ({}, info) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: width < 760, hasTouch: width < 760, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, 'explore');
        const discovery = page.getByRole('region', {name: 'Words and areas', exact: true});
        const search = findBox(page);
        const panel = discovery.locator('[data-discovery-panel]');
        // These reader spellings use the Hub's existing entry ids and names;
        // they are not a production alias table or a popularity benchmark.
        // The panel is headed by the tool's name on the graph, which the word
        // file may shorten (Visual Studio Code is "VS Code" there since v2).
        for (const [query, id] of [
          ['VS Code', 'entry:vs-code'],
          ['VSCode', 'entry:vs-code'],
          ['VisualStudioCode', 'entry:vs-code'],
          ['ClaudeCode', 'entry:claude-code'],
          ['GeminiCLI', 'entry:gemini-cli'],
          ['Chat GPT', 'entry:chatgpt'],
        ]) {
          const {label} = node(id);
          await search.fill(query);
          const first = page.locator('#discovery-results [data-discovery-result]').first();
          await expect(first, `${query} reaches its canonical tool before secondary material`).toHaveAttribute('data-discovery-result', id);
          await page.keyboard.press('ArrowDown');
          await expect(first).toHaveAttribute('aria-selected', 'true');
          await page.keyboard.press('Enter');
          await expect(panel).toHaveAttribute('data-discovery-panel', id);
          await expect(panel.getByRole('heading', {name: label, exact: true})).toBeVisible();
          // The full-page link names the tool's own guide.
          const guide = panel.getByRole('link', {name: detail(id).page.label, exact: true});
          await expect(guide).toHaveAttribute('data-discovery-page');
          await expect(guide).toHaveAttribute('href', /\/docs\/tools\//);
          const box = (await panel.getByRole('heading', {level: 2, name: label, exact: true}).boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          await expect(panel).not.toContainText('entry:');
        }
        await search.fill('VS Code nonexistent-reader-word-937');
        await expect(page.locator('#discovery-results [data-discovery-result]')).toHaveCount(0);
        await expect(page.locator('#discovery-results')).toContainText('No word matches');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
