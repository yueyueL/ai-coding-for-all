// The shared visual vocabulary (src/css/custom.css, "One small visual
// vocabulary", 2026-10-17) and the places it was applied first.
//
// Each test here pins a defect that LOOKED fine in the source and was wrong
// on screen: a logo configured on every page and drawn at 0x0 on all of them,
// "cards" that were transparent outlines, a pressed chip whose count was
// 2.27:1. Behavior and measured values only — no screenshots.

import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

type Rgba = [number, number, number, number];

const rgba = (css: string): Rgba => {
  const parts = (css.match(/[\d.]+/g) ?? []).map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts.length > 3 ? parts[3] : 1];
};

/** `top` painted over an opaque `base`. */
const over = (top: Rgba, base: Rgba): Rgba => {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + base[i] * (1 - a)).concat(1) as Rgba;
};

const luminance = ([r, g, b]: Rgba) => {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const ratio = (a: Rgba, b: Rgba) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** The colors an element is painted on, nearest first, down to the first
 * opaque one (the page itself when nothing above is). */
async function groundOf(page: Page, selector: string, nth = 0): Promise<Rgba> {
  const layers = await page.evaluate(
    ([sel, index]) => {
      const out: string[] = [];
      let el: Element | null = document.querySelectorAll(sel as string)[index as number] ?? null;
      while (el) {
        const bg = getComputedStyle(el).backgroundColor;
        out.push(bg);
        const parts = bg.match(/[\d.]+/g) ?? [];
        if (parts.length === 3 || (parts.length > 3 && Number(parts[3]) >= 1)) break;
        el = el.parentElement;
      }
      return out;
    },
    [selector, nth],
  );
  let ground: Rgba = [255, 255, 255, 1];
  for (const layer of layers.reverse()) ground = over(rgba(layer), ground);
  return ground;
}

/** The largest box any copy of the navbar mark draws. Docusaurus renders a
 * light and a dark copy of a themed image before hydration and hides one, so
 * the one that counts is the visible one, whichever it is. */
async function brandMark(page: Page) {
  return page.evaluate(() => {
    const images = [...document.querySelectorAll<HTMLImageElement>('.navbar__brand .navbar__logo img')];
    const boxes = images.map((image) => image.getBoundingClientRect());
    const best = boxes.sort((a, b) => b.width * b.height - a.width * a.height)[0];
    const title = document.querySelector('.navbar__brand .navbar__title')?.getBoundingClientRect();
    return {
      count: images.length,
      width: best?.width ?? 0,
      height: best?.height ?? 0,
      right: best ? best.right : 0,
      titleLeft: title?.left ?? 0,
    };
  });
}

// QW1. The mark had been configured since the scaffold and rendered at 0x0
// on every page: the global `img { max-width: 100% }` resolved against a flex
// item whose width came from the image itself.
test('the brand mark is drawn beside the site name on a laptop and a phone', async ({page}) => {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.setViewportSize({width, height});
    for (const route of ['', 'docs/start-here/glossary']) {
      await page.goto(route);
      const mark = await brandMark(page);
      expect(mark.count, `/${route} at ${width}px renders no navbar mark at all`).toBeGreaterThan(0);
      expect(mark.width, `/${route} at ${width}px: the mark is ${mark.width}px wide`).toBeGreaterThanOrEqual(28);
      expect(mark.height, `/${route} at ${width}px: the mark is ${mark.height}px tall`).toBeGreaterThanOrEqual(28);
      expect(mark.width).toBeLessThanOrEqual(40);
      expect(mark.right, 'the mark sits before the site name').toBeLessThanOrEqual(mark.titleLeft);
    }
  }
});

// The seven situation rows. The default door is its own panel
// (data-home-default), tested on its own below; the catalogue's index is one
// ruled box (site-frame.spec.ts), where until 2026-11-11 there were three
// map cards and Explore's door.
const HOME_DOORS = 'main [data-starting-point] ul a[data-scene]';

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme}`, () => {
    test.use({colorScheme: scheme});

    // QW2. The doors painted var(--ifm-background-color), which Infima leaves
    // transparent in light mode: eight bare outlines on a gray band. In dark
    // they were #0d1117 on a #161b22 band, darker than the band, as if sunk.
    // CHANGED 2026-10-25: the seven situations other than the default are one
    // list of hairline rows with a plain 20px icon (no tinted tile), so they
    // read quieter than the default door.
    // CHANGED 2026-11-11: the map cards are gone (the index is a ruled box);
    // the same promise is asked of the two boxes the page now stands on its
    // bands: the index and the default door.
    test('the home situation rows are opaque, never below their band, each with an icon and an arrow', async ({page}) => {
      await page.setViewportSize({width: 1440, height: 900});
      await page.goto('');
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      // The four index columns, the Landscape under them and Explore's door
      // under the hero's cloud.
      await expect(page.locator('main a[data-home-map]')).toHaveCount(6);
      const cards = await page.evaluate((selector) => {
        return [...document.querySelectorAll<HTMLElement>(selector)].map((card) => {
          const svgs = [...card.querySelectorAll('svg')];
          const tile = svgs[0]?.parentElement === card ? svgs[0] : svgs[0]?.parentElement;
          const icon = tile?.getBoundingClientRect();
          return {
            text: (card.textContent ?? '').trim().slice(0, 40),
            background: getComputedStyle(card).backgroundColor,
            parentGround: (() => {
              let el = card.parentElement;
              while (el) {
                const bg = getComputedStyle(el).backgroundColor;
                if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
                el = el.parentElement;
              }
              return 'rgb(255, 255, 255)';
            })(),
            svgs: svgs.length,
            hidden: svgs.every((svg) => svg.getAttribute('aria-hidden') === 'true'),
            iconSize: icon ? Math.min(icon.width, icon.height) : 0,
            height: card.getBoundingClientRect().height,
            arrow: svgs[1] ? getComputedStyle(svgs[1]).color : '',
          };
        });
      }, HOME_DOORS);
      expect(cards.length, 'seven situation rows').toBe(7);
      for (const card of cards) {
        const bg = rgba(card.background);
        expect(bg[3], `"${card.text}" paints ${card.background}: a door must be opaque`).toBe(1);
        const ground = rgba(card.parentGround);
        expect(
          luminance(bg) >= luminance(ground) - 1e-6,
          `"${card.text}" is ${card.background} on ${card.parentGround}: darker than its band, so it reads as sunk`,
        ).toBe(true);
        expect(card.svgs, `"${card.text}" needs its icon and its arrow`).toBe(2);
        expect(card.hidden, `"${card.text}": its icons are decoration beside words`).toBe(true);
        expect(card.iconSize, `"${card.text}" icon`).toBeGreaterThanOrEqual(18);
        expect(card.height, `"${card.text}" target`).toBeGreaterThanOrEqual(44);
        expect(
          ratio(rgba(card.arrow), bg),
          `"${card.text}": the arrow is what says "door" on a touch screen`,
        ).toBeGreaterThanOrEqual(3);
      }
      // The index's box and the default door: opaque, and never darker than
      // the band each stands on.
      for (const selector of ['main [data-home-index]', 'main [data-home-default]']) {
        const box = await page.locator(selector).evaluate((element) => {
          let ground = 'rgb(255, 255, 255)';
          for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            const background = getComputedStyle(parent).backgroundColor;
            if (background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent') {
              ground = background;
              break;
            }
          }
          return {background: getComputedStyle(element).backgroundColor, ground};
        });
        expect(rgba(box.background)[3], `${selector} paints ${box.background}`).toBe(1);
        expect(luminance(rgba(box.background)) >= luminance(rgba(box.ground)) - 1e-6, `${selector} is ${box.background} on ${box.ground}`).toBe(true);
      }
    });

    // HOME-2 (2026-10-25). The default door looks like the default: one
    // opaque panel with a button that opens the path's first step.
    // CHANGED 2026-11-11: the page's one filled button is Search, in the
    // hero — finding something is the page's first job — and the door's
    // button is Primer's outline button, the strongest thing in its band; it
    // reads "Start the guided path" (it was "Step 1: Safety before you
    // start"), with where it lands on the line under it.
    test('the default door is one panel with its button, and Search is the page’s one filled button', async ({page}) => {
      await page.setViewportSize({width: 1440, height: 900});
      await page.goto('');
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      const panel = page.locator('main [data-home-default]');
      await expect(panel).toHaveCount(1);
      await expect(panel.getByRole('link', {name: /^I have never written code/})).toHaveAttribute(
        'href',
        /\/docs\/start-here\/paths\/the-full-path$/,
      );
      await expect(panel.locator('ol > li')).toHaveCount(5);
      // Round 3 (2026-10-26): "Recommended" comes with its reasons, in the
      // path page's own words, and the next heading is the way out for a
      // reader it does not suit — not a claim that it is best for everyone.
      // Round 3 review: the outcome, not "A phone is enough", which the trust
      // line and the first door beside it already say.
      await expect(panel).toContainText(/^Recommended/);
      await expect(panel.getByRole('list', {name: 'Why it is recommended'}).locator('li')).toHaveText([
        '$0, no card',
        'Ends in a shared project',
        'Start with no account',
      ]);
      await expect(page.getByRole('heading', {level: 3, name: 'Not for you? Start from your situation'})).toBeVisible();
      const button = panel.getByRole('link', {name: 'Start the guided path', exact: true});
      await expect(button).toHaveAttribute('href', /\/docs\/start-here\/safety-before-starting$/);
      await expect(panel.getByText(/^Stage 1 of 5 · /)).toBeVisible();
      const filled = await page.evaluate(() => {
        const primary = getComputedStyle(document.documentElement).getPropertyValue('--ifm-color-primary').trim();
        const probe = document.createElement('span');
        probe.style.color = primary;
        document.body.append(probe);
        const blue = getComputedStyle(probe).color;
        probe.remove();
        return [...document.querySelectorAll<HTMLElement>('main a, main button')]
          .filter((el) => getComputedStyle(el).backgroundColor === blue)
          .map((el) => (el.textContent ?? '').trim());
      });
      expect(filled, 'one filled primary control on the page').toEqual(['Search']);
      // The door's button is outlined in the same blue, on the panel's ground.
      const outline = await button.evaluate((element) => {
        const style = getComputedStyle(element);
        return {border: style.borderTopColor, ink: style.color, background: style.backgroundColor, panel: getComputedStyle(element.closest('[data-home-default]')!).backgroundColor};
      });
      expect(outline.background).toBe(outline.panel);
      expect(ratio(rgba(outline.ink), rgba(outline.background)), 'its words on the panel').toBeGreaterThanOrEqual(4.5);
      expect(ratio(rgba(outline.border), rgba(outline.background)), 'its outline on the panel').toBeGreaterThanOrEqual(3);
      // One control height since 2026-10-27 (--hub-control-height): 36px
      // where a mouse points, 44px on a touch screen (site-frame.spec.ts).
      const box = await button.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(36);
    });

    // QW2. Both fields were transparent inside a gray panel, so the most
    // important input on two pages read as disabled.
    test('the home and /search search fields are opaque page-colored fields', async ({page}) => {
      const expected = scheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(13, 17, 23)';
      await page.goto('');
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      await expect(page.locator('#home-material-search')).toHaveCSS('background-color', expected);
      await page.goto('search');
      await expect(page.locator('#search-page-query')).toHaveCSS('background-color', expected);
    });

    // QW4. The pressed chips hard-coded #fff and dimmed the count to 70%:
    // after a real click, 3.10:1 (label) and 2.27:1 (count) in dark, and
    // 3.34:1 for the count in light. One map page per test: each is heavy,
    // and three loads in one test outran its budget on a busy machine.
    for (const [route, kind, chip] of [
      ['learning', '"I want to…"', 'button[class*="routeChip"]'],
      // CHANGED 2026-11-11: People's platforms are the rail's Where toggles.
      ['people', 'platform', 'button[data-filter^="platform:"]'],
    ] as const) {
      test(`/${route}: a pressed ${kind} chip keeps its label and count at 4.5:1`, async ({page}) => {
        await page.setViewportSize({width: 1440, height: 900});
        await gotoHydrated(page, route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
        const button = page.locator(chip).first();
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        const measured = await button.evaluate((el) => {
          const opacityOf = (node: Element | null) => {
            let alpha = 1;
            while (node && node !== el.parentElement) {
              alpha *= Number(getComputedStyle(node).opacity);
              node = node.parentElement;
            }
            return alpha;
          };
          const count = el.querySelector('[class*="railCount"]') ?? el.querySelector('span');
          return {
            label: (el.textContent ?? '').trim(),
            background: getComputedStyle(el).backgroundColor,
            color: getComputedStyle(el).color,
            countColor: count ? getComputedStyle(count).color : '',
            countOpacity: count ? opacityOf(count) : 1,
          };
        });
        const bg = await groundOf(page, chip);
        const label = rgba(measured.color);
        const count = rgba(measured.countColor);
        count[3] *= measured.countOpacity;
        expect(
          ratio(over(label, bg), bg),
          `/${route} "${measured.label}" label ${measured.color} on ${measured.background}`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          ratio(over(count, bg), bg),
          `/${route} "${measured.label}" count ${measured.countColor} at ${measured.countOpacity} opacity`,
        ).toBeGreaterThanOrEqual(4.5);
      });
    }

    // The "Start here for:" chips became the introductions' lane tabs on
    // 2026-10-26, and the rail's Subject list on 2026-11-11 ("People to
    // follow"): the same promise on the control that replaced them — the
    // chosen subject keeps its label and its count at 4.5:1.
    test('/people: a chosen subject keeps its label and count at 4.5:1', async ({page}) => {
      await page.setViewportSize({width: 1440, height: 900});
      await gotoHydrated(page, 'people');
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      const subject = page.locator('[data-rail-subjects] a[data-subject="ai-agents"]');
      await subject.click();
      await expect(subject).toHaveAttribute('aria-current', 'true');
      for (const part of ['railLabel', 'railCount']) {
        const selector = `[data-rail-subjects] a[aria-current] [class*="${part}"]`;
        const measured = await page.locator(selector).evaluate((el) => {
          let alpha = 1;
          for (let node: Element | null = el; node; node = node.parentElement) alpha *= Number(getComputedStyle(node).opacity);
          return {text: (el.textContent ?? '').trim(), color: getComputedStyle(el).color, alpha};
        });
        const bg = await groundOf(page, selector);
        const ink = rgba(measured.color);
        ink[3] *= measured.alpha;
        expect(
          ratio(over(ink, bg), bg),
          `/people chosen subject ${part} "${measured.text}" ${measured.color} at ${measured.alpha} opacity`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
}

// BM3. The project's own comic — and never on a phone, where its 36 KB and
// the room it takes belong to the page's words. The comic is chosen by
// <picture>, so the test watches what the browser fetched, not what the CSS
// shows. CHANGED 2026-11-11: it stands beside the default door, the door it
// illustrates, in the band "New here?" (it was the hero's picture, where the
// cloud is now), so it loads when a reader nears it.
test('the home comic shows beside the default door from 997px, and a phone never downloads it', async ({page}) => {
  const fetched: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/img/figures/')) fetched.push(request.url());
  });

  await page.setViewportSize({width: 390, height: 844});
  await page.goto('', {waitUntil: 'networkidle'});
  await page.locator('main [data-home-default]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(fetched, 'a 390px phone downloaded a comic').toEqual([]);
  await expect(page.locator('main figure').first()).toBeHidden();

  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('', {waitUntil: 'load'});
  const comic = page.locator('main [data-home-default] img[data-comic*="do-i-need-code--open-door"]');
  await comic.scrollIntoViewIfNeeded();
  await expect(comic).toBeVisible();
  await page.waitForFunction(
    () => {
      const img = document.querySelector<HTMLImageElement>('main img[data-comic*="do-i-need-code--open-door"]');
      return Boolean(img && img.complete && img.naturalWidth > 1);
    },
    undefined,
    {timeout: 10_000},
  );
  expect(fetched.some((url) => url.endsWith('do-i-need-code--open-door.webp'))).toBe(true);
  // Space reserved before the file arrives, and it waits for the page's own
  // text and scripts.
  await expect(comic).toHaveAttribute('width', '640');
  await expect(comic).toHaveAttribute('height', '1000');
  await expect(comic).toHaveAttribute('fetchpriority', 'low');
  await expect(comic).toHaveAttribute('loading', 'lazy');
  // Beside the door's words, never squeezing them: at least 320px for the
  // words wherever the comic stands beside them. CHANGED 2026-11-11 (review
  // round 1): a 200px comic left the words 189-240px between 997 and 1100px
  // and orphaned a word on every other line; the comic is 168px, and below
  // about 1200px the door spans the page.
  for (const width of [997, 1024, 1100, 1199, 1200, 1280, 1440]) {
    await page.setViewportSize({width, height: 900});
    const frame = await page.locator('main figure').first().boundingBox();
    expect(Math.round(frame!.width), `${width}px: the comic column`).toBe(168);
    const title = await page.locator('main [data-home-default] h3').boundingBox();
    expect(frame!.x + frame!.width, `${width}px: beside the door’s words, not over them`).toBeLessThan(title!.x);
    const words = await page.locator('main [data-home-default] [class*="doorBody"]').boundingBox();
    expect(words!.width, `${width}px: the door's words have room`).toBeGreaterThanOrEqual(320);
  }
  // The whole drawn panel shows, with its caption as text under it.
  await expect(page.locator('main [data-home-default] figcaption')).toHaveText('The door was never locked.');

  // The three promises, each an icon and words, and none of them a link; one
  // row under the hero's two columns on a laptop.
  const promises = page.locator('main [data-home-promises] > li');
  await expect(promises).toHaveCount(3);
  for (const promise of await promises.all()) {
    await expect(promise.locator('svg[aria-hidden="true"]')).toHaveCount(1);
    await expect(promise.locator('a')).toHaveCount(0);
  }
  const rows = await promises.evaluateAll((items) => new Set(items.map((item) => Math.round(item.getBoundingClientRect().top))).size);
  expect(rows, 'one quiet row').toBe(1);
});

// QW5. The header, the sticky filter bar and the key used the 1280px page
// measure (x=96 at 1440) while the map they control started at x=24.
test('/landscape: the title, the filter bar, the key and the map share one left edge', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('landscape');
  for (const width of [1440, 1024]) {
    await page.setViewportSize({width, height: 900});
    const edges = await page.evaluate(() => {
      const left = (selector: string) =>
        Math.round(document.querySelector(selector)?.getBoundingClientRect().left ?? -1);
      // CHANGED 2026-10-31 (the Map): the key row is gone; the contents'
      // first section link starts the first screen, and at 1100px and up the
      // map's index rail stands at the map's left edge, the chapters beside it.
      return {
        title: left('main h1'),
        search: left('main input[type="search"]'),
        key: left('main nav[aria-label="Map sections"] a'),
        map: window.innerWidth >= 1100 ? left('main nav[aria-label="Map index"]') : left('main section#tools'),
      };
    });
    for (const [part, x] of Object.entries(edges)) {
      expect(x, `${part} not found at ${width}px`).toBeGreaterThanOrEqual(0);
      expect(Math.abs(x - edges.map), `${width}px: the ${part} starts at x=${x}, the map at x=${edges.map}`).toBeLessThanOrEqual(1);
    }
  }
});

// The footer started at x=48 at 1440 while the content above it started at
// x=96 (and at 1024, x=48 against x=16).
test('the footer shares the home page content edge', async ({page}) => {
  for (const width of [1440, 1024]) {
    await page.setViewportSize({width, height: 900});
    await page.goto('');
    const content = await page.getByRole('heading', {level: 1}).boundingBox();
    const footer = await page.locator('footer .footer__title').first().boundingBox();
    expect(Math.abs(Math.round(footer!.x) - Math.round(content!.x)), `${width}px: footer x=${footer!.x}, content x=${content!.x}`).toBeLessThanOrEqual(1);
  }
});

test.describe('dark', () => {
  test.use({colorScheme: 'dark'});

  // The comics are white paper: on #0d1117 they were the brightest object on
  // the page by far. The build renames the file (…/assets/images/<name>-
  // <hash>.webp), so the comic is found by the name it keeps.
  test('a comic on a doc page is dimmed in dark mode', async ({page}) => {
    await page.goto('docs/start-here/what-is-ai-for-software-development');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('main img[src*="what-is-ai--describe-check"]')).toHaveCSS('filter', 'brightness(0.86)');
  });
});

// Five entry pages put the command a reader types in Markdown backticks in
// their front matter, and the page printed the backticks.
// The record's "How to get it" sentence moved from a tool page's header to the
// top of its Access tab on 2026-10-26 (the guide's own "How to access it"
// repeated it there): the same check, where the sentence is (e2e-fix 2026-10-26).
test('an install command in an entry header is set as code, not wrapped in backticks', async ({page}) => {
  await page.goto('docs/tools/terminal-agents/aider#tool-access');
  const header = page.locator('main [data-tool-access-notes]');
  await expect(header).toBeVisible();
  await expect(header.locator('code', {hasText: 'python -m pip install aider-install'})).toHaveCount(1);
  expect(await header.innerText()).not.toContain('`');
});

// The empty search page and the 404 had no picture and little to say; both
// carried a comic from 768px, and a phone downloads neither. CHANGED
// 2026-11-28: the 404's comic is gone (a wall of code from "When you don't
// understand the code" did not fit a missing page; review ux-7), so the 404
// draws and downloads none at any width.
test('the empty search page shows a comic from 768px, a phone downloads none, and the 404 draws none', async ({page}) => {
  const fetched: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/img/figures/')) fetched.push(request.url());
  });
  const loaded = (name: string) =>
    page.waitForFunction(
      (fragment) => {
        const img = document.querySelector<HTMLImageElement>(`main img[data-comic*="${fragment}"]`);
        return Boolean(img && img.complete && img.naturalWidth > 1 && img.getBoundingClientRect().width > 100);
      },
      name,
      {timeout: 10_000},
    );

  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'search');
  // The examples are links since 2026-11-11 ("Try Python, student, …").
  await expect(page.locator('[data-search-empty]')).toContainText('Try Python');
  await page.goto('no-such-page-here', {waitUntil: 'networkidle'});
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();
  expect(fetched, 'a 390px phone downloaded a comic').toEqual([]);

  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'search');
  await expect(page.locator('[data-search-empty]')).toBeVisible();
  await loaded('what-is-ai--describe-check');
  fetched.length = 0;
  await page.goto('no-such-page-here', {waitUntil: 'networkidle'});
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();
  await expect(page.locator('main figure, main img[data-comic]')).toHaveCount(0);
  expect(fetched, 'the 404 downloaded a comic').toEqual([]);
});

// A reader who arrives with a query never sees the empty state, not even for
// a frame: watched from the first byte the parser inserts, through hydration,
// until the results are on screen.
test('a reader who arrives at /search with ?q= never sees the empty state', async ({page}) => {
  await page.addInitScript(() => {
    const seen = window as unknown as {sawEmptyState?: boolean};
    seen.sawEmptyState = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-search-empty]')) seen.sawEmptyState = true;
    }).observe(document, {childList: true, subtree: true});
  });
  await gotoHydrated(page, 'search?q=python');
  await expect(page.locator('main a').first()).toBeVisible({timeout: 15_000});
  await expect(page.locator('[data-search-empty]')).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as unknown as {sawEmptyState?: boolean}).sawEmptyState),
    'the empty state flashed in before the results',
  ).toBe(false);
});

// Review 2 (2026-11-12): the hint is server-rendered for the first paint of
// an empty /search (so the footer does not jump at hydration). Under a query
// that copy is never shown, before or without the script.
test('the first paint of /search?q= shows no empty-state hint, with or without JavaScript', async ({browser, baseURL}) => {
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({baseURL, javaScriptEnabled, viewport: {width: 1440, height: 900}});
    const page = await context.newPage();
    await page.goto('search?q=python', {waitUntil: 'domcontentloaded'});
    await expect(page.locator('[data-search-empty-pending]').first()).toBeHidden();
    await context.close();
  }
});

// Stable identity retained from QW3. The October 29 redesign deliberately
// removed the rail and filled bands: neutral surfaces and one narrow pillar
// edge carry the hierarchy.
// CHANGED 2026-10-31 (the Map, DESIGN.md "Landscape" 3): the chapters are flat
// — no boxes inside a pillar. The pillar heading keeps the shared neutral
// surface under one thin rule in its own colour (the one strip per chapter,
// which scripts/validate-build.mjs also holds it to); an area is a heading over
// a hairline and a shelf a heading, both on the page surface. Heading ink stays
// readable on what it is painted on.
// CHANGED 2026-11-12 (Landscape review round 1): read on Resources. The
// first pillar sits directly under the field map, which names it, so its
// strip steps aside there (its h2 stays, for heading navigation); every
// other pillar keeps it.
test('/landscape: the chapters are flat — one pillar strip, no bands inside, no shelf strips', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape');
  await expect(page.locator('main section#tools h2#tools-label')).toHaveCount(1);
  const paint = await page.evaluate(() => {
    const panel = document.querySelector('main section#resources')!;
    const style = (selector: string) => getComputedStyle(panel.querySelector(selector)!);
    const swatch = document.createElement('span');
    panel.append(swatch);
    const color = (token: string) => {
      swatch.style.backgroundColor = `var(${token})`;
      return getComputedStyle(swatch).backgroundColor;
    };
    const pageSurface = color('--hub-page-bg');
    const neutralSurface = color('--hub-surface');
    swatch.remove();
    const ground = (el: Element) => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        const bg = getComputedStyle(node).backgroundColor;
        if (!/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) return bg;
      }
      return 'rgb(255, 255, 255)';
    };
    return {
      header: style('[class*="panelHeader_"]').backgroundColor,
      pillarRule: style('[class*="panelHeader_"]').borderTopWidth,
      pillarInk: style('[class*="panelHeaderTitle_"]').color,
      pillarGround: ground(panel.querySelector('[class*="panelHeaderTitle_"]')!),
      area: style('[class*="areaHead_"]').backgroundColor,
      areaRule: style('[class*="areaHead_"]').borderTopWidth,
      areaInk: style('[class*="areaTitle_"]').color,
      areaGround: ground(panel.querySelector('[class*="areaTitle_"]')!),
      shelf: style('[class*="blockHeading_"]').backgroundColor,
      shelfTop: style('[class*="blockHeading_"]').boxShadow,
      shelfBorder: style('[class*="blockHeading_"]').borderTopWidth,
      boxes: panel.querySelectorAll('[class*="block_"], [class*="groupHead_"], [class*="rail_"]').length,
      pageSurface,
      neutralSurface,
    };
  });
  expect(paint.header, 'the pillar heading uses the shared neutral surface').toBe(paint.neutralSurface);
  for (const part of ['area', 'shelf'] as const) {
    expect(['rgba(0, 0, 0, 0)', paint.pageSurface], `the ${part} is not a filled band`).toContain(paint[part]);
  }
  expect(paint.boxes, 'no shelf boxes, group bands or a repeated vertical rail inside a pillar').toBe(0);
  expect(paint.pillarRule, 'one thin pillar rule preserves orientation').toBe('2px');
  expect(paint.areaRule, 'an area starts at a hairline').toBe('1px');
  expect(paint.shelfTop, 'do not reintroduce competing colored shelf strips').toBe('none');
  expect(paint.shelfBorder).toBe('0px');
  expect(ratio(rgba(paint.pillarInk), rgba(paint.pillarGround))).toBeGreaterThanOrEqual(4.5);
  expect(ratio(rgba(paint.areaInk), rgba(paint.areaGround))).toBeGreaterThanOrEqual(4.5);
});
