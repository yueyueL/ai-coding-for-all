import {test, expect} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {gotoHydrated} from './helpers';

/** A catalogue row as its record has it, read from the landscape source by
 * its id or, for one of our own pages, its permalink — so the page is checked
 * against the record's own words. With `field`, only rows that carry it. */
function sourceRow(id: string, field = 'recommendedFor'): Record<string, unknown> | undefined {
  const dir = path.join(process.cwd(), 'data', 'landscape-source');
  const walk = (folder: string): string[] => fs.readdirSync(folder, {withFileTypes: true}).flatMap((entry) =>
    entry.isDirectory() ? walk(path.join(folder, entry.name)) : entry.name.endsWith('.json') ? [path.join(folder, entry.name)] : []);
  const find = (node: unknown): Record<string, unknown> | undefined => {
    if (Array.isArray(node)) {
      for (const item of node) {
        const hit = find(item);
        if (hit) return hit;
      }
    } else if (node && typeof node === 'object') {
      const row = node as Record<string, unknown>;
      if ((row.id === id || row.permalink === id) && row[field] !== undefined) return row;
      for (const value of Object.values(row)) {
        const hit = find(value);
        if (hit) return hit;
      }
    }
    return undefined;
  };
  for (const file of walk(dir)) {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes(id)) continue;
    const hit = find(JSON.parse(text));
    if (hit) return hit;
  }
  return undefined;
}

/** A catalogue row's reviewed reason (`recommendedFor`). */
function recommendedFor(id: string): string | undefined {
  const value = sourceRow(id)?.recommendedFor;
  return typeof value === 'string' ? value : undefined;
}

/** The day the editors reviewed that reason (`landmarkReviewed`). */
function reviewedOn(id: string): string | undefined {
  const value = sourceRow(id)?.landmarkReviewed;
  return typeof value === 'string' ? value : undefined;
}

/** "17 Oct 2026", the site's reader-facing day (plugins/lib/day-words.js). */
const DAY_WORDS = /^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/;

// /made-by and /made-by/<org> as GitHub's organization pages (2026-10-26):
// an avatar and what the organization makes; where we suggest starting and
// the pinned picks; everything we list from it as one list a reader can
// filter (also from the sidebar's bars); the people who cover its tools; the
// evidence at the end. Every id the page used before still lands.
for (const width of [390, 1280]) {
  test(`an organization page introduces the maker, pins its first steps and filters its list (${width}px)`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'made-by/openai');
    await expect(page.locator('h1')).toHaveText('OpenAI');
    await expect(page.locator('main')).toContainText('OpenAI is an AI research company');
    // CHANGED 2026-10-31 (terms round): "Start here: …" under "Where we
    // suggest you start" is one heading, "Suggested starting point: …" —
    // still said as ours, never as the organization's own advice.
    await expect(page.locator('#start')).toHaveText('Suggested starting point: ChatGPT');
    await expect(page.locator('#start').getByRole('link', {name: 'ChatGPT'})).toHaveAttribute('href', /\/docs\/tools\/chat-assistants\/chatgpt$/);
    // Our suggestion, said as ours (not "OpenAI's own first step"); and no
    // second "first" tool pinned beside a starting point that is itself a tool.
    await expect(page.locator('main')).not.toContainText('Start here:');
    await expect(page.locator('main')).not.toContainText("OpenAI's own first step");
    await expect(page.locator('#org-picks')).toHaveText('Also featured by our editors');
    // The other picks are the editors' (2026-10-27), each with its reason,
    // under Start here; no Try beside a Start here that is itself a tool.
    const pins = page.locator('#entity-start [data-org-pin]');
    // CHANGED (round 3, convention 9): one label for an editors' reason across
    // the site — "Recommended for:", as on the Landscape, Learning and the
    // Navigators (it said "A good fit for:" only here).
    for (const pin of await pins.all()) await expect(pin.locator('[data-org-pin-reason]')).toContainText(/^Recommended for: \S/);
    await expect(page.locator('#entity-start [data-org-pin-role="Try"]')).toHaveCount(0);
    // Who can use the Start here tool: the lines ChatGPT's own header quotes
    // (critique fix 3), with the way to its full terms.
    const limits = page.locator('#entity-start [data-org-start-limits]');
    await expect(limits).toContainText('Who can use ChatGPT');
    await expect(limits.locator('[data-limit="region"]')).toContainText('OpenAI-supported countries and territories');
    await expect(limits.locator('[data-limit="terms"]')).toHaveText('Users must be at least 13 or the local consent age, and under-18s need parent or guardian permission.');
    await expect(limits.getByRole('link', {name: /Full access terms/})).toHaveAttribute('href', /\/docs\/tools\/chat-assistants\/chatgpt#tool-access$/);
    // CHANGED 2026-11-11 (tools §4.6): a tool row shows its logo, even the
    // organization's own — nine of OpenAI's ten tools were one book glyph.
    // Learning rows keep the rule: the organization's logo is not repeated.
    await expect(page.locator('[data-org-row="chatgpt"] [data-logo-state]')).toHaveCount(1);
    // Rows say what each listing is, in its catalogue summary.
    const chatgpt = page.locator('[data-org-row="chatgpt"]');
    await expect(chatgpt).toContainText('A general-purpose assistant');
    await expect(chatgpt).toContainText('Freemium');
    // The toolbar: kind, cost and a word.
    const toolbar = page.getByRole('search', {name: /Find in everything from OpenAI/});
    await toolbar.getByRole('button', {name: /^Tools/}).click();
    await expect(page.locator('#tools')).toBeVisible();
    await expect(page.locator('#ways-in')).toHaveCount(0);
    await toolbar.getByRole('button', {name: /^All/}).click();
    await toolbar.getByRole('searchbox').fill('students');
    await expect(page.locator('[data-org-row="openai-codex-for-students"]')).toBeVisible();
    await expect(chatgpt).toHaveCount(0);
    await expect(toolbar).toContainText(/\d+ of \d+ shown/);
    await toolbar.getByRole('searchbox').fill('');
    await toolbar.getByLabel('Cost').selectOption('paid');
    await expect(page.locator('[data-org-row]')).not.toHaveCount(0);
    // The cost is the site's one CostLabel (round 3): its word and its class.
    for (const cost of await page.locator('[data-org-row] [data-cost]').allTextContents()) expect(cost).toBe('Paid');
    await toolbar.getByRole('button', {name: 'Clear filters'}).click();
    // The sidebar's bars filter the list too: a cost in the legend is a toggle.
    const free = page.getByRole('complementary').getByRole('button', {name: /^Free\s+\d+$/});
    await free.click();
    await expect(free).toHaveAttribute('aria-pressed', 'true');
    await expect(toolbar.getByLabel('Cost')).toHaveValue('free');
    for (const cost of await page.locator('[data-org-row] [data-cost]').allTextContents()) expect(cost).toBe('Free');
    await free.click();
    // The people who cover its tools, by name.
    const people = page.locator('[data-org-people]');
    await expect(people).toContainText('People who cover its tools');
    await expect(people.getByRole('link', {name: 'ChatGPT', exact: true})).toHaveAttribute('href', /\/people\?tool=chatgpt$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}

// Pins are only ever editors' picks (2026-10-27): the "best-known tool"
// rule pinned AWS's Kiro for its adoption figure. Where the editors picked
// nothing of a kind there is no pin, and the method note says so. Craft
// refinement (critique fixes 2 and 8): every pick that passes the access
// rules is listed, grouped by kind — the alphabet no longer chooses
// Playwright over vscode.dev or garak over NeMo Guardrails — and the rows
// carry no logos, so the names line up.
test('organization pins are every editor pick with its reason, never a popularity guess', async ({page}) => {
  for (const slug of ['aws', 'microsoft', 'openai', 'github', 'nvidia']) {
    await gotoHydrated(page, `made-by/${slug}`);
    const pins = page.locator('#entity-start [data-org-pin]');
    for (const pin of await pins.all()) {
      await expect(pin.locator('[data-org-pin-reason]'), `${slug}: a pin says why it is here`).toContainText(/^Recommended for: \S/);
      // A pin is one of the organization's own rows in the list below.
      const id = await pin.getAttribute('data-org-pin');
      // And when that reason was reviewed, the record's day (refinement fix
      // 4: the Navigator printed it for the same pick, this page did not).
      // (One of our own pages is keyed by its address in the record.)
      const href = (await pin.locator('a').first().getAttribute('href'))!.replace(/^\/ai-coding-for-all/, '').replace(/[#?].*$/, '');
      const day = reviewedOn(id!) ?? reviewedOn(href);
      expect(day, `${slug}: ${id}'s record dates its reason`).toBeTruthy();
      const reviewed = pin.locator('[data-org-reviewed] time');
      await expect(reviewed, `${slug}: ${id} says when its reason was reviewed`).toHaveAttribute('datetime', day!);
      await expect(reviewed).toHaveText(DAY_WORDS);
      await expect(page.locator(`[data-org-row="${id}"]`), `${slug}: ${id} is listed`).toHaveCount(1);
    }
    // Grouped by kind, in the order Try, Learn, Way in; each kind says its role once.
    const roles = await pins.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-org-pin-role')));
    expect(roles, `${slug}: kinds together`).toEqual([...roles].sort((a, b) => ['Try', 'Learn', 'Way in'].indexOf(a!) - ['Try', 'Learn', 'Way in'].indexOf(b!)));
    expect(await page.locator('#entity-start [data-org-pin][data-first-of-role]').count(), `${slug}: one role label per kind`).toBe(new Set(roles).size);
    await expect(pins.locator('[data-logo-state]'), `${slug}: no logos in the pick rows`).toHaveCount(0);
    const method = page.locator('[data-org-pin-method] + li');
    // CHANGED 2026-10-31 (terms round): "featured" (it said "picked").
    await expect(method).toContainText('lists every entry our editors reviewed and featured');
    await expect(method).not.toContainText(/\bpicked\b/);
    await expect(method).toContainText('none is left out');
    await expect(method).toContainText('we do not fill the place by popularity');
  }
  await gotoHydrated(page, 'made-by/microsoft');
  await expect(page.locator('#entity-start [data-org-pin="playwright"]')).toHaveCount(1);
  await expect(page.locator('#entity-start [data-org-pin="vscode-dev"]')).toHaveCount(1);
  // AWS's editors picked none of its tools, courses or programs (2026-10-27):
  // Start here alone, no "Try Kiro" by adoption figure.
  await gotoHydrated(page, 'made-by/aws');
  await expect(page.locator('#start')).toHaveText('Suggested starting point: AWS Free Tier');
  await expect(page.locator('#entity-start [data-org-pin="kiro"]')).toHaveCount(0);
});

// The round trip (critique fix 4): a page an organization lists as its own
// names that organization and links back, so the reader who came from
// /made-by/aws can return; a tool with no organization page says its kind of
// maker in the sentence's own words.
// CHANGED 2026-10-27: the maker's own name ("Amazon", data/entities.json
// `maker`), not the page title "Amazon and AWS", which read as two makers;
// and only where the page's own made_by is product-company — Ollama's page
// lists our guide "Choosing an open coding model" (made_by: open-project).
test('"Made by" names the organization that lists the page, and links back', async ({page}) => {
  await gotoHydrated(page, 'docs/opportunities/cloud-compute/aws-free-tier');
  const maker = page.locator('[data-entry-header] [data-entry-maker]');
  await expect(maker).toHaveText('Amazon');
  await expect(maker).toHaveAttribute('href', /\/made-by\/aws$/);
  await maker.click();
  await expect(page.locator('h1')).toHaveText('Amazon and AWS');
  await gotoHydrated(page, 'docs/tools/app-builders/bolt');
  // CHANGED 2026-11-11: a tool page with no organization says its
  // publisher's class among the labels after its name (the fact sheet has
  // no maker row).
  await expect(page.locator('[data-tool-header] [data-tool-maker-class]')).toHaveText('Made by a product company');
  await gotoHydrated(page, 'docs/tools/local-models/choosing-an-open-coding-model');
  await expect(page.locator('[data-entry-header] [data-entry-maker]')).toHaveCount(0);
  await expect(page.locator('[data-entry-header]')).toContainText('Made by an open project');
});

test('every anchor an organization page used before still lands', async ({page}) => {
  await gotoHydrated(page, 'made-by/google');
  for (const id of ['entity-what', 'entity-start', 'start', 'entity-verified', 'tools', 'learn', 'entity-teaches', 'ways-in', 'entity-cost', 'entity-access', 'entity-check', 'entity-assembled']) {
    await expect(page.locator(`[id="${id}"]`), `#${id}`).toHaveCount(1);
  }
  // What they cost: the stacked bar is labelled with every count.
  await expect(page.locator('[role="img"]').first()).toHaveAttribute('aria-label', /Free: \d+/);
});

test('the list of organizations says what each one makes and where to start', async ({page}) => {
  await gotoHydrated(page, 'made-by');
  // A to Z, so the order says nothing about size.
  const names = await page.locator('section[aria-labelledby="entity-index-list"] li > div a[class*="orgLink"]').allTextContents();
  expect(names.length).toBeGreaterThan(10);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
  const openai = page.locator('section[aria-labelledby="entity-index-list"]').getByRole('link', {name: 'OpenAI', exact: true});
  await expect(openai).toHaveAttribute('href', /\/made-by\/openai$/);
  const row = openai.locator('xpath=ancestor::li[1]');
  await expect(row).toContainText('OpenAI is an AI research company');
  await expect(row).toContainText(/\d+ tools/);
  // Its first step on the meta line under the summary.
  await expect(row.locator('[data-org-start]').getByRole('link', {name: 'ChatGPT'})).toHaveAttribute('href', /chatgpt$/);
  await expect(row.getByRole('img', {name: /What OpenAI's listings cost: Free \d+/})).toHaveCount(1);
});

// Round 3 (convention 9): the Start here pin says why, in the editors' own
// words, where its row has a reviewed reason (6 of 16 organizations), and
// keeps its caveat as written; where there is none, nothing is invented. The
// list of organizations carries the same line under each Start here.
test('Start here carries the editors\' reason where they wrote one, and never "best"', async ({page}) => {
  const reason = recommendedFor('/docs/tools/editors/github-copilot');
  expect(reason, 'the record has a reason for Copilot').toBeTruthy();
  await gotoHydrated(page, 'made-by/github');
  const start = page.locator('#entity-start');
  await expect(start.locator('[data-org-start-reason]')).toHaveText(`Recommended for: ${reason}`);
  // When it was reviewed, under it (refinement fix 4).
  const day = reviewedOn('/docs/tools/editors/github-copilot');
  expect(day, 'the record dates the reason').toBeTruthy();
  await expect(start.locator('[data-org-start-reason] + [data-org-reviewed] time')).toHaveAttribute('datetime', day!);
  // The caveat follows, as written.
  await expect(start).toContainText('Copilot Free needs a personal GitHub account but no payment method');
  // Who can use Copilot: its age sentence and, since round 3, the countries
  // GitHub's trade-controls page names (tool-limits knows "trade controls").
  const limits = start.locator('[data-org-start-limits]');
  await expect(limits.locator('[data-limit="terms"]').first()).toContainText('13 or older');
  await expect(limits).toContainText("GitHub's trade-controls page says Copilot may not be sold or exported without authorization to Cuba, Iran, North Korea, Russia, Belarus");
  // The picks never call themselves the best (the method note may say they
  // are not "best for everyone"; the pins say who they fit).
  await expect(start).not.toContainText(/\bbest\b/i);
  // No reason recorded for AWS Free Tier: no line, no invented one.
  await gotoHydrated(page, 'made-by/aws');
  await expect(page.locator('#entity-start [data-org-start-reason]')).toHaveCount(0);
  await gotoHydrated(page, 'made-by');
  const list = page.locator('section[aria-labelledby="entity-index-list"]');
  const github = list.getByRole('link', {name: 'GitHub', exact: true}).locator('xpath=ancestor::li[1]');
  await expect(github.locator('[data-org-start-reason]')).toHaveText(`Recommended for: ${reason}`);
  await expect(github.locator('[data-org-reviewed] time')).toHaveAttribute('datetime', day!);
  await expect(github.locator('[data-org-reviewed]')).toHaveText(/^Reviewed \d{1,2} \w{3} \d{4}$/);
  const aws = list.getByRole('link', {name: 'Amazon and AWS', exact: true}).locator('xpath=ancestor::li[1]');
  await expect(aws.locator('[data-org-start-reason]')).toHaveCount(0);
  await expect(aws.locator('[data-org-reviewed]')).toHaveCount(0);
});

// Refinement (critique fix 3): a way in for a group keeps the limit its
// record states on where. "Who can apply" said only "For <groups>" once the
// record named one, so 46 ways in on 13 organization pages hid it —
// GitHub Education for Teachers, an editors' pick, among them. The region is
// quoted whole (as the Navigator and a tool's "Who can use it" quote it),
// only its closing full stop dropped.
test('a way in for a group keeps the limit its record states on where', async ({page}) => {
  const quote = (id: string) => {
    const access = sourceRow(id, 'access')?.access as {region?: string} | undefined;
    expect(access?.region, `${id}: the record states a region`).toBeTruthy();
    return access!.region!.trim().replace(/\.$/, '');
  };
  await gotoHydrated(page, 'made-by/github');
  const teachers = quote('github-education-for-teachers');
  expect(teachers).toContain('trade controls and sanctions apply');
  for (const where of [page.locator('#entity-start [data-org-pin="github-education-for-teachers"]'), page.locator('[data-org-row="github-education-for-teachers"]')]) {
    await expect(where.locator('p', {hasText: 'Who can apply:'})).toHaveText(`Who can apply: For teachers and researchers · ${teachers}`);
  }
  await gotoHydrated(page, 'made-by/aws');
  await expect(page.locator('[data-org-row="kiro-for-startups"]')).toContainText(quote('kiro-for-startups'));
  await gotoHydrated(page, 'made-by/anthropic-and-claude');
  // Whole, not cut before its country list.
  await expect(page.locator('[data-org-row="anthropic-claude-for-startups"]')).toContainText('Belarus, China, Cuba, Iran, Myanmar, North Korea, Russia, Sudan, Syria');
  await expect(page.locator('[data-org-row="anthropic-claude-for-nonprofits"]')).toContainText('U.S. 501(c)(3) organisations');
});

// Round 3 (S5/P6, E10): one cost label one click apart. The rows and picks
// use CostLabel (the same "Student offer" was magenta here and blue on its
// entry), the bars colour their parts by its four classes while the legend
// keeps the six words, and each bar says what it counts: the organization's
// own listings, not the courses by others about its tools that "to learn
// from" includes (GitHub's bar totalled 60 beside 13 + 47 + 16 = 76).
test('an organization\'s costs use the site\'s cost label and say what they count', async ({page}) => {
  await gotoHydrated(page, 'made-by/github');
  const pack = page.locator('[data-org-row="github-student-developer-pack"] [data-cost]');
  await expect(pack).toHaveText('Student offer');
  await expect(pack).toHaveAttribute('data-cost-class', 'conditional');
  const side = page.locator('#entity-cost').locator('xpath=..');
  const parts = side.locator('[role="img"] > span');
  for (const part of await parts.all()) await expect(part).toHaveAttribute('data-cost-class', /^(free|conditional|paid|unknown)$/);
  const words = await side.locator('li [data-cost]').allTextContents();
  expect(words).toEqual(expect.arrayContaining(['Free', 'Free tier', 'Freemium', 'Student offer', 'Paid']));
  const counts = await side.locator('li').evaluateAll((items) => items.map((item) => Number(item.textContent!.match(/(\d+)\s*$/)![1])));
  const total = counts.reduce((sum, n) => sum + n, 0);
  const scope = side.locator('[data-org-cost-scope]');
  const text = (await scope.textContent())!;
  const match = text.match(/^Counts its (\d+) own listings, not the (\d+) by others about its tools\.$/);
  expect(match, text).not.toBeNull();
  expect(Number(match![1])).toBe(total);
  // The header's three counts are the bar's listings plus the others'.
  const header = await page.locator('ul[aria-label="What we list"] strong').allTextContents();
  const [tools, learn, ways] = header.map(Number);
  expect(tools! + learn! + ways!).toBe(total + Number(match![2]));
  await gotoHydrated(page, 'made-by');
  const row = page.locator('section[aria-labelledby="entity-index-list"]').getByRole('link', {name: 'GitHub', exact: true}).locator('xpath=ancestor::li[1]');
  await expect(row.locator('[data-org-cost-scope]')).toHaveText(`Counts its ${total} own listings, not the ${match![2]} by others about its tools.`);
  for (const part of await row.locator('[role="img"] > span').all()) await expect(part).toHaveAttribute('data-cost-class', /^(free|conditional|paid|unknown)$/);
});

// Round 3 (off-frame-families, convention 1): both pages on the site frame —
// the left edge every site page's title has (x=104 at 1440, 24 at 1024; they
// were at 152 and 32) — with the avatar header kept and the h1 at the page
// title size.
for (const width of [1024, 1440]) {
  test(`the organization pages share the site frame at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    const edge = width === 1440 ? 104 : 24;
    await gotoHydrated(page, 'made-by/github');
    // Since 2026-11-11 the Explore tab row above the page (its
    // Organizations tab is the way back to the index) replaces a "Companies
    // & organizations" kicker, so the organization's header opens the frame,
    // on its edge.
    expect(Math.round((await page.locator('main header').first().boundingBox())!.x)).toBe(edge);
    expect(Math.round((await page.locator('main header [data-logo-state]').first().boundingBox())!.x)).toBeGreaterThanOrEqual(edge);
    const orgTitle = await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize);
    await gotoHydrated(page, 'made-by');
    expect(Math.round((await page.locator('h1').boundingBox())!.x)).toBe(edge);
    expect(await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize)).toBe(orgTitle);
    await expect(page.locator('[data-page-header]')).toHaveCount(1);
  });
}

// Round 3 (P4, search-field-heights): the kinds row (All · Tools · Learn ·
// Ways in) fits from 360px; below that it fades at its edge and a focused
// kind is scrolled fully into view ("Ways in", the eligibility list, was cut
// at 320–375 with nothing to say so). The find field is the site's search
// height; its selects the control height.
for (const width of [320, 360]) {
  test(`the "Everything from" kinds row is whole or shows it scrolls at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 800});
    for (const slug of ['github', 'google']) {
      await gotoHydrated(page, `made-by/${slug}`);
      const row = page.getByRole('group', {name: 'Show'});
      // "Ways in" is "Access" since 2026-11-11, as on a tool page.
      const ways = row.getByRole('button', {name: /^Access/});
      const fits = await row.evaluate((element) => element.scrollWidth <= element.clientWidth + 2);
      if (width >= 360) expect(fits, `${slug}: all four kinds fit at ${width}px`).toBe(true);
      else {
        if (!fits) await expect(row).toHaveAttribute('data-fade-end', '');
        await ways.focus();
        await expect.poll(async () => row.evaluate((element, button) => {
          const box = element.getBoundingClientRect();
          const item = (button as HTMLElement).getBoundingClientRect();
          const fade = element.hasAttribute('data-fade-end') ? 24 : 0;
          return item.left >= box.left - 0.5 && item.right <= box.right - fade + 0.5;
        }, await ways.elementHandle()), `${slug}: the focused kind is in full view`).toBe(true);
      }
      const find = await page.getByRole('searchbox').boundingBox();
      expect(Math.round(find!.height), `${slug}: the find field is the search height`).toBeGreaterThanOrEqual(44);
      const select = await page.getByRole('combobox', {name: 'Cost'}).boundingBox();
      expect(Math.round(select!.height), `${slug}: the selects are the control height`).toBeGreaterThanOrEqual(36);
    }
  });
}

// 2026-11-11 (tools §4.6): an organization page links its own site in the
// header, shows its tools' logos in the Tools rows, names its third part
// "Access" with programs as the count noun (the #ways-in anchor kept), and
// the names a reader types — /made-by/anthropic, /made-by/amazon — open it.
test('an organization page links its site, shows tool logos and answers its short names', async ({page}) => {
  await gotoHydrated(page, 'made-by/openai');
  await expect(page.locator('[data-entity-site]')).toHaveAttribute('href', 'https://openai.com');
  await expect(page.locator('[data-entity-site]')).toHaveText('openai.com');
  await expect(page.locator('ul[aria-label="What we list"]')).toContainText(/\d+ open programs?/);
  await expect(page.locator('h2#ways-in')).toContainText('Access');
  const toolRows = page.locator('#tools').locator('xpath=ancestor::*[contains(@class, "part")][1]').locator('li');
  const marks = await toolRows.evaluateAll((rows) => rows.slice(0, 10).map((row) => Boolean(row.querySelector("[data-logo-state=\"image\"]"))));
  expect(marks.filter(Boolean).length, 'tool rows carry logos, not one glyph').toBeGreaterThanOrEqual(Math.min(marks.length, 5));
  for (const [short, slug, name] of [['made-by/anthropic', 'anthropic-and-claude', 'Anthropic and Claude'], ['made-by/amazon', 'aws', 'Amazon and AWS']]) {
    await page.goto(short);
    await expect(page).toHaveURL(new RegExp(`/made-by/${slug}/?$`));
    await expect(page.locator('h1')).toHaveText(name);
  }
});
