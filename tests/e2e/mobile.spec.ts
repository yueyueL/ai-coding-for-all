import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {EXPLORE_E2E_ROUTES} from './explore-routes';
import {TIME_E2E_ROUTES} from './time-routes';

// Regression 5509f37 and f871241: at 360px the pillar tabs wrapped so one sat
// alone on a second line, and the filter bar sat 1560px down the page.

test.use({viewport: {width: 360, height: 740}});

test('no horizontal overflow on /landscape at 360px', async ({page}) => {
  await page.goto('landscape');
  const overflow = await page.evaluate(() => {
    const el = document.scrollingElement!;
    return el.scrollWidth - el.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
});

// Every /explore route a view asks for (plugins/explore-views/<id>.js e2e)
// holds the same line at 360px: nothing wider than the phone — and so do
// /closing-soon and /new (plugins/time-pages.js).
for (const route of [
  ...EXPLORE_E2E_ROUTES.map((route) => ({path: route.path, name: route.name})),
  ...TIME_E2E_ROUTES.map((route) => ({path: route.path, name: route.name})),
]) {
  test(`no horizontal overflow on /${route.path} at 360px`, async ({page}) => {
    await page.goto(route.path);
    const overflow = await page.evaluate(() => {
      const el = document.scrollingElement!;
      return el.scrollWidth - el.clientWidth;
    });
    expect(overflow, `/${route.path} (${route.name}) is wider than 360px`).toBeLessThanOrEqual(1);
  });
}

test('filter input is discoverable near the top on a phone', async ({page}) => {
  await page.goto('landscape');
  const input = page.locator('#landscape-q');
  const box = await input.boundingBox();
  expect(box).not.toBeNull();
  // Before f871241 the filter sat at y≈1560 — two full screens down. "Near
  // the top" here means within the first screen-and-a-half.
  expect(box!.y).toBeLessThan(1100);
});

// The phone meets the title before the table of contents.
//
// theme-classic renders the collapsible "On this page" between the
// breadcrumbs and the content, so the first thing under the breadcrumb on a
// phone was a control offering to jump to sections of a page whose name had
// not appeared yet. Measured on /docs/learn/courses at 390px before the fix:
// summary at y=127, h1 at y=190.
//
// src/theme/DocItem/Layout is ejected for this one move, which means a
// Docusaurus upgrade that re-diffs it can silently put the contents back on
// top. This is what notices.
test.describe('the mobile contents follow the title', () => {
  test.use({viewport: {width: 390, height: 844}});

  for (const route of [
    'docs/learn/courses',
    'docs/opportunities',
    'docs/learn/retrieval-and-grounded-generation',
  ]) {
    test(`title, then intro, then contents on /${route}`, async ({page}) => {
      await gotoHydrated(page, route);

      const top = async (selector: string) => {
        const box = await page.locator(selector).first().boundingBox();
        return box ? box.y : null;
      };

      const h1 = await top('article h1');
      const subtitle = await top('article header p');
      const toc = await top('[class*=tocCollapsible]');

      expect(h1, 'the page has a title').not.toBeNull();
      expect(toc, 'the page has a collapsible contents').not.toBeNull();
      expect(
        toc!,
        'the contents came before the title again — DocItem/Layout has drifted back to upstream order',
      ).toBeGreaterThan(h1!);
      if (subtitle !== null) {
        expect(
          toc!,
          'the contents split the title from the sentence explaining it',
        ).toBeGreaterThan(subtitle!);
      }
    });
  }
});

// The starting-point chips on /learning and /people stacked one per row at
// 360px — eleven of them, 342px and 339px, most of the reason the first tile
// sat 1.7 and 1.9 folds down. They then folded to four behind a counted
// button; since 2026-09-24 (/learning) and 2026-10-17 (/people) they are one
// row that scrolls sideways instead, and the two tests below pin what the
// fold was for.

// CHANGED 2026-09-24 for /learning: the maps'
// phone header puts the starting points in ONE row that scrolls sideways
// (scratchpad p2 DECISIONS, "Map design decision"), so /learning no longer
// folds them behind "N more ways in" — which also removes the layout shift
// the fold caused after mount. The property the fold existed for is pinned
// below instead: every chip is still reachable, and the board starts higher.
// CHANGED round 3 (2026-10-27, convention 8: more than about six choices on a
// phone, prefer a select): the eleven starting points were one 2,406px row
// that scrolled sideways at 320–430, about 1.3 chips in view, and after a
// choice the "I want to…" label slid under the fade. On a phone with
// JavaScript they are one native select under that label (the chips stay on
// wider screens and without JavaScript). What this test protects is kept:
// every starting point is reachable (each is an option, with its count),
// nothing scrolls sideways, and the board still starts under 400px from
// "Everything to learn from" at 360.
test('/learning offers every starting point in one select on a phone', async ({page}) => {
  await gotoHydrated(page, 'learning');
  const chips = page.locator('[class*="routeChip"]');
  const total = await chips.count();
  expect(total, 'every starting point is on the page').toBeGreaterThanOrEqual(8);
  await expect(page.getByRole('button', {name: /more ways in/})).toHaveCount(0);
  await expect(page.locator('nav[aria-label="Starting points"]'), 'the sideways row is not drawn').toBeHidden();
  const select = page.getByLabel('I want to…', {exact: true});
  await expect(select).toBeVisible();
  // "Choose…" and one option per starting point, each with its count.
  const options = await select.locator('option').allTextContents();
  expect(options.length).toBe(total + 1);
  for (const option of options.slice(1)) expect(option).toMatch(/\(\d[\d,]*\)$/);
  const box = (await select.boundingBox())!;
  expect(box.height, 'a 44px target').toBeGreaterThanOrEqual(44);
  expect(box.x + box.width, 'whole on the screen').toBeLessThanOrEqual(page.viewportSize()!.width);
  // The label is outside any scroller, above the select.
  const label = (await page.locator('label[for="learning-route"]').boundingBox())!;
  expect(label.y + label.height).toBeLessThanOrEqual(box.y + 1);
  expect(
    await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth),
    'the page itself does not scroll sideways',
  ).toBeLessThanOrEqual(1);
  // Choosing one filters, as its chip does, and "Choose…" clears it.
  await select.selectOption({index: 3});
  await expect.poll(() => new URL(page.url()).search).not.toBe('');
  await select.selectOption('');
  await expect.poll(() => new URL(page.url()).search).toBe('');
  // "Browse by" wraps under its label (2026-10-17): as one scrolling row it
  // cut its last button, Language, at the screen's edge.
  const axis = await page.getByRole('group', {name: 'Browse by'}).getByRole('button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const box = button.getBoundingClientRect();
      return {text: button.textContent, whole: box.left >= 0 && box.right <= document.documentElement.clientWidth};
    }),
  );
  expect(axis.filter((button) => !button.whole), 'every Browse by button is on the screen').toEqual([]);
  // CHANGED 2026-10-26 (design-led pages): the guided journeys — the full
  // path, its five directions, each topic's levels — now come before the
  // catalogue, so the board is measured from the catalogue's own heading
  // ("Everything to learn from"), not from the top of the page. What this
  // pins is unchanged: the controls between that heading and the first group
  // stay a strip. Before: 444 from the page top at 360 (the old heading was
  // the page title). After: 328 from the catalogue heading. A link that
  // arrives with a filter folds the journeys (learning.spec.ts pins that).
  const boardY = await page.evaluate(() => {
    const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
    return Math.round(
      top(document.querySelector('[class*="board"]')!) - top(document.getElementById('learning-browse')!),
    );
  });
  expect(boardY, 'the first group under the catalogue heading on /learning at 360px').toBeLessThan(400);
});

// CHANGED 2026-10-17 for /people, as for /learning on 2026-09-24: its
// starting points are ONE row that scrolls sideways on a phone too, instead
// of four chips and "N more ways in". Folded, the four still stacked four
// rows deep (221px at 390 with touch targets), the row shifted the page when
// it folded after mount, and the first person sat below the first screen
// (y=1,137 at 390 with touch). What the fold was for is pinned the same way:
// every chip is still reachable, and the board starts higher.
//
// CHANGED 2026-10-17 (newcomer and visual judges, D3): the label "Start with
// someone who helps you…" took 250 of 390px beside the chips, the first chip
// started at x=275 and none was whole on the first screen. The label had its
// own line above the row, and "Browse by" wraps under its label rather
// than scrolling, so its last button, Language, is no longer cut at the edge.
//
// CHANGED 2026-10-26 (polish round 4, the maps' control header): the label is
// "Start here for:" now, 107px, so it leads the row as /learning's "I want
// to…" does and the chips scroll beside it. What D3 asked for still holds and
// is what is pinned: the label is on screen, before the chips, and the first
// starting point is whole on the first screen.
// CHANGED 2026-10-26 (design-led pass): the starting points are the tabs of
// the introductions ("Start with a few people").
// CHANGED 2026-10-27 (owner: "unclear horizontal scrolling"): the tabs were
// one sideways row with a tab cut at the edge ("AI agent", "AI safety & s");
// they are a grid of buttons now, two columns on a phone — every starting
// point whole on the screen, no row to discover by swiping, and the page
// never scrolling sideways.
// CHANGED 2026-10-27, round 2 refinement (critique fix 4; convention 8: more
// than about six choices, prefer a select): the grid was two columns of ten
// cells, 269px at 390, and the first person still started below the first
// screen. On a phone the subjects are ONE native select now — every starting
// point an option with its count, one tap away, nothing to swipe and nothing
// cut — and it drives the same radio group the wider screens show. A phone
// without JavaScript keeps the grid (people.spec.ts, the no-JS lane test).
// CHANGED 2026-11-11 ("People to follow", DESIGN.md §4.3): the introductions
// are gone. On a phone the one sticky bar holds a native Subject select —
// Start here, Everyone, Never coded, Featured and the 18 topics, each with its
// count — beside Filters and the count. What the earlier versions pinned still
// holds: every way in is one choice away, nothing is cut at the edge, nothing
// scrolls sideways, and the chosen subject's people follow at once.
test('/people shows every starting point on a phone, none cut at the edge', async ({page}) => {
  await gotoHydrated(page, 'people');
  // The select by its id: the rail's Subject list (hidden on a phone) is
  // named "Subject" too.
  const subject = page.locator('#people-subject');
  await expect(subject).toBeVisible();
  await expect(page.locator('[data-rail-subjects]'), 'one control on a phone, not two').toBeHidden();
  const options = await subject.locator('option').allTextContents();
  expect(options[0]).toBe('Start here');
  expect(options.length).toBe(22);
  for (const text of options.slice(1)) expect(text).toMatch(/\([\d,]+\)$/);
  const fit = await subject.evaluate((select) => {
    const box = select.getBoundingClientRect();
    return {
      whole: box.left >= 0 && box.right <= document.documentElement.clientWidth,
      height: box.height,
      page: document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth,
    };
  });
  expect(fit.whole, 'the select is whole on the screen').toBe(true);
  expect(fit.height, 'a 44px target').toBeGreaterThanOrEqual(44);
  expect(fit.page, 'the page itself does not scroll sideways').toBeLessThanOrEqual(1);
  // The last subject is one choice away, and its people follow under the bar.
  const last = await subject.locator('option').last().getAttribute('value');
  await subject.selectOption(last!);
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
  const first = page.locator('details[id^="person-"]').first();
  await expect(first).toBeInViewport();
});

// Polish round 4 review, fix 1: on a phone the Search label is not drawn, so
// the placeholder is the box's only instruction. A 9rem box beside "Filters"
// and the count cut it at 360 ("Try “Python” or “ag", "name, handle,
// subj"); below 380px the count now drops under the row instead.
for (const route of ['learning', 'people']) {
  test(`/${route}: the search box shows its whole placeholder at 360px`, async ({page}) => {
    await gotoHydrated(page, route);
    const fit = await page.locator(`#${route}-search`).evaluate((input: HTMLInputElement) => {
      const style = getComputedStyle(input);
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      return {
        placeholder: input.placeholder,
        text: context.measureText(input.placeholder).width,
        room: input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      };
    });
    expect(fit.placeholder.length, 'the box has a placeholder').toBeGreaterThan(0);
    expect(fit.text, `"${fit.placeholder}" fits the box`).toBeLessThanOrEqual(fit.room);
  });
}

// The fold is a client-side affordance over a complete server-rendered list.
// If it ever became server-rendered, a reader without JavaScript would lose
// the folded ways into the map with no button to get them back.
test('no starting point is fold-hidden from a reader without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: {width: 360, height: 740},
  });
  const page = await context.newPage();
  // Counted per route rather than once for both: /learning and /people used to
  // share the number 11 by coincidence, so a route added to one page failed the
  // assertion for the other.
  for (const [route, chip, served] of [
    ['learning', '[class*="routeChip"]', 11],
    // One chip per newcomer lane since 2026-09-24 (the six presets are gone);
    // nine since 2026-10-22, each named after the filter it opens onto.
    // The introductions' tabs since 2026-10-26: nine lanes and the picks.
    // Start here's blocks since 2026-11-11: Never coded, eight lanes and
    // the Featured people.
    ['people', '[data-start-block]', 10],
  ] as const) {
    await page.goto(route, {waitUntil: 'domcontentloaded'});
    await expect(
      page.locator(chip),
      `/${route} serves every starting point in its HTML`,
    ).toHaveCount(served);
    await expect(page.getByRole('button', {name: /more ways in/})).toHaveCount(0);
  }
  await context.close();
});
