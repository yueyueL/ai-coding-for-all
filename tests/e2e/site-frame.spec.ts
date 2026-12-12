import fs from 'node:fs';
import path from 'node:path';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {wordConfig} from './explore-graph';

/**
 * The site frame (craft round 2, 2026-10-27; SITE-REVIEW items 1, 6, 16, 17,
 * 18, 22, 23 and 24): the navigation, the gutter, the control height, the
 * homepage's door to Explore, the 404 and the search page, read the way a
 * reader moves between pages. Since 2026-11-11 also the homepage as the
 * catalogue's front desk: search and the cloud in the hero, and the index.
 */

// The navigation's own cases — the seven subjects, the one lit item, the
// drawer, the footer, the tab rows and the breadcrumb's first crumb — are in
// site-navigation.spec.ts since 2026-11-11, when the bar went from page types
// behind a "Browse" panel to subjects (src/data/siteNav.ts).

test('the bar, the homepage, Explore and the footer share one gutter', async ({page}) => {
  for (const [width, gutter] of [[1440, 24], [1024, 24], [390, 16]] as const) {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, '');
    const home = await page.evaluate(() => ({
      // The bar's side padding: its logo (a laptop) or menu button (a phone) starts there.
      first: parseFloat(getComputedStyle(document.querySelector('nav.navbar')!).paddingLeft),
      title: document.querySelector('main h1')!.getBoundingClientRect().left,
      footer: document.querySelector('footer .footer__title')!.getBoundingClientRect().left,
    }));
    expect(Math.round(home.first), `${width}px: the bar starts on the gutter`).toBe(gutter);
    expect(Math.abs(home.footer - home.title), `${width}px: the footer starts where the title does`).toBeLessThanOrEqual(1);
    await gotoHydrated(page, 'explore');
    const explore = await page.locator('main h1').evaluate((h1) => h1.getBoundingClientRect().left);
    expect(Math.abs(explore - home.title), `${width}px: Explore's title starts where the homepage's does`).toBeLessThanOrEqual(1);
  }
});

// Round 3 (off-frame-families, P10): the area guides and /materials join the
// site frame (convention 1): PageHeader in PageFrame, the title where
// Explore's starts, the body under it on the same edge, no grey band, the
// title at the page size and the lead in body ink.
test('the area guides and /materials open on the site frame like the pages beside them', async ({page}) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await page.setViewportSize({width, height});
    for (const route of ['explore/ai-assisted-coding', 'materials']) {
      await gotoHydrated(page, route);
      const frame = await page.evaluate(() => {
        const header = document.querySelector('main [data-page-header]') as HTMLElement | null;
        const h1 = header?.querySelector('h1');
        const lead = header?.querySelector('h1 + p');
        // The body's edge: its leftmost section heading (a guide's side card
        // sits to the right on a laptop).
        const bodyEdge = Math.min(...[...document.querySelectorAll('main h2')].map((h2) => h2.getBoundingClientRect().left).filter((left) => left > 0));
        // The page-title token, as this page resolves it.
        const probe = document.body.appendChild(document.createElement('span'));
        probe.style.fontSize = 'var(--hub-title-page)';
        const token = getComputedStyle(probe).fontSize;
        probe.remove();
        return header && h1 ? {
          title: h1.getBoundingClientRect().left,
          body: bodyEdge,
          size: getComputedStyle(h1).fontSize,
          token,
          band: getComputedStyle(header).backgroundColor,
          lead: lead ? getComputedStyle(lead).color : null,
          ink: getComputedStyle(document.body).color,
        } : null;
      });
      expect(frame, `${route}: a PageHeader`).not.toBeNull();
      await gotoHydrated(page, 'explore');
      const explore = await page.locator('main h1').evaluate((h1) => h1.getBoundingClientRect().left);
      expect(Math.abs(frame!.title - explore), `${width}px ${route}: the title starts where Explore's does`).toBeLessThanOrEqual(1);
      expect(Math.abs(frame!.body - frame!.title), `${width}px ${route}: the body starts where the title does`).toBeLessThanOrEqual(1);
      expect(frame!.size, `${route}: the page title size`).toBe(frame!.token);
      expect(frame!.band, `${route}: no grey band`).toBe('rgba(0, 0, 0, 0)');
      if (frame!.lead) expect(frame!.lead, `${route}: the lead in body ink`).toBe(frame!.ink);
    }
  }
});

// Round 3 refinement (critique fix 7): on the 1232px frame a guide's chapter
// takes its column up to the side card's gap, so no strip opens beside it:
// its kinds of tool three across, its cards and notes to the same right
// edge; running prose keeps a reading measure.
test("an area guide's chapter meets its side card: card grids and boxes take the column, prose keeps its measure", async ({page}) => {
  for (const width of [1440, 1280]) {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'explore/ai-assisted-coding');
    const layout = await page.evaluate(() => {
      const right = (selector: string) => [...document.querySelectorAll(selector)].map((element) => Math.round(element.getBoundingClientRect().right));
      const tools = [...document.querySelectorAll('main [class*="toolGroups"] > div')];
      const side = document.querySelector('main [class*="side"]')!.getBoundingClientRect();
      // Each paragraph's width in its own face's "0"s (ch).
      const prose = [...document.querySelectorAll('main section[aria-labelledby] > p')].map((p) => {
        const zero = p.appendChild(document.createElement('span'));
        zero.textContent = '0';
        zero.style.cssText = 'position: absolute; visibility: hidden';
        const ch = zero.getBoundingClientRect().width;
        zero.remove();
        return p.getBoundingClientRect().width / ch;
      });
      return {
        toolRows: new Set(tools.map((tool) => Math.round(tool.getBoundingClientRect().top))).size,
        tools: tools.length,
        gap: side.left - Math.max(...right('main [class*="toolGroups"], main [class*="safety"], main [class*="nextCard"], main [class*="connects"]')),
        widestProse: Math.max(...prose),
      };
    });
    expect(layout.tools, 'the guide shows its kinds of tool').toBeGreaterThanOrEqual(3);
    expect(layout.toolRows, `${width}px: three kinds of tool in one row`).toBe(1);
    expect(layout.gap, `${width}px: the column meets the side card's 3rem gap, no strip beside it`).toBeLessThanOrEqual(49);
    expect(layout.widestProse, `${width}px: running prose keeps its 72ch measure`).toBeLessThanOrEqual(76);
  }
});

test.describe('one control height', () => {
  // The homepage's and the 404's identical search forms were 47px, beside a
  // 44px navbar field: every site search field and its button are one
  // height, --hub-search-height (critique fix 5).
  for (const route of ['', 'no-such-page-here']) {
    test(`the search form on /${route} is the navbar field's height`, async ({page}) => {
      await page.setViewportSize({width: 1280, height: 900});
      await gotoHydrated(page, route);
      const form = page.locator('main form[role="search"]');
      const heights = await form.locator('input[name="q"], button[type="submit"]').evaluateAll((controls) =>
        controls.map((control) => Math.round(control.getBoundingClientRect().height)),
      );
      const bar = await page.locator('input.navbar__search-input').evaluate((input) => Math.round(input.getBoundingClientRect().height));
      expect(heights).toEqual([44, 44]);
      expect(bar).toBe(44);
    });
  }

  // Round 3 (S6, P8): /search's query and scope were 46px, and Explore's
  // find box was sized by its padding (42px on a laptop, 46.8 on a phone).
  // Every site search field is --hub-search-height, on a laptop and a phone.
  for (const [width, touch] of [[1280, false], [390, true]] as const) {
    test(`/search's query and scope, and Explore's find box, are the navbar field's height at ${width}px`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width, height: 844}, isMobile: touch, hasTouch: touch});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, 'search?q=cursor');
        const fields = await page.locator('main form').first().locator('input[name="q"], select[name="ctx"]').evaluateAll((controls) =>
          controls.map((control) => Math.round(control.getBoundingClientRect().height)),
        );
        expect(fields.length, 'the query field and, where the site has contexts, its scope').toBeGreaterThanOrEqual(1);
        for (const height of fields) expect(height).toBe(44);
        await gotoHydrated(page, 'explore');
        const find = page.getByRole('combobox', {name: 'Find a word', exact: true});
        const box = await find.evaluate((input) => {
          const field = input.parentElement!.getBoundingClientRect();
          const own = input.getBoundingClientRect();
          return {field: Math.round(field.height), fills: own.top - field.top <= 2 && field.bottom - own.bottom <= 2};
        });
        expect(box.field, "Explore's find box").toBe(44);
        expect(box.fills, 'its input reaches the box\'s top and bottom, so a tap anywhere on it lands').toBe(true);
      } finally {
        await context.close();
      }
    });
  }

  test('36px where a mouse points', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, '');
    // CHANGED 2026-11-11: the button reads "Start the guided path" (it was
    // named by the path's first step, "Step 1: …").
    const start = page.locator('[data-home-default]').getByRole('link', {name: 'Start the guided path', exact: true});
    expect(Math.round((await start.boundingBox())!.height)).toBe(36);
  });

  test('44px where a finger does', async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, '');
      const start = page.locator('[data-home-default]').getByRole('link', {name: 'Start the guided path', exact: true});
      expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    } finally {
      await context.close();
    }
  });
});

// "Search Learning resources" ran under the ⌘ K keys (SITE-REVIEW 22).
// Since 2026-11-11 the box searches the whole site on every page, so its
// name is "Search" there too; a section scope is the reader's own choice
// (the "Only in …" chip), and only then does the name carry it.
test('the navbar search says "Search"; its scope is in its name', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, 'docs/learn');
  const input = page.locator('input.navbar__search-input');
  await expect(input).toHaveAttribute('placeholder', 'Search');
  await expect(input).toHaveAttribute('aria-label', 'Search');
  await input.focus();
  await page.getByRole('button', {name: 'Only in Learning resources', exact: true}).click();
  await expect(input).toHaveAttribute('aria-label', 'Search Learning resources only');
});

// The homepage is the catalogue's front desk since 2026-11-11: what is here
// (the words Explore opens with), find it (search), browse it (the index),
// then the doors for someone new and What's new. Until then its first screen
// was nine doors into the guided path, search sat 1.3 screens down (1.9 on a
// phone) and Explore's words were ten links in a card 1.4 screens down.
const GENERATED = path.join(process.cwd(), '.docusaurus');
const generated = <T,>(...parts: string[]): T => JSON.parse(fs.readFileSync(path.join(GENERATED, ...parts), 'utf8')) as T;

test.describe("the homepage's first screen", () => {
  for (const [name, viewport, touch] of [
    ['a laptop, 1440 x 900', {width: 1440, height: 900}, false],
    ['a phone, 390 x 844', {width: 390, height: 844}, true],
  ] as const) {
    test(`search and the guided-path link are on it: ${name}`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport, isMobile: touch, hasTouch: touch});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, '');
        // The way in for someone new is still the first link on the page.
        const first = page.getByRole('main').getByRole('link').first();
        await expect(first).toHaveText('New to coding? Start the free guided path');
        await expect(first).toHaveAttribute('href', /\/docs\/start-here\/paths\/the-full-path$/);
        const bottom = async (locator: ReturnType<Page['locator']>) => {
          const box = (await locator.boundingBox())!;
          return box.y + box.height;
        };
        expect(await bottom(first), 'the guided-path link ends on the first screen').toBeLessThanOrEqual(viewport.height);
        const form = page.getByRole('main').getByRole('search', {name: 'Search the site'});
        await expect(form.getByRole('searchbox')).toBeVisible();
        await expect(form.getByRole('button', {name: 'Search', exact: true})).toBeVisible();
        expect(await bottom(form.getByRole('searchbox')), 'the search field ends on the first screen').toBeLessThanOrEqual(viewport.height);
        // And so do words a newcomer already knows.
        const word = page.locator('[data-home-explore]').getByRole('link', {name: 'ChatGPT', exact: true});
        expect(await bottom(word), 'the cloud starts on the first screen').toBeLessThanOrEqual(viewport.height);
        // The index's heading is on a laptop's first screen too.
        if (!touch) {
          expect(await bottom(page.getByRole('heading', {level: 2, name: 'Browse the catalogue'}))).toBeLessThanOrEqual(viewport.height);
        }
      } finally {
        await context.close();
      }
    });
  }

  test('the phone homepage opens free beginner courses and student opportunities directly', async ({page}) => {
    await page.setViewportSize({width: 360, height: 800});
    await gotoHydrated(page, '');
    const shortcuts = page.locator('main [data-home-shortcuts]');
    const courses = shortcuts.getByRole('link', {name: 'Free beginner lessons'});
    const benefits = shortcuts.getByRole('link', {name: 'Student benefits'});
    for (const link of [courses, benefits]) {
      await expect(link).toBeInViewport();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(benefits).toHaveAttribute('href', /\/opportunity-navigator\/for\/students$/);
    await courses.click();
    await expect(page.locator('#learning-kind')).toHaveValue('courses-you-can-finish');
    await expect(page.locator('#learning-level')).toHaveValue('newcomer');
    await expect(page.locator('#learning-cost')).toHaveValue('free');
    await expect(page.locator('main [data-map-name]').first()).toBeVisible();
  });

  // The field shows its whole placeholder wherever the hero has two columns
  // (review round 2: an even split cut it to "…and opportu…" at 997-1099px).
  // 982 is 997 less a classic scrollbar.
  test('the search field shows its whole placeholder beside the cloud', async ({page}) => {
    await gotoHydrated(page, '');
    for (const width of [982, 997, 1024, 1060, 1099, 1100, 1280, 1440]) {
      await page.setViewportSize({width, height: 900});
      const fit = await page.locator('#home-material-search').evaluate((input: HTMLInputElement) => {
        const style = getComputedStyle(input);
        const context = document.createElement('canvas').getContext('2d')!;
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const text = context.measureText(input.placeholder).width;
        return {text: Math.ceil(text), room: Math.floor(input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))};
      });
      expect(fit.text, `${width}px: the placeholder fits the field`).toBeLessThanOrEqual(fit.room);
    }
  });

  // The things to try were a sentence the reader had to retype.
  test('the things to try under the search field are searches', async ({page}) => {
    await gotoHydrated(page, '');
    const form = page.getByRole('main').getByRole('search', {name: 'Search the site'});
    const tries = form.getByRole('link');
    await expect(tries).toHaveText(['Python', 'student offers', 'slow connection', 'Cursor']);
    await expect(tries.nth(2)).toHaveAttribute('href', /\/search\?q=slow%20connection$/);
    await tries.first().click();
    await expect(page).toHaveURL(/\/search\?q=Python$/);
    await expect(page.locator('#search-page-query')).toHaveValue('Python');
  });

  // Everything in the hero is in the server's HTML at its final size: the
  // cloud is links, its reading line is CSS, and the search-cost line's
  // height is reserved. So hydration moves nothing.
  for (const [name, viewport, touch] of [
    ['a laptop', {width: 1440, height: 900}, false],
    ['a phone', {width: 390, height: 844}, true],
  ] as const) {
    test(`the hero does not shift when the page hydrates: ${name}`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport, isMobile: touch, hasTouch: touch});
      const page = await context.newPage();
      try {
        await page.addInitScript(() => {
          const shifts: number[] = [];
          (window as unknown as {__shifts: number[]}).__shifts = shifts;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as unknown as Array<{value: number; hadRecentInput: boolean}>) {
              if (!entry.hadRecentInput) shifts.push(entry.value);
            }
          }).observe({type: 'layout-shift', buffered: true});
        });
        // What the server sent, measured before any script runs…
        const boxes = () =>
          page.evaluate(() =>
            ['main header', 'main header h1', 'main header form[role="search"]', '[data-home-explore]', '[data-home-explore] ul', '#browse-catalogue'].map((selector) => {
              const box = document.querySelector(selector)!.getBoundingClientRect();
              return [selector, Math.round(box.left), Math.round(box.top + window.scrollY), Math.round(box.width), Math.round(box.height)].join(' ');
            }),
          );
        await page.route('**/*.js', (route) => route.abort());
        await page.goto('', {waitUntil: 'domcontentloaded'});
        const server = await boxes();
        await page.unroute('**/*.js');
        // …and the same page once it has hydrated.
        await gotoHydrated(page, '');
        await page.waitForTimeout(500);
        expect(await boxes()).toEqual(server);
        const shift = await page.evaluate(() => (window as unknown as {__shifts: number[]}).__shifts.reduce((sum, value) => sum + value, 0));
        expect(shift, 'cumulative layout shift while the homepage loads and hydrates').toBeLessThan(0.01);
      } finally {
        await context.close();
      }
    });
  }

  // The two columns stand on one top edge: the title's box and the cloud's
  // label start together (the comic that stood here started 50px above the
  // title and shared neither a top nor a baseline with it).
  for (const width of [1440, 1024]) {
    test(`the hero's two columns share a top edge at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      const edges = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        return {title: box('main h1'), label: box('#home-start-words')};
      });
      expect(Math.abs(edges.title.top - edges.label.top)).toBeLessThanOrEqual(1);
      expect(edges.label.left, 'the cloud is beside the title').toBeGreaterThan(edges.title.right);
    });
  }
});

test.describe("Explore's words on the homepage", () => {
  type Word = {label: string; node: string; kind: string; weight: string};

  // The hero's cloud is the cloud /explore opens with: every word, in its
  // order, in its kind's shape and colour and at its weight, each opening
  // Explore with that word chosen. CHANGED 2026-11-11: it was the ten words
  // of weight 4 and 5 in a card under the doors.
  test('they are the cloud’s opening words: the same words, order, kinds and weights', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'explore');
    const cloud: Word[] = await page.locator('#discovery-words a[data-discovery-node]').evaluateAll((links) =>
      links.map((link) => ({
        label: link.querySelector('span')!.textContent!.trim(),
        node: link.getAttribute('data-discovery-node')!,
        kind: link.getAttribute('data-word-kind')!,
        weight: link.getAttribute('data-weight')!,
      })),
    );
    expect(cloud.length).toBeGreaterThanOrEqual(20);
    // /explore sets its words as a lens (the word file's first in the
    // middle, 2026-11-11); the homepage keeps the word file's own order.
    for (const word of cloud) expect(wordConfig.featured, `${word.label} is an opening word`).toContain(word.label);
    cloud.sort((a, b) => wordConfig.featured.indexOf(a.label) - wordConfig.featured.indexOf(b.label));
    await gotoHydrated(page, '');
    const door = page.locator('[data-home-explore]');
    const words = await door.locator('a[data-word-kind]').evaluateAll((links) =>
      links.map((link) => ({
        label: link.textContent!.trim(),
        href: link.getAttribute('href')!,
        kind: link.getAttribute('data-word-kind')!,
        weight: link.getAttribute('data-weight')!,
        size: parseFloat(getComputedStyle(link).fontSize),
        ink: getComputedStyle(link).color,
      })),
    );
    expect(words.map(({label, kind, weight}) => ({label, kind, weight}))).toEqual(cloud.map(({label, kind, weight}) => ({label, kind, weight})));
    for (const [index, word] of words.entries()) {
      expect(word.href).toMatch(new RegExp(`/explore\\?node=${encodeURIComponent(cloud[index]!.node).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}#discovery$`));
    }
    // Four sizes, on the page's scale, larger for a heavier word; a kind has
    // one ink, and no two kinds share one.
    const sizeOf = new Map(words.map((word) => [word.weight, word.size]));
    expect([...sizeOf.entries()].sort((a, b) => Number(b[0]) - Number(a[0])).map(([, size]) => size)).toEqual([24, 20, 16, 14]);
    const inks = new Map<string, Set<string>>();
    for (const word of words) inks.set(word.kind, (inks.get(word.kind) ?? new Set()).add(word.ink));
    for (const [kind, set] of inks) expect(set.size, `${kind} words are one colour`).toBe(1);
    expect(new Set([...inks.values()].map((set) => [...set][0])).size, 'each kind its own colour').toBe(inks.size);
    // The door under them names as many areas as the map draws.
    const field = door.getByRole('link', {name: /^Explore the field — \d+ areas$/});
    await expect(field).toHaveAttribute('href', /\/explore$/);
    const count = Number(await field.getAttribute('data-home-map-count'));
    await gotoHydrated(page, 'explore');
    await expect(page.locator(`#field-guides`)).toContainText(`The ${count} areas`);
  });

  test('every word opens Explore with that word chosen', async ({page}) => {
    test.setTimeout(120_000);
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, '');
    const words = await page.locator('[data-home-explore] a[data-word-kind]').evaluateAll((links) =>
      links.map((link) => ({label: link.textContent!.trim(), href: link.getAttribute('href')!})),
    );
    expect(words.length).toBeGreaterThanOrEqual(20);
    // The first by a real click, through the router…
    await page.locator('[data-home-explore]').getByRole('link', {name: words[0]!.label, exact: true}).click();
    await expect(page).toHaveURL(/\/explore\?node=[^#]+#discovery$/);
    await expect(page.locator('#discovery h2', {hasText: words[0]!.label}).first()).toBeVisible();
    // …and each of the rest by its own address, as a new tab or a reader
    // without scripts would open it.
    for (const word of words.slice(1)) {
      await page.goto(new URL(word.href, page.url()).toString());
      await expect(page.locator('#discovery [aria-current="true"]', {hasText: word.label}).first(), `${word.label} is the chosen word`).toBeVisible();
      await expect(page.locator('#discovery h2', {hasText: word.label}).first(), `${word.label} has its card`).toBeVisible();
    }
  });

  // The reading line under the cloud: what the pointed-at or focused word
  // is, in the sentence its card opens with. CSS alone, in a line whose
  // height is reserved, so nothing moves.
  test('pointing at or focusing a word says what it is, and nothing moves', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, '');
    const door = page.locator('[data-home-explore]');
    const words = generated<Array<{label: string; kind: string; what: string}>>('explore-pages', 'default', 'home-start-words.json');
    for (const word of words) expect(word.what.length, `${word.label} has a sentence`).toBeGreaterThan(20);
    const organization = words.find((word) => word.kind === 'organization')!;
    const rest = door.locator('[data-word-reading]');
    await expect(rest).toContainText('Point at a word to see what it is');
    const height = async () => Math.round((await door.boundingBox())!.height);
    const before = await height();
    for (const word of [words[0]!, organization, words.at(-1)!]) {
      const link = door.getByRole('link', {name: word.label, exact: true});
      await link.hover();
      const note = door.locator('[data-word-note]', {hasText: word.what});
      await expect(note).toBeVisible();
      await expect(note).toContainText(word.label);
      expect(await height(), `${word.label}: the hero keeps its height`).toBe(before);
      // The note stands on the resting line, which steps aside, and is not
      // cut (the next test holds every word to the line's bottom).
      const boxes = await note.evaluate((element) => {
        const own = element.getBoundingClientRect();
        const reading = element.closest('[data-home-explore]')!.querySelector('[data-word-reading]')!;
        return {
          top: own.top - reading.getBoundingClientRect().top,
          fits: element.scrollHeight <= element.clientHeight + 1,
          restHidden: getComputedStyle(reading.querySelector('[data-word-rest]')!).visibility === 'hidden',
        };
      });
      expect(Math.abs(boxes.top)).toBeLessThanOrEqual(1);
      expect(boxes.fits && boxes.restHidden).toBe(true);
      // A screen reader hears the same sentence as the link's description.
      await expect(link).toHaveAccessibleDescription(new RegExp(word.what.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    await page.mouse.move(2, 2);
    await expect(door.locator('[data-word-note]:visible')).toHaveCount(0);
    // The keyboard gets it too.
    await door.getByRole('link', {name: words[1]!.label, exact: true}).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(door.locator('[data-word-note]', {hasText: words[1]!.what})).toBeVisible();
  });

  // Every word's note fits the line reserved for it, at every width where
  // there is a line and with text at 200%: it never runs onto "Explore the
  // field" under it. ADDED 2026-11-11 (review round 1): at 768px "Find a free
  // course" ran 20px past the line onto the link, and at 1440px with text at
  // 200% a note hid the link entirely; the test above tried three words.
  for (const [width, zoom] of [[768, false], [997, false], [1100, false], [1440, false], [1440, true]] as const) {
    test(`every word's note stays inside the reading line at ${width}px${zoom ? ' with text at 200%' : ''}`, async ({page}) => {
      test.slow();
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      if (zoom) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const door = page.locator('[data-home-explore]');
      const links = door.locator('a[data-word-kind]');
      const total = await links.count();
      expect(total).toBeGreaterThanOrEqual(20);
      const outside: string[] = [];
      for (let at = 0; at < total; at += 1) {
        const link = links.nth(at);
        await link.scrollIntoViewIfNeeded();
        await link.hover();
        const fit = await link.evaluate((element) => {
          const note = element.nextElementSibling as HTMLElement;
          const line = element.closest('[data-home-explore]')!.querySelector('[data-word-reading]')!;
          const rest = line.querySelector('[data-word-rest]')!;
          const field = element.closest('[data-home-explore]')!.querySelector('a[data-home-map="explore"]')!;
          const own = note.getBoundingClientRect();
          const box = line.getBoundingClientRect();
          return {
            label: element.textContent!.trim(),
            shown: getComputedStyle(note).display !== 'none',
            top: own.top - box.top,
            below: own.bottom - box.bottom,
            cut: note.scrollHeight > note.clientHeight + 1,
            clear: field.getBoundingClientRect().top >= own.bottom - 1,
            restHidden: getComputedStyle(rest).visibility === 'hidden',
          };
        });
        if (!fit.shown || Math.abs(fit.top) > 1 || fit.below > 1 || fit.cut || !fit.clear || !fit.restHidden) {
          outside.push(JSON.stringify(fit));
        }
      }
      expect(outside, 'each note sits on the reading line, whole, and hides the resting line').toEqual([]);
    });
  }

  // One note at a time: a reader who tabs to a word and then points at
  // another sees only the pointed-at word's note (review round 2: the focused
  // word's longer note showed its last line under it).
  for (const width of [1440, 997]) {
    test(`a focused word's note steps aside while another word is pointed at, at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      const links = page.locator('[data-home-explore] a[data-word-kind]');
      // The word with the longest note: the one most likely to show past another.
      const longest = await links.evaluateAll((all) => {
        let best = 0;
        all.forEach((link, at) => {
          if (link.nextElementSibling!.textContent!.length > all[best]!.nextElementSibling!.textContent!.length) best = at;
        });
        return best;
      });
      const other = longest === 1 ? 2 : 1;
      const shown = () =>
        page.locator('[data-home-explore] [data-word-note]').evaluateAll((notes) =>
          notes.filter((note) => getComputedStyle(note).display !== 'none' && getComputedStyle(note).visibility !== 'hidden').map((note) => note.textContent!.slice(0, 40)),
        );
      // Keyboard focus (focus-visible) on the longest, by Tab from the word before it.
      await links.nth(longest - 1).focus();
      await page.keyboard.press('Tab');
      await expect(links.nth(longest)).toBeFocused();
      expect(await shown(), 'the focused word alone').toHaveLength(1);
      await links.nth(other).hover();
      const both = await shown();
      expect(both, 'only the pointed-at word').toHaveLength(1);
      expect(both[0]).toContain((await links.nth(other).textContent())!.trim());
      // The pointer leaves the cloud: the focused word's note comes back.
      await page.mouse.move(2, 2);
      const back = await shown();
      expect(back).toHaveLength(1);
      expect(back[0]).toContain((await links.nth(longest).textContent())!.trim());
    });
  }

  // A phone shows the first twelve, in about four lines, right under search,
  // with the door to the rest; nothing to point with, so no reading line.
  test('a phone shows the first twelve words under the search field', async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, '');
      const door = page.locator('[data-home-explore]');
      const shown = door.locator('a[data-word-kind]:visible');
      await expect(shown).toHaveCount(12);
      const lines = await shown.evaluateAll((links) => new Set(links.map((link) => Math.round(link.getBoundingClientRect().top))).size);
      expect(lines, 'about four lines').toBeLessThanOrEqual(5);
      for (const height of await shown.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height))) {
        expect(height).toBeGreaterThanOrEqual(44);
      }
      await expect(door.getByRole('link', {name: 'More words in Explore', exact: true})).toHaveAttribute('href', /\/explore$/);
      await expect(door.getByRole('link', {name: /^Explore the field/})).toBeHidden();
      await expect(door.locator('[data-word-reading]')).toBeHidden();
      // In the page's order: search, the words, the index, the doors, the news.
      const top = (selector: string) => page.locator(selector).first().evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
      const order = [await top('main form[role="search"]'), await top('[data-home-explore]'), await top('#browse-catalogue'), await top('#find-starting-point'), await top('#whats-new')];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(order[1], 'the words start on the first screen').toBeLessThan(844);
    } finally {
      await context.close();
    }
  });
});

test.describe("the homepage's index", () => {
  type Shelf = {key: string; group: string; items: Array<{status?: string; lifecycle?: string}>};
  type Category = {key: string; groups: Array<{key: string; label: string}>; subcategories: Shelf[]};
  const catalogue = generated<{categories: Category[]}>('materials-index', 'default', 'landscape.json');
  const COLUMN: Record<string, string> = {tools: 'tools', resources: 'learning', opportunities: 'opportunities'};
  const size = (shelves: Shelf[]) => shelves.reduce((sum, shelf) => sum + shelf.items.length, 0);
  // What can be opened today: no tombstone, no withdrawn thing (row-state.js isLive).
  const liveSize = (shelves: Shelf[]) =>
    shelves.reduce((sum, shelf) => sum + shelf.items.filter((item) => item.status !== 'retired' && item.lifecycle !== 'retired').length, 0);

  // Counted here from the Landscape's own module, the way the Landscape
  // counts its contents, not read from the homepage's: a pillar is all its
  // rows, a group the rows of its shelves. Each number is the one the page it
  // opens prints: a group row opens the Landscape; the Learning heading opens
  // /learning, which counts only what can be opened today (CHANGED 2026-11-11,
  // review round 1: the heading printed the Landscape's 1,991 on a link to a
  // page that prints 1,987).
  test('each column prints the Landscape’s own counts, group by group, in the manifest’s order', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, '');
    const index = page.locator('[data-home-index]');
    await expect(index.locator('a[data-home-map]')).toHaveCount(4);
    for (const category of catalogue.categories) {
      const column = index.locator(`[data-column="${COLUMN[category.key]}"]`);
      const head = column.locator('a[data-home-map]');
      const heading = category.key === 'resources' ? liveSize(category.subcategories) : size(category.subcategories);
      await expect(head).toHaveAttribute('data-home-map-count', String(heading));
      await expect(head).toContainText(heading.toLocaleString('en-US'));
      const rows = await column.locator('a[data-home-group]').evaluateAll((links) =>
        links.map((link) => ({
          key: link.getAttribute('data-home-group'),
          count: Number(link.getAttribute('data-home-group-count')),
          text: link.textContent!.replace(/\s+/g, ' ').trim(),
          href: link.getAttribute('href'),
        })),
      );
      expect(rows.map(({key, count}) => ({key, count}))).toEqual(
        category.groups.map((group) => ({key: group.key, count: size(category.subcategories.filter((shelf) => shelf.group === group.key))})),
      );
      for (const [at, row] of rows.entries()) {
        expect(row.text).toBe(`${category.groups[at]!.label} ${row.count.toLocaleString('en-US')}`);
        expect(row.href).toMatch(new RegExp(`/landscape\\?pillar=${category.key}&group=${row.key}#${category.key}-${row.key}$`));
      }
      expect(rows.reduce((sum, row) => sum + row.count, 0), `${category.key}: the groups add up to the pillar on the Landscape`).toBe(size(category.subcategories));
    }
    const printed = Object.fromEntries(
      await index.locator('a[data-home-map]').evaluateAll((links) => links.map((link) => [link.getAttribute('data-home-map'), link.getAttribute('data-home-map-count')])),
    );
    const total = await page.locator('a[data-home-map="landscape"]').getAttribute('data-home-map-count');
    expect(Number(total)).toBe(size(catalogue.categories.flatMap((category) => category.subcategories)));
    // The Landscape prints each pillar's rows over its own contents: the
    // Tools and Opportunities headings, and the sum of every column's groups.
    await gotoHydrated(page, 'landscape');
    for (const category of catalogue.categories) {
      const mapCount = await page.locator(`nav[aria-label="Map sections"] a[data-pillar="${category.key}"]`).innerText();
      expect(mapCount.replace(/\D/g, ''), `the Landscape's ${category.key} count`).toBe(String(size(category.subcategories)));
      if (category.key !== 'resources') expect(printed[COLUMN[category.key]!], `the ${category.key} heading`).toBe(String(size(category.subcategories)));
    }
    // And /learning prints the Learning heading's number.
    await gotoHydrated(page, 'learning');
    await expect(page.locator('main [class*="summary_"]').first()).toContainText(`${Number(printed.learning).toLocaleString('en-US')} things to learn from`);
  });

  test('a group row opens the Landscape showing exactly that many', async ({page}) => {
    test.slow();
    await page.setViewportSize({width: 1440, height: 900});
    for (const category of catalogue.categories) {
      await gotoHydrated(page, '');
      const row = page.locator(`[data-home-index] [data-column="${COLUMN[category.key]}"] a[data-home-group]`).first();
      const count = Number(await row.getAttribute('data-home-group-count')).toLocaleString('en-US');
      await row.click();
      await expect(page).toHaveURL(new RegExp(`/landscape\\?pillar=${category.key}&group=${category.groups[0]!.key}`));
      // The Landscape reads its address once it has mounted; it is the heaviest page on the site.
      // CHANGED 2026-11-12: since the atlas round the status line counts what
      // is drawn against the whole catalogue ("200 of 4,083 shown"); the
      // promise is unchanged: exactly the row's number is shown.
      await expect(page.locator('main [role="status"]').first()).toHaveText(new RegExp(`^${count} of [\\d,]+ shown`), {timeout: 20_000});
    }
  });

  test('the People column prints /people’s count and its purposes', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, '');
    const column = page.locator('[data-home-index] [data-column="people"]');
    const people = Number(await column.locator('a[data-home-map="people"]').getAttribute('data-home-map-count'));
    const purposes = await column.locator('a[data-home-group]').evaluateAll((links) =>
      links.map((link) => ({href: link.getAttribute('href')!, count: Number(link.getAttribute('data-home-group-count'))})),
    );
    expect(purposes.length).toBeGreaterThanOrEqual(3);
    expect(purposes.reduce((sum, purpose) => sum + purpose.count, 0), 'everyone has one purpose').toBe(people);
    await page.goto(new URL(purposes[1]!.href, page.url()).toString());
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached'});
    await expect(page.locator('main [class*="summary_"]').first()).toContainText(`${people.toLocaleString('en-US')} people`);
    // CHANGED 2026-11-12: since the People round the list's own header says
    // how many a chosen purpose holds ("511 people"; it read "511 of 1,130").
    // (A phone's bar carries the same count, hidden on a laptop.)
    await expect(page.locator(`:text-is("${purposes[1]!.count.toLocaleString('en-US')} people"):visible`).first()).toBeVisible();
  });

  // Real things: each pillar's Featured entries by their logos, people by
  // their faces — each a link to its entry, named by it.
  test('each column shows up to eight Featured logos or faces, each a named link to its entry', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, '');
    const index = page.locator('[data-home-index]');
    await index.scrollIntoViewIfNeeded();
    const featured = new Set(
      (catalogue.categories as unknown as Array<{subcategories: Array<{items: Array<{name: string; landmark?: string; logo?: string}>}>}>).flatMap((category) =>
        category.subcategories.flatMap((shelf) => shelf.items.filter((item) => item.landmark && item.logo).map((item) => item.name)),
      ),
    );
    for (const column of ['tools', 'learning', 'opportunities']) {
      const marks = index.locator(`[data-column="${column}"] a[data-home-featured]`);
      const names = await marks.evaluateAll((links) => links.map((link) => link.getAttribute('aria-label')!));
      expect(names.length, `${column}: up to eight`).toBeGreaterThanOrEqual(3);
      expect(names.length).toBeLessThanOrEqual(8);
      expect(new Set(names).size, 'no entry twice').toBe(names.length);
      for (const name of names) expect(featured.has(name), `${name} is a Featured row with a logo`).toBe(true);
      const logos = await marks.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('src')));
      expect(new Set(logos).size, `${column}: no logo twice`).toBe(logos.length);
      for (const href of await marks.evaluateAll((links) => links.map((link) => link.getAttribute('href')!))) {
        expect(href).toMatch(/\/(docs\/(tools|learn|opportunities)\/|landscape\?q=)/);
      }
    }
    // Every logo that is drawn has loaded, on a plate that stays light.
    await expect
      .poll(() => index.locator('a[data-home-featured] img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    const faces = index.locator('[data-column="people"] a[data-home-face]');
    expect(await faces.count()).toBeGreaterThanOrEqual(4);
    expect(await faces.count()).toBeLessThanOrEqual(8);
    const first = faces.first();
    const name = (await first.getAttribute('aria-label'))!;
    await first.click();
    await expect(page).toHaveURL(/\/people#person-[a-z0-9-]+$/);
    await expect(page.locator(`[id="${new URL(page.url()).hash.slice(1)}"]`)).toContainText(name);
  });

  // Two signals, kept apart (BRIEF §2.6): the logos are Featured, the faces
  // are suggested starting points, each said in words where the images are
  // and each linked to its own section of the method page (review round 2:
  // one note called every image Featured).
  test('the note under the index names the logos Featured and the faces suggested starting points', async ({page}) => {
    await gotoHydrated(page, '');
    const note = page.locator('[data-home-signals]');
    await expect(note).toBeVisible();
    await expect(note).toHaveText(/^Logos are Featured entries, .*Faces are suggested starting points/);
    await expect(note.getByRole('link', {name: 'Featured entries', exact: true})).toHaveAttribute('href', /\/docs\/start-here\/how-we-verify#larger-tiles-our-picks$/);
    await expect(note.getByRole('link', {name: 'suggested starting points', exact: true})).toHaveAttribute('href', /\/docs\/start-here\/how-we-verify#how-people-are-chosen$/);
    // Nothing on the page calls the faces Featured.
    await expect(page.locator('main')).not.toContainText(/faces are Featured|Featured (people|faces)/i);
  });

  // Side by side, the columns' logos stand on one edge and their first group
  // rows on another, even where a heading wraps (review round 2: at 1100-1160px
  // "People & communities" put its counter on a second line and its faces
  // 11px under the other columns' logos). The counter never stands alone.
  test('the columns’ logos and first rows stand on shared edges, and a counter stays with its name', async ({page}) => {
    for (const width of [1024, 1100, 1140, 1160, 1200, 1440]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      const edges = await page.locator('[data-home-index]').evaluate((box) => {
        const rows = new Map<number, {marks: Set<number>; first: Set<number>}>();
        const alone: string[] = [];
        for (const cell of box.querySelectorAll<HTMLElement>('[data-column]')) {
          const top = Math.round(cell.getBoundingClientRect().top);
          const row = rows.get(top) ?? {marks: new Set(), first: new Set()};
          row.marks.add(Math.round(cell.querySelector('ul')!.getBoundingClientRect().top));
          row.first.add(Math.round(cell.querySelector('[data-home-group]')!.getBoundingClientRect().top));
          rows.set(top, row);
          const head = cell.querySelector('h3 a')!;
          const counter = head.querySelector('[class*="counter"]')!.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(head.querySelector('[class*="keep"]')!.firstChild!);
          const word = [...range.getClientRects()].at(-1)!;
          if (Math.abs(word.top + word.height / 2 - (counter.top + counter.height / 2)) > 4) alone.push(cell.dataset.column!);
        }
        return {rows: [...rows.values()].map((row) => [row.marks.size, row.first.size]), alone};
      });
      for (const [marks, first] of edges.rows) {
        expect(marks, `${width}px: the logos stand on one edge`).toBe(1);
        expect(first, `${width}px: the first rows stand on one edge`).toBe(1);
      }
      expect(edges.alone, `${width}px: each counter on its name’s last line`).toEqual([]);
    }
  });

  // One box, four columns divided by hairlines; two by two below 1100px and
  // rows on a phone. The four feet stand on one line.
  test('it is one box: four columns on a laptop, two by two on a tablet, rows on a phone', async ({page}) => {
    for (const [width, columns] of [[1440, 4], [1024, 2], [390, 1]] as const) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      const layout = await page.locator('[data-home-index]').evaluate((box) => {
        const cells = [...box.querySelectorAll<HTMLElement>('[data-column]')];
        const rect = box.getBoundingClientRect();
        return {
          lefts: new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().left))).size,
          inside: cells.every((cell) => cell.getBoundingClientRect().right <= rect.right + 1),
          border: getComputedStyle(box).borderTopWidth,
          shadow: getComputedStyle(box).boxShadow,
          feet: new Set(cells.map((cell) => Math.round(cell.querySelector('ul:last-of-type')!.getBoundingClientRect().bottom))).size,
        };
      });
      expect(layout.lefts, `${width}px`).toBe(columns);
      expect(layout.inside).toBe(true);
      expect(layout.border).toBe('1px');
      expect(layout.shadow, 'a ruled index, not a card').toBe('none');
      if (columns === 4) expect(layout.feet, 'the four feet stand on one line').toBe(1);
    }
  });
});

// One type scale for the page, the site's roles (DESIGN §5): 13 meta, 14
// small, 16 body, 18 lead (the sentence under the title, from 36.5rem; body
// size on a phone), 20 subsection, 24 section and a 40px title that steps
// down to 28 on a phone; two weights. It had ten sizes in <main>, three of
// them (16 / 16.8 / 17) for one level. CHANGED 2026-11-12 (ledger pass): the
// sentence under the title was a page-own 20px; it takes the lead role.
test.describe('the homepage has one type scale', () => {
  for (const [width, scale] of [[1440, [13, 14, 16, 18, 20, 24, 40]], [390, [13, 14, 16, 20, 24, 28]]] as const) {
    test(`every piece of text is on it at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      const found = await page.evaluate(() => {
        const sizes = new Map<string, string>();
        const marks: string[] = [];
        const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent!.trim()) continue;
          const style = getComputedStyle(node.parentElement!);
          sizes.set(`${Math.round(parseFloat(style.fontSize) * 100) / 100} ${style.fontWeight}`, node.textContent!.trim().slice(0, 30));
        }
        // Text drawn by CSS (the stages' numbers) is text too.
        for (const element of document.querySelectorAll('main ol[aria-label="The five stages"] > li')) {
          marks.push(getComputedStyle(element, '::before').fontSize);
        }
        return {sizes: [...sizes.entries()], marks};
      });
      for (const [key, sample] of found.sizes) {
        const [size, weight] = key.split(' ').map(Number);
        expect(scale as readonly number[], `"${sample}" is ${size}px`).toContain(size);
        expect([400, 600], `"${sample}" is weight ${weight}`).toContain(weight);
      }
      expect(new Set(found.marks)).toEqual(new Set(['13px']));
      expect(new Set(found.sizes.map(([key]) => Number(key.split(' ')[0]))).size, 'and the page uses the whole scale').toBeGreaterThanOrEqual(5);
    });
  }
});

// No horizontal scroll at the narrowest phone, or with text at 200% (the
// root size doubled, as a reader's own setting does), anywhere on the page;
// and no word split across two lines to get there. CHANGED 2026-11-11
// (review round 1): the overflow check alone passed while the stage names
// and the index's group names broke mid-word ("Chang/e and preser/ve",
// "Communitie/s") at 1440px with text at 200%, because the body's
// `overflow-wrap: break-word` hid the overflow inside the word.
test.describe('the homepage reflows', () => {
  for (const [name, width, zoom] of [
    ['at 320px', 320, false],
    ['at 1024px', 1024, false],
    ['at 320px with text at 200%', 320, true],
    ['at 390px with text at 200%', 390, true],
    ['at 1280px with text at 200%', 1280, true],
    ['at 1440px with text at 200%', 1440, true],
  ] as const) {
    test(`no horizontal overflow and no broken word ${name}`, async ({page}) => {
      await page.setViewportSize({width, height: 800});
      await gotoHydrated(page, '');
      if (zoom) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      // The fold on a phone holds four doors: open it, so every door is measured.
      const fold = page.locator('[data-starting-point] button[aria-expanded="false"]');
      if (await fold.count()) await fold.click();
      // Nothing in main reaches past the page's edge. Text hidden for the eye
      // on purpose (a clipped, absolutely placed box that a screen reader
      // still reads) is not on the page's surface.
      const wide = await page.evaluate(() => {
        const edge = document.documentElement.clientWidth;
        const clipped = (element: Element) => {
          for (let node: Element | null = element; node && node.tagName !== 'MAIN'; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (style.position === 'absolute' && (style.overflow === 'hidden' || style.clipPath !== 'none')) return true;
          }
          return false;
        };
        return [...document.querySelectorAll<HTMLElement>('main *')]
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return box.width > 0 && (box.right > edge + 1 || box.left < -1) && !clipped(element);
          })
          .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)} ${Math.round(element.getBoundingClientRect().right)}`)
          .slice(0, 5);
      });
      expect(wide, 'nothing in main reaches past the page').toEqual([]);
      // No word of Latin script is drawn on two lines. Breaks at a hyphen or
      // inside CJK text are line breaks the script allows, so a "word" here
      // is a run of Latin letters and digits.
      const broken = await page.evaluate(() => {
        const found: string[] = [];
        const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement!;
          if (!parent.getClientRects().length || getComputedStyle(parent).visibility === 'hidden') continue;
          for (const match of node.textContent!.matchAll(/[A-Za-z0-9]{2,}/g)) {
            const range = document.createRange();
            range.setStart(node, match.index!);
            range.setEnd(node, match.index! + match[0].length);
            const lines = new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top)));
            if (lines.size > 1) found.push(`${match[0]} (in "${node.textContent!.trim().slice(0, 40)}")`);
          }
        }
        return found.slice(0, 8);
      });
      expect(broken, 'no word is split across two lines').toEqual([]);
      // A door's arrow stands on the line of its last word, never alone at a
      // column's edge (review round 1: "All 335 added in the 30 days to 1 /
      // Nov 2026" left its arrow 40px off to the right).
      const strays = await page.evaluate(() =>
        // The doors that end in an arrow after their words (TrailingArrow);
        // a row's arrow at the row's far edge is a different, aligned mark.
        [...document.querySelectorAll<SVGElement>('main a span[style*="nowrap"] > svg')]
          .filter((arrow) => arrow.getBoundingClientRect().width > 0)
          .filter((arrow) => {
            const link = arrow.closest('a')!;
            const text: DOMRect[] = [];
            const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              const range = document.createRange();
              range.selectNodeContents(node);
              text.push(...[...range.getClientRects()].filter((rect) => rect.width > 1));
            }
            // The last run of words: on the lowest line, the rightmost.
            const last = text.reduce((low, rect) => (rect.bottom > low.bottom + 1 || (Math.abs(rect.bottom - low.bottom) <= 1 && rect.right > low.right) ? rect : low), text[0]!);
            const mark = arrow.getBoundingClientRect();
            const middle = mark.top + mark.height / 2;
            return middle < last.top - 2 || middle > last.bottom + 2 || mark.left - last.right > 24;
          })
          .map((arrow) => arrow.closest('a')!.textContent!.trim().slice(0, 40)),
      );
      expect(strays, 'every arrow sits after its last word').toEqual([]);
      // And the page does not scroll sideways (polled: at 200% the navbar
      // takes a moment to reflow into its two rows).
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), {timeout: 10_000})
        .toBeLessThanOrEqual(0);
    });
  }
});

// On a phone the questions a newcomer has first are a list, one link to a
// row, each on its own line and at least 44px tall to a finger (review round
// 2: as a run of text, two of the five broke inside themselves and the row
// read as seven fragments). From 600px they are one run that breaks only
// between links.
test.describe("the homepage's 'Before you start' questions", () => {
  for (const [width, touch] of [[320, true], [360, true], [390, true], [768, false], [1440, false]] as const) {
    test(`no question is split across two lines at ${width}px`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width, height: 900}, isMobile: touch, hasTouch: touch});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, '');
        const links = await page.locator('[aria-labelledby="home-primers"] a').evaluateAll((all) =>
          all.map((link) => {
            const range = document.createRange();
            range.selectNodeContents(link);
            const lines = new Set([...range.getClientRects()].filter((rect) => rect.width > 1).map((rect) => Math.round(rect.top)));
            const box = link.getBoundingClientRect();
            return {text: link.textContent!.trim(), lines: lines.size, top: Math.round(box.top), left: Math.round(box.left), height: box.height};
          }),
        );
        expect(links).toHaveLength(5);
        for (const link of links) expect(link.lines, `"${link.text}" on one line`).toBe(1);
        if (width < 600) {
          expect(new Set(links.map((link) => link.left)).size, 'one column').toBe(1);
          expect(new Set(links.map((link) => link.top)).size, 'one to a row').toBe(5);
          for (const link of links) expect(link.height, `"${link.text}" is a 44px target`).toBeGreaterThanOrEqual(44);
        }
      } finally {
        await context.close();
      }
    });
  }
});

// A recent addition's cost stays on the line of its shelf's last word: the
// dot never stands alone on a line (review round 2: "● Free" fell under
// "Learning › Lectures & assignments from real classes").
test.describe("What's new: a recent addition's cost", () => {
  for (const width of [1440, 1024, 390, 320]) {
    test(`stays with its shelf at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, '');
      const rows = page.locator('[data-hub-pulse-latest] a[data-home-added]');
      expect(await rows.count()).toBeGreaterThanOrEqual(1);
      const lonely = await rows.evaluateAll((all) =>
        all
          .filter((row) => {
            const meta = row.lastElementChild!;
            const cost = meta.querySelector('[class*="addedCost"]')!.getBoundingClientRect();
            const range = document.createRange();
            range.setStart(meta, 0);
            range.setEndBefore(meta.querySelector('[class*="addedCost"]')!);
            const text = [...range.getClientRects()].filter((rect) => rect.width > 1);
            const last = text.reduce((low, rect) => (rect.bottom > low.bottom + 1 ? rect : low), text[0]!);
            return Math.abs(last.top + last.height / 2 - (cost.top + cost.height / 2)) > 4;
          })
          .map((row) => row.textContent!.trim().slice(0, 50)),
      );
      expect(lonely, 'each cost on its shelf’s last line').toEqual([]);
    });
  }
});

// The footer states the policy under every page; the homepage's maps line
// says what the larger tiles are and no longer repeats it (critique fix 6).
// CHANGED 2026-10-31 (terms round): "…listed or featured" (it said
// "picked"), the site's one word for an editorial highlight.
test('the homepage says "Nobody can pay to be listed or featured" once', async ({page}) => {
  await gotoHydrated(page, '');
  await expect(page.getByText(/Nobody can pay to be listed or featured/)).toHaveCount(1);
  await expect(page.locator('footer').getByText(/Nobody can pay to be listed or featured/)).toBeVisible();
  await expect(page.getByText(/Nobody can pay to be listed or picked/)).toHaveCount(0);
});

test('the homepage and Explore name the same situations the same way', async ({page}) => {
  await gotoHydrated(page, '');
  const defaultDoor = (await page.locator('[data-home-default] h3').innerText()).trim();
  const developer = (await page.locator('a[data-scene="working-developer"] [class*="sceneLabel"]').innerText()).trim();
  await gotoHydrated(page, 'explore');
  await expect(page.locator('h3#never-coded')).toHaveText(defaultDoor);
  await expect(page.locator('h3#new-to-ai')).toHaveText(developer);
});

test.describe('the 404 and the search page in the site frame', () => {
  // CHANGED 2026-11-11: the places under the search field are the header's
  // seven (DESIGN §1.1), where there were four maps.
  const PLACES: Array<[string, RegExp]> = [
    ['Start here', /\/docs\/start-here\/paths\/the-full-path$/],
    ['Tools', /\/docs\/tools$/],
    ['Learn', /\/learning$/],
    ['People', /\/people$/],
    ['Opportunities', /\/opportunity-navigator$/],
    ['Explore', /\/explore$/],
    ['Landscape', /\/landscape$/],
  ];
  for (const [width, max] of [[1440, 36], [390, 31]] as const) {
    test(`the 404 has the page title size, a search field and the header's seven places at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      await page.goto('no-such-page-here');
      const h1 = page.getByRole('heading', {level: 1});
      await expect(h1).toHaveText(/can.t find that page/);
      expect(parseFloat(await h1.evaluate((element) => getComputedStyle(element).fontSize))).toBeLessThanOrEqual(max);
      const form = page.getByRole('search', {name: 'Search the site'});
      await expect(form).toHaveAttribute('action', /\/search$/);
      await expect(form.locator('input[name="q"]')).toBeVisible();
      const places = page.locator('main ul').filter({has: page.getByRole('link', {name: 'Start here', exact: true})}).getByRole('link');
      await expect(places).toHaveText(PLACES.map(([label]) => label));
      for (const [at, [, href]] of PLACES.entries()) await expect(places.nth(at)).toHaveAttribute('href', href);
      for (const row of await places.locator('xpath=..').all()) expect(((await row.innerText()).split('\n').pop() ?? '').length, 'each place says what is there').toBeGreaterThan(20);
      await expect(page.getByRole('main').getByRole('link', {name: /^Get help/})).toHaveAttribute('href', /\/docs\/help$/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  // The reader who mistyped an address usually knows the word they wanted:
  // it is already in the field (it was empty), and a field they have typed
  // in keeps their words.
  test('the 404’s search field holds the words of the address that was not found', async ({page, browser, baseURL}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, 'tools-for/claude-code_setup');
    const field = page.getByRole('search', {name: 'Search the site'}).getByRole('searchbox');
    // The address's last part, without an address's punctuation.
    await expect(field).toHaveValue('claude code setup');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=claude\+code\+setup$/);
    await expect(page.locator('#search-page-query')).toHaveValue('claude code setup');
    // A page's file extension is not one of the words; a version number is.
    // (Not ".html" here: the local `docusaurus serve` answers any .html
    // address with a 301 that drops the base path, before the 404 is reached.)
    for (const [route, words] of [
      ['docs/tools/cursor-ai_guide.md', 'cursor ai guide'],
      ['docs/tools/claude-cod.aspx', 'claude cod'],
      ['guides/old-page.php', 'old page'],
      ['models/gpt-4.5', 'gpt 4 5'],
    ] as const) {
      await gotoHydrated(page, route);
      await expect(page.getByRole('search', {name: 'Search the site'}).getByRole('searchbox'), route).toHaveValue(words);
    }
    // Without JavaScript the field is simply empty, and still works.
    const context = await browser.newContext({javaScriptEnabled: false, baseURL});
    const plain = await context.newPage();
    await plain.goto('no-such-page-here');
    await expect(plain.getByRole('search', {name: 'Search the site'}).getByRole('searchbox')).toHaveValue('');
    await context.close();
  });

  // The comic stood at the page's far edge, about 270px of white from the
  // text it illustrates, and then beside the text column. CHANGED 2026-11-28:
  // no comic (its drawing did not fit a missing page; review ux-7), and the
  // ways back in keep the reading width they had beside it.
  test('the 404’s ways back in keep a reading width', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('no-such-page-here');
    await expect(page.locator('main figure')).toHaveCount(0);
    const width = await page.locator('main form[role="search"]').evaluate((form) => form.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(400);
    expect(width).toBeLessThanOrEqual(720);
  });

  test('the search page carries the site name in its title', async ({page}) => {
    await gotoHydrated(page, 'search?q=cursor');
    await expect(page).toHaveTitle('Search results for "cursor" | AI Coding for All');
  });
});

test.describe('dark', () => {
  test.use({colorScheme: 'dark'});

  // The home comic was the brightest object on the dark page (SITE-REVIEW 24):
  // the framed comics are drawn in light line on the dark card.
  test('the home comic is drawn light on dark', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, '');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('main .hub-comic-frame img')).toHaveCSS('filter', 'invert(0.88) hue-rotate(180deg)');
  });
});

// Round 3 (P15): a phone shows one "‹ Parent" crumb (src/theme/DocBreadcrumbs),
// in words and 44px tall. Since 2026-11-11 every docs page that draws a trail
// has its subject above it, so the parent is never a lone house icon: a
// section's category page reads "‹ Tools" (it was "‹ Home" on /docs/tools,
// which now opens with the Tools tab row instead of a trail).
test.describe('the phone breadcrumb', () => {
  for (const [route, words] of [
    ['docs/tools/chat-assistants', 'Tools'],
    ['docs/start-here/how-we-verify', 'Start here'],
    ['docs/tools/editors/github-copilot', null],
  ] as const) {
    test(`/${route} opens with "‹ ${words ?? 'its parent'}" in words`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, route);
        const crumbs = page.locator('nav[aria-label="Breadcrumbs"] .breadcrumbs__link:visible');
        await expect(crumbs).toHaveCount(1);
        const text = (await crumbs.first().innerText()).trim();
        expect(text.length, 'the crumb is words, not an icon alone').toBeGreaterThan(0);
        if (words) expect(text).toBe(words);
        await expect(crumbs.first().locator('svg')).toHaveCount(0);
        expect((await crumbs.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
      } finally {
        await context.close();
      }
    });
  }

  test('a laptop keeps the house icon and the whole trail', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, 'docs/tools/editors/github-copilot');
    const items = page.locator('nav[aria-label="Breadcrumbs"] .breadcrumbs__item');
    await expect(items.first().getByRole('link', {name: 'Home page'})).toBeVisible();
    await expect(items.first().locator('svg')).toBeVisible();
    await expect(items).toHaveText(['', 'Tools', 'Editors & IDE assistants', 'GitHub Copilot']);
  });
});
