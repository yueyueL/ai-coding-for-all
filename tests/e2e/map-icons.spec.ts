import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * "SHOW: NAMES · ICONS ONLY" ON THE THREE MAPS (2026-10-17).
 *
 * The owner asked to bring back September's icons-only option, so the maps
 * can list more. /landscape, /learning and /people each offer it: Names
 * (the default) or Icons only, which draws the same markup as 44px icons with
 * named wider picks, remembered per map in this browser and
 * applied before the first paint (src/lib/mapShow.ts, the head script in
 * docusaurus.config.ts). The name of an icon is printed in the empty lane
 * under its row while it is pointed at or focused (MapNameTag in
 * src/components/MapTile/show.tsx). What this file pins, sampled so the
 * suite stays fast:
 *
 *   - the switch: on every map, Names pressed by default; pressing Icons only
 *     writes no address and no history step, is remembered for that map alone
 *     across a reload, and still works with storage blocked;
 *   - a returning reader's icons are there before the first paint (no layout
 *     shift at hydration, the attribute set while the HTML is still parsing);
 *   - the geometry: icons 44px tall on 32px plates; Landscape picks two tracks
 *     wide and one row high, other maps two rows; screen order = keyboard
 *     order, nothing scrolls sideways, every
 *     entry drawn on a phone (no fold);
 *   - the name tag: the right name, over no other tile or heading, the
 *     pointer can rest on it, Escape hides it and keeps focus;
 *   - on a phone a tap opens the card fully on screen from either side of a
 *     row — the shared placement once clamped to window.innerWidth, which a
 *     card past the edge had already widened (useCardPlacement.ts);
 *   - a search that leaves DENSITY_LABELS_MAX (300) or fewer brings the
 *     names back, and clearing it brings the icons back;
 *   - Directory and Start here offer no switch; without JavaScript the
 *     switch is invisible and every map says the Icons view needs it.
 *
 * The colors the Icons view adds (the tag, pick names, tinted letter tiles,
 * the switch and its line) are measured with every other drawn word, in
 * landscape-map-invariants.spec.ts and dark-tile-names.spec.ts.
 *
 * CHANGED 2026-10-31 (the Map, DESIGN.md "Landscape"): /landscape no longer
 * offers the switch. Its two tiers — the marks (Featured rows; terms round
 * 2026-10-31) as large logos, the rest as full-name rows — do
 * what Icons only did for it, without hiding a single name. /learning and
 * /people keep the switch and everything pinned below; /landscape is pinned
 * to draw no switch at all ('/landscape draws no switch' below).
 */

// CHANGED 2026-11-11: /people has no Icons view. "People to follow" offers
// A–Z or Faces in its list header (people.spec.ts pins it), a wall of faces
// with every name drawn, so nothing here applies to it any more.
const MAPS = [
  {map: 'learning', tiles: 'details[data-learn-id] > summary'},
] as const;
type MapName = (typeof MAPS)[number]['map'];

const KEY = 'aicfa.mapShow';

/** A reader who chose Icons only on `map` before: stored before every load
 * of this page, reloads included. */
async function returning(page: Page, map: MapName) {
  await page.addInitScript(
    ([key, name]) => {
      try {
        localStorage.setItem(key, JSON.stringify({[name]: 'icons'}));
      } catch {
        // A context without storage: the test that needs it will say so.
      }
    },
    [KEY, map],
  );
}

async function gotoIcons(page: Page, map: MapName, path: string = map) {
  await returning(page, map);
  await gotoHydrated(page, path);
  await expect(page.locator('html')).toHaveAttribute(`data-show-${map}`, 'icons');
}

// CSS locators, not role queries: a role query walks the accessibility tree
// of the whole page, which on /landscape (60,000 elements, most of them
// skipped by content-visibility) outlasts the test. The names are asserted
// on the elements themselves (toHaveAccessibleName), which costs nothing.
const showGroup = (page: Page) => page.locator('[data-map-show-toggle] [role="group"]');
const namesButton = (page: Page) => showGroup(page).locator('button', {hasText: /^Names$/});
const iconsButton = (page: Page) => showGroup(page).locator('button', {hasText: /^Icons only$/});

/** What the tag shows for the tile at `index`, and what it lies on: the
 * stack under the top and bottom lines of its text, every 6px (an icon is
 * 44px wide, so none fits between two samples). Any other tile, or any
 * heading, under it is a neighbor the tag covers. */
async function readTag(page: Page, tiles: string, index: number) {
  return page.evaluate(
    ({tiles, index}) => {
      const tile = document.querySelectorAll<HTMLElement>(tiles)[index];
      const tag = document.querySelector<HTMLElement>('[data-map-name-tag]');
      const name = (tile.querySelector('[data-map-name]')?.textContent ?? '').replace(/\s+/g, ' ').trim();
      const label = tile.getAttribute('aria-label') ?? '';
      if (!tag || tag.hidden) return {name, label, shown: false as const};
      const box = tag.getBoundingClientRect();
      const own = tile.closest('li');
      const covered = new Set<string>();
      // The text area: under the transparent strip at the top of the box.
      const top = box.top + parseFloat(getComputedStyle(tag).paddingTop);
      for (let x = box.left + 1; x < box.right - 1; x += 6) {
        for (const y of [top + 1, box.bottom - 1]) {
          for (const el of document.elementsFromPoint(x, y)) {
            if (tag.contains(el) || el.contains(tag)) continue;
            const cell = el.closest('li');
            if (cell && cell !== own && cell.querySelector(tiles.split(' > ')[0])) {
              covered.add(cell.querySelector('[data-map-name]')?.textContent?.trim() ?? 'a tile');
            }
            if (el.matches('h1, h2, h3, h4, h5, h6')) covered.add(`heading "${el.textContent?.trim()}"`);
          }
        }
      }
      // The name part of the tag; the facts after it are read on their own.
      const named = tag.querySelector<HTMLElement>('[data-map-name-tag-name]') ?? tag;
      return {
        name,
        label,
        shown: true as const,
        text: named.textContent ?? '',
        facts: tag.querySelector('[data-map-name-tag-facts]')?.textContent ?? '',
        cut: named.scrollWidth > named.clientWidth + 1,
        left: box.left,
        right: box.right,
        width: document.documentElement.clientWidth,
        covered: [...covered],
      };
    },
    {tiles, index},
  );
}

test.describe('the switch', () => {
  test('every map offers Show: Names · Icons only, Names pressed, and no Show line', async ({page}) => {
    test.slow(); // three maps, /landscape among them
    await page.setViewportSize({width: 1440, height: 900});
    for (const {map} of MAPS) {
      await gotoHydrated(page, map);
      await expect(showGroup(page), `/${map} has no Show switch`).toBeVisible();
      await expect(showGroup(page)).toHaveAccessibleName('How the tiles are shown');
      await expect(namesButton(page)).toHaveAccessibleName('Names');
      await expect(iconsButton(page)).toHaveAccessibleName('Icons only');
      await expect(namesButton(page)).toHaveAttribute('aria-pressed', 'true');
      await expect(iconsButton(page)).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('html')).not.toHaveAttribute(`data-show-${map}`, 'icons');
      // The line on how to read icons is drawn only with them.
      await expect(page.locator(`[data-map-show-hint="${map}"]`)).toBeHidden();
      // What pressing it costs is said before the press (newcomer D2, weight
      // W2: the press alone fetched about 0.3 MB on a phone), and it is the
      // whole description: the hidden hint's two device sentences are not
      // read on the default view (icons judge D4).
      await expect(page.locator('[data-map-show-cost]')).toBeVisible();
      await expect(iconsButton(page)).toHaveAccessibleDescription('Loads more pictures');
    }
  });

  test('Icons only draws icons with no address change and no history step, is remembered for that map alone, and Names undoes it', async ({
    page,
  }) => {
    test.slow(); // five page loads
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'learning');
    const before = await page.evaluate(() => ({href: location.href, steps: history.length}));
    await iconsButton(page).click();
    await expect(iconsButton(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(namesButton(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('html')).toHaveAttribute('data-show-learning', 'icons');
    await expect(page.locator('[data-map-show-hint="learning"]')).toContainText('to see its name');
    // On a screen that points, the one sentence for it — never the touch one.
    await expect(iconsButton(page)).toHaveAccessibleDescription(
      /^Loads more pictures Point at an icon, or move to it with the keyboard, to see its name\. Open it for the rest\.$/,
    );
    expect(await page.evaluate(() => ({href: location.href, steps: history.length})), 'the switch wrote the address').toEqual(
      before,
    );
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe('{"learning":"icons"}');

    await page.reload();
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
    await expect(iconsButton(page), 'the choice did not survive a reload').toHaveAttribute('aria-pressed', 'true');

    // The other maps keep their own way of drawing: /people's list is A–Z.
    await gotoHydrated(page, 'people');
    await expect(page.locator('[data-map-show-toggle]')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-show-people', 'icons');

    await gotoHydrated(page, 'learning');
    await namesButton(page).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-show-learning', 'icons');
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY), 'Names is stored as nothing at all').toBeNull();
  });

  test('with storage blocked the switch still works for the page view, and nothing throws', async ({page}) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('The operation is insecure.', 'SecurityError');
        },
      });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'learning');
    await expect(iconsButton(page), 'with storage blocked the page lost its switch').toBeVisible();
    expect(errors, 'the page threw with storage blocked').toEqual([]);
    await iconsButton(page).click();
    await expect(iconsButton(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-show-learning', 'icons');
    expect(errors).toEqual([]);
  });

  // CHANGED 2026-10-31: /landscape offers no switch in any mode (it used to
  // offer it in Browse only). A stored "icons" for it changes nothing there.
  test('/landscape draws no switch in any mode, and a stored Icons choice changes nothing', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await returning(page, 'landscape' as MapName);
    for (const path of ['landscape', 'landscape?atlas=directory', 'landscape?atlas=start']) {
      await gotoHydrated(page, path);
      await expect(page.locator('[data-map-show-toggle]')).toHaveCount(0);
    }
    await gotoHydrated(page, 'landscape');
    // Every name is drawn as a name, Icons stored or not.
    const hidden = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main summary [data-map-name]')]
        .slice(0, 80)
        .filter((name) => name.getClientRects().length > 0 && name.getBoundingClientRect().width < 4).length,
    );
    expect(hidden, 'a name drawn as an icon only').toBe(0);
  });
});

test.describe('a returning reader', () => {
  for (const map of ['learning'] as const) {
    test(`/${map}: stored icons are drawn from the first paint, with no layout shift at hydration`, async ({page}) => {
      await page.setViewportSize({width: 1440, height: 900});
      await returning(page, map);
      await page.addInitScript((name) => {
        const w = window as unknown as {__shift: number; __atParse: string | null};
        w.__shift = 0;
        w.__atParse = null;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as unknown as {value: number; hadRecentInput: boolean}[]) {
            if (!entry.hadRecentInput) w.__shift += entry.value;
          }
        }).observe({type: 'layout-shift', buffered: true});
        // 'interactive' is the end of parsing, before any deferred script —
        // so before React could have set the attribute itself.
        document.addEventListener('readystatechange', () => {
          if (document.readyState === 'interactive') {
            w.__atParse = document.documentElement.getAttribute(`data-show-${name}`);
          }
        });
      }, map);
      await gotoHydrated(page, map);
      await page.waitForTimeout(800);
      const {shift, atParse} = await page.evaluate(() => {
        const w = window as unknown as {__shift: number; __atParse: string | null};
        return {shift: w.__shift, atParse: w.__atParse};
      });
      expect(atParse, 'the head script did not set the attribute before the page was parsed').toBe('icons');
      expect(shift, 'the board moved after it was first drawn').toBeLessThan(0.05);
      await expect(iconsButton(page)).toHaveAttribute('aria-pressed', 'true');
    });
  }
});

test.describe('the icons', () => {
  for (const {map, tiles} of MAPS) {
    test(`/${map}: 44px icons on 32px plates, wider picks, screen order is keyboard order, every entry drawn on a phone`, async ({
      page,
    }) => {
      // Three widths, each a full relayout of the board: /landscape's is
      // 60,000 elements.
      test.slow();
      await page.setViewportSize({width: 1440, height: 900});
      await gotoIcons(page, map);
      for (const [width, height] of [
        [1440, 900],
        [1024, 768],
        [390, 844],
      ] as const) {
        await page.setViewportSize({width, height});
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const m = await page.evaluate(({tiles, compact}) => {
          const lists = [...document.querySelectorAll('main [data-map-fold-scope] > ul')].slice(0, 30);
          const out = {dense: 0, disorder: [] as string[], icons: [] as string[], picks: [] as string[]};
          for (const ul of lists) {
            const style = getComputedStyle(ul);
            if (style.gridAutoFlow.includes('dense')) out.dense += 1;
            const rowGap = parseFloat(style.rowGap) || 0;
            const cells = [...ul.children].filter((cell) => cell.getBoundingClientRect().width > 0);
            for (let i = 1; i < cells.length; i += 1) {
              const a = cells[i - 1].getBoundingClientRect();
              const b = cells[i].getBoundingClientRect();
              const sameRow = Math.abs(a.top - b.top) <= 2;
              if (!(sameRow ? b.left > a.left : b.top > a.top)) out.disorder.push(`cell ${i} before cell ${i - 1}`);
            }
            for (const cell of cells.slice(0, 12)) {
              const summary = cell.querySelector<HTMLElement>(tiles);
              const plate = summary?.querySelector<HTMLElement>('[data-logo-state], [data-mark-state]');
              if (!summary || !plate) continue;
              const s = summary.getBoundingClientRect();
              const p = plate.getBoundingClientRect();
              if (cell.hasAttribute('data-map-pick')) {
                const tall = compact ? 44 : 2 * 44 + rowGap;
                const wrongPlate = compact ? Math.abs(p.width - 28) > 1 : p.width < 39;
                if (Math.abs(s.height - tall) > 1.5 || wrongPlate || s.width < 2 * 44) {
                  out.picks.push(`${Math.round(s.width)}x${Math.round(s.height)} (want ${tall} tall), plate ${Math.round(p.width)}`);
                }
              } else if (
                Math.abs(s.height - 44) > 0.5 ||
                s.width < 44 ||
                s.width > 2 * 44 ||
                Math.round(p.width) !== 32 ||
                Math.round(p.height) !== 32
              ) {
                out.icons.push(`${Math.round(s.width)}x${Math.round(s.height)}, plate ${Math.round(p.width)}x${Math.round(p.height)}`);
              }
            }
          }
          return out;
        }, {tiles, compact: (map as string) === 'landscape'});
        expect(m.dense, `a list packs densely at ${width}px`).toBe(0);
        expect(m.disorder, `screen order is not keyboard order at ${width}px`).toEqual([]);
        expect(m.icons, `icons that are not 44px on a 32px plate at ${width}px`).toEqual([]);
        expect(m.picks, `picks with incorrect geometry at ${width}px`).toEqual([]);
      }
      // On the phone width, every entry is drawn: no "Show all" fold. Read
      // from each cell's computed display — style, not layout: asking every
      // tile for its box would lay out each row content-visibility skips.
      const drawn = await page.evaluate((tiles) => {
        const cells = [...document.querySelectorAll('main [data-map-fold-scope] > ul > li')];
        return {
          total: document.querySelectorAll(tiles).length,
          drawn: cells.filter((cell) => getComputedStyle(cell).display !== 'none').length,
          folds: [...document.querySelectorAll('main details[data-map-fold]')].filter(
            (fold) => getComputedStyle(fold).display !== 'none',
          ).length,
        };
      }, tiles);
      expect(drawn.folds, 'a phone fold is drawn in Icons only').toBe(0);
      expect(drawn.drawn, 'entries left undrawn on a phone').toBe(drawn.total);
    });

    test(`/${map}: nothing scrolls sideways at 1440, 1024, 768, 390 or 360`, async ({page}) => {
      test.slow();
      await page.setViewportSize({width: 1440, height: 900});
      await gotoIcons(page, map);
      for (const [width, height] of [
        [1440, 900],
        [1024, 768],
        [768, 1024],
        [390, 844],
        [360, 740],
      ] as const) {
        await page.setViewportSize({width, height});
        const overflow = await page.evaluate(
          () =>
            new Promise<number>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                  resolve(document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth),
                ),
              ),
            ),
        );
        expect(overflow, `/${map} scrolls ${overflow}px sideways at ${width}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});

test.describe('the name tag', () => {
  for (const {map, tiles} of MAPS) {
    test(`/${map}: names the icon pointed at or focused, over no other tile or heading; hoverable; Escape hides it and keeps focus`, async ({
      page,
    }) => {
      test.slow();
      await page.setViewportSize({width: 1440, height: 900});
      await gotoIcons(page, map);
      await expect(page.locator(`[data-map-show-hint="${map}"]`)).toContainText('Point at an icon');
      // Ordinary icons from the first lists, and the ones right beside a pick,
      // where the free stretch of the lane is shortest.
      const sample = await page.evaluate((tiles) => {
        const all = [...document.querySelectorAll<HTMLElement>(tiles)];
        const out: number[] = [];
        for (let i = 0; i < all.length && out.length < 14; i += 1) {
          const cell = all[i].closest('li')!;
          if (cell.hasAttribute('data-map-pick')) continue;
          const before = cell.previousElementSibling;
          if (out.length < 10 || before?.hasAttribute('data-map-pick')) out.push(i);
        }
        return out;
      }, tiles);
      expect(sample.length).toBeGreaterThan(9);
      const problems: string[] = [];
      for (const index of sample) {
        // Each sample on its own: the pointer leaves the board first and the
        // last tag goes, so one misplaced tag cannot cover the next icon.
        await page.mouse.move(1, 1);
        await expect(page.locator('[data-map-name-tag]')).toBeHidden();
        const tile = page.locator(tiles).nth(index);
        await tile.scrollIntoViewIfNeeded();
        await tile.hover();
        await expect.poll(() => page.locator('[data-map-name-tag]').isVisible(), {timeout: 5000}).toBe(true);
        const tag = await readTag(page, tiles, index);
        if (!tag.shown) {
          problems.push(`${tag.name}: no tag`);
          continue;
        }
        if (tag.text !== tag.name) problems.push(`the tag says "${tag.text}" over "${tag.name}"`);
        if (!tag.label.startsWith(tag.name)) problems.push(`"${tag.name}" does not start its tile's name: ${tag.label}`);
        if (tag.left < 0 || tag.right > tag.width) problems.push(`${tag.name}: the tag leaves the screen`);
        if (tag.covered.length) problems.push(`${tag.name}: the tag covers ${tag.covered.join(', ')}`);
      }
      expect(problems).toEqual([]);

      // Hoverable: from the middle of an icon straight down onto its tag. In
      // the middle of the screen, clear of the sticky filter bar, which on
      // /landscape covers the top of the screen where scrollIntoViewIfNeeded
      // leaves a tile.
      const target = page.locator(tiles).nth(sample[2]);
      await target.evaluate((el) => el.scrollIntoView({block: 'center'}));
      const box = (await target.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.locator('[data-map-name-tag]')).toBeVisible();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height + 9, {steps: 6});
      await page.waitForTimeout(150);
      await expect(page.locator('[data-map-name-tag]'), 'the tag went as the pointer moved onto it').toBeVisible();

      // The keyboard: Tab names each icon in turn; Escape hides the tag and
      // leaves focus where it was; the next Tab names the next one.
      await page.mouse.move(1, 450);
      await page.locator(tiles).nth(sample[0]).focus();
      await page.keyboard.press('Shift+Tab');
      for (let step = 0; step < 4; step += 1) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate((tiles) => {
          const active = document.activeElement as HTMLElement | null;
          return active?.matches(tiles) ? [...document.querySelectorAll(tiles)].indexOf(active) : -1;
        }, tiles);
        if (focused < 0) continue;
        await expect.poll(() => page.locator('[data-map-name-tag]').isVisible(), {timeout: 5000}).toBe(true);
        const tag = await readTag(page, tiles, focused);
        expect(tag.shown && tag.text, 'the tag does not name the focused icon').toBe(tag.name);
      }
      const focusedBefore = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-map-name-tag]'), 'Escape did not hide the tag').toBeHidden();
      expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Escape moved focus').toBe(
        focusedBefore,
      );
      await page.keyboard.press('Tab');
      try {
        await expect(page.locator('[data-map-name-tag]')).toBeVisible();
      } catch (error) {
        const state = await page.evaluate((tiles) => {
          const active = document.activeElement as HTMLElement | null;
          const name = active?.querySelector<HTMLElement>('[data-map-name]');
          const tag = document.querySelector<HTMLElement>('[data-map-name-tag]');
          const list = active?.closest('ul');
          const geometry = (el: HTMLElement) => {
            const style = getComputedStyle(el);
            const content = el instanceof HTMLDetailsElement ? getComputedStyle(el, '::details-content') : null;
            return {
              element: el.tagName,
              id: el.id,
              className: el.className,
              hidden: el.hidden,
              open: el instanceof HTMLDetailsElement ? el.open : null,
              rect: el.getBoundingClientRect().toJSON(),
              offsetWidth: el.offsetWidth,
              offsetHeight: el.offsetHeight,
              checkVisibility: el.checkVisibility({visibilityProperty: true}),
              display: style.display,
              visibility: style.visibility,
              contentVisibility: style.contentVisibility,
              detailsContent: content ? {display: content.display, visibility: content.visibility, contentVisibility: content.contentVisibility} : null,
            };
          };
          const ancestors = (el: HTMLElement | null) => {
            const chain = [];
            for (let node = el; node; node = node.parentElement) chain.push(geometry(node));
            return chain;
          };
          return {
            url: window.location.href,
            documentHasFocus: document.hasFocus(),
            documentVisibility: document.visibilityState,
            activeElement: active?.outerHTML,
            activeTileIndex: active ? [...document.querySelectorAll(tiles)].indexOf(active) : -1,
            focusVisible: active?.matches(':focus-visible'),
            pick: active?.closest('li')?.hasAttribute('data-map-pick'),
            name: name?.textContent,
            nameHeight: name ? {client: name.clientHeight, scroll: name.scrollHeight} : null,
            facts: active?.querySelectorAll('[data-map-fact]').length,
            mode: list ? getComputedStyle(list).getPropertyValue('--map-name-tag') : null,
            dismissed: [...document.querySelectorAll('[data-name-dismissed]')].map((el) => el.getAttribute('aria-label')),
            openCards: [...document.querySelectorAll('details[data-landscape-id][open], details[data-learn-id][open], details[data-person-id][open]')]
              .map((el) => el.id || el.getAttribute('data-landscape-id') || el.getAttribute('data-learn-id') || el.getAttribute('data-person-id')),
            tag: tag?.outerHTML,
            tagGeometry: tag ? geometry(tag) : null,
            tagAncestors: ancestors(tag?.parentElement ?? null),
            activeAncestors: ancestors(active?.parentElement ?? null),
          };
        }, tiles);
        await test.info().attach('name-tag-after-escape-and-tab', {
          body: JSON.stringify(state, null, 2),
          contentType: 'application/json',
        });
        throw error;
      }
    });
  }
});

// MOVED 2026-10-30 (discovery round) from /landscape, which no longer draws
// an Icons view, to the two maps that do: the guard it pins lives in the
// shared tag (src/components/MapTile/show.tsx, the stalled-frame fallback).
for (const {map, tiles} of MAPS) {
  test(`/${map}: keyboard names the next icon even when animation frames stall after Escape`, async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoIcons(page, map);
    const pair = await page.evaluate((tiles) => {
      const all = [...document.querySelectorAll<HTMLElement>(tiles)];
      const first = all.findIndex((tile, index) =>
        !tile.closest('li[data-map-pick]') && all[index + 1] && !all[index + 1].closest('li[data-map-pick]'));
      return first < 0 ? null : {
        first,
        nextName: all[first + 1].querySelector('[data-map-name]')?.textContent?.trim(),
      };
    }, tiles);
    expect(pair, 'the map has two adjacent ordinary icons').not.toBeNull();
    const tag = page.locator('[data-map-name-tag]');
    await page.locator(tiles).nth(pair!.first).focus();
    await page.keyboard.press('Shift');
    await expect(tag).toBeVisible();

    // A real run queued the next focus label for a frame that did not execute
    // for seven seconds. Hold only NEW frames after the current icon is ready;
    // the next keyboard focus must reveal its name without waiting for one.
    await page.evaluate(() => {
      const testWindow = window as Window & {
        __restoreMapNameTagFrames?: () => void;
        __mapNameTagStalledFrames?: number;
      };
      const request = window.requestAnimationFrame.bind(window);
      const cancel = window.cancelAnimationFrame.bind(window);
      const pending = new Map<number, FrameRequestCallback>();
      let id = -1;
      testWindow.__mapNameTagStalledFrames = 0;
      window.requestAnimationFrame = (callback) => {
        const next = id--;
        pending.set(next, callback);
        testWindow.__mapNameTagStalledFrames! += 1;
        return next;
      };
      window.cancelAnimationFrame = (frame) => {
        if (!pending.delete(frame)) cancel(frame);
      };
      testWindow.__restoreMapNameTagFrames = () => {
        window.requestAnimationFrame = request;
        window.cancelAnimationFrame = cancel;
        for (const callback of pending.values()) request(callback);
        pending.clear();
        delete testWindow.__restoreMapNameTagFrames;
      };
    });
    try {
      await page.keyboard.press('Escape');
      await expect(tag).toBeHidden();
      await page.keyboard.press('Tab');
      await expect(page.locator(tiles).nth(pair!.first + 1)).toBeFocused();
      await expect(tag).toBeVisible();
      await expect(tag.locator('[data-map-name-tag-name]')).toHaveText(pair!.nextName!);
      expect(await page.evaluate(() => (window as Window & {__mapNameTagStalledFrames?: number}).__mapNameTagStalledFrames)).toBeGreaterThan(0);
    } finally {
      await page.evaluate(() => (window as Window & {__restoreMapNameTagFrames?: () => void}).__restoreMapNameTagFrames?.());
    }
  });
}


// ADDED 2026-10-17 (promises judge P7): the Names face says "Paid" and
// "Türkçe"; the Icons view draws neither, and the tag used to give the name
// alone, so 62 paid courses lost their cost while About this map promised
// that a tile shows it. The tag now carries the face's own chips.
test('/learning: an icon’s tag says its cost and language, as its Names face does', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 1440, height: 900});
  await gotoIcons(page, 'learning');
  const tiles = 'details[data-learn-id] > summary';
  // Ordinary icons recorded as Paid (their accessible name says so), and the
  // words their Names face prints, read from the face itself.
  const sample = await page.evaluate((tiles) => {
    const all = [...document.querySelectorAll<HTMLElement>(tiles)];
    const out: Array<{index: number; facts: string[]}> = [];
    all.forEach((tile, index) => {
      if (out.length >= 4 || tile.closest('li[data-map-pick]')) return;
      if (!/, Paid,/.test(tile.getAttribute('aria-label') ?? '')) return;
      // The face's facts, as the tag reads them: each [data-map-fact] whole
      // ("Taught in Polski" is one fact on the fact line since 2026-10-25).
      const facts = [...tile.querySelectorAll('[data-map-fact]')].map((fact) =>
        (fact.textContent ?? '').replace(/\s+/g, ' ').trim(),
      );
      out.push({index, facts});
    });
    return out;
  }, tiles);
  expect(sample.length, 'paid icons to point at').toBeGreaterThan(1);
  for (const {index, facts} of sample) {
    expect(facts, 'a paid tile’s face says Paid').toContain('Paid');
    await page.mouse.move(1, 1);
    const tile = page.locator(tiles).nth(index);
    await tile.evaluate((el) => el.scrollIntoView({block: 'center'}));
    await tile.hover();
    await expect.poll(() => page.locator('[data-map-name-tag]').isVisible(), {timeout: 5000}).toBe(true);
    const tag = await readTag(page, tiles, index);
    expect(tag.shown && tag.text, 'the tag names the icon').toBe(tag.name);
    expect(tag.shown && tag.facts, `the tag of ${tag.name} says what its face says`).toBe(
      facts.map((fact) => ` · ${fact}`).join(''),
    );
  }
});

// ADDED 2026-10-17 (icons judge D1): a pick whose name is clamped needs the
// tag, and a 1px boundary error cut the tag under the free lane of a row
// that ends level with the picks beside it: "NPTEL Programming with
// Generative AI" read "NPTEL Progr…", less than the tile itself printed.
test('/learning: the tag of every pick whose name is cut shows the whole name in the free lane under it', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({width: 1440, height: 900});
  await gotoIcons(page, 'learning');
  const tiles = 'details[data-learn-id] > summary';
  const picks = await page.evaluate((tiles) => {
    const all = [...document.querySelectorAll<HTMLElement>(tiles)];
    return all
      .map((tile, index) => ({tile, index}))
      .filter(({tile}) => {
        if (!tile.closest('li[data-map-pick]')) return false;
        const name = tile.querySelector<HTMLElement>('[data-map-name]');
        return Boolean(name && name.scrollHeight > name.clientHeight + 1);
      })
      .map(({index}) => index);
  }, tiles);
  expect(picks.length, 'some picks have a cut name').toBeGreaterThan(3);
  const cut: string[] = [];
  for (const index of picks) {
    await page.mouse.move(1, 1);
    const tile = page.locator(tiles).nth(index);
    await tile.evaluate((el) => el.scrollIntoView({block: 'center'}));
    await tile.hover();
    await expect.poll(() => page.locator('[data-map-name-tag]').isVisible(), {timeout: 5000}).toBe(true);
    const tag = await readTag(page, tiles, index);
    if (tag.shown && tag.cut) cut.push(tag.name);
  }
  expect(cut, 'picks whose tag is cut although the lane under them is free').toEqual([]);
});

// The shared card placement measured window.innerWidth, which on a phone is
// the visual viewport: a card opened from the right of a row widened the page
// to 658px before it was measured, and stayed off the edge (2026-10-16 icons
// audit, /learning). /landscape had its own fix since 2026-09-27; this pins
// all three in the view that puts tiles in every column.
test.describe('a phone', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  for (const {map, tiles} of MAPS) {
    test(`/${map}: a tap opens the card fully on screen from the left, middle and right of a row`, async ({page}) => {
      await gotoIcons(page, map);
      await expect(page.locator(`[data-map-show-hint="${map}"]`)).toContainText('Tap an icon');
      // The first drawn row of at least five ordinary icons: its first, middle
      // and last icon are the left, middle and right of the screen.
      const row = await page.evaluate((tiles) => {
        const all = [...document.querySelectorAll<HTMLElement>(tiles)];
        for (const ul of document.querySelectorAll('main [data-map-fold-scope] > ul')) {
          const rows = new Map<number, Element[]>();
          for (const cell of ul.children) {
            if (cell.hasAttribute('data-map-pick')) continue;
            const top = Math.round(cell.getBoundingClientRect().top);
            rows.set(top, [...(rows.get(top) ?? []), cell]);
          }
          const line = [...rows.values()].find((cells) => cells.length >= 5);
          if (!line) continue;
          const at = (cell: Element) => all.indexOf(cell.querySelector<HTMLElement>(tiles)!);
          return [at(line[0]), at(line[Math.floor(line.length / 2)]), at(line[line.length - 1])];
        }
        return null;
      }, tiles);
      expect(row, 'no row of five icons on the phone').not.toBeNull();
      for (const index of row!) {
        const tile = page.locator(tiles).nth(index);
        const details = tile.locator('..');
        await tile.scrollIntoViewIfNeeded();
        await tile.tap();
        await expect(details, 'the tap did not open the card').toHaveJSProperty('open', true);
        const box = await page.evaluate(async ({tiles, index}) => {
          // The tapped tile's own card (/landscape's pillar panels are open
          // <details> themselves, so "inside an open details" is every card).
          const card = document
            .querySelectorAll(tiles)
            [index].parentElement!.querySelector<HTMLElement>(':scope > [data-standard-card], :scope > [data-card-float]')!;
          let last = '';
          for (let frame = 0; frame < 30; frame += 1) {
            await new Promise((resolve) => requestAnimationFrame(resolve));
            const r = card.getBoundingClientRect();
            const now = `${r.left},${r.right},${r.top}`;
            if (r.height > 0 && now === last) break;
            last = now;
          }
          const r = card.getBoundingClientRect();
          return {
            left: r.left,
            right: r.right,
            innerWidth: window.innerWidth,
            scrollWidth: document.scrollingElement!.scrollWidth,
          };
        }, {tiles, index});
        const where = `card ${Math.round(box.left)}-${Math.round(box.right)} in a 390px screen, page ${box.scrollWidth}px wide`;
        expect(box.innerWidth, `${where}: the page zoomed out`).toBe(390);
        expect(box.scrollWidth, `${where}: the page scrolls sideways`).toBe(390);
        expect(box.left, `${where}: the card starts off the left edge`).toBeGreaterThanOrEqual(0);
        expect(box.right, `${where}: the card runs off the right edge`).toBeLessThanOrEqual(390);
        // The phone card is modal: the map behind it is intentionally inert.
        // Close through its explicit control, retaining every geometry check.
        await page.locator('[data-map-sheet-close]').tap();
        await expect(details).toHaveJSProperty('open', false);
      }
    });
  }
});

test.describe('a short list', () => {
  test('/learning: a search that leaves 300 or fewer brings the names back, and clearing it the icons', async ({
    page,
  }) => {
    // The first search redraws the whole deferred board before the rule can
    // see it, then waits out the typing pause: about 1.5s at 1440 measured,
    // and far more on a busy machine.
    test.slow();
    await page.setViewportSize({width: 1440, height: 900});
    for (const [map, search, term] of [
      ['learning', '#learning-search', 'python'],
    ] as const) {
      await gotoIcons(page, map);
      const board = page.locator(`[data-map-board="${map}"]`);
      await expect(board).toHaveAttribute('data-density', 'map');
      await page.locator(search).fill(term);
      // The board has drawn the search (the deferred render committed)...
      await expect(board).toHaveAttribute('data-filtering', '', {timeout: 30_000});
      await expect(board).not.toHaveAttribute('aria-busy', 'true', {timeout: 30_000});
      // ...and after the typing pause it is names again.
      await expect(board, `/${map}?q=${term} kept icons`).toHaveAttribute('data-density', 'labels', {timeout: 30_000});
      const shown = Number(/^(\d+)/.exec((await page.locator('[role="status"]').textContent()) ?? '')?.[1] ?? '0');
      expect(shown, `pick a term that leaves 300 or fewer on /${map}`).toBeLessThanOrEqual(300);
      expect(shown).toBeGreaterThan(0);
      const name = page.locator(`main li:not([data-map-pick]) > details > summary [data-map-name]`).first();
      await expect.poll(async () => (await name.boundingBox())?.width ?? 0, {message: 'names are not drawn'}).toBeGreaterThan(30);
      await expect(page.locator(`[data-map-show-hint="${map}"]`)).toContainText('Names are back while the list is short');
      await page.locator(search).fill('');
      await expect(board).toHaveAttribute('data-density', 'map', {timeout: 30_000});
      await expect.poll(async () => (await name.boundingBox())?.width ?? 99).toBeLessThanOrEqual(1);
    }
  });
});

test.describe('without JavaScript', () => {
  test.use({javaScriptEnabled: false});
  test('the switch is never drawn, and every map says the Icons view needs JavaScript', async ({page}) => {
    for (const map of ['learning'] as const) {
      await page.goto(map);
      await expect(page.locator('[data-map-show-toggle]')).toBeHidden();
      await expect(page.locator('main p[class*="noscriptNote"]', {hasText: 'Icons view'})).toBeVisible();
    }
    // /people has no Icons view since 2026-11-11.
    await page.goto('people');
    await expect(page.locator('[data-map-show-toggle]')).toHaveCount(0);
    // /landscape (no Icons view since 2026-10-31) draws no switch and its
    // note no longer mentions one. Its document is large: read its HTML.
    const html = await (await page.request.get('landscape')).text();
    expect(html).not.toContain('data-map-show-toggle');
    const note = /<p[^>]*data-landscape-noscript[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '';
    expect(note).not.toContain('Icons view');
  });
});
