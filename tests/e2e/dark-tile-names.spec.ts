import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Tile names on the map and shelf pages used to be drawn with ::after, which
// axe does not evaluate: on 2026-09-23 every non-pick name on a phone in dark
// mode was #e6edf3 text on a #e6edf3 plate (3,129 tiles on /landscape) while
// axe reported 0 violations. Since 2026-09-24 every tile prints its name as
// TEXT (src/components/MapTile) — but the reason this file exists stands: the
// failure was a colour pair no automated audit read, so this measures the
// pairs a reader sees on every tile part — the name, the fact chip and a
// pick's reason — against the ground they are actually painted on, and any
// ::after name that ever comes back.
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

// Every drawn tile part matching `selector` (the first 120), with the color it
// is drawn in and the ground it actually sits on — translucent grounds (the
// warning surface is 15% amber in dark mode, a letter tile's tint is 20%)
// composited over the first opaque one beneath them — and any tile name drawn
// with ::after. Runs in the page.
function drawnPairs(selector: string) {
  const out: {text: string; color: string; bg: string}[] = [];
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
    let [r, g, b] = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop()! : [255, 255, 255];
    for (const [lr, lg, lb, a] of layers.reverse()) {
      r = lr * a + r * (1 - a);
      g = lg * a + g * (1 - a);
      b = lb * a + b * (1 - a);
    }
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  };
  // The walk stops at 120 drawn parts: asking every part for its box would
  // lay out all of /landscape's skipped rows (3,713 drawn in Icons only).
  let taken = 0;
  for (const node of document.querySelectorAll<HTMLElement>(selector)) {
    if (taken >= 120) break;
    if (node.getClientRects().length === 0) continue;
    taken += 1;
    out.push({text: (node.textContent ?? '').trim().slice(0, 40), color: getComputedStyle(node).color, bg: ground(node)});
  }
  // A name drawn by CSS, should one come back.
  for (const summary of [...document.querySelectorAll<HTMLElement>('main summary')].slice(0, 400)) {
    const after = getComputedStyle(summary, '::after');
    const text = after.content;
    if (!text || text === 'none' || text === 'normal' || text === '""') continue;
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    out.push({text, color: after.color, bg: ground(summary)});
  }
  return out;
}

const TILE_PARTS =
  'main summary [data-map-name], main summary [class*="fact_"], main summary [data-map-fact], main summary [class*="why_"], main summary [class*="line_"], main summary [data-mark-state="monogram"], main summary [data-face-state="monogram"], main summary [class*="kind_"]';

for (const scheme of ['dark', 'light'] as const) {
  test.describe(`${scheme} phone`, () => {
    test.use({colorScheme: scheme, viewport: {width: 390, height: 844}, hasTouch: true});
    // /people since 2026-09-25, with its plates: a person's monogram is body
    // ink on a 20% tint of their own hue, a composited pair axe cannot read.
    for (const route of ['landscape', 'learning', 'docs/tools/chat-assistants', 'people']) {
      test(`/${route}: every drawn tile name, fact and reason is readable`, async ({page}) => {
        await gotoHydrated(page, route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
        // Open the first collapsed group if the page folds them. A visible one:
        // on /people at 390 the first closed <details> is "More filters",
        // inside the closed phone drawer, and a click on it waits out the test.
        //
        // Found in the page and opened there, stopping at the first one drawn:
        // a `:visible` count over every closed <details> outlasted the test on
        // /landscape at 390, on main's own build too (2026-10-17, a loaded
        // machine). The native toggle is the same as a click.
        await page.evaluate(() => {
          // /people folds every topic behind "Show all N people" (2026-10-26):
          // its first topic is the group to open, ahead of anything earlier
          // in the document ("About this map").
          const closed = [
            ...document.querySelectorAll<HTMLElement>('[data-map-board="people"] details[data-map-fold]:not([open]) > summary'),
            ...document.querySelectorAll<HTMLElement>(
              'main details:not([open]):not([data-landscape-id]):not([data-learn-id]):not([data-person-id]) > summary',
            ),
          ];
          for (const summary of closed) {
            if (summary.getClientRects().length > 0 && getComputedStyle(summary).visibility !== 'hidden') {
              summary.click();
              return;
            }
          }
        });
        const samples = await page.evaluate(drawnPairs, TILE_PARTS);
        expect(samples.length, 'nothing was measured').toBeGreaterThan(10);
        for (const s of samples) {
          expect(ratio(s.color, s.bg), `${s.text} is ${s.color} on ${s.bg}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });
}

// "Show: Icons only" (2026-10-17) draws three pairs of its own: a letter
// tile's tint by position on /landscape and /learning (body ink on a 20% hue,
// composited, so axe cannot read it), the picks' names in 12px bold on their
// wash, and /people's initials on their own hue at the icon size. Each map
// drawn as a returning reader who chose icons there.
for (const scheme of ['dark', 'light'] as const) {
  test.describe(`${scheme} phone, Icons only`, () => {
    test.use({colorScheme: scheme, viewport: {width: 390, height: 844}, hasTouch: true});
    // CHANGED 2026-10-31: /landscape has no Icons view (the Map's two tiers
    // replace it); its marks and names are measured in the phone test above.
    // CHANGED 2026-11-11: /people has no Icons view; its Faces view is
    // measured below.
    for (const route of ['learning'] as const) {
      test(`/${route}: every drawn pick name, letter tile and shelf icon is readable`, async ({page}) => {
        await page.addInitScript((map) => {
          try {
            localStorage.setItem('aicfa.mapShow', JSON.stringify({[map]: 'icons'}));
          } catch {
            // No storage, no icons: the attribute check below says so.
          }
        }, route);
        await gotoHydrated(page, route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
        await expect(page.locator('html')).toHaveAttribute(`data-show-${route}`, 'icons');
        const samples = await page.evaluate(
          drawnPairs,
          'main summary [data-map-name], main summary [data-logo-state="monogram"], main summary [data-mark-state="monogram"]',
        );
        const letters = samples.filter((s) => /^[\p{L}\p{N}]{1,3}$/u.test(s.text));
        expect(samples.length, 'nothing was measured').toBeGreaterThan(10);
        // CHANGED 2026-10-31: a /learning row without a logo draws its shelf's
        // icon (src/lib/entryGlyph.ts), in the same ink on the same plate the
        // letters were, so the loop below measures it the same way. A person
        // without a photo keeps their initials.
        void letters;
        expect(samples.filter((s) => s.text === '').length, 'no shelf icon was measured').toBeGreaterThan(2);
        for (const s of samples) {
          expect(ratio(s.color, s.bg), `${s.text} is ${s.color} on ${s.bg}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });
}

// /people's Faces view (2026-11-11): every name under a face, and the initials
// of anyone without a picture, on their own hue, in both schemes.
for (const scheme of ['dark', 'light'] as const) {
  test.describe(`${scheme} phone, People's Faces`, () => {
    test.use({colorScheme: scheme, viewport: {width: 390, height: 844}, hasTouch: true});
    test('/people: every face’s name and initials are readable', async ({page}) => {
      await gotoHydrated(page, 'people?start=everyone');
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      await page.getByRole('group', {name: 'Show people as'}).getByRole('button', {name: 'Faces'}).click();
      const samples = await page.evaluate(drawnPairs, 'main summary [data-map-name], main summary [data-face-state="monogram"]');
      expect(samples.filter((s) => /^[\p{L}\p{N}]{1,3}$/u.test(s.text)).length, 'no initials were measured').toBeGreaterThan(2);
      for (const s of samples) {
        expect(ratio(s.color, s.bg), `${s.text} is ${s.color} on ${s.bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
}
