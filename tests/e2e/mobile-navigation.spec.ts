import {test, expect, chromium, webkit, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

async function fitsPhone(control: Locator, width: number, height: number): Promise<void> {
  const box = await control.boundingBox();
  expect(box, 'the visible control has a rendered box').not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1);
  expect(box!.height, 'phone controls keep a 44px target').toBeGreaterThanOrEqual(44);
}

for (const [engine, browserType] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430]) {
    test(`${engine} phone navigation at ${width}px has direct discovery and bounded controls`, async ({baseURL}) => {
      const browser = await browserType.launch();
      const context = await browser.newContext({
        baseURL, viewport: {width, height: 800}, isMobile: true, hasTouch: true,
        reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        await gotoHydrated(page, '');
        const opener = page.getByRole('button', {name: 'Toggle navigation bar'});
        await opener.tap();
        const drawer = page.getByRole('dialog', {name: 'Site navigation'});
        await expect(drawer).toBeVisible();
        // The drawer is the header's model (2026-11-11): the beginner's
        // door as one full row, the six other subjects as boxes, two
        // across, then six shortcuts, one per row. It was nineteen rows in
        // Browse's page-type groups (Maps, Guides, Finders & dates, More to
        // browse) and scrolled.
        const start = drawer.getByRole('link', {name: 'Start here', exact: true});
        await expect(start).toBeVisible();
        await fitsPhone(start, width, 800);
        const subjects = drawer.getByRole('list', {name: 'Subjects'});
        const names = ['Tools', 'Learn', 'People', 'Opportunities', 'Explore', 'Landscape'];
        await expect(subjects.getByRole('link')).toHaveText(names);
        for (const name of names) {
          const link = subjects.getByRole('link', {name, exact: true});
          await expect(link).toBeVisible();
          await fitsPhone(link, width, 800);
        }
        const subjectBox = await subjects.boundingBox();
        expect(subjectBox!.height, 'six subject doors fit in three compact rows').toBeLessThanOrEqual(175);
        const shortcuts = drawer.getByRole('list', {name: 'Shortcuts'});
        await expect(shortcuts.getByRole('link')).toHaveText(['Tutorials', 'Communities', 'Learn in your language', 'Closing soon', 'What’s new', 'Help']);
        const tops = await shortcuts.getByRole('link').evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().top)));
        expect(new Set(tops).size, 'one shortcut per row').toBe(tops.length);
        // The source code under the shortcuts, by name (2026-11-20): a row of
        // its own, not a seventh shortcut, and on the first screen.
        const repo = drawer.getByRole('link', {name: 'Source code on GitHub', exact: true});
        await expect(repo).toHaveAttribute('href', 'https://github.com/yueyueL/ai-coding-for-all');
        await expect(repo).toBeInViewport({ratio: 1});
        await fitsPhone(repo, width, 800);
        const close = drawer.getByRole('button', {name: 'Close navigation bar'});
        const mode = drawer.getByRole('button', {name: /Switch between dark and light mode/});
        await expect(close, 'focus enters the visible Close control').toBeFocused();
        await fitsPhone(close, width, 800);
        await fitsPhone(mode, width, 800);
        const [closeBox, modeBox] = await Promise.all([close.boundingBox(), mode.boundingBox()]);
        expect(Math.abs(closeBox!.y - modeBox!.y), 'header controls are aligned').toBeLessThanOrEqual(1);
        expect(modeBox!.x + modeBox!.width, 'mode and Close targets do not overlap').toBeLessThanOrEqual(closeBox!.x + 1);
        expect(await close.evaluate((button) => {
          const box = button.getBoundingClientRect();
          return [0.2, 0.5, 0.8].every((fraction) =>
            button.contains(document.elementFromPoint(box.x + box.width * fraction, box.y + box.height / 2)),
          );
        }), 'background search must not paint over any part of Close').toBe(true);

        // Every destination is on the first screen: nothing is folded
        // behind a disclosure, and the last shortcut needs no scrolling.
        await expect(drawer.getByRole('button', {name: 'Browse', exact: true})).toHaveCount(0);
        const help = shortcuts.getByRole('link', {name: 'Help', exact: true});
        await expect(help).toBeInViewport({ratio: 1});
        await fitsPhone(help, width, 800);
        await subjects.getByRole('link', {name: 'Explore', exact: true}).tap();
        await expect(page).toHaveURL(/\/explore\/?$/);
        await expect(page.getByRole('dialog', {name: 'Site navigation'})).toHaveCount(0);
        await expect(page.locator('main h1')).toBeVisible();
      } finally {
        await context.close();
        await browser.close();
      }
    });
  }

  test(`${engine} docs drawer starts with site links and keeps the guide accessible`, async ({baseURL}) => {
    const browser = await browserType.launch();
    const context = await browser.newContext({
      baseURL, viewport: {width: 390, height: 800}, isMobile: true, hasTouch: true,
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'docs/tools/chat-assistants');
      const opener = page.getByRole('button', {name: 'Toggle navigation bar'});
      await opener.tap();
      const drawer = page.getByRole('dialog', {name: 'Site navigation'});
      await expect(drawer.getByRole('link', {name: 'Explore', exact: true})).toBeVisible();
      await expect(drawer.getByRole('button', {name: 'Site menu', exact: true})).toHaveAttribute('aria-pressed', 'true');
      // "In this section" since 2026-11-11: it is a docs section's sidebar,
      // and "guide" already names a page about one thing.
      await drawer.getByRole('button', {name: 'In this section', exact: true}).tap();
      await expect(drawer.getByRole('button', {name: 'In this section', exact: true})).toHaveAttribute('aria-pressed', 'true');
      const guideLinks = drawer.locator('.theme-doc-sidebar-menu').getByRole('link');
      await expect(guideLinks.first()).toBeVisible();
      await expect(drawer.getByRole('link', {name: 'Explore', exact: true})).not.toBeVisible();
      await drawer.getByRole('button', {name: 'Site menu', exact: true}).tap();
      await expect(drawer.getByRole('link', {name: 'Explore', exact: true})).toBeVisible();

      // Layout changes must retain the drawer's focus trap and exact opener.
      const close = drawer.getByRole('button', {name: 'Close navigation bar'});
      await close.focus();
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.navbar-sidebar')))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(drawer).toHaveCount(0);
      await expect(opener).toBeFocused();
      await opener.tap();
      await expect(page.getByRole('dialog', {name: 'Site navigation'}).getByRole('link', {name: 'Explore', exact: true})).toBeVisible();
    } finally {
      await context.close();
      await browser.close();
    }
  });
}
