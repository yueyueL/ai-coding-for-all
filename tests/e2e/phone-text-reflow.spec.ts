import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Round 4 (BA1, BA4, BA5): at 200% text on a 390px phone (WCAG 1.4.4, 1.4.10)
// strings that never wrap ran past the right edge and the page scrolled
// sideways: a tool's "Open gemini.google.com ↗" button and its "Source: …"
// link (477px), an organization's row labels such as "Cloud agents that hand
// back a pull request" (563px), the Student Pack's "Student offer" in a fixed
// two-column facts grid (420px), Explore's "How the areas connect" (509px), and
// the full path's stage time (400px). Each fix wraps a string only when it
// cannot fit, so normal text keeps its layout; this file is the guard against
// the class of failure coming back. "200% text" is set after hydration, as
// navbar-text-reflow.spec and doc-page-header.spec set it.

const WIDTH = 390;

const PAGES = [
  // BA1: a tool's limits, its Open button; an organization's row labels and limits.
  'docs/tools/chat-assistants/gemini',
  'docs/tools/chat-assistants/deepseek',
  'docs/tools/editors/google-antigravity',
  'docs/tools/chat-assistants/chatgpt',
  'made-by/google',
  'made-by/anthropic-and-claude',
  'made-by/hugging-face',
  // BA4: an entry's and a tool's facts.
  'docs/opportunities/students/github-student-developer-pack',
  'docs/tools/editors/github-copilot',
  'docs/learn/courses/ai-and-ml/hugging-face-llm-course',
  // BA5: Explore's connections, the full path's stage heads.
  'explore',
  'docs/start-here/paths/the-full-path',
  // Round 4c: every area guide. Its tabs and locator (BA5), its title row
  // ("customization" alone is wider than the 326px title line at 200%), and
  // RAG's "A practice, not a product" tags.
  'explore/ai-assisted-coding',
  'explore/ai-agents',
  'explore/mcp-and-tools',
  'explore/llm-foundations',
  'explore/machine-learning',
  'explore/ai-safety-security',
  'explore/data-and-sql',
  'explore/coding-with-a-disability',
  'explore/building-accessible-software',
  'explore/prompt-engineering',
  'explore/model-customization',
  'explore/ai-evaluation',
  'explore/programming-foundations',
  'explore/web-development',
  'explore/software-engineering-practice',
  'explore/devops-deployment',
  'explore/career-and-community',
  'explore/rag-and-data',
  // Whole-site round, review 2 (2026-11-12): the Opportunities Navigator's
  // landing ("Also for … School pupils and young people 45" as one
  // unbreakable piece ran to 476px), an audience page and Closing soon.
  'opportunity-navigator',
  'opportunity-navigator/for/students',
  'closing-soon',
];

async function doubleText(page: Page): Promise<void> {
  await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

for (const route of PAGES) {
  test(`${route}: no sideways scroll at 200% text on a ${WIDTH}px phone`, async ({page}) => {
    await page.setViewportSize({width: WIDTH, height: 844});
    await gotoHydrated(page, route);
    await doubleText(page);
    const overflow = await page.evaluate((width) => {
      const wide = [...document.querySelectorAll('main *')]
        .filter((element) => element.getBoundingClientRect().right > width + 0.5)
        // Rows built to scroll sideways (tab strips, tables) hold their own overflow.
        .filter((element) => {
          for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            const {overflowX} = getComputedStyle(parent);
            if (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'hidden' || overflowX === 'clip') return false;
          }
          return true;
        })
        .slice(0, 3)
        .map((element) => `${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().slice(0, 40)}" to ${Math.round(element.getBoundingClientRect().right)}`);
      return {scrollWidth: document.documentElement.scrollWidth, wide};
    }, WIDTH);
    expect(overflow.scrollWidth, `${route} is ${overflow.scrollWidth}px wide: ${overflow.wide.join('; ')}`).toBeLessThanOrEqual(WIDTH);
  });
}

// Review 2026-11-12: an open word's card (its "On the map" areas, its cost)
// and an open area ran past a phone's edge at 200% text. Opened, at both
// phone widths, the page keeps to the screen.
for (const width of [320, 390]) {
  for (const route of ['explore?node=entry%3Achatgpt', 'explore?node=entry%3Aclaude', 'explore?node=topic%3Amodel-customization']) {
    test(`${route}: an open word keeps to a ${width}px phone at 200% text`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      await gotoHydrated(page, route);
      await expect(page.locator('[data-discovery-center]')).toBeVisible();
      await doubleText(page);
      const sizes = await page.evaluate(() => ({scrollWidth: document.documentElement.scrollWidth, innerWidth}));
      expect(sizes.scrollWidth, `${route} at ${width}px`).toBe(sizes.innerWidth);
    });
  }
}

// BA4: at doubled text the facts take one column and break between words; at
// normal text they keep the round-2/3 two aligned columns, on a phone and in
// the ~510px entry header of a 1024px laptop with the sidebar open.
test('facts: two columns at normal text, one at 200% with no word split', async ({page}) => {
  const facts = '[data-tool-facts], .resource-meta[class*="line"]';
  const read = () => page.locator(facts).first().evaluate((list) => {
    const columns = new Set([...list.children].map((fact) => Math.round(fact.getBoundingClientRect().left))).size;
    const split: string[] = [];
    for (const value of list.querySelectorAll('dd')) {
      const walker = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const match of node.textContent!.matchAll(/[\p{L}\p{N}]+/gu)) {
          const range = document.createRange();
          range.setStart(node, match.index!);
          range.setEnd(node, match.index! + match[0].length);
          const lines = new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top)));
          if (lines.size > 1) split.push(match[0]);
        }
      }
    }
    return {columns, split};
  });
  for (const route of ['docs/opportunities/students/github-student-developer-pack', 'docs/tools/editors/github-copilot']) {
    for (const width of [320, 390]) {
      await page.setViewportSize({width, height: 844});
      await gotoHydrated(page, route);
      // CHANGED 2026-11-11: a tool page's facts are a sheet, one row per
      // fact (label beside value) on a phone; an entry header keeps two.
      const expected = route.startsWith('docs/tools/') ? 1 : 2;
      expect((await read()).columns, `${route} at ${width}px: ${expected} aligned column(s)`).toBe(expected);
    }
    await doubleText(page);
    const enlarged = await read();
    expect(enlarged.columns, `${route} at 200%: one column`).toBe(1);
    expect(enlarged.split, `${route} at 200%: no word split across lines`).toEqual([]);
  }
  await page.setViewportSize({width: 1024, height: 844});
  await gotoHydrated(page, 'docs/opportunities/students/github-student-developer-pack');
  expect((await read()).columns, 'an entry header on a 1024px laptop: two columns').toBe(2);
});

// BA5: an area guide's Try it / Learn / Research / Access row stays one row at
// normal phone widths; at 200% a tab that cannot fit moves to the next row
// whole instead of reading "Acce" at the edge or breaking "Try it" inside it.
test('an area guide\'s tabs wrap whole at 200% text and keep one row at normal text', async ({page}) => {
  const tabs = page.locator('[role="tablist"]:has([role="tab"]) [role="tab"]');
  const read = () => tabs.evaluateAll((all) => all.map((tab) => {
    const box = tab.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(tab);
    return {top: Math.round(box.top), right: box.right, lines: new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top))).size, clipped: tab.scrollWidth > tab.clientWidth + 1};
  }));
  for (const width of [320, 430]) {
    await page.setViewportSize({width, height: 844});
    await gotoHydrated(page, 'explore/ai-assisted-coding');
    const normal = await read();
    expect(normal.length).toBe(4);
    expect(new Set(normal.map((tab) => tab.top)).size, `one row at ${width}px`).toBe(1);
  }
  await page.setViewportSize({width: WIDTH, height: 844});
  await gotoHydrated(page, 'explore/ai-assisted-coding');
  await doubleText(page);
  for (const [index, tab] of (await read()).entries()) {
    expect(tab.right, `tab ${index + 1} inside the screen`).toBeLessThanOrEqual(WIDTH);
    expect(tab.lines, `tab ${index + 1} on one line`).toBe(1);
    expect(tab.clipped, `tab ${index + 1} not cut`).toBe(false);
  }
});

// Round 4c: on a laptop at 200% text, Closing soon's 18.5rem side column took
// 592px of a 1024px screen and left each day's rows 8px, so a row read one
// letter a line and the page ran to 1119px. The side and the list now stack
// when the list would be narrower than 28rem; at normal text they stay side
// by side with the filters docked.
test('closing soon: the list keeps a readable width at 200% text on a laptop', async ({page}) => {
  const side = page.locator('section[aria-label="Choose what to show"]');
  const rows = page.locator('[data-day] ol').first();
  await page.setViewportSize({width: 1024, height: 844});
  await gotoHydrated(page, 'closing-soon');
  const normalSide = (await side.boundingBox())!;
  const normalRows = (await rows.boundingBox())!;
  expect(normalRows.x, 'normal text: the list beside the filters').toBeGreaterThan(normalSide.x + normalSide.width);
  expect(await side.evaluate((element) => getComputedStyle(element).position), 'normal text: the filters dock').toBe('sticky');
  for (const width of [997, 1024]) {
    await page.setViewportSize({width, height: 844});
    await gotoHydrated(page, 'closing-soon');
    await doubleText(page);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, `${width}px at 200%: no sideways scroll`).toBeLessThanOrEqual(width);
    const rowsWidth = (await rows.boundingBox())!.width;
    expect(rowsWidth, `${width}px at 200%: a day's rows at least 15rem (480px) wide`).toBeGreaterThanOrEqual(480);
  }
});

// Re-pinned 2026-11-11: Explore's head is its title, one line and Find a
// word (the two jumps went with the second and third introductions); the
// box must stay inside the header's column and a full target at 200% text.
test('Explore\'s Find a word stays inside the header column at 200% text', async ({page}) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({width, height: 844});
    await gotoHydrated(page, 'explore');
    await doubleText(page);
    const find = await page.getByRole('combobox', {name: 'Find a word', exact: true}).evaluate((input) => {
      const row = input.closest('header')!.getBoundingClientRect();
      const box = input.parentElement!.getBoundingClientRect();
      return {past: Math.round(box.right - row.right), left: Math.round(box.left - row.left), height: box.height};
    });
    expect(find.past, `${width}px: Find a word ends inside the header column`).toBeLessThanOrEqual(0);
    expect(find.left, `${width}px: and starts inside it`).toBeGreaterThanOrEqual(0);
    expect(find.height, `${width}px: still a 44px target`).toBeGreaterThanOrEqual(44);
  }
});
