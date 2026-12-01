import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

const LOVABLE = 'docs/tools/app-builders/lovable';

// The tool header made the shared details position:static. Its absolute menu
// consequently opened at the end of the entire article, outside the viewport.
for (const route of [LOVABLE, 'docs/tools', 'docs/learn/collections/learn-in-your-language']) {
  for (const width of [390, 1280]) {
    test(`Ask an AI opens beside its button on ${route} at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, route);
      const root = page.locator('.copy-page-actions');
      const opener = root.locator(':scope > summary');
      await opener.click();
      const menu = root.getByRole('group');
      await expect(menu).toBeInViewport();
      const buttonBox = (await opener.boundingBox())!;
      const menuBox = (await menu.boundingBox())!;
      expect(menuBox.y).toBeGreaterThanOrEqual(buttonBox.y + buttonBox.height - 1);
      expect(menuBox.y).toBeLessThanOrEqual(buttonBox.y + buttonBox.height + 10);
      expect(menuBox.x).toBeGreaterThanOrEqual(15);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(width - 15);
      const copy = menu.getByRole('button', {name: /Copy a prompt with this page/});
      // Check real hit testing, not just DOM visibility or the open attribute.
      expect(await copy.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      })).toBe(true);
      await copy.focus();
      await page.keyboard.press('Escape');
      await expect(root).not.toHaveAttribute('open');
      await expect(opener).toBeFocused();
    });
  }
}

test('copies a usable prompt including actual page content, and separately copies Markdown', async ({page, context}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await gotoHydrated(page, LOVABLE);
  const markdown = await (await page.request.get(`${LOVABLE}.md`)).text();
  expect(markdown).toContain('Lovable');
  await page.locator('.copy-page-actions > summary').click();
  const menu = page.locator('.copy-page-actions [role="group"]');
  await menu.getByRole('button', {name: /Copy a prompt with this page/}).click();
  await expect(menu.getByRole('status')).toHaveText('Prompt copied. Open a chat and paste it.');
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain('https://yueyuel.github.io/ai-coding-for-all/docs/tools/app-builders/lovable');
  expect(prompt).toContain(`Here is the page text:\n\n${markdown}`);
  await menu.getByRole('button', {name: /Copy the page text/}).click();
  await expect(menu.getByRole('status')).toHaveText('Copied the page text.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(markdown);
});

test('blocked clipboard offers selectable text containing the whole prompt', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {write: async () => { throw new DOMException('Denied', 'NotAllowedError'); }},
  }));
  await gotoHydrated(page, LOVABLE);
  await page.locator('.copy-page-actions > summary').click();
  const menu = page.locator('.copy-page-actions [role="group"]');
  await menu.getByRole('button', {name: /Copy a prompt with this page/}).click();
  await expect(menu.getByRole('status')).toHaveText('Automatic copying is unavailable. Select and copy the text below.');
  const text = menu.getByRole('textbox', {name: 'Text to copy manually'});
  await expect(text).toHaveValue(/Here is the page text:\n\n[\s\S]*Lovable/);
  await text.focus();
  expect(await text.evaluate((element: HTMLTextAreaElement) => element.selectionEnd - element.selectionStart)).toBe((await text.inputValue()).length);
});

test('a failed Markdown request reports failure and keeps a direct Markdown link', async ({page}) => {
  await page.route('**/docs/tools/app-builders/lovable.md', (route) => route.fulfill({status: 503, body: 'Unavailable'}));
  await gotoHydrated(page, LOVABLE);
  await page.locator('.copy-page-actions > summary').click();
  const menu = page.locator('.copy-page-actions [role="group"]');
  await menu.getByRole('button', {name: /Copy the page text/}).click();
  await expect(menu.getByRole('status')).toHaveText('Could not load the page text. Open the Markdown page to copy it.');
  await expect(menu.getByRole('textbox')).toHaveCount(0);
  await expect(menu.getByRole('link', {name: 'Open page as Markdown'})).toHaveAttribute('href', /lovable\.md$/);
});

for (const [name, url] of [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/']] as const) {
  test(`opens ${name} in a new tab with explicit paste instructions`, async ({page, context}) => {
    // Keep this deterministic: verify our actual navigation without claiming a
    // third-party composer accepts URL prompts or submitting anything to it.
    await context.route(url, (route) => route.fulfill({body: '<html><title>Chat</title></html>', contentType: 'text/html'}));
    await gotoHydrated(page, LOVABLE);
    await page.locator('.copy-page-actions > summary').click();
    const action = page.getByRole('link', {name: new RegExp(`Open ${name} Opens a new tab`)});
    await expect(action).toContainText('paste the copied prompt');
    const opened = page.waitForEvent('popup');
    await action.click();
    const chat = await opened;
    await chat.waitForLoadState();
    expect(chat.url()).toBe(url);
    await chat.close();
  });
}
