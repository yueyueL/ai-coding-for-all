import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// ADDED 2026-10-25 (polish round 2, DOC-1 / DOCS-2 / DOCS-3 / FOOT-1).
//
// A lesson's first phone screen was metadata and controls: a fact box that
// said "Cost: Free · Language: English" on every hub-written page (126 of
// 129), then "Ask an AI about this page" and "On this page" as two stacked
// full-width rows. The first sentence of "Debugging with AI" sat about 550
// CSS px down a 844px screen. These pin the intended header:
// - hub-written pages (no `source`) state their level as a one-line byline,
//   without the two constant facts; a tutorial keeps its "Tutorial status"
//   (validate-build.mjs requires it in the rendered metadata);
// - entries with a source keep the fact box (docs-pages.spec.ts pins that);
// - on a phone the two page controls share one row;
// - prompts and expected output wrap on a phone, and Copy is drawn there;
// - the phone footer sets its groups side by side.

const SKILL = 'docs/skills/debugging-with-ai';
const TUTORIAL = 'docs/tutorials/model-backed-apps/call-one-model-safely';
const ESTABLISHED = 'docs/tutorials/first-steps/your-first-conversation-with-an-ai';

async function top(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
}

test.describe('a hub-written page opens with the lesson, not a fact box', () => {
  test('the skill page states its level in a byline, without the constant facts', async ({page}) => {
    await page.goto(SKILL);
    const header = page.locator('article header [data-entry-header]');
    await expect(header).toHaveCount(1);
    await expect(header).toHaveAttribute('data-entry-byline', '');
    await expect(header.locator('dt', {hasText: /^Level$/})).toHaveCount(1);
    await expect(header.locator('dd').first()).toHaveText('Newcomer');
    await expect(header.locator('dt', {hasText: /^Cost$/})).toHaveCount(0);
    await expect(header.locator('dt', {hasText: /^Language$/})).toHaveCount(0);
    // Still ignored by the search index, like every fact strip.
    await expect(header.locator('dl.resource-meta')).toHaveCount(1);
  });

  // A tutorial's byline keeps its status next to its check date:
  // validate-build.mjs requires "Tutorial status" in the rendered metadata.
  test('a tutorial states its status and check date in its byline', async ({page}) => {
    await page.goto(TUTORIAL);
    const header = page.locator('article header [data-entry-header]');
    await expect(header.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
    await expect(header).toContainText('Tutorial status');
    await expect(header).toContainText('Experimental');
    await page.goto(ESTABLISHED);
    const plain = page.locator('article header [data-entry-header]');
    await expect(plain).toHaveCount(1);
    await expect(plain).toContainText('Established');
  });
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});

  test('"On this page" and "Ask an AI" share one row, and the lesson starts on the first screen', async ({page}) => {
    await gotoHydrated(page, SKILL);
    const outline = (await page.locator('[data-doc-page-controls] > [data-mobile-doc-outline]').boundingBox())!;
    const ask = (await page.locator('[data-doc-page-controls] > .copy-page-actions > summary').boundingBox())!;
    expect(Math.abs(outline.y - ask.y), 'the two controls sit on one row').toBeLessThanOrEqual(2);
    expect(ask.x, '"Ask an AI" ends the row').toBeGreaterThan(outline.x + outline.width);
    expect(ask.height).toBeGreaterThanOrEqual(44);
    const firstParagraph = await top(page, 'article .markdown > p');
    expect(firstParagraph, 'the first sentence of the lesson is on the first phone screen').toBeLessThan(844 - 60);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('the open outline drops over the page at the row\'s width and a choice closes it', async ({page}) => {
    await gotoHydrated(page, SKILL);
    const outline = page.locator('[data-mobile-doc-outline]');
    await outline.locator('summary').tap();
    const list = outline.locator('nav');
    await expect(list).toBeVisible();
    const row = (await page.locator('[data-doc-page-controls]').boundingBox())!;
    const box = (await list.boundingBox())!;
    expect(box.width, 'the list is wider than the outline control alone').toBeGreaterThan(row.width * 0.9);
    await list.getByRole('link', {name: 'Practice', exact: true}).tap();
    await expect(outline).not.toHaveAttribute('open');
    await expect(page.locator('#practice')).toBeInViewport();
  });

  test('prompts and expected output wrap, commands scroll, and Copy is drawn without hover', async ({page}) => {
    await gotoHydrated(page, TUTORIAL);
    const blocks = await page.locator('.theme-code-block').evaluateAll((els) => els.map((el) => {
      const pre = el.querySelector('pre')!;
      const copy = el.querySelector('button')!;
      const box = copy.getBoundingClientRect();
      return {
        text: el.classList.contains('language-text'),
        overflow: pre.scrollWidth > pre.clientWidth + 1,
        opacity: Number(getComputedStyle(copy).opacity),
        size: Math.min(box.width, box.height),
      };
    }));
    const prose = blocks.filter((block) => block.text);
    expect(prose.length, 'the tutorial still has text blocks').toBeGreaterThan(0);
    expect(prose.filter((block) => block.overflow), 'a text block runs off the edge').toEqual([]);
    for (const block of blocks) {
      expect(block.opacity, 'Copy is visible on a touch screen').toBe(1);
      expect(block.size).toBeGreaterThanOrEqual(44);
    }
  });

  test('scrolled to its end, no line of a command sits under Copy or the wrap toggle', async ({page}) => {
    await gotoHydrated(page, TUTORIAL);
    const covered = await page.locator('.theme-code-block').evaluateAll((blocks) => blocks.flatMap((block, i) => {
      const pre = block.querySelector('pre')!;
      const group = block.querySelector('[class*="buttonGroup"]')!;
      pre.scrollLeft = pre.scrollWidth;
      const buttons = group.getBoundingClientRect();
      const hits: string[] = [];
      for (const line of block.querySelectorAll('.token-line')) {
        const range = document.createRange();
        range.selectNodeContents(line);
        for (const rect of range.getClientRects()) {
          const level = rect.bottom > buttons.top + 1 && rect.top < buttons.bottom - 1;
          if (rect.width > 0 && level && rect.right > buttons.left + 1) hits.push(`block ${i}: ${line.textContent!.slice(-20)}`);
        }
      }
      pre.scrollLeft = 0;
      return hits;
    }));
    expect(covered).toEqual([]);
  });

  test('the sticky row has a hairline lower edge', async ({page}) => {
    await gotoHydrated(page, SKILL);
    const row = page.locator('[data-doc-page-controls]');
    await expect(row).toHaveCSS('position', 'sticky');
    await expect(row).toHaveCSS('box-shadow', /1px 0px 0px/);
  });

  // Since 2026-11-11 the footer is the header's six subjects (29 links): on a
  // phone the groups sit three across in the header's order, in rows whose
  // titles share a baseline (Start here · Tools · Learn, then People ·
  // Opportunities, then Explore & project across the width), each link one
  // 44px row. Two columns could not stay within the screen (15 rows of 44px
  // before any title: 956px at 390 in the first cut); the footer is still
  // under one phone screen, where FOOT-1 put it (it was 1,114px).
  test('the footer sets its groups in level rows, each link a 44px target', async ({page}) => {
    await page.goto('docs/help');
    // The site footer, not the doc footer above it that holds "Edit this page".
    const footer = page.locator('footer.theme-layout-footer');
    const height = (await footer.boundingBox())!.height;
    expect(height, 'the footer is under one phone screen').toBeLessThan(844);
    const titles = await footer.locator('.footer__title').evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return {text: node.textContent!.trim(), left: Math.round(box.left), top: Math.round(box.top), height: box.height};
    }));
    expect(titles.map((title) => title.text)).toEqual(['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore & project']);
    expect(new Set(titles.map((title) => title.left)).size, 'three columns at 390').toBe(3);
    const rows = [titles.slice(0, 3), titles.slice(3, 5), titles.slice(5)];
    for (const row of rows) {
      expect(new Set(row.map((title) => title.top)).size, `${row.map((title) => title.text).join(' · ')}: one baseline`).toBe(1);
    }
    expect(rows[0]![0]!.top).toBeLessThan(rows[1]![0]!.top);
    expect(rows[1]![0]!.top).toBeLessThan(rows[2]![0]!.top);
    for (const title of titles) expect(title.height, `${title.text}: one line`).toBeLessThan(30);
    for (const link of await footer.locator('.footer__link-item').all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
});

// At 200% text the two controls wrap onto two rows, and a sticky two-row band
// held about 40% of a phone screen while reading. A wrapped row stays in flow.
test.describe('at 200% text on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});

  test('the wrapped row of page controls does not stick', async ({page}) => {
    await gotoHydrated(page, SKILL);
    const row = page.locator('[data-doc-page-controls]');
    await expect(row).toHaveCSS('position', 'sticky');
    await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
    await expect(row).toHaveAttribute('data-wrapped', '');
    await expect(row).not.toHaveCSS('position', 'sticky');
    // In flow and not offset: it neither leaves a gap under the header nor
    // covers the first block of the lesson.
    const gaps = await row.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return {above: box.top - el.previousElementSibling!.getBoundingClientRect().bottom,
        below: el.nextElementSibling!.getBoundingClientRect().top - box.bottom};
    });
    expect(Math.abs(gaps.above)).toBeLessThanOrEqual(1);
    expect(gaps.below).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => window.scrollTo({top: 2000, behavior: 'instant'}));
    await expect(row).not.toBeInViewport();
  });
});
