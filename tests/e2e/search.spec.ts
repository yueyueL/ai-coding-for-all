import fs from 'node:fs';
import path from 'node:path';
import {test, expect, webkit, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {SEARCH_SIZES_FILE} from '../../plugins/lib/search-transport-names';

// An external review claimed site search could not find "Grok" and ranked
// Groq above it. The index contains both (measured: Grok 9, Groq 45
// occurrences), so this settles the part that matters to a reader: typing
// the product's exact name must surface its entry near the top.

test('searching an exact product name surfaces it in the top results', async ({page}) => {
  await gotoHydrated(page, 'search?q=Grok');
  // The Landscape recovery bridge is visible before any index has loaded.
  // Only actual result titles can establish product findability; the older
  // bridge repeated the query and could satisfy this predicate by itself.
  const results = page.locator('main article h2 a');
  await expect(results.first()).toBeVisible({timeout: 15_000});
  const topTexts = await results.evaluateAll((els) =>
    els.slice(0, 8).map((el) => el.textContent ?? ''),
  );
  expect(
    topTexts.some((t) => /\bGrok\b/.test(t)),
    `expected a Grok result in the top 8, got: ${topTexts.join(' | ')}`,
  ).toBe(true);
});

test('internal links on the homepage keep the base-path prefix', async ({page}) => {
  // GitHub Pages serves the site under /ai-coding-for-all/; a link
  // written without the prefix 404s in production while working in dev.
  await page.goto('');
  const bad = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[href^="/"]'))
      .map((a) => a.getAttribute('href')!)
      .filter((h) => !h.startsWith('/ai-coding-for-all/')),
  );
  expect(bad).toEqual([]);
});

// The index URL carries a cache stamp (search-index.json?_=5af0da81), which a
// '**/search-index*.json' glob does not match: until 2026-10-17 the hold below
// never held anything, and the index landed whenever the machine got to it.
// A regular expression matches with or without the stamp, and page.route also
// sees the worker's request.
const SEARCH_INDEX = /\/search-(?:index|transport(?:-body)?)[^/?]*\.json(?:\?|$)/;
const INITIAL_TRANSPORT = /\/search-transport(?!-body)[^/?]*\.json(?:\?|$)/;
const BODY_TRANSPORT = /\/search-transport-body[^/?]*\.json(?:\?|$)/;

test('equivalent whitespace during a download still completes full text', async ({page}) => {
  let release!: () => void;
  let requested!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  const started = new Promise<void>((resolve) => (requested = resolve));
  await page.route(BODY_TRANSPORT, async (route) => { requested(); await held; await route.continue(); });
  try {
    await gotoHydrated(page, '');
    const input = page.locator('input.navbar__search-input');
    await input.fill('ChatGPT');
    await started;
    await input.evaluate((element: HTMLInputElement) => element.setSelectionRange(0, 0));
    await page.keyboard.insertText(' ');
    release();
    await expect(input).toHaveValue(' ChatGPT');
    await expect(page.locator('[data-search-body-pending]')).toHaveCount(0);
    await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
  } finally { release(); }
});

test('clearing then repeating a query resumes cancelled full text', async ({page}) => {
  let release!: () => void;
  let requested!: () => void;
  let attempts = 0;
  const held = new Promise<void>((resolve) => (release = resolve));
  const started = new Promise<void>((resolve) => (requested = resolve));
  await page.route(BODY_TRANSPORT, async (route) => {
    if (++attempts === 1) { requested(); await held; }
    await route.continue().catch(() => {});
  });
  try {
    await gotoHydrated(page, '');
    const input = page.locator('input.navbar__search-input');
    await input.fill('ChatGPT');
    await started;
    await page.getByRole('button', {name: 'Clear the search'}).click();
    release();
    await input.fill('ChatGPT');
    await expect.poll(() => attempts, 'a cached initial callback must not suppress the cancelled body').toBe(2);
    await expect(page.locator('[data-search-body-pending]')).toHaveCount(0);
  } finally { release(); }
});

test('keyboard retry after an initial interruption returns to visible suggestions', async ({page}) => {
  let attempts = 0;
  await page.route(INITIAL_TRANSPORT, async (route) => {
    if (++attempts === 1) await route.abort('failed'); else await route.continue();
  });
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.fill('ChatGPT');
  const retry = page.locator('[data-search-error]').getByRole('button', {name: 'Try again'});
  await expect(retry).toBeVisible();
  await input.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(retry).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('ChatGPT');
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('keyboard retry of interrupted full text stays outside the closing dropdown', async ({page}) => {
  let attempts = 0;
  await page.route(BODY_TRANSPORT, async (route) => {
    if (++attempts === 1) await route.abort('failed'); else await route.continue();
  });
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.fill('ChatGPT');
  const retry = page.getByRole('button', {name: 'Retry full text', exact: true});
  await expect(retry).toBeVisible();
  await input.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(retry).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(input).toBeFocused();
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect.poll(() => attempts).toBe(2);
  await expect(page.locator('[data-search-body-pending]')).toHaveCount(0);
});

test('interrupted worker startup exposes retry instead of an endless spinner', async ({page}) => {
  const assets = path.join(process.cwd(), 'build', 'assets', 'js');
  const workers = fs.readdirSync(assets).filter((name) => {
    if (!name.endsWith('.js')) return false;
    const code = fs.readFileSync(path.join(assets, name), 'utf8');
    return code.includes('Unexpected version url') && code.includes('Search download failed') && code.includes('fetchCompleteIndexes');
  });
  expect(workers).toHaveLength(1);
  let attempts = 0;
  await page.route(`**/assets/js/${workers[0]}`, async (route) => {
    if (++attempts === 1) await route.abort('failed'); else await route.continue();
  });
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.fill('ChatGPT');
  const retry = page.locator('[data-search-error]').getByRole('button', {name: 'Try again'});
  await expect(retry).toBeVisible();
  await expect(page.locator('[data-search-loading]')).toHaveCount(0);
  await retry.click();
  await expect(page.getByRole('option').first()).toBeVisible();
  expect(attempts).toBe(2);
});

test('title results are actionable before full text finishes, and selection cancels the rest', async ({page}) => {
  let release!: () => void;
  let requested!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  const bodyStarted = new Promise<void>((resolve) => (requested = resolve));
  await page.route(BODY_TRANSPORT, async (route) => {
    requested();
    await held;
    await route.continue().catch(() => {}); // selection may already have aborted it
  });
  const failures: string[] = [];
  page.on('requestfailed', (request) => { if (BODY_TRANSPORT.test(request.url())) failures.push(request.url()); });
  try {
    await gotoHydrated(page, '');
    await page.locator('input.navbar__search-input').fill('ChatGPT');
    await expect(page.getByRole('option').first()).toBeVisible();
    await bodyStarted;
    await expect(page.locator('[data-search-body-loading="true"]')).toContainText('Searching full page text');
    await page.getByRole('option').first().click();
    await expect.poll(() => failures.length, 'selecting an initial result cancels unused full text').toBeGreaterThan(0);
  } finally { release(); }
});

test('clearing a failed search restores the destinations and accepts a new query', async ({page}) => {
  await page.route(INITIAL_TRANSPORT, (route) => route.fulfill({status: 503}), {times: 1});
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.fill('ChatGPT');
  const error = page.locator('[data-search-error]');
  await expect(error).toBeVisible();
  const status = page.locator('[data-search-announcer]');
  await expect(status).toContainText('Search did not load');

  await page.getByRole('button', {name: 'Clear the search'}).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(error).toHaveCount(0);
  await expect(status).toBeEmpty();
  await expect(page.locator('[data-search-destinations]')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-search-destination]').first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await input.fill('Python');
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('deleting a query removes its full text retry', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.route(BODY_TRANSPORT, (route) => route.fulfill({status: 503}), {times: 1});
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.fill('ChatGPT');
  const retry = page.getByRole('button', {name: 'Retry full text', exact: true});
  await expect(retry).toBeVisible();
  const status = page.locator('[data-search-announcer]');
  await expect(status).toContainText('Full page text did not load');
  await input.fill('');
  await expect(retry).toHaveCount(0);
  await expect(status).toBeEmpty();
  await expect(page.locator('[data-search-destinations]')).toBeVisible();
});

test('a failed initial download can retry without losing query or reloading', async ({page}) => {
  let attempts = 0;
  await page.route(INITIAL_TRANSPORT, async (route) => {
    if (++attempts === 1) await route.fulfill({status: 503, body: 'Temporary interruption'});
    else await route.continue();
  });
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.fill('ChatGPT');
  await expect(page.locator('[data-search-error]')).toBeVisible();
  await page.locator('[data-search-error]').getByRole('button', {name: 'Try again'}).click();
  await expect(page.getByRole('option').first()).toBeVisible();
  expect(await input.inputValue()).toBe('ChatGPT');
  expect(attempts).toBe(2);
});

test('full page search keeps initial results and can retry a failed body download', async ({page}) => {
  let attempts = 0;
  await page.route(BODY_TRANSPORT, async (route) => {
    if (++attempts === 1) await route.fulfill({status: 503, body: 'Temporary interruption'});
    else await route.continue();
  });
  await gotoHydrated(page, 'search?q=ChatGPT');
  await expect(page.getByRole('button', {name: 'Try full page search again'})).toBeVisible();
  await expect(page.locator('main a').filter({hasText: 'ChatGPT'}).first()).toBeVisible();
  await page.getByRole('button', {name: 'Try full page search again'}).click();
  await expect(page.getByRole('button', {name: 'Try full page search again'})).toHaveCount(0);
  await expect(page.locator('#search-page-query')).toHaveValue('ChatGPT');
  await expect.poll(() => attempts).toBe(2);
});

// The whole site on every page (2026-11-11). On a tool page ⌘K used to say
// "Searching Tools" in small grey text and search only that section; a
// developer on that day's visitor journey lost four queries to it. The
// section is now a chip the reader turns on, off on every page load.
test('a section page searches the whole site, and its section is a chip the reader turns on', async ({page}) => {
  await gotoHydrated(page, 'docs/tools');
  const input = page.locator('input.navbar__search-input');
  await expect(input).toHaveAttribute('aria-label', 'Search');
  await input.fill('GitHub Student Developer Pack');
  const chip = page.getByRole('button', {name: 'Only in Tools', exact: true});
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  // Whole site: an opportunity guide answers from a tool page.
  await expect(page.getByRole('option').filter({hasText: 'Opportunity'}).first()).toBeVisible();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(input).toHaveAttribute('aria-label', 'Search Tools only');
  await expect(input, 'the chip keeps the reader in the box').toBeFocused();
  await expect(page.getByRole('option').first()).toBeVisible();
  // Enter in the narrowed box opens the results page on the matching kind.
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/search\?q=GitHub\+Student\+Developer\+Pack&kind=tools$/);
  await expect(page.locator('[data-search-filter="tools"]')).toHaveAttribute('aria-pressed', 'true');
  // A new page starts unscoped.
  await gotoHydrated(page, 'docs/tools/editors');
  await input.fill('cursor');
  await expect(page.getByRole('button', {name: 'Only in Tools', exact: true})).toHaveAttribute('aria-pressed', 'false');
});

// Restored in review 2 (2026-11-12): the chip strip, off and on, sits above
// the first suggestion, and nothing the box measures widens the page.
for (const width of [390, 1280]) {
  test(`the scope strip covers no suggestion and search adds no overflow at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await gotoHydrated(page, 'docs/tools');
    const input = page.locator('input.navbar__search-input');
    await input.click();
    await input.fill('GitHub Student Developer Pack');
    const strip = page.locator('[data-search-actions]');
    const chip = page.locator('[data-search-scope-chip]');
    for (const pressed of ['false', 'true']) {
      if (pressed === 'true') await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', pressed);
      const first = page.getByRole('option').first();
      await expect(first).toBeVisible({timeout: 15_000});
      const stripBox = (await strip.boundingBox())!;
      const firstBox = (await first.boundingBox())!;
      expect(firstBox.y, `the first name starts below the strip (chip ${pressed === 'true' ? 'on' : 'off'})`).toBeGreaterThanOrEqual(stripBox.y + stripBox.height);
      expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth), 'the invisible text measurer must not widen the page').toBe(0);
    }
  });
}

// Enter opens the results page for the typed text (2026-11-11). It opened
// the first suggestion: "MCP" + Enter landed on Playwright MCP's card.
test('Enter opens the results page, unless the arrow keys chose a suggestion', async ({page}) => {
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.click();
  await page.keyboard.type('MCP');
  await expect(page.getByRole('option').first()).toBeVisible({timeout: 15_000});
  // A pointer resting on a row is not a choice.
  await page.getByRole('option').nth(2).hover();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/search\?q=MCP$/);
  await expect(page.locator('#search-page-query')).toHaveValue('MCP');

  // Down onto a row and Up back to the text: nothing is chosen, so Enter
  // searches (review 2, 2026-11-12: the library left aria-activedescendant
  // behind and Enter did nothing).
  await gotoHydrated(page, '');
  await input.click();
  await page.keyboard.type('cursor');
  await expect(page.getByRole('option').first()).toBeVisible({timeout: 15_000});
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/search\?q=cursor$/);

  await gotoHydrated(page, '');
  await input.click();
  await page.keyboard.type('Claude Code');
  const first = page.getByRole('option').first();
  await expect(first).toBeVisible({timeout: 15_000});
  await page.keyboard.press('ArrowDown');
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(page, 'the chosen suggestion opens').not.toHaveURL(/\/search\?/);
});

// Each suggestion says what it is and one line about it; one row per page
// (2026-11-11: "MCP" from a Learning page showed one course as a title row
// and three snippet rows, eight rows for four pages).
test('a suggestion row is a page: a kind word, a glyph and one line, never two rows for one page', async ({page}) => {
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.click();
  await page.keyboard.type('python course');
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible({timeout: 15_000});
  await expect(page.locator('[data-search-announcer]')).toContainText('Full page text searched');
  const rows = await options.evaluateAll((elements) => elements.map((element) => ({
    name: element.querySelector('[class*="hitTitle"]')?.textContent ?? '',
    kind: element.querySelector('[class*="kindWord"]')?.textContent ?? '',
    glyph: Boolean(element.querySelector('svg')),
    // The line itself, without the kind word a narrow row repeats at its
    // start ("Tool · …", hidden at this width).
    line: [...(element.querySelector('[class*="hitPath"]')?.childNodes ?? [])]
      .filter((node) => !(node instanceof Element && /kindLead/.test(node.className)))
      .map((node) => node.textContent ?? '').join('').trim(),
  })));
  expect(rows.length).toBeGreaterThan(3);
  for (const row of rows) {
    expect(['Tool', 'Course', 'Resource', 'Opportunity', 'Community', 'Person', 'Organization', 'Guide', 'Page', 'Definition'], `"${row.name}" says what it is`).toContain(row.kind);
    expect(row.glyph, `"${row.name}" has its glyph`).toBe(true);
    expect(row.line, `"${row.name}" has one line about it`).not.toBe('');
  }
  expect(new Set(rows.map((row) => row.name)).size, 'one row per page').toBe(rows.length);
});

// A term's meaning first (2026-11-11: "what is an agent" listed eight
// products named Agent-something).
test('a query that names a glossary term shows its definition first, in the box and on /search', async ({page}) => {
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.click();
  await page.keyboard.type('what is MCP');
  const first = page.getByRole('option').first();
  await expect(first).toBeVisible({timeout: 15_000});
  await expect(first).toContainText('MCP (Model Context Protocol)');
  await expect(first).toContainText('Definition');
  await expect(page.getByRole('option').nth(1), 'the results follow').toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/docs\/start-here\/glossary#mcp/);

  await gotoHydrated(page, 'search?q=agent');
  const card = page.locator('[data-search-definition]');
  await expect(card).toBeVisible({timeout: 15_000});
  await expect(card).toContainText('Agent');
  await expect(card.getByRole('link', {name: 'Read it in the glossary'})).toHaveAttribute('href', /glossary#agent$/);
  await expect(page.locator('main article').first()).toBeVisible();
  // A longer question is not asking for a definition.
  await gotoHydrated(page, 'search?q=agent%20permissions%20secrets');
  await expect(page.locator('main article').first()).toBeVisible({timeout: 15_000});
  await expect(card).toHaveCount(0);
});

// The empty box offers the header's subjects and downloads nothing.
test('the empty box lists the header subjects and downloads no index', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await gotoHydrated(page, 'docs/tools');
  const fetched = indexRequests(page);
  const input = page.locator('input.navbar__search-input');
  await input.focus();
  const destinations = page.locator('[data-search-destination]');
  await expect(input).toHaveAttribute('aria-describedby', 'navbar-search-cost');
  await expect(destinations).toHaveText([/^Start here/, /^Tools/, /^Learn/, /^People/, /^Opportunities/, /^Explore/, /^Landscape/]);
  await page.keyboard.press('ArrowDown');
  await expect(destinations.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(destinations.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
  await expect(destinations, 'Escape puts the list away, focus stays in the box').toHaveCount(0);
  await expect(input).not.toHaveAttribute('aria-describedby', 'navbar-search-cost');
  await page.waitForTimeout(500);
  expect(fetched, 'listing places downloaded nothing').toEqual([]);
  await page.keyboard.type('p');
  await expect(destinations, 'typing replaces the places with suggestions').toHaveCount(0);
});

// A result whose name is the answer says what it is (2026-11-11: "cursor"
// opened with "Free learning from the maker — Cursor publishes…", a
// sub-section's sentence, above what Cursor is).
test('a result named by the query opens with its description, its passages under more matches', async ({page}) => {
  await gotoHydrated(page, 'search?q=cursor&kind=tools');
  const first = page.locator('main article').first();
  await expect(first.locator('h2')).toHaveText('Cursor', {timeout: 15_000});
  await expect(first.locator('[data-search-kind]')).toHaveText('Tool');
  await expect(first, 'not a sub-section sentence first').not.toContainText('Free learning from the maker —');
  await expect(first.locator('details summary')).toContainText(/more match/);
});

// Chinese typed as Chinese is typed — no spaces — finds Chinese titles, and
// never a Japanese one first (plugins/lib/search-cjk.js).
test('an unspaced Chinese query finds a Chinese title, not a Japanese one first', async ({page}) => {
  // 免费课程 is two words no single title holds together; it is read as
  // each word alone after the pair (review, 2026-11-12: it found nothing).
  for (const query of ['免费大模型', '免费课程', '编程教程']) {
    await gotoHydrated(page, `search?q=${encodeURIComponent(query)}`);
    const first = page.locator('main article h2').first();
    await expect(first, query).toHaveText(/\p{Script=Han}/u, {timeout: 15_000});
    expect(await first.textContent(), `${query}: no Kana in the first title`).not.toMatch(/\p{Script=Hiragana}|\p{Script=Katakana}/u);
  }
});

// The kind counts are of every match, not of the ranked first hundred
// (review, 2026-11-12: "agent" said "All 100 · Opportunities 4").
test('the kind filter counts every match, and each count is what its filter shows', async ({page}) => {
  await gotoHydrated(page, 'search?q=agent');
  const status = page.locator('main [role="status"]').first();
  await expect(status).toHaveText(/^\d+ pages found$/, {timeout: 20_000});
  const countOf = async (id: string) => Number((await page.locator(`[data-search-filter="${id}"] [class*="filterCount"]`).innerText()).replace(/\D/g, ''));
  const all = await countOf('all');
  expect(all, 'more pages than the ranked hundred carry the word').toBeGreaterThan(100);
  await expect(status).toHaveText(`${all} pages found`);
  let sum = 0;
  for (const id of ['tools', 'learning', 'opportunities', 'people', 'guides']) sum += await countOf(id);
  expect(sum, 'the kinds add up to All').toBe(all);
  const offers = await countOf('opportunities');
  await page.locator('[data-search-filter="opportunities"]').click();
  await expect(status).toHaveText(`${offers} of ${all} pages: Opportunities`);
  // The button says how many it will show, at every press: ten while ten or
  // more are left, then the remainder ("Show 3 more pages", "Show 1 more
  // page"). It used to say "Show 10 more pages" whatever was left.
  const showMore = page.getByRole('button', {name: /^Show \d+ more pages?$/});
  const articles = page.locator('main article');
  expect(offers, 'more than one screenful, so the button is pressed').toBeGreaterThan(10);
  while (await showMore.isVisible()) {
    const left = offers - (await articles.count());
    await expect(showMore, 'the button says how many it will show').toHaveText(left === 1 ? 'Show 1 more page' : `Show ${Math.min(10, left)} more pages`);
    await showMore.click();
  }
  await expect(articles).toHaveCount(offers);
});

// A page found by another name it goes by (an alias in the index, never on
// screen) did contain the reader's word: no "similar spelling" panel. The
// panel still answers a query nothing contains (the control).
test('a page found by its other name is not called a similar spelling; a near-miss still is', async ({page}) => {
  for (const [query, expected] of [['coursework', 'Is using AI allowed at my school?'], ['postmortem', 'Write a small incident note']] as const) {
    await gotoHydrated(page, `search?q=${encodeURIComponent(query)}`);
    await expect(page.locator('main article h2').first()).toContainText(expected, {timeout: 15_000});
    // Judge only the settled page: full text searched, the count said.
    const status = page.locator('main [role="status"]').first();
    await expect(status).toHaveText(/pages? found|similar spelling/, {timeout: 15_000});
    await expect(status).not.toContainText('similar spelling');
    await expect(page.locator('[data-search-low-confidence]')).toHaveCount(0);
  }
  await gotoHydrated(page, 'search?q=cafe');
  await expect(page.locator('[data-search-low-confidence]')).toBeVisible({timeout: 15_000});
});

// An empty search ends in places to browse, never in another search box:
// on 2026-11-11 通义 → "Search the Landscape" → "search the whole site" → 通义.
// A query in a script our pages are not written in offers its language first.
// The query must find nothing: it was 豆包 until Doubao was added on
// 2026-11-28; 烤鸭 ("roast duck") appears nowhere in the built site.
test('a search that finds nothing offers places to browse, its language first, and no second search', async ({page}) => {
  await gotoHydrated(page, `search?q=${encodeURIComponent('烤鸭')}`);
  const deadEnd = page.locator('[data-search-dead-end]');
  await expect(deadEnd).toBeVisible({timeout: 15_000});
  await expect(deadEnd.locator('[data-search-language-home]')).toHaveText('Learning resources in Chinese');
  await expect(deadEnd.locator('[data-search-language-home]')).toHaveAttribute('href', /\/language-navigator\?language=zh-Hans$/);
  for (const href of await deadEnd.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))) {
    expect(href, 'no link back into a search').not.toMatch(/[?&]q=|\/search/);
  }
  await expect(page.locator('[data-search-filters]'), 'six zeros are not shown').toBeHidden();
  await expect(page.locator('[data-search-landscape-bridge]')).toHaveCount(0);
});

// At 360px with ordinary text a row keeps its kind word at its end (an 18rem
// trigger once stacked every row three lines tall; review, 2026-11-12); at
// 200% text the word moves to the start of the row's second line.
test('a 360px phone keeps each suggestion on two lines; at 200% text the kind word leads the second', async ({page}) => {
  await page.setViewportSize({width: 360, height: 780});
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.click();
  await page.keyboard.type('agent');
  const option = page.getByRole('option').nth(1);
  await expect(option).toBeVisible({timeout: 15_000});
  await expect(option.locator('[class*="kindWord"]')).toBeVisible();
  await expect(option.locator('[class*="kindLead"]')).toBeHidden();
  expect((await option.boundingBox())!.height, 'two lines of text, not three').toBeLessThan(64);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await input.fill('');
  await input.click();
  await page.keyboard.type('agent');
  await expect(page.getByRole('option').nth(1)).toBeVisible({timeout: 15_000});
  const narrow = page.getByRole('option').nth(1);
  await expect(narrow.locator('[class*="kindLead"]').first()).toBeVisible();
  await expect(narrow.locator('[class*="optionVisual"] > [class*="kindWord"]')).toBeHidden();
});

// "what is an agent" showed as "an agent" in a 9rem phone field.
for (const width of [360, 390]) {
  test(`at ${width}px the open search field shows a whole question`, async ({page}) => {
    await page.setViewportSize({width, height: 740});
    await gotoHydrated(page, '');
    const input = page.locator('input.navbar__search-input');
    await input.click();
    await page.keyboard.type('what is an agent');
    await page.waitForTimeout(300);
    const fits = await input.evaluate((element: HTMLInputElement) => element.scrollWidth <= element.clientWidth + 1);
    expect(fits, 'the typed question is not cut').toBe(true);
    expect((await input.boundingBox())!.width).toBeGreaterThanOrEqual(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

// The navbar input is re-mounted when its index finishes loading, which takes
// focus from a reader who is still typing — in WebKit without a blur event,
// which once stopped typing after the first character (every iPhone browser;
// measured 2026-09-23). src/theme/SearchBar gives focus back, caret and all,
// only when the re-mount took it. The index is held back so the load lands
// mid-word, as it does on a slow connection. Bootstrap readiness and index
// readiness are separate: a fixed delay plus page load did not establish
// either and occasionally lost a first character before this stage began.
async function typesThroughIndexLoad(page: Page, baseURL: string): Promise<string> {
  let release!: () => void;
  let requests = 0;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(INITIAL_TRANSPORT, async (route) => {
    requests++;
    await held;
    await route.continue();
  });
  try {
    await gotoHydrated(page, new URL('docs/learn', baseURL).toString());
    const input = page.locator('input.navbar__search-input');
    await input.click();
    const query = 'free python course for beginners';
    const prefix = query.slice(0, 6);
    await page.keyboard.type(prefix, {delay: 150});
    await expect(input).toHaveValue(prefix);
    await expect.poll(() => requests, 'typing has started the held initial-index request').toBe(1);
    release();
    // Use page keyboard events so a lost focus cannot be repaired by a locator.
    await page.keyboard.type(query.slice(prefix.length), {delay: 150});
    await expect(input).toHaveAttribute('role', 'combobox');
    await expect(input).toBeFocused();
    return input.inputValue();
  } finally {
    release();
  }
}

test('typing in the navbar search survives the index load (Chromium)', async ({page, baseURL}) => {
  test.slow();
  await page.setViewportSize({width: 1280, height: 800});
  expect(await typesThroughIndexLoad(page, baseURL!)).toBe('free python course for beginners');
});

test('typing in the navbar search survives the index load (WebKit)', async ({baseURL}) => {
  test.slow();
  let browser;
  try {
    browser = await webkit.launch();
  } catch (error) {
    // As in access-and-weight.spec.ts: in CI a WebKit that cannot launch is a
    // failure, not a skip, or the pipeline goes green without the check.
    if (process.env.CI) {
      throw new Error(`WebKit could not launch in CI: ${String(error)}`);
    }
    test.skip(true, 'WebKit is not installed — run: npx playwright install webkit');
    return;
  }
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    expect(await typesThroughIndexLoad(page, baseURL!)).toBe('free python course for beginners');
  } finally {
    await browser.close();
  }
});

// The whole-site index is 2,692 KiB gzip, about 15 s at 1.6 Mbps. The theme
// fetched it on mouseenter and on focus, and tabbing THROUGH the box is a
// focus, so a keyboard reader walking the navbar, or a mouse crossing it,
// paid for it without searching (reader walks, 2026-10-16). src/theme/SearchBar
// waits for the first character, and says what it is fetching while it does.
const toldSizes = (): Record<string, number> =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'build', SEARCH_SIZES_FILE), 'utf8'));

function indexRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (SEARCH_INDEX.test(request.url())) urls.push(request.url());
  });
  return urls;
}

test('hovering, tabbing into and Ctrl-K on the navbar search download no index', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await gotoHydrated(page, '');
  const fetched = indexRequests(page);
  const input = page.locator('input.navbar__search-input');
  await input.hover();
  await input.focus();
  await page.locator('main h1').click();
  await page.keyboard.press('ControlOrMeta+K');
  await expect(input).toBeFocused();
  await page.waitForTimeout(1000);
  expect(fetched, 'an index was downloaded before anything was typed').toEqual([]);
});

// ADDED 2026-10-17 (icons judge D10, visual judge D8): on a phone the open
// search field ran over the site's name — "AI Coding fo" at 360px.
for (const width of [360, 390]) {
  test(`at ${width}px the open search box covers no part of the site's name`, async ({page}) => {
    await page.setViewportSize({width, height: 740});
    await gotoHydrated(page, '');
    const input = page.locator('input.navbar__search-input');
    await input.click();
    await page.waitForTimeout(300); // the field widens in a transition
    const title = page.locator('.navbar__inner .navbar__title').first();
    if (await title.isVisible()) {
      const titleBox = (await title.boundingBox())!;
      const inputBox = (await input.boundingBox())!;
      expect(titleBox.x + titleBox.width, 'the name ends before the field starts').toBeLessThanOrEqual(inputBox.x);
    }
    await expect(page.locator('.navbar__logo img').first(), 'the logo still says whose site this is').toBeVisible();
  });
}

// Review 2 (2026-11-12): from 997px the field rests as a button and opens
// leftwards over the bar's end; at 997px it covered the end of "Landscape".
for (const width of [997, 1024, 1100]) {
  test(`at ${width}px the open search box covers none of the header's links`, async ({page}) => {
    await page.setViewportSize({width, height: 800});
    await gotoHydrated(page, 'docs/tools');
    const input = page.locator('input.navbar__search-input');
    await input.click();
    await page.keyboard.type('agent');
    await page.waitForTimeout(300); // the opening is drawn in 160ms
    const lastLinkEnd = await page.evaluate(() => Math.max(...[
      ...document.querySelectorAll('.navbar__items:not(.navbar__items--right) .navbar__link'),
    ].filter((element) => (element as HTMLElement).offsetParent)
      .map((element) => element.getBoundingClientRect().right)));
    const inputBox = (await input.boundingBox())!;
    expect(lastLinkEnd, 'the last link ends before the open field starts').toBeLessThanOrEqual(inputBox.x);
  });
}

// ADDED 2026-10-17 (newcomer judge S2): the size was known as soon as the box
// was focused, but said only once typing had started the download, so a
// reader on prepaid data could not decline. It is said on focus now.
test('moving into the box says what the first search will download, before anything does', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await gotoHydrated(page, '');
  const fetched = indexRequests(page);
  const input = page.locator('input.navbar__search-input');
  await input.focus();
  const mb = (toldSizes()[''] / 1e6).toFixed(1);
  const told = `Your first search downloads ${mb} MB.`;
  await expect(page.locator('[data-search-cost]')).toHaveText(told);
  await expect(input).toHaveAccessibleDescription(told);
  expect(fetched, 'saying the size downloaded nothing').toEqual([]);
  await page.keyboard.type('p');
  await expect(page.locator('[data-search-cost]'), 'once typing starts, the loading note takes over').toHaveCount(0);
});

test('/search with nothing typed downloads no index, and says what the first search will', async ({page}) => {
  const fetched = indexRequests(page);
  await gotoHydrated(page, 'search');
  const mb = (toldSizes()[''] / 1e6).toFixed(1);
  await expect(page.locator('main [data-search-cost]')).toHaveText(`Your first search downloads ${mb} MB.`);
  await page.waitForTimeout(1000);
  expect(fetched, 'an index was downloaded before anything was typed').toEqual([]);
  await page.locator('main input[type="search"]').fill('python');
  await expect.poll(() => fetched.length, 'a query starts it').toBeGreaterThan(0);
});

test('typing starts the download, and the box says what it weighs until it lands', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(SEARCH_INDEX, async (route) => {
    await held;
    await route.continue();
  });
  await gotoHydrated(page, '');
  const fetched = indexRequests(page);
  const input = page.locator('input.navbar__search-input');
  await input.click();
  await page.keyboard.type('python');
  await expect.poll(() => fetched.length, 'the first character starts it').toBe(1);

  // The size is the build's own measurement of the file being fetched.
  const mb = (toldSizes()[''] / 1e6).toFixed(1);
  const told = `Loading search (${mb} MB)…`;
  await expect(page.locator('[data-search-loading]')).toHaveText(told);
  await expect(page.locator('[data-search-announcer]')).toHaveText(told);

  release();
  await expect(page.locator('[data-search-loading]')).toHaveCount(0);
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(page.locator('[data-search-announcer]')).toHaveText(/^\d+ suggestions?\. Full page text searched\.$/);
  await expect(input, 'the reader is still in the box').toBeFocused();
  expect(await input.inputValue()).toBe('python');
});

test('a suggestion is named from the start of what it is, and Escape keeps focus in the box', async ({
  page,
}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.click();
  await page.keyboard.type('screen reader course');
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible({timeout: 15_000});
  const count = await options.count();
  expect(count).toBeGreaterThan(3);
  for (let i = 0; i < count; i += 1) {
    // A title cut to a window around the match began "… to Data Science for
    // Screen Reader Users"; a match in a page's text began mid-sentence.
    await expect(options.nth(i), `option ${i + 1} begins mid-sentence`).toHaveAccessibleName(/^[^…]/);
  }
  // A row says what kind of thing it is and where it sits: the course the
  // screen-reader walk was looking for (journeys, task e2).
  const course = page.getByRole('option', {
    name: 'Introduction to Data Science for Screen Reader Users, Course, Full courses',
    exact: true,
  });
  await expect(course).toHaveCount(1);
  await expect(course).toContainText('Full courses');
  await page.keyboard.press('Escape');
  await expect(input, 'Escape closed the list by sending focus to <body>').toBeFocused();
});

// The dropdown's own colors, read where they are painted. Two of the
// package's failed AA: the highlighted suggestion was white on dark mode's
// #4493f8 (3.1:1), and the gray of second lines and "See all results" was
// #969faf, 2.5-2.7:1 in light. src/theme/SearchBar/styles.module.css hands
// both to the site's tokens.
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Type into the navbar search and wait for the dropdown's first answer. */
async function openDropdown(page: Page, query: string): Promise<void> {
  await gotoHydrated(page, '');
  await page.locator('input.navbar__search-input').click();
  await page.keyboard.type(query);
  // Nothing is chosen until the arrows choose it (2026-11-11): wait for rows.
  await expect(page.getByRole('option').first()).toBeVisible({timeout: 15_000});
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`the dropdown in ${scheme} mode on a phone`, () => {
    test.use({colorScheme: scheme, viewport: {width: 390, height: 844}});

    test('every word it draws is readable', async ({page}) => {
      await openDropdown(page, 'python course');
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      // Each title, second line and footer link against the first opaque
      // background beneath it.
      const pairs = await page.evaluate(() => {
        const rgba = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
        const ground = (node: Element) => {
          for (let el: Element | null = node; el; el = el.parentElement) {
            const [r, g, b, a = 1] = rgba(getComputedStyle(el).backgroundColor);
            if (a >= 1) return [r, g, b];
          }
          return [255, 255, 255];
        };
        const menu = document.querySelector('.navbar__search [role="listbox"]') ?? document;
        const parts = [
          ...menu.querySelectorAll('[role="option"] [class*="hitTitle"], [role="option"] [class*="hitPath"]'),
          ...menu.querySelectorAll('[class*="hitFooter"] a'),
        ].filter((el) => (el.textContent ?? '').trim() && (el as HTMLElement).offsetParent !== null);
        return parts.map((el) => ({
          text: (el.textContent ?? '').trim().slice(0, 40),
          fg: rgba(getComputedStyle(el).color).slice(0, 3),
          bg: ground(el),
        }));
      });
      expect(pairs.length, 'the dropdown drew titles, second lines and its footer').toBeGreaterThan(3);
      for (const {text, fg, bg} of pairs) {
        expect(contrast(fg, bg), `"${text}": rgb(${fg}) on rgb(${bg})`).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
}

// The ✕ that clears the box was read as its glyph ("times"), sat on the
// query's last letters ("python cour✕e"; phone audit, 2026-10-16), and went
// away with the text it cleared, leaving focus on <body>. On a phone it did
// not clear at all: a tap closed the box, which hides the ✕, before the
// click could land, and a Tab onto it hid it from under the focus. And Tab
// after typing never reached it: it opened the highlighted suggestion.
test.describe('the ✕ that clears the search', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('is named for what it does, clears on a phone by tap and by key, and hands focus back', async ({
    page,
  }) => {
    await openDropdown(page, 'python course');
    const input = page.locator('input.navbar__search-input');
    const clear = page.getByRole('button', {name: 'Clear the search'});
    await clear.click();
    await expect(input, 'a tap on the ✕ did not clear the box').toHaveValue('');
    await expect(input, 'clearing left focus on <body>').toBeFocused();

    const home = page.url();
    await page.keyboard.type('python');
    await expect(page.getByRole('option').first()).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('[role="option"][aria-selected="true"]')).toBeVisible();
    await page.keyboard.press('Tab');
    expect(page.url(), 'Tab opened the highlighted suggestion').toBe(home);
    await expect(clear, 'Tab did not reach the ✕').toBeFocused();
    await expect(clear).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
  });

  test('stands clear of the query', async ({page}) => {
    await openDropdown(page, 'python course for beginners');
    const overlap = await page.locator('input.navbar__search-input').evaluate((box) => {
      const button = box.closest('.navbar__search')!.querySelector('button[class*="searchClearButton"]')!;
      const style = getComputedStyle(box);
      const textEnd =
        box.getBoundingClientRect().right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth);
      return textEnd - button.getBoundingClientRect().left;
    });
    expect(overlap, 'the query runs under the ✕').toBeLessThanOrEqual(0);
  });
});

// The destinations under an empty field are walked with the arrow keys, not
// Tab: from the field, one Tab leaves the box and the list closes (final
// review, 2026-11-12: seven Tab stops walked a list that covered the page).
test('from the header search, Tab leaves the box and the arrows walk the destinations', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, '');
  const input = page.locator('input.navbar__search-input');
  await input.focus();
  await expect(page.locator('[data-search-destinations]')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-search-destination]').first()).toBeFocused();
  await input.focus();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.navbar__search'))), 'Tab leaves the search box').toBe(false);
  await expect(page.locator('[data-search-destinations]')).toHaveCount(0);
});

// Added 2026-11-19. A catalogue row in the results was a bare name:
// "Cloudflare for Students", "v0 for Students", "Morph for Students", each
// followed only by "Opportunity · Student offers", seven in a row for the
// query the home page itself suggests, with nothing to choose by. Each now
// says what it is, in its record's own one line (src/lib/searchEntryLines.ts:
// fetched for the rows on screen, never part of the index or the ranking).
test('a catalogue result says what it is under its name', async ({page}) => {
  await gotoHydrated(page, 'search?q=student');
  const rows = page.locator('main article[data-search-result-kind]');
  await expect(rows.first()).toBeVisible();
  const entries = rows.filter({has: page.locator('h2 a[href*="#landscape-entry-"]')});
  await expect.poll(() => entries.count(), {message: 'catalogue rows among the first results'}).toBeGreaterThanOrEqual(3);
  const shown = Math.min(await entries.count(), 5);
  for (let index = 0; index < shown; index += 1) {
    // The line itself ([data-search-summary]), not the room a row keeps for
    // it while its chunk is fetched ([data-search-summary-pending]).
    await expect(entries.nth(index).locator('[data-search-summary]'), 'a sentence under the name, not a label').toHaveText(/\S[\s\S]{30,}/);
  }
  // The searched word is marked where a line holds it.
  await expect(entries.locator('[data-search-summary] mark').first()).toBeVisible();

  // Rows revealed later get theirs too, and none is left waiting.
  const before = await entries.count();
  await page.getByRole('button', {name: /^Show \d+ more pages?$/}).click();
  await expect.poll(() => entries.count(), {message: 'more catalogue rows are revealed'}).toBeGreaterThan(before);
  await expect(entries.nth((await entries.count()) - 1).locator('[data-search-summary]')).toHaveText(/\S[\s\S]{30,}/);
  await expect(page.locator('[data-search-summary-pending]'), 'no row is left with an empty line').toHaveCount(0);
});

// Added 2026-11-19. On the page a result opens, the searched words were
// marked anywhere: "course" cut the title in two ("Open[Course]Ware") and
// painted the trail and the Free badge, in the browser's own yellow.
test('on the page a result opens, whole words are marked in its text, not in its name, trail or facts', async ({page}) => {
  await gotoHydrated(page, 'docs/learn/courses/coding-foundations/mit-opencourseware-6-100l-introduction-to-cs-and-programming-using-python?_highlight=course&_highlight=python&_highlight=free');
  const marks = page.locator('article mark');
  await expect(marks.first()).toBeVisible();
  const words = await marks.allTextContents();
  expect(words.length, 'the words are marked in the text').toBeGreaterThan(3);
  // A whole word that begins with a searched word, never the middle of one.
  for (const word of words) expect(word, 'a marked word').toMatch(/^(course|python|free)[\p{L}\p{N}]*$/iu);
  await expect(page.locator('article h1 mark'), 'the name is left whole').toHaveCount(0);
  await expect(page.locator('article nav mark'), 'the trail is not marked').toHaveCount(0);
  await expect(page.locator('[data-entry-facts] mark'), 'the fact strip is not marked').toHaveCount(0);
  expect(await marks.first().evaluate((el) => getComputedStyle(el).backgroundColor), 'the site’s own tint, not the browser’s yellow').not.toBe('rgb(255, 255, 0)');
});

// Added 2026-11-19. Emptying the box left the ten results of the query just
// deleted under "Search the site".
test('an emptied search box leaves no results behind', async ({page}) => {
  await gotoHydrated(page, 'search?q=cs50');
  const rows = page.locator('main article[data-search-result-kind]');
  await expect(rows.first()).toBeVisible();
  const box = page.locator('#search-page-query');
  await box.fill('');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Search the site');
  await expect(rows).toHaveCount(0);
});
