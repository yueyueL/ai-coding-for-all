import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';
import fs from 'node:fs';
import path from 'node:path';

// The fifteen questions /people exists to answer.
//
// Every other spec here pins a mechanism — a filter narrows, a band renders,
// an axis regroups. This one asks whether a person can get an ANSWER, by the
// route a reader would actually take, and it fails when the answer is empty,
// unreachable, or so large it is not an answer.
//
// The bar for "usable" is deliberately low and explicit: the reader reaches a
// non-empty result of a scannable size without opening the schema, typing an
// id, or knowing the vocabulary. Where a journey needs a specific person to be
// findable, it names one.

const people = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'data', 'people.json'), 'utf8'),
) as {people: Array<Record<string, any>>};

const SCANNABLE = 220; // more than this on screen at once is a list, not an answer

/** The list header's count, "61 people", once the deferred list has caught
 * up with the controls (CHANGED 2026-11-11: the page is "People to follow",
 * a rail of subjects, places and languages beside one list). */
async function shown(page: any): Promise<number> {
  await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
  const text = ((await page.locator('[data-people-count]').textContent()) ?? '').trim();
  return Number(/^(\d[\d,]*)/.exec(text)?.[1]?.replace(/,/g, '') ?? '-1');
}

/** A subject in the rail: a topic key, or `never`, `picks`, `everyone`. */
const subject = (page: any, key: string) => page.locator(`[data-rail-subjects] a[data-subject="${key}"]`);
/** A Where or Language toggle in the rail. */
const toggle = (page: any, field: string, value: string) =>
  page.locator(`[data-people-filter-bar] button[data-filter="${field}:${value}"]`);
/** Region and the two yes-or-no filters wait under one disclosure. */
async function more(page: any): Promise<void> {
  const summary = page.locator('summary', {hasText: 'Region and more'});
  if (!(await summary.locator('xpath=..').evaluate((details: HTMLDetailsElement) => details.open))) await summary.click();
}

test('1. good starting people for AI coding', async ({page}) => {
  await gotoHydrated(page, 'people');

  // The first answer needs no interaction at all: the page opens on Start
  // here, each subject's suggested starting points with the editor's reason,
  // Coding with AI among the first.
  const inLane = (key: string) => people.people.filter((p) => (p.startFor ?? []).includes(key));
  const block = page.locator('[data-start-block="ai-assisted-coding"]');
  await expect(block).toBeVisible();
  const rows = block.locator('details[data-person-id]');
  expect(await rows.count(), 'a few to start with').toBeGreaterThan(1);
  const sentence = ((await rows.first().locator('[data-row-reason]').textContent()) ?? '').trim();
  expect(sentence.length, 'and each says why it is a place to start').toBeGreaterThan(40);
  await expect(block.locator('li [data-row-actions] a[data-primary-link]').first()).toHaveAttribute('href', /^https?:/);

  // A subject from the rail: its starting points first, then everyone in it.
  await subject(page, 'ai-safety-security').click();
  const starts = page.locator('[data-subject-starts] details[data-person-id]');
  await expect(starts).toHaveCount(inLane('security').length);
  expect(await shown(page)).toBeGreaterThan(inLane('security').length);
  // The llama.cpp maintainer is reachable through search.
  await subject(page, 'everyone').click();
  await page.locator('#people-search').fill('Gerganov');
  await expect(page.locator('[id^="person-"]').first()).toBeVisible();
});

test('2. coding-agent experiments on X', async ({page}) => {
  await gotoHydrated(page, 'people');
  // The 'AI coding experimenters' chip was retired on 2026-09-24 with the
  // other presets; the controls it combined answer this directly: the topic,
  // the platform, and working engineers (since 2026-10-22 the page has no
  // "Why follow" select to say "build").
  await subject(page, 'ai-assisted-coding').click();
  await toggle(page, 'platform', 'x').click();
  await page.locator('#people-type').selectOption('builder');
  const n = await shown(page);
  expect(n).toBeGreaterThan(5);
  expect(n).toBeLessThan(SCANNABLE);
});

test('3. who to watch on YouTube', async ({page}) => {
  await gotoHydrated(page, 'people');
  // A topic + the YouTube chip, which is what the retired 'YouTube
  // explainers' preset combined.
  await subject(page, 'llm-foundations').click();
  await toggle(page, 'platform', 'youtube').click();
  const n = await shown(page);
  expect(n).toBeGreaterThan(20);
  const everyone = people.people.filter((p) => Boolean(p.links.youtube)).length;
  expect(n).toBeLessThanOrEqual(everyone);
});

test('4. technical bloggers', async ({page}) => {
  await gotoHydrated(page, 'people');
  // The platform chip answers this; a 'Technical bloggers' starting point with
  // the identical query and count was removed on 2026-09-23.
  await toggle(page, 'platform', 'blog').click();
  expect(await shown(page)).toBeGreaterThan(20);
});

test('5. maintainers of open-source tools', async ({page}) => {
  await gotoHydrated(page, 'people');
  await page.locator('#people-type').selectOption('maintainer');
  const n = await shown(page);
  expect(n).toBeGreaterThan(20);
  // Named check: the llama.cpp maintainer must be reachable this way.
  await page.locator('#people-search').fill('Gerganov');
  await expect(page.locator('[id^="person-"]').first()).toBeVisible();
});

test('6. who explains security practically', async ({page}) => {
  await gotoHydrated(page, 'people');
  // The subject: its starting points, then everyone who covers it.
  await subject(page, 'ai-safety-security').click();
  const n = await shown(page);
  expect(n).toBeGreaterThan(10);
  expect(n).toBeLessThan(SCANNABLE);
});

test('7. who tracks new releases', async ({page}) => {
  await gotoHydrated(page, 'people');
  // Journalists and analysts, whose job is reporting what shipped (the page
  // has no "Why follow" select since 2026-10-22); an old ?purpose=keep-up
  // link still keeps the people who publish to keep readers up to date.
  await page.locator('#people-type').selectOption('writer');
  expect(await shown(page)).toBeGreaterThan(20);
  await gotoHydrated(page, 'people?purpose=keep-up');
  expect(await shown(page)).toBeGreaterThan(20);
});

test('8. who talks about product direction', async ({page}) => {
  await gotoHydrated(page, 'people');
  // No chip for this one by design; it is a kind of person.
  await page.locator('#people-type').selectOption('founder');
  const n = await shown(page);
  expect(n, 'founders who publish release and direction news').toBeGreaterThan(2);
});

test.describe('9-11. publishing in a language I read', () => {
  for (const [label, code, floor] of [
    ['Chinese', 'zh-Hans', 8],
    ['Japanese', 'ja', 8],
    ['Spanish', 'es', 6],
    ['Portuguese', 'pt', 6],
  ] as Array<[string, string, number]>) {
    test(`${label}`, async ({page}) => {
      await gotoHydrated(page, 'people');
      // One visible step: the rail names the eight largest languages by
      // their own names (2026-11-11).
      await expect(toggle(page, 'language', code)).toBeVisible();
      await toggle(page, 'language', code).click();
      const n = await shown(page);
      expect(n, `${label} creators`).toBeGreaterThanOrEqual(floor);
    });
  }
});

test('12. who is useful in my region', async ({page}) => {
  await gotoHydrated(page, 'people');
  await more(page);
  for (const region of ['africa', 'south-asia', 'southeast-asia', 'latin-america']) {
    await page.locator('#people-region').selectOption(region);
    expect(await shown(page), `${region} must not be empty`).toBeGreaterThan(5);
  }
});

test('13. smaller voices I would otherwise miss', async ({page}) => {
  await gotoHydrated(page, 'people');
  // A measured band now: 'Smaller or unmeasured' mixed under-10k with the
  // unmeasured, some of whom are among the most followed people here.
  await more(page);
  await page.locator('#people-smaller').check();
  const n = await shown(page);
  expect(n).toBeGreaterThan(30);
  expect(n).toBe(people.people.filter((p) => p.reach === 'under-10k').length);
  // And they are not all bunched at the end of the list: the first letter a
  // reader meets must hold some of them.
  const firstGroup = page.locator('#people-everyone section').first();
  expect(await firstGroup.locator('[id^="person-"]').count()).toBeGreaterThan(0);
});

test('14. who is similar to this person', async ({page}) => {
  await gotoHydrated(page, 'people');
  // Check a well-known name and a niche one; both must offer real neighbours.
  for (const id of ['simon-willison', 'jade-abbott']) {
    const tile = page.locator(`#person-${id}`);
    if ((await tile.count()) === 0) continue;
    await tile.locator('summary').first().click();
    const similar = tile.locator('[class*="similar_"] a[href^="#person-"]');
    expect(await similar.count(), `${id} has no similar people`).toBeGreaterThanOrEqual(2);
    const href = (await similar.first().getAttribute('href')) ?? '';
    await expect(page.locator(href)).toHaveCount(1);
    await tile.locator('summary').first().click();
  }
});

test('15. resources related to this person', async ({page}) => {
  await gotoHydrated(page, 'people');
  const tile = page.locator('[id^="person-"]').first();
  await tile.locator('summary').first().click();
  // Since 2026-09-23 the Resources chips open the learning map, whose
  // topic view is resources only; the Landscape's mixed tools, courses and
  // grants for one topic answered a different question.
  const route = tile.locator('a[href*="/learning?topic="]').first();
  await expect(route).toBeVisible();
  // It says where it goes and how much is there, rather than being a bare tag.
  // The lead reads "Learn these topics", not "Resources", since the People
  // editor's 2026-09-24 pass (people.tsx says why: the row above it holds what
  // this person MADE, and under two names that did not say which was which
  // the rows looked alike). The property is the same: a named route to the
  // learning map, with the number of things to learn from behind it.
  await expect(tile.getByText('Topics, on the Learning map')).toBeVisible();
  // CHANGED 2026-11-12: the number says what it counts ("505 to learn
  // from"), because the rail counts people under the same topic names and a
  // bare number beside "Coding with AI" read as a second people count.
  await expect(
    tile.locator('a[href*="/learning?topic="] [class*="chipCount"]').first(),
    'each route says how much is behind it, and what',
  ).toHaveText(/^[\d,]+ to learn from$/);
  const href = (await route.getAttribute('href')) ?? '';
  expect(href).toMatch(/\/learning\?topic=[a-z-]+$/);
});
