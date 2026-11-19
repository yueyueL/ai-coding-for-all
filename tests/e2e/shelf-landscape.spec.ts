import fs from 'node:fs';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The scoped shelf landscape on /docs/learn/courses. It exists because a
// reader who navigated to the courses page should not download the tools and
// funding pillars to filter them back out. These tests pin the two properties
// that make that trade honest: the slice is COMPLETE (every course, not a
// curated subset), and it is USABLE WITHOUT JAVASCRIPT (evidence
// server-rendered inside native details).

const COURSES = 'docs/learn/courses';

// COUNT THE SHELF, DO NOT GUESS IT.
//
// These assertions used to read `toBeGreaterThan(400)`, chosen when the shelf
// held 636 entries. On 2026-08-29 the shelf was split — 364 university class
// materials moved to their own shelf and page — and 400 stopped being a floor
// under "every entry" and became a magic number that failed a correct site.
// A completeness test has exactly one honest right-hand side: the number of
// entries the shelf actually holds — EVERY one of them, retired included.
//
// This used to subtract the retired entries, and passed only because this shelf
// had never had one. It got its first on 2026-09-18 and the count went 257
// rendered against 256 expected. The product is not wrong: a retired row still
// renders, as a tombstone, on all four shelves that have one (media, tools,
// app-builders and now courses) — while the reader-facing total deliberately
// leaves it out, because you cannot finish a course that has ended.
//
// Both are right, and they are answers to different questions. The question
// THIS test asks is whether the shelf was silently truncated, and for that the
// honest denominator is everything rendered. Counting the retired rows makes
// the assertion stricter, not looser.
const shelfSize = (() => {
  const landscape = JSON.parse(fs.readFileSync('data/landscape.json', 'utf8'));
  for (const category of landscape.categories) {
    for (const shelf of category.subcategories) {
      if (shelf.key !== 'courses-you-can-finish') continue;
      return shelf.items.length;
    }
  }
  throw new Error('courses-you-can-finish is not in data/landscape.json');
})();

test('the scoped shelf renders every course entry, not a sample', async ({page}) => {
  // A "top 100" cut would be a quality judgement this site does not make. If
  // the shelf is ever truncated, it must be a deliberate, counted decision —
  // not a silent slice that leaves a reader believing they saw everything.
  await page.goto(COURSES);
  const rendered = await page.evaluate(
    () => document.querySelectorAll('details[id^="shelf-entry-"]').length,
  );
  expect(rendered, 'course entries rendered on /docs/learn/courses').toBe(shelfSize);

  // The total lives in the breakdown line, once. It used to also be in the
  // status line and the shelf heading — the same number three times on one
  // screen — so this now checks the place that owns it, and the status line
  // is checked below for what it owns: the count AFTER filtering. Since
  // 2026-10-17 it reads "258 listed, 26 with our guide." (it said "… entries ·
  // 26 with an explained guide on this site · 232 directory entries"), and
  // it counts what a reader can open, so it agrees with the route list's
  // "Search and filter all N" above it (it said 258 beside that 256).
  // The retired rows still drawn, marked, are named after it (2026-10-17,
  // promises judge P6), so the line adds up to the Landscape heading that
  // links here, which counts them: "256 listed, 26 with our guide; 2 retired,
  // shown marked." under "Full courses 258".
  const breakdown = page.locator('main p[class*="breakdown"]');
  await expect(breakdown).toHaveText(/^[\d,]+ listed, [\d,]+ with our guide(?:; [\d,]+ retired, shown marked)?\.$/);
  await expect(page.locator('main')).not.toContainText('directory entries');
  const text = (await breakdown.textContent()) ?? '';
  const listed = Number(text.match(/^([\d,]+) listed/)?.[1].replace(/,/g, ''));
  const retired = Number(text.match(/; ([\d,]+) retired/)?.[1].replace(/,/g, '') ?? 0);
  const jump = Number(
    ((await page.locator('[data-search-jump]').first().textContent()) ?? '').match(/all ([\d,]+)/)?.[1].replace(/,/g, ''),
  );
  expect(listed, 'the breakdown and the route list count the same shelf').toBe(jump);
  expect(listed + retired, 'listed and retired add up to every row the shelf draws').toBe(shelfSize);
});

test('a route link\'s count is the count of the group it opens', async ({page}) => {
  // "Start now, at my own pace… 94 →" opened a group headed 95: the group
  // counted a retired course drawn in it, marked; the link counted what can
  // be opened (promises judge P6).
  await gotoHydrated(page, COURSES);
  const links = await page.locator('main li[data-route]').evaluateAll((routes) =>
    routes
      .map((route) => ({
        target: (route.querySelector('a[data-route-link]')?.getAttribute('href') ?? '').split('#')[1] ?? '',
        count: Number((route.querySelector('[data-route-count]')?.textContent ?? '').replace(/,/g, '')),
      }))
      .filter((link) => link.target && Number.isFinite(link.count) && link.count > 0),
  );
  expect(links.length, 'the chooser links its groups').toBeGreaterThan(2);
  for (const link of links) {
    const heading = page.locator(`[id="${link.target}"] > summary [class*="subGroupCount"]`);
    if ((await heading.count()) === 0) continue;
    const count = Number(((await heading.textContent()) ?? '').replace(/,/g, ''));
    expect(count, `#${link.target} is headed with the count its link prints`).toBe(link.count);
  }
});

test('every entry ships its evidence in the HTML, closed', async ({page}) => {
  await page.goto(COURSES);
  const measured = await page.evaluate(() => {
    const entries = [...document.querySelectorAll('details[id^="shelf-entry-"]')];
    return {
      total: entries.length,
      open: entries.filter((entry) => entry.hasAttribute('open')).length,
      withSource: entries.filter((entry) => entry.querySelector('a[href^="http"]')).length,
    };
  });
  // Closed, so nothing is expanded for a reader who did not ask; present, so
  // a reader without JavaScript can still open one and read its sources.
  expect(measured.open, 'entries expanded on load').toBe(0);
  expect(
    measured.withSource,
    'entries carrying at least one outbound source link',
  ).toBe(measured.total);
});

test('filtering narrows the shelf and reports an honest count', async ({page}) => {
  await gotoHydrated(page, COURSES);
  const status = page.getByRole('status');
  const before = await status.textContent();

  await page.locator('#shelf-courses-you-can-finish-q').fill('transformer');
  await expect(status).not.toHaveText(before ?? '', {timeout: 10_000});
  // "N of M shown" — never a bare count that hides how much was filtered out.
  await expect(status).toContainText(/of [\d,]+ shown/);

  // Rows a reader can open: a withdrawn row that matches still renders,
  // marked "Retired" (its tile's name says so), and is not counted — the
  // status line counts live rows, as the breakdown above it does (2026-10-17).
  const visible = await page.evaluate(
    () =>
      [...document.querySelectorAll('details[id^="shelf-entry-"]')].filter(
        (row) => !/, Retired, /.test(row.querySelector('summary')?.getAttribute('aria-label') ?? ''),
      ).length,
  );
  expect(visible).toBeGreaterThan(0);
  const reported = Number(
    (await status.textContent())?.match(/^([\d,]+) of/)?.[1].replace(/,/g, ''),
  );
  // The count and the list must agree. A status line that drifts from what is
  // rendered is the exact defect this suite was created for on /landscape.
  expect(reported, 'status count matches rendered entries').toBe(visible);
});

test('shelf filter controls all have accessible labels', async ({page}) => {
  await gotoHydrated(page, COURSES);
  const controls = page.locator('[data-shelf-filter-bar] input, [data-shelf-filter-bar] select');
  const count = await controls.count();
  expect(count).toBeGreaterThan(2);
  for (let index = 0; index < count; index += 1) {
    const id = await controls.nth(index).getAttribute('id');
    expect(id, 'every shelf control needs an id its label points at').toBeTruthy();
    await expect(page.locator(`label[for="${id}"]`)).toHaveCount(1);
  }
});

test('combined shelves keep one filter bar and each shelf\'s own intent groups', async ({
  page,
}) => {
  await page.goto('docs/learn/external-guides');

  await expect(page.locator('[data-shelf-filter-bar]')).toHaveCount(1);
  const guideRoutes = page.getByRole('navigation', {
    name: 'Ways into How-to guides & code recipes',
  });
  const lessonRoutes = page.getByRole('navigation', {
    name: 'Ways into Single lessons, talks & essays',
  });
  // The chooser owns questions, hints, counts, one jump per group — and, since
  // 2026-09-24, where to start on each route: a few named entries (the group's
  // picks, else its authored starts; tests/e2e/docs-pages.spec.ts pins which).
  // This used to assert that every link in a route WAS the route, because the
  // names had been removed ("readers scan the catalogue twice"). The page
  // audit measured the cost of that: 144 of 152 groups had authored starts and
  // no reader could see one before jumping ~6,000px down a phone. So the
  // assertion changes from "one link per route" to "exactly one ROUTE link per
  // route, and every other link is a named entry on this page's shelf".
  for (const routes of [guideRoutes, lessonRoutes]) {
    const routeCount = await routes.getByRole('listitem').count();
    expect(routeCount).toBeGreaterThan(0);
    // Counted INSIDE the list. The chooser also ends with one link that is
    // not a route, the shortcut past it to the filter bar; counting every link
    // in the nav would fold that into the same number and stop saying
    // anything about the routes.
    await expect(routes.locator('li [data-route-link]')).toHaveCount(routeCount);
    const others = routes.locator('li a:not([data-route-link])');
    const hrefs = await others.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
    for (const href of hrefs) {
      expect(href, 'a route names entries only by their row on this page').toMatch(
        /#shelf-entry-[^#]+$/,
      );
      await expect(page.locator(`[id="${decodeURIComponent(href.split('#')[1]!)}"]`)).toHaveCount(1);
    }
  }
  await expect(guideRoutes).not.toContainText('Suggested opening');
  await expect(lessonRoutes).not.toContainText('Suggested opening');
  await expect(
    page.locator('#shelf-group-guides-cookbooks-copy-and-adapt'),
  ).toContainText('Copy working code and adapt it');
  await expect(
    page.locator('#shelf-group-single-lessons-and-material-read-one'),
  ).toContainText('Read one lesson and be done');
});

// THE ROW-CRUSH REGRESSION.
//
// The names list is a four-column grid: icon, name, meta, disclosure arrow.
// The meta column was sized `auto` — max-content — and the meta string joined
// every language an entry offers. An entry with 22 languages produced a
// ~1200px meta track, the name track collapsed to its minimum, and the name
// rendered ONE LETTER PER LINE in a 560px-tall row, with the meta overflowing
// the page to the right. A human found it; no gate did.
//
// The fix is structural: the name track has a floor and the meta track a
// ceiling, so neither can starve the other whatever the content does. This
// test pins that property rather than the specific CSS, so any future way of
// reintroducing the crush is caught.
test.describe('names-list rows survive content that wants unlimited width', () => {
  test.use({viewport: {width: 1280, height: 900}});

  test('no row is crushed by a long meta string', async ({page}) => {
    await gotoHydrated(page, COURSES);

    const worst = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('details[data-landscape-id] > summary')];
      let tallest = {height: 0, text: '', nameWidth: Infinity};
      for (const row of rows) {
        const height = row.getBoundingClientRect().height;
        // The name is the second grid child; if its track collapses, this is
        // the number that goes to ~4px and the row goes vertical.
        const name = row.children[1] as HTMLElement | undefined;
        const nameWidth = name ? name.getBoundingClientRect().width : Infinity;
        if (height > tallest.height) {
          tallest = {height, text: (row.textContent ?? '').trim().slice(0, 70), nameWidth};
        }
      }
      const narrowest = rows.reduce((min, row) => {
        const name = row.children[1] as HTMLElement | undefined;
        const width = name ? name.getBoundingClientRect().width : Infinity;
        return Math.min(min, width);
      }, Infinity);
      return {...tallest, narrowest, rows: rows.length};
    });

    expect(worst.rows, 'rows measured').toBe(shelfSize);
    // A one-or-two line row at this width. The bug produced 560.
    expect(
      Math.round(worst.height),
      `tallest row was ${Math.round(worst.height)}px: "${worst.text}"`,
    ).toBeLessThan(100);
    // The floor on the name track, in CSS, is 8rem = 128px.
    expect(
      Math.round(worst.narrowest),
      'narrowest name column — a collapsed track is the crush',
    ).toBeGreaterThan(100);
  });
});

// A reader types a phrase, not a keyword.
//
// This box shipped with its own matcher that folded the query into one string
// and asked each field to `.includes` it, so it answered only phrases that
// appear verbatim and in that order. Measured on 2026-08-31 against this very
// page: "python beginner" returned 0 of 276, and "learning machine" returned 0
// where "machine learning" returned 27 — while /landscape, which had fixed
// exactly this in August, answered both. Twenty-nine section pages carried it.
//
// scripts/test-landscape-filter.mjs pins that this file's component calls the
// shared matcher; this pins what the reader actually experiences, so a
// regression that keeps the import but breaks the wiring still fails.
test.describe('the shelf search box answers phrases, not just keywords', () => {
  const count = async (page: Page, query: string) => {
    await page.locator('#shelf-courses-you-can-finish-q').fill(query);
    // The status line is the component's own report; polling it avoids racing
    // the filter.
    await expect
      .poll(async () => (await page.getByRole('status').textContent()) ?? '')
      .toMatch(/of [\d,]+ shown/);
    const text = (await page.getByRole('status').textContent()) ?? '';
    return Number(text.match(/^([\d,]+) of/)?.[1].replace(/,/g, '') ?? '-1');
  };

  test('multi-word queries match, and word order does not decide', async ({page}) => {
    await gotoHydrated(page, COURSES);

    const forward = await count(page, 'machine learning');
    expect(forward, '"machine learning" must match courses').toBeGreaterThan(0);

    const reversed = await count(page, 'learning machine');
    expect(
      reversed,
      'word order changed the result — the whole-substring matcher is back',
    ).toBe(forward);

    // Two words that are real but never adjacent. This is the query class that
    // returned zero for as long as the private matcher lived here.
    const split = await count(page, 'python beginner');
    expect(split, '"python beginner" must match something').toBeGreaterThan(0);
    expect(split, 'and must still be a filter, not a pass-through').toBeLessThan(
      shelfSize,
    );
  });

  test('teaching language stays searchable', async ({page}) => {
    await gotoHydrated(page, COURSES);
    // The one field this shelf searches that the map does not. It survives
    // only through itemHaystack's extra-strings argument, so it is easy to
    // drop while refactoring and invisible when dropped.
    const spanish = await count(page, 'Spanish');
    expect(spanish, 'a reader must be able to search by language').toBeGreaterThan(0);
    expect(spanish).toBeLessThan(shelfSize);
  });
});

// A sub-sub-category page opens the shelf on its own subject.
//
// The four depth-3 course pages used to LINK OUT to the map for their
// inventory while every depth-2 page EMBEDS a scoped shelf. Now they seed the
// topic filter. Five properties make that honest, and each has failed once
// somewhere in this file's history: the seed applies; the count reports the
// subset against the whole shelf; the "More filters" fold that holds the topic
// control opens so the reader can see WHAT is filtering; the fold still
// closes on click and stays closed across a re-render (a derived `open` prop
// re-applies on every render — the trap this component hit before); and the
// parent page, which seeds nothing, opens with the fold closed.
test.describe('a seeded topic scopes the shelf without hiding the reason', () => {
  const foldOpen = (page: Page) =>
    page.evaluate(() => {
      const d = [...document.querySelectorAll('details')].find(
        (x) => x.querySelector('summary')?.textContent?.trim() === 'More filters',
      );
      return d ? d.open : null;
    });

  test('depth-3 page: seeded, counted, fold open and still toggleable', async ({page}) => {
    await gotoHydrated(page, 'docs/learn/courses/ai-and-ml');
    const status = page.getByRole('status').first();
    await expect(status).toContainText(/^\d+ of \d+ shown/);
    const [shown, total] = ((await status.textContent()) ?? '').match(/\d+/g)!.map(Number);
    expect(shown, 'the seed must filter').toBeLessThan(total);
    expect(shown, 'and must not filter to nothing').toBeGreaterThan(0);
    expect(await foldOpen(page), 'the fold holding the topic control must open when seeded').toBe(true);
    await page.getByText('More filters', {exact: true}).click();
    expect(await foldOpen(page), 'a click must still close it').toBe(false);
    await page.locator('input[type=search]').first().fill('python');
    await expect(status).not.toHaveText(`${shown} of ${total} shown`);
    expect(await foldOpen(page), 'a re-render must not force it open again').toBe(false);
  });

  test('parent page: nothing seeded, fold closed', async ({page}) => {
    await gotoHydrated(page, 'docs/learn/courses');
    expect(await foldOpen(page)).toBe(false);
  });
});

test('the chooser offers a way past itself, and it lands on the filter', async ({page}) => {
  // Routing above the inventory is deliberate, and it puts the filter a long
  // way down on a phone: measured at 390px, the search box for this shelf sits
  // 4,229px from the top, and 2,660px on /docs/tools. A reader who already
  // knows what they want should not have to scroll five screens of questions
  // to reach a search box.
  //
  // The target is a PAGE-level id, not a per-shelf one. /docs/learn/media
  // renders three choosers above one filter bar whose input id comes from the
  // first shelf, so a link built from a shelf key would point at an anchor
  // that does not exist — the same bug that broke 327 deep links.
  await page.setViewportSize({width: 390, height: 844});
  for (const route of [COURSES, 'docs/learn/media', 'docs/tools/terminal-agents']) {
    await gotoHydrated(page, route);

    const jump = page.locator('a[href$="#shelf-filter"]').first();
    await expect(jump, `${route} has no way past its chooser`).toHaveCount(1);
    await expect(page.locator('#shelf-filter')).toHaveCount(1);

    const before = await page
      .locator('#shelf-filter')
      .evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    expect(before, 'the filter is far enough down to need the shortcut').toBeGreaterThan(1200);

    await jump.click();
    await expect
      .poll(async () =>
        page.locator('#shelf-filter').evaluate((el) => Math.round(el.getBoundingClientRect().top)),
      )
      .toBeLessThan(200);
  }
});

test('a narrowed topic on the map offers both other maps', async ({page}) => {
  // The three maps answer different questions about the same topic vocabulary:
  // what exists, who publishes about it, what to learn from. /landscape offered
  // the people route and not the learning one, so a reader who had narrowed to
  // a subject could reach one sibling map and not the other. Both are derived
  // from the shared topic key, not from a hand-kept table.
  // CSS locators, not getByRole.
  //
  // getByRole matches against the accessibility tree, and this page has 78,611
  // nodes and about 14,900 links. Six role queries took the test to 9.1s while
  // every other landscape test in this file runs in 1-2s; on CI's single
  // worker that overran the 30s budget. Deep-link hydration was measured and
  // is NOT the cause — /landscape?topic=ai-agents hydrates in 705ms against
  // the bare page's 847ms.
  await gotoHydrated(page, 'landscape?topic=ai-agents');
  const people = page.locator('main a[href*="/people?topic="]');
  const learning = page.locator('main a[href*="/learning?topic="]');
  await expect(people).toBeVisible();
  await expect(learning).toBeVisible();
  await expect(people).toHaveAttribute('href', /\/people\?topic=ai-agents$/);
  await expect(learning).toHaveAttribute('href', /\/learning\?topic=ai-agents$/);
  await expect(people).toHaveText(/People publishing about this/);
  await expect(learning).toHaveText(/Things to learn from on this/);
  // The topic's ordered route, from src/lib/topicRoutes.ts — the map /learning
  // now shares, moved out of this page on 2026-09-18.
  const route = page.locator('main a[href$="/docs/learn/learn-to-build-agents"]');
  await expect(route).toBeVisible();

  // And they are a route OUT of a narrowed view, not permanent chrome.
  //
  // Cleared in-page rather than by loading /landscape a second time. That page
  // is 78,611 DOM nodes, and hydrating it twice in one test took 13.8s on this
  // machine and blew the 30s budget on CI's single worker — the test was
  // expensive, not the feature. Clearing the filter is also the better
  // assertion: it is what a reader actually does, and it checks the links
  // disappear rather than merely never appearing.
  // CHANGED 2026-10-31: the topic select lives in "More filters" on the Map
  // (search, cost, Widely used and that disclosure make the toolbar); the
  // topic's chip is the visible way to clear it, the same axis.
  await page.locator('[data-landscape-filter-chip="topic"]').click();
  await expect(page.locator('#landscape-topic')).toHaveValue('all');
  await expect(learning).toHaveCount(0);
  await expect(people).toHaveCount(0);
  await expect(route).toHaveCount(0);
});

test('a second row fragment on the same shelf page opens that row too', async ({page}) => {
  // Cards on a shelf page link rows of the SAME shelf since 2026-09-18 —
  // "Replaced by", "Learn it:", "About:" — so arriving at a #shelf-entry-
  // fragment is no longer only a page load. The hook used to run once, on
  // mount: the second fragment changed the address and left the row shut.
  // Rows are read off the page rather than named, so this holds whatever the
  // shelf contains on the day it runs.
  await gotoHydrated(page, 'docs/learn/media');
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('details[id^="shelf-entry-"]')]
      .slice(0, 2)
      .map((element) => element.id),
  );
  expect(ids).toHaveLength(2);
  for (const id of ids) {
    // A plain fragment navigation, as an in-page anchor or an edited address
    // bar makes it: it fires hashchange and nothing reloads.
    await page.evaluate((next) => {
      window.location.hash = next;
    }, id);
    await expect(page.locator(`details[id="${id}"]`)).toHaveJSProperty('open', true);
  }
});

// <page>#shelf-entry-<id> is keyed by PAGE: when a row's shelf is mounted by
// another page, its old address used to find no target and forward nowhere
// (measured 2026-09-24 on /docs/learn/courses#shelf-entry-academia-portugal-
// digital, a row on learning-platforms at /docs/learn/where-to-learn). The
// page now fetches the deferred row-homes chunk ON THAT MISS ONLY and
// replaces the address with the row's current home. Driven by the generated
// map, so it holds whichever rows sit where on the day it runs.
test('an old #shelf-entry address on another shelf page forwards to the row\'s home', async ({page}) => {
  const generated = '.docusaurus/materials-index/default';
  const homes = JSON.parse(fs.readFileSync(`${generated}/row-homes.json`, 'utf8')) as Record<string, string[]>;
  const from = '/docs/learn/courses';
  const home = '/docs/learn/where-to-learn';
  const id = homes[home]?.[0];
  expect(id, `${home} files no row in row-homes.json`).toBeTruthy();
  expect(homes[from] ?? [], `${id} is also on ${from}`).not.toContain(id);

  const chunks: string[] = [];
  page.on('request', (request) => {
    if (/\/row-homes\.[^/]*\.js$/.test(request.url())) chunks.push(request.url());
  });
  // A row that IS on the page never fetches the chunk.
  const local = homes[from][0];
  await gotoHydrated(page, `${from.slice(1)}#shelf-entry-${local}`);
  await expect(page.locator(`details[id="shelf-entry-${local}"]`)).toHaveJSProperty('open', true);
  expect(chunks, 'row-homes is fetched only when an anchor misses').toEqual([]);

  await page.goto(`${from.slice(1)}#shelf-entry-${id}`);
  await page.waitForURL((url) => url.pathname.endsWith(home) && url.hash === `#shelf-entry-${id}`);
  await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
  await expect(page.locator(`details[id="shelf-entry-${id}"]`)).toHaveJSProperty('open', true);
  expect(chunks.length, 'the miss fetched the row-homes chunk').toBeGreaterThan(0);
});

// ROUND 4 (2026-10-27, map-card-picks-no-reviewed). The Language Navigator
// prints a pick's "Reviewed <date>"; one click on, its shelf card printed only
// the reason and "Recommended for". Every pick on a shelf page now says the
// day an editor judged it, from its record, in a reader's date. Driven by the
// data, so it holds whichever rows are picks on the day it runs.
test('every pick on a shelf page says when it was reviewed', async ({page}) => {
  const landscape = JSON.parse(fs.readFileSync('data/landscape.json', 'utf8'));
  const days: string[] = [];
  for (const category of landscape.categories) {
    for (const shelf of category.subcategories) {
      if (shelf.key !== 'learning-platforms') continue;
      for (const item of shelf.items) if (item.landmark) days.push(String(item.landmarkReviewed));
    }
  }
  expect(days.length, 'picks on the learning-platforms shelf').toBeGreaterThan(2);
  await gotoHydrated(page, 'docs/learn/where-to-learn');
  const seen = await page.evaluate(() =>
    [...document.querySelectorAll('details[id^="shelf-entry-"] [class*="cardWhy"]')].map((block) => ({
      text: (block.querySelector('[data-pick-reviewed]')?.textContent ?? '').trim(),
      day: block.querySelector('[data-pick-reviewed] time')?.getAttribute('datetime') ?? '',
    })),
  );
  expect(seen.map((row) => row.day).sort(), 'each pick prints its own record\'s day').toEqual(days.sort());
  for (const row of seen) expect(row.text).toMatch(/^Reviewed \d{1,2} [A-Z][a-z]{2} \d{4}$/);
});

// What a shelf card calls a topic and a skill. Read from the server HTML, so
// every card on the page is checked, open or not.
//
// Topics printed as slugs ("Topic: mcp-and-tools · ai-agents") where every
// other surface prints the filter's own words. And the skills line took the
// opportunity wording, "Skills it uses:", across the whole pillar on
// 2026-09-18 — including the free-training shelf, which TEACHES: a free
// beginner programme read "Skills it uses: Studying with AI", a prerequisite
// for the thing it teaches. Free training says "Skills it teaches:" (it said
// "Learning fit:" until 2026-10-17); a fellowship, which asks for skills,
// keeps "Skills it uses:".
test('a shelf card names topics in words, and only an opportunity that asks for skills says "uses"', async ({
  page,
}) => {
  const topicSlugs = new Set(
    Object.keys(JSON.parse(fs.readFileSync('src/data/peopleCountsByTopic.json', 'utf8'))),
  );
  const read = async (route: string) => {
    await page.goto(route);
    return page.evaluate(() => {
      const lines = [...document.querySelectorAll('details[id^="shelf-entry-"] p')].map(
        (p) => (p.textContent ?? '').trim(),
      );
      return {
        topics: lines
          .map((line) => line.match(/(?:^|· )Topic: (.+)$/)?.[1])
          .filter((value): value is string => Boolean(value)),
        uses: lines.filter((line) => line.startsWith('Skills it uses:')).length,
        fit: lines.filter((line) => line.startsWith('Skills it teaches:')).length,
      };
    });
  };

  const training = await read('docs/opportunities/free-training');
  expect(training.fit, 'free-training cards with skills say "Skills it teaches:"').toBeGreaterThan(0);
  expect(training.uses, 'no free-training card says "Skills it uses:"').toBe(0);
  const fellowships = await read('docs/opportunities/fellowships-mentorships');
  expect(fellowships.uses, 'a fellowship asks for skills, and says so').toBeGreaterThan(0);
  expect(fellowships.fit, 'the free-training wording stays on its own shelf').toBe(0);

  for (const {topics} of [training, fellowships]) {
    expect(topics.length).toBeGreaterThan(0);
    for (const line of topics) {
      for (const part of line.split(' · ')) {
        expect(topicSlugs.has(part), `"Topic: ${line}" prints the slug ${part}`).toBe(false);
      }
    }
  }
});
