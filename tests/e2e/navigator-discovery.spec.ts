import fs from 'node:fs';
import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Maltese stood for "a language with nothing listed" until 2026-11-11, when the
// OECD-EC AI Literacy Framework (its site and PDF in all 24 EU languages) was
// added; no labelled language has zero listings now. The empty state is still
// covered by scripts/test-language-navigator.mjs's fixtures; these browser
// checks of it run again whenever Maltese is empty.
const malteseListings = (JSON.parse(fs.readFileSync('data/landscape.json', 'utf8')) as {categories: Array<{subcategories: Array<{items: Array<{languageCodes?: string[]}>}>}>})
  .categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items))
  .filter((item) => item.languageCodes?.includes('mt')).length;

const generated = '.docusaurus/materials-index/default/';
const languages = JSON.parse(fs.readFileSync(`${generated}language-navigator-entries.json`, 'utf8'));
const irish = languages.filter((entry: {languages?: string[]}) => entry.languages?.includes('ga'));
// The learning index's track says which rows are made for school classrooms.
const learningItems = JSON.parse(fs.readFileSync(`${generated}learning-index.json`, 'utf8')).items as {permalink?: string; track?: string}[];
const trackByPermalink = new Map(learningItems.filter((item) => item.permalink && item.track).map((item) => [item.permalink!, item.track!]));
const schoolTracks = new Set(['young-learners-and-classrooms', 'teacher-kits', 'teacher-courses']);
const catalogue = JSON.parse(fs.readFileSync(`${generated}landscape.json`, 'utf8'));
const tools = catalogue.categories.find((category: {key: string}) => category.key === 'tools');
const firstGroup = tools.groups[0];
const groupId = `tools-${firstGroup.key}`;
const groupIds = tools.subcategories.filter((shelf: {group: string}) => shelf.group === firstGroup.key)
  .flatMap((shelf: {items: {id: string; cost?: string}[]}) => shelf.items)
  .filter((item: {cost?: string}) => item.cost === 'free').map((item: {id: string}) => item.id);

for (const width of [1280, 390]) {
  // CHANGED (discovery round, 2026-10-30): the Navigator's previews are now
  // every offer's own row on a group page — what you get, cost, who, where
  // and when closed, and a native <details> for who qualifies, how to apply,
  // where, when and the limits, each with its source. The promise is the same:
  // complete fit without leaving the list, by keyboard, at 44px.
  test(`offer rows disclose who qualifies and how to apply without leaving the list at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'opportunity-navigator/for/students');
    const receipts = page.locator('[data-kind-section] [data-receipt]');
    expect(await receipts.count()).toBeGreaterThan(10);
    const receipt = receipts.first();
    await expect(receipt.locator('dl')).toBeHidden();
    const summary = receipt.locator('> summary');
    const before = page.url();
    await summary.press('Enter');
    await expect(receipt).toHaveAttribute('open', '');
    await expect(receipt.locator('dt', {hasText: /^Who qualifies$/})).toBeVisible();
    // CHANGED 2026-11-11 (whole-site round): the receipt's labels say what
    // the record holds — "How to get it" (it said "How to apply" over a page's
    // access sentence and over bare account words) and "Account".
    await expect(receipt.locator('dt', {hasText: /^How to get it$/})).toBeVisible();
    await expect(receipt.locator('dt', {hasText: /^Account$/})).toBeVisible();
    await expect(page).toHaveURL(before);
    // CHANGED 2026-11-11: one row type — the official page is the open
    // receipt's own button (the closed row's name links to our page with every
    // source), still a 44px target.
    const official = receipt.locator('[data-official]');
    await expect(official).toBeVisible();
    expect((await official.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(receipt.locator('xpath=ancestor::li[1]').locator(':scope > div a').first()).toHaveAttribute('href', /\/docs\/|\/opportunity/);
    await summary.press('Space');
    await expect(receipt).not.toHaveAttribute('open', '');
    await expect(summary).toBeFocused();
    expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

  // CHANGED 2026-11-11 (whole-site round): the List / Compare switch is
  // gone. Its table printed 40–60 words a cell (8 rows per 2,000px); every
  // row now carries Who · Where · When as short tokens in aligned columns,
  // so the list is the comparison. Restated: the same offers with the same
  // costs, each row's tokens in one column per fact on a wide list and one
  // meta line under the name on a phone, and enlarged text never scrolls the
  // page.
  test(`a kind's rows line up who, where and when at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'opportunity-navigator/for/researchers');
    const section = page.locator('[data-kind-section="compute"]').first();
    await expect(section.getByRole('button', {name: 'Compare', exact: true})).toHaveCount(0);
    await section.locator('[data-show-all]').click();
    const rows = section.locator('[data-offer]');
    expect(await rows.count()).toBeGreaterThan(5);
    const boxes = await rows.evaluateAll((items) => items.map((item) => {
      const head = item.querySelector(':scope > div')!;
      const box = (key: string) => head.querySelector(`[data-${key}]`)!.getBoundingClientRect();
      return {
        id: item.getAttribute('data-offer'),
        cost: head.querySelector('[data-cost]') !== null,
        name: head.querySelector('a')!.getBoundingClientRect().top,
        who: box('who'), where: box('where'), when: box('when'),
      };
    }));
    for (const row of boxes) {
      expect(row.cost, `${row.id}: its cost on the closed row`).toBe(true);
      if (width >= 1100) {
        expect(row.who.left < row.where.left && row.where.left < row.when.left, `${row.id}: three columns`).toBe(true);
      } else {
        expect(row.who.top, `${row.id}: one meta line under the name`).toBeGreaterThan(row.name);
      }
    }
    if (width >= 1100) {
      for (const key of ['who', 'where', 'when'] as const) {
        expect(new Set(boxes.map((row) => Math.round(row[key].left))).size, `one ${key} column`).toBe(1);
      }
    }
    const originalFont = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    await page.addStyleTag({content: `html {font-size: ${originalFont * 2}px !important;}`});
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
      message: 'enlarged text reflows inside the list, not the page',
    }).toBeLessThanOrEqual(1);
  });

  // CHANGED (discovery round, 2026-10-30): Irish is a language home on the
  // thin route. The English help is no longer inside the sparse block: it is
  // its own "Keep going in English, with help in Irish" section after it,
  // reached from a first-screen "Where to begin". What is pinned is the same:
  // every Irish listing, each link to its page, no editors' reason invented
  // for any of them, the long language list folded with the record's words,
  // the help labelled "not a verified translation" with the request.
  test(`Irish shows the full verified collection and a way to keep going at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'language-navigator?language=ga');
    expect(irish.length).toBeGreaterThan(0);
    expect(irish.length).toBeLessThan(8);
    await expect(page.locator('#language-nav-select')).toHaveValue('ga');
    const coverage = page.locator('[data-language-coverage="sparse"]');
    await expect(coverage).toBeVisible();
    await expect(coverage.locator('[data-starts-kind="thin"] > li')).toHaveCount(irish.length);
    for (const entry of irish) {
      const link = coverage.locator('[data-starts-kind="thin"]').getByRole('link', {name: entry.title, exact: true});
      await expect(link).toBeVisible();
      expect(await link.getAttribute('href')).toEqual(expect.stringContaining(entry.permalink));
    }
    // "For school classrooms" only where the learning index's track says so.
    const school = irish.filter((entry: {permalink: string}) => schoolTracks.has(trackByPermalink.get(entry.permalink) ?? ''));
    await expect(coverage.locator('[data-school]')).toHaveCount(school.length);
    // The next step is on the first screen, and it goes where it says.
    const next = page.locator('[data-language-begin="thin"]').getByRole('link', {name: /Keep going in English, with help in Irish/});
    expect((await next.boundingBox())!.y).toBeLessThan(900);
    const bridge = page.locator('[data-language-bridge]');
    await expect(bridge).toContainText('Keep going in English, with help in Irish');
    await expect(bridge).toContainText('Explain this step in Irish');
    await expect(bridge).toContainText('not a verified translation');
    await expect(bridge.getByRole('link', {name: 'Your first conversation with an AI', exact: true})).toBeVisible();
    await expect(coverage.locator('[data-start-reason]')).toHaveCount(0);
    const contributions = irish.find((entry: {title: string}) => entry.title === 'First Contributions');
    expect(contributions).toBeDefined();
    const row = coverage.locator('[data-starts-kind="thin"] > li').filter({has: page.getByRole('link', {name: contributions.title, exact: true})});
    const note = row.locator('[data-language-note="list"]');
    await expect(note).not.toHaveAttribute('open', '');
    await note.locator('> summary').press('Enter');
    await expect(note.locator('p')).toHaveText(contributions.language);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

  // CHANGED (discovery round, 2026-10-30): the heading is the language's own
  // name ("Malti", ", Maltese" for screen readers) with "0 listings" under it,
  // where it was "Learning in Maltese (0)"; "No verified listings yet" is the
  // coverage sentence's "We haven't verified any learning material in
  // Maltese yet", and the gap is still said to be ours.
  test(`a known empty language stays distinct from all languages at ${width}px`, async ({page}) => {
    test.skip(malteseListings > 0, 'Maltese has listings (the OECD-EC framework, 2026-11-11), and no labelled language is empty; the empty state is covered by test-language-navigator');
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'language-navigator?language=mt');
    await expect(page.locator('#language-nav-select')).toHaveValue('mt');
    await expect(page.locator('#language-results')).toHaveText(/^Malti,?\s*Maltese$/);
    await expect(page.locator('[data-language-counts]')).toContainText('0 listings');
    await expect(page.locator('[data-starts-kind="thin"] > li')).toHaveCount(0);
    await expect(page.locator('[data-language-coverage-line]')).toContainText('We haven’t verified any learning material in Maltese yet');
    await expect(page.locator('[data-language-coverage-line]')).toContainText('a gap in our collection');
    await expect(page.locator('[data-language-bridge]')).toContainText('Keep going in English, with help in Maltese');
    await expect(page.locator('[data-language-bridge]')).toContainText('Explain this step in Maltese');
    await expect(page.locator('[data-language-bridge]')).toContainText('not a verified translation');
    await expect(page.getByRole('link', {name: 'The Learning map in all languages', exact: false})).toHaveAttribute('href', /\/learning$/);
    await expect(page).toHaveURL(/language=mt/);
    await page.locator('#language-nav-select').selectOption('es');
    await expect(page.locator('#language-results')).toContainText('Español');
    await page.goBack();
    await expect(page.locator('#language-nav-select')).toHaveValue('mt');
    await expect(page.locator('#language-results')).toContainText('Malti');
    await page.goForward();
    await expect(page.locator('#language-nav-select')).toHaveValue('es');
  });

  // CHANGED 2026-10-31 (the Landscape's Map, DESIGN.md "Landscape" 2): the
  // per-group "View only →" shortcut and the Section/Group selects are gone;
  // the index (a rail at 1100px and up, the index bar's Contents sheet below)
  // reaches any area without losing the reader's filters, and the area's
  // address (?pillar=&group=) still narrows the map to it, as before.
  test(`the index reaches an area and keeps the filters at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape?cost=free&compare=chatgpt,claude&_highlight=agents');
    const entries = page.locator('details[data-landscape-id]');
    const all = await entries.count();
    expect(groupIds.length).toBeGreaterThan(0);
    expect(groupIds.length).toBeLessThan(all);
    if (width >= 1100) {
      const link = page.locator(`nav[aria-label="Map index"] a[href="#${groupId}"]`);
      await link.focus();
      await expect(link).toBeFocused();
      await link.press('Enter');
    } else {
      // CHANGED 2026-11-11: the index bar takes no room at the top of the
      // page; it comes in under the navbar once the map's top has scrolled
      // away (at the first area the map's top, the Tools heading, is still on
      // screen). So the reader is further down, in the next area, and goes
      // back to this one by the Contents sheet.
      await page.locator('[data-area]').nth(1).evaluate((element) => element.scrollIntoView({block: 'start'}));
      const bar = page.locator('[data-landscape-index-bar]');
      await expect(bar).toBeVisible();
      await bar.getByRole('button', {name: /^Contents/}).click();
      await page.getByRole('dialog', {name: 'Contents'}).locator(`a[href="#${groupId}"]`).click();
    }
    await expect(page).toHaveURL(new RegExp(`#${groupId}$`));
    await expect(page.locator(`[id="${groupId}"]`)).toBeInViewport();
    // A jump, not a filter: the same entries, the same address.
    await expect(entries).toHaveCount(all);
    const url = new URL(page.url());
    expect(url.searchParams.get('cost')).toBe('free');
    expect(url.searchParams.get('compare')).toBe('chatgpt,claude');
    expect(url.searchParams.get('_highlight')).toBe('agents');
    // And the area's own address narrows the map to it, keeping the rest.
    await gotoHydrated(page, `landscape?cost=free&compare=chatgpt,claude&pillar=tools&group=${firstGroup.key}`);
    await expect(entries).toHaveCount(groupIds.length);
    const ids = await entries.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-landscape-id')));
    expect(ids.sort()).toEqual([...groupIds].sort());
    await expect(page.locator('[data-landscape-filter-chip="pillar"]')).toBeVisible();
  });
}

// CHANGED 2026-10-31: Directory keeps the index (it is the longest list on
// the site): the rail names every area, marks the one in view, and a rail
// link lands on its area with the area's rows below it.
test('Directory keeps the index, and an area link lands on its rows', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 900});
  await gotoHydrated(page, 'landscape?atlas=directory');
  const rail = page.locator('nav[aria-label="Map index"]');
  await expect(rail).toBeVisible();
  const link = rail.locator(`a[href="#${groupId}"]`);
  await link.click();
  await expect(page.locator(`[id="${groupId}"]`).locator('xpath=..').locator('details[data-landscape-id]').first()).toBeInViewport();
  await expect(link).toHaveAttribute('aria-current', 'location');
});

test('native access previews and the full language catalogue remain usable without JavaScript', async ({browser, baseURL}) => {
  const context = await browser.newContext({baseURL, javaScriptEnabled: false, viewport: {width: 390, height: 900}});
  try {
    const page = await context.newPage();
    // CHANGED (discovery round): a group page is server-rendered with every
    // row's open state in native <details>.
    await page.goto('opportunity-navigator/for/students');
    const receipt = page.locator('[data-kind-section] [data-receipt]').first();
    await receipt.locator('> summary').press('Enter');
    await expect(receipt.locator('dt', {hasText: /^Who qualifies$/})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Compare', exact: true})).toHaveCount(0);
    await page.goto('language-navigator?language=ga');
    await expect(page.locator('#language-nav-select')).toBeHidden();
    // Without scripts the address cannot choose: the atlas (every language a
    // real link) and the complete catalogue by kind of help, open.
    await expect(page.locator('[data-language-find]')).toBeHidden();
    await expect(page.locator('[data-language-atlas] a[href="?language=ga#language-results"]')).toBeVisible();
    const catalogue = page.locator('details').filter({has: page.locator('#language-all')});
    await expect(catalogue).toHaveAttribute('open', '');
    await expect(catalogue.locator('ul > li')).toHaveCount(languages.length);
  } finally {await context.close();}
});
