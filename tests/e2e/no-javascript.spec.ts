// The site must work with JavaScript off. That is a standing promise here, not
// a nice-to-have: the reader this catalogue is built for is on a cheap phone, a
// throttled connection, or a browser that dropped the bundle — and a page that
// renders nothing without JS is a page that fails exactly the person it was
// written for.
//
// Until now the promise was checked in two places that cannot see most of it:
// the build validator asserts the landscape's no-JS *structure*, and throwaway
// scripts under tests/tools (gitignored) checked one route at a time. Nothing
// committed walked the site with scripts disabled. This does.
//
// Note gotoHydrated is deliberately NOT used below — hydration never happens
// here, which is the whole point. Every assertion is read-only.

import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {EXPLORE_E2E_ROUTES} from './explore-routes';
import {TIME_E2E_ROUTES} from './time-routes';
import {OPPORTUNITY_E2E_ROUTES} from './opportunity-routes';

test.use({javaScriptEnabled: false});

// Each route with the floor of real text it must paint, chosen well under what
// it renders today so ordinary editing does not trip it, but far above the
// empty shell a broken build would produce.
const ROUTES: ReadonlyArray<[path: string, minChars: number]> = [
  ['', 1200],
  ['landscape', 900],
  // Added 2026-09-09 with the compact-card change: the board must still read
  // as a page of people, and the evidence appendix it links to must be a page
  // of evidence, both with scripting off.
  ['people', 1200],
  ['people/evidence/', 1200],
  ['materials', 1200],
  ['opportunity-navigator', 900],
  ['language-navigator', 900],
  ['docs/start-here/paths/the-full-path', 3000],
  ['docs/tutorials/first-steps', 1200],
  // Every /explore route a view asks for, with the floor its view declares
  // (plugins/explore-views/<id>.js e2e minChars).
  ...EXPLORE_E2E_ROUTES.map((route): [string, number] => [route.path, route.minChars]),
  // /closing-soon and /new, with the floor plugins/time-pages.js declares.
  ...TIME_E2E_ROUTES.map((route): [string, number] => [route.path, route.minChars]),
  // The Opportunity Navigator's group pages, server-rendered with every row
  // (plugins/opportunity-pages.js E2E_ROUTES).
  ...OPPORTUNITY_E2E_ROUTES.map((route): [string, number] => [route.path, route.minChars]),
];

for (const [path, minChars] of ROUTES) {
  test(`/${path} is readable without JavaScript`, async ({page}) => {
    const response = await page.goto(path, {waitUntil: 'domcontentloaded'});
    expect(response?.status(), `/${path} must serve 200`).toBe(200);

    if (path === 'new') {
      // A month with a few busy days can put most additions in native
      // disclosures. Verify the initial links, then read the full list.
      const recent = JSON.parse(readFileSync(
        join(process.cwd(), '.docusaurus', 'time-pages', 'default', 'recently-added.json'), 'utf8',
      )) as {items: Array<{id: string; added: string}>};
      const days = page.locator('main section[aria-labelledby^="added-"]');
      await expect(days).toHaveCount(new Set(recent.items.map((item) => item.added)).size);
      for (const day of await days.all()) {
        await expect(day.locator('[data-added] a[href]').first()).toBeVisible();
      }
      for (const summary of await days.locator('details > summary').all()) {
        await summary.click();
      }
      const rows = page.locator('main [data-added]:has(a[href]:visible)');
      expect(await rows.evaluateAll((items) => items.map((item) => item.getAttribute('data-added'))))
        .toEqual(recent.items.map((item) => item.id));
    }

    const text = (await page.locator('main').innerText()).trim();
    expect(
      text.length,
      `/${path} painted ${text.length} characters of main content without JS`,
    ).toBeGreaterThan(minChars);

    // Text without links is a dead end. Every one of these routes exists to
    // send the reader somewhere.
    const links = await page.locator('main a[href]').count();
    expect(links, `/${path} must offer somewhere to go`).toBeGreaterThan(3);
  });
}

// Without JavaScript the homepage still offers every door, and the search box
// still works: it is a plain GET form to /search.
test('the homepage doors and search work without JavaScript', async ({page}) => {
  await page.goto('', {waitUntil: 'domcontentloaded'});
  // Doors by their data-scene, not by <li>: the section also lists the guided
  // path's five stages and the newcomer questions.
  const doors = page.locator('[aria-labelledby="find-starting-point"] a[data-scene]');
  await expect(doors).toHaveCount(8);
  await expect(doors.first()).toContainText('I have never written code');
  await expect(page.locator('[data-home-default] ol > li')).toHaveCount(5);
  // The way in for someone new is the page's first link (2026-11-11), ahead
  // of search.
  await expect(page.locator('main a').first()).toHaveText('New to coding? Start the free guided path');
  const form = page.locator('form[role="search"]');
  await expect(form).toHaveAttribute('method', 'get');
  await expect(form).toHaveAttribute('action', /\/search$/);
  await expect(form.locator('a')).toHaveText(['Python', 'student offers', 'slow connection', 'Cursor']);
  // CHANGED 2026-11-11: the index's four columns, the Landscape and Explore,
  // where there were three map cards.
  for (const map of ['tools', 'learning', 'opportunities', 'people', 'landscape', 'explore']) {
    await expect(page.locator(`[data-home-map="${map}"]`)).toHaveCount(1);
  }
});

// The hero's cloud, the index and What's new are in the server's HTML: real
// links with their names and numbers, and the cloud's reading line is CSS, so
// it works here too.
test('the homepage cloud, index and recent names need no JavaScript', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('', {waitUntil: 'domcontentloaded'});
  const words = page.locator('[data-home-explore] a[data-word-kind]');
  expect(await words.count()).toBeGreaterThanOrEqual(20);
  for (const href of await words.evaluateAll((links) => links.map((link) => link.getAttribute('href')!))) {
    expect(href).toMatch(/\/explore\?node=[^#]+#discovery$/);
  }
  await words.nth(3).hover();
  await expect(page.locator('[data-home-explore] [data-word-note]:visible')).toHaveCount(1);
  const groups = page.locator('[data-home-index] a[data-home-group]');
  expect(await groups.count()).toBeGreaterThanOrEqual(12);
  for (const text of await groups.allInnerTexts()) expect(text.replace(/\s+/g, ' ')).toMatch(/^.+ [\d,]+$/);
  expect(await page.locator('[data-home-index] a[data-home-featured]').count()).toBeGreaterThanOrEqual(9);
  await expect(page.locator('[data-hub-pulse] a[data-home-added]')).toHaveCount(5);
});

// Each homepage group row ends in its section's anchor, and the Landscape's
// server HTML holds that section, so the page opens on the chosen group before
// its script applies the filter. Without the anchor a phone showed the Tools
// map from the top for up to 15 s first (review of 2026-11-27, ux-0).
test('each homepage group row opens on its own Landscape section', async ({page}) => {
  await page.goto('', {waitUntil: 'domcontentloaded'});
  const hrefs = await page
    .locator('[data-home-index] a[data-home-group][href*="/landscape?"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  expect(hrefs.length).toBeGreaterThanOrEqual(12);
  await page.goto('landscape', {waitUntil: 'domcontentloaded'});
  for (const href of hrefs) {
    const url = new URL(href, page.url());
    const anchor = decodeURIComponent(url.hash.slice(1));
    expect(anchor, `${href} ends in its section's anchor`).toBe(`${url.searchParams.get('pillar')}-${url.searchParams.get('group')}`);
    await expect(page.locator(`[id="${anchor}"]`), `${href}: the section is in the server HTML`).toHaveCount(1);
  }
});

// The landscape server-renders its whole catalogue so a no-JS reader gets the
// evidence rather than an empty filter bar. If that ever regresses to a
// client-only render, this is the assertion that notices.
test('the landscape server-renders its entries without JavaScript', async ({
  page,
}) => {
  await page.goto('landscape', {waitUntil: 'domcontentloaded'});
  const entries = await page.locator('main details[data-landscape-id]').count();
  expect(
    entries,
    'the catalogue must be present in the HTML, not assembled by script',
  ).toBeGreaterThan(1000);
});

// The map no longer serializes every tile's full evidence body; 2,840 of them
// defer it to their section page (see landscape-filters.spec.ts for the
// measurement). That trade is only honest if a reader WITHOUT JavaScript can
// still name the thing, tell what it is, go to it, and reach the evidence — so
// assert exactly those four, on the markup, with scripting disabled.
test('a deferred tile still names, explains, links and cites without JavaScript', async ({
  page,
}) => {
  await page.goto('landscape', {waitUntil: 'domcontentloaded'});
  const deferred = page.locator('details[data-evidence-deferred]');
  const count = await deferred.count();
  expect(count, 'tiles that defer their evidence body').toBeGreaterThan(1000);

  const audit = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('details[data-evidence-deferred]')];
    const sample = tiles.filter((_, index) => index % 97 === 0);
    return sample.map((tile) => {
      const id = tile.getAttribute('data-landscape-id') ?? '';
      return {
        id,
        // The name is printed in the tile itself (since 2026-09-24 every tile
        // carries its name as text, not in a title attribute).
        named: (tile.querySelector('summary [data-map-name]')?.textContent ?? '').trim().length > 0,
        purpose: (tile.querySelector('[class*="cardSummary"]')?.textContent ?? '').length > 20,
        primary: Boolean(tile.querySelector('a[data-primary-link][href^="http"]')),
        // The evidence link must be this entry's own anchor on a section
        // page, not any link. (CHANGED 2026-11-12: the marker is bare; it
        // carried the address until then, and this read it from there.)
        cites: Boolean(id) && Boolean(tile.querySelector(`a[href*="/docs/"][href$="#shelf-entry-${id}"]`)),
      };
    });
  });
  expect(audit.length, 'sampled deferred tiles').toBeGreaterThan(20);
  for (const tile of audit) {
    expect(tile.named, `${tile.id} carries its name`).toBe(true);
    expect(tile.purpose, `${tile.id} says what it is`).toBe(true);
    expect(tile.primary, `${tile.id} offers a usable link to the thing itself`).toBe(true);
    expect(tile.cites, `${tile.id} links to the evidence it defers to`).toBe(true);
  }

  // What the face cannot print stays on the closed card, and it is asked of
  // EVERY such tile: a pick's card says why it is a pick and who it is for —
  // the face never prints the reason or the scope, and a recommendation
  // without its scope is what validate-landscape.mjs refuses. Added in
  // review on 2026-10-17, when a build that dropped it from every closed card
  // passed everything above.
  // CHANGED 2026-10-31 (the Map): no face cuts a name any more — the "U. …"
  // short face and the two-line clamp are gone — so the closed card no longer
  // repeats a name; what is asked instead is that every face prints its whole
  // name as text, and that a pick's scope is still on its closed card.
  const faceCuts = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('details[data-evidence-deferred]')];
    const text = (tile: Element, selector: string) =>
      (tile.querySelector(selector)?.textContent ?? '').trim();
    const picks = tiles.filter((tile) => tile.closest('li[data-map-pick]'));
    return {
      picks: picks.length,
      unscoped: picks
        .filter(
          (tile) =>
            // CHANGED 2026-10-31 (terms round): "Why we feature it:".
            !/Why we feature it:[\s\S]+Recommended for:\s*\S/.test(
              text(tile, '[data-standard-card] [class*="cardWhy"]'),
            ),
        )
        .map((tile) => tile.getAttribute('data-landscape-id')),
      shortFaces: tiles.filter((tile) => tile.querySelector('summary [class*="nameFace"]')).length,
      unnamed: tiles
        .filter((tile) => {
          const label = tile.querySelector('summary')?.getAttribute('aria-label') ?? '';
          const face = text(tile, 'summary [data-map-name]').replace(/\u200b/g, '');
          return !face || !label.startsWith(`${face}, `);
        })
        .map((tile) => tile.getAttribute('data-landscape-id')),
    };
  });
  expect(faceCuts.picks, 'deferred picks').toBeGreaterThan(10);
  expect(faceCuts.unscoped, 'deferred picks whose card does not say why, and for whom').toEqual([]);
  expect(faceCuts.shortFaces, 'a face that prints a short name').toBe(0);
  expect(faceCuts.unnamed.slice(0, 5), 'deferred tiles whose face does not print their whole name').toEqual([]);

  // And the far end must actually be readable without JavaScript, reached
  // by the tile's own Evidence link.
  const target = audit[0]!;
  const href = await deferred.first().locator(`a[href$="#shelf-entry-${target.id}"]`).getAttribute('href');
  const anchor = href!.split('#')[1]!;
  const response = await page.goto(new URL(href!, page.url()).href, {
    waitUntil: 'domcontentloaded',
  });
  expect(response?.status(), `${target.id}'s evidence page must serve 200`).toBe(200);
  await expect(
    page.locator(`[id="${anchor}"]`),
    'the deferred evidence is anchored on the page it points to',
  ).toHaveCount(1);
});

// /people compacted its server-rendered card on 2026-09-09: the evidence list
// moved to an appendix the plugin writes at build time, and every card links
// to its section there. Same four properties as the landscape check above —
// name, what they do, a usable link, a route to the evidence — asserted on the
// markup with scripting off, and then the far end of the route.
test('a person card names, explains, links and cites without JavaScript', async ({page}) => {
  await page.goto('people', {waitUntil: 'domcontentloaded'});
  const tiles = page.locator('main details[data-person-id]');
  expect(await tiles.count(), 'the directory is in the HTML').toBeGreaterThan(900);

  const audit = await page.evaluate(() => {
    const all = [...document.querySelectorAll('main details[data-person-id]')];
    const sample = all.filter((_, index) => index % 97 === 0);
    return sample.map((tile) => {
      const id = tile.getAttribute('data-person-id') ?? '';
      return {
        id,
        named: (tile.querySelector('summary [data-map-name]')?.textContent ?? '').trim().length > 0,
        explained: (tile.querySelector('[class*="publishes_"]')?.textContent ?? '').length > 20,
        // The row's public links sit beside its name, outside the
        // disclosure (PersonRow, 2026-11-11): a link in a <summary> is a
        // button in a button.
        linked: Boolean(tile.closest('li')?.querySelector('[data-row-actions] a[href^="http"]')),
        cites: tile.querySelector(`a[href$="/people/evidence/#${id}"]`)?.getAttribute('href') ?? '',
      };
    });
  });
  expect(audit.length, 'sampled cards').toBeGreaterThan(9);
  for (const tile of audit) {
    expect(tile.named, `${tile.id} carries its name`).toBe(true);
    expect(tile.explained, `${tile.id} says what they publish`).toBe(true);
    expect(tile.linked, `${tile.id} offers a public link`).toBe(true);
    expect(tile.cites.length > 0, `${tile.id} links to its evidence`).toBe(true);
  }

  const target = audit[0]!;
  // Root-relative and already carrying the site baseUrl: resolve against the
  // page, not Playwright's baseURL, or the prefix doubles.
  const response = await page.goto(new URL(target.cites, page.url()).toString(), {
    waitUntil: 'domcontentloaded',
  });
  expect(response?.status(), `${target.id}'s evidence page must serve 200`).toBe(200);
  const section = page.locator(`[id="${target.id}"]`);
  await expect(section, 'the evidence is anchored on the appendix').toHaveCount(1);
  expect(
    await section.locator('ul.evidence li a[href^="http"]').count(),
    'with the two or more sources the validator requires',
  ).toBeGreaterThanOrEqual(2);
  // Still a plain document. One inline script is allowed and only one: the
  // three lines that replay localStorage.theme before first paint (added
  // 2026-09-09). It is inert here — scripting is off — which is exactly why
  // the @media rule below has to carry dark on its own.
  expect(await page.locator('script[src]').count(), 'no external script').toBe(0);
  expect(await page.locator('script').count(), 'and exactly one inline script').toBe(1);

  // The appendix is the only page a no-JavaScript reader can reach from a
  // card, so it must not be a dead end: the topics cross to the Landscape and
  // the neighbours cross to each other, both without scripting.
  const crossings = await page.evaluate((id) => {
    const el = document.getElementById(id);
    return {
      topics: [...(el?.querySelectorAll('p.topics a[href*="/landscape?topic="]') ?? [])].length,
      similarRow: el?.querySelector('p.related') !== null,
      similarLand: [...(el?.querySelectorAll('p.related a[href^="#"]') ?? [])].every(
        (a) => document.getElementById((a.getAttribute('href') ?? '#').slice(1)) !== null,
      ),
    };
  }, target.id);
  expect(crossings.topics, `${target.id}'s topics link into the Landscape`).toBeGreaterThan(0);
  expect(crossings.similarRow, `${target.id}'s section states its neighbours`).toBe(true);
  expect(crossings.similarLand, `${target.id}'s neighbours are sections on this page`).toBe(true);
});

// The Opportunity Navigator without JavaScript (round 3, P12; CHANGED in the
// discovery round, 2026-10-30). It opens on "Who are you?": every door is a
// plain link to its group's server-rendered page, and each answer to "What do
// you need?" opens its own section of the "Browse every…" list, which is in
// the server HTML. No control is drawn that cannot work: refinements live on
// the group pages and say there that they need a script.
test('the Opportunity Navigator: doors are plain links, and each need opens its part of the list', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('opportunity-navigator', {waitUntil: 'domcontentloaded'});
  // CHANGED 2026-11-11: the landing has the one country field (the doors
  // carry it); without a script its section is display:none, so no control
  // that cannot work is drawn.
  await expect(page.locator('main select:visible, main input:visible')).toHaveCount(0);
  const doors = page.locator('[data-doors] [data-door] a');
  expect(await doors.count()).toBe(7);
  for (const door of await doors.all()) {
    expect(await door.getAttribute('href')).toMatch(/\/opportunity-navigator\/for\/[a-z-]+$/);
  }
  const answers = page.locator('[data-need-overview] [data-need] a');
  expect(await answers.count()).toBeGreaterThanOrEqual(6);
  for (const answer of await answers.all()) {
    const href = (await answer.getAttribute('href'))!;
    expect(href, 'an answer opens a section of this page, not the same page again').toMatch(/^#navigator-all-[a-z]+$/);
    await expect(page.locator(`details ${href}`), `${href} is a section of the "Browse every…" list`).toHaveCount(1);
  }
  // Every program is still in the list, once, by what it is for.
  const total = Number(((await page.locator('main summary', {hasText: 'Browse every free and low-cost program'}).innerText())
    .match(/\(([\d,]+)\)/)?.[1] ?? '-1').replace(/,/g, ''));
  const rows = await page.locator('main details [id^="navigator-all-"]').evaluateAll((headings) =>
    headings.reduce((sum, heading) => sum + Number((heading.textContent ?? '').match(/(\d[\d,]*)\s*$/)?.[1]?.replace(/,/g, '') ?? 0), 0));
  expect(rows, 'the sections hold every program the summary counts').toBe(total);
  expect(await page.locator('main details [data-offer]').count()).toBe(total);
  // Following an answer opens the fold at its section (browsers open a
  // <details> to show the target of the address).
  await answers.first().click();
  await expect(page.locator('main details', {has: page.locator('#navigator-all-build')})).toHaveAttribute('open', '');
  await expect(page.locator('#navigator-all-build')).toBeInViewport();
  // A door's page holds every row it counts, each with its receipt.
  await page.goto('opportunity-navigator/for/students', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('main noscript p').first()).toContainText('needs JavaScript');
  for (const id of ['#oppnav-region', '#oppnav-status', '#oppnav-account']) await expect(page.locator(id), `${id} is not drawn`).toBeHidden();
  const counted = Number((await page.locator('main [data-page-header]').innerText()).match(/(\d+) offers/)![1]);
  await expect(page.locator('[data-kind-section]:not([id^="also-"]) [data-offer]')).toHaveCount(counted);
  expect(await page.locator('[data-kind-section] [data-receipt]').count()).toBeGreaterThanOrEqual(counted);
});

// Dark mode with scripting off.
//
// Every dark rule on this site lives under [data-theme='dark'], and on a normal
// route Docusaurus's inline script writes that attribute. The appendix is a
// static file with no such script, so before 2026-09-09 a reader who preferred
// dark got white here — measured, body background rgb(255, 255, 255) — after
// leaving a dark /people. The fix is a @media (prefers-color-scheme: dark)
// block, which is the half that survives with JavaScript disabled; the stored
// choice, which needs the script, is checked in people.spec.ts instead.
//
// The expected value is READ from src/css/custom.css rather than typed here, so
// a repaint of the site moves this test with it instead of failing it.
test.describe('with a browser that prefers dark', () => {
  test.use({colorScheme: 'dark'});
  test('the evidence appendix is dark without JavaScript', async ({page}) => {
    const css = readFileSync(join(process.cwd(), 'src', 'css', 'custom.css'), 'utf8');
    const darkBlock = css.match(/\[data-theme=['"]dark['"]\]\s*\{([^}]*)\}/)?.[1] ?? '';
    const hex = darkBlock.match(/--hub-page-bg:\s*(#[0-9a-f]{6})/i)?.[1] ?? '';
    expect(hex, 'src/css/custom.css declares a dark page background').toMatch(/^#[0-9a-f]{6}$/i);
    const expected = `rgb(${[1, 3, 5]
      .map((at) => parseInt(hex.slice(at, at + 2), 16))
      .join(', ')})`;

    await page.goto('people/evidence/', {waitUntil: 'domcontentloaded'});
    const painted = await page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      fg: getComputedStyle(document.body).color,
    }));
    expect(painted.bg, 'the appendix paints the site’s dark ground').toBe(expected);
    expect(painted.fg, 'and not dark text on a dark ground').not.toBe(expected);
  });
});
