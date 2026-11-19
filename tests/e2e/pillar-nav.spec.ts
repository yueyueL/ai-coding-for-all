import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import {SUBJECTS, carriedHref, subjectOf} from '../../src/data/siteNav';

/**
 * The second level of the navigation by subject (2026-11-11, DESIGN §1.2):
 * a tab row above the title on a subject's own pages and on each docs
 * section's index (src/components/PillarNav), and the subject as the first
 * crumb on the docs pages under them (src/theme/DocBreadcrumbs). Both read
 * src/data/siteNav.ts, as the header does (site-navigation.spec.ts).
 *
 * Only Opportunities had such a row before (Guides · Navigator · Closing
 * soon); a course's trail began "Resources", the docs folder's name.
 */

const BASE = '/ai-coding-for-all';
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const endsWith = (to: string) => new RegExp(`${escape(BASE + to)}$`);

/** Every page that opens with a tab row: its subject, and the current tab
 * ("" where the page is in the subject but under no tab) with the
 * aria-current token it carries. */
const ROWS: Array<[route: string, subject: string, current: string, token: 'page' | 'true' | '']> = [
  ['learning', 'Learn', 'Learning map', 'page'],
  ['language-navigator', 'Learn', 'In your language', 'page'],
  ['docs/learn', 'Learn', 'Guides', 'page'],
  ['docs/learn/courses', 'Learn', 'Courses', 'page'],
  ['docs/learn/collections', 'Learn', 'By your situation', 'page'],
  ['people', 'People', 'People to follow', 'page'],
  ['docs/opportunities/communities', 'People', 'Communities', 'page'],
  ['docs/learn/forums-qa', 'People', 'Forums & Q&A', 'page'],
  ['opportunity-navigator', 'Opportunities', 'Navigator', 'page'],
  ['opportunity-navigator/for/students', 'Opportunities', 'Navigator', 'true'],
  ['closing-soon', 'Opportunities', 'Closing soon', 'page'],
  ['docs/opportunities', 'Opportunities', 'Guides', 'page'],
  ['explore', 'Explore', 'The field', 'page'],
  ['explore/ai-agents', 'Explore', 'The field', 'true'],
  ['explore/security', 'Explore', 'The field', 'true'],
  ['made-by', 'Explore', 'Organizations', 'page'],
  ['made-by/github', 'Explore', 'Organizations', 'true'],
  ['new', 'Explore', 'What’s new', 'page'],
  ['updates', 'Explore', 'Updates', 'page'],
  ['materials', 'Explore', '', ''],
  ['docs/tools', 'Tools', 'Choose a tool', 'page'],
  ['docs/start-here/paths/the-full-path', 'Start here', 'Guided path', 'page'],
  ['docs/tutorials', 'Start here', 'Tutorials', 'page'],
  ['docs/skills', 'Start here', 'Skills', 'page'],
  ['docs/handbook', 'Start here', 'Handbook', 'page'],
  ['docs/start-here/glossary', 'Start here', 'Glossary', 'page'],
  ['docs/help', 'Start here', 'Help', 'page'],
];

async function rowFacts(page: Page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll<HTMLElement>('[data-pillar-nav]')];
    const nav = rows[0];
    const h1 = document.querySelector('main h1') ?? document.querySelector('article h1');
    if (!nav || !h1) return null;
    const box = nav.getBoundingClientRect();
    const name = nav.querySelector<HTMLElement>('[aria-hidden="true"]')!;
    const header = document.querySelector('nav.navbar')!.getBoundingClientRect();
    const logo = document.querySelector('.navbar__brand')?.getBoundingClientRect();
    return {
      count: rows.length,
      inMain: Boolean(nav.closest('main')),
      // The row's own content box (its padding is the header's gutter).
      top: Math.round(box.top),
      headerBottom: Math.round(header.bottom),
      height: Math.round(box.height),
      subjectLeft: Math.round(name.getBoundingClientRect().left),
      logoLeft: logo ? Math.round(logo.left) : null,
      bottom: box.bottom,
      titleTop: h1.getBoundingClientRect().top,
      subject: name.textContent?.trim(),
    };
  });
}

test.describe('the tab row', () => {
  test(`${ROWS.length} pages open with their subject's row above the title, the right tab current, one row height`, async ({page}) => {
    test.setTimeout(300_000);
    await page.setViewportSize({width: 1280, height: 900});
    const heights = new Set<number>();
    for (const [route, label, current, token] of ROWS) {
      await gotoHydrated(page, route);
      const subject = SUBJECTS.find((candidate) => candidate.label === label)!;
      const nav = page.getByRole('navigation', {name: label, exact: true});
      await expect(nav, `/${route}`).toHaveCount(1);
      await expect(nav.getByRole('link'), `/${route}: the subject's tabs, in order`).toHaveText(subject.tabs.map((tab) => tab.label));
      for (const tab of subject.tabs) {
        // A tab may carry the reader's answers (CHANGED 2026-11-12: a group
        // page's group rides to Closing soon as ?for=), as siteNav says.
        const [path, query = ''] = route.split('?');
        await expect(nav.getByRole('link', {name: tab.label, exact: true})).toHaveAttribute('href', endsWith(carriedHref(tab, `/${path!.replace(/\/+$/, '')}`, query)));
      }
      const marked = nav.locator('[aria-current]');
      if (current) {
        await expect(marked, `/${route}: one current tab`).toHaveText([current]);
        await expect(marked).toHaveAttribute('aria-current', token);
      } else {
        await expect(marked, `/${route}: in the subject, under no tab`).toHaveCount(0);
      }
      const facts = await rowFacts(page);
      expect(facts, `/${route}`).not.toBeNull();
      expect(facts!.count, `/${route}: one row`).toBe(1);
      // Drawn by the layout, between the header and the page's <main>, so it
      // stands in one place whatever frame the page uses, and "Skip to main
      // content" passes it as it passes the header.
      expect(facts!.inMain, `/${route}: outside <main>`).toBe(false);
      expect(facts!.top, `/${route}: right under the header`).toBe(facts!.headerBottom);
      expect(facts!.subject, `/${route}: the subject's name leads the row`).toBe(label);
      expect(facts!.bottom, `/${route}: the row is above the title`).toBeLessThanOrEqual(facts!.titleTop);
      heights.add(facts!.height);
      // The row lights the same subject the bar does.
      await expect(page.locator('.navbar__inner .navbar__link--active'), `/${route}`).toHaveText([label]);
    }
    expect([...heights], 'every row is one height').toHaveLength(1);
    expect([...heights][0]).toBeGreaterThanOrEqual(44);
  });

  test('the Landscape, the homepage, a page deep in a docs section and a missing page have no row', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    // A missing address under a subject's own pages (/learning/…) is the 404,
    // which shows no row whatever the address says.
    for (const route of ['landscape', '', 'docs/tools/editors/cursor', 'docs/learn/courses/coding-foundations', 'docs/tutorials/first-steps', 'search?q=cursor', 'learning/no-such-page', 'explore/no-such-area']) {
      await gotoHydrated(page, route);
      await expect(page.locator('[data-pillar-nav]'), `/${route}`).toHaveCount(0);
    }
  });

  // Review round 1 (2026-11-11): a row mounted inside each page's frame
  // stood where the frame put it — at x=24 on the Learning map, 104 on In
  // your language, 316 beside a docs sidebar and 16px lower on docs pages —
  // and so moved under the pointer from tab to tab. Every tab of a subject is
  // compared here, across the three frames, not page against page of one.
  for (const [width, height] of [[1440, 900], [1024, 900], [390, 844]] as const) {
    test(`at ${width}px every tab of a subject has the row in one place and its title at one top edge`, async ({browser, baseURL}) => {
      test.setTimeout(300_000);
      const phone = width < 600;
      const context = await browser.newContext({baseURL, viewport: {width, height}, ...(phone ? {isMobile: true, hasTouch: true} : {})});
      const page = await context.newPage();
      try {
        const seen: Array<{route: string; top: number; subjectLeft: number; logoLeft: number | null; titleTop: number}> = [];
        for (const subject of SUBJECTS) {
          // The subject's own pages: a tab that opens another subject's page
          // (Tools' "By maker" is Explore's /made-by) or a filtered view is
          // that page's row's business.
          const routes = subject.tabs.filter((tab) => !tab.to.includes('?') && subjectOf(tab.to)?.id === subject.id).map((tab) => tab.to.slice(1));
          const titles = new Set<number>();
          for (const route of routes) {
            await gotoHydrated(page, route);
            const facts = (await rowFacts(page))!;
            expect(facts, `/${route}`).not.toBeNull();
            seen.push({route, top: facts.top, subjectLeft: facts.subjectLeft, logoLeft: facts.logoLeft, titleTop: Math.round(facts.titleTop)});
            titles.add(Math.round(facts.titleTop));
          }
          expect(titles.size, `${subject.label}: one title top edge ${JSON.stringify(seen.slice(-routes.length))}`).toBeLessThanOrEqual(1);
        }
        expect(new Set(seen.map((entry) => entry.top)).size, `one row top on every page ${JSON.stringify(seen)}`).toBe(1);
        expect(new Set(seen.map((entry) => entry.subjectLeft)).size, `one left edge for the subject's name ${JSON.stringify(seen)}`).toBe(1);
        expect(new Set(seen.map((entry) => entry.titleTop)).size, `one title top edge on every tab ${JSON.stringify(seen)}`).toBe(1);
        // The subject's name stands under the logo: the row is on the
        // header's gutter (the phone's logo sits after the menu button).
        if (!phone) expect(seen[0]!.subjectLeft).toBe(seen[0]!.logoLeft);
        expect(seen[0]!.titleTop - seen[0]!.top - 48, 'the title starts 32px under the row, 16px on a phone').toBe(phone ? 16 : 32);
      } finally {
        await context.close();
      }
    });
  }

  // A tab is as wide current as not, and the row is in one place on every
  // page, so going from tab to tab — a React page, a docs page beside its
  // sidebar, a page on the narrower frame — leaves every tab where it was.
  test('moving between a subject\'s tabs does not move the tabs', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    const boxes = async () => page.locator('[data-pillar-nav] a').evaluateAll((links) => links.map((link) => {
      const box = link.getBoundingClientRect();
      return [Math.round(box.left), Math.round(box.top), Math.round(box.width)];
    }));
    const row = page.getByRole('navigation', {name: 'Learn', exact: true});
    await gotoHydrated(page, 'learning');
    const before = await boxes();
    for (const [tab, url] of [['Courses', /\/docs\/learn\/courses$/], ['In your language', /\/language-navigator$/], ['Guides', /\/docs\/learn$/], ['Learning map', /\/learning$/]] as const) {
      await row.getByRole('link', {name: tab, exact: true}).click();
      await expect(page).toHaveURL(url);
      await expect(row.locator('[aria-current="page"]')).toHaveText(tab);
      expect(await boxes(), `on ${tab}`).toEqual(before);
    }
  });

  for (const width of [320, 390]) {
    test(`on a ${width}px phone the row scrolls sideways with the current tab in view and the subject's name still showing`, async ({browser, baseURL}) => {
      const context = await browser.newContext({baseURL, viewport: {width, height: 844}, isMobile: true, hasTouch: true});
      const page = await context.newPage();
      try {
        for (const [route, current] of [['docs/help', 'Help'], ['docs/learn', 'Guides'], ['updates', 'Updates'], ['learning', 'Learning map'], ['docs/start-here/glossary', 'Glossary']] as const) {
          await gotoHydrated(page, route);
          const facts = await page.evaluate(() => {
            const nav = document.querySelector<HTMLElement>('[data-pillar-nav]')!;
            const scroller = nav.firstElementChild as HTMLElement;
            const box = scroller.getBoundingClientRect();
            const tab = scroller.querySelector('[aria-current]')!.getBoundingClientRect();
            const subject = scroller.firstElementChild!.getBoundingClientRect();
            return {
              rows: new Set([...scroller.querySelectorAll('a')].map((link) => Math.round(link.getBoundingClientRect().top))).size,
              scrolls: scroller.scrollWidth > scroller.clientWidth,
              tab: {left: tab.left, right: tab.right},
              box: {left: box.left, right: box.right},
              subject: {left: subject.left, right: subject.right},
              height: Math.round(nav.getBoundingClientRect().height),
              overflow: document.documentElement.scrollWidth - window.innerWidth,
              targets: [...scroller.querySelectorAll('a')].map((link) => Math.round(link.getBoundingClientRect().height)),
            };
          });
          expect(facts.rows, `/${route}: one row, not wrapped`).toBe(1);
          expect(facts.overflow, `/${route}: the page itself does not scroll sideways`).toBeLessThanOrEqual(0);
          expect(facts.tab.left, `/${route}: "${current}" clears the subject's name`).toBeGreaterThanOrEqual(facts.subject.right - 1);
          expect(facts.tab.right, `/${route}: "${current}" is inside the row`).toBeLessThanOrEqual(facts.box.right + 1);
          expect(Math.abs(facts.subject.left - facts.box.left), `/${route}: the subject's name stays at the row's start`).toBeLessThanOrEqual(1);
          expect(Math.min(...facts.targets), `/${route}: 44px targets`).toBeGreaterThanOrEqual(44);
          expect(facts.height).toBeGreaterThanOrEqual(44);
        }
        // The row is scrollable by touch: the last tab can be brought in.
        await gotoHydrated(page, 'learning');
        const last = page.getByRole('navigation', {name: 'Learn', exact: true}).getByRole('link', {name: 'Guides', exact: true});
        await last.scrollIntoViewIfNeeded();
        // (0.99: a tab's box is fractional pixels wide inside the scroller.)
        await expect(last).toBeInViewport({ratio: 0.99});
        await last.tap();
        await expect(page).toHaveURL(/\/docs\/learn$/);
      } finally {
        await context.close();
      }
    });
  }

  test('at 200% text the row stays one scrolling row and the page does not scroll sideways', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    for (const route of ['learning', 'docs/tutorials']) {
      await gotoHydrated(page, route);
      await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
      const facts = await page.evaluate(() => {
        const scroller = document.querySelector('[data-pillar-nav]')!.firstElementChild as HTMLElement;
        return {
          rows: new Set([...scroller.querySelectorAll('a')].map((link) => Math.round(link.getBoundingClientRect().top))).size,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(facts.rows, `/${route}`).toBe(1);
      expect(facts.overflow, `/${route}`).toBeLessThanOrEqual(0);
    }
  });

  test('the row is links: it works without JavaScript', async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, javaScriptEnabled: false, viewport: {width: 390, height: 844}});
    const page = await context.newPage();
    try {
      await page.goto('docs/opportunities', {waitUntil: 'domcontentloaded'});
      const nav = page.getByRole('navigation', {name: 'Opportunities', exact: true});
      await expect(nav.getByRole('link')).toHaveText(['Navigator', 'Closing soon', 'Guides']);
      await expect(nav.locator('[aria-current="page"]')).toHaveText('Guides');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await nav.getByRole('link', {name: 'Closing soon', exact: true}).click();
      await expect(page).toHaveURL(/\/closing-soon$/);
      await expect(page.getByRole('navigation', {name: 'Opportunities', exact: true}).locator('[aria-current="page"]')).toHaveText('Closing soon');
      await expect(page.locator('main h1')).toHaveText('Closing soon');
    } finally {
      await context.close();
    }
  });

  test('the tabs take keyboard focus in order, each with a visible ring', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, 'people');
    const links = page.getByRole('navigation', {name: 'People', exact: true}).getByRole('link');
    await links.first().focus();
    for (const name of ['People to follow', 'Communities', 'Forums & Q&A']) {
      const focused = page.locator(':focus');
      await expect(focused).toHaveText(name);
      const ring = await focused.evaluate((link) => {
        const style = getComputedStyle(link);
        return {style: style.outlineStyle, width: parseFloat(style.outlineWidth)};
      });
      expect(ring.style, `${name}: a focus ring`).not.toBe('none');
      expect(ring.width).toBeGreaterThanOrEqual(2);
      await page.keyboard.press('Tab');
    }
  });

  test('"All tools" opens the Landscape on its tools', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, 'docs/tools');
    await page.getByRole('navigation', {name: 'Tools', exact: true}).getByRole('link', {name: 'All tools', exact: true}).click();
    await expect(page).toHaveURL(/\/landscape\?pillar=tools$/);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.navbar__inner .navbar__link--active')).toHaveText(['Landscape']);
  });
});

// The row is drawn over the docs sidebar's box, which starts a header's
// height higher than its links; until the row scrolled away the sidebar's
// sticky viewport ran 48px past the window and hid its last links (nav
// review 2, 2026-11-12).
test('under the tab row, the docs sidebar ends inside the window', async ({page}) => {
  for (const [width, height] of [[1440, 900], [1024, 768]] as const) {
    await page.setViewportSize({width, height});
    await gotoHydrated(page, 'docs/learn');
    await expect(page.locator('[data-pillar-nav]')).toHaveCount(1);
    const bottom = await page
      .locator('.theme-doc-sidebar-container [class*="sidebarViewport"]')
      .evaluate((element) => element.getBoundingClientRect().bottom);
    expect(bottom, `${width}x${height}: the sidebar's last link is reachable without scrolling the page`).toBeLessThanOrEqual(height);
  }
});

test.describe('the breadcrumb on a docs page', () => {
  // The first crumb after Home is the page's subject, to the subject's front
  // door; Start here, which spans several docs sections, names the section
  // next. It was the docs folder's own name and index ("Resources").
  const TRAILS: Array<[route: string, crumbs: Array<[label: string, to: string | null]>]> = [
    ['docs/learn/courses/coding-foundations', [['Learn', '/learning'], ['Courses', '/docs/learn/courses'], ['Coding foundations', null]]],
    ['docs/tools/editors/cursor', [['Tools', '/docs/tools'], ['Editors & IDE assistants', '/docs/tools/editors'], ['Cursor', null]]],
    ['docs/opportunities/model-apis/groq', [['Opportunities', '/opportunity-navigator']]],
    ['docs/tutorials/first-steps/your-first-conversation-with-an-ai', [['Start here', '/docs/start-here/paths/the-full-path'], ['Tutorials', '/docs/tutorials']]],
    ['docs/help/report-a-problem', [['Start here', '/docs/start-here/paths/the-full-path'], ['Help', '/docs/help'], ['Report a problem', null]]],
    ['docs/start-here/how-we-verify', [['Start here', '/docs/start-here/paths/the-full-path']]],
  ];

  test('opens with the subject, linking to its front door', async ({page}) => {
    test.setTimeout(120_000);
    await page.setViewportSize({width: 1280, height: 900});
    for (const [route, crumbs] of TRAILS) {
      await gotoHydrated(page, route);
      const items = page.locator('nav[aria-label="Breadcrumbs"] .breadcrumbs__item');
      await expect(items.first().getByRole('link', {name: 'Home page'}), `/${route}`).toBeVisible();
      for (const [index, [label, to]] of crumbs.entries()) {
        const crumb = items.nth(index + 1);
        await expect(crumb, `/${route}: crumb ${index + 1}`).toHaveText(label);
        if (to) await expect(crumb.getByRole('link')).toHaveAttribute('href', endsWith(to));
      }
      // The structured data says the same trail.
      const names = await page.evaluate(() => {
        const script = [...document.querySelectorAll('script[type="application/ld+json"]')].map((node) => node.textContent ?? '').find((text) => text.includes('BreadcrumbList'));
        return script ? (JSON.parse(script).itemListElement as Array<{name: string}>).map((item) => item.name) : [];
      });
      expect(names.slice(0, crumbs.length), `/${route}: BreadcrumbList`).toEqual(crumbs.map(([label]) => label));
    }
  });

  test('a community or forum page sits under People', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    for (const index of ['docs/opportunities/communities', 'docs/learn/forums-qa']) {
      await gotoHydrated(page, index);
      // The first page under the index, from its own sidebar.
      const child = page.getByRole('navigation', {name: 'Docs sidebar'}).locator(`a[href^="${BASE}/${index}/"]`).first();
      await child.click();
      await expect(page).toHaveURL(new RegExp(`${escape(`${BASE}/${index}`)}/.+`));
      const items = page.locator('nav[aria-label="Breadcrumbs"] .breadcrumbs__item');
      await expect(items.nth(1)).toHaveText('People');
      await expect(items.nth(1).getByRole('link')).toHaveAttribute('href', endsWith('/people'));
      await expect(page.locator('.navbar__inner .navbar__link--active')).toHaveText(['People']);
    }
  });

  test('a section\'s index shows its tab row in the trail\'s place, and keeps the trail as data', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await gotoHydrated(page, 'docs/learn/courses');
    await expect(page.locator('nav[aria-label="Breadcrumbs"]')).toHaveCount(0);
    await expect(page.locator('[data-pillar-nav]')).toHaveCount(1);
    const names = await page.evaluate(() => {
      const script = [...document.querySelectorAll('script[type="application/ld+json"]')].map((node) => node.textContent ?? '').find((text) => text.includes('BreadcrumbList'));
      return script ? (JSON.parse(script).itemListElement as Array<{name: string}>).map((item) => item.name) : [];
    });
    expect(names[0]).toBe('Learn');
    expect(names.length).toBeGreaterThanOrEqual(2);
  });
});
