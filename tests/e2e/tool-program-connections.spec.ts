import {test, expect, chromium, webkit, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

async function fits(locator: Locator, width: number) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name} tool-guide program windows keep their date and use the reader clock`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      await page.clock.install({time: new Date('2026-10-20T12:00:00Z')});
      await gotoHydrated(page, 'docs/tools/terminal-agents/claude-code#tool-access');
      const programWindow = page.locator('[data-tool-opportunity="entry:anthropic-claude-for-teachers"] [data-tool-program-window]');
      await expect(programWindow).toContainText('30 Jun 2027');
      await expect(programWindow).not.toHaveAttribute('data-date-passed');
      // Round 3: on a phone the deciding facts are in view without a fold —
      // free or paid, the closing date and who can apply; only the cost prose
      // waits in the fold.
      const teachers = page.locator('[data-tool-opportunity="entry:anthropic-claude-for-teachers"]');
      await expect(programWindow).toBeVisible();
      await expect(teachers.locator('[class*="itemFacts"]').first()).toContainText('Free');
      await expect(teachers.locator('[data-tool-who]')).toBeVisible();
      await expect(teachers.locator('[data-tool-who]')).toContainText('Educators in US K-12 schools');
      await expect(teachers.getByText('Cost and access:')).toBeHidden();
      await page.clock.setSystemTime(new Date('2028-01-15T12:00:00Z'));
      await page.reload({waitUntil: 'load'});
      await page.waitForSelector('html[data-has-hydrated="true"]');
      await expect(programWindow).toContainText('Date passed');
      await expect(programWindow).toHaveAttribute('data-date-passed', 'true');
      const noScript = await browser.newContext({baseURL, javaScriptEnabled: false, viewport: {width: 390, height: 844}});
      try {
        const plain = await noScript.newPage();
        await plain.goto('docs/tools/terminal-agents/claude-code', {waitUntil: 'load'});
        // Without scripts every tab's panel is in the page: the programs are open.
        await expect(plain.locator('[data-tool-opportunity="entry:anthropic-claude-for-teachers"] [data-tool-program-window]')).toContainText('2027');
      } finally { await noScript.close(); }
    } finally { await context.close(); await browser.close(); }
  });
  test(`${name} returning from an opportunity restores its inspected eligibility`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt#tool-access');
      const program = page.locator('[data-tool-opportunity="entry:chatgpt-for-academic-researchers"]');
      await expect(program.locator('[data-tool-who]')).toBeVisible();
      await program.locator('details > summary').click();
      await program.getByRole('link').click();
      await expect(page.locator('#shelf-entry-chatgpt-for-academic-researchers')).toHaveJSProperty('open', true);
      await page.goBack();
      await expect(page).toHaveURL(/chatgpt#tool-eligibility-chatgpt-for-academic-researchers$/);
      await expect(program.locator('details')).toHaveAttribute('open');
      await expect(program.locator('details > summary')).toBeInViewport();
    } finally { await context.close(); await browser.close(); }
  });
  for (const width of [390, 1280]) {
    test(`${name} ${width}px reader can discover ChatGPT programs, check eligibility and return`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/chat-assistants/chatgpt');
        // The Access tab (2026-10-26) holds the programs; its counter says how many.
        const tab = page.locator('[data-tool-tabs]').getByRole('link', {name: /^Access\s*4$/});
        await tab.click();
        const access = page.locator('[data-tool-experience] #tool-access');
        await expect(access).toBeVisible();
        await expect(access.locator('[data-tool-opportunity]')).toHaveCount(4);
        const students = access.locator('[data-tool-opportunity="entry:chatgpt-back-to-school-2026"]');
        await expect(students).toBeVisible();
        await expect(students.locator('[data-tool-who]')).toContainText('eligible US degree-granting institutions');
        // The reviewed record preserves this elapsed offer as a reference;
        // it does not announce another claim window. Show that uncertainty
        // and the renewal condition instead of reviving its historical date.
        await expect(students.locator('[data-tool-program-window]')).toHaveText('Status unclear');
        await expect(students.locator('[data-tool-program-window]')).not.toHaveAttribute('data-date-passed');
        await expect(students).toContainText('the published claim window has passed, and paid renewal follows');
        await expect(students.getByText('Program status:')).toBeHidden();
        await students.locator('details > summary').click();
        await expect(students.locator('details')).toContainText('The published redemption deadline has passed.');
        await expect(students.getByText('Program status:')).toBeVisible();
        await expect(students.getByRole('link')).toHaveAttribute('href', /\/docs\/opportunities\/students#shelf-entry-chatgpt-back-to-school-2026$/);
        // The complete reference retains the payment and renewal terms;
        // reaching it and returning must preserve the inspected source note.
        await students.getByRole('link').click();
        const studentRow = page.locator('#shelf-entry-chatgpt-back-to-school-2026');
        await expect(studentRow).toHaveJSProperty('open', true);
        await expect(studentRow).toContainText('A valid payment method is required.');
        await expect(studentRow).toContainText('Renews at $20 per month after the promotion unless cancelled.');
        await page.goBack();
        await expect(access).toBeVisible();
        await expect(students.locator('details')).toHaveAttribute('open');
        await expect(students.getByText('Program status:')).toBeVisible();
        // The new student offer makes four connections. The fourth still
        // needs an accessible route from the counter's Access panel.
        const api = access.locator('[data-tool-opportunity="entry:openai-api"]');
        await expect(api).toBeHidden();
        await access.getByText('More related programs (1)', {exact: true}).click();
        await expect(api).toBeVisible();
        const teachers = access.locator('[data-tool-opportunity="entry:chatgpt-for-teachers"]');
        const researchers = access.locator('[data-tool-opportunity="entry:chatgpt-for-academic-researchers"]');
        await expect(teachers).toContainText('June 2028');
        // Round 3 review (fix 4) printed "Closing, no end date recorded" for
        // its window. CHANGED 2026-11-12: the content round re-checked it as
        // open (free through June 2028), and an open program prints no window.
        await expect(teachers.locator('[data-tool-program-window]')).toHaveCount(0);
        // Round 3: who can apply is in view, in the record's first sentence;
        // the rest of it, the region and the source-maintenance note wait in
        // one fold named for what it holds.
        await expect(teachers.locator('[data-tool-who]')).toBeVisible();
        await expect(teachers.locator('[data-tool-who]')).toContainText('verified U.S. K-12');
        await expect(teachers.locator('details > summary')).toHaveText('More: who can apply, region and source notes');
        await expect(teachers.getByText('Program status:')).toBeHidden();
        await teachers.locator('details > summary').click();
        await expect(teachers.getByText('Program status:')).toBeVisible();
        await expect(teachers.locator('details p').first()).toBeVisible();
        await fits(teachers, width);
        await expect(researchers.locator('[data-tool-who]')).toContainText(/faculty|postdocs/);
        await researchers.locator('details > summary').click();
        await expect(researchers.locator('details p').first()).toContainText('Where:');
        await researchers.getByRole('link').click();
        const row = page.locator('#shelf-entry-chatgpt-for-academic-researchers');
        await expect(row).toHaveJSProperty('open', true);
        await expect(row.locator(':scope > summary')).toBeInViewport();
        await page.goBack();
        await expect(access).toBeVisible();
        await expect(page).toHaveURL(/chatgpt#tool-eligibility-chatgpt-for-academic-researchers$/);
        await expect(researchers.locator('details p').first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });

    test(`${name} ${width}px complete tool connections preserve community costs and later learning choices`, async ({baseURL}) => {
      const browser = await engine.launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, isMobile: width < 500, hasTouch: width < 500, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
        await gotoHydrated(page, 'docs/tools/editors/cursor');
        await page.locator('[data-tool-tabs]').getByRole('link', {name: /^Access/}).click();
        const access = page.locator('[data-tool-experience] #tool-access');
        const ambassadors = access.locator('[data-tool-opportunity="entry:cursor-ambassadors"]');
        await expect(ambassadors).toContainText('Cost unknown');
        // The age limit is in view (round 3); on a phone only the cost prose folds.
        await expect(ambassadors.locator('[data-tool-who]')).toBeVisible();
        await expect(ambassadors.locator('[data-tool-who]')).toContainText('at least 18');
        if (width < 600) await expect(ambassadors.getByText('Cost and access:')).toBeHidden();
        else await expect(ambassadors.getByText('Cost and access:')).toBeVisible();
        await fits(ambassadors, width);
        await gotoHydrated(page, 'docs/tools/terminal-agents/openai-codex#tool-access');
        const more = page.locator('[data-tool-experience] summary').filter({hasText: /^More related programs/});
        await more.click();
        const api = page.locator('[data-tool-opportunity="entry:openai-api"]');
        await expect(api).toBeVisible();
        await expect(api).toContainText('Paid');
        await expect(api).toContainText('ChatGPT');
        await gotoHydrated(page, 'docs/tools/terminal-agents/claude-code#tool-courses');
        const courses = page.locator('#tool-courses');
        await expect(courses.locator('li').filter({hasText: 'Mastering Claude Code: CI/CD Automation & Agentic Workflow (Ostad)'})).toContainText('Language: Bengali');
        await expect(courses.getByRole('link', {name: 'Claude Code 마스터하기 (Mastering Claude Code)'}).locator('[lang="ko"]')).toBeVisible();
        const expo = courses.getByRole('link', {name: 'Expo docs: AI agents and Expo'});
        await expect(expo).toBeVisible();
        await fits(expo, width);
        await expo.click();
        const row = page.locator('#shelf-entry-expo-ai-agents-docs');
        await expect(row).toHaveJSProperty('open', true);
        await expect(row.locator(':scope > summary')).toBeInViewport();
        await page.goBack();
        await expect(expo).toBeVisible();
        await expect(page).toHaveURL(/claude-code#tool-courses$/);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      } finally { await context.close(); await browser.close(); }
    });
  }
}
