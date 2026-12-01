import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';
import fs from 'node:fs';
import path from 'node:path';
import {
  isNeverCoded,
  linkLabel,
  personLetter,
  comparePeopleAZ,
  OTHER_LETTER,
} from '../../src/lib/peopleFilter';
import {datesInProse} from '../../plugins/lib/day-words';
import {DOMAIN, TITLE_EXEMPTIONS} from '../../scripts/lib/people-names.mjs';

// /people — People to follow (2026-11-11): a rail of subjects, places and
// languages beside one bordered list of rows.
//
// The properties pinned here are the ones that would be embarrassing to lose:
// everyone is in the server HTML (a reader without JavaScript gets every
// person, not an empty shell), the rail and the filters really narrow, one
// subject prints one number everywhere, the page opens on named people chosen
// for a reason rather than on academics, and nothing ranks anybody — every row
// is the same size and the one order is A–Z.
//
// CHANGED 2026-11-11 (DESIGN.md §4.3). The introduction cards (lanes as
// radio tabs), the directory of topic groups with its faces fold, the
// overlay card, the hovercard and the Browse-by axis are gone, and with them
// the tests that pinned their geometry. Their factual, keyboard, no-JS,
// ranking and date contracts are carried over below against the new rows.

type Record = {
  id: string;
  name: string;
  primaryPlatform: string;
  reach?: string;
  role: string;
  org?: string;
  publishes: string;
  personType: string;
  startFor?: string[];
  startWhy?: string;
  landmark?: string;
  recommendedFor?: string;
  landmarkReviewed?: string;
  languages?: string[];
  links: {[key: string]: string};
  topics: string[];
  evidence: Array<{url: string; shows: string}>;
  avatar?: string;
};
const people = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'people.json'), 'utf8')) as {
  people: Record[];
};
const ALL = people.people;
const byId = new Map(ALL.map((person) => [person.id, person]));
const n = (value: number): string => value.toLocaleString('en-US');

/** The list header's count, "61 people" (the live region on a wide screen). */
const headCount = (page: Page) => page.locator('[data-people-count]');
const countOf = async (page: Page): Promise<number> =>
  Number(/(\d[\d,]*)/.exec((await headCount(page).textContent()) ?? '')?.[1]?.replace(/,/g, '') ?? -1);
/** Every row the list draws is settled: the deferred list has caught up. */
const settled = (page: Page) => expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
/** A rail subject, by its key (a topic key, `everyone`, `never`, `picks`, `start`). */
const subject = (page: Page, key: string) => page.locator(`[data-rail-subjects] a[data-subject="${key}"]`);
const filterButton = (page: Page, field: string, value: string) =>
  page.locator(`[data-people-filter-bar] button[data-filter="${field}:${value}"]`);

/** The site's follow verbs (PersonRow followText), from the same labels. An
 * address longer than 20 characters is never cut off: the row says "Read the
 * blog" and the open row prints the address. */
function followWords(kind: string, url: string): string {
  const label = linkLabel(kind, url);
  const noun: {[kind: string]: string} = {blog: 'the blog', newsletter: 'the newsletter', site: 'their site'};
  if (['blog', 'newsletter', 'site'].includes(kind)) return `Read ${label.length <= 20 ? label : noun[kind]}`;
  if (['youtube', 'bilibili', 'twitch'].includes(kind)) return `Watch on ${label}`;
  if (kind === 'podcast') return 'Listen to the podcast';
  if (kind === 'talks') return 'Watch the talks';
  return `Follow on ${label}`;
}

/** page.content() returns the SERIALISED DOM, so an href containing "&" comes
 * back as "&amp;". Decode before comparing. */
function decodeEntities(html: string): string {
  return html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

test.describe('without JavaScript', () => {
  test('everyone is in the server HTML, each with what they publish and the way to their evidence', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    await page.goto('people');

    // One evaluate rather than 1,122 locator round trips (a test that gets
    // flakier as the data grows ends up re-run until it passes).
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('details[id^="person-"]')].map((el) => {
        const item = el.closest('li')!;
        return {
          id: el.getAttribute('data-person-id') ?? '',
          domId: el.id,
          role: (el.querySelector('[data-row-role]')?.textContent ?? '').trim().length,
          publishes: (el.querySelector('[class*="publishes_"]')?.textContent ?? '').trim().length,
          follow: item.querySelectorAll('[data-row-actions] a[data-primary-link][href^="http"]').length,
          appendix: [...el.querySelectorAll('a[href*="/people/evidence/#"]')].map((a) => a.getAttribute('href') ?? ''),
          // Nothing deferred may leak into the server HTML: the open row's record,
          // Similar and topic chips render only while a row is open.
          deferred: el.querySelectorAll('[class*="evidenceList"], [class*="related_"], [class*="chips_"]').length,
        };
      }),
    );
    const ids = rows.map((row) => row.id);
    const rendered = new Set(ids);
    expect(ALL.filter((person) => !rendered.has(person.id)).map((person) => person.name), 'every person is server-rendered').toEqual([]);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index), 'one anchored row per person').toEqual([]);
    const incomplete = rows.filter(
      (row) =>
        row.domId !== `person-${row.id}` ||
        row.role === 0 ||
        row.publishes === 0 ||
        row.follow !== (byId.get(row.id)?.links[byId.get(row.id)!.primaryPlatform] ? 1 : 0) ||
        row.appendix.length !== 1 ||
        !row.appendix[0]!.endsWith(`/people/evidence/#${row.id}`) ||
        row.deferred !== 0,
    );
    expect(incomplete.map((row) => row.id), 'every row: role, publishes, its follow link, its appendix link, nothing deferred').toEqual([]);

    const html = decodeEntities(await page.content());
    for (const person of ALL) {
      for (const url of Object.values(person.links)) {
        expect(html, `${person.name}: ${url} missing from the server HTML`).toContain(url);
      }
    }

    // The far end, still without JavaScript: the appendix serves, has one
    // section per person, and a sample carries exactly the evidence the data
    // records, each item with its source, and a way back.
    const response = await page.goto(new URL(rows[0]!.appendix[0]!.replace(/#.*$/, ''), page.url()).toString(), {
      waitUntil: 'domcontentloaded',
    });
    expect(response?.status(), '/people/evidence/ must serve 200').toBe(200);
    expect(await page.locator('main section[id]').count()).toBe(ALL.length);
    const step = Math.ceil(ALL.length / 20);
    const sample = ALL.filter((_, index) => index % step === 0).slice(0, 20);
    const audit = await page.evaluate(
      (sampleIds) =>
        sampleIds.map((id) => {
          const section = document.getElementById(id);
          return {
            found: section !== null,
            sources: section ? [...section.querySelectorAll('ul.evidence li a[href]')].map((a) => a.getAttribute('href') ?? '') : [],
            back: section?.querySelector(`a[href$="/people#person-${id}"]`) !== null,
            topics: [...(section?.querySelectorAll('p.topics a[href*="/landscape?topic="]') ?? [])].map((a) =>
              (a.getAttribute('href') ?? '').replace(/^.*\/landscape\?topic=/, ''),
            ),
            similarRow: section?.querySelector('p.related') !== null,
            similarLand: [...(section?.querySelectorAll('p.related a[href^="#"]') ?? [])].every(
              (a) => document.getElementById((a.getAttribute('href') ?? '#').slice(1)) !== null,
            ),
          };
        }),
      sample.map((person) => person.id),
    );
    for (const [index, entry] of audit.entries()) {
      const person = sample[index]!;
      expect(entry.found, `${person.name} has a section on the appendix`).toBe(true);
      expect(entry.sources, `${person.name}: every evidence source, in order`).toEqual(person.evidence.map((item) => item.url));
      expect(entry.back, `${person.name}'s section links back to /people`).toBe(true);
      expect(entry.topics, `${person.name}: every topic, linked into the Landscape`).toEqual(person.topics);
      expect(entry.similarRow, `${person.name}'s section states its neighbours`).toBe(true);
      expect(entry.similarLand, `${person.name}'s "Similar:" anchors land on this page`).toBe(true);
    }
    await context.close();
  });

  test('the rail’s subjects are anchors into the page, and a URL with a filter still serves everyone', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false, viewport: {width: 1440, height: 900}});
    const page = await context.newPage();
    await page.goto('people?topic=ai-safety-security');
    const filtered = await page.locator('details[id^="person-"]').count();
    expect(filtered, 'the server ignores the query: everyone, A–Z').toBe(ALL.length);
    const anchors = await page.locator('[data-rail-subjects] a[data-subject]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
    expect(anchors.length, 'Start here, Everyone, Never coded, Featured and 18 topics').toBe(22);
    for (const href of anchors) {
      expect(href, 'an in-page anchor').toMatch(/^#/);
      expect(await page.locator(href).count(), `${href} lands on a section of this page`).toBe(1);
    }
    // A row opens natively and says where its full record is.
    const row = page.locator('#person-andrej-karpathy');
    await row.locator('> summary').click();
    await expect(row).toHaveJSProperty('open', true);
    await expect(row.locator('a[href$="/people/evidence/#andrej-karpathy"]')).toBeVisible();
    await expect(row.locator('> div')).toHaveCSS('position', 'static');
    await context.close();
  });
});

// A subject's place on the page — the rail's links without JavaScript and
// every "All N" address — lands with its heading under the sticky list
// header, not behind it (it landed 33px under the header before 2026-11-12).
test.describe('subject anchors clear the sticky header', () => {
  const targets = ['subject-ai-safety-security', 'subject-machine-learning', 'people-everyone'];
  for (const javaScriptEnabled of [false, true]) {
    test(`${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({browser}) => {
      const context = await browser.newContext({javaScriptEnabled, viewport: {width: 1440, height: 900}});
      const page = await context.newPage();
      if (javaScriptEnabled) await gotoHydrated(page, 'people');
      else await page.goto('people');
      for (const id of targets) {
        await page.evaluate((target) => {
          window.scrollTo(0, 0);
          window.location.hash = target;
        }, id);
        await page.waitForTimeout(150);
        const box = await page.evaluate((target) => {
          const heading = document.getElementById(target)!;
          const head = document.querySelector('[data-people-list-head]')!;
          return {top: heading.getBoundingClientRect().top, under: head.getBoundingClientRect().bottom};
        }, id);
        expect(box.top, `#${id} lands below the list header`).toBeGreaterThanOrEqual(box.under - 1);
        expect(box.top, `#${id} lands near it, not a screen down`).toBeLessThan(box.under + 40);
      }
      await context.close();
    });
  }
});

// The appendix is a static file the site's theme machinery never touches; both
// ways back in are checked against /people's own painted colours.
test('the evidence appendix honours the reader’s theme, both ways', async ({browser}) => {
  const paint = () => ({
    bg: getComputedStyle(document.body).backgroundColor,
    fg: getComputedStyle(document.body).color,
  });
  const dark = await browser.newContext({colorScheme: 'dark'});
  const darkPage = await dark.newPage();
  await gotoHydrated(darkPage, 'people');
  const boardDark = await darkPage.evaluate(paint);
  const themeKey = (await darkPage.content()).match(/localStorage\.getItem\(["'](theme[^"']*)["']\)/)?.[1];
  expect(themeKey, 'the site names a storage slot for the theme choice').toBeTruthy();
  await darkPage.goto('people/evidence/', {waitUntil: 'domcontentloaded'});
  const appendixDark = await darkPage.evaluate(paint);
  expect(appendixDark, 'the appendix paints /people’s dark colours').toEqual(boardDark);
  expect(appendixDark.bg, 'and dark is not white').not.toBe('rgb(255, 255, 255)');
  await dark.close();

  const stored = await browser.newContext({colorScheme: 'dark'});
  await stored.addInitScript((key: string) => {
    try {
      localStorage.setItem(key, 'light');
    } catch {
      /* private mode */
    }
  }, themeKey!);
  const storedPage = await stored.newPage();
  await gotoHydrated(storedPage, 'people');
  const boardLight = await storedPage.evaluate(paint);
  await storedPage.goto('people/evidence/', {waitUntil: 'domcontentloaded'});
  const appendixLight = await storedPage.evaluate(paint);
  expect(appendixLight, 'a stored light choice wins on the appendix too').toEqual(boardLight);
  expect(appendixLight.bg).not.toBe(appendixDark.bg);
  await stored.close();
});

test('the appendix’s letter index lands each letter at the top', async ({browser}) => {
  // 1,122 sections are laid out only near the screen (content-visibility); the
  // few above each letter are always laid out, or a jump lands screens away.
  for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
    const context = await browser.newContext({viewport});
    const page = await context.newPage();
    await page.goto('people/evidence/');
    const padding = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
    const letters = await page.locator('nav.letters a').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    expect(letters.length).toBeGreaterThan(20);
    for (const href of letters.filter((_, index) => index % 3 === 1)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.locator(`nav.letters a[href="${href}"]`).click();
      await expect
        .poll(() => page.evaluate((id) => Math.round(document.getElementById(id)!.getBoundingClientRect().top), href.slice(1)), {
          message: `${viewport.width}px: ${href} lands at the top`,
        })
        .toBeLessThanOrEqual(padding + 8);
      expect(await page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().top, href.slice(1))).toBeGreaterThanOrEqual(-1);
    }
    await context.close();
  }
});

test('every person carries at least two evidence links', async () => {
  for (const person of ALL) {
    expect(person.evidence.length, `${person.name} needs 2+ evidence items`).toBeGreaterThanOrEqual(2);
  }
});

test('the page ranks nobody', async ({page}) => {
  await page.goto('people');
  // Proper nouns that contain a banned word are names, not claims: the same
  // exemptions scripts/validate-people.mjs makes (TITLE_EXEMPTIONS), now that
  // every row prints its person's role.
  // A follow link prints an address, and an address is a name ("Read
  // fabric.guru"): those links are set aside, and nothing else is.
  await page.addStyleTag({content: 'a[data-primary-link] { display: none !important; }'});
  const main = (await page.locator('main').innerText())
    .replace(new RegExp(TITLE_EXEMPTIONS.source, 'g'), '')
    // An address in prose: the domains the data's own check exempts, no broader.
    .replace(new RegExp(DOMAIN.source, 'gi'), ' ')
    .toLowerCase();
  // Word boundaries, as scripts/validate-people.mjs: "guru" inside the handle
  // @xguru is a person's own account name, not a claim about anyone.
  for (const word of ['best', 'top expert', 'leading', 'must-follow', 'influential', 'renowned', 'guru', 'rockstar', 'thought leader']) {
    expect(
      main.match(new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)),
      `/people must not use "${word}" about a person`,
    ).toBeNull();
  }
  expect(main).toContain('not a leaderboard');
  expect(main).toMatch(/(nobody|nothing) here is ranked|not a ranking/);
});

test.describe('the first screen', () => {
  test('opens on Start here: named starting points, each with the editor’s reason, never on academics', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    await expect(page.locator('main h1')).toHaveText('People to follow');
    await expect(page.locator('#people-list-title')).toHaveText('Start here');
    await expect(subject(page, 'start')).toHaveAttribute('aria-current', 'true');
    // The first block is the reader who has never coded, then the lanes.
    const blocks = await page.locator('[data-start-block]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-start-block')));
    expect(blocks[0]).toBe('never');
    expect(blocks[1]).toBe('ai-assisted-coding');
    expect(blocks.at(-1)).toBe('picks');
    // Several named people on the first screen, each with a reason that is
    // the editor's own sentence for them.
    const onScreen = await page.locator('[data-people-start] details[data-person-id]').evaluateAll((rows) =>
      rows
        .filter((row) => row.getBoundingClientRect().bottom <= window.innerHeight)
        .map((row) => ({
          id: row.getAttribute('data-person-id') ?? '',
          reason: (row.querySelector('[data-row-reason]')?.textContent ?? '').trim(),
        })),
    );
    expect(onScreen.length, 'named people on the first screen').toBeGreaterThanOrEqual(7);
    for (const row of onScreen) {
      const person = byId.get(row.id)!;
      expect(row.reason, `${person.name}: the reason printed whole`).toBe(person.startWhy);
    }
    // No heading twice.
    const names = (await page.locator('main h2, main h3').allTextContents()).map((text) => text.trim()).filter(Boolean);
    expect(names.filter((name, index) => names.indexOf(name) !== index), 'a heading repeats').toEqual([]);
  });

  test('every Start here block leads somewhere: a sample of its starting points and its "All N"', async ({page}) => {
    await gotoHydrated(page, 'people');
    for (const block of await page.locator('[data-start-block]').all()) {
      const rows = block.locator('details[data-person-id]');
      expect(await rows.count(), 'a block shows people').toBeGreaterThan(0);
      expect(await rows.count(), 'a few, not the whole lane').toBeLessThanOrEqual(3);
      await expect(block.locator('a[data-all-link]')).toHaveText(/^All [\d,]+/);
    }
    // The topics no lane starts are listed, each with its count.
    const more = page.locator('[aria-labelledby="people-more-subjects"] li');
    expect(await more.count()).toBeGreaterThan(0);
  });

  test('the header says what the page answers and one line of facts', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    const head = page.locator('main header').first();
    expect((await head.boundingBox())?.height ?? Infinity, 'the header stays a header').toBeLessThan(220);
    const counts = head.locator('[class*="summary"]').first();
    await expect(counts).toContainText(new RegExp(`^${n(ALL.length)} people on \\d+ platforms`));
    await expect(head.getByRole('link', {name: 'How we choose'})).toHaveAttribute('href', /how-we-verify#how-people-are-chosen$/);
    // No paragraph explaining how to use the page.
    await expect(page.locator('main')).not.toContainText('Loads more pictures');
    await expect(page.locator('main')).not.toContainText('Point at a name');
  });

  test('the Landscape and the Learning map are one link away, and link here', async ({page}) => {
    await page.goto('landscape');
    await expect(page.locator('main a[href$="/people"]').first()).toBeVisible();
    await page.goto('people');
    await expect(page.locator('main a[href$="/landscape"]').first()).toBeVisible();
    await expect(page.locator('main a[href$="/learning"]').first()).toBeVisible();
  });
});

test.describe('the keyboard', () => {
  test('one Tab from the header reaches "Skip to the list", which lands on the list', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    await page.locator('main header').getByRole('link', {name: 'How we choose'}).focus();
    await page.keyboard.press('Tab');
    const skip = page.locator('a[data-skip-to-list]');
    await expect(skip).toBeFocused();
    await expect(skip).toHaveText(`Skip to the list (${n(ALL.length)})`);
    await expect(skip, 'seen while it has focus').toHaveCSS('clip-path', 'none');
    await page.keyboard.press('Enter');
    await expect(page.locator('#people-list-title')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#people-search')).toBeFocused();
  });

  test('"All N" and a rail subject, pressed from the keyboard, bring focus to the list', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    await page.locator('[data-start-block="ai-evaluation"] a[data-all-link]').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/topic=ai-evaluation/);
    await expect(page.locator('#people-list-title')).toBeFocused();
    await subject(page, 'ai-agents').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/topic=ai-agents/);
    await expect(page.locator('#people-list-title')).toBeFocused();
  });
});

test.describe('one list, three ways in', () => {
  test('one number per subject: the rail, the select, "All N" and the list agree', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    for (const topic of ['ai-assisted-coding', 'ai-evaluation']) {
      const expected = ALL.filter((person) => person.topics.includes(topic)).length;
      await expect(subject(page, topic).locator('[class*="railCount"]')).toHaveText(n(expected));
      await expect(page.locator(`[data-start-block="${topic}"] a[data-all-link]`)).toContainText(`All ${n(expected)}`);
      await expect(page.locator(`#people-subject option[value="${topic}"]`)).toContainText(`(${n(expected)})`);
    }
    await page.locator('[data-start-block="ai-evaluation"] a[data-all-link]').click();
    await expect(page).toHaveURL(/topic=ai-evaluation/);
    await settled(page);
    const evaluation = ALL.filter((person) => person.topics.includes('ai-evaluation')).length;
    expect(await countOf(page)).toBe(evaluation);
    await expect(page.locator('details[id^="person-"]')).toHaveCount(evaluation);
  });

  test('a chosen subject shows its starting points first, then everyone in it A–Z under letters', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    await subject(page, 'ai-evaluation').click();
    await expect(page.locator('#people-list-title')).toHaveText('Evaluation & benchmarks');
    await expect(subject(page, 'ai-evaluation')).toHaveAttribute('aria-current', 'true');
    await settled(page);
    const starts = ALL.filter((person) => person.startFor?.includes('research-to-practice'));
    const shown = await page.locator('[data-subject-starts] details[data-person-id]').evaluateAll((rows) =>
      rows.map((row) => ({id: row.getAttribute('data-person-id') ?? '', reason: (row.querySelector('[data-row-reason]')?.textContent ?? '').trim()})),
    );
    expect(shown.map((row) => row.id).sort()).toEqual(starts.map((person) => person.id).sort());
    for (const row of shown) expect(row.reason).toBe(byId.get(row.id)!.startWhy);
    // Then everyone, A–Z, each under their letter.
    const az = await page.locator('#people-everyone section').evaluateAll((sections) =>
      sections.map((section) => ({
        letter: (section.querySelector('h4')?.textContent ?? '').trim().slice(0, 1),
        ids: [...section.querySelectorAll('details[id^="person-"]')].map((row) => row.getAttribute('data-person-id') ?? ''),
        sticky: getComputedStyle(section.querySelector('h4')!).position,
      })),
    );
    const expected = ALL.filter((person) => person.topics.includes('ai-evaluation')).sort(comparePeopleAZ);
    expect(az.flatMap((group) => group.ids)).toEqual(expected.map((person) => person.id));
    for (const group of az) {
      expect(group.sticky, 'a letter sticks while its people pass').toBe('sticky');
      for (const id of group.ids) {
        const letter = personLetter(byId.get(id)!.name);
        expect(letter === OTHER_LETTER ? '#' : letter, `${id} under its letter`).toBe(group.letter);
      }
    }
    // The letter strip jumps to letters this list has.
    const strip = await page.locator('nav[aria-label="Jump to a letter"] a').allTextContents();
    expect(strip).toEqual(az.map((group) => group.letter));
  });

  test('"Never coded" is named for its reader and built from the records', async ({page}) => {
    await gotoHydrated(page, 'people?start=never-coded');
    await settled(page);
    await expect(page.locator('#people-list-title')).toHaveText('Never coded');
    const expected = ALL.filter((person) => isNeverCoded(person as never));
    expect(expected.length, 'a real population').toBeGreaterThan(5);
    expect(await countOf(page)).toBe(expected.length);
    // Its suggested starting points are the new-to-programming lane's.
    const starts = await page.locator('[data-subject-starts] details[data-person-id]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-person-id')));
    expect(starts.sort()).toEqual(ALL.filter((person) => person.startFor?.includes('new-to-programming')).map((person) => person.id).sort());
  });

  test('Where answers "I mainly use YouTube", matching any account', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    const youtube = filterButton(page, 'platform', 'youtube');
    const expected = ALL.filter((person) => Boolean(person.links.youtube)).length;
    expect(expected, 'a real YouTube population').toBeGreaterThan(5);
    await expect(youtube.locator('[class*="railCount"]')).toHaveText(n(expected));
    await youtube.click();
    await expect(youtube).toHaveAttribute('aria-pressed', 'true');
    await settled(page);
    expect(await countOf(page)).toBe(expected);
    await expect(page.locator('#people-list-title')).toHaveText('Everyone');
    // GitHub: anyone with a GitHub link, not only those who publish mainly there.
    await youtube.click();
    await filterButton(page, 'platform', 'github').click();
    await settled(page);
    expect(await countOf(page)).toBe(ALL.filter((person) => Boolean(person.links.github)).length);
  });

  test('Language names each language in its own words, and "Not only English" finds everyone else', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    const top = page.locator('[aria-labelledby="people-language-head"] > ul button[data-filter]');
    await expect(top).toHaveCount(8);
    await expect(filterButton(page, 'language', 'ja').locator('[lang="ja"]')).toHaveText('日本語');
    await page.locator('[aria-labelledby="people-language-head"] details > summary').click();
    await filterButton(page, 'language', 'non-en').click();
    await settled(page);
    expect(await countOf(page)).toBe(ALL.filter((person) => (person.languages ?? ['en']).some((code) => code !== 'en')).length);
  });

  test('search finds a person by handle, and shows why someone matched when the name does not', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    await page.locator('#people-search').fill('simonw');
    await expect(page.locator('#person-simon-willison')).toBeVisible();
    await page.locator('#people-search').fill('rust');
    await settled(page);
    // Someone whose name does not hold the word: the line says where it is,
    // with the word marked.
    const snippet = page.locator('details[id^="person-"] [data-row-snippet] mark').first();
    await expect(snippet).toBeVisible();
    await expect(snippet).toHaveText(/rust/i);
    // A plain mark is a word that starts with the query; a match inside
    // another word ("trust") marks that whole word, quietly.
    const marks = await page.locator('[data-row-snippet] mark').evaluateAll((nodes) =>
      nodes.map((node) => ({text: node.textContent ?? '', partial: node.hasAttribute('data-partial')})),
    );
    for (const mark of marks) {
      if (mark.partial) expect(mark.text, 'a whole word, with the match inside it').toMatch(/\p{L}rust|rust\p{L}/iu);
      else expect(mark.text, 'a word that starts with the query').toMatch(/(?:^|[^\p{L}\p{N}])rust/iu);
    }
  });

  test('clearing the filters goes back to Start here', async ({page}) => {
    await gotoHydrated(page, 'people');
    await page.locator('#people-search').fill('zzzz-no-such-person');
    await expect(page.getByText('Nobody matches that yet')).toBeVisible();
    await page.getByRole('button', {name: 'Clear all'}).click();
    await expect(page.locator('#people-list-title')).toHaveText('Start here');
    await expect(page.locator('#people-search')).toHaveValue('');
  });

  test('filters and subjects make copyable history states, and old links keep working', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    await subject(page, 'ai-agents').click();
    await expect(page).toHaveURL(/\?topic=ai-agents$/);
    await page.locator('#people-type').selectOption('maintainer');
    await expect(page).toHaveURL(/topic=ai-agents/);
    await expect(page).toHaveURL(/type=maintainer/);
    await page.goBack();
    await expect(page).toHaveURL(/\?topic=ai-agents$/);
    await expect(page.locator('#people-type')).toHaveValue('');
    await expect(page.locator('#people-list-title')).toHaveText('AI agents');

    // Old addresses read as the views they now are.
    await gotoHydrated(page, 'people?platform=newsletter&by=purpose');
    await expect(filterButton(page, 'platform', 'blog')).toHaveAttribute('aria-pressed', 'true');
    await expect(page).not.toHaveURL(/by=/);
    await gotoHydrated(page, 'people?start=practical-building');
    await expect(page.locator('#people-list-title')).toHaveText('AI agents');
    await gotoHydrated(page, 'people?start=ai-coding-agents');
    await expect(page.locator('#people-list-title')).toHaveText('Coding with AI');
    await gotoHydrated(page, 'people?start=ai-assisted-coding');
    await expect(page.locator('#people-list-title')).toHaveText('Coding with AI');
    await gotoHydrated(page, 'people?start=open-source');
    await expect(page.locator('#people-type')).toHaveValue('maintainer');
    await gotoHydrated(page, 'people?start=picks');
    await expect(page.locator('#people-list-title')).toHaveText('Featured');
    // An old ?purpose= still narrows, and the trail removes it.
    await gotoHydrated(page, 'people?purpose=keep-up');
    const trail = page.locator('[class*="trail_"]').first();
    await expect(trail).toContainText('Keep up with new things');
    await trail.getByRole('button', {name: /Keep up with new things/}).click();
    await expect(page.locator('#people-list-title')).toHaveText('Start here');
  });

  test('a search hit for a person lands on that person, in any script', async ({page}) => {
    const target = byId.get('simon-willison')!;
    await gotoHydrated(page, `people?q=${encodeURIComponent(target.name)}`);
    await settled(page);
    await expect(page.locator(`#person-${target.id}`)).toBeVisible();
    const shown = await countOf(page);
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThanOrEqual(10);
    const nativeRun = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Thai}\p{Script=Hebrew}\p{M}]{2,}/u;
    const native = ALL.find((person) => nativeRun.test(person.name))!;
    const spelling = native.name.match(nativeRun)![0];
    await gotoHydrated(page, `people?q=${encodeURIComponent(spelling)}`);
    await expect(page.locator(`#person-${native.id}`)).toBeVisible();
    await expect(page.locator('#people-search')).toHaveValue(spelling);
  });

  test('every person is findable by name in the built search index', async () => {
    const indexFile = path.join(process.cwd(), 'build', 'search-index.json');
    test.skip(!fs.existsSync(indexFile), 'needs a production build');
    const shards = JSON.parse(fs.readFileSync(indexFile, 'utf8')) as Array<{documents: Array<{t: string; u: string}>}>;
    const titles = shards.flatMap((shard) => shard.documents ?? []);
    const missing = ALL.filter(
      (person) => !titles.some((doc) => doc.t === person.name && doc.u.includes(`/people?q=${encodeURIComponent(person.name)}`)),
    );
    expect(missing.map((person) => person.name)).toEqual([]);
  });
});

test.describe('a row', () => {
  test('every row is the same: a 40px face, the name, one kind word, languages in their own names', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('details[id^="person-"]')].map((row) => {
        const face = row.querySelector('[data-row-face] > *') as HTMLElement;
        return {
          id: row.getAttribute('data-person-id') ?? '',
          face: face.getAttribute('data-face-state'),
          width: face.getBoundingClientRect().width,
          languages: [...row.querySelectorAll('[data-row-language]')].map((span) => span.getAttribute('lang') ?? ''),
          kind: (row.querySelector('[class*="kind_"]')?.textContent ?? '').trim(),
        };
      }),
    );
    expect(rows.length).toBe(ALL.length);
    const widths = new Set(rows.map((row) => Math.round(row.width)));
    expect([...widths], 'one face size').toEqual([40]);
    for (const row of rows) {
      const person = byId.get(row.id)!;
      expect(row.face, `${person.name}: a picture when there is one, else a monogram`).toBe(person.avatar ? 'image' : 'monogram');
      expect(row.languages.length, `${person.name}: every language`).toBeGreaterThan(0);
      expect(row.kind, `${person.name}: one kind word, singular`).not.toMatch(/s$/);
    }
    const other = ALL.find((person) => (person.languages ?? []).includes('ja'))!;
    await expect(page.locator(`#person-${other.id} [data-row-language][lang="ja"]`)).toHaveText('日本語');
    // Pictures load lazily, past the first screen.
    await expect(page.locator(`#person-${ALL.filter((p) => p.avatar).sort(comparePeopleAZ).at(-1)!.id} img`)).toHaveAttribute('loading', 'lazy');
  });

  test('every row names one place to follow, as a real link in the follow verbs, saying whose it is', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    const follows = await page.evaluate(() =>
      [...document.querySelectorAll('li[data-person-row]:has(> details[id^="person-"])')].map((item) => {
        const link = item.querySelector('[data-row-actions] a[data-primary-link]');
        const walk = (node: Node): string =>
          node.nodeType === Node.TEXT_NODE ? node.textContent ?? '' : [...node.childNodes].map(walk).join('');
        return {
          id: item.querySelector('details')!.getAttribute('data-person-id') ?? '',
          href: link?.getAttribute('href') ?? '',
          words: (link?.querySelector('[class*="followWords_"]')?.textContent ?? '').trim(),
          name: link ? walk(link).replace(/\s+/g, ' ').trim() : '',
        };
      }),
    );
    expect(follows.length).toBe(ALL.length);
    for (const row of follows) {
      const person = byId.get(row.id)!;
      const url = person.links[person.primaryPlatform];
      expect(row.href, `${person.name}: the primary link`).toBe(url);
      expect(row.words, `${person.name}: the follow verb`).toBe(followWords(person.primaryPlatform, url!));
      // WCAG 2.5.3: the accessible name starts with the visible words and names the person.
      expect(row.name.startsWith(row.words)).toBe(true);
      expect(row.name).toContain(person.name);
    }
  });

  test('a row opens in place: one at a time, pressing again folds it, Escape folds it and returns focus', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    const row = page.locator('#person-andrej-karpathy');
    const next = row.locator('xpath=ancestor::li[1]/following-sibling::li[1]');
    const pageY = () => next.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
    await row.locator('> summary').scrollIntoViewIfNeeded();
    const before = await pageY();
    await row.locator('> summary').click();
    await expect(row).toHaveJSProperty('open', true);
    // In the flow, not over it: the next row moves down to make room.
    await expect(row.locator('> div')).toHaveCSS('position', 'static');
    expect(await pageY()).toBeGreaterThan(before + 50);
    // The open row says what they publish, with its sources once they load.
    const person = byId.get('andrej-karpathy')!;
    const record = row.locator('[data-person-record]');
    await expect(record).toContainText('On the record');
    await expect(record.locator('li')).toHaveCount(person.evidence.length, {timeout: 10_000});
    expect(await record.locator('li a[href^="http"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))).toEqual(
      person.evidence.map((item) => item.url),
    );
    await expect(row.locator('a[href$="/people/evidence/#andrej-karpathy"]')).toBeVisible();
    await expect(row.locator('a[href*="/learning?topic="]').first()).toHaveAttribute('href', /\/learning\?topic=[a-z-]+$/);
    await expect(row.locator('[class*="similar_"] a[href^="#person-"]').first()).toBeVisible();
    // Escape from inside the row folds it and gives focus back to it.
    await record.locator('a[href^="http"]').first().focus();
    await page.keyboard.press('Escape');
    await expect(row).toHaveJSProperty('open', false);
    await expect(row.locator('> summary')).toBeFocused();
    // One at a time.
    await row.locator('> summary').click();
    const other = page.locator('#person-simon-willison');
    await other.locator('> summary').scrollIntoViewIfNeeded();
    await other.locator('> summary').click();
    await expect(row).toHaveJSProperty('open', false);
    await expect(other).toHaveJSProperty('open', true);
    await other.locator('> summary').click();
    await expect(other).toHaveJSProperty('open', false);
  });

  test('a copied #person- link opens that row under its letter, clear of the sticky header', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people#person-bugui-niudun-guan-de-xiongmao');
    const row = page.locator('#person-bugui-niudun-guan-de-xiongmao');
    await expect(row).toHaveJSProperty('open', true);
    await expect(row.locator('> summary')).toBeFocused();
    await expect
      .poll(async () => {
        const head = await page.locator('[data-people-list-head]').boundingBox();
        const box = await row.boundingBox();
        return box && head ? Math.round(box.y - (head.y + head.height)) : -1;
      }, {message: 'the row starts below the sticky header'})
      .toBeGreaterThanOrEqual(0);
    // Someone the current subject leaves out: the list becomes everyone.
    await gotoHydrated(page, 'people?topic=ai-evaluation');
    const outside = ALL.find((person) => !person.topics.includes('ai-evaluation'))!;
    await page.evaluate((id) => (window.location.hash = `#person-${id}`), outside.id);
    await expect(page.locator(`#person-${outside.id}`)).toHaveJSProperty('open', true);
    await expect(page.locator('#people-list-title')).toHaveText('Everyone');
  });

  test('an open starting point prints its reason once', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people');
    const row = page.locator('[data-start-block="never"] details[data-person-id]').first();
    const person = byId.get((await row.getAttribute('data-person-id'))!)!;
    await row.locator('> summary').click();
    await expect(row.locator('[data-row-claim="start"]')).toContainText('Suggested starting point for:');
    const text = (await row.textContent()) ?? '';
    expect(text.split(person.startWhy!).length - 1, 'the reason, once').toBe(1);
  });

  test('a follow link is never cut off, and stays clear of the chevron', async ({page}) => {
    for (const width of [1440, 1024]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'people?start=everyone');
      await settled(page);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('li[data-person-row]')].flatMap((item) => {
          const link = item.querySelector<HTMLElement>('[data-row-actions] a[data-primary-link]');
          if (!link || link.getClientRects().length === 0) return [];
          const words = link.querySelector<HTMLElement>('[class*="followWords_"]')!;
          const chevron = item.querySelector('[class*="chevron_"]')!.getBoundingClientRect();
          const box = link.getBoundingClientRect();
          const clipped = words.scrollWidth > words.clientWidth + 1 || words.getBoundingClientRect().right > box.right + 1;
          return clipped || box.right > chevron.left ? [item.querySelector('details')!.getAttribute('data-person-id')] : [];
        }),
      );
      expect(cut, `${width}px: follow links cut off or over the chevron`).toEqual([]);
    }
  });

  // A touch tablet (accessibility review, 2026-11-28): a finger's follow link
  // is 44px from the row's top, and the name's line was about 36px, so the
  // line under the name ran under the link on most rows (54 of the first 60
  // at 768×1024 on the live site). The phone hides the link; a mouse's is
  // 28px.
  test('on a touch tablet the follow link leaves the line under the name uncovered', async ({browser, baseURL}) => {
    const context = await browser.newContext({baseURL, viewport: {width: 768, height: 1024}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
      await gotoHydrated(page, 'people?start=everyone');
      await settled(page);
      const rows = await page.evaluate(() => {
        let checked = 0;
        const covered: string[] = [];
        for (const row of [...document.querySelectorAll('details[data-person-id]')].slice(0, 60)) {
          const actions = row.parentElement?.querySelector(':scope > [data-row-actions]');
          const line = row.querySelector(':scope > summary > :is([data-row-reason], [data-row-role])');
          if (!actions || !line || actions.getClientRects().length === 0) continue;
          checked += 1;
          const link = actions.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(line);
          const overlaps = [...range.getClientRects()].some(
            (box) =>
              Math.min(link.right, box.right) - Math.max(link.left, box.left) > 2 &&
              Math.min(link.bottom, box.bottom) - Math.max(link.top, box.top) > 2,
          );
          if (overlaps) covered.push(row.getAttribute('data-person-id')!);
        }
        return {checked, covered};
      });
      expect(rows.checked, 'rows with their follow link beside the name').toBeGreaterThan(40);
      expect(rows.covered, 'rows whose follow link covers the line under the name').toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('the A–Z strip lands a letter right under the header', async ({page}) => {
    for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
      await page.setViewportSize(viewport);
      await gotoHydrated(page, 'people?start=everyone');
      await settled(page);
      const strip = page.locator('nav[aria-label="Jump to a letter"]');
      await strip.locator('a[href="#people-letter-M"]').click();
      const over = viewport.width > 996 ? '[data-people-list-head]' : '[data-people-filter-bar]';
      await expect
        .poll(async () => {
          const head = await page.locator(over).boundingBox();
          const letter = await page.locator('#people-letter-M').boundingBox();
          return Math.abs(Math.round(letter!.y - (head!.y + head!.height)));
        }, {message: `${viewport.width}px: M sits under the header`})
        .toBeLessThanOrEqual(2);
    }
  });

  // The strip does not stay pinned, the letters do: each pinned letter is a
  // link back to the strip, so one tap from deep in the list reaches every
  // letter (first-visit review 2026-11-27, ux-11: at J, about 60,000px down a
  // phone, S was a long scroll either way).
  test('a pinned letter goes back to the A–Z strip', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    const strip = page.locator('nav[aria-label="Jump to a letter"]');
    await strip.locator('a[href="#people-letter-M"]').click();
    await expect(strip).not.toBeInViewport();
    const back = page.getByRole('link', {name: 'M: back to the A–Z letters', exact: true});
    await expect(back).toHaveAttribute('href', '#people-everyone');
    await back.click();
    await expect(strip).toBeInViewport();
    await strip.locator('a[href="#people-letter-S"]').click();
    await expect(page.locator('#people-letter-S')).toBeInViewport();
  });

  test('a Similar link lands even when a filter hides its target', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?topic=ai-agents');
    await settled(page);
    const first = page.locator('details[id^="person-"]').first();
    await first.locator('> summary').click();
    const similar = first.locator('[class*="similar_"] a[href^="#person-"]').first();
    test.skip((await similar.count()) === 0, 'no neighbours');
    const target = (await similar.getAttribute('href')) ?? '';
    await similar.click();
    await expect(page.locator(target)).toBeVisible();
    await expect(page.locator(target)).toHaveJSProperty('open', true);
  });

  test('an open row does not repeat an org the role already names', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    const person = ALL.find((p) => p.org && p.role.toLowerCase().includes(String(p.org).toLowerCase()))!;
    await gotoHydrated(page, `people#person-${person.id}`);
    const role = (await page.locator(`#person-${person.id} [data-row-role]`).textContent()) ?? '';
    expect(role).toContain(person.role);
    expect(role).not.toContain(` · ${person.org}`);
  });

  test('a Featured person says who it is for and when the editors reviewed it', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?start=picks');
    await settled(page);
    const picks = ALL.filter((person) => person.landmark);
    expect(await countOf(page)).toBe(picks.length);
    for (const person of picks.filter((p) => p.landmarkReviewed).slice(0, 3)) {
      const row = page.locator(`#person-${person.id}`);
      await expect(row.locator('[data-row-reason]')).toContainText(person.landmark!);
      await row.locator('> summary').scrollIntoViewIfNeeded();
      await row.locator('> summary').click();
      await expect(row.locator('[data-pick-reviewed] time')).toHaveAttribute('datetime', person.landmarkReviewed!);
    }
  });

  test('every starting-point sentence is written for that person', async () => {
    const starters = ALL.filter((p) => p.startFor);
    expect(starters.length).toBeGreaterThan(10);
    const sentences = starters.map((p) => String(p.startWhy));
    expect(new Set(sentences).size, 'no two share a sentence').toBe(sentences.length);
    for (const [i, why] of sentences.entries()) {
      expect(why.split(/(?<=[.!?])\s+/).filter(Boolean).length, `${starters[i]!.name} needs one sentence`).toBe(1);
      expect(why.length, `${starters[i]!.name}'s line is too long to scan`).toBeLessThan(160);
      expect(why, `${starters[i]!.name} reads as a topic list`).toMatch(/\b(who|whose|that|\w+(?:es|s|ed|ing))\b\s+\w+/);
      expect(why.split(/\s+/).length, `${starters[i]!.name}'s line is too terse`).toBeGreaterThan(11);
    }
  });

  test('People’s dates read one way: "18 Sep 2026", and quoted titles stay as quoted', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people#person-aaron-powell');
    const row = page.locator('#person-aaron-powell');
    const record = row.locator('[data-person-record]');
    await expect(record.locator('li').first()).toBeVisible();
    const checked = row.locator('p[class*="checked_"] time');
    await expect(checked).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
    await expect(checked).toHaveText(/^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/);
    const lines = await record.locator('li').evaluateAll((items) => items.map((li) => li.textContent ?? ''));
    for (const item of byId.get('aaron-powell')!.evidence) {
      expect(lines.some((line) => line.startsWith(datesInProse(item.shows))), item.shows.slice(0, 40)).toBe(true);
    }
  });

  test('a right-to-left title keeps its order inside an English sentence', async ({page}) => {
    const hani = byId.get('hani');
    test.skip(!hani, 'the record this test reads is no longer in the directory');
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people#person-hani');
    const record = page.locator('#person-hani [data-person-record]');
    await expect(record.locator('li').first()).toBeVisible();
    expect(await record.locator('bdi[dir="rtl"]').count(), 'the Arabic titles are isolated').toBeGreaterThan(0);
    const texts = await record.locator('li').evaluateAll((items) => items.map((li) => li.textContent ?? ''));
    for (const item of hani!.evidence) {
      expect(texts.some((text) => text.startsWith(datesInProse(item.shows))), item.shows.slice(0, 40)).toBe(true);
    }
  });

  test('Faces shows the same people as a wall, and a pressed face opens across it', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    await page.getByRole('group', {name: 'Show people as'}).getByRole('button', {name: 'Faces'}).click();
    const first = page.locator('details[id^="person-"]').first();
    const second = page.locator('details[id^="person-"]').nth(1);
    const [a, b] = [await first.boundingBox(), await second.boundingBox()];
    expect(Math.round(a!.y), 'side by side').toBe(Math.round(b!.y));
    expect(a!.width).toBeLessThan(200);
    await expect(page.locator('details[id^="person-"]')).toHaveCount(ALL.length);
    await first.locator('> summary').click();
    await expect(first).toHaveJSProperty('open', true);
    const list = await page.locator('#people-everyone').boundingBox();
    expect((await first.boundingBox())!.width, 'the open face is a full row').toBeGreaterThan(list!.width - 4);
  });
});

test.describe('learning-map routes', () => {
  test('a subject’s route into the learning map lands, and its count is the truth', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    for (const topic of ['ai-evaluation', 'web-development']) {
      await gotoHydrated(page, `people?topic=${topic}`);
      const link = page.locator('main a[href*="/learning?topic="]').first();
      const promised = Number(((await link.textContent()) ?? '').match(/^(\d[\d,]*)/)?.[1]?.replace(/,/g, '') ?? -1);
      expect(promised).toBeGreaterThan(0);
      const href = (await link.getAttribute('href')) ?? '';
      await gotoHydrated(page, href.replace(/^\/ai-coding-for-all\//, ''));
      const shown = Number(((await page.locator('[role="status"]').first().textContent()) ?? '').match(/^(\d[\d,]*)/)?.[1]?.replace(/,/g, '') ?? -1);
      expect(shown, `${href} promised ${promised} and shows ${shown}`).toBe(promised);
    }
  });

  test('a language’s route into the learning map lands, and its count is the truth', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    for (const language of ['es', 'ja']) {
      await gotoHydrated(page, `people?language=${language}`);
      const link = page.locator('main a[href*="/learning?language="]').first();
      const promised = Number(((await link.textContent()) ?? '').match(/\((\d[\d,]*)\)/)?.[1]?.replace(/,/g, '') ?? -1);
      expect(promised).toBeGreaterThan(0);
      const href = (await link.getAttribute('href')) ?? '';
      await gotoHydrated(page, href.replace(/^\/ai-coding-for-all\//, ''));
      const shown = Number(((await page.locator('[role="status"]').first().textContent()) ?? '').match(/^(\d[\d,]*)/)?.[1]?.replace(/,/g, '') ?? -1);
      expect(shown, `${href} promised ${promised} and shows ${shown}`).toBe(promised);
    }
  });
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});

  test('one sticky bar: the Subject select, Filters and the count; the first person on the first screen', async ({page}) => {
    await gotoHydrated(page, 'people');
    const bar = page.locator('[data-people-filter-bar]');
    await expect(page.locator('#people-subject')).toBeVisible();
    await expect(bar.getByRole('button', {name: /^Filters/})).toBeVisible();
    await expect(page.locator('[data-bar-count]')).toBeVisible();
    await expect(page.locator('[data-rail-subjects]')).toBeHidden();
    const first = await page.locator('[data-people-start] details[data-person-id]').first().boundingBox();
    expect(first!.y + 40, 'a face on the first screen').toBeLessThan(844);
    // Stays under the navbar while the list scrolls.
    await page.mouse.wheel(0, 3000);
    await expect.poll(async () => Math.round((await bar.boundingBox())!.y)).toBeLessThanOrEqual(64);
    // A subject from the select.
    await page.locator('#people-subject').selectOption('ai-agents');
    await expect(page).toHaveURL(/topic=ai-agents/);
    await settled(page);
    await expect(page.locator('[data-bar-count]')).toContainText(n(ALL.filter((p) => p.topics.includes('ai-agents')).length));
  });

  test('a row reads: face, name, a two-line role, where and in what language', async ({page}) => {
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    const row = page.locator('details[id^="person-"]').first();
    const id = (await row.getAttribute('data-person-id'))!;
    const person = byId.get(id)!;
    await expect(row.locator('[data-row-role]')).toHaveCSS('-webkit-line-clamp', '2');
    const facts = ((await row.locator('[class*="facts_"]').textContent()) ?? '').replace(/\s+/g, ' ');
    expect(facts.length).toBeGreaterThan(3);
    await expect(row.locator('[data-row-language]').first()).toBeVisible();
    expect(person.languages?.length ?? 1).toBeGreaterThan(0);
    // The follow link lives in the sheet on a phone.
    await expect(page.locator(`li:has(> #person-${id}) [data-row-actions]`)).toBeHidden();
  });

  test('a tap opens the sheet: the name in its header, the follow button first', async ({page}) => {
    await gotoHydrated(page, 'people?start=everyone');
    await settled(page);
    const row = page.locator('details[id^="person-"]').first();
    const person = byId.get((await row.getAttribute('data-person-id'))!)!;
    await row.locator('> summary').tap();
    const sheet = page.locator('[data-map-sheet]');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('role', 'dialog');
    await expect(sheet.locator('[data-map-card-title]')).toHaveText(person.name);
    const links = sheet.locator('ul[aria-label^="Where"] a');
    await expect(links.first()).toHaveAttribute('href', person.links[person.primaryPlatform]!);
    await sheet.getByRole('button', {name: /Close/}).tap();
    await expect(sheet).toHaveCount(0);
  });

  test('Filters opens the drawer with Where, Language and Kind', async ({page}) => {
    await gotoHydrated(page, 'people');
    await page.locator('[data-people-filter-bar]').getByRole('button', {name: /^Filters/}).tap();
    const drawer = page.getByRole('dialog', {name: 'Filters'});
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('heading', {name: 'Where'})).toBeVisible();
    await expect(drawer.getByRole('heading', {name: 'Language'})).toBeVisible();
    await expect(drawer.locator('#people-type-drawer')).toBeVisible();
    await drawer.locator('button[data-filter="platform:youtube"]').tap();
    await drawer.getByRole('button', {name: /^Show /}).tap();
    await expect(drawer).toBeHidden();
    await settled(page);
    await expect(page.locator('[data-bar-count]')).toContainText(n(ALL.filter((p) => p.links.youtube).length));
  });

  test('nothing ends past the screen edge, at 320px or at 200% text', async ({page}) => {
    for (const [width, route] of [[320, 'people?topic=ai-evaluation'], [390, 'people?topic=ai-evaluation'], [360, 'people']] as const) {
      await page.setViewportSize({width, height: 844});
      await gotoHydrated(page, route);
      await settled(page);
      for (const scale of ['100%', '200%']) {
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), scale);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${width}px, ${scale} text, /${route}: no sideways scroll`).toBeLessThanOrEqual(0);
      }
    }
  });
});

test.describe('arriving', () => {
  test('a value the page does not know is dropped, not drawn as an empty list', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await gotoHydrated(page, 'people?topic=bogus-topic');
    await expect(page.locator('#people-list-title')).toHaveText('Start here');
    await expect(page).not.toHaveURL(/bogus/);
    await expect(page.locator('[data-people-filter-bar] button[data-filter^="platform:"]').first()).toBeVisible();
    await gotoHydrated(page, 'people?topic=ai-agents&platform=nowhere&language=xx');
    await settled(page);
    await expect(page).toHaveURL(/\?topic=ai-agents$/);
    expect(await countOf(page)).toBe(ALL.filter((person) => person.topics.includes('ai-agents')).length);
  });

  test('a #person- link into a subject that leaves them out opens them under everyone', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    const outside = ALL.find((person) => !person.topics.includes('ai-evaluation'))!;
    await gotoHydrated(page, `people?topic=ai-evaluation#person-${outside.id}`);
    await expect(page.locator(`#person-${outside.id}`)).toHaveJSProperty('open', true);
    await expect(page.locator('#people-list-title')).toHaveText('Everyone');
  });

  // Also on a processor four times slower, where hydration takes seconds:
  // a timed fallback that showed Start here first jumped there (CLS 0.45)
  // and passed on a fast machine.
  for (const rate of [1, 4]) {
    test(`a filtered address draws its view without the page jumping (CPU x${rate})`, async ({page, browserName}) => {
      test.skip(rate > 1 && browserName !== 'chromium', 'CPU throttling is a Chromium DevTools feature');
      test.setTimeout(90_000);
      await page.setViewportSize({width: 1440, height: 900});
      if (rate > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate});
      await page.addInitScript(() => {
        (window as unknown as {shift: number}).shift = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<PerformanceEntry & {value: number; hadRecentInput: boolean}>) {
            if (!entry.hadRecentInput) (window as unknown as {shift: number}).shift += entry.value;
          }
        }).observe({type: 'layout-shift', buffered: true});
      });
      await page.goto('people?platform=youtube&language=es');
      await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 60_000});
      await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0, {timeout: 30_000});
      await expect(page.locator('html')).not.toHaveAttribute('data-people-arriving', /.*/, {timeout: 30_000});
      await page.waitForTimeout(500);
      const shift = await page.evaluate(() => (window as unknown as {shift: number}).shift);
      expect(shift, 'cumulative layout shift').toBeLessThan(0.1);
    });
  }

  test('a #person- address opens the row where it lands, without the page jumping', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.addInitScript(() => {
      (window as unknown as {shift: number}).shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<PerformanceEntry & {value: number; hadRecentInput: boolean}>) {
          if (!entry.hadRecentInput) (window as unknown as {shift: number}).shift += entry.value;
        }
      }).observe({type: 'layout-shift', buffered: true});
    });
    await gotoHydrated(page, 'people#person-andrej-karpathy');
    const row = page.locator('details#person-andrej-karpathy');
    await expect(row).toHaveAttribute('open', '');
    await expect(row.locator('[data-person-record] li').first()).toBeVisible();
    // The list waited hidden while the row opened; the keyboard is on it once it shows.
    await expect(row.locator('> summary')).toBeFocused();
    await page.waitForTimeout(800);
    const shift = await page.evaluate(() => (window as unknown as {shift: number}).shift);
    expect(shift, 'cumulative layout shift').toBeLessThan(0.1);
  });

  // Arriving restyles nothing it need not (2026-11-12): the stylesheet holds
  // the real heights of the list's header, the phone's bar and the navbar,
  // so a usual visit writes none of them on <main> or <html> (a custom
  // property there restyled all 33,000 elements, 250ms and more of
  // hydration), and the rows share one size container, not one each.
  test('a usual arrival writes no heights on <main> or <html>, and the rows share one container', async ({browser}) => {
    for (const options of [{viewport: {width: 1440, height: 900}}, {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      await gotoHydrated(page, 'people');
      await page.waitForTimeout(300);
      const state = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('li[data-person-row]')];
        let box = rows[0]!.parentElement;
        while (box && getComputedStyle(box).containerName !== 'person-row') box = box.parentElement;
        return {
          main: document.querySelector('main')!.style.cssText,
          html: document.documentElement.style.getPropertyValue('--ifm-navbar-height'),
          rowContainers: rows.filter((row) => getComputedStyle(row).containerType !== 'normal').length,
          oneContainerHoldsEveryRow: Boolean(box && box.querySelectorAll('li[data-person-row]').length === rows.length),
        };
      });
      expect(state, `${options.viewport.width}px`).toEqual({main: '', html: '', rowContainers: 0, oneContainerHoldsEveryRow: true});
      await context.close();
    }
  });
});

test.describe('large text on a wide screen', () => {
  test('at 200% nothing scrolls sideways, and the header lets go rather than fill the screen', async ({page}) => {
    for (const width of [1440, 1024]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'people?start=everyone');
      await settled(page);
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
        .toBeLessThanOrEqual(0);
      const head = page.locator('[data-people-list-head]');
      const height = (await head.boundingBox())!.height;
      if (height > 900 / 5) await expect(head).toHaveCSS('position', 'static');
      // No control is cut: the search box is as tall as its text needs.
      const search = await page.locator('#people-search').evaluate((input) => [input.scrollHeight, input.clientHeight]);
      expect(search[0]).toBeLessThanOrEqual(search[1] + 1);
    }
  });

  test('from 997 to 1199px the header stays one row: Kind waits in the rail', async ({page}) => {
    for (const width of [1024, 1280]) {
      await page.setViewportSize({width, height: 900});
      await gotoHydrated(page, 'people?topic=ai-evaluation');
      await settled(page);
      expect((await page.locator('[data-people-list-head]').boundingBox())!.height, `${width}px`).toBeLessThanOrEqual(50);
    }
    await expect(page.locator('#people-type')).toBeVisible();
    await page.setViewportSize({width: 1024, height: 900});
    await expect(page.locator('#people-type')).toBeHidden();
    await expect(page.locator('[data-people-filter-bar] #people-type-drawer')).toBeVisible();
  });
});

test('headings run in order, without skipping a level', async ({page}) => {
  for (const route of ['people', 'people?topic=ai-evaluation']) {
    await gotoHydrated(page, route);
    await settled(page);
    const levels = await page.locator('main :is(h1, h2, h3, h4)').evaluateAll((nodes) =>
      nodes.filter((node) => (node as HTMLElement).offsetParent !== null || getComputedStyle(node).position === 'sticky').map((node) => Number(node.tagName.slice(1))),
    );
    expect(levels[0]).toBe(1);
    for (let index = 1; index < levels.length; index += 1) {
      expect(levels[index]! - levels[index - 1]!, `${route}: h${levels[index - 1]} to h${levels[index]}`).toBeLessThanOrEqual(1);
    }
  }
});
