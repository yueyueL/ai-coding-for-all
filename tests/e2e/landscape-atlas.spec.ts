import {test, expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {gotoHydrated, landscapeAreas} from './helpers';

/**
 * THE LANDSCAPE AS AN ATLAS OF PLATES (whole-site round, 2026-11-11;
 * DESIGN.md §4.1). What the round added and the older specs do not pin:
 *
 *   - nothing moves when the page hydrates, on a desktop or a phone;
 *   - a group's shelves are boxes packed side by side, in order, level, by
 *     the build-time layout (plugins/lib/plate-layout.js);
 *   - one quiet fact follows an ordinary name, chosen by pillar;
 *   - "/" focuses the map's own field; the empty state has its way back;
 *     the phone's index bar is out of the flow and searches in place;
 *   - category pages open the same drawer, and their entries are rows.
 *
 * The drawer itself, the one-row bar and its popover are in
 * landscape-card-placement.spec.ts; the field map's first screen is in
 * landscape-map-invariants.spec.ts ("the top of the page").
 */

// The layout's own constants (CommonJS, shared with the page and the plugin).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {PLATE_TRACKS, SUB_ROWS} = require('../../plugins/lib/plate-layout.js') as {PLATE_TRACKS: number[]; SUB_ROWS: number};

/** Top of the board and of every area and shelf heading, in page pixels. */
function landmarks(page: Page) {
  return page.evaluate(() => {
    const top = (el: Element) => Math.round(el.getBoundingClientRect().top + window.scrollY);
    const out: Record<string, number> = {};
    const board = document.querySelector('[data-map-board]')!;
    out.board = top(board);
    out.boardEnd = Math.round(board.getBoundingClientRect().bottom + window.scrollY);
    for (const el of document.querySelectorAll('main h4[id], main [data-area]')) out[el.id] = top(el);
    out.firstEntry = top(document.querySelector('main details[data-landscape-id] > summary')!);
    return out;
  });
}

for (const [name, viewport] of [
  ['a desktop', {width: 1440, height: 900}],
  ['a phone', {width: 390, height: 844}],
] as const) {
  // Until 2026-11-11 the phone's index bar was inserted at hydration (61px
  // above the board) and every dated Featured entry and overview name joined
  // its preview only once the reader's clock was known (the Opportunities
  // pillar grew by 131-238px). A tap in that window landed on the row that
  // slid under the finger. Scripts are held back here, the server HTML is
  // measured with its styles, then they run and the same things are measured.
  test(`nothing on the Landscape moves when the page hydrates on ${name}`, async ({page}) => {
    test.slow();
    await page.setViewportSize(viewport);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/assets\/js\/.*\.js$/, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('landscape', {waitUntil: 'commit'});
    await page.waitForSelector('footer', {state: 'attached'});
    await page.waitForFunction(() => (document.querySelector('[data-map-board]')?.getBoundingClientRect().height ?? 0) > 2_000);
    expect(await page.evaluate(() => document.documentElement.dataset.hasHydrated), 'the page hydrated before it was measured').not.toBe('true');
    const before = await landmarks(page);
    release();
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 120_000});
    // The reader's clock, the index and the layout effects have all run.
    await page.waitForTimeout(1_500);
    const after = await landmarks(page);
    expect(Object.keys(before).length, 'landmarks measured').toBeGreaterThan(70);
    const moved = Object.keys(before)
      .filter((key) => after[key] === undefined || Math.abs(after[key] - before[key]) > 1)
      .map((key) => `${key}: ${before[key]} -> ${after[key]}`);
    expect(moved, 'moved at hydration').toEqual([]);
  });
}

test.describe('plates', () => {
  // The plate's width in name-columns follows the board's own width in rem
  // (49rem → 3, 60rem → 4, 80rem → 5), so the numbers below are for 16px
  // text; at 200% text a 1440px window gets two columns.
  for (const [width, tracks] of [
    [1440, 4],
    [1680, 5],
    [1024, 4],
    [900, 3],
    [800, 2],
  ] as const) {
    test(`a group's shelves are boxes side by side, in order and level, at ${width}px (${tracks} columns)`, async ({page}) => {
      expect(PLATE_TRACKS).toContain(tracks);
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'landscape');
      const plates = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('main [data-map-plate]')].map((plate) => {
          const plateBox = plate.getBoundingClientRect();
          return {
            area: plate.closest('[data-area]')!.id,
            columns: getComputedStyle(plate).gridTemplateColumns.split(' ').length,
            left: plateBox.left,
            right: plateBox.right,
            boxes: [...plate.children].map((box) => {
              const rect = (box as HTMLElement).getBoundingClientRect();
              const style = getComputedStyle(box);
              return {
                key: box.getAttribute('data-map-shelf'),
                left: Math.round(rect.left),
                right: Math.round(rect.right),
                top: Math.round(rect.top + window.scrollY),
                bottom: Math.round(rect.bottom + window.scrollY),
                // 'auto' (NaN) in a plate that stacks nothing at this width:
                // its boxes take rows in order, by their columns alone.
                rowStart: Number(style.gridRowStart),
                rowSpan: Number(style.gridRowEnd.replace('span ', '')),
                names: box.querySelectorAll('details[data-landscape-id]').length,
                // Where its last drawn line ends.
                content: Math.round(
                  Math.max(
                    ...[...box.querySelectorAll<HTMLElement>('h4, details[data-landscape-id] > summary, details[data-map-fold] > summary')]
                      .filter((el) => el.checkVisibility())
                      .map((el) => el.getBoundingClientRect().bottom),
                  ) + window.scrollY,
                ),
              };
            }),
          };
        }),
      );
      expect(plates.length, 'one plate per area').toBe(landscapeAreas().reduce((sum, pillar) => sum + pillar.areas.length, 0));
      let sideBySide = 0;
      for (const plate of plates) {
        expect(plate.columns, `${plate.area}: columns`).toBe(tracks);
        // A row of boxes: by its grid rows where the plate stacks shelves,
        // else by the top its boxes share.
        const tops = [...new Set(plate.boxes.map((box) => box.top))].sort((a, b) => a - b);
        const rowOf = (box: (typeof plate.boxes)[number]) =>
          Number.isNaN(box.rowStart) ? tops.indexOf(box.top) + 1 : Math.ceil(box.rowStart / SUB_ROWS);
        const stacked = (box: (typeof plate.boxes)[number]) => !Number.isNaN(box.rowStart) && box.rowSpan < SUB_ROWS;
        for (const [index, box] of plate.boxes.entries()) {
          const where = `${plate.area} › ${box.key} at ${width}px`;
          expect(box.names, `${where}: an empty box`).toBeGreaterThan(0);
          expect(box.left, `${where}: inside its plate`).toBeGreaterThanOrEqual(Math.floor(plate.left) - 1);
          expect(box.right, `${where}: inside its plate`).toBeLessThanOrEqual(Math.ceil(plate.right) + 1);
          // No two boxes overlap.
          for (const other of plate.boxes.slice(0, index)) {
            const apart = box.left >= other.right || other.left >= box.right || box.top >= other.bottom || other.top >= box.bottom;
            expect(apart, `${where} overlaps ${other.key}`).toBe(true);
          }
          if (index === 0) continue;
          // Reading order is manifest order: within a row of boxes a later
          // box is to the right, or under an earlier one in the same column;
          // a new row starts below.
          const before = plate.boxes[index - 1];
          const sameRow = rowOf(before) === rowOf(box);
          expect(
            sameRow ? box.left > before.left || (box.left === before.left && box.top > before.top) : box.top > before.top,
            `${where} is drawn before ${before.key}`,
          ).toBe(true);
          if (sameRow && box.left > before.left) sideBySide += 1;
        }
        // CHANGED 2026-11-12 (review round 1): the boxes of a row START
        // level, and a box alone in its column ends with its names. They used
        // to be stretched to end level, and where the build-time estimate ran
        // short a box ended in a framed blank up to 300px tall under "Show
        // all". Stacked boxes still share their column's height.
        const rows = new Map<number, typeof plate.boxes>();
        for (const box of plate.boxes) rows.set(rowOf(box), [...(rows.get(rowOf(box)) ?? []), box]);
        for (const [row, boxes] of rows) {
          const firsts = boxes.filter((box) => !stacked(box) || (box.rowStart - 1) % SUB_ROWS === 0);
          const starts = firsts.map((box) => box.top);
          expect(Math.max(...starts) - Math.min(...starts), `${plate.area} row ${row}: boxes do not start level`).toBeLessThanOrEqual(1);
          for (const box of boxes.filter((entry) => !stacked(entry))) {
            expect(box.bottom - box.content, `${plate.area} › ${box.key}: a blank under its last line`).toBeLessThanOrEqual(40);
          }
          const widths = firsts.reduce((sum, box) => sum + box.right - box.left, 0);
          expect(widths, `${plate.area} row ${row}: the row is not full`).toBeGreaterThan((plate.right - plate.left) * 0.9);
        }
      }
      expect(sideBySide, 'shelves drawn beside another shelf').toBeGreaterThan(tracks >= 4 ? 20 : 12);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
  }

  test('a screen shows several shelves at once, where it showed two bands', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape#tools-work-surfaces');
    await expect(page.locator('#tools-work-surfaces')).toBeInViewport();
    const onScreen = await page.evaluate(
      () =>
        [...document.querySelectorAll('main h4[id]')].filter((heading) => {
          const rect = heading.getBoundingClientRect();
          return rect.top >= 0 && rect.bottom <= window.innerHeight;
        }).length,
    );
    expect(onScreen, 'shelf headings on one 900px screen').toBeGreaterThanOrEqual(3);
  });

  test('at 200% text a wide window gets fewer columns, never squeezed ones', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const zoomed = await page.evaluate(() => {
      const plate = document.querySelector<HTMLElement>('main [data-map-plate]')!;
      const field = document.querySelector<HTMLElement>('[data-landscape-field]')!;
      const heads = [...field.querySelectorAll('nav[aria-label="Map sections"] a')].map((head) => Math.round(head.getBoundingClientRect().top));
      return {
        columns: getComputedStyle(plate).gridTemplateColumns.split(' ').length,
        // Tools has a row of its own; the other two pillars share the next.
        fieldRows: new Set(heads).size,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(zoomed.columns, 'name-columns in a plate at 200% text').toBe(2);
    expect(zoomed.fieldRows, 'rows of pillars on the field map at 200% text').toBe(2);
    expect(zoomed.overflow).toBeLessThanOrEqual(1);
  });

  // ADDED 2026-11-12 (review round 2): at 200% text on a phone two name
  // columns were about four words wide and names broke mid-word
  // ("Micros/oft", "DeepS/eek"). The board measures itself in rem, so large
  // text gets one column, and no word of a name is split across lines.
  for (const width of [390, 360]) {
    test(`at 200% text a ${width}px phone gets one column of whole words`, async ({page}) => {
      await page.setViewportSize({width, height: 800});
      await gotoHydrated(page, 'landscape');
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      await page.locator('#tools [data-map-plate]').first().scrollIntoViewIfNeeded();
      const zoomed = await page.evaluate(() => {
        const grid = document.querySelector<HTMLElement>('#tools [data-map-plate] ul')!;
        const names = [...document.querySelectorAll<HTMLElement>('#tools [data-map-name]')]
          .filter((name) => name.getClientRects().length > 0)
          .slice(0, 80);
        const split: string[] = [];
        for (const name of names) {
          const walker = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            // Latin words only: Chinese and Japanese break between
            // characters by right ("华为云码道" over two lines is not a split).
            for (const match of node.textContent!.matchAll(/[\x21-\x7e]+/g)) {
              const range = document.createRange();
              range.setStart(node, match.index!);
              range.setEnd(node, match.index! + match[0].length);
              const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
              if (lines.size > 1) split.push(match[0]);
            }
          }
        }
        return {
          columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
          names: names.length,
          split,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(zoomed.names).toBeGreaterThan(20);
      expect(zoomed.columns, 'name-columns at 200% text on a phone').toBe(1);
      expect(zoomed.split, 'words of a name split across lines').toEqual([]);
      expect(zoomed.overflow).toBeLessThanOrEqual(1);
    });
  }

  test('a phone stacks the boxes, and a narrowed map is rows without boxes', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape');
    const stacked = await page.evaluate(() => {
      const plate = document.querySelector<HTMLElement>('main [data-map-plate]')!;
      return {display: getComputedStyle(plate).display, lefts: new Set([...plate.children].map((box) => Math.round(box.getBoundingClientRect().left))).size};
    });
    expect(stacked.display).toBe('block');
    expect(stacked.lefts, 'boxes share one left edge on a phone').toBe(1);
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape?q=review');
    await expect(page.locator('main [data-density="labels"]')).toHaveCount(1);
    const narrowed = await page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('main [data-map-shelf]')!;
      const style = getComputedStyle(box);
      return {plate: getComputedStyle(box.parentElement!).display, border: style.borderTopWidth};
    });
    expect(narrowed).toEqual({plate: 'block', border: '0px'});
  });

  test('"Show all N" lays the plate out as full-width shelves and keeps the control where it was pressed', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape#tools-terminal-desktop-agents');
    const shelf = page.locator('[data-map-shelf="terminal-desktop-agents"]');
    const fold = shelf.locator('details[data-map-fold]');
    const control = fold.locator('> summary');
    await control.scrollIntoViewIfNeeded();
    const widthBefore = (await shelf.boundingBox())!.width;
    const topBefore = (await control.boundingBox())!.y;
    await control.click();
    await expect(fold).toHaveJSProperty('open', true);
    const plateWidth = (await shelf.locator('xpath=..').boundingBox())!.width;
    expect((await shelf.boundingBox())!.width, 'the open shelf takes the plate’s width').toBeGreaterThan(plateWidth - 2);
    expect(widthBefore).toBeLessThan(plateWidth - 100);
    expect(Math.abs((await control.boundingBox())!.y - topBefore), 'the control moved under the pointer').toBeLessThanOrEqual(2);
    await control.click();
    await expect(fold).toHaveJSProperty('open', false);
    expect(Math.abs((await shelf.boundingBox())!.width - widthBefore)).toBeLessThanOrEqual(1);
    expect(Math.abs((await control.boundingBox())!.y - topBefore), 'the control moved under the pointer on closing').toBeLessThanOrEqual(2);
  });
});

// Added 2026-11-19. Typing an entry's exact name did not lead with it when
// the words also matched many other rows: "Claude Code" matched 113 and the
// tool sat third in map order, under the first screen.
test('a broad answer still opens with the entry named exactly what was typed, drawn once', async ({page}) => {
  test.slow(); // /landscape hydrates slowly under load
  await gotoHydrated(page, 'landscape?q=Claude%20Code');
  const status = page.getByRole('status').first();
  await expect(status).toHaveText(/^[\d,]+ of [\d,]+ shown/, {timeout: 20_000});
  const shown = Number((await status.textContent())!.match(/^([\d,]+)/)![1]!.replace(/,/g, ''));
  expect(shown, 'more matches than the results view holds, so this is the narrowed map').toBeGreaterThan(60);
  const named = page.locator('[aria-labelledby="landscape-named-title"]');
  await expect(named.getByRole('heading', {name: 'Names that match'})).toBeVisible();
  await expect(named.locator('details[data-landscape-id]'), 'only the exact name is lifted').toHaveCount(1);
  await expect(named.locator('details[data-landscape-id="claude-code"]')).toBeVisible();
  await expect(page.locator('details[data-landscape-id="claude-code"]'), 'and it is not drawn again in its shelf').toHaveCount(1);
});

test.describe('one quiet fact after a name', () => {
  test('a tool says its cost when it is not plainly free, an opportunity its date or state, a resource its language', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    const facts = await page.evaluate(() => {
      const of = (pillar: string) =>
        [...document.querySelectorAll<HTMLElement>(`#${pillar} details[data-landscape-id] > summary`)].map((summary) => {
          const name = summary.querySelector<HTMLElement>('[data-map-name]')!;
          return {
            id: summary.parentElement!.getAttribute('data-landscape-id')!,
            label: summary.getAttribute('aria-label') ?? '',
            // Its spaces are no-break spaces, so it never splits, unless
            // it is too long for a tile's line (see the opportunities below).
            fact: name.getAttribute('data-fact')?.replace(/\u00a0/g, ' ') ?? null,
            raw: name.getAttribute('data-fact'),
            shelf: summary.closest('[data-map-shelf]')?.getAttribute('data-map-shelf') ?? null,
            pick: Boolean(summary.closest('li[data-map-pick]')),
            drawn: getComputedStyle(name, '::after').content,
          };
        });
      return {tools: of('tools'), resources: of('resources'), opportunities: of('opportunities')};
    });
    // Tools: the cost word, lower case, exactly when the record is not Free.
    const COST: Record<string, string> = {Freemium: 'freemium', Paid: 'paid', 'Free tier': 'free tier', 'Student offer': 'student offer', 'Cost unknown': 'cost unknown'};
    // CHANGED 2026-11-12 (final review): a cohort with a day says what the
    // day is, in the Navigator's words (src/lib/dayWords.ts), never "set
    // dates" of a programme whose applications closed; "set dates" stays
    // for a cohort without one.
    const STATUS = /^(retired|ended|status unclear|closing|set dates|has a deadline|(?:closes|apply by|closed|starts|started|ends|ended|cohort date|cohort date passed) \d{1,2} [A-Z][a-z]{2} \d{4})$/;
    let said = 0;
    for (const tool of facts.tools.filter((row) => !row.pick)) {
      const cost = tool.label.split(', ').find((word) => word in COST || word === 'Free');
      if (tool.fact === null) {
        // Free, or a row with no cost recorded (its label says "Cost unknown").
        expect(['Free', 'Cost unknown', undefined], `${tool.id} (${cost}) says nothing`).toContain(cost);
      } else if (!STATUS.test(tool.fact)) {
        expect(tool.fact, tool.id).toBe(COST[cost ?? '']);
        said += 1;
      }
    }
    expect(said, 'tools that say a cost').toBeGreaterThan(150);
    // It is drawn after the name, by CSS, in the Map.
    const drawn = facts.tools.find((row) => row.fact === 'freemium')!;
    expect(drawn.drawn).toContain('freemium');
    // Opportunities: a dated window says its day with the year; none says a
    // bare "closes".
    const dated = facts.opportunities.filter((row) => row.fact?.startsWith('closes'));
    expect(dated.length, 'opportunities with a date on the tile').toBeGreaterThan(10);
    for (const row of dated) expect(row.fact, row.id).toMatch(/^closes \d{1,2} [A-Z][a-z]{2} \d{4}$/);
    // CHANGED 2026-11-12 (review round 1): every opportunity answers "can I,
    // and by when". After a date or state: who may apply, where the record
    // says and it is not who the whole shelf is for ("for researchers" on a
    // compute shelf, never "for students" on Student offers); else "rolling"
    // when open any time. It used to print "rolling" only where a shelf was
    // mostly dated, which left most of the pillar's names saying nothing.
    const WHO = /^(open to anyone|for [a-z -]+( \+\d+)?)$/;
    for (const row of facts.opportunities.filter((entry) => !entry.pick && entry.fact)) {
      expect(row.fact, row.id).toMatch(new RegExp(`${STATUS.source}|${WHO.source}|^rolling$`));
      // CHANGED 2026-11-19: a fact that fits a tile's line is one unbreakable
      // run, as before. A longer one (21 on the whole map: "for women and
      // gender minorities +1") cannot fit the narrowest tile whole, and as
      // one run it broke inside a word there ("gender mino / rities +1"): it
      // wraps between its words, a "+1" kept to the word before it and a dot
      // never opening a line.
      if ([...row.fact!].length <= 24) expect(row.raw, `${row.id}: a fact that fits a line never splits`).not.toMatch(/ /);
      else {
        expect(row.raw, `${row.id}: a long fact has ordinary spaces to wrap at`).toMatch(/\S \S/);
        expect(row.raw, `${row.id}: never before "+1" or a dot`).not.toMatch(/ (\+\d|·)/);
      }
    }
    const plain = facts.opportunities.filter((row) => !row.pick);
    expect(plain.filter((row) => row.fact && WHO.test(row.fact)).length, 'opportunities that say who may apply').toBeGreaterThan(30);
    expect(plain.filter((row) => row.fact === 'rolling').length, '"rolling" on the ones open any time').toBeGreaterThan(150);
    expect(plain.filter((row) => row.fact).length / plain.length, 'most opportunity names say something').toBeGreaterThan(0.75);
    expect(
      plain.filter((row) => row.shelf === 'student-programmes' && row.fact?.startsWith('for students')).map((row) => row.id),
      'on Student offers no name repeats "for students"',
    ).toEqual([]);
    // Resources: a language other than English, by name.
    const spoken = facts.resources.filter((row) => row.fact && /(Chinese|Spanish|Japanese|Korean|Portuguese|French|Arabic|Hindi)/.test(row.fact));
    expect(spoken.length, 'resources that say their language').toBeGreaterThan(100);
    for (const row of spoken.slice(0, 40)) expect(row.label, `${row.id}: the label says it too`).toMatch(/ in /);
    // A Featured entry says who it is for instead, and keeps only a status.
    for (const row of [...facts.tools, ...facts.resources, ...facts.opportunities].filter((entry) => entry.pick && entry.fact)) {
      expect(row.fact, `${row.id} (Featured)`).toMatch(STATUS);
    }
    // ADDED 2026-11-12 (review round 2): the fact is drawn by CSS inside a
    // summary whose aria-label replaces what is drawn, so the label must say
    // every part of it too (WCAG 1.3.1). A status is said in the label's own
    // status words; a language count matches the label's ("Arabic +14" is
    // Arabic and 14 more, counted once per language as the label counts).
    let checked = 0;
    for (const row of [...facts.tools, ...facts.resources, ...facts.opportunities].filter((entry) => entry.fact)) {
      const label = row.label.toLowerCase();
      for (const part of row.fact!.split(' · ')) {
        if (STATUS.test(part)) continue;
        const [, base, more] = part.match(/^(.*?)(?: \+(\d+))?$/)!;
        expect(label, `${row.id}: the label says "${part}"`).toContain(base.toLowerCase());
        const many = row.label.match(/, (?:also )?in ([^,]+), [^,]+, .+? and (\d+) more languages/);
        if (more && many && many[1] === base) {
          expect(1 + Number(more), `${row.id}: "${part}" counts the languages as the label does`).toBe(3 + Number(many[2]));
        }
        checked += 1;
      }
    }
    expect(checked, 'facts checked against the label').toBeGreaterThan(1000);
  });

  // CHANGED 2026-11-12 (review round 1): on a phone the fact had a line of
  // its own under every name, and the page grew by a fifth. At every width
  // it now follows the name on its line when it fits, after two spaces and
  // without a middle dot, and starts the next line whole when it does not.
  test('the fact follows the name on its line when it fits, at every width, and is never in the List', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape');
    const name = page.locator('#tools [data-map-name][data-fact="freemium"]').filter({hasText: /^.{1,6}$/}).first();
    for (const width of [390, 1440]) {
      await page.setViewportSize({width, height: 900});
      const drawn = await name.evaluate((el) => {
        const style = getComputedStyle(el, '::after');
        const line = parseFloat(getComputedStyle(el).lineHeight);
        return {display: style.display, content: style.content, lines: Math.round(el.getBoundingClientRect().height / line)};
      });
      expect(drawn.display, `${width}px`).toBe('inline');
      expect(drawn.content, `${width}px: two no-break spaces and a break, then the fact`).toBe('"\u00a0\u00a0\u200bfreemium"');
      expect(drawn.lines, `${width}px: a short name and its fact share one line`).toBe(1);
    }
    await page.getByRole('tab', {name: 'List', exact: true}).click();
    await expect(page.locator('main [data-density="rows"]')).toHaveCount(1);
    expect(await page.locator('main [data-map-name][data-fact]').first().evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
  });
});

// ADDED 2026-11-12 (review round 2): the List's facts flowed right per row,
// so a cost dot sat at x=1225 on one row and x=1333 on the next. On a wide
// List the cost has a column of its own, and on Resources the level and the
// form too.
test('a wide List lines its facts up in columns', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape?atlas=directory');
  await expect(page.locator('main [data-density="rows"]')).toHaveCount(1);
  const lefts = await page.evaluate(() => {
    const out: Record<string, number[]> = {};
    for (const pillar of ['tools', 'resources', 'opportunities']) {
      for (const facts of [...document.querySelectorAll<HTMLElement>(`#${pillar} details[data-landscape-id] > summary [data-cost]`)].slice(0, 300)) {
        if (facts.getClientRects().length === 0) continue;
        (out[`${pillar} cost`] ??= []).push(Math.round(facts.getBoundingClientRect().left));
      }
      if (pillar !== 'resources') continue;
      for (const kind of ['level', 'scope']) {
        for (const fact of [...document.querySelectorAll<HTMLElement>(`#resources [data-fact-col="${kind}"]`)].slice(0, 300)) {
          if (fact.getClientRects().length > 0) (out[`resources ${kind}`] ??= []).push(Math.round(fact.getBoundingClientRect().left));
        }
      }
    }
    return Object.fromEntries(Object.entries(out).map(([key, values]) => [key, {rows: values.length, lefts: [...new Set(values)]}]));
  });
  for (const [kind, {rows, lefts: edges}] of Object.entries(lefts)) {
    expect(rows, kind).toBeGreaterThan(20);
    expect(edges, `${kind}: one left edge down the list`).toHaveLength(1);
  }
  expect(Object.keys(lefts)).toHaveLength(5);
});

test.describe('finding', () => {
  test('"/" focuses the map’s own field, which says what it searches', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    const field = page.locator('#landscape-q');
    await expect(field).toHaveAttribute('placeholder', /^Find in these [\d,]+ entries$/);
    await page.locator('main h1').click();
    await page.keyboard.press('/');
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('');
    // Typed into a field, "/" is a character.
    await page.keyboard.type('a/b');
    await expect(field).toHaveValue('a/b');
  });

  test('no matches: the answer spans the page and offers the way back', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape?q=zzzqqq&cost=paid');
    const empty = page.locator('[data-landscape-empty]');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('No matches for “zzzqqq”');
    const box = (await empty.boundingBox())!;
    expect(box.width, 'the empty state is squeezed into the index column').toBeGreaterThan(500);
    await expect(empty.getByRole('link', {name: /Search the whole site for “zzzqqq”/})).toHaveAttribute('href', /\/search\?q=zzzqqq$/);
    await empty.getByRole('button', {name: 'Clear filters'}).click();
    await expect(empty).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveText(/^All [\d,]+ shown$/);
    await expect(page).not.toHaveURL(/q=|cost=/);
  });

  test('the count is always out of the whole map', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    const all = ((await page.getByRole('status').textContent()) ?? '').match(/^All ([\d,]+) shown$/)?.[1];
    expect(all).toBeTruthy();
    // Level is recorded on about half the map: the denominator used to
    // shrink to those rows ("610 of 2,155 shown").
    await gotoHydrated(page, 'landscape?level=newcomer');
    await expect(page.getByRole('status')).toHaveText(new RegExp(`^[\\d,]+ of ${all} shown$`));
    await gotoHydrated(page, 'landscape?pillar=tools&maker=product-company');
    await expect(page.getByRole('status')).toHaveText(new RegExp(`^[\\d,]+ of ${all} shown$`));
  });

  test('a phone’s index bar takes no room at the top, comes in once the map is scrolled, and searches in place', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape');
    const bar = page.locator('[data-landscape-index-bar]');
    await expect(bar).toBeHidden();
    expect(await bar.evaluate((el) => getComputedStyle(el).position), 'the bar is in the page’s flow').toBe('fixed');
    await page.evaluate(() => window.scrollTo(0, 6_000));
    await expect(bar).toBeVisible();
    // It slides in (160ms), and is visible from the slide's first frame, so
    // where it comes to rest is read once it has.
    await expect
      .poll(async () => {
        const box = (await bar.boundingBox())!;
        const navBottom = await page.evaluate(() => document.querySelector('.navbar')!.getBoundingClientRect().bottom);
        return Math.abs(box.y - navBottom);
      }, {message: 'the bar sits under the navbar'})
      .toBeLessThanOrEqual(1);
    await expect(bar.getByRole('button', {name: /^Contents/})).toBeVisible();
    // Search: a field in the bar, where the reader is.
    await bar.getByRole('button', {name: 'Search this map'}).click();
    const field = bar.locator('#landscape-q-bar');
    await expect(field).toBeFocused();
    expect(await page.evaluate(() => window.scrollY), 'Search scrolled to the top of the page').toBeGreaterThan(5_000);
    await field.fill('cursor');
    await expect(page.locator('#landscape-q')).toHaveValue('cursor');
    await expect(page.getByRole('heading', {name: 'Names that match'})).toBeInViewport();
    await expect(page.locator('details[data-landscape-id="cursor"] > summary').first()).toBeInViewport();
    await expect(field).toBeVisible();
    await bar.getByRole('button', {name: 'Done'}).click();
    await expect(page.locator('#landscape-q-bar')).toHaveCount(0);
    await expect(page.locator('#landscape-q')).toHaveValue('cursor');
  });
});

test.describe('category pages open the same details', () => {
  test('rows have hairlines, not boxes; one row opens in the drawer, in the card’s order, with Previous and Next', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'docs/tools/editors');
    const list = page.locator('[data-entry-list]').first();
    const rows = list.locator('details[data-landscape-id]');
    expect(await rows.count()).toBeGreaterThan(5);
    // A row is a row: no border of its own but a hairline under it.
    const look = await rows.nth(2).evaluate((row) => {
      const summary = getComputedStyle(row.querySelector('summary')!);
      const cell = getComputedStyle(row.closest('li')!);
      return {top: summary.borderTopWidth, right: summary.borderRightWidth, under: cell.borderBottomWidth, radius: summary.borderTopLeftRadius};
    });
    expect(look).toEqual({top: '0px', right: '0px', under: '1px', radius: '0px'});
    // The cost is the site's token: a word with its dot, not a pill.
    const cost = list.locator('summary [data-map-fact][data-cost-class]').first();
    await expect(cost).toBeVisible();
    expect(await cost.evaluate((el) => [getComputedStyle(el).borderTopWidth, getComputedStyle(el, '::before').width])).toEqual(['0px', '8px']);

    const ids = await rows.evaluateAll((entries) => entries.map((entry) => entry.getAttribute('data-landscape-id')));
    await rows.nth(0).locator('> summary').click();
    const drawer = page.locator('[data-map-drawer]');
    await expect(drawer).toBeVisible();
    await expect(page.locator('[data-map-drawer]')).toHaveCount(1);
    const box = (await drawer.boundingBox())!;
    expect(box.x + box.width, 'the drawer is at the right edge').toBeGreaterThanOrEqual(1439);
    expect(box.width).toBeGreaterThanOrEqual(380);
    // The row did not turn into an in-flow card: its neighbours stayed put.
    await expect(rows.nth(1).locator('> summary')).toBeVisible();
    const order = await drawer.evaluate((card) => {
      const at = (selector: string) => {
        const el = card.querySelector(selector);
        return el ? [...card.querySelectorAll('*')].indexOf(el) : -1;
      };
      return [at('[data-map-card-title]'), at('[data-map-cost]'), at('[data-primary-link]'), at('[data-map-card-more]'), at('[data-map-card-nav]')];
    });
    expect(order.every((index) => index >= 0), `a part is missing: ${order}`).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    await expect(drawer.locator('[data-map-card-more] > summary')).toHaveText(/^(Checked \d{1,2} [A-Z][a-z]{2} \d{4} · sources and details|Sources and details)$/);
    await expect(drawer.locator('[data-map-card-more]')).toHaveJSProperty('open', false);
    await expect(drawer.locator('[data-map-card-step="previous"]')).toHaveAttribute('aria-disabled', 'true');
    // One card at a time; Next walks the group.
    await drawer.locator('[data-map-card-step="next"]').click();
    await expect(page.locator('details[data-landscape-id][open]')).toHaveCount(1);
    await expect(rows.nth(1)).toHaveJSProperty('open', true);
    expect(await page.locator('[data-map-drawer]').evaluate((el) => el.parentElement!.getAttribute('data-landscape-id'))).toBe(ids[1]);
    await expect(page.locator('[data-map-drawer] [data-map-card-step="next"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-map-drawer]')).toHaveCount(0);
    await expect(rows.nth(1).locator('> summary')).toBeFocused();
  });

  test('a #shelf-entry address opens its row in the drawer, and without JavaScript in place with its sources', async ({page, browser, baseURL}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'docs/tools/editors');
    const id = await page.locator('details[id^="shelf-entry-"]').nth(4).getAttribute('data-landscape-id');
    await gotoHydrated(page, `docs/tools/editors#shelf-entry-${id}`);
    const row = page.locator(`[id="shelf-entry-${id}"]`);
    await expect(row).toHaveJSProperty('open', true);
    await expect(row.locator('> summary')).toBeInViewport();
    await expect(row.locator('> [data-map-drawer]')).toBeVisible();

    const context = await browser.newContext({baseURL, javaScriptEnabled: false, viewport: {width: 1440, height: 900}});
    try {
      const plain = await context.newPage();
      await plain.goto(`docs/tools/editors#shelf-entry-${id}`);
      const native = plain.locator(`[id="shelf-entry-${id}"]`);
      await native.locator('> summary').click();
      await expect(native).toHaveJSProperty('open', true);
      const card = native.locator('[data-standard-card]');
      await expect(card).toBeVisible();
      await expect(card).not.toHaveAttribute('popover');
      // Every source is drawn without a press: the fold is open in the HTML.
      await expect(card.locator('[data-map-card-more]')).toHaveJSProperty('open', true);
      await expect(card.locator('[data-link-kind]').first()).toBeVisible();
      await expect(card.locator('[data-map-card-nav]')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  test('on a phone a row opens as the bottom sheet, with the entry’s name at its head', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'docs/tools/editors');
    const row = page.locator('[data-entry-list] details[data-landscape-id]').nth(1);
    const name = ((await row.locator('[data-map-name]').first().textContent()) ?? '').trim();
    await row.locator('> summary').scrollIntoViewIfNeeded();
    await row.locator('> summary').click();
    const sheet = row.locator('> [data-map-sheet]');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('aria-modal', 'true');
    await expect(sheet.locator('[data-map-sheet-controls]')).toContainText(name);
    await expect(sheet.locator('[data-map-card-step="next"]')).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await sheet.locator('[data-map-sheet-close]').click();
    await expect(page.locator('[data-map-sheet]')).toHaveCount(0);
    await expect(row).toHaveJSProperty('open', false);
  });
});
