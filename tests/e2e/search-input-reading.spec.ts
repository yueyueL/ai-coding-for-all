import {test, expect, chromium, webkit, type Locator} from '@playwright/test';
import {gotoHydrated} from './helpers';

const LONG_QUERY = 'build a small website with tests';

async function inputGeometry(input: Locator) {
  return input.evaluate((element: HTMLInputElement) => {
    const style = getComputedStyle(element), rect = element.getBoundingClientRect();
    const root = element.closest('.navbar__search')!;
    const clear = root.querySelector<HTMLButtonElement>('button[aria-label="Clear the search"]')!;
    const icon = root.querySelector<SVGElement>('svg[viewBox="0 0 16 16"]')!;
    // A detached canvas does not inherit the input's complete shaping context.
    // Linux WebKit measured this query 3.89px wider at 16px than its actual
    // DOM/native text. Measure DOM text with the same typography instead of
    // combining that unrelated canvas advance with the native scrollLeft.
    const canvas = document.createElement('canvas').getContext('2d')!;
    canvas.font = style.font;
    const typography = ['font', 'fontKerning', 'fontStretch', 'fontOpticalSizing',
      'fontVariantLigatures', 'fontVariantCaps', 'fontVariantNumeric',
      'fontVariantEastAsian', 'fontVariantAlternates', 'fontVariantPosition',
      'fontFeatureSettings', 'fontVariationSettings', 'fontSizeAdjust',
      'textRendering', 'letterSpacing', 'wordSpacing', 'textTransform',
      'direction', 'writingMode', 'textOrientation'] as const;
    const measure = document.createElement('span');
    measure.setAttribute('aria-hidden', 'true');
    measure.lang = element.closest<HTMLElement>('[lang]')?.lang || document.documentElement.lang;
    measure.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;display:inline-block;width:max-content;max-width:none;min-width:0;white-space:pre;padding:0;border:0;margin:0';
    for (const property of typography) measure.style.setProperty(
      property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`), style[property]);
    document.body.append(measure);
    const range = document.createRange();
    const textWidth = (value: string) => {
      measure.textContent = value;
      range.selectNodeContents(measure);
      return range.getBoundingClientRect().width;
    };
    const selection = element.selectionStart ?? 0;
    let shortTextWidth: number, fullTextWidth: number, prefixWidth: number;
    try {
      shortTextWidth = textWidth('AI');
      fullTextWidth = textWidth(element.value);
      prefixWidth = textWidth(element.value.slice(0, selection));
    } finally { measure.remove(); }
    const left = rect.x + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const right = rect.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    const caret = left + prefixWidth - element.scrollLeft;
    const box = (target: Element) => {const r = target.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom};};
    return {
      input: box(element), clear: box(clear), icon: box(icon),
      left, right, availableText: right - left,
      shortTextWidth, fullTextWidth,
      canvasFullTextWidth: canvas.measureText(element.value).width,
      canvasCaret: left + canvas.measureText(element.value.slice(0, selection)).width - element.scrollLeft,
      typography: Object.fromEntries(typography.map(property => [property, style[property]])),
      caret, selection, scrollLeft: element.scrollLeft,
      fontSize: parseFloat(style.fontSize), value: element.value,
      focused: document.activeElement === element,
      logo: box(document.querySelector('.navbar__logo')!),
      toggle: box(document.querySelector('.navbar__toggle')!),
    };
  });
}

for (const [engineName, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  for (const width of [360, 390, 430]) {
    for (const textPercent of [100, 200]) {
      test(`${engineName} ${width}px ${textPercent}%: phone search keeps readable query and native caret space`, async ({}, info) => {
        const browser = await engine.launch();
        const context = await browser.newContext({baseURL: String(info.project.use.baseURL), viewport: {width, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
        const page = await context.newPage();
        try {
          await gotoHydrated(page, '');
          const input = page.locator('input.navbar__search-input');
          // A phone reader opens the collapsed field with a native tap before
          // entering text; do not skip that interaction with programmatic focus.
          await input.tap();
          await expect(input).toBeFocused();
          await input.fill('AI');
          await expect(page.getByRole('button', {name: 'Clear the search', exact: true})).toBeVisible();
          if (textPercent === 200) {
            await page.evaluate(() => document.documentElement.style.fontSize = '200%');
            await expect.poll(() => input.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBe(32);
          }
          // WebKit can report no animations before its first opening style
          // commit. Give that commit two frames, then keep the same settled
          // transition check and every text/target/caret assertion below.
          await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
          await expect(input).toBeFocused();
          await expect.poll(() => input.evaluate(e => e.getAnimations().filter(a => 'transitionProperty' in a && a.playState === 'running').length), 'judge the settled focused field, not its opening transition').toBe(0);
          const short = await inputGeometry(input);
          await info.attach('short-query-geometry', {body: JSON.stringify(short, null, 2), contentType: 'application/json'});
          expect(short.fontSize, 'reader text retains its requested size').toBe(textPercent === 200 ? 32 : 16);
          expect(short.availableText, 'AI and its caret fit in the actual text region after icon/Clear padding').toBeGreaterThanOrEqual(short.shortTextWidth + 4);
          expect(short.clear.width, 'Clear remains a phone-sized target').toBeGreaterThanOrEqual(44);
          expect(short.clear.height).toBeGreaterThanOrEqual(44);
          expect(short.icon.right + 4, 'the decorative icon leaves the text region clear').toBeLessThanOrEqual(short.left);
          expect(short.right, 'text does not extend underneath Clear').toBeLessThanOrEqual(short.clear.x);
          expect(short.input.x, 'input retains the navbar logo gap').toBeGreaterThanOrEqual(short.logo.right + 7);
          expect(short.logo.x).toBeGreaterThanOrEqual(short.toggle.right);
          expect(short.input.right).toBeLessThanOrEqual(width);
          expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))).toBeLessThanOrEqual(width);

          await input.fill(LONG_QUERY);
          await expect(page.getByRole('button', {name: 'Clear the search', exact: true})).toBeVisible();
          // Actual unmodified native caret movement; Home/End are not line
          // start/end keys on every host, and modified arrows may be browser
          // history shortcuts. Plain arrows preserve this phone input journey.
          for (let index = 0; index < LONG_QUERY.length; index++) await input.press('ArrowLeft');
          await expect.poll(() => input.evaluate(e => (e as HTMLInputElement).selectionStart)).toBe(0);
          const start = await inputGeometry(input);
          expect(start.caret).toBeGreaterThanOrEqual(start.left - 2);
          expect(start.caret).toBeLessThanOrEqual(start.right + 2);
          expect(start.scrollLeft).toBeLessThanOrEqual(2);
          for (let index = 0; index < LONG_QUERY.length; index++) await input.press('ArrowRight');
          await expect.poll(() => input.evaluate(e => (e as HTMLInputElement).selectionStart)).toBe(LONG_QUERY.length);
          const end = await inputGeometry(input);
          await info.attach('long-query-end-geometry', {body: JSON.stringify(end, null, 2), contentType: 'application/json'});
          expect(end.focused).toBe(true);
          expect(end.value).toBe(LONG_QUERY);
          expect(end.caret, 'the end caret is visible within the real text area').toBeGreaterThanOrEqual(end.left - 2);
          expect(end.caret).toBeLessThanOrEqual(end.right + 2);
          expect(end.scrollLeft, 'a longer query scrolls its text, not the whole page').toBeGreaterThan(0);
          await input.press('Backspace');
          await expect(input).toHaveValue(LONG_QUERY.slice(0, -1));
          await expect(input).toBeFocused();
          const clear = page.getByRole('button', {name: 'Clear the search', exact: true});
          await clear.tap();
          await expect(input).toHaveValue('');
          await expect(input).toBeFocused();
        } finally { await context.close(); await browser.close(); }
      });
    }
  }
}
