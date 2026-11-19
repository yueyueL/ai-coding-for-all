import {test, expect, type Page} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gotoHydrated} from './helpers';

// As explore-graph.ts loads it: js-yaml ships no type declarations here.
const yaml = createRequire(path.join(process.cwd(), 'package.json'))('js-yaml') as {load: (source: string) => unknown};

// ADDED 2026-10-27 (round 2, entries-docs): course and opportunity entries,
// the docs section indexes, the guided path page and /updates
// (SITE-REVIEW.md items 3, 4, 5, 7, 8, 9, 10, 12, 21).

function frontMatter(docPath: string): Record<string, unknown> {
  const file = path.join(process.cwd(), `${docPath}.md`);
  const head = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
  return (yaml.load(head![1]) ?? {}) as Record<string, unknown>;
}

const PACK = 'docs/opportunities/students/github-student-developer-pack';
const LFX = 'docs/opportunities/fellowships-mentorships/lfx-mentorship-linux-foundation';
const COURSE = 'docs/learn/courses/ai-and-ml/hugging-face-llm-course';

async function top(page: Page, selector: string): Promise<number> {
  return (await page.locator(selector).first().boundingBox())!.y;
}

for (const width of [390, 1440]) {
  test(`${width}px: an opportunity entry names its maker, then who and where, then Open with its check`, async ({page}) => {
    await page.setViewportSize({width, height: width < 900 ? 844 : 900});
    await gotoHydrated(page, PACK);
    const header = page.locator('article header [data-entry-header]');
    // The maker, named and linked back to the organization page that lists
    // the entry (SITE-REVIEW.md item 3), first in the facts line.
    const maker = header.locator('[data-entry-facts] [data-entry-maker]');
    await expect(maker).toHaveText('GitHub');
    await expect(maker).toHaveAttribute('href', /\/made-by\/github$/);
    await expect(header.locator('[data-entry-facts] > div').first()).toHaveAttribute('data-fact', 'made-by');
    // The cost is the site's one cost label: the word after a dot.
    await expect(header.locator('[data-fact="cost"] [data-cost="student"]')).toHaveText('Student offer');
    // Who and where, in the record's own words, before the Open button.
    const who = header.locator('[data-entry-who]');
    await expect(who.getByRole('heading', {name: 'Who and where'})).toHaveCount(1);
    await expect(who.locator('[data-who="who"]')).toHaveText('Students');
    await expect(who.locator('[data-who="terms"]')).toHaveText('You must be at least 13 and enrolled in a degree- or diploma-granting program.');
    await expect(who.locator('[data-who="where"]')).toHaveText(String(frontMatter(PACK).access_region));
    const official = header.locator('[data-entry-official]');
    expect(await top(page, 'article header [data-entry-who]')).toBeLessThan((await official.boundingBox())!.y);
    // The check date travels with the button: beside it on a laptop, under
    // it on a phone, in the site's date format.
    const checked = header.locator('[data-entry-official] ~ p, [data-entry-official] + p').first();
    await expect(checked).toContainText('Access checked 27 Aug 2026');
    // Each sentence of the record once: the age sentence moved, not copied.
    const sentence = 'You must be at least 13 and enrolled';
    expect(await page.locator('main').evaluate((main, text) => main.textContent!.split(text).length - 1, sentence)).toBe(1);
    // On a phone the decision and the action are on the first screen.
    if (width < 900) {
      const box = (await official.boundingBox())!;
      expect(box.y + box.height, 'Open is on the first phone screen').toBeLessThanOrEqual(844);
    }
    // The footer's class tag ("Made by a product company") is gone where the
    // header names the maker.
    await expect(page.locator('.theme-doc-footer-tags-row a[href*="/tags/by-product-company"]')).toBeHidden();
  });
}

test('an opportunity with a region only says where; a course with no limit has no block', async ({page}) => {
  await gotoHydrated(page, LFX);
  const who = page.locator('article header [data-entry-who]');
  await expect(who.locator('[data-who="where"]')).toHaveText(String(frontMatter(LFX).access_region));
  // The region left the details below: printed once.
  await expect(page.locator('article header [data-entry-header] dl').last().locator('dt', {hasText: /^Where$/})).toHaveCount(0);
  await expect(page.locator('article header [data-fact="made-by"]')).toHaveText(/Made by a nonprofit/);
  await gotoHydrated(page, COURSE);
  await expect(page.locator('article header [data-entry-who]')).toHaveCount(0);
  await expect(page.locator('article header [data-entry-maker]')).toHaveText('Hugging Face');
});

// Refinement (critique fix 1): a regional course says where before its
// Open button, in the record's words — "+92 mobile number" was under it.
test('390px: a regional course names its country above Open, once', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  const DIGISKILLS = 'docs/learn/courses/career-and-regional/digiskills-pk';
  await gotoHydrated(page, DIGISKILLS);
  const region = String(frontMatter(DIGISKILLS).access_region);
  const where = page.locator('article header [data-entry-who] [data-who="where"]');
  await expect(where).toHaveText(region);
  expect(await top(page, 'article header [data-entry-who]')).toBeLessThan(await top(page, 'article header [data-entry-official]'));
  expect(await page.locator('main').evaluate((main, text) => main.textContent!.split(text).length - 1, region)).toBe(1);
});

test('an entry ends with its shelf, not Previous and Next among entries', async ({page}) => {
  await gotoHydrated(page, PACK);
  await expect(page.locator('.pagination-nav__link--prev, .pagination-nav__link--next')).toHaveCount(0);
  const back = page.locator('[data-entry-shelf-return] a');
  await expect(back).toContainText('More in');
  await expect(back).toContainText('Student offers');
  await expect(back).toHaveAttribute('href', /\/docs\/opportunities\/students$/);
});

test('/updates is a dated list: the day in the site format, the title, its summary, its kinds', async ({page}) => {
  await gotoHydrated(page, 'updates');
  await expect(page.locator('h1')).toHaveText('Updates');
  const first = page.locator('main ol > li').first();
  await expect(first.locator('time')).toHaveText('17 Oct 2026');
  await expect(first.locator('time')).toHaveAttribute('datetime', '2026-10-17');
  await expect(first.getByRole('heading', {level: 3})).toContainText('Free AI coding in October 2026');
  await expect(first).toContainText('Gemini and v0 trimmed their free plans');
  await expect(first.getByRole('link', {name: 'Free tier'})).toHaveCount(1);
  // No US-style dates anywhere on the list, and no stock left rail.
  await expect(page.locator('main')).not.toContainText(/(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/);
  await expect(page.locator('main aside')).toHaveCount(0);
  await first.getByRole('heading', {level: 3}).getByRole('link').click();
  await expect(page.locator('article header time').first()).toHaveText('17 Oct 2026');
});

// Refinement (critique fix 3): the click after /updates stays in its frame —
// a post, a tag's page and the archive open at /updates' left edge with the
// same rows, and none of them brings back the stock "Recent updates" rail.
test('every page under /updates shares its frame, its rows and its dates', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'updates');
  const left = await page.locator('h1').evaluate((h1) => Math.round(h1.getBoundingClientRect().left));
  const titleSize = await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize);
  await expect(page.locator('[data-page-header]')).not.toContainText('Archive');
  for (const route of ['updates/tags/students', 'updates/archive', 'updates/tags', 'updates/2026/10/17/free-ai-coding-october']) {
    await gotoHydrated(page, route);
    const h1 = page.locator('h1');
    expect(await h1.evaluate((node) => Math.round(node.getBoundingClientRect().left)), `${route}: the title starts where /updates' does`).toBe(left);
    expect(await h1.evaluate((node) => getComputedStyle(node).fontSize), `${route}: one page-title size`).toBe(titleSize);
    await expect(page.getByText('Recent updates')).toHaveCount(0);
    // The site's date format on every list (a post's own prose may say
    // "October 9," — its dateline is checked below). Post titles are the
    // posts' own words ("GitHub Models retires July 30, Amazon Q…"), so the
    // check reads the page with the list's titles set aside, and every date
    // cell must be in the site's format.
    if (!route.includes('/2026/')) {
      const chrome = await page.locator('main').evaluate((main) => {
        const copy = main.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('[data-updates-list] h3').forEach((title) => title.remove());
        return copy.textContent ?? '';
      });
      expect(chrome).not.toMatch(/(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(,| -)/);
      for (const day of await page.locator('[data-updates-list] time').allTextContents()) {
        expect(day.trim(), `${route}: a list date in the site's format`).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
      }
    }
  }
  // A tag's page: the kind as the title, its posts as /updates' rows.
  await gotoHydrated(page, 'updates/tags/students');
  await expect(page.locator('h1')).toHaveText('Students');
  await expect(page.locator('[data-updates-list] li')).toHaveCount(2);
  await expect(page.getByRole('link', {name: 'Read more'})).toHaveCount(0);
  // The archive: newest first inside a year (upstream listed July before October).
  await gotoHydrated(page, 'updates/archive');
  const days = await page.locator('[data-updates-list] time').evaluateAll((times) => times.map((time) => time.getAttribute('datetime')));
  expect(days).toEqual([...days].sort().reverse());
  await expect(page.locator('h2[id="2026"]')).toHaveCount(1);
  // A post: "Updates" above the title leads back.
  await gotoHydrated(page, 'updates/2026/10/17/free-ai-coding-october');
  await expect(page.locator('[data-updates-back] a')).toHaveAttribute('href', /\/updates$/);
  await expect(page.locator('article header time').first()).toHaveText('17 Oct 2026');
});

test('the full path draws the Learning map\'s timeline, not a checkbox grid', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'docs/start-here/paths/the-full-path');
  const overview = page.locator('[data-guided-path-overview]');
  await expect(overview.locator('input[type="checkbox"]')).toHaveCount(0);
  await expect(overview.locator('[data-guided-stage]')).toHaveCount(5);
  await expect(overview.locator('a[data-guided-activity]')).toHaveCount(10);
  await expect(overview).toContainText('Free, every step');
  await expect(page.locator('article')).not.toContainText('activity contracts');
  // The step's own page still offers the tick, where its check is.
  await gotoHydrated(page, 'docs/start-here/safety-before-starting');
  await expect(page.locator('.guided-path-progress input[type="checkbox"]')).toHaveCount(1);
});

test('/docs/tools: each guide once, the reader\'s job as the link', async ({page}) => {
  await gotoHydrated(page, 'docs/tools');
  const chooser = page.locator('[data-job-chooser]');
  const names = await chooser.locator(':scope > ul > li > div a').allTextContents();
  expect(new Set(names).size, 'no guide is listed twice').toBe(names.length);
  await expect(chooser.getByRole('link', {name: 'Tests and linters'})).toHaveAttribute('href', /\/docs\/tools\/quality#test-and-lint$/);
  // Counts are the shelves' own, printed as coverage.
  await expect(chooser.locator(':scope > ul > li').first()).toContainText(/\d+ tools/);
  // 2026-11-11: jobs in the order a newcomer walks — chat, editor, agent, app
  // builder, local, review — with personal bots after; each guide row ends
  // with its guided tools as logo and name links; the kinds table is open.
  const order = await chooser.locator(':scope > ul > li > div > a').allTextContents();
  expect(order.slice(0, 7)).toEqual(['Chat assistants', 'Editors & IDE assistants', 'Coding agents', 'App builders', 'Local & open-weight', 'Review, test & secure', 'Always-on personal agents']);
  const coding = chooser.locator(':scope > ul > li').nth(2);
  await expect(coding.getByRole('link', {name: 'Claude Code', exact: true})).toHaveAttribute('href', /\/docs\/tools\/terminal-agents\/claude-code$/);
  await expect(coding).not.toContainText('Aider with a free API key');
  await expect(chooser).not.toContainText('honest');
  await expect(page.locator('[data-tool-kinds] table')).toBeVisible();
  await expect(page.locator('[data-tool-kinds]')).toContainText('Only what you paste or upload');
  // The "Comparing tools?" line, in the article (the sidebar has its own
  // "Coding agents").
  await expect(page.locator('article').getByRole('link', {name: 'coding agents', exact: true})).toHaveAttribute('href', /terminal-agents#short-answer$/);
});

// 2026-11-11: a category page names its guided tools right under its
// one-sentence short answer, as rows: logo and name to the guide, cost,
// account, where it runs, what it is a good fit for.
test('a tools category page puts its guided tools under the short answer', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/terminal-agents');
  const table = page.locator('[data-guided-tools] table');
  await expect(table.locator('caption')).toContainText('Tools with a guide');
  await expect(table.getByRole('link', {name: 'Claude Code'})).toHaveAttribute('href', /terminal-agents\/claude-code$/);
  await expect(table.locator('thead th')).toHaveText(['Tool', 'Cost', 'Account', 'Runs', 'Good for']);
  const answer = page.locator('h2#short-answer');
  expect(await answer.evaluate((h2) => Boolean(h2.compareDocumentPosition(document.querySelector('[data-guided-tools]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  const next = await page.locator('article h2').evaluateAll((all) => all.map((h2) => h2.id));
  const tableY = await table.evaluate((t) => t.getBoundingClientRect().top + scrollY);
  const secondH2 = await page.locator(`h2#${next[1]}`).evaluate((h2) => h2.getBoundingClientRect().top + scrollY);
  expect(tableY, 'directly under the short answer, before the next section').toBeLessThan(secondH2);
});

// A reader's larger text gets the stacked rows a phone gets (final review,
// 2026-11-12): with text at 200% on a laptop the table kept its columns and
// pushed category pages sideways, under the table of contents.
for (const docPath of ['docs/tools/editors', 'docs/tools/terminal-agents', 'docs/tools/app-builders', 'docs/tools/chat-assistants']) {
  test(`/${docPath}: with text at 200% the guided tools fit the article at 1024, 1280 and 1440px`, async ({page}) => {
    await gotoHydrated(page, docPath);
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    for (const width of [1024, 1280, 1440]) {
      await page.setViewportSize({width, height: 900});
      await page.waitForTimeout(150);
      const fit = await page.evaluate(() => {
        const article = document.querySelector('article')!.getBoundingClientRect();
        const table = document.querySelector('[data-guided-tools] table')!.getBoundingClientRect();
        return {scroll: document.documentElement.scrollWidth, inner: innerWidth, tableRight: Math.round(table.right), articleRight: Math.round(article.right)};
      });
      expect(fit.scroll, `${width}px: no sideways scroll`).toBeLessThanOrEqual(fit.inner);
      expect(fit.tableRight, `${width}px: the table ends inside the article`).toBeLessThanOrEqual(fit.articleRight + 1);
    }
  });
}

for (const docPath of ['docs/tutorials', 'docs/skills']) {
  test(`/${docPath}: the map is links, with no emoji and nothing cut off on a phone`, async ({page}) => {
    await page.setViewportSize({width: 360, height: 780});
    await gotoHydrated(page, docPath);
    const map = page.locator('[data-section-map]');
    await expect(map).toHaveCount(1);
    expect(await map.locator('a').count()).toBeGreaterThanOrEqual(8);
    const text = await map.textContent();
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const right = await map.locator('a').evaluateAll((links) => Math.max(...links.map((link) => link.getBoundingClientRect().right)));
    expect(right).toBeLessThanOrEqual(360);
    await expect(page.locator('main')).not.toContainText('Status');
  });
}

test('/docs/opportunities carries the pillar\'s local navigation above its title', async ({page}) => {
  await gotoHydrated(page, 'docs/opportunities');
  const nav = page.getByRole('navigation', {name: 'Opportunities'});
  await expect(nav.getByRole('link', {name: 'Guides'})).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', {name: 'Closing soon'})).toHaveAttribute('href', /\/closing-soon$/);
  expect(await top(page, '[data-pillar-nav="opportunities"]')).toBeLessThan(await top(page, 'article h1'));
  // CHANGED 2026-11-11 (whole-site round): the Guides index no longer
  // retells the Navigator's "Who are you?", "What do you need?" and Closing
  // soon; it links each once, and says the counts once, computed.
  const ways = page.locator('[data-find-ways]');
  await expect(ways.locator('[data-way="who"] a')).toHaveAttribute('href', /\/opportunity-navigator$/);
  await expect(ways.locator('[data-way="need"] a')).toHaveAttribute('href', /\/opportunity-navigator#oppnav-needs$/);
  await expect(ways.locator('[data-way="dates"] a')).toHaveAttribute('href', /\/closing-soon$/);
  await expect(page.locator('#student, #educator, #closing-soon')).toHaveCount(0);
  const counts = page.locator('[data-offer-counts]');
  await expect(counts).toHaveText(/^[\d,]+ free or low-cost of [\d,]+ listed\./);
  const offers = (/^([\d,]+)/.exec((await counts.textContent()) ?? '')?.[1] ?? '').replace(/,/g, '');
  await ways.locator('[data-way="who"] a').click();
  await expect(page).toHaveURL(/\/opportunity-navigator$/);
  await expect(page.locator('main [data-page-header]')).toContainText(`${Number(offers).toLocaleString('en-US')} free and low-cost offers`);
});
