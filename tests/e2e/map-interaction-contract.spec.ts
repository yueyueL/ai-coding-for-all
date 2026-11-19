import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The three maps are one product, so they owe a reader ONE set of answers to
// "what happens when I press this". They did not give one: measured on
// 2026-09-18, /landscape wrote every URL with replaceState — so a reader who
// searched, filtered and opened a card pressed Back and LEFT THE SITE — while
// only /landscape closed a card on a press outside it.
//
// Both halves are fixed by shared code (src/data/navigatorUrlState.ts's
// historyModeForChange, src/lib/useCardDismissal.ts), and shared code is
// exactly the kind that drifts back apart one page at a time. So the contract
// is pinned here for all three at once, in one table: a map added later has an
// obvious place to join, and a map that quietly stops honouring a clause fails
// on the clause rather than on something downstream of it.
//
// HOW THIS FILE WAITS, rewritten 2026-09-20. Every wait below is a wait for the
// thing the clause is about — the address changing, the card opening, focus
// arriving — and never a fixed sleep. That is not a speed preference. A fixed
// sleep decides the verdict by the machine's mood: under six local workers on
// 2026-09-20 these nine tests spent 15.3s of their runtime asleep and one of
// them timed out at 30s, and on /learning the 1.6s sleep in the deep-link test
// was SHORTER than the 1.7s the card actually takes to open — a sleep that was
// about to start reporting "a deep link opens nothing" on a page that opens it.
// Waiting for the state says what is wrong when it is wrong, and costs nothing
// when it is right.

const MAPS = [
  {
    name: 'landscape',
    path: 'landscape',
    attr: 'data-landscape-id',
    fragment: 'landscape-entry-',
    // The page's own name for its sticky filter bar — the same selector
    // landscape.tsx measures its card placement against.
    bar: '[data-landscape-filter-bar]',
  },
  {
    name: 'learning',
    path: 'learning',
    attr: 'data-learn-id',
    fragment: 'learn-',
    bar: '[data-learning-filter-bar]',
  },
  {
    name: 'people',
    path: 'people',
    attr: 'data-person-id',
    fragment: 'person-',
    // CHANGED 2026-11-11 ("People to follow"): the row a deep link must clear
    // is the list's sticky header, the only sticky row; the rail beside the
    // list is a column. And Start here shows some people twice (a starting
    // point, then under their letter), so the deep link is measured on the
    // everyone list, where each person is one row.
    bar: '[data-people-list-head]',
    list: 'people?start=everyone',
    // A row opens in place in the list, not as a card over it: pressing
    // elsewhere on the page leaves it open (Escape still folds it).
    inPlace: true,
  },
] as const;

/** Two animation frames: a synchronous listener has run and React has
 *  committed whatever it did. That is the entire window in which a "this must
 *  NOT happen" assertion below could go wrong, so it is the whole wait. */
const twoFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );

for (const map of MAPS) {
  const tile = `details[${map.attr}] > summary`;
  const openCard = `details[${map.attr}][open]`;

  test(`${map.name}: typing replaces history, choosing a filter pushes it`, async ({page}) => {
    await gotoHydrated(page, map.path);
    const before = await page.evaluate(() => history.length);
    const address = () => page.evaluate(() => location.search);

    // Five keystrokes must cost nothing. A reader who typed "agent" and pressed
    // Back expects the map they came from, not "agen", "age", "ag", "a".
    await page.locator('main input[type="search"], main input[type="text"]').first().click();
    await page.keyboard.type('agent', {delay: 60});
    // All three maps write the box into ?q=, from a debounce. Waiting for that
    // write is what gives the count below something to be wrong about: a
    // search box that stopped reaching the address fails HERE, saying so,
    // instead of passing a history check that was never exercised.
    await expect
      .poll(address, {timeout: 10_000, message: 'typing never reached the address'})
      .toContain('q=agent');
    expect(await page.evaluate(() => history.length), 'typing must not fill history').toBe(before);

    // A deliberate choice is a step, and Back is how a reader undoes one.
    const select = page.locator('main select:visible').first();
    const value = await select.locator('option').nth(1).getAttribute('value');
    await select.selectOption(value ?? '');
    await expect
      .poll(address, {timeout: 10_000, message: 'the chosen filter never reached the address'})
      .toContain(`=${value}`);
    expect(await page.evaluate(() => history.length), 'a chosen filter is a history step').toBe(
      before + 1,
    );

    const filtered = await address();
    await page.goBack();
    await expect
      .poll(() => page.evaluate(() => location.pathname), {
        timeout: 10_000,
        message: 'Back must return to the map, not leave the site',
      })
      .toContain(map.path);
    await page.goForward();
    await expect
      .poll(address, {timeout: 10_000, message: 'Forward restores the filtered state'})
      .toBe(filtered);
  });

  test(`${map.name}: a card is dismissed the same way it is on the other two maps`, async ({
    page,
  }) => {
    await gotoHydrated(page, map.path);
    const open = page.locator(openCard);
    const firstTile = page.locator(tile).filter({visible: true}).first();

    await firstTile.click();
    await expect(open, 'a tile opens its card').toHaveCount(1);

    // Escape closes AND hands focus back, or a keyboard reader is dropped at
    // the top of the document with their place lost. Naming the summary it
    // must land on pins more than the old tag-name check: focus has to return
    // to the tile the reader opened, not to some other SUMMARY on the page.
    await page.keyboard.press('Escape');
    await expect(open).toHaveCount(0);
    await expect(firstTile, 'Escape must hand focus back to the tile it opened').toBeFocused();

    // A press on the page behind dismisses an overlay card. (/people's row
    // opens in place, where a press elsewhere is a press on the list.)
    if (!('inPlace' in map)) {
      await firstTile.click();
      await expect(open).toHaveCount(1);
      await page.mouse.click(6, 500);
      await expect(open, 'a press outside the card closes it').toHaveCount(0);
    }

    // ...but a press on a LINK INSIDE the card must not tear it away before the
    // click can navigate. This is why the listener checks containment, and why
    // it is pointerdown rather than click.
    await firstTile.click();
    await expect(open).toHaveCount(1);
    const link = open.locator('a').first();
    if (await link.count()) {
      await link.hover();
      await page.mouse.down();
      await twoFrames(page);
      expect(await open.count(), 'pressing a link inside the card must not close it').toBe(1);
      await page.mouse.up();
    }
  });

  test(`${map.name}: a direct deep link opens the item and clears the sticky bar`, async ({
    page,
  }) => {
    const list = 'list' in map ? map.list : map.path;
    await gotoHydrated(page, list);
    const id = await page.evaluate(
      (a) => document.querySelectorAll(`details[${a}]`)[12]?.getAttribute(a) ?? null,
      map.attr,
    );
    expect(id, 'the map renders addressable items').not.toBeNull();
    const target = id as string;

    await page.goto(`${list}#${map.fragment}${target}`);
    const card = page.locator(`details[${map.attr}=${JSON.stringify(target)}]`);
    await expect(card, 'the deep-linked item exists').toHaveCount(1);
    await expect(
      card,
      'a deep link opens the card rather than stopping at a closed row',
    ).toHaveAttribute('open', '');
    await expect
      .poll(() => card.evaluate((el) => el.contains(document.activeElement)), {
        timeout: 10_000,
        message: 'and puts focus inside it',
      })
      .toBe(true);
    // The scroll is what is being measured, so measure it once it has stopped.
    await page.waitForFunction(
      () =>
        new Promise<boolean>((resolve) => {
          const first = window.scrollY;
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(window.scrollY === first)),
          );
        }),
    );

    const landed = await card.evaluate((el, bar) => {
      const rect = el.getBoundingClientRect();
      // The tallest sticky thing in <main> is the filter bar. A deep link
      // that lands the reader underneath it has delivered them to the
      // filters rather than to the row they asked for — which is what
      // /landscape did until a component stylesheet stopped leaking a 2rem
      // clearance onto a map whose bar is 143px tall.
      //
      // CHANGED 2026-09-20: the bar is asked for by name. This used to read
      // the computed style of EVERY element in <main> to find whatever was
      // sticky, and that walk was not merely slow, it was self-defeating:
      // /landscape's 1,407 tiles then carried `content-visibility: auto` (no
      // longer, since 2026-10-31), so the browser skipped laying out the
      // off-screen ones, and asking all 49,156 elements for a computed style
      // forced every one of them to be laid out anyway. 19.3s of this test's 22s went on undoing the page's main
      // rendering optimisation and measuring a page no reader ever gets. The
      // named bar returns the same number — 173px, 184px, 226px on the three
      // maps, measured both ways on 2026-09-20 — in under a millisecond, and
      // it is the same selector the page itself measures against.
      const barEl = document.querySelector<HTMLElement>(`main ${bar}`);
      const barBox = barEl?.getBoundingClientRect();
      return {
        top: rect.top,
        barBottom: barBox ? barBox.bottom : 0,
        barIsSticky: barEl ? getComputedStyle(barEl).position === 'sticky' : false,
        // And nothing ELSE may be painted over the row's first line, which is
        // the part of the old walk's generality worth keeping. Three hit tests
        // across the top of the row cost about 7ms and catch an overlay that
        // arithmetic against one bar cannot.
        covering: [0.25, 0.5, 0.75]
          .map((across) =>
            document.elementsFromPoint(
              Math.round(rect.left + rect.width * across),
              Math.round(rect.top + 3),
            ),
          )
          .map((stack) => stack[0])
          .filter((node) => !node || !el.contains(node))
          .map((node) => (node ? `${node.tagName}.${String(node.className)}` : 'nothing')),
      };
    }, map.bar);

    // Without this the clause below passes on any page that has no bar at all:
    // a bar renamed, deleted or made non-sticky would leave barBottom at 0 and
    // every row would "clear" it.
    expect(
      landed.barIsSticky,
      `${map.bar} is not a sticky bar, so the clearance below is checking nothing`,
    ).toBe(true);
    expect(landed.barBottom, 'the sticky bar is not on screen').toBeGreaterThan(20);
    expect(
      landed.top,
      `the item must sit below the sticky bar (bar reaches ${landed.barBottom})`,
    ).toBeGreaterThanOrEqual(landed.barBottom - 1);
    expect(landed.covering, 'something is drawn over the top of the deep-linked row').toEqual([]);
  });
}

// ADDED 2026-10-17 (weight judge, found on main too): each map's own search
// box is in the server HTML and looks ready seconds before its scripts arrive
// — 5 to 8 s on a cheap phone. Text typed then used to vanish at hydration and
// leave the board unfiltered ("All 1,855"). The navbar search already kept it.
const SEARCH_BOX: Record<(typeof MAPS)[number]['name'], string> = {
  landscape: '#landscape-q',
  learning: '#learning-search',
  people: '#people-search',
};

for (const map of MAPS) {
  test(`${map.name}: text typed before the page hydrated is searched for, not erased`, async ({page}) => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/assets\/js\/.*\.js$/, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto(map.path, {waitUntil: 'commit'});
    await page.waitForSelector(SEARCH_BOX[map.name], {state: 'attached'});
    await page.locator(SEARCH_BOX[map.name]).fill('python');
    release();
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 60_000});
    await expect(page.locator(SEARCH_BOX[map.name])).toHaveValue('python');
    await expect.poll(() => page.evaluate(() => new URLSearchParams(location.search).get('q'))).toBe('python');
  });
}
