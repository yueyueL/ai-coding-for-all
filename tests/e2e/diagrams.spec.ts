import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// CHANGED 2026-10-27 (round 2, entries-docs; SITE-REVIEW.md item 10): a
// diagram is never cut off at the column's edge. Before, a wide drawing ran
// past the column in a scroll region (41 of 45 diagrams on a 390px phone,
// /docs/skills even at 1440) and a phone reader met it cut mid-word. Now
// (src/theme/Mermaid): a drawing that fits stays at its natural size; one at
// least 75% of its width is scaled to the column; a narrower column gets the
// diagram's own sentence first ("In words: …"), the whole drawing scaled as
// an overview, and "View full size", which sets it at natural size in a
// labelled, keyboard-reachable scroll region. History: ec73de2 stopped
// theme-mermaid shrinking a 1748px diagram to ~4px labels with no way to read
// it; the full-size view keeps that promise one click away.

// 1,379px at its natural size.
const WIDE_DIAGRAM_PAGE = 'docs/handbook/understand/where-data-lives';

for (const width of [360, 390, 800, 1440]) {
  test(`${width}px: a wide diagram reads first in words, fits the column, and opens at full size`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, WIDE_DIAGRAM_PAGE);
    const figure = page.locator('[data-mermaid-mode]').first();
    // Client-side mermaid must produce an <svg>; raw source text means the
    // render failed and readers see code.
    await expect(figure.locator('svg')).toHaveCount(1, {timeout: 15_000});
    await expect(page.locator('.language-mermaid')).toHaveCount(0);
    await expect(figure).toHaveAttribute('data-mermaid-mode', 'overview');
    const words = figure.locator('[data-mermaid-words]');
    await expect(words).toContainText('In words:');
    const region = figure.locator('.mermaid-scroll');
    // The overview is not a focus stop: nothing in it scrolls.
    await expect(region).not.toHaveAttribute('tabindex', /.*/);
    const fits = await region.evaluate((el) => ({
      column: el.clientWidth,
      scroll: el.scrollWidth,
      svg: el.querySelector('svg')!.getBoundingClientRect().width,
    }));
    expect(fits.scroll, 'nothing is cut at the edge').toBeLessThanOrEqual(fits.column + 1);
    expect(fits.svg).toBeLessThanOrEqual(fits.column + 1);
    // The words come before the drawing.
    const wordsBox = (await words.boundingBox())!;
    const svgBox = (await figure.locator('svg').boundingBox())!;
    expect(wordsBox.y).toBeLessThan(svgBox.y);

    // One state, said by the label (refinement, critique fix 7): no
    // aria-pressed beside a label that already changes.
    const toggle = figure.getByRole('button', {name: 'View full size'});
    await expect(toggle).not.toHaveAttribute('aria-pressed', /.*/);
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(figure).toHaveAttribute('data-mermaid-mode', 'full');
    await expect(region).toHaveAttribute('tabindex', '0');
    await expect(region).toHaveAttribute('role', 'group');
    // The opened region takes focus: a keyboard reader pans it at once.
    await expect(region).toBeFocused();
    const natural = await figure.locator('svg').evaluate((el) => el.getBoundingClientRect().width);
    // In full size the drawing is not shrunk below its natural width.
    expect(natural).toBeGreaterThan(1300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page itself does not scroll sideways').toBe(true);
    await region.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await figure.getByRole('button', {name: 'Fit to the page'}).click();
    await expect(figure).toHaveAttribute('data-mermaid-mode', 'overview');
  });
}

test('a diagram that fits keeps its natural size and takes no tab stop', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  // A top-down diagram, 619px at its natural size (2026-09-23).
  await gotoHydrated(page, 'docs/handbook/practice/where-your-code-goes');
  const figure = page.locator('[data-mermaid-mode]').first();
  await expect(figure.locator('svg')).toHaveCount(1, {timeout: 15_000});
  await expect(figure).toHaveAttribute('data-mermaid-mode', 'fits');
  await expect(figure.locator('[data-mermaid-words]')).toHaveCount(0);
  await expect(figure.locator('[data-mermaid-toggle]')).toHaveCount(0);
  await expect(figure.locator('.mermaid-scroll')).not.toHaveAttribute('tabindex', /.*/);
});

test.describe('dark', () => {
  test.use({colorScheme: 'dark'});
  test('diagram page works in dark mode', async ({page}) => {
    // The site's default theme choice is "system", so emulating the OS
    // colour scheme is the honest way to get dark — not poking localStorage,
    // whose key belongs to the framework and changes between versions.
    await page.goto(WIDE_DIAGRAM_PAGE);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.mermaid-scroll svg').first()).toBeVisible({
      timeout: 15_000,
    });
  });
});

// Round 3 (S7/P16/E17): the browser box's title ran to two lines, and Mermaid
// reserves room for one, so its second line sat half under "Client-side
// check" in both themes. Each box's title is one line, clear of every node.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`${colorScheme}: a box's title on the where-data-lives diagram is one line and covers no node`, async ({page}) => {
    await page.emulateMedia({colorScheme});
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, WIDE_DIAGRAM_PAGE);
    const svg = page.locator('[data-mermaid-mode] svg').first();
    await expect(svg).toHaveCount(1, {timeout: 15_000});
    const {labels, nodes} = await svg.evaluate((element) => {
      const box = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect;
      // The overview scales the drawing to the column: heights are compared
      // at the drawing's own size.
      const scale = element.getBoundingClientRect().width / (element as SVGSVGElement).viewBox.baseVal.width;
      return {
        labels: [...element.querySelectorAll('g.cluster .cluster-label')].map((el) => ({text: el.textContent!.trim(), size: parseFloat(getComputedStyle(el.querySelector('span, p, div, text') ?? el).fontSize) * scale, ...box(el)})),
        nodes: [...element.querySelectorAll('g.node')].map((el) => ({text: el.textContent!.trim(), ...box(el)})),
      };
    });
    expect(labels.length).toBeGreaterThanOrEqual(2);
    for (const label of labels) {
      expect(label.height, `"${label.text}" is one line`).toBeLessThan(label.size * 1.9);
      for (const node of nodes) {
        const apart = label.right <= node.left || node.right <= label.left || label.bottom <= node.top || node.bottom <= label.top;
        expect(apart, `"${label.text}" covers "${node.text}"`).toBe(true);
      }
    }
  });
}
