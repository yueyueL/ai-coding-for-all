import {test, expect, chromium, webkit, type Page} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {gotoHydrated} from './helpers';
import {TOPIC_LABELS} from '../../src/lib/landscapeFilter';
import {EMPTY_QUERY, PERSON_TYPE_LABELS, facetCounts, selectPeople, type Person} from '../../src/lib/peopleFilter';
import {peopleEvidenceBucket} from '../../plugins/lib/people-evidence-buckets';

const people = (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/people.json'), 'utf8')) as {people: Person[]}).people;
const example = people.find((person) => person.id === 'andrej-karpathy')!;
const bucket = peopleEvidenceBucket(example.id);
const sameBucket = people.find((person) => person.id !== example.id && peopleEvidenceBucket(person.id) === bucket)!;
const otherBucket = people.find((person) => peopleEvidenceBucket(person.id) !== bucket)!;
const bodyChunk = /\/people-evidence\.[^/]+\.js$/;
const searchChunk = /\/people-search-words\.[^/]+\.js$/;
const evidenceQuery = 'backpropagation';
const expectedIds = selectPeople(people, {...EMPTY_QUERY, search: evidenceQuery}, TOPIC_LABELS).map((person) => person.id).sort();
// A facet option that is drawn at every count, so its "(0)" is visible too:
// the Kind of person select lists every kind (the Topic, Language and
// Platform selects drop an option nobody is left under).
const kindOption = '#people-type option[value="educator"]';
const kindText = (count: number) => `${PERSON_TYPE_LABELS.educator} (${count})`;
const kindCount = facetCounts(people, {...EMPTY_QUERY, search: evidenceQuery}, 'personType', TOPIC_LABELS).get('educator') ?? 0;
const ids = (page: Page) => page.locator('details[data-person-id]').evaluateAll((elements) =>
  [...new Set(elements.map((element) => element.getAttribute('data-person-id')))].sort());
// "On the record" is open on the card since 2026-10-26 (design-led pages): it
// was behind a "Why this person is listed" disclosure. Same list, same
// bucketed download, same failure and retry (e2e-fix 2026-10-26).
async function cardSources(page: Page, person: Person) {
  const card = page.getByRole('dialog', {name: person.name, exact: true});
  await expect(card).toBeVisible();
  const sources = card.getByRole('region', {name: `${person.name} on the record`});
  await expect(sources).toBeVisible();
  return {card, sources};
}
async function expectSources(page: Page, person: Person) {
  const {sources} = await cardSources(page, person);
  await expect(sources.locator('ul li')).toHaveCount(person.evidence!.length);
  expect(await sources.locator('ul li a').evaluateAll((links) => links.map((link) => link.getAttribute('href'))))
    .toEqual(person.evidence!.map((item) => item.url));
}

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name} People cards download one stable source bucket and reuse it across fragment Back`, async ({baseURL}, testInfo) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      const requests: string[] = [];
      const sizes: Array<Promise<{url: string; raw: number; gzip6: number}>> = [];
      page.on('request', (request) => {
        if (bodyChunk.test(new URL(request.url()).pathname) || searchChunk.test(new URL(request.url()).pathname)) requests.push(request.url());
      });
      page.on('response', (response) => {
        if (bodyChunk.test(new URL(response.url()).pathname)) sizes.push(response.body().then((bytes) =>
          ({url: response.url(), raw: bytes.length, gzip6: gzipSync(bytes, {level: 6}).length})));
      });
      await gotoHydrated(page, `people#person-${example.id}`);
      await expectSources(page, example);
      expect(requests).toHaveLength(1);
      expect(new URL(requests[0]).pathname).toMatch(new RegExp(`/people-evidence\\.${bucket}\\.[^/]+\\.js$`));
      // These are native fragment destinations also reached by shared profile
      // links. They exercise the existing reveal path without a text query,
      // which would deliberately request the separate search projection.
      await page.evaluate((id) => {window.location.hash = `person-${id}`;}, sameBucket.id);
      await expectSources(page, sameBucket);
      expect(requests, 'another card in the same bucket uses the completed module').toHaveLength(1);
      await page.evaluate((id) => {window.location.hash = `person-${id}`;}, otherBucket.id);
      await expectSources(page, otherBucket);
      expect(requests).toHaveLength(2);
      await page.goBack();
      await expectSources(page, sameBucket);
      expect(requests, 'fragment Back reuses the cached source bucket').toHaveLength(2);
      expect(requests.some((url) => searchChunk.test(new URL(url).pathname))).toBe(false);
      const bytes = await Promise.all(sizes);
      expect(bytes.every((row) => row.raw < 200_000), 'a first card must not carry the full directory source asset').toBe(true);
      fs.writeFileSync(testInfo.outputPath('source-transfer.json'), JSON.stringify(bytes, null, 2));
    } finally {
      await context.close();
      await browser.close();
    }
  });

  test(`${name} complete People source search survives a failed card bucket and retries only that body`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 360, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      let searchRequests = 0, bodyAttempts = 0;
      page.on('request', (request) => {if (searchChunk.test(new URL(request.url()).pathname)) searchRequests += 1;});
      await page.route(bodyChunk, async (route) => {
        if (++bodyAttempts === 1) await route.abort('failed');
        else await route.continue();
      });
      await gotoHydrated(page, 'people');
      await page.locator('#people-search').fill(evidenceQuery);
      await expect.poll(() => ids(page)).toEqual(expectedIds);
      expect(searchRequests).toBe(1);
      expect(bodyAttempts, 'a source-text query does not download full source lists').toBe(0);
      await page.locator(`#person-${example.id} > summary`).tap();
      const {card, sources} = await cardSources(page, example);
      await expect(sources).toContainText('Sources did not load');
      expect(await ids(page)).toEqual(expectedIds);
      await expect(page.getByText('showing profile matches only')).toHaveCount(0);
      const retry = sources.getByRole('button', {name: 'Retry loading sources', exact: true});
      expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await retry.tap();
      await expectSources(page, example);
      expect(bodyAttempts).toBe(2);
      expect(searchRequests).toBe(1);
      await card.locator('[data-map-sheet-close]').tap();
      await expect(page.locator('#people-search')).toHaveValue(evidenceQuery);
      await expect(page.locator(kindOption)).toHaveText(kindText(kindCount));
    } finally {
      await context.close();
      await browser.close();
    }
  });

  test(`${name} cached People card bodies cannot leak into a failed profile-only source search`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      let bodyRequests = 0, searchAttempts = 0;
      page.on('request', (request) => {if (bodyChunk.test(new URL(request.url()).pathname)) bodyRequests += 1;});
      await page.route(searchChunk, async (route) => {
        if (++searchAttempts === 1) await route.abort('failed');
        else await route.continue();
      });
      await gotoHydrated(page, `people#person-${example.id}`);
      await expectSources(page, example);
      await page.getByRole('dialog', {name: example.name, exact: true}).locator('[data-map-sheet-close]').tap();
      expect(bodyRequests).toBe(1);
      await page.locator('#people-search').fill(evidenceQuery);
      await expect(page.getByText('showing profile matches only')).toBeVisible();
      await expect(page.locator('details[data-person-id]')).toHaveCount(0);
      await expect(page.locator(kindOption)).toHaveText(kindText(0));
      await page.getByRole('button', {name: 'Retry source search', exact: true}).tap();
      await expect.poll(() => ids(page)).toEqual(expectedIds);
      await expect(page.locator(kindOption)).toHaveText(kindText(kindCount));
      await page.locator(`#person-${example.id} > summary`).tap();
      await expectSources(page, example);
      expect(bodyRequests, 'retrying search does not re-fetch a completed card bucket').toBe(1);
      expect(searchAttempts).toBe(2);
    } finally {
      await context.close();
      await browser.close();
    }
  });
}
