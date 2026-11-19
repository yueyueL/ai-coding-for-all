import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * The one tile family of the three maps (src/components/MapTile), decided
 * 2026-09-24: named rows with picks inside their groups, on /landscape,
 * /learning and every shelf page. What is pinned here is what the design
 * decision promised and what its judge measured going wrong:
 *
 *   - the order on screen is the order a keyboard walks (no `dense` packing,
 *     even column counts, picks first);
 *   - a pick is never narrower than an ordinary tile, and only "slightly
 *     larger" — about two tracks on a wide screen, the full row on a phone;
 *   - a name is printed in full and wraps; it is never cut to one line;
 *   - while a filter is on, no band stands over nothing and counts say
 *     "n of N";
 *   - on a phone a long list shows its picks and six rows, then a
 *     server-rendered "Show k more"; a filter or a #fragment opens it.
 *
 * UPDATED 2026-10-19 for /landscape only: recommended picks are two or
 * three tracks wide, one ordinary row high. Their full recommendation is in
 * the card. Ordinary Names tiles retain two lines and their accessible full
 * name; narrowed results progressively reveal more information.
 * /learning, /people and shelf pages keep the existing named-row geometry.
 *
 * CHANGED 2026-10-31 for /landscape only (the Map, DESIGN.md "Landscape" 4):
 * two tiers instead of wider picks — a shelf's MARKS (its Featured rows; since
 * the terms round of 2026-10-31 a usage number no longer makes one) are large logos with their whole names
 * in a row of their own, then its NAMES are full-name rows that wrap and are
 * never cut; a long shelf folds after 20 names (12 on a phone) at every
 * width. What stays pinned on every map: keyboard order is screen order,
 * names are whole, no band over nothing while filtering, and the fold.
 *
 * Every assertion reads a real box or a real attribute in the built page.
 */

const MAPS = [
  {name: 'landscape', path: 'landscape', attr: 'data-landscape-id'},
  {name: 'learning', path: 'learning', attr: 'data-learn-id'},
  {name: 'shelf page', path: 'docs/tools/terminal-agents#shelf-group-terminal-desktop-agents-terminal', attr: 'data-landscape-id'},
  // /people left the tile family on 2026-11-11: "People to follow" is one
  // list of PersonRow rows (people.spec.ts pins its order, sizes and fold).
] as const;

/** The grids on the page, as lists of their cells' boxes, in DOM order. */
async function grids(page: Page, limit = 60) {
  return page.evaluate((max) => {
    const out: {pick: boolean; top: number; left: number; width: number; height: number; gap: number}[][] = [];
    for (const ul of document.querySelectorAll('main [data-map-fold-scope] > ul')) {
      const gap = parseFloat(getComputedStyle(ul).columnGap) || 0;
      const cells = [...ul.children].map((cell) => {
        const box = cell.getBoundingClientRect();
        return {
          pick: cell.hasAttribute('data-map-pick'),
          top: Math.round(box.top + window.scrollY),
          left: Math.round(box.left),
          width: Math.round(box.width),
          height: Math.round(box.height),
          gap,
        };
      }).filter((cell) => cell.width > 0);
      if (cells.length > 1) out.push(cells);
      if (out.length >= max) break;
    }
    return out;
  }, limit);
}

for (const map of MAPS) {
  test(`${map.name}: the screen order of the tiles is the keyboard order`, async ({page}) => {
    for (const width of [1440, 1024]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, map.path);
      const lists = await grids(page);
      expect(lists.length, `no tile grid measured at ${width}px`).toBeGreaterThan(0);
      for (const cells of lists) {
        for (let index = 1; index < cells.length; index += 1) {
          const before = cells[index - 1];
          const after = cells[index];
          // Reading order: the next cell in the DOM is on the same row further
          // right, or on a later row. `dense` packing is what broke this.
          const sameRow = Math.abs(after.top - before.top) <= 2;
          expect(
            sameRow ? after.left > before.left : after.top > before.top,
            `at ${width}px cell ${index} sits before cell ${index - 1} on screen`,
          ).toBe(true);
        }
      }
    }
  });

  test(`${map.name}: a pick is never narrower than an ordinary tile, and spans two tracks when there are two`, async ({
    page,
  }) => {
    // /landscape's picks lead their shelf's own grid at their own size
    // since 2026-11-11 (a row of marks before that): 'Landscape picks …'
    // below and landscape-landmarks.spec.ts pin them.
    test.skip(map.name === 'landscape', 'pinned by the Landscape picks test below');
    for (const width of [1440, 1024, 768, 390, 360]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, map.path);
      const lists = (await grids(page)).filter(
        (cells) => cells.some((cell) => cell.pick) && cells.some((cell) => !cell.pick),
      );
      expect(lists.length, `no list with a pick at ${width}px`).toBeGreaterThan(0);
      for (const cells of lists) {
        const pick = cells.find((cell) => cell.pick)!;
        const plain = cells.find((cell) => !cell.pick)!;
        expect(pick.width, `a pick is narrower than a tile at ${width}px`).toBeGreaterThanOrEqual(
          plain.width - 1,
        );
        const columns = new Set(cells.map((cell) => cell.left)).size;
        if (columns > 1) {
          if (map.name === 'landscape') {
            // Landscape picks differ in width, preserving the ordinary row
            // height. Other maps keep their existing geometry.
            expect(Math.abs(pick.height - plain.height)).toBeLessThanOrEqual(1);
            const gap = 3;
            expect(pick.width, `a pick spans fewer than two tracks at ${width}px`).toBeGreaterThanOrEqual(
              plain.width * 2 + gap - 4,
            );
          } else {
            // Two tracks and the gap between them, not two rows as well.
            // CHANGED 2026-11-11: the list's own column gap, not a fixed 6px.
            // A shelf page's rows are hairline rows since the whole-site
            // round, 1rem apart (ShelfLandscape/styles.module.css); /learning
            // keeps its boxed tiles 6px apart. The rule is the same: two
            // tracks and one gap.
            expect(Math.abs(pick.width - (plain.width * 2 + pick.gap))).toBeLessThanOrEqual(4);
          }
        }
      }
    }
  });
}

// CHANGED 2026-11-11 (whole-site round; was "Landscape marks lead their
// shelf as large logos with whole names"): a pick still leads its shelf with
// a logo at least twice a name row's and its whole name, but in the shelf's
// own grid, not a row of marks above it, and under its name it says who it
// is for on a muted line (never the summary or the reason). Nothing scrolls
// sideways at any width.
for (const width of [1440, 390, 360]) {
  test(`Landscape picks lead their shelf's own grid as ringed logos with whole names at ${width}px`, async ({browser}) => {
    const context = await browser.newContext({
      viewport: {width, height: width < 500 ? 844 : 900},
      hasTouch: width < 500,
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'landscape');
      const audit = await page.evaluate(() => {
        const shelves = [...document.querySelectorAll('main h4[id]')].map((heading) => heading.parentElement!);
        const out = {withMarks: 0, misplaced: 0, small: 0, cut: [] as string[], unsaid: 0, narrow: 0};
        for (const shelf of shelves.slice(0, 30)) {
          const list = shelf.querySelector('[data-map-fold-scope] > ul');
          const cells = list ? ([...list.children] as HTMLElement[]) : [];
          const marks = cells.filter((cell) => cell.hasAttribute('data-map-lead'));
          if (marks.length === 0) continue;
          out.withMarks += 1;
          // The leading cells, in the same list as the names.
          if (cells.slice(0, marks.length).some((cell) => !cell.hasAttribute('data-map-lead'))) out.misplaced += 1;
          const nameCell = cells.find((cell) => !cell.hasAttribute('data-map-pick'));
          const nameRow = nameCell?.querySelector('summary > [data-logo-state]');
          for (const mark of marks) {
            const plate = mark.querySelector<HTMLElement>('summary > [data-logo-state]')!;
            if (plate.getClientRects().length === 0) continue;
            if (nameRow && plate.getBoundingClientRect().width < nameRow.getBoundingClientRect().width * 1.9) out.small += 1;
            // Never narrower than an ordinary name's cell.
            if (nameCell && mark.getBoundingClientRect().width < nameCell.getBoundingClientRect().width - 1) out.narrow += 1;
            if (!(mark.querySelector('summary [class*="tileFor"]')?.textContent ?? '').trim()) out.unsaid += 1;
            const name = mark.querySelector<HTMLElement>('summary [data-map-name]')!;
            if (name.scrollHeight > name.clientHeight + 1 || name.scrollWidth > name.clientWidth + 1) {
              out.cut.push((name.textContent ?? '').trim());
            }
          }
        }
        return out;
      });
      expect(audit.withMarks, 'shelves with picks').toBeGreaterThan(10);
      expect(audit.misplaced, 'a shelf whose names come before its picks').toBe(0);
      expect(audit.narrow, 'a pick narrower than an ordinary name').toBe(0);
      expect(audit.unsaid, 'a pick that does not say who it is for').toBe(0);
      expect(audit.small, 'a mark no larger than a name row').toBe(0);
      expect(audit.cut, 'a mark whose name is cut').toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      await expect(page.locator('main summary [class*="why_"], main summary [class*="line_"]')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

// STRENGTHENED 2026-10-31: /landscape's names too (its two-line clamp and
// "U. …" face are gone; every name prints in full and wraps).
for (const path of ['learning', 'landscape#resources-university-class-materials']) test(`/${path}: a long name is printed in full and wraps; no tile cuts its name`, async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, path);
  // On the Map, the class-materials shelf itself (its names run longest).
  const names = await page.evaluate((scoped) =>
    [
      ...(scoped
        ? document.getElementById('resources-university-class-materials')!.parentElement!
        : document.querySelector('main')!
      ).querySelectorAll<HTMLElement>('[data-map-name]'),
    ].filter((name) => name.checkVisibility()).slice(0, 400).map((name) => {
      const style = getComputedStyle(name);
      return {
        text: (name.textContent ?? '').trim(),
        whiteSpace: style.whiteSpace,
        // "none" (no clamp) reads as 0, as an unset value does.
        clamp: Number(
          [style.webkitLineClamp, style.getPropertyValue('-webkit-line-clamp')].find((value) => value && value !== 'none') || 0,
        ),
        textOverflow: style.textOverflow,
        lines: name.getBoundingClientRect().height / parseFloat(style.lineHeight),
      };
    }),
  path !== 'learning');
  // The shelf shows its marks and twenty names before its fold.
  expect(names.length).toBeGreaterThan(path === 'learning' ? 100 : 20);
  for (const name of names) {
    expect(name.whiteSpace, `${name.text} is forced onto one line`).not.toBe('nowrap');
    expect(name.textOverflow).not.toBe('ellipsis');
    expect(name.clamp === 0 || name.clamp >= 3, `${name.text} is clamped to ${name.clamp}`).toBe(true);
    if (path !== 'learning') expect(name.clamp, `${name.text} is clamped on the Map`).toBe(0);
  }
  // And a long one really does use more than one line at this width.
  const long = names.find((name) => name.text.length > 55);
  expect(long, 'no long name to measure').toBeTruthy();
  expect(long!.lines, `"${long!.text}" rendered on one line`).toBeGreaterThan(1.5);
});

test('while filtering, no band stands over nothing and every count reads "n of N"', async ({page}) => {
  await gotoHydrated(page, 'landscape?q=korean');
  await expect(page.getByRole('status')).toContainText(/of [\d,]+ shown/);
  const audit = await page.evaluate(() => {
    const empty: string[] = [];
    // Every group band and shelf heading on the page has at least one tile
    // under it, and so does every route heading.
    for (const group of document.querySelectorAll('main section[aria-labelledby]')) {
      if (group.querySelectorAll('details[data-landscape-id]').length === 0) {
        empty.push(group.querySelector('h2, h3')?.textContent ?? '?');
      }
    }
    const counts = [...document.querySelectorAll('main [class*="count_"], main [class*="blockCount"], main [class*="panelCount"]')]
      .map((node) => (node.textContent ?? '').trim())
      .filter(Boolean);
    return {empty, counts, folds: document.querySelectorAll('main details[data-map-fold]').length};
  });
  expect(audit.empty, 'a heading over no entries while filtering').toEqual([]);
  expect(audit.counts.length).toBeGreaterThan(3);
  expect(audit.counts.some((text) => / of /.test(text)), 'no "n of N" count while filtering').toBe(true);
  expect(audit.folds, 'a filtered list is never folded').toBe(0);

  await gotoHydrated(page, 'learning?q=korean');
  const learningEmpty = await page.evaluate(() =>
    [...document.querySelectorAll('main section[aria-labelledby^="lgrp-"], main section[aria-labelledby^="lroute-"]')]
      .filter((section) => section.querySelectorAll('details[data-learn-id]').length === 0)
      .map((section) => section.getAttribute('aria-labelledby')),
  );
  expect(learningEmpty, 'a /learning heading over no entries while filtering').toEqual([]);
});

// The line is drawn from a context the board provides, not from a prop that
// changes every tile at once (MapFilteringContext says why). Pinned on all
// three maps, because each board provides its own.
//
// CHANGED 2026-09-26 for /landscape: its line follows the density store, not
// "any filter is on" — a broad non-text filter that leaves more than 300
// entries keeps the map, with no line (mapDensityFor). Since 2026-09-27 the
// same holds for a search. "python" left 277 on /landscape until the
// 2026-11-01 research intake took it to 305, over the line, so the query is
// "jupyter" (28 on /landscape, 19 on /learning, 3 on the courses page); the invariant kept on every map is that no line is drawn before a
// search, one is drawn on ordinary tiles during it, and none after it.
test('a summary line appears under the tiles while a search is on, and goes when it is cleared', async ({page}) => {
  for (const map of [
    {path: 'landscape', attr: 'data-landscape-id', input: '#landscape-q'},
    {path: 'learning', attr: 'data-learn-id', input: '#learning-search'},
    {path: 'docs/learn/courses', attr: 'data-landscape-id', input: '#shelf-filter input[type="search"]'},
  ]) {
    await gotoHydrated(page, map.path);
    const lines = page.locator(`details[${map.attr}] > summary [class*="line_"]`);
    await expect(lines, `${map.path}: a summary line before any search`).toHaveCount(0);
    const box = page.locator(map.input).first();
    await box.fill('jupyter');
    await expect
      .poll(() => lines.count(), {message: `${map.path}: no summary line while searching`, timeout: 15000})
      .toBeGreaterThan(0);
    // The line is the row's own summary, never a pick's (its reason says it).
    const sample = await page.evaluate((attr) => {
      const line = document.querySelector(`details[${attr}] > summary [class*="line_"]`);
      const tile = line?.closest('details');
      return {
        line: (line?.textContent ?? '').trim(),
        card: (tile?.querySelector('[class*="cardSummary"]')?.textContent ?? '').trim(),
        pick: Boolean(tile?.closest('[data-map-pick]')),
      };
    }, map.attr);
    expect(sample.line.length, `${map.path}: an empty summary line`).toBeGreaterThan(0);
    if (sample.card) expect(sample.card, `${map.path}: the line is not the row's summary`).toBe(sample.line);
    // CHANGED 2026-10-31 for /landscape: no face there prints a pick's
    // reason any more, so a narrowed pick says what it is with its summary,
    // like every other row. The other maps keep the reason on the face.
    if (map.path !== 'landscape') expect(sample.pick, `${map.path}: a pick drew a summary line`).toBe(false);
    await box.fill('');
    await expect
      .poll(() => lines.count(), {message: `${map.path}: summary lines left after clearing`, timeout: 15000})
      .toBe(0);
  }
});

test.describe('the phone fold', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true});

  test('a long list shows its picks and six rows, then "Show k more", which opens the rest', async ({
    page,
  }) => {
    await gotoHydrated(page, 'learning');
    const scope = page.locator('main [data-map-fold-scope]:has(> details[data-map-fold])').first();
    const cells = scope.locator('> ul > li');
    const total = await cells.count();
    const picks = await scope.locator('> ul > li[data-map-pick]').count();
    const visible = await cells.evaluateAll((all) => all.filter((cell) => cell.getClientRects().length > 0).length);
    expect(visible, 'picks plus six rows on the first view').toBe(picks + 6);
    const summary = scope.locator('> details[data-map-fold] > summary');
    await expect(summary).toHaveAccessibleName(`Show ${total - picks - 6} more`);
    const box = await summary.boundingBox();
    expect(box?.height ?? 0, 'a 44px target').toBeGreaterThanOrEqual(44);
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect
      .poll(() => cells.evaluateAll((all) => all.filter((cell) => cell.getClientRects().length > 0).length))
      .toBe(total);
    await expect(summary).toHaveAccessibleName('Show fewer');
    // A keyboard reader continues from the first row that appeared.
    await expect(cells.nth(picks + 6).locator('summary')).toBeFocused();
  });

  test('a #fragment to a folded row opens its list and its card', async ({page}) => {
    await gotoHydrated(page, 'learning');
    const hidden = await page.evaluate(() => {
      const scope = document.querySelector('main [data-map-fold-scope]:has(> details[data-map-fold])')!;
      const cells = [...scope.querySelectorAll(':scope > ul > li')];
      return cells.find((cell) => cell.getClientRects().length === 0)?.querySelector('details')?.id ?? null;
    });
    expect(hidden, 'no folded row to link to').toBeTruthy();
    await page.evaluate((id) => {
      window.location.hash = id!;
    }, hidden);
    const row = page.locator(`details[id="${hidden}"]`);
    await expect(row).toHaveJSProperty('open', true);
    await expect(row.locator('> summary')).toBeVisible();
  });

  test('without JavaScript the fold is a native disclosure', async ({browser}) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: {width: 390, height: 844},
    });
    const page = await context.newPage();
    await page.goto('learning', {waitUntil: 'domcontentloaded'});
    const scope = page.locator('main [data-map-fold-scope]:has(> details[data-map-fold])').first();
    const cells = scope.locator('> ul > li');
    const total = await cells.count();
    const visibleBefore = await cells.evaluateAll((all) => all.filter((cell) => cell.getClientRects().length > 0).length);
    expect(visibleBefore).toBeLessThan(total);
    await scope.locator('> details[data-map-fold] > summary').click();
    const visibleAfter = await cells.evaluateAll((all) => all.filter((cell) => cell.getClientRects().length > 0).length);
    expect(visibleAfter, 'every row is in the server HTML and opens natively').toBe(total);
    await context.close();
  });

  // CHANGED 2026-10-26 (design-led pages): /learning opens on its guided
  // journeys, so its first tile is measured from the catalogue's heading —
  // and a link that asks for the catalogue (here ?kind=) folds the journeys
  // and still lands its first tile on the first screen.
  test('the first entry is near the top of a phone screen', async ({page}) => {
    for (const [path, from] of [
      ['landscape', null],
      ['learning', '#learning-browse'],
      ['learning?kind=books', null],
    ] as const) {
      await gotoHydrated(page, path);
      // CHANGED 2026-11-12: measured once the filtered list has drawn. Read
      // straight after hydration, ?kind=books could still show the whole
      // list, whose first tile sits higher, so a fast machine passed what
      // CI failed.
      if (path === 'learning?kind=books') {
        await expect(page.locator('#learning-kind')).toHaveValue('books');
        await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
      }
      const top = await page.evaluate((origin) => {
        const y = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
        return (
          y(document.querySelector('main [data-map-name]')!.closest('summary')!) -
          (origin ? y(document.querySelector(origin)!) : 0)
        );
      }, from);
      // judge.md: 555-753 before on 390x844, target 420. Pinned where it
      // lands now, with room for a line of copy, so it cannot drift back.
      // /learning: 397 under its heading; folded by ?kind=books, 585.
      //
      // CHANGED round 3 (2026-10-27), presentation only: on a phone the
      // "I want to…" chips were one sideways row (2,406px, cut at the right
      // edge); they are a labelled full-width select (convention 8; an
      // inline label would cut the longer sentences, 316px needed against
      // 278px at 390). And on a filtered page up to 430px the count takes
      // its own line, so the search box shows its whole placeholder ("Try
      // “Python” or “" before — mobile.spec pins it at 360). A filtered
      // arrival (?kind=books) therefore lands its first tile at ~686,
      // still on the first screen of an 844px phone with its name and line
      // whole; pinned there with ~25px of room. The unfiltered /learning
      // (from its catalogue heading) and /landscape keep their pins.
      //
      // CHANGED 2026-10-31 for /landscape (DESIGN.md "Landscape" 1; the
      // deliberate new threshold of explore-landscape.md risk 2): its first
      // screen is the map's contents — the three sections and the thirteen
      // areas as rows, each one press from its entries — so the first entry
      // sits under it, about 1.75 phone screens down (1,480px measured). The
      // pin holds it there; landscape-map-invariants.spec.ts pins the
      // contents on the first screen.
      // CHANGED 2026-10-31 (terms round): the phone's areas sit two by two,
      // so the first entry is closer (1,308px measured at 390x844); the pin
      // drops from 1,650 to 1,480.
      // CHANGED 2026-11-11 (whole-site round): the first screen is a field
      // map (three pillar tabs over one pillar's areas) and the first entry
      // starts on it: 776px measured; the pin drops from 1,480 to 844.
      // CHANGED 2026-11-12 (same round), for ?kind=books: every Learn page
      // now opens under the Learn bar (Learning map, Courses, In your
      // language, By your situation, Guides: 48px on a phone), so a filtered
      // arrival lands its first tile at 714 (713.9 on CI, and locally with
      // Arial or the system font). The pin moves from 710 to 740, the same
      // ~25px of room; the tile is still whole on the first screen.
      const limit = path === 'learning' ? 480 : path === 'learning?kind=books' ? 740 : 844;
      expect(top, `/${path}: first tile at y=${Math.round(top)}`).toBeLessThan(limit);
    }
  });

  // Arial reproduces the Ubuntu runner's measured 623.453125px first tile:
  // its wider heading used to push the About disclosure onto another row.
  // Keep both the original first-screen limit and real touch target sizes.
  for (const width of [390, 360]) {
    test(`the phone header fits the Arial fallback at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      await gotoHydrated(page, 'landscape');
      await page.addStyleTag({content: `:root {
        --ifm-font-family-base: Arial, sans-serif;
        --ifm-heading-font-family: var(--ifm-font-family-base);
      }`});
      const heading = page.locator('main h1');
      const about = page.locator('main header details > summary');
      await expect(about).toHaveAccessibleName('About this map');
      await expect(heading).toHaveText('The AI coding landscape');
      // CHANGED 2026-10-27 (round 2): the title is the site's page title
      // (PageHeader, --hub-title-page, 30px here, up from 24px), alone on its
      // row; "About" ends the modes' row instead of the title's, so the
      // header is still two rows and adds none.
      const tabs = page.getByRole('tablist', {name: 'Landscape view'});
      const titleBox = await heading.boundingBox();
      const tabsBox = await tabs.boundingBox();
      const aboutBox = await about.boundingBox();
      expect(aboutBox!.height, 'keep a 44px touch target').toBeGreaterThanOrEqual(44);
      expect(aboutBox!.width, 'the shorter label still has a 44px target').toBeGreaterThanOrEqual(44);
      expect(tabsBox!.y, 'the modes follow the title').toBeGreaterThanOrEqual(titleBox!.y + titleBox!.height - 1);
      expect(aboutBox!.x, 'About fits beside the modes').toBeGreaterThanOrEqual(tabsBox!.x + tabsBox!.width);
      expect(aboutBox!.y, 'About does not add another header row').toBeLessThan(tabsBox!.y + tabsBox!.height);
      if (width === 390) {
        // CHANGED 2026-11-11: the first screen is the field map; with Arial
        // its three pillar tabs and its first area still start on it.
        const top = await page.locator('#landscape-contents nav[aria-label$=": areas"] a').first().evaluate((link) =>
          link.getBoundingClientRect().top + window.scrollY,
        );
        expect(top, '/landscape with Arial: the field map starts on the first screen').toBeLessThan(800);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await about.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('main header details')).toHaveJSProperty('open', true);
      await expect(page.locator('main header details a[href$="/docs/start-here/glossary"]')).toBeVisible();
      await expect(about.getByText('About', {exact: true})).toBeVisible();
      await page.setViewportSize({width: 1280, height: 844});
      await expect(about.getByText('About this map', {exact: true})).toBeVisible();
      await expect(about.getByText('About', {exact: true})).not.toBeVisible();
      await expect(about).toHaveAccessibleName('About this map');
    });
  }

});

// CHANGED 2026-09-26: Directory is a real mode again, so ?atlas=directory
// OPENS it (from 2026-09-24 it healed to Browse), and each legacy view address
// opens the mode it always named — view=card the Directory, view=grid and its
// tile= size the map — rewritten to atlas= without a history step. The
// invariant is unchanged: an old bookmark lands where it meant, and arriving
// by one never pushes an extra entry.
test('a legacy map address opens the mode it named and heals without a history step', async ({page}) => {
  await gotoHydrated(page, 'landscape?atlas=start');
  const start = await page.evaluate(() => history.length);
  // CHANGED 2026-09-27: the map address searches "claude" (102 results), not
  // "agent" (958). A search that leaves more than 300 now keeps the map without
  // summary lines (mapDensityFor), and this test is about the address healing,
  // not about how broad a search may be before its tiles are labelled.
  for (const [legacy, mode, healed] of [
    ['atlas=directory&q=agent', 'directory', '?atlas=directory&q=agent'],
    ['view=card&q=agent', 'directory', '?q=agent&atlas=directory'],
    ['view=grid&tile=64&q=claude', 'map', '?q=claude'],
  ] as const) {
    await page.goto(`landscape?${legacy}`);
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
    await expect(page.locator(`[data-atlas-mode="${mode}"]`)).toBeVisible();
    await expect(page.getByRole('tab', {name: mode === 'map' ? 'Map' : 'List'})).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect.poll(() => page.evaluate(() => location.search), {timeout: 15_000}).toBe(healed);
    // Both modes print each entry's purpose once a query narrows them.
    await expect
      .poll(() => page.locator('details[data-landscape-id] summary [class*="line_"]').count(), {
        timeout: 15_000,
        message: `${legacy}: no summary lines while filtering`,
      })
      .toBeGreaterThan(10);
  }
  expect(
    await page.evaluate(() => history.length),
    'arriving by an old address must not push an extra entry',
  ).toBe(start + 3);
});

// ADDED 2026-09-26: how much a Landscape tile says follows the result set.
// The unfiltered map is logos and names of at most two lines, with no summary
// and no fact chip; a search labels the tiles (names in full, a summary line); a very
// small result set reads as Directory rows (purpose and facts); and a change
// the reader's typing causes waits for a pause, so the tiles never change
// shape between two keystrokes.
test('landscape tiles say more as the map narrows, and typing never reshapes them mid-word', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape');
  const density = () => page.locator('main [data-density]').getAttribute('data-density');
  expect(await density()).toBe('map');
  expect(await page.locator('main summary [class*="line_"]').count(), 'a summary line on the map').toBe(0);
  expect(await page.locator('main summary [class*="fact_"]').count(), 'a fact chip on the map').toBe(0);
  // CHANGED 2026-10-31 (the Map): a name on the map is whole and wraps — no
  // two-line clamp, no cut — and its full text starts the accessible name.
  // The invariant kept is the one this line always pinned: the name is never
  // lost; the map stays compact by its tiers, not by cutting names.
  const kimi = page.locator('details[data-landscape-id="kimi-code-cli"] > summary');
  await expect(kimi.locator('[data-map-name]')).toHaveCSS('-webkit-line-clamp', 'none');
  await expect(kimi.locator('[data-map-name]')).toHaveText('Kimi Code CLI');
  expect(await kimi.getAttribute('aria-label')).toMatch(/^Kimi Code CLI, /);

  const box = page.locator('#landscape-q');
  await box.click();
  // Typed at a steady pace, the map narrows but keeps its shape. Every change
  // of the attribute AND every keystroke the box receives is recorded in the
  // page with the page's own clock, so nothing between two samples is missed.
  //
  // CHANGED 2026-09-26: this used to read the change log when
  // keyboard.type() resolved and call anything in it "while typing". Under
  // four workers the last keyup's acknowledgement waited behind the render
  // the last character started, so type() resolved a second or more after
  // the last character went in, and a switch the page made correctly, after
  // the pause, was reported as mid-word (the flake seen in the first full run
  // of this branch). The page's own timestamps say what the assertion means,
  // and they say more: no change before the last keystroke, and none within
  // the settle time after it.
  await page.evaluate(() => {
    const map = document.querySelector('main [data-density]')!;
    const record = {changes: [] as {at: number; to: string}[], keys: [] as number[]};
    (window as unknown as {__typing: typeof record}).__typing = record;
    new MutationObserver(() =>
      record.changes.push({at: performance.now(), to: map.getAttribute('data-density') ?? ''}),
    ).observe(map, {attributes: true, attributeFilter: ['data-density']});
    document.querySelector('#landscape-q')!.addEventListener('input', () => record.keys.push(performance.now()));
  });
  await page.keyboard.type('postgres', {delay: 90});
  await expect
    .poll(() => page.evaluate(() => (window as unknown as {__typing: {keys: number[]}}).__typing.keys.length))
    .toBe('postgres'.length);
  // Once the typing pauses, a very small result set reads as rows.
  await expect.poll(density, {timeout: 10_000}).toBe('rows');
  const typing = await page.evaluate(
    () => (window as unknown as {__typing: {changes: {at: number; to: string}[]; keys: number[]}}).__typing,
  );
  const lastKey = Math.max(...typing.keys);
  const early = typing.changes.filter((change) => change.at < lastKey + 400);
  expect(
    early.map((change) => `${change.to} ${Math.round(change.at - lastKey)}ms after the last keystroke`),
    'the tiles changed shape while typing, or before the pause after it',
  ).toEqual([]);
  await expect(page.locator('main summary [class*="fact_"]').first()).toBeVisible();
  // A broader word labels the tiles once the typing settles.
  await box.fill('');
  await box.fill('claude');
  await expect.poll(density, {timeout: 10_000}).toBe('labels');
  await expect(page.locator('main summary [class*="line_"]').first()).toBeVisible();
  // Clearing the search returns the map.
  await page.getByRole('button', {name: 'Clear all filters'}).click();
  await expect.poll(density, {timeout: 10_000}).toBe('map');
  expect(await page.locator('main summary [class*="line_"]').count()).toBe(0);
});

// /people joined the tile family on 2026-09-25 and left it on 2026-11-11
// ("People to follow", DESIGN.md §4.3): its people are PersonRow rows in one
// list, A–Z under letters, with no fold. Its halves of the checks this block
// held — one size for everyone, no heading over nobody, the line under each
// name, the phone row and sheet, a #person link that lands, the no-JS list —
// are pinned in people.spec.ts against the rows.

// ADDED 2026-10-26 (polish round 4). Round 2 put every /learning tile's facts
// on a line of their own under the name ("Newcomer · 3 languages"): readable,
// but the page grew from 49 to 57 desktop screens. The line now follows the
// name on the name's own last line where it fits, and drops under it WHOLE
// where it does not — never split between the two.
test('a Learning tile\'s facts follow its name where they fit and drop under it whole where not', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');
  // Long lists fold on a wide screen since 2026-11-04; open them, as a reader
  // would, so the measurement covers as many tiles as before.
  await page.evaluate(() => {
    for (const fold of document.querySelectorAll<HTMLDetailsElement>('main details[data-map-fold]')) fold.open = true;
  });
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('main li:not([data-map-pick]) > details[data-learn-id] > summary')]
      .slice(0, 300)
      .map((tile) => {
        const name = tile.querySelector<HTMLElement>('[data-map-name]')!;
        const line = tile.querySelector<HTMLElement>('[class*="factLine"]');
        if (!line) return null;
        const nameRects = [...name.getClientRects()];
        const last = nameRects[nameRects.length - 1]!;
        const lineRects = [...line.getClientRects()];
        const box = line.getBoundingClientRect();
        return {
          text: (name.textContent ?? '').trim(),
          facts: (line.textContent ?? '').trim(),
          // One box: an inline-block is never split across the name's line
          // and the next one.
          boxes: lineRects.length,
          beside: Math.abs(box.bottom - last.bottom) < 4 && box.left >= last.right,
          under: box.top >= last.bottom - 2,
          // The name's own text stays the name: the facts sit beside it,
          // outside [data-map-name], which the Icons tag and tests read.
          inName: name.contains(line),
        };
      })
      .filter(Boolean),
  );
  expect(rows.length, 'tiles with a fact line').toBeGreaterThan(200);
  for (const row of rows) {
    expect(row!.boxes, `${row!.text}: the fact line is split`).toBe(1);
    expect(row!.beside || row!.under, `${row!.text}: "${row!.facts}" is neither beside nor under the name`).toBe(true);
    expect(row!.inName, `${row!.text}: the facts are part of the name`).toBe(false);
  }
  const beside = rows.filter((row) => row!.beside).length;
  // Measured at 1440: 1,158 of 1,897 (61%). A floor well under it.
  expect(beside / rows.length, 'facts on the name\'s line').toBeGreaterThan(0.4);
  expect(rows.some((row) => row!.under), 'a long name still drops its facts under it').toBe(true);

});

// ADDED 2026-10-26 (polish round 4): the top of both maps was a wall of
// controls — the first tile at y=550 at 1440. The filter bar is now one line,
// as /landscape's: no label drawn over Search and the first selects (the box
// and "Any …" say what they are), each still named for a screen reader; the
// secondary row (Browse by, Show, Jump, the key) is quieter and shorter.
for (const map of [
  {path: 'learning', search: 'learning-search', fields: ['learning-kind', 'learning-level'], bar: '[data-learning-filter-bar]'},
  // /people's list header is pinned in people.spec.ts since 2026-11-11.
]) {
  test(`/${map.path} at 1440: one line of search and filters, every field named, the first tile sooner`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, map.path);
    const search = page.locator(`#${map.search}`);
    await expect(search).toBeVisible();
    await expect(search).toHaveAccessibleName('Search');
    const tops: number[] = [];
    for (const id of [map.search, ...map.fields]) {
      const field = page.locator(`#${id}`);
      await expect(field).toBeVisible();
      // Named by its own <label>, which is not drawn.
      const label = page.locator(`label[for="${id}"]`);
      await expect(label).toHaveCount(1);
      expect((await label.boundingBox())?.width ?? 0, `#${id}'s label is drawn`).toBeLessThanOrEqual(1);
      expect((await field.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent ?? '')).trim()).not.toBe('');
      tops.push(Math.round((await field.boundingBox())!.y));
    }
    expect(Math.max(...tops) - Math.min(...tops), 'search and the selects share a line').toBeLessThanOrEqual(2);
    // The selects inside "More filters" keep their drawn labels.
    await page.locator(`${map.bar} details > summary`).first().click();
    const inside = page.locator(`${map.bar} details[open] label`).first();
    await expect(inside).toBeVisible();
    expect((await inside.boundingBox())?.width ?? 0).toBeGreaterThan(20);
    await page.locator(`${map.bar} details > summary`).first().click();
    // /learning from its catalogue heading since 2026-10-26: the guided
    // journeys come first (mobile.spec.ts says why); 392 measured.
    const top = await page.evaluate((from) => {
      const y = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
      return (
        y(document.querySelector('main [data-map-name]')!.closest('summary')!) -
        (from ? y(document.querySelector(from)!) : 0)
      );
    }, map.path === 'learning' ? '#learning-browse' : '#people-everyone');
    // 550 before polish round 4; 489 measured after. Since 2026-10-26 both
    // maps open on their introductions (/learning's journeys, /people's
    // people), so the controls are measured from the directory's own heading.
    expect(top, `/${map.path}: first tile at y=${Math.round(top)}`).toBeLessThan(440);
  });
}
