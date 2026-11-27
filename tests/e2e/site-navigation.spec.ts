import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {FOOTER_COLUMNS, SHORTCUTS, SUBJECTS} from '../../src/data/siteNav';

/**
 * Navigation by subject (2026-11-11, whole-site round, DESIGN §1).
 *
 * The bar named page types (Maps, Guides, Finders & dates) behind one
 * "Browse" panel that was lit on two thirds of the site. It now names what a
 * visitor came for — Start here, Tools, Learn, People, Opportunities,
 * Explore, Landscape — and every surface that navigates reads one file,
 * src/data/siteNav.ts: the header, the phone drawer, the footer, the tab row
 * above a subject's pages and the first crumb on a docs page. The labels a
 * reader sees are pinned here in words; the rest is read from that file, so a
 * surface that drifts from it fails.
 *
 * Here: the header, the drawer, the footer, and that every label leads to a
 * page. The tab row and the breadcrumb are in pillar-nav.spec.ts; the short
 * addresses in short-addresses.spec.ts.
 */

const BASE = '/ai-coding-for-all';
const HEADER = ['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore', 'Landscape'];
const REPOSITORY = 'https://github.com/yueyueL/ai-coding-for-all';
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const endsWith = (to: string) => new RegExp(`${escape(BASE + to)}$`);

test.describe('the header', () => {
  test('seven plain links, each to its front door, and no menu to open', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, '');
    const links = page.locator('.navbar__inner .navbar__items:not(.navbar__items--right) .navbar__link');
    await expect(links).toHaveText(HEADER);
    expect(SUBJECTS.map((subject) => subject.label)).toEqual(HEADER);
    for (const subject of SUBJECTS) {
      await expect(links.filter({hasText: new RegExp(`^${subject.label}$`)})).toHaveAttribute('href', endsWith(subject.to));
    }
    await expect(page.locator('.navbar__inner .dropdown'), 'Browse and its panel are gone').toHaveCount(0);
    await expect(page.locator('.navbar__inner').getByRole('button', {name: 'Browse'})).toHaveCount(0);
  });

  // The source code where a reader looks for it (2026-11-20): GitHub's mark
  // at the bar's right end, beside the theme toggle, named for a screen
  // reader and on hover. A phone's bar keeps its right end for Search; the
  // drawer names the repository in a row of its own (mobile-navigation).
  test('the source code: GitHub\'s mark at the right end, beside the theme toggle', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, '');
    const repo = page.locator('.navbar__inner .navbar__items--right').getByRole('link', {name: 'Source code on GitHub', exact: true});
    await expect(repo).toHaveAttribute('href', REPOSITORY);
    await expect(repo).toHaveAttribute('title', 'Source code on GitHub');
    await expect(repo).toBeVisible();
    const toggle = page.locator('.navbar [class*="colorModeToggle"]');
    const [mark, mode] = await Promise.all([repo.boundingBox(), toggle.boundingBox()]);
    expect(mark!.width).toBeGreaterThanOrEqual(44);
    expect(mark!.height).toBeGreaterThanOrEqual(44);
    expect(mark!.x + mark!.width, 'it stands before the theme toggle').toBeLessThanOrEqual(mode!.x + 1);
    expect(Math.abs(mark!.y + mark!.height / 2 - (mode!.y + mode!.height / 2)), 'on the toggle\'s line').toBeLessThanOrEqual(1);
    await page.setViewportSize({width: 390, height: 844});
    await expect(repo).toBeHidden();
  });

  // Every page in a subject says so in the bar: exactly one lit item. Three
  // or more routes per subject, front doors and pages deep under them, and
  // the two docs shelves that sit under People, not under their folder.
  const LIT: Array<[string, string]> = [
    ['docs/start-here/paths/the-full-path', 'Start here'],
    ['docs/start-here/glossary', 'Start here'],
    ['docs/start-here/how-we-verify', 'Start here'],
    ['docs/tutorials/first-steps/your-first-conversation-with-an-ai', 'Start here'],
    ['docs/skills', 'Start here'],
    ['docs/handbook', 'Start here'],
    ['docs/help', 'Start here'],
    ['docs/tools', 'Tools'],
    ['docs/tools/chat-assistants', 'Tools'],
    ['docs/tools/editors/cursor', 'Tools'],
    ['learning', 'Learn'],
    ['language-navigator', 'Learn'],
    ['docs/learn', 'Learn'],
    ['docs/learn/courses', 'Learn'],
    ['docs/learn/collections', 'Learn'],
    ['people', 'People'],
    ['docs/opportunities/communities', 'People'],
    ['docs/learn/forums-qa', 'People'],
    ['opportunity-navigator', 'Opportunities'],
    ['opportunity-navigator/for/students', 'Opportunities'],
    ['closing-soon', 'Opportunities'],
    ['docs/opportunities', 'Opportunities'],
    ['docs/opportunities/model-apis/groq', 'Opportunities'],
    ['explore', 'Explore'],
    ['explore/ai-agents', 'Explore'],
    ['made-by/github', 'Explore'],
    ['new', 'Explore'],
    ['materials', 'Explore'],
    ['landscape', 'Landscape'],
    ['landscape?pillar=tools', 'Landscape'],
  ];

  test(`exactly one item is lit on each of ${LIT.length} pages across the seven subjects`, async ({page}) => {
    test.setTimeout(240_000);
    await page.setViewportSize({width: 1280, height: 900});
    for (const [route, item] of LIT) {
      await gotoHydrated(page, route);
      await expect(page.locator('.navbar__inner .navbar__link--active'), `/${route}`).toHaveText([item]);
      await expect(page.locator('.navbar__inner [aria-current="page"].navbar__link'), `/${route}: one current item`).toHaveCount(1);
    }
  });

  // Pages in no subject light nothing: the homepage, search, and a page that
  // does not exist, even when its address starts like a subject's
  // (/docs/tools/editors/cursr; 2026-10-27 critique, fix 4).
  const UNLIT = [
    '',
    'search?q=cursor',
    'no-such-page-here',
    'docs/tools/editors/cursr',
    'docs/tutorials/no-such-lesson',
    'docs/start-here/paths/no-such-path',
    'made-by/no-such-maker',
  ];

  test('nothing is lit on the homepage, on search, or on a page that does not exist', async ({page}) => {
    test.setTimeout(120_000);
    await page.setViewportSize({width: 1280, height: 900});
    for (const route of UNLIT) {
      await gotoHydrated(page, route);
      await expect(page.locator('.navbar__inner .navbar__link--active'), `/${route}`).toHaveCount(0);
    }
  });

  // From 997px to 1259px the field rests as the phone's icon button, so the
  // seven links and the bar's right end share one row at ordinary text; with
  // focus it opens over the bar's end and moves nothing.
  test('on a narrow laptop the search rests as an icon button and opens in place', async ({page}) => {
    for (const width of [997, 1100, 1199, 1259]) {
      await page.setViewportSize({width, height: 800});
      await gotoHydrated(page, 'docs/tools');
      const measure = () => page.evaluate(() => {
        const nav = document.querySelector('nav.navbar')!;
        const input = nav.querySelector('input.navbar__search-input')!.getBoundingClientRect();
        const toggle = nav.querySelector('[class*="colorModeToggle"]')!.getBoundingClientRect();
        const last = [...nav.querySelectorAll('.navbar__inner .navbar__link')].at(-1)!.getBoundingClientRect();
        return {
          bar: Math.round(nav.getBoundingClientRect().height),
          input: {left: input.left, right: input.right, width: input.width, height: input.height},
          toggle: toggle.left,
          last: last.right,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      const rest = await measure();
      expect(rest.bar, `${width}px: one row`).toBeLessThanOrEqual(62);
      expect(rest.input.width, `${width}px: the field rests as an icon button`).toBeLessThanOrEqual(48);
      expect(rest.input.height).toBeGreaterThanOrEqual(44);
      expect(rest.last, `${width}px: the links end before the right group`).toBeLessThanOrEqual(rest.toggle);
      await page.locator('input.navbar__search-input').focus();
      await expect.poll(async () => (await measure()).input.width, {message: `${width}px: focus opens the field`}).toBeGreaterThanOrEqual(200);
      const open = await measure();
      expect(open.bar, `${width}px: the bar does not grow`).toBe(rest.bar);
      expect(Math.abs(open.input.right - rest.input.right), `${width}px: it opens leftwards from where it stood`).toBeLessThanOrEqual(1);
      expect(Math.abs(open.toggle - rest.toggle), `${width}px: nothing beside it moves`).toBeLessThanOrEqual(1);
      expect(open.overflow).toBeLessThanOrEqual(0);
      await page.keyboard.type('cursor');
      await expect(page.locator('input.navbar__search-input')).toHaveValue('cursor');
    }
    await page.setViewportSize({width: 1280, height: 800});
    await gotoHydrated(page, 'docs/tools');
    const wide = await page.locator('input.navbar__search-input').evaluate((input) => input.getBoundingClientRect().width);
    expect(wide, 'from 1260px the field is a field').toBeGreaterThanOrEqual(180);
  });
});

test.describe('the phone drawer', () => {
  async function openDrawer(page: Page) {
    await page.getByRole('button', {name: 'Toggle navigation bar'}).tap();
    const drawer = page.getByRole('dialog', {name: 'Site navigation'});
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('button', {name: 'Close navigation bar'})).toBeFocused();
    return drawer;
  }

  for (const [width, height] of [[390, 783], [360, 740], [320, 783]] as const) {
    test(`fits a ${width}x${height} sheet without scrolling: Start here, six subjects, six shortcuts`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width, height}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
      const page = await context.newPage();
      try {
        for (const route of ['', 'learning']) {
          await gotoHydrated(page, route);
          const drawer = await openDrawer(page);
          const start = drawer.getByRole('link', {name: 'Start here', exact: true});
          await expect(start).toHaveAttribute('href', endsWith(SUBJECTS[0]!.to));
          await expect(start).toHaveAccessibleDescription('New to coding? The free guided path');
          const boxes = drawer.getByRole('list', {name: 'Subjects'}).getByRole('link');
          await expect(boxes).toHaveText(['Tools', 'Learn', 'People', 'Opportunities', 'Explore', 'Landscape']);
          const shortcuts = drawer.getByRole('list', {name: 'Shortcuts'}).getByRole('link');
          await expect(shortcuts).toHaveText(['Tutorials', 'Communities', 'Learn in your language', 'Closing soon', 'What’s new', 'Help']);
          expect(SHORTCUTS.map((link) => link.label)).toEqual(await shortcuts.allInnerTexts());
          const layout = await drawer.evaluate((dialog) => {
            const panel = dialog.querySelector<HTMLElement>('.navbar-sidebar__item:not([inert])')!;
            const links = [...panel.querySelectorAll('a')].map((link) => link.getBoundingClientRect());
            const grid = [...panel.querySelectorAll('ul[aria-label="Subjects"] a')].map((link) => link.getBoundingClientRect());
            return {
              scrolls: panel.scrollHeight - panel.clientHeight,
              bottom: Math.max(...links.map((box) => box.bottom)),
              heights: links.map((box) => Math.round(box.height)),
              right: Math.max(...links.map((box) => box.right)),
              columns: new Set(grid.map((box) => Math.round(box.left))).size,
              rows: new Set(grid.map((box) => Math.round(box.top))).size,
            };
          });
          expect(layout.scrolls, `/${route}: nothing to scroll`).toBeLessThanOrEqual(0);
          expect(layout.bottom, `/${route}: the last shortcut is on the screen`).toBeLessThanOrEqual(height);
          expect(Math.min(...layout.heights), `/${route}: 44px targets`).toBeGreaterThanOrEqual(44);
          expect(layout.right, `/${route}: inside the sheet`).toBeLessThanOrEqual(width);
          expect([layout.columns, layout.rows], `/${route}: six boxes, two across`).toEqual([2, 3]);
          await page.keyboard.press('Escape');
          await expect(drawer).toHaveCount(0);
        }
      } finally {
        await context.close();
      }
    });
  }

  test('marks the subject the page is in, a shortcut only on its own page, and nothing on a page that does not exist', async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 783}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    const page = await context.newPage();
    try {
      for (const [route, lit] of [
        ['docs/learn/courses/coding-foundations', ['Learn']],
        ['closing-soon', ['Opportunities', 'Closing soon']],
        ['docs/tutorials', ['Start here', 'Tutorials']],
        ['docs/skills', ['Start here']],
        ['landscape', ['Landscape']],
        ['', []],
        ['no-such-page-here', []],
        ['docs/tools/editors/cursr', []],
      ] as const) {
        await gotoHydrated(page, route);
        const drawer = await openDrawer(page);
        const marked = drawer.locator('.navbar-sidebar__item:not([inert]) .menu__link--active');
        await expect(marked, `/${route}`).toHaveCount(lit.length);
        const names = await marked.evaluateAll((links) => links.map((link) => (link.firstElementChild ?? link).textContent!.trim()));
        expect(names, `/${route}`).toEqual([...lit]);
        for (const link of await marked.all()) await expect(link).toHaveAttribute('aria-current', /page|true/);
      }
    } finally {
      await context.close();
    }
  });

  test('on a docs page the switch reads "Site menu" and "In this section", and still fits', async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 783}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, 'docs/tools/chat-assistants');
      const drawer = await openDrawer(page);
      await expect(drawer.getByRole('group', {name: 'Navigation section'}).getByRole('button')).toHaveText(['Site menu', 'In this section']);
      const fits = await drawer.evaluate((dialog) => {
        const panel = dialog.querySelector<HTMLElement>('.navbar-sidebar__item:not([inert])')!;
        return panel.scrollHeight - panel.clientHeight;
      });
      expect(fits, 'the site menu fits under the switch').toBeLessThanOrEqual(0);
      await drawer.getByRole('button', {name: 'In this section', exact: true}).tap();
      await expect(drawer.locator('.theme-doc-sidebar-menu').getByRole('link').first()).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

test.describe('the footer', () => {
  test('lists the header\'s subjects in its order, each column its tab row, then the project', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'closing-soon');
    const footer = page.locator('footer');
    await expect(footer.locator('.footer__title')).toHaveText(['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore & project']);
    const columns = footer.locator('.footer__col');
    for (const [index, column] of FOOTER_COLUMNS.entries()) {
      const links = columns.nth(index).locator('.footer__link-item');
      await expect(links, column.title).toHaveText(column.links.map((link) => link.label));
      for (const link of column.links) {
        await expect(links.filter({hasText: new RegExp(`^${escape(link.label)}$`)})).toHaveAttribute('href', endsWith(link.to));
      }
    }
    // The public repository is linked from the legal line, not as a footer
    // link (docusaurus.config.ts, PUBLIC_REPO): one more link in the last
    // group costs a 44px row and took the phone footer past one screen.
    await expect(footer.locator('.hub-footer-legal').getByRole('link', {name: 'Source code on GitHub', exact: true})).toHaveAttribute('href', REPOSITORY);
    // And the Privacy section: what the site keeps in the browser and what
    // its host receives (privacy review, 2026-11-28).
    await expect(footer.locator('.hub-footer-legal').getByRole('link', {name: 'Privacy', exact: true})).toHaveAttribute('href', endsWith('/docs/start-here/how-to-use-this-site#privacy'));
    // Words a reader looks for, in the column they would look in.
    await expect(columns.nth(3).getByRole('link', {name: 'Communities', exact: true})).toHaveAttribute('href', /\/docs\/opportunities\/communities$/);
    await expect(columns.nth(5).getByRole('link', {name: 'Our pages by tag', exact: true})).toHaveAttribute('href', /\/materials$/);
    await expect(footer.getByText(/Nobody can pay to be listed or featured/)).toBeVisible();
    await expect(footer.getByText(/Code: MIT\. Content: CC BY 4\.0/)).toBeVisible();
  });

  for (const width of [1024, 1280, 1440]) {
    test(`six columns in one row at ${width}px, no label cut off`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'closing-soon');
      const layout = await page.evaluate(() => {
        const footer = document.querySelector('footer')!;
        const titles = [...footer.querySelectorAll('.footer__title')].map((title) => title.getBoundingClientRect());
        const frame = footer.querySelector('.footer__links')!.getBoundingClientRect();
        const links = [...footer.querySelectorAll<HTMLElement>('.footer__link-item')];
        return {
          tops: new Set(titles.map((box) => Math.round(box.top))).size,
          lefts: titles.map((box) => Math.round(box.left)),
          past: links.filter((link) => link.getBoundingClientRect().right > frame.right + 1).map((link) => link.textContent),
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          height: Math.round(footer.getBoundingClientRect().height),
        };
      });
      expect(layout.tops, 'the six titles share a line').toBe(1);
      expect([...layout.lefts].sort((a, b) => a - b), 'in the header\'s order, left to right').toEqual(layout.lefts);
      expect(new Set(layout.lefts).size).toBe(6);
      expect(layout.past, 'every label inside the frame').toEqual([]);
      expect(layout.overflow).toBeLessThanOrEqual(0);
      // The longest group sets two columns where there is room, so the footer
      // is as tall as its second-longest group.
      if (width >= 1280) expect(layout.height, `${width}px: the last group does not set the footer's height`).toBeLessThanOrEqual(430);
    });
  }

  // Three across from 360px, in rows whose titles share a baseline: two
  // columns needed 15 rows of 44px links before any title and ran the footer
  // to 956px at 390 (review round 1). Under 360px a third of the width cannot
  // hold "Opportunities", so the groups run down two columns there.
  for (const width of [320, 360, 390, 430]) {
    const across = width < 360 ? 2 : 3;
    test(`${across} columns on a ${width}px phone: level titles, no wrapped title, 44px links`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width, height: 844}, isMobile: true, hasTouch: true});
      const page = await context.newPage();
      try {
        await gotoHydrated(page, 'closing-soon');
        const layout = await page.evaluate(() => {
          const footer = document.querySelector('footer')!;
          const titles = [...footer.querySelectorAll<HTMLElement>('.footer__title')].map((title) => {
            const box = title.getBoundingClientRect();
            return {text: title.textContent!.trim(), left: Math.round(box.left), top: Math.round(box.top), lines: Math.round(box.height / parseFloat(getComputedStyle(title).lineHeight))};
          });
          const links = [...footer.querySelectorAll<HTMLElement>('.footer__link-item')].map((link) => link.getBoundingClientRect());
          const lefts = [...new Set(titles.map((title) => title.left))].sort((a, b) => a - b);
          return {
            titles,
            lefts,
            height: footer.getBoundingClientRect().height,
            minLink: Math.min(...links.map((box) => box.height)),
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            gutter: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hub-gutter')) * parseFloat(getComputedStyle(document.documentElement).fontSize),
          };
        });
        const named = (text: string) => layout.titles.find((title) => title.text === text)!;
        expect(layout.lefts.length, `${across} columns`).toBe(across);
        expect(layout.lefts[0], 'the first on the page gutter').toBe(Math.round(layout.gutter));
        expect(layout.titles.filter((title) => title.lines > 1).map((title) => title.text), 'no title wraps').toEqual([]);
        if (across === 3) {
          // Row by row, in the header's order, each row's titles level.
          for (const row of [['Start here', 'Tools', 'Learn'], ['People', 'Opportunities'], ['Explore & project']]) {
            expect(new Set(row.map((text) => named(text).top)).size, `${row.join(' · ')}: one baseline`).toBe(1);
            expect(row.map((text) => named(text).left), `${row.join(' · ')}: left to right`).toEqual([...layout.lefts].slice(0, row.length));
          }
          expect(named('Start here').top).toBeLessThan(named('People').top);
          expect(named('People').top).toBeLessThan(named('Explore & project').top);
          expect(layout.height, 'the footer is under one phone screen').toBeLessThan(844);
        } else {
          // Down each column in reading order, the two first titles level.
          expect(named('Start here').top, 'the two columns\' first titles are level').toBe(named('People').top);
          const order = [...layout.titles].sort((a, b) => a.left - b.left || a.top - b.top).map((title) => title.text);
          expect(order).toEqual(['Start here', 'Tools', 'Learn', 'People', 'Opportunities', 'Explore & project']);
        }
        expect(layout.minLink, '44px targets').toBeGreaterThanOrEqual(44);
        expect(layout.overflow).toBeLessThanOrEqual(0);
      } finally {
        await context.close();
      }
    });
  }

  test('at 200% text on a phone the groups stack and nothing scrolls sideways', async ({page}) => {
    await page.setViewportSize({width: 320, height: 844});
    await gotoHydrated(page, 'closing-soon');
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    const layout = await page.evaluate(() => ({
      lefts: new Set([...document.querySelectorAll('footer .footer__title')].map((title) => Math.round(title.getBoundingClientRect().left))).size,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    expect(layout.lefts, 'one column').toBe(1);
    expect(layout.overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('every label leads somewhere', () => {
  const routes = [...new Set([
    ...SUBJECTS.map((subject) => subject.to),
    ...SUBJECTS.flatMap((subject) => subject.tabs.map((tab) => tab.to)),
    ...SHORTCUTS.map((link) => link.to),
    ...FOOTER_COLUMNS.flatMap((column) => column.links.map((link) => link.to)),
  ])];

  test(`all ${routes.length} routes in the header, the tab rows, the drawer and the footer answer 200 with a page of their own`, async ({request}) => {
    for (const route of routes) {
      const response = await request.get(route.slice(1), {maxRedirects: 0});
      expect(response.status(), route).toBe(200);
      const body = await response.text();
      expect(body, `${route}: not a redirect stub`).not.toMatch(/http-equiv=["']?refresh/i);
      if (route.endsWith('.xml')) expect(body, route).toContain('<rss');
      else expect(body, `${route}: a page with a title`).toMatch(/<h1[\s>]/);
    }
  });
});
