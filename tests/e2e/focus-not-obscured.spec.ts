import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// WCAG 2.2 SC 2.4.11, Focus Not Obscured (accessibility review, 2026-11-28).
// These pages stick a second bar under the navbar: a doc page's "On this
// page" row at 996px and below, a tool page's tabs, /people's list header
// (its bar under 997px) with a letter, and the Landscape's filter bar (its
// index bar under 1100px). The page's scroll padding cleared only the navbar,
// so Shift+Tab scrolled the previous control to the navbar's edge, entirely
// behind the bar. Of 70 stops from 30% down the live pages: at 720×450, a
// laptop at 200% zoom, 2 on the handbook, 5 on the fellowships shelf, 2 on
// Claude Code's page and 14 on /people; 3 on the Landscape at 390. A focused
// control now keeps the bar's room above it, a scroll-margin-top keyed on the
// page's own wrapper: src/pages/landscape.module.css, people.module.css,
// src/components/ToolPage/styles.module.css and
// src/theme/DocItem/Content/styles.module.css.
const PAGES = [
  {path: 'docs/handbook', width: 720, height: 450},
  {path: 'docs/opportunities/fellowships-mentorships', width: 720, height: 450},
  {path: 'docs/tools/terminal-agents/claude-code', width: 720, height: 450},
  {path: 'people', width: 720, height: 450},
  {path: 'landscape', width: 390, height: 844},
] as const;

for (const {path, width, height} of PAGES) {
  test(`${width}px /${path}: Shift+Tab never stops on a control hidden behind a sticky bar`, async ({page}) => {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, path);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.3));
    // Start from the first control in the lower half of the screen that takes
    // focus: a link in the closed "On this page" list keeps a box there.
    const started = await page.evaluate(() => {
      for (const element of document.querySelectorAll<HTMLElement>('main a[href], main summary, main button')) {
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.top <= innerHeight * 0.5 || box.top >= innerHeight * 0.9) continue;
        if (!element.checkVisibility()) continue;
        element.focus();
        if (document.activeElement === element) return true;
      }
      return false;
    });
    expect(started, 'a control to start from in the lower half of the screen').toBe(true);
    const hidden: string[] = [];
    for (let press = 0; press < 70; press += 1) {
      await page.keyboard.press('Shift+Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const box = el.getBoundingClientRect();
        // Too small to see at all (a visually hidden control) is another
        // criterion's question; this one asks what covers a visible control.
        if (box.width < 4 || box.height < 4) return null;
        // The centre and two inset corners: the stop is hidden when none of
        // them reaches the control, something inside it or around it.
        const points = [
          [box.left + box.width / 2, box.top + box.height / 2],
          [box.left + 3, box.top + 3],
          [box.right - 3, box.bottom - 3],
        ];
        const seen = points.some(([x, y]) => {
          const hit = document.elementFromPoint(x, y);
          return hit !== null && (hit === el || el.contains(hit) || hit.contains(el));
        });
        if (seen) return null;
        const words = (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
        return `${el.tagName.toLowerCase()} "${words}" at y ${Math.round(box.top)}–${Math.round(box.bottom)}`;
      });
      if (stop) hidden.push(stop);
    }
    expect(hidden, 'focus stops entirely behind a sticky bar').toEqual([]);
  });
}

// The room is kept on the focused control, not as the page's scroll padding,
// which the review proposed: that padding also covered the bars' own
// controls, and focusing one while its bar was stuck scrolled the page away
// (202px on the handbook, 858px for the Landscape's search, 886px for
// /people's). The browser's own nudge under the navbar stays, about 10px.
const BARS = [
  {path: 'docs/handbook', width: 720, height: 450, control: '[data-doc-page-controls] summary'},
  {path: 'landscape', width: 1440, height: 900, control: '#landscape-q'},
  {path: 'people', width: 1440, height: 900, control: '#people-search'},
] as const;

for (const {path, width, height, control} of BARS) {
  test(`${width}px /${path}: focusing a control in the stuck bar leaves the page where it is`, async ({page}) => {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, path);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.3));
    const moved = await page.evaluate((selector) => {
      const target = document.querySelector<HTMLElement>(selector)!;
      const before = window.scrollY;
      target.focus();
      return {focused: document.activeElement === target, by: Math.round(Math.abs(window.scrollY - before))};
    }, control);
    expect(moved.focused, `${control} took focus`).toBe(true);
    expect(moved.by, `focusing ${control} scrolled the page`).toBeLessThanOrEqual(16);
  });
}

// A stuck A–Z letter on /people is a bar's own control too: its link ("B:
// back to the A–Z letters") sits on the letter's sticky line, under the list
// header. With the page's 5rem, Tab onto it after a jump with the A–Z strip
// scrolled the list 46px (34px under 997px), and the previous letter slid in
// above it (final review, 2026-11-28).
for (const {width, height} of [
  {width: 1440, height: 900},
  {width: 720, height: 450},
]) {
  test(`${width}px /people: Tab onto a stuck letter's own link leaves the list where it is`, async ({page}) => {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, 'people');
    const jump = page.locator('nav[aria-label="Jump to a letter"] a:nth-child(2)');
    const href = (await jump.getAttribute('href'))!;
    expect(href, 'a letter link').toMatch(/^#people-letter-/);
    await jump.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    const before = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Tab');
    await expect(page.locator(`${href} a`)).toBeFocused();
    const after = await page.evaluate(() => window.scrollY);
    expect(Math.round(Math.abs(after - before)), `Tab onto ${href}'s link scrolled the list`).toBeLessThanOrEqual(16);
  });
}
