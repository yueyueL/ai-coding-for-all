import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

const pages = [
  {name: 'Landscape', route: 'landscape?atlas=directory', control: 'landscape-cost', param: 'cost'},
  {name: 'Learning', route: 'learning', control: 'learning-level', param: 'level'},
  // CHANGED 2026-11-11: People's topics are its Subject select (in the
  // sticky bar); Kind is the drawer's select on a phone and writes ?type=.
  {name: 'People', route: 'people', control: 'people-type-drawer', param: 'type'},
  // REMOVED 2026-11-12: /search has no native select since the Search round
  // (its section select became kind chips, pinned by search.spec.ts).
  // CHANGED 2026-11-11: Closing soon's country is the one country field (a
  // text field over the canonical names); its native select is "Who you are".
  {name: 'Closing soon', route: 'closing-soon', control: 'closing-for', param: 'for'},
  // CHANGED (discovery round, 2026-10-30): the landing asks who you are with
  // links; "When can you start?" is a native select on each group page.
  {name: 'Navigator', route: 'opportunity-navigator/for/students', control: 'oppnav-status', param: 'status'},
] as const;

async function openFilters(page: Page, control: string): Promise<void> {
  // A control already on the page needs no drawer: Closing soon's group
  // select is in "For [group] in [country]" above the drawer since review 2
  // (2026-11-12), and an open drawer is modal, so it would cover it.
  const toggle = page.getByRole('button', {name: /^Filters/});
  if (!await page.locator(`#${control}`).isVisible() && await toggle.count() && await toggle.first().isVisible()) await toggle.first().click();
  for (const summary of await page.locator('summary').filter({hasText: /^More filters/}).all()) {
    if (await summary.isVisible() && !await summary.evaluate((element) => (element.parentElement as HTMLDetailsElement).open)) await summary.click();
  }
}

async function geometry(page: Page) {
  return page.locator('main select').evaluateAll((elements) => elements.flatMap((element) => {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return [];
    const style = getComputedStyle(element);
    const font = parseFloat(style.fontSize);
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    return [{id: element.id, x: box.x, right: box.right, height: box.height, font, contentMinimum: font + padding + border}];
  }));
}

for (const engine of ['chromium', 'webkit'] as const) {
  const nativeSelectTest = test.extend({browserName: [engine, {scope: 'worker'}]});
  for (const width of [360, 390, 430]) for (const spec of pages) {
    nativeSelectTest(`${engine} ${width}: ${spec.name} native selectors fit touch and enlarged text`, async ({browser, baseURL}) => {
      // The Landscape directory is the heaviest page (about 58,000 DOM nodes):
      // on an idle machine WebKit takes about 12 s to load and hydrate it and
      // 7 s to lay it out again at double text size, 22-24 s of a 30 s budget
      // (measured 2026-11-19), so a busy CI runner could time out on the page's
      // weight, not on a defect. Same checks, more time; the page's weight is
      // post-launch performance work.
      test.slow(engine === 'webkit' && spec.name === 'Landscape', 'WebKit lays out the 58k-node Landscape directory twice');
      const context = await test.step('Create fresh mobile context', () => browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: true, isMobile: true, reducedMotion: 'reduce'}));
      try {
        const page = await test.step('Load page and wait for hydration', async () => {
          const page = await context.newPage();
          await gotoHydrated(page, spec.route);
          return page;
        });
        await test.step('Open native filter controls', () => openFilters(page, spec.control));
        const {baseFont, initialFonts} = await test.step('Wait for fonts and capture original selector text sizes', async () => {
          await page.evaluate(() => document.fonts.ready);
          const baseFont = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
          const initialFonts = new Map((await geometry(page)).map((control) => [control.id, control.font]));
          return {baseFont, initialFonts};
        });
        for (const scale of [1, 2]) {
          await test.step(`Verify native selectors and document width at ${scale}x text size`, async () => {
            if (scale === 2) {
              await page.addStyleTag({content: `html {font-size: ${baseFont * 2}px !important;}`});
              await page.waitForFunction((size) => parseFloat(getComputedStyle(document.documentElement).fontSize) === size, baseFont * 2);
              // Root style and native/inherited text can settle in different frames.
              // Preserve each control's own type scale (including 0.9rem), rather
              // than requiring this implementation's chosen 1rem font.
              await expect.poll(async () => (await geometry(page)).every((control) =>
                control.font >= (initialFonts.get(control.id) ?? control.font) * 2 - 0.1,
              ), {message: 'each native selector doubles its own text size'}).toBe(true);
            }
            await page.evaluate(() => new Promise(requestAnimationFrame));
            const controls = await geometry(page);
            expect(controls.length).toBeGreaterThan(0);
            const problems = controls.filter((control) =>
              control.height < 44 ||
              control.height < control.contentMinimum - 0.5 ||
              control.x < -1 || control.right > width + 1,
            );
            expect(problems, `native select boxes at ${scale}x: ${JSON.stringify(controls)}`).toEqual([]);
            expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${scale}x document width`).toBeLessThanOrEqual(1);
          });
        }
        // Operate the real native element after enlarging it. WebKit's headless
        // OS picker does not accept ArrowDown/Enter, so its tap and DOM selection
        // are checked separately; no physical-iPhone picker claim is made here.
        const control = page.locator(`#${spec.control}`);
        await test.step('Tap the enlarged native selector', async () => {
          await control.tap();
          if (engine === 'chromium') {
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
          }
        });
        await test.step('Select a value and verify its URL and viewport geometry', async () => {
          const next = await control.locator('option:not([disabled])').evaluateAll((options) =>
            (options as HTMLOptionElement[]).find((option) =>
              option.value !== '' && option.value !== 'all' && option.value !== 'any' &&
              option.value !== (option.parentElement as HTMLSelectElement).value)?.value,
          );
          expect(next).toBeDefined();
          await control.selectOption(next!);
          await expect(control).toHaveValue(next!);
          await expect.poll(() => new URL(page.url()).searchParams.get(spec.param)?.toLowerCase()).toBe(next!.toLowerCase());
          const selected = await control.boundingBox();
          expect(selected!.x).toBeGreaterThanOrEqual(-1);
          expect(selected!.x + selected!.width).toBeLessThanOrEqual(width + 1);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
        });
      } finally {
        await test.step('Close mobile context', () => context.close());
      }
    });
  }
}
