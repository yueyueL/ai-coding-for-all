import fs from 'node:fs';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// THE LANGUAGE HOMES (discovery round, 2026-10-30; audits/evidence/
// discovery-2026-10-30/DESIGN.md, "Language Navigator"). A chosen language is
// a small home: its own name, one coverage sentence, what exists by kind of
// help (jump links), where to begin, each kind, people who publish in it; a
// thin language gets everything we found and a way to keep going in another
// language the reader reads. Expectations come from the navigator's own rows
// (materials-index) and the People map's record (data/people.json), never
// from the page's generated home data, so a wrong count there fails here.

type Row = {title: string; permalink: string; group: string; languages: string[]; language: string | null};
const rows = JSON.parse(
  fs.readFileSync('.docusaurus/materials-index/default/language-navigator-entries.json', 'utf8'),
) as Row[];
const people = (JSON.parse(fs.readFileSync('data/people.json', 'utf8')) as {people: {id: string; name: string; languages?: string[]; personType: string}[]}).people;
const inLanguage = (code: string) => rows.filter((row) => row.languages.includes(code));
const madeIn = (code: string) => inLanguage(code).filter((row) => row.languages.length <= 3 && row.languages[0] === code);

async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

test('a home says how much was made in the language, and every listing is reachable from it', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'language-navigator?language=es');
  const spanish = inLanguage('es');
  const made = madeIn('es').length;
  // "Made in" = listed first and in at most three languages: CS50x's dubbed
  // lectures do not make it Spanish.
  expect(madeIn('es').some((row) => row.title === 'Harvard CS50x')).toBe(false);
  await expect(page.locator('[data-language-coverage-line]')).toContainText(
    `${made} were made in Spanish; the other ${spanish.length - made} also exist in other languages`,
  );
  // The screen-reader separator between the language's own name and English.
  expect(await page.locator('#language-results').textContent()).toBe('Español, Spanish');
  // What exists: one jump link per kind with listings, counts adding up to all.
  const contents = page.locator('nav[data-language-shape="full"]');
  const links = contents.locator('a[href^="#kind-"][data-count]');
  const counted = await links.evaluateAll((anchors) =>
    anchors.map((anchor) => ({href: anchor.getAttribute('href')!, count: Number(anchor.getAttribute('data-count'))})),
  );
  expect(counted.reduce((sum, item) => sum + item.count, 0), 'the kinds add up to every Spanish listing').toBe(spanish.length);
  for (const [index, {href, count}] of counted.entries()) {
    await expect(page.locator(href), `${href} is drawn`).toHaveCount(1);
    await expect(page.locator(`${href} h3`).first()).toContainText(String(count));
    expect((await links.nth(index).boundingBox())!.height, 'each jump link is a 44px target').toBeGreaterThanOrEqual(44);
  }
  // People are not a bar: they are their own line, linking their section.
  await expect(contents.locator('a[href="#kind-people"]')).toContainText(/\d+ people we list publish in Spanish/);
  // Every Spanish listing is on the home: a start, a row, or a name in a fold.
  const hrefs = new Set(
    await page.locator('section[aria-labelledby="language-results"] a[href*="/docs/"]').evaluateAll((anchors) =>
      anchors.map((anchor) => decodeURI(new URL((anchor as HTMLAnchorElement).href).pathname + new URL((anchor as HTMLAnchorElement).href).hash)),
    ),
  );
  const missing = spanish.filter((row) => ![...hrefs].some((href) => href.endsWith(row.permalink)));
  expect(missing.map((row) => row.title), 'no Spanish listing is left off its home').toEqual([]);
  // A jump link moves to its section and says so in the address.
  await links.first().click();
  await expect(page).toHaveURL(/#kind-course$/);
  await expect(page.locator('#kind-course')).toBeInViewport();
});

test('a record’s own language note is printed whole on its row', async ({page}) => {
  await gotoHydrated(page, 'language-navigator?language=pt');
  const cs50 = rows.find((row) => row.title === 'Harvard CS50x')!;
  expect(cs50.languages).toContain('pt');
  expect(cs50.language).toMatch(/dubbed/);
  // Its row, or its line in a fold of names: either way the caveat is whole.
  const item = page.locator('li').filter({has: page.getByRole('link', {name: 'Harvard CS50x', exact: true, includeHidden: true})}).first();
  await expect(item).toContainText(cs50.language!);
});

test('Kiswahili leads with the people who teach in it, within two phone screens', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'language-navigator?language=sw');
  const teachers = people.filter((person) => person.personType === 'educator' && (person.languages ?? []).includes('sw'));
  expect(teachers.length, 'the People map records Kiswahili teachers').toBeGreaterThanOrEqual(2);
  const begin = page.locator('[data-language-begin="thin"]');
  await expect(begin.locator('[data-starts="people"]')).toContainText('People who teach in Kiswahili');
  for (const person of teachers.slice(0, 2)) {
    const link = begin.locator(`a[href$="#person-${person.id}"]`);
    await expect(link).toHaveText(person.name);
    // CHANGED 2026-11-19: the link keeps the page's language, so closing the
    // person's card leaves the reader among the people who publish in it
    // (it opened the whole directory, 1,147 people in every language).
    await expect(link).toHaveAttribute('href', /\/people\?language=sw#person-/);
    // Measured at the top of the page: the y of the box is its page position.
    expect((await link.boundingBox())!.y, `${person.name} within two phone screens`).toBeLessThan(2 * 844);
  }
  // Everything we found, all of it, with machine translation said where the record says it.
  const everything = page.locator('[data-language-coverage="sparse"] [data-starts-kind="thin"] > li');
  await expect(everything).toHaveCount(inLanguage('sw').length);
  await expect(page.locator('[data-language-coverage="sparse"]')).toContainText('machine-translated');
  await expect(page.locator('[data-language-gaps]')).toContainText('Not yet in Kiswahili:');
  await noSideScroll(page);
});

test('“Keep going in” offers another language the reader reads, in the address', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'language-navigator?language=ga&also=es');
  const bridge = page.locator('[data-language-bridge]');
  await expect(bridge.getByRole('heading')).toHaveText('Keep going in Spanish, with help in Irish');
  await expect(page.locator('#language-also-select')).toHaveValue('es');
  await expect(bridge).toContainText('MoureDev');
  await expect(bridge).toContainText('This is help with a lesson in Spanish, not a verified translation.');
  await expect(page.locator('[data-language-begin="thin"]')).toContainText('Keep going in Spanish, with help in Irish');
  await page.locator('#language-also-select').selectOption('en');
  await expect(bridge.getByRole('heading')).toHaveText('Keep going in English, with help in Irish');
  await expect(page).not.toHaveURL(/also=/);
  await expect(bridge.getByRole('link', {name: 'Harvard CS50x', exact: true})).toBeVisible();
  await noSideScroll(page);
  // An unknown `also` is ignored; one equal to the language is cleared.
  await gotoHydrated(page, 'language-navigator?language=ga&also=atlantis');
  await expect(page.locator('#language-also-select')).toHaveValue('en');
  await expect(page).not.toHaveURL(/also=/);
});

test('an unknown language heals to the atlas, and an arrival at a kind scrolls to it', async ({page}) => {
  await gotoHydrated(page, 'language-navigator?language=atlantis');
  await expect(page.locator('[data-language-atlas]')).toBeVisible();
  await expect(page).not.toHaveURL(/language=/);
  await page.setViewportSize({width: 1280, height: 800});
  await gotoHydrated(page, 'language-navigator?language=ja#kind-university');
  await expect(page.locator('#kind-university')).toBeInViewport();
});

test('the browser’s language is offered after hydration, never in the server HTML and never as a redirect', async ({browser, baseURL, request}) => {
  const context = await browser.newContext({baseURL, locale: 'ja-JP'});
  try {
    const page = await context.newPage();
    await gotoHydrated(page, 'language-navigator');
    const hint = page.locator('[data-browser-suggestion]');
    await expect(hint).toContainText('日本語');
    await expect(page, 'a suggestion, not a redirect').not.toHaveURL(/language=/);
    await hint.getByRole('link').click();
    await expect(page).toHaveURL(/language=ja/);
    await expect(page.locator('#language-results')).toContainText('日本語');
  } finally {
    await context.close();
  }
  const html = await (await request.get('language-navigator')).text();
  expect(html).not.toContain('data-browser-suggestion');
});

// Maltese stood for "a language with nothing listed" until 2026-11-11, when the
// OECD-EC AI Literacy Framework (its site and PDF in all 24 EU languages) was
// added; no labelled language has zero listings now. The empty state is still
// covered by scripts/test-language-navigator.mjs's fixtures; these browser
// checks of it run again whenever Maltese is empty.
const malteseListings = (JSON.parse(fs.readFileSync('data/landscape.json', 'utf8')) as {categories: Array<{subcategories: Array<{items: Array<{languageCodes?: string[]}>}>}>})
  .categories.flatMap((category) => category.subcategories.flatMap((shelf) => shelf.items))
  .filter((item) => item.languageCodes?.includes('mt')).length;

test('the find box finds a language by either name, and offers one with nothing yet honestly', async ({page}) => {
  await gotoHydrated(page, 'language-navigator');
  const find = page.locator('#language-find');
  await find.fill('Gaeilge');
  await expect(page.locator('[data-language-atlas] [data-tier] li')).toHaveCount(1);
  await find.fill('irish');
  await expect(page.locator('[data-language-atlas] [data-tier] li a')).toHaveAttribute('href', '?language=ga#language-results');
  if (malteseListings === 0) {
    await find.fill('Maltese');
    await expect(page.locator('[data-language-atlas] [data-tier]')).toHaveCount(0);
    await expect(page.locator('[data-language-atlas]')).toContainText('nothing verified in it yet');
    await page.locator('[data-language-atlas] a[href="?language=mt#language-results"]').click();
    await expect(page.locator('#language-results')).toContainText('Malti');
  }
});

for (const scheme of ['light', 'dark'] as const) {
  test(`the two-tone bars keep 3:1 against what they touch in ${scheme} mode`, async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, colorScheme: scheme});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'language-navigator?language=es');
      const ratio = await page.locator('[data-language-shape]').evaluate((panel) => {
        const parse = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
        const luminance = (rgb: number[]) => {
          const [r, g, b] = rgb.map((value) => {
            const channel = value / 255;
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const made = panel.querySelector('[class*="barMade"]')!;
        const ink = luminance(parse(getComputedStyle(made).backgroundColor));
        const ground = luminance(parse(getComputedStyle(panel).backgroundColor));
        return (Math.max(ink, ground) + 0.05) / (Math.min(ink, ground) + 0.05);
      });
      // Both tones are drawn in the primary ink (solid, and a hatch inside a
      // primary outline) on the panel's ground, so this one ratio covers both.
      expect(ratio).toBeGreaterThanOrEqual(3);
    } finally {
      await context.close();
    }
  });
}

test('phones: Spanish fits six screens, nothing scrolls sideways, and 200% text still fits', async ({page}) => {
  await page.setViewportSize({width: 320, height: 844});
  await gotoHydrated(page, 'language-navigator?language=es');
  await noSideScroll(page);
  await page.setViewportSize({width: 390, height: 844});
  await expect(page.locator('#kind-course')).toHaveCount(1);
  const end = await page.locator('section[aria-labelledby="language-results"]').evaluate((home) => home.getBoundingClientRect().bottom + scrollY);
  expect(end / 844, 'Spanish on a phone, header to the last link').toBeLessThanOrEqual(6);
  const original = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await page.addStyleTag({content: `html {font-size: ${original * 2}px !important;}`});
  await noSideScroll(page);
  for (const code of ['ga', 'mt']) {
    await gotoHydrated(page, `language-navigator?language=${code}`);
    await page.addStyleTag({content: `html {font-size: ${original * 2}px !important;}`});
    await noSideScroll(page);
  }
});
