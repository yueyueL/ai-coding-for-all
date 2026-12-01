import fs from 'node:fs';
import {eligibilitySentences} from '../../plugins/lib/tool-limits.js';
import path from 'node:path';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
// The build's own matcher and "live" predicate, so the expectations below are
// computed the way the page is, from the same generated shelf modules — not
// typed. CommonJS modules; Playwright's loader interops the named exports.
import {intentKeyFor} from '../../plugins/lib/intent-match.js';
import {isLive} from '../../plugins/lib/row-state.js';

// The docs-page template (2026-09-24): the entry header, the named starts in
// the question chooser, chooser tables that stack on a phone, and the sidebar
// label between shelves and guides. Each block below says what it pins.

const GENERATED = path.join(process.cwd(), '.docusaurus', 'materials-index', 'default');
const readGenerated = <T,>(file: string): T =>
  JSON.parse(fs.readFileSync(path.join(GENERATED, file), 'utf8')) as T;

type Row = {
  id: string;
  name: string;
  track?: string;
  topics?: string[];
  level?: string;
  cost?: string;
  landmark?: string;
  lifecycle?: string;
  status?: string;
};
type Shelf = {
  key: string;
  label: string;
  intents?: {groups: {key: string; starts?: string[]}[]; restLabel: string} | null;
  items: Row[];
};

const sectionPages = readGenerated<Record<string, string>>('shelf-section-pages.json');
const summaries = readGenerated<Record<string, {count: number}>>('shelf-summaries.json');

/** The shelves a page renders, from the build's own map — never typed here. */
function shelvesOn(page: string): Shelf[] {
  return Object.entries(sectionPages)
    .filter(([, host]) => host === `/${page}`)
    .map(([key]) => readGenerated<Shelf>(`shelf-${key}.json`));
}

// ---------------------------------------------------------------------------
// THE CHOOSER NAMES WHERE TO START — ONE SIGNAL, AND IT AGREES WITH THE SHELF.
//
// The 2026-09-24 design review found two recommendation signals disagreeing on
// one screen: a "Start with" line naming Claude Code, Aider and OpenCode above
// larger tiles for Claude Code, Gemini CLI, Codex CLI and OpenCode. The rule
// now: a route names its group's picks when it has any, and only otherwise the
// group's authored starts; never both, never a name from another group, and
// the counts are the live counts the shelf's filter bar searches.
// ---------------------------------------------------------------------------

const CHOOSER_PAGES = [
  'docs/tools/terminal-agents',
  'docs/learn/courses',
  'docs/learn/media',
  'docs/opportunities/free-training',
];

for (const pagePath of CHOOSER_PAGES) {
  test(`/${pagePath}: each route names its picks, else its starts, and counts live entries`, async ({
    page,
  }) => {
    await page.goto(pagePath);
    const shelves = shelvesOn(pagePath);
    expect(shelves.length, `no shelf is rendered by /${pagePath}`).toBeGreaterThan(0);
    let routesChecked = 0;
    let namedRoutes = 0;
    let pickRoutes = 0;

    for (const shelf of shelves) {
      const intents = shelf.intents;
      if (!intents) continue;
      const nav = page.getByRole('navigation', {name: `Ways into ${shelf.label}`, exact: true});
      if ((await nav.count()) === 0) continue;
      const live = shelf.items.filter((row) => isLive(row));
      const buckets = new Map<string, Row[]>();
      for (const row of live) {
        const key = intentKeyFor(row, intents) ?? 'rest';
        buckets.set(key, [...(buckets.get(key) ?? []), row]);
      }

      for (const [bucketKey, rows] of buckets) {
        const route = nav.locator(`li[data-route="${bucketKey}"]`);
        await expect(route, `${shelf.key}/${bucketKey} has no route`).toHaveCount(1);
        routesChecked += 1;

        // The count is the live count of exactly this group.
        await expect(route.locator('[data-route-count]')).toHaveText(
          rows.length.toLocaleString('en-US'),
        );

        const named = await route
          .locator('[data-route-start]')
          .evaluateAll((links) => links.map((link) => link.getAttribute('data-route-start')!));
        const picks = rows.filter((row) => row.landmark).map((row) => row.id);
        const starts = (intents.groups.find((group) => group.key === bucketKey)?.starts ?? []).filter(
          (id) => rows.some((row) => row.id === id),
        );
        if (picks.length > 0) {
          pickRoutes += 1;
          expect(named.length, `${shelf.key}/${bucketKey} names ${named.length} of its ${picks.length} picks`).toBe(
            Math.min(4, picks.length),
          );
          for (const id of named) {
            expect(picks, `${shelf.key}/${bucketKey} names ${id}, which is not one of its picks`).toContain(id);
          }
        } else {
          expect(named, `${shelf.key}/${bucketKey} should name its starts in declared order`).toEqual(
            starts.slice(0, 4),
          );
        }
        if (named.length > 0) namedRoutes += 1;

        // Every name leads to its row on this page, inside the group the route opens.
        for (const id of named) {
          const row = page.locator(`[id="shelf-entry-${id}"]`);
          await expect(row, `${id} is named but has no row on the page`).toHaveCount(1);
          const group = page.locator(`[id="shelf-group-${shelf.key}-${bucketKey}"]`);
          if ((await group.count()) === 1) {
            await expect(group.locator(`[id="shelf-entry-${id}"]`)).toHaveCount(1);
          }
        }
      }
    }

    expect(routesChecked, `/${pagePath} rendered no routes`).toBeGreaterThan(0);
    expect(namedRoutes, `/${pagePath}: no route names anywhere to start`).toBeGreaterThan(0);
    if (pagePath === 'docs/tools/terminal-agents') {
      expect(pickRoutes, 'the terminal shelf has picks and the chooser shows none').toBeGreaterThan(0);
    }

    // "Search and filter all N" counts every shelf the ONE filter bar searches.
    const total = shelves.reduce((sum, shelf) => sum + (summaries[shelf.key]?.count ?? 0), 0);
    const jumps = page.locator('[data-search-jump]');
    const jumpCount = await jumps.count();
    expect(jumpCount).toBeGreaterThan(0);
    for (let index = 0; index < jumpCount; index += 1) {
      await expect(jumps.nth(index)).toContainText(`all ${total.toLocaleString('en-US')}`);
    }
  });
}

test('a named start opens its row on the shelf below', async ({page}) => {
  await gotoHydrated(page, 'docs/tools/terminal-agents');
  const link = page.locator('[data-route-start]').first();
  const id = await link.getAttribute('data-route-start');
  expect(id).toBeTruthy();
  await link.click();
  const row = page.locator(`[id="shelf-entry-${id}"]`);
  await expect(row).toHaveAttribute('open', '');
  // The row's <summary>, not the row: the row is `display: contents` and has
  // no box, which is exactly why scrolling "to the row" used to do nothing and
  // leave the reader 2,600px above what they had clicked (src/lib/revealRow.ts).
  // (`> summary`: since 2026-11-11 the row's card holds a second summary,
  // its "Checked <day> · sources and details" fold.)
  await expect(row.locator('> summary')).toBeInViewport();
});

// ---------------------------------------------------------------------------
// THE ENTRY HEADER ANSWERS COST, ACCESS AND SOURCE FIRST.
//
// Measured before, at 390px: the official link and check date sat 54-81% of
// the way down (CS50x at 2,640 of 4,443px; Claude Code at 8,279 of 10,181).
// Now they are in the page header. Pinned: the official link is on the first
// phone screen and before the body; it is the page's `source`; the check date
// is the page's `last_checked`; and the access paragraph is printed ONCE.
// ---------------------------------------------------------------------------

function frontMatter(docPath: string): Record<string, string> {
  const text = fs.readFileSync(path.join(process.cwd(), `${docPath}.md`), 'utf8');
  const block = text.match(/^---\n([\s\S]*?)\n---/)![1]!;
  const fields: Record<string, string> = {};
  for (const line of block.split('\n')) {
    const match = line.match(/^([a-z_]+):\s*(.*)$/);
    if (match) fields[match[1]!] = match[2]!.trim().replace(/^"(.*)"$/, '$1');
  }
  return fields;
}

const ENTRY_PAGES = [
  'docs/learn/courses/coding-foundations/harvard-cs50x',
  'docs/tools/terminal-agents/claude-code',
  'docs/opportunities/free-training/aws-educate',
];

test.describe('entry pages lead with cost, access and the official source', () => {
  test.use({viewport: {width: 390, height: 844}});

  for (const docPath of ENTRY_PAGES) {
    test(`/${docPath}`, async ({page}) => {
      const fields = frontMatter(docPath);
      await page.goto(docPath);

      // A connected tool guide is a repository page (2026-10-26): the Open
      // button and its check date are in the page header, the facts in the
      // About column right after it. Every other entry keeps the fact box.
      await page.locator('article h1').first().waitFor();
      const toolPage = (await page.locator('[data-tool-page]').count()) > 0;
      const header = toolPage
        ? page.locator('article [data-tool-header]')
        : page.locator('article header [data-entry-header]');
      const facts = toolPage ? page.locator('article [data-tool-header] [data-tool-facts]') : header;
      await expect(header).toHaveCount(1);
      await expect(facts).toHaveCount(1);

      const official = header.locator('[data-entry-official]');
      await expect(official).toHaveAttribute('href', fields.source!);
      const box = await official.boundingBox();
      expect(box, 'the official link renders').not.toBeNull();
      if (toolPage) {
        // CHANGED 2026-11-11 (tool pages: fact sheet, then five questions):
        // a tool page answers cost, account and who can use it in its fact
        // sheet on the first phone screen, and "Open …" follows the sheet
        // and the provider's own pages — before the tabs and the body.
        const cost = (await facts.locator('[data-fact="cost"]').boundingBox())!;
        expect(cost.y + cost.height, 'the cost is on the first phone screen').toBeLessThanOrEqual(844);
        const tabs = (await page.locator('[data-tool-tabs]').boundingBox())!;
        expect(box!.y + box!.height, 'the official link comes before the tabs').toBeLessThanOrEqual(tabs.y);
        // Review round 1 (2026-11-12): and it is never far: within one and a
        // half phone screens, now that the header is tightened.
        expect(box!.y + box!.height, 'the official link ends within 1.5 phone screens').toBeLessThanOrEqual(844 * 1.5);
      } else {
        expect(
          box!.y + box!.height,
          'the official link is on the first phone screen',
        ).toBeLessThanOrEqual(844);
      }

      // Before the body: the first heading of the page's own content is below it.
      const firstBodyHeading = await page
        .locator('article .markdown > h2')
        .first()
        .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      expect(box!.y).toBeLessThan(firstBodyHeading);

      await expect(header.locator('time').last()).toHaveAttribute(
        'datetime',
        fields.last_checked!,
      );
      await expect(header).toContainText('Access checked');
      await expect(facts.locator('dt', {hasText: /^Cost$/})).toHaveCount(1);
      await expect(facts.locator('dt', {hasText: /^Level$/})).toHaveCount(1);

      // The access paragraph moved up; it is not also printed at the foot.
      // CHANGED 2026-10-27 (round 2, entries-docs): on a course or
      // opportunity entry a sentence that states an age, a country or a use
      // limit moves into "Who and where" above Open, and the rest stays under
      // "How to get it" — so the promise is now per sentence: each sentence
      // of the record is printed exactly once.
      for (const sentence of eligibilitySentences(fields.access!)) {
        const fragment = sentence.slice(0, 50);
        const printed = await page
          .locator('main')
          .evaluate((main, text) => main.textContent!.split(text).length - 1, fragment);
        expect(printed, `"${fragment}…" is printed exactly once`).toBe(1);
      }

      // "Maturity: Established" said nothing on 235 of 277 entries.
      await expect(facts).not.toContainText('Established');
    });
  }
});

test('the entry header is server-rendered: a reader without JavaScript gets it first', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: {width: 390, height: 844},
  });
  const page = await context.newPage();
  const docPath = ENTRY_PAGES[0]!;
  await page.goto(docPath, {waitUntil: 'domcontentloaded'});
  const official = page.locator('article header [data-entry-official]');
  await expect(official).toHaveAttribute('href', frontMatter(docPath).source!);
  const box = await official.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  await context.close();
});

// ADDED 2026-10-17 (icons judge D9): the full path's ten steps are h4 headings
// that "On this page" did not list, and their "#" links are not tab stops, so
// a keyboard reader had no route to a step's address.
test('the full path lists every heading with an address in "On this page"', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('docs/start-here/paths/the-full-path');
  // The page's own headings: the step headings sit inside folds; the stage
  // overview's heading is a component's, not a section of the page.
  const anchors = await page.locator('article .markdown h2[id], article .markdown h3[id], article .markdown h4[id]').evaluateAll((headings) =>
    headings.filter((heading) => !heading.closest('[data-guided-path-overview]')).map((heading) => heading.id),
  );
  const listed = new Set(
    await page.locator('.theme-doc-toc-desktop a').evaluateAll((links) =>
      links.map((link) => (link.getAttribute('href') ?? '').replace(/^#/, '')),
    ),
  );
  expect(anchors.length).toBeGreaterThan(20);
  expect(anchors.filter((id) => !listed.has(id)), 'headings with no link in "On this page"').toEqual([]);
});

// ADDED 2026-10-17 (newcomer judge S4, task a1): the path's one button,
// "Start: Safety before you start", was 2,296px down a phone, after 450 words
// of how the path is built. CHANGED 2026-10-27 (round 2, SITE-REVIEW.md item
// 7): the overview — /learning's timeline, with the path's time, steps, cost
// and device and its one button — follows the page's first sentence; "What
// it asks of you" (the detailed cost, device, time and account) follows it.
test('the full path puts its Start button in the overview, before what it asks and how it is built', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('docs/start-here/paths/the-full-path');
  const start = page.locator('[data-guided-path-overview] a', {hasText: /^(Start|Continue): /});
  await expect(start).toHaveCount(1);
  const startY = (await start.boundingBox())!.y;
  const beginner = (await page.locator('article h2', {hasText: 'Complete beginner start'}).boundingBox())!.y;
  expect(startY, 'the button comes before the beginner notes').toBeLessThan(beginner);
  const built = await page.locator('article .markdown > p', {hasText: 'How it is built'}).boundingBox();
  if (built) expect(startY, 'and before how the path is built').toBeLessThan(built.y);
});

// ADDED 2026-10-17 (newcomer judge S1): a reader on a phone asked "is there
// a free course I can do on my phone?", tapped the phone door, and met
// "start in the browser, and keep each working version as its own dated
// copy…" — no "course", and no first step in the first 1,800px. The page now
// answers yes and links step 1 and a 45-minute chat activity on the first
// screen.
test('the phone path answers "a free course on my phone?" and links its first step on the first screen', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('docs/start-here/paths/limited-device');
  const article = page.locator('article .markdown');
  const first = article.locator('> p').first();
  await expect(first).toContainText('course you can do on a phone');
  for (const href of ['safety-before-starting', 'build-a-tiny-site-in-chat']) {
    const link = first.locator(`a[href*="${href}"]`);
    await expect(link, `the answer links ${href}`).toHaveCount(1);
    const box = await link.boundingBox();
    expect(box!.y + box!.height, `${href} is on the first phone screen`).toBeLessThanOrEqual(844);
  }
});

// ADDED 2026-10-17 (newcomer judge S3): Gemini's main button read "Open
// support.google.com" and opened a help article — the last step of the free
// path — because a page's evidence `source` was its one address. A page
// whose source is a help article records the product as `homepage`; the
// button opens that and the source stays beside the check date.
test('an entry whose source is a help article opens the product, with the source beside it', async ({page}) => {
  const docPath = 'docs/tools/chat-assistants/gemini';
  const fields = frontMatter(docPath);
  test.skip(!fields.homepage, 'the Gemini entry no longer records a homepage');
  await page.goto(docPath);
  const official = page.locator('article header [data-entry-official]');
  await expect(official).toHaveAttribute('href', fields.homepage!);
  await expect(official).toContainText(`Open ${new URL(fields.homepage!).hostname.replace(/^www\./, '')}`);
  await expect(page.locator('article header [data-entry-source]')).toHaveAttribute('href', fields.source!);
});

test('a long language sentence is cut in the fact row and kept in full below', async ({page}) => {
  const docPath = 'docs/opportunities/free-training/aws-educate';
  const {language} = frontMatter(docPath);
  test.skip(!language || language.length <= 40, 'the entry no longer has a long language sentence');
  await page.goto(docPath);
  const header = page.locator('[data-entry-header]');
  const factRow = header.locator('dl').first();
  await expect(factRow).not.toContainText(language!);
  await expect(header).toContainText(language!);
  await expect(header.locator('dt', {hasText: 'Language details'})).toHaveCount(1);
});

// ---------------------------------------------------------------------------
// CHOOSER TABLES STACK ON A PHONE — NOTHING DECISIVE BEHIND A SIDEWAYS SCROLL.
//
// Measured before: every overview chooser ("What you need | Start with | Why")
// was 454-492px wide in a 328-358px column; the column carrying the decision
// was off-screen. Pinned at 360px: no table scrolls, every cell is inside the
// screen, every value is labelled with its column, and it is still a table
// with column and row headers to a screen reader. At 1440 it is a grid again.
// ---------------------------------------------------------------------------

// One page per pillar that carries a chooser table. /docs/opportunities was
// the Opportunities sample until 2026-09-24, when its overview became
// "who are you?" headings with no three-column table; free training keeps one.
const TABLE_PAGES = ['docs/learn', 'docs/tools', 'docs/opportunities/free-training', 'docs/learn/courses'];

async function stackedTableFacts(page: Page) {
  return page.locator('main table.hub-table-stack').evaluateAll((tables) =>
    tables.map((table) => {
      const wrapper = table.parentElement!;
      const headers = [...table.querySelectorAll('thead th')].map((th) => th.textContent!.trim());
      const rows = [...table.querySelectorAll('tbody > tr')];
      const cells = rows.flatMap((row) => [...row.children]) as HTMLElement[];
      return {
        overflow: wrapper.scrollWidth - wrapper.clientWidth,
        rowDisplay: rows[0] ? getComputedStyle(rows[0]).display : '',
        maxRight: Math.max(...cells.map((cell) => cell.getBoundingClientRect().right)),
        role: table.getAttribute('role'),
        columnHeaders: table.querySelectorAll('[role="columnheader"]').length,
        rowHeaders: table.querySelectorAll('tbody th[scope="row"]').length,
        rows: rows.length,
        headers,
        labelsOk: rows.every((row) =>
          [...row.children].slice(1).every((cell, index) => {
            const drawn = getComputedStyle(cell, '::before').content;
            return drawn.includes(headers[index + 1]!);
          }),
        ),
      };
    }),
  );
}

test.describe('chooser tables stack into labelled rows on a phone', () => {
  test.use({viewport: {width: 360, height: 780}});

  for (const pagePath of TABLE_PAGES) {
    test(`/${pagePath}`, async ({page}) => {
      await gotoHydrated(page, pagePath);
      const tables = await stackedTableFacts(page);
      expect(tables.length, `/${pagePath} has no three-column table any more`).toBeGreaterThan(0);
      for (const table of tables) {
        expect(table.rowDisplay, `${table.headers.join(' | ')} did not stack`).toBe('block');
        expect(table.overflow, `${table.headers.join(' | ')} scrolls sideways`).toBeLessThanOrEqual(1);
        expect(table.maxRight, `${table.headers.join(' | ')} has a cell past the screen edge`).toBeLessThanOrEqual(360);
        expect(table.labelsOk, `${table.headers.join(' | ')}: a value is missing its column label`).toBe(true);
        expect(table.role).toBe('table');
        expect(table.columnHeaders).toBe(table.headers.length);
        expect(table.rowHeaders).toBe(table.rows);
      }
      await expect(page.locator('.hub-table-scroll-hint')).toHaveCount(0);
    });
  }

  test('the stacked layout needs no JavaScript', async ({browser}) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: {width: 360, height: 780},
    });
    const page = await context.newPage();
    // With scripts disabled, DOMContentLoaded need not wait for stylesheets.
    // This assertion measures CSS layout, so wait for the actual page assets.
    await page.goto('docs/learn', {waitUntil: 'load'});
    const tables = await stackedTableFacts(page);
    expect(tables.length).toBeGreaterThan(0);
    for (const table of tables) {
      expect(table.rowDisplay).toBe('block');
      expect(table.labelsOk).toBe(true);
      expect(table.overflow).toBeLessThanOrEqual(1);
    }
    await context.close();
  });
});

test('at laptop width the same tables are grids', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'docs/learn');
  const tables = await stackedTableFacts(page);
  expect(tables.length).toBeGreaterThan(0);
  for (const table of tables) {
    expect(table.rowDisplay).toBe('table-row');
  }
});

// ---------------------------------------------------------------------------
// THE SIDEBAR NAMES WHERE THE SHELVES END AND THE GUIDES BEGIN.
//
// Autogenerated, the Resources sidebar ran nine shelves straight into seven
// situation guides. The guides after the last shelf now sit under one label —
// nothing moved, nothing reordered, no new tab stop — and a sidebar with no
// guides after its shelves (Tools) is untouched.
// ---------------------------------------------------------------------------

test('the Resources sidebar labels its guides; Tools has no such group', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('docs/learn');
  const sidebar = page.getByRole('navigation', {name: 'Docs sidebar'});
  const guides = sidebar.getByRole('list', {name: 'Guides by situation'});
  await expect(guides).toHaveCount(1);
  const guideLinks = await guides.locator('a[href]').evaluateAll((links) =>
    links.map((link) => new URL((link as HTMLAnchorElement).href).pathname),
  );
  expect(guideLinks.length).toBeGreaterThan(2);
  const shelfPaths = new Set(Object.values(sectionPages));
  for (const href of guideLinks) {
    const pathname = href.replace(/^\/ai-coding-for-all/, '').replace(/\/$/, '');
    expect(shelfPaths.has(pathname), `${pathname} is a shelf page filed under the guides`).toBe(false);
  }
  // The label is a caption, not a control.
  await expect(sidebar.locator('.hub-sidebar-group__label')).not.toHaveAttribute('tabindex', /.*/);

  await page.goto('docs/tools');
  await expect(
    page.getByRole('navigation', {name: 'Docs sidebar'}).getByRole('list', {name: 'Guides by situation'}),
  ).toHaveCount(0);
});
