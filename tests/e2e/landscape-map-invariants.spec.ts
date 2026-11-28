import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated, landscapeAreas} from './helpers';

// How many areas the field map draws: every one on a wide screen, the first
// pillar's (Tools) on a phone. Read from the source, never written down.
const AREAS = landscapeAreas();
const AREA_COUNT = AREAS.reduce((sum, pillar) => sum + pillar.areas.length, 0);
const FIRST_PILLAR_AREAS = AREAS[0].areas.length;

/**
 * THE LANDSCAPE MAP'S INVARIANTS, across its three densities (2026-09-26).
 *
 * /landscape draws the same entries three ways (mapDensityFor in
 * src/lib/atlasNavigator.ts): `map` — since 2026-10-31 two tiers, the marks
 * (Featured rows, and since the terms round nothing else) as large logos with
 * their names and everything else as full-name rows — with no filter or a broad
 * one; `labels` — the full name and a summary line — for a search or a medium
 * result set; `rows` — Directory's purpose and facts — for a typed question
 * with 60 or fewer answers, a handful of filtered results, and Directory. Each density has
 * its own geometry, so each promise below is checked in each of them rather
 * than once on the map a test happens to load:
 *
 *   - the screen order of the tiles is the order a keyboard walks;
 *   - a focused tile shows a visible focus ring; Enter and Space open its
 *     card; Escape closes it and gives focus back;
 *   - #landscape-entry-<id> opens that card, even past a phone fold, and
 *     #<pillar>-<shelf> lands on the shelf;
 *   - Back and Forward walk mode, search and filter changes, and a legacy
 *     address heals without a history step;
 *   - nothing scrolls sideways at 1440, 1024, 768, 390 or 360;
 *   - every drawn word — names, summaries, facts, reasons, hints, headings,
 *     and any ::before/::after text — is 4.5:1 or better on the ground it is
 *     actually painted on, in both themes (axe does not read pseudo-elements
 *     or composited grounds, which is how 3,129 invisible names shipped once);
 *   - without JavaScript every entry is in the page and every card opens,
 *     and the page says that Directory needs JavaScript;
 *   - every tile's accessible name is its full name, says "featured" exactly
 *     for a Featured row and "widely used" exactly for a row with a sourced
 *     usage number; large means Featured and nothing else (CHANGED
 *     2026-10-31, terms round).
 *
 * The filters and the search themselves (language names, people's names,
 * fact text) are pinned in landscape-filters.spec.ts.
 */

const DENSITIES = [
  {density: 'map', path: 'landscape'},
  {density: 'labels', path: 'landscape?q=claude'},
  {density: 'rows', path: 'landscape?atlas=directory'},
] as const;

async function gotoDensity(page: Page, path: string, density: string) {
  await gotoHydrated(page, path);
  await page.waitForSelector(`main [data-density="${density}"]`, {state: 'attached', timeout: 20_000});
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
}

function luminance([r, g, b]: number[]): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const rgb = (value: string) => (value.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
const ratio = (a: string, b: string) => {
  const [l1, l2] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

test.describe('keyboard order is screen order', () => {
  for (const {density, path} of DENSITIES) {
    test(`${density}: every list reads left to right, top to bottom, with no dense packing`, async ({page}) => {
      // Three full loads; unfiltered Directory is 3,874 rows (as the sideways
      // test below says, slow by nature on a loaded runner, not by fault).
      test.slow();
      for (const width of [1440, 1024, 390]) {
        await page.setViewportSize({width, height: 900});
        await gotoDensity(page, path, density);
        // The names' grids and, since 2026-10-31, the marks' rows above them.
        const lists = await page.evaluate(() =>
          [...document.querySelectorAll('main [data-map-fold-scope] > ul, main ul[class*="marks"]')].slice(0, 80).map((ul) => ({
            flow: getComputedStyle(ul).gridAutoFlow,
            cells: [...ul.children]
              .map((cell) => {
                const box = cell.getBoundingClientRect();
                return {top: Math.round(box.top + window.scrollY), left: Math.round(box.left), width: box.width};
              })
              .filter((cell) => cell.width > 0),
          })),
        );
        expect(lists.length, `no list measured at ${width}px`).toBeGreaterThan(0);
        for (const list of lists) {
          expect(list.flow, `a list packs densely at ${width}px`).not.toContain('dense');
          for (let index = 1; index < list.cells.length; index += 1) {
            const before = list.cells[index - 1];
            const after = list.cells[index];
            const sameRow = Math.abs(after.top - before.top) <= 2;
            expect(
              sameRow ? after.left > before.left : after.top > before.top,
              `${density} at ${width}px: cell ${index} is drawn before cell ${index - 1}`,
            ).toBe(true);
          }
        }
      }
    });
  }
});

test.describe('a tile is operable from the keyboard', () => {
  for (const {density, path} of DENSITIES) {
    test(`${density}: visible focus; Enter and Space open the card; Escape closes it and returns focus`, async ({
      page,
    }) => {
      await page.setViewportSize({width: 1440, height: 900});
      await gotoDensity(page, path, density);
      // Reach the first tile with Tab from the shelf heading before it, so
      // the ring measured is the one :focus-visible draws for a keyboard.
      await page.locator('main h4 a').first().focus();
      let onTile = false;
      for (let presses = 0; presses < 6 && !onTile; presses += 1) {
        await page.keyboard.press('Tab');
        onTile = await page.evaluate(() =>
          Boolean(document.activeElement?.matches('details[data-landscape-id] > summary')),
        );
      }
      expect(onTile, 'Tab from the first shelf heading never reached a tile').toBe(true);
      const ring = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return {
          visible: el.matches(':focus-visible'),
          style: style.outlineStyle,
          width: parseFloat(style.outlineWidth),
          color: style.outlineColor,
          ground: getComputedStyle(document.body).backgroundColor,
        };
      });
      expect(ring.visible, 'the tile does not match :focus-visible').toBe(true);
      expect(ring.style, 'no focus ring is drawn').not.toBe('none');
      expect(ring.width, 'the focus ring is thinner than 2px').toBeGreaterThanOrEqual(2);
      expect(ratio(ring.color, ring.ground), 'the focus ring is below 3:1 on the page').toBeGreaterThanOrEqual(3);

      const focused = page.locator('details[data-landscape-id] > summary:focus');
      const id = await focused.evaluate((el) => el.parentElement!.getAttribute('data-landscape-id'));
      const tile = page.locator(`details[data-landscape-id="${id}"]`);
      await page.keyboard.press('Enter');
      await expect(tile, 'Enter did not open the card').toHaveJSProperty('open', true);
      await expect(tile.locator('[data-standard-card]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(tile).toHaveJSProperty('open', false);
      await expect(tile.locator('> summary'), 'Escape did not give focus back to the tile').toBeFocused();

      await page.keyboard.press(' ');
      await expect(tile, 'Space did not open the card').toHaveJSProperty('open', true);
      await expect(tile.locator('[data-standard-card]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(tile).toHaveJSProperty('open', false);
      await expect(tile.locator('> summary')).toBeFocused();
    });
  }

  // CHANGED 2026-10-31 (the Map): no face cuts a name any more, so there is no
  // reveal on focus to test. What it guarded — that the reader can see the
  // whole name — is now true of every tile at rest, and checked here on the
  // longest shelf: every drawn name is whole, and is the start of its
  // accessible name.
  test('map: every drawn name is whole, at rest, and starts its accessible name', async ({page}) => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 900});
      await gotoDensity(page, 'landscape#resources-university-class-materials', 'map');
      const audit = await page.evaluate(() => {
        const shelf = document.getElementById('resources-university-class-materials')!.parentElement!;
        const names = [...shelf.querySelectorAll<HTMLElement>('summary [data-map-name]')].filter((name) =>
          name.checkVisibility(),
        );
        return {
          drawn: names.length,
          cut: names
            .filter((name) => name.scrollHeight > name.clientHeight + 1 || name.scrollWidth > name.clientWidth + 1)
            .map((name) => (name.textContent ?? '').trim()),
          mislabelled: names
            .filter((name) => {
              const label = name.closest('summary')!.getAttribute('aria-label') ?? '';
              return !label.startsWith(`${(name.textContent ?? '').replace(/\u200b/g, '').trim()}, `);
            })
            .map((name) => (name.textContent ?? '').trim()),
        };
      });
      expect(audit.drawn, `no names drawn at ${width}px`).toBeGreaterThan(10);
      expect(audit.cut, `cut names at ${width}px`).toEqual([]);
      expect(audit.mislabelled, `names that do not start their label at ${width}px`).toEqual([]);
    }
  });
});

test.describe('addresses', () => {
  test('a #landscape-entry link opens its card on the map, in Directory, and past a phone fold', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape');
    const folded = await page.evaluate(() => {
      for (const scope of document.querySelectorAll('main [data-map-fold-scope]:has(> details[data-map-fold])')) {
        const cell = [...scope.querySelectorAll('li')].find((c) => !c.checkVisibility());
        if (cell) return cell.querySelector('details')!.getAttribute('data-landscape-id');
      }
      return null;
    });
    expect(folded, 'no entry past a phone fold to link to').toBeTruthy();
    for (const path of [`landscape#landscape-entry-${folded}`, `landscape?atlas=directory#landscape-entry-${folded}`]) {
      await gotoHydrated(page, path);
      const row = page.locator(`details[data-landscape-id="${folded}"]`);
      await expect(row, `${path}: the card did not open`).toHaveJSProperty('open', true);
      await expect(row.locator('> summary')).toBeVisible();
      await expect
        .poll(() => row.evaluate((el) => el.contains(document.activeElement)), {message: `${path}: focus is not in the card`})
        .toBe(true);
      await expect(row.locator('> summary')).toBeInViewport();
    }
  });

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    test(`a #<pillar>-<shelf> anchor lands on its shelf at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height});
      for (const anchor of ['resources-university-class-materials', 'opportunities-model-api-access', 'tools-terminal-desktop-agents']) {
        await gotoHydrated(page, `landscape#${anchor}`);
        const heading = page.locator(`[id="${anchor}"]`);
        await expect(heading, `#${anchor} names no shelf`).toHaveCount(1);
        // Measured once the page has settled: hydration opens the pillars and
        // may move what the browser scrolled to on arrival.
        await page.waitForFunction(
          () =>
            new Promise<boolean>((resolve) => {
              const first = window.scrollY;
              setTimeout(() => requestAnimationFrame(() => resolve(window.scrollY === first)), 250);
            }),
        );
        const landed = await heading.evaluate((el) => {
          // The sticky filter bar (1100px and up) or, below, the index bar,
          // which is fixed under the navbar once the map's top has scrolled
          // away (2026-11-11; sticky in the flow before): whichever covers
          // the top of the screen.
          const nav = document.querySelector('.navbar');
          const barBottom = Math.max(
            0,
            ...[...document.querySelectorAll('[data-landscape-filter-bar], [data-landscape-index-bar]')]
              .filter((bar) => {
                const style = getComputedStyle(bar);
                return (style.position === 'sticky' || style.position === 'fixed') && style.visibility !== 'hidden' && style.display !== 'none';
              })
              .map((bar) => bar.getBoundingClientRect())
              .filter((box) => box.top <= (nav?.getBoundingClientRect().bottom ?? 0) + 1)
              .map((box) => box.bottom),
          );
          return {
            top: el.getBoundingClientRect().top,
            clear: Math.max(barBottom, nav?.getBoundingClientRect().bottom ?? 0),
            height: window.innerHeight,
          };
        });
        expect(landed.top, `#${anchor} is under the sticky chrome`).toBeGreaterThanOrEqual(landed.clear - 1);
        expect(landed.top, `#${anchor} landed low on the screen`).toBeLessThan(landed.height * 0.5);
      }
    });
  }

  test('Back and Forward walk mode, search and filter changes', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    const start = await page.evaluate(() => history.length);
    const search = () => page.evaluate(() => location.search);
    const state = async () => ({
      mode: await page.locator('main').getAttribute('data-atlas-mode'),
      q: await page.locator('#landscape-q').inputValue(),
      cost: await page.locator('#landscape-cost').inputValue(),
    });

    await page.getByRole('tab', {name: 'List'}).click();
    await expect.poll(search).toBe('?atlas=directory');
    await page.locator('#landscape-q').click();
    await page.keyboard.type('python', {delay: 40});
    await expect.poll(search, {timeout: 10_000}).toContain('q=python');
    await page.locator('#landscape-cost').selectOption('free');
    await expect.poll(search, {timeout: 10_000}).toContain('cost=free');
    await page.getByRole('tab', {name: 'Map'}).click();
    await expect.poll(search).not.toContain('atlas=');
    // Typing replaced its entry; the tab, the filter and the tab each pushed.
    expect(await page.evaluate(() => history.length)).toBe(start + 3);

    const steps = [
      {mode: 'directory', q: 'python', cost: 'free'},
      {mode: 'directory', q: 'python', cost: 'all'},
      {mode: 'map', q: '', cost: 'all'},
    ];
    for (const expected of steps) {
      await page.goBack();
      await expect.poll(state, {timeout: 10_000, message: `Back to ${JSON.stringify(expected)}`}).toEqual(expected);
    }
    for (const expected of [...steps.slice(0, 2).reverse(), {mode: 'map', q: 'python', cost: 'free'}]) {
      await page.goForward();
      await expect.poll(state, {timeout: 10_000, message: `Forward to ${JSON.stringify(expected)}`}).toEqual(expected);
    }
    await expect(page.getByRole('tab', {name: 'Map'})).toHaveAttribute('aria-selected', 'true');
  });

  test('a bare legacy ?tile= heals to the map without a history step', async ({page}) => {
    await gotoHydrated(page, 'landscape?atlas=start');
    const start = await page.evaluate(() => history.length);
    await page.goto('landscape?tile=64&q=agent');
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
    await expect(page.locator('[data-atlas-mode="map"]')).toBeVisible();
    await expect.poll(() => page.evaluate(() => location.search), {timeout: 15_000}).toBe('?q=agent');
    expect(await page.evaluate(() => history.length), 'the heal pushed a history entry').toBe(start + 1);
  });

  // ADDED 2026-11-28: the other old addresses the page reads. Each healed by
  // pushing a second entry, so Back returned to the old address, which pushed
  // the healed one again, and a reader who arrived by an old shared link
  // could not leave the page with Back.
  for (const [arrive, healed] of [
    ['state=reviewed', '?coverage=site-page'],
    ['adoption=widely-used', '?adoption=shortlist'],
    ['coverage=map-only', '?coverage=landscape-only'],
    ['card=claude-code', ''],
    ['cost=not-a-cost', ''],
    ['compare=cursor,cursor', '?compare=cursor'],
  ] as const) {
    test(`?${arrive} heals to "${healed}" in place, and Back leaves the page`, async ({page}) => {
      await gotoHydrated(page, 'docs/start-here/glossary');
      const start = await page.evaluate(() => history.length);
      await gotoHydrated(page, `landscape?${arrive}`);
      await expect.poll(() => page.evaluate(() => location.search), {timeout: 15_000}).toBe(healed);
      expect(await page.evaluate(() => history.length), 'the heal pushed a history entry').toBe(start + 1);
      await page.goBack();
      await expect
        .poll(() => page.evaluate(() => location.pathname), {timeout: 15_000, message: 'Back stayed on /landscape'})
        .toMatch(/\/docs\/start-here\/glossary\/?$/);
    });
  }
});

test.describe('no sideways scroll', () => {
  for (const {density, path} of DENSITIES) {
    test(`${density}: nothing overflows at 1440, 1024, 768, 390 or 360`, async ({page}) => {
      // Five full loads of the page, one per width; unfiltered Directory is
      // 3,713 rows, so on a loaded runner the default 30s timed out waiting
      // for hydration (2026-09-27) with nothing overflowing. Same checks,
      // triple budget.
      test.slow();
      for (const [width, height] of [
        [1440, 900],
        [1024, 768],
        [768, 1024],
        [390, 844],
        [360, 740],
      ] as const) {
        await page.setViewportSize({width, height});
        await gotoDensity(page, path, density);
        const overflow = await page.evaluate(() => {
          const el = document.scrollingElement!;
          return el.scrollWidth - el.clientWidth;
        });
        expect(overflow, `${density} scrolls ${overflow}px sideways at ${width}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme}: drawn text contrast`, () => {
    test.use({colorScheme: scheme});
    for (const {density, path, icons} of [
      ...DENSITIES.map((one) => ({...one, icons: false})),
      // The mode switch and the filter chips exist only while filtering.
      {density: 'labels', path: 'landscape?q=review', icons: false},
      // The results of a typed question (2026-10-31): "Names that match",
      // "Shelves with that name", the rows' facts and CostLabel.
      {density: 'rows', path: 'landscape?q=colab', icons: false},
      // CHANGED 2026-10-31: no "Show: Icons only" on /landscape (the Map's
      // tiers replace it); /learning and /people keep theirs (map-icons).
    ]) {
      test(`${density}${icons ? ', Icons only' : ''} (${path}): every drawn word is 4.5:1 or better on its own ground`, async ({
        page,
      }) => {
        await page.setViewportSize({width: 1440, height: 900});
        if (icons) {
          await page.addInitScript(() => {
            try {
              localStorage.setItem('aicfa.mapShow', '{"landscape":"icons"}');
            } catch {
              // Without storage the attribute check below fails, as it should.
            }
          });
        }
        await gotoDensity(page, path, density);
        await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
        if (icons) await expect(page.locator('html')).toHaveAttribute('data-show-landscape', 'icons');
        // Focus one tile so the full-name label a focused map tile draws over
        // its neighbor (Names), or the name tag under it (Icons only), is
        // measured too.
        if (density === 'map') {
          await page.locator('main li:not([data-map-pick]) > details > summary').nth(3).focus();
          await page.keyboard.press('Shift');
          if (icons) await expect(page.locator('[data-map-name-tag]')).toBeVisible();
        }
        const samples = await page.evaluate(() => {
          const ground = (node: HTMLElement) => {
            const layers: number[][] = [];
            let el: HTMLElement | null = node;
            while (el) {
              const parts = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
              const alpha = parts.length > 3 ? parts[3] : 1;
              if (parts.length >= 3 && alpha > 0) {
                layers.push([parts[0], parts[1], parts[2], alpha]);
                if (alpha >= 1) break;
              }
              el = el.parentElement;
            }
            let [r, g, b] =
              layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop()! : [255, 255, 255];
            for (const [lr, lg, lb, a] of layers.reverse()) {
              r = lr * a + r * (1 - a);
              g = lg * a + g * (1 - a);
              b = lb * a + b * (1 - a);
            }
            return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
          };
          const out: {text: string; color: string; bg: string; where: string}[] = [];
          const selectors = [
            'main summary:focus [data-map-name]',
            'main summary [data-map-name]',
            'main summary [class*="line_"]',
            'main summary [class*="fact_"]',
            'main summary [class*="startFor"]',
            'main [class*="routeHint"]',
            'main [class*="blockHeading"] a',
            'main [class*="blockCount"]',
            'main [class*="crumb"]',
            'main [class*="areaTitle"]',
            'main [class*="areaLine"]',
            'main [class*="categoryDescription"]',
            'main [class*="panelHeaderTitle"]',
            'main [class*="panelCount"]',
            // The field map (2026-11-11; the text contents before it), the
            // line under a Featured name, and the rail's shelves.
            'main [data-landscape-field] [class*="headName"]',
            'main [data-landscape-field] [class*="headCount"]',
            'main [data-landscape-field] [class*="cellName"]',
            'main [data-landscape-field] [class*="cellCount"]',
            'main summary [class*="tileFor"]',
            'main [class*="railShelves"] a',
            'main [class*="legend"]',
            'main [class*="railPillarName"]',
            'main [class*="railArea"]',
            'main [class*="namedTitle"]',
            'main [class*="shelfLine"]',
            'main [class*="sortNote"]',
            'main [class*="chip_"]',
            'main [class*="chipClear"]',
            'main [data-landscape-mode-switch]',
            'main [role="status"]',
            'main details[data-map-fold] > summary',
            'main [data-landscape-index-bar] button',
          ];
          // The first 25 DRAWN nodes of each part, top of the page first. The
          // walk stops as soon as it has them: asking an off-screen tile for
          // its box undoes content-visibility and lays out 3,700 rows.
          const drawn = (selector: string, limit = 25) => {
            const found: HTMLElement[] = [];
            for (const node of document.querySelectorAll<HTMLElement>(selector)) {
              if (found.length >= limit) break;
              if (!(node.textContent ?? '').trim()) continue;
              const box = node.getBoundingClientRect();
              if (box.width === 0 || box.height === 0) continue;
              found.push(node);
            }
            return found;
          };
          for (const selector of selectors) {
            for (const node of drawn(selector)) {
              out.push({
                where: selector,
                text: (node.textContent ?? '').trim().slice(0, 40),
                color: getComputedStyle(node).color,
                bg: ground(node),
              });
            }
          }
          // Any text drawn by CSS: axe never sees it. Found from the style
          // sheets — every rule whose ::before/::after content has a letter or
          // a digit — and measured on the elements in <main> it applies to.
          const pseudoRules: {selector: string; pseudo: string}[] = [];
          const walk = (rules: CSSRuleList) => {
            for (const rule of rules) {
              if (rule instanceof CSSStyleRule) {
                const content = rule.style.getPropertyValue('content');
                if (content && /[\p{L}\p{N}]/u.test(content.replace(/attr\([^)]*\)/g, 'x')) || /attr\(/.test(content)) {
                  for (const part of rule.selectorText.split(',')) {
                    const match = part.match(/::?(before|after)\b/);
                    if (match) pseudoRules.push({selector: part.replace(/::?(before|after)\b/g, '').trim() || '*', pseudo: `::${match[1]}`});
                  }
                }
              }
              if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules);
            }
          };
          for (const sheet of document.styleSheets) {
            try {
              walk(sheet.cssRules);
            } catch {
              // A cross-origin sheet cannot be read; this site ships none.
            }
          }
          for (const {selector, pseudo} of pseudoRules) {
            let nodes: HTMLElement[] = [];
            try {
              nodes = [...document.querySelectorAll<HTMLElement>(`main ${selector}`)].slice(0, 200);
            } catch {
              continue;
            }
            let taken = 0;
            for (const el of nodes) {
              if (taken >= 10) break;
              const style = getComputedStyle(el, pseudo);
              const text = style.content;
              if (!text || text === 'none' || text === 'normal') continue;
              if (!/[\p{L}\p{N}]/u.test(text)) continue;
              if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
              const box = el.getBoundingClientRect();
              if (box.width === 0 && box.height === 0) continue;
              taken += 1;
              out.push({where: `${selector}${pseudo}`, text, color: style.color, bg: ground(el)});
            }
          }
          return out;
        });
        expect(samples.length, 'nothing was measured').toBeGreaterThan(40);
        const failing = samples
          .filter((s) => ratio(s.color, s.bg) < 4.5)
          .map((s) => `${s.where} "${s.text}" ${s.color} on ${s.bg} = ${ratio(s.color, s.bg).toFixed(2)}`);
        expect(failing, 'drawn text below 4.5:1').toEqual([]);
      });
    }
  });
}

test.describe('without JavaScript', () => {
  test.use({javaScriptEnabled: false});

  test('every entry is in the page, and every card opens natively, on a wide screen and past a phone fold', async ({
    page,
  }) => {
    // Two loads of a 5.5 MB document with scripting off, and a box for each
    // of its 3,700 tiles: slow by nature, not by fault.
    test.slow();
    for (const viewport of [
      {width: 1440, height: 900},
      {width: 390, height: 844},
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('landscape', {waitUntil: 'domcontentloaded'});
      const audit = await page.evaluate((everyTile) => {
        const tiles = [...document.querySelectorAll('main details[data-landscape-id]')];
        // On a phone every tile's box is asked for (the first layout of the
        // whole document, ~12 s); on a wide screen, which has no fold, the
        // first and last tile of every shelf stand for the rest.
        const measured = everyTile
          ? tiles
          : [...document.querySelectorAll('main [data-map-fold-scope] ul')].flatMap((ul) =>
              [ul.firstElementChild, ul.lastElementChild].map((li) => li?.querySelector('details[data-landscape-id]')).filter(Boolean) as Element[],
            );
        // checkVisibility: a name inside a shelf's closed fold (the native
        // <details> since 2026-10-31) keeps a box on request.
        const folded = measured.filter((t) => !t.checkVisibility());
        return {
          tiles: tiles.length,
          unnamed: tiles.filter((t) => !(t.querySelector('summary [data-map-name]')?.textContent ?? '').trim()).length,
          // Every tile is drawn, or sits behind the fold its own list offers.
          unreachable: folded.filter(
            (t) => !t.closest('[data-map-fold-scope]')?.querySelector(':scope > details[data-map-fold]'),
          ).length,
          folded: folded.length,
          // A sample across the whole map, and the first tile past a fold.
      // (Since 2026-10-31 a long shelf folds at every width: 20 names, 12 on
      // a phone.)
          sample: [
            ...tiles.filter((_, index) => index % 500 === 0).map((t) => t.getAttribute('data-landscape-id')!),
            ...(folded[0] ? [folded[0].getAttribute('data-landscape-id')!] : []),
          ],
        };
      }, viewport.width < 700);
      expect(audit.tiles, 'the catalogue is in the HTML').toBeGreaterThan(3000);
      expect(audit.unnamed, 'a tile without its name in the HTML').toBe(0);
      expect(audit.unreachable, 'a tile neither drawn nor behind a fold').toBe(0);
      if (viewport.width < 700) expect(audit.folded, 'no phone fold to reach past').toBeGreaterThan(0);
      // The index is in the HTML: every shelf named, one link each. Equal,
      // not a floor: one rail link per shelf heading on the map. (Since
      // 2026-11-11 the shelves are listed in the rail; the text contents
      // that named them at the top is a field map of the areas.)
      expect(
        await page.locator('main nav[aria-label="Map index"] [class*="railShelves"] a[href^="#"]').count(),
        'the index names every shelf without JavaScript',
      ).toBe(await page.locator('main [class*="blockHeading"]').count());
      // ...and drawn, where the rail is (a wide screen): with no script to
      // mark the area in view, every shelf is listed.
      if (viewport.width >= 1100) {
        await expect(page.locator('main nav[aria-label="Map index"] a[href="#opportunities-communities-networks"]')).toBeVisible();
      }
      // The field map lists every area, one link each.
      expect(await page.locator('#landscape-contents nav[aria-label$=": areas"] a[href^="#"]').count()).toBe(AREA_COUNT);

      for (const id of audit.sample) {
        const tile = page.locator(`details[data-landscape-id="${id}"]`);
        const fold = page.locator(
          `[data-map-fold-scope]:has(details[data-landscape-id="${id}"]) > details[data-map-fold]`,
        );
        if (!(await tile.evaluate((el) => el.checkVisibility()))) {
          await fold.locator('> summary').click();
        }
        await tile.locator('> summary').click();
        await expect(tile, `${id} did not open without JavaScript`).toHaveJSProperty('open', true);
        const card = tile.locator('[data-standard-card]');
        await expect(card).toBeVisible();
        expect(((await card.textContent()) ?? '').length, `${id}'s card is empty`).toBeGreaterThan(40);
      }
    }
  });

  // CHANGED 2026-11-11: the view is called the List (it was the Directory).
  test('a List address shows the whole map and says the List needs JavaScript', async ({page}) => {
    await page.goto('landscape?atlas=directory', {waitUntil: 'domcontentloaded'});
    expect(await page.locator('main details[data-landscape-id]').count()).toBeGreaterThan(3000);
    await expect(page.locator('[data-landscape-noscript]')).toBeVisible();
    await expect(page.locator('[data-landscape-noscript]')).toContainText('the List need JavaScript');
    await expect(page.locator('[data-landscape-noscript]')).toContainText('any entry opens');
  });
});

// CHANGED 2026-10-31 (terms round; the owner: "Editorial significance and
// published usage numbers should not be treated as equivalent… avoid making
// every highlighted item equally large"). Until then a mark was a pick OR a
// row with a published usage number and a logo, both drawn large. Now:
// large ⇔ Featured, on every tile both ways; the name says "featured"
// exactly for a Featured row and "widely used" exactly for a row with a
// sourced usage number (its card links the source), and a usage number
// never makes a tile large. At least as strict as before: every tile is
// still checked, and the large tier's ceiling halves (12% → 6%).
test('every tile is named by its full name, and its name says why it is drawn large', async ({page}) => {
  await page.goto('landscape');
  const audit = await page.evaluate(() => {
    const bad: string[] = [];
    let marks = 0;
    let used = 0;
    let usedSmall = 0;
    const tiles = [...document.querySelectorAll('main details[data-landscape-id] > summary')];
    for (const summary of tiles) {
      const name = (summary.querySelector('[data-map-name]')?.textContent ?? '').replace(/\u200b/g, '').trim();
      const label = summary.getAttribute('aria-label') ?? '';
      const pick = Boolean(summary.closest('li[data-map-pick]'));
      const large = /\btileMark_/.test(summary.className) || summary.className.includes('tileMark');
      const widelyUsed = label.includes(', widely used,');
      if (large) marks += 1;
      if (widelyUsed) used += 1;
      if (widelyUsed && !pick) usedSmall += 1;
      if (!name || !label.startsWith(`${name}, `)) bad.push(`name: "${label}" for "${name}"`);
      if (label.includes(', featured,') !== pick) bad.push(`featured ${pick}: "${label}"`);
      if (large !== pick) bad.push(`large ${large} but featured ${pick}: "${label}"`);
      if (/recommended pick|published usage number/.test(label)) bad.push(`old words: "${label}"`);
    }
    return {tiles: tiles.length, marks, used, usedSmall, bad: bad.slice(0, 10), badCount: bad.length};
  });
  expect(audit.tiles).toBeGreaterThan(3000);
  expect(audit.bad, `${audit.badCount} tiles`).toEqual([]);
  // Large is the exception: Featured rows, a small minority.
  expect(audit.marks).toBeGreaterThan(100);
  expect(audit.marks).toBeLessThan(audit.tiles * 0.06);
  // Widely used is said, and most widely used rows are not Featured, so are
  // drawn at ordinary size (175 and 141 on 2026-10-31).
  expect(audit.used).toBeGreaterThan(100);
  expect(audit.usedSmall).toBeGreaterThan(80);
  // And the computed accessible name agrees, for a Featured tile.
  const pick = page.locator('main li[data-map-pick] > details > summary').first();
  const pickName = ((await pick.locator('[data-map-name]').textContent()) ?? '').trim();
  await expect(pick).toHaveAccessibleName(new RegExp(`^${pickName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, .*featured`));
});

test.describe('a filtered map offers the same set as a list', () => {
  test('"See these N as a list" opens the List on the same N, and the way back returns', async ({
    page,
  }) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoDensity(page, 'landscape?q=review', 'labels');
    const status = page.getByRole('status');
    const shown = ((await status.textContent()) ?? '').match(/^([\d,]+) of/)?.[1];
    expect(shown, 'no count in the status line').toBeTruthy();
    const toList = page.locator('[data-landscape-mode-switch="directory"]');
    await expect(toList).toHaveText(`See these ${shown} as a list`);
    await toList.click();
    await expect(page.locator('main[data-atlas-mode="directory"]')).toHaveCount(1);
    await expect(page.locator('main [data-density="rows"]')).toHaveCount(1);
    await expect(status).toContainText(`${shown} of`);
    await expect(page).toHaveURL(/atlas=directory/);
    await expect(page).toHaveURL(/q=review/);
    const back = page.locator('[data-landscape-mode-switch="map"]');
    await expect(back).toHaveText(`See these ${shown} on the map`);
    await back.click();
    await expect(page.locator('main[data-atlas-mode="map"]')).toHaveCount(1);
    await expect(page).not.toHaveURL(/atlas=/);
    // Not offered on the unfiltered map, nor where the map already draws rows.
    await gotoHydrated(page, 'landscape');
    await expect(page.locator('[data-landscape-mode-switch]')).toHaveCount(0);
    await gotoDensity(page, 'landscape?q=postgres', 'rows');
    await expect(page.locator('[data-landscape-mode-switch]')).toHaveCount(0);
  });
});

// CHANGED 2026-11-11 (whole-site round, DESIGN.md §4.1 item 1): the first
// screen is a FIELD MAP, the three pillars side by side with their areas
// (thirteen, fourteen since the taxonomy's `plans-by-status`) as cells, and the first entries start on it. From 2026-10-31 it was
// the map's text contents (every shelf by name), which put the first entry
// 1.3 to 1.6 screens down; the ceilings below were 1,300 / 1,600 / 1,480 and
// are now the screen itself on a desktop and a phone. The shelves are named
// in the rail and in the phone's Contents sheet.
// CHANGED 2026-11-12 (review round 1): the ceiling is the screen less 40px
// at every common size, so the first entry's name is on the first screen,
// not its top edge. It was off the screen at 1280x800, 1024x768 and 360x740
// (the field map, a pillar band repeating it, and a three-line area line
// above it); the field map now names the first pillar alone.
//   1440x900  measured 696    1280x800  716    1024x768  699
//   997x800   699             768x1024  843    390x844   659    360x740  694
// CHANGED 2026-11-12 (review round 2): the first area's sentence prints
// whole (two lines) and the field map keeps its logos at 768-1055px:
//   1440x900  711   1280x800  731   1024x768  726   997x800  726
//   768x1024  912   390x844   659   360x740   694
test.describe('the top of the page', () => {
  for (const [width, height, cells] of [
    [1440, 900, AREA_COUNT],
    [1280, 800, AREA_COUNT],
    [1024, 768, AREA_COUNT],
    [768, 1024, AREA_COUNT],
    [390, 844, FIRST_PILLAR_AREAS],
    [360, 740, FIRST_PILLAR_AREAS],
  ] as const) {
    const entryCeiling = height - 40;
    test(`the field map is the first screen, and the first entry follows it, at ${width}x${height}`, async ({page}) => {
      await page.setViewportSize({width, height});
      await gotoHydrated(page, 'landscape');
      const measured = await page.evaluate(() => {
        const boxes = (selector: string) =>
          [...document.querySelectorAll<HTMLElement>(selector)]
            .filter((el) => el.getClientRects().length > 0)
            .map((el) => {
              const rect = el.getBoundingClientRect();
              return {top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY, left: rect.left, right: rect.right, text: el.textContent ?? ''};
            });
        return {
          sections: boxes('nav[aria-label="Map sections"] a'),
          areas: boxes('#landscape-contents nav[aria-label$=": areas"] a'),
          areaLinks: document.querySelectorAll('#landscape-contents nav[aria-label$=": areas"] a').length,
          railShelves: document.querySelectorAll('main nav[aria-label="Map index"] [class*="railShelves"] a').length,
          shelfHeadings: document.querySelectorAll('main [class*="blockHeading"]').length,
          entry: document.querySelector('main details[data-landscape-id] > summary')!.getBoundingClientRect().top + window.scrollY,
          clientWidth: document.documentElement.clientWidth,
        };
      });
      expect(measured.sections, 'the three sections').toHaveLength(3);
      expect(measured.areaLinks, 'every area, one cell each').toBe(AREA_COUNT);
      // A wide screen draws every area; a phone the chosen pillar's (Tools).
      expect(measured.areas, 'the areas drawn').toHaveLength(cells);
      for (const cell of measured.areas) {
        expect(cell.left, `${cell.text}: inside the screen`).toBeGreaterThanOrEqual(0);
        expect(cell.right, `${cell.text}: inside the screen`).toBeLessThanOrEqual(measured.clientWidth);
      }
      expect(Math.max(...measured.areas.map((cell) => cell.bottom)), 'the field map ends on the first screen').toBeLessThanOrEqual(height);
      expect(Math.max(...measured.sections.map((link) => link.bottom)), 'the three sections are on the first screen').toBeLessThanOrEqual(height);
      // Every shelf is named in the rail's HTML, one link each.
      expect(measured.railShelves, 'every shelf is named in the rail').toBe(measured.shelfHeadings);
      expect(measured.entry, `first entry at y=${Math.round(measured.entry)}`).toBeLessThanOrEqual(entryCeiling);
    });
  }

  // ADDED 2026-11-12 (review round 1): the atlas made the phone page a fifth
  // longer (35,282px on main, 42,487px at review), and nothing measured it.
  // Per entry, so a content round that adds rows does not trip it: main was
  // 8.7px an entry; the Featured rows now print who each is for, which is
  // most of what is left (measured 9.7).
  test('a phone page stays near ten pixels an entry', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape');
    const {height, entries} = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      entries: document.querySelectorAll('main [data-map-board] details[data-landscape-id]').length,
    }));
    expect(entries, 'every entry is on the page').toBeGreaterThan(4_000);
    expect(height / entries, `${height}px for ${entries} entries`).toBeLessThanOrEqual(10.3);
  });

  // A phone's three pillars are tabs over one pillar's areas.
  test('on a phone a pillar tab shows that pillar’s areas, and a second press goes to it', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'landscape');
    const field = page.locator('#landscape-contents');
    await expect(field.locator('a[href="#tools-work-surfaces"]')).toBeVisible();
    await expect(field.locator('a[href="#resources-structured-learning"]')).toBeHidden();
    const tab = field.locator('nav[aria-label="Map sections"] a[href="#resources"]');
    const toolsTab = field.locator('nav[aria-label="Map sections"] a[href="#tools"]');
    // The tabs say which pillar's areas are listed, and which list they open
    // (review 2026-11-12: a press that only swapped the areas was announced
    // as a link that went nowhere).
    await expect(toolsTab).toHaveAttribute('aria-expanded', 'true');
    await expect(tab).toHaveAttribute('aria-expanded', 'false');
    const controls = await tab.getAttribute('aria-controls');
    expect(controls, 'the tab names the list it opens').toBeTruthy();
    await expect(page.locator(`[id="${controls}"]`)).toHaveAttribute('aria-label', 'Resources: areas');
    await tab.click();
    await expect(tab).toHaveAttribute('aria-expanded', 'true');
    await expect(toolsTab).toHaveAttribute('aria-expanded', 'false');
    await expect(field.locator('a[href="#resources-structured-learning"]')).toBeVisible();
    await expect(field.locator('a[href="#tools-work-surfaces"]')).toBeHidden();
    await expect(page).not.toHaveURL(/#resources$/);
    await tab.click();
    await expect(page).toHaveURL(/#resources$/);
    await expect(page.locator('[id="resources-label"]')).toBeInViewport();
    // On a wide screen the heads are plain links to the pillars: no state.
    await page.setViewportSize({width: 1440, height: 900});
    await expect(tab).not.toHaveAttribute('aria-expanded', /.*/);
  });

  test('what a large logo means, and where to start, are still one step away', async ({page}) => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({width, height: 844});
      await gotoHydrated(page, 'landscape');
      const about = page.locator('main details[class*="about"]');
      await about.locator('> summary').click();
      // The Featured promise and the order, in About at every width.
      // CHANGED 2026-10-31 (terms round): large logos are Featured and
      // nothing else, and About says that Widely used never makes one larger.
      await expect(about).toContainText('Logos ringed in blue are Featured');
      await expect(about).toContainText('It never makes a logo larger.');
      await expect(about).toContainText('Nobody can pay for placement');
      await expect(about).toContainText('a compact selection of representative options');
      await expect(about).toContainText('not a popularity ranking');
      // CHANGED 2026-10-27 (round 2, convention 6): one label per purpose
      // across the site — "How we choose", to the picks' own section.
      const method = about.getByRole('link', {name: 'How we choose'});
      await expect(method).toBeVisible();
      await expect(method).toHaveAttribute('href', /how-we-verify#larger-tiles-our-picks$/);
    }
    // The legend under the field map says what the ring means without a
    // click on a wide screen. CHANGED 2026-11-11: one line about the mark
    // itself; that nobody can pay for placement is said in About (above) and
    // in the site's footer, once each, instead of on every screen.
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'landscape');
    const legend = page.locator('main p[class*="legend_"]');
    await expect(legend).toContainText('Ringed logos are Featured: chosen by our editors, each with a reason.');
    await expect(legend).not.toContainText(/pick|usage number/);
    await expect(legend.getByRole('link', {name: 'How we choose'})).toHaveAttribute('href', /how-we-verify#larger-tiles-our-picks$/);
    await expect(page.locator('footer')).toContainText(/Nobody can pay/);
    // CHANGED 2026-11-11: "Start here" was a third tab; it is the Featured
    // toggle now. It keeps the situation doors and the ready-made lists and
    // leads with the Featured rows by area (each with who it is for and its
    // cost), under a heading that says Featured, the word the map uses.
    await page.locator('#landscape-featured').click();
    await expect(page.locator('#landscape-featured')).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/featured=1/);
    const start = page.locator('[data-atlas-featured]');
    await expect(start.getByRole('heading', {name: 'Find my starting point'})).toBeVisible();
    await expect(start.getByRole('heading', {name: 'Featured, by area'})).toBeVisible();
    await expect(start).not.toContainText(/editors’ picks?|Suggested starting points/i);
    await expect(start.getByRole('heading', {name: 'Or jump to a ready-made list'})).toBeVisible();
    await expect(start.getByRole('link', {name: /Building with AI agents/})).toBeVisible();
  });
});
