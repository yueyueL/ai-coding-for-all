import {test, expect, chromium, webkit} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {gotoHydrated} from './helpers';
import {matchesQuery, TOPIC_LABELS} from '../../src/lib/landscapeFilter';
import {personHaystack, type Person} from '../../src/lib/peopleFilter';

const people = (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/people.json'), 'utf8')) as {people: Person[]}).people;
const evidenceChunk = /\/people-evidence\.[^/]+\.js$/;
const searchChunk = /\/people-search-words\.[^/]+\.js$/;
const evidenceQuery = 'backpropagation';
const expectedIds = people.filter((person) => matchesQuery(personHaystack(person, TOPIC_LABELS), evidenceQuery)).map((person) => person.id).sort();
const example = people.find((person) => person.id === 'andrej-karpathy')!;

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name} People source text waits for intent, then retains complete evidence search`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    let release = () => {};
    const gate = new Promise<void>((resolve) => {release = resolve;});
    try {
      const page = await context.newPage();
      let requests = 0;
      let bodyRequests = 0;
      page.on('request', (request) => {if (evidenceChunk.test(new URL(request.url()).pathname)) bodyRequests += 1;});
      await page.route(searchChunk, async (route) => {
        requests += 1;
        await gate;
        await route.continue().catch(() => {});
      });
      await gotoHydrated(page, 'people');
      await page.locator('#people-search').focus();
      await page.getByRole('button', {name: /^Filters/}).click();
      const drawer = page.getByRole('dialog', {name: 'Filters', exact: true});
      // Where is a list of toggles since 2026-11-11: on, then off again.
      await drawer.locator('button[data-filter="platform:youtube"]').click();
      await drawer.locator('button[data-filter="platform:youtube"]').click();
      await drawer.getByRole('button', {name: 'Close filters', exact: true}).click();
      // Idle is the behavior under test. Exceed the old requestIdleCallback
      // deadline (4s) and WebKit's old timer fallback (1.5s), without typing
      // or opening a person's details.
      await page.waitForTimeout(4500);
      expect(requests, 'idle, focus and facet browsing must not download source search data').toBe(0);
      expect(bodyRequests).toBe(0);
      const response = page.waitForResponse((value) => searchChunk.test(new URL(value.url()).pathname));
      await page.locator('#people-search').fill(evidenceQuery);
      await expect.poll(() => requests).toBe(1);
      await expect(page.getByText('Looking in sources…')).toBeVisible();
      await expect(page.locator('#person-andrej-karpathy')).toHaveCount(0);
      release();
      await (await response).finished();
      await expect(page.getByText('Looking in sources…')).toHaveCount(0);
      await expect.poll(async () => page.locator('details[data-person-id]').evaluateAll((elements) =>
        [...new Set(elements.map((element) => element.getAttribute('data-person-id')))].sort(),
      )).toEqual(expectedIds);
      expect(bodyRequests, 'text search must not download full source bodies').toBe(0);
      expect(expectedIds, 'the fixture exercises a term present only in Karpathy’s evidence').toContain(example.id);
    } finally {
      release();
      await context.close();
      await browser.close();
    }
  });

  test(`${name} an explicitly opened People card can recover a failed source download`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 360, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      let attempts = 0;
      await page.route(evidenceChunk, async (route) => {
        if (++attempts === 1) await route.abort('failed');
        else await route.continue();
      });
      // Opened the way a phone reader meets Karpathy since 2026-11-11: an
      // old link to the "How LLMs work" lane opens that subject, whose
      // suggested starting points lead it.
      await gotoHydrated(page, 'people?start=learn-ai');
      await page.locator(`[data-subject-starts] details[data-row-key="starts:${example.id}"] > summary`).tap();
      const card = page.getByRole('dialog', {name: example.name, exact: true});
      // "On the record" is open on the card since 2026-10-26 (it was behind a
      // "Why this person is listed" disclosure).
      const sources = card.getByRole('region', {name: `${example.name} on the record`});
      await expect(sources).toContainText('Sources did not load');
      await expect(card.getByRole('link', {name: 'permanent link', exact: true})).toHaveAttribute('href', new RegExp(`/people/evidence/#${example.id}$`));
      const retry = sources.getByRole('button', {name: 'Retry loading sources', exact: true});
      await expect(retry).toBeVisible();
      expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await retry.focus();
      await retry.press('Enter');
      await expect(sources.locator('ul li')).toHaveCount(example.evidence!.length);
      expect(await sources.locator('ul li a').evaluateAll((links) => links.map((link) => link.getAttribute('href'))))
        .toEqual(example.evidence!.map((item) => item.url));
      await expect(sources, 'focus stays on the record it reloaded').toBeFocused();
      expect(attempts).toBe(2);
      await card.locator('[data-map-sheet-close]').click();
      await expect(card).toHaveCount(0);
    } finally {
      await context.close();
      await browser.close();
    }
  });

  test(`${name} a failed People source search is explicit and retryable`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    try {
      const page = await context.newPage();
      let attempts = 0;
      await page.route(searchChunk, async (route) => {
        if (++attempts === 1) await route.abort('failed');
        else await route.continue();
      });
      await gotoHydrated(page, 'people');
      await page.locator('#people-search').fill(evidenceQuery);
      await expect(page.getByText('Sources did not load; showing profile matches only.')).toBeVisible();
      await expect(page.locator('main')).not.toContainText('Nobody matches that yet');
      const retry = page.getByRole('button', {name: 'Retry source search', exact: true});
      const box = await retry.boundingBox();
      expect(box!.x, 'the recovery action starts inside the viewport').toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, 'the recovery action must not trail an unwrapped status off screen').toBeLessThanOrEqual(390);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      await retry.focus();
      await retry.press('Enter');
      await expect(page.getByText('Sources did not load; showing profile matches only.')).toHaveCount(0);
      await expect.poll(async () => page.locator('details[data-person-id]').evaluateAll((elements) =>
        [...new Set(elements.map((element) => element.getAttribute('data-person-id')))].sort(),
      )).toEqual(expectedIds);
      await expect(page.locator('#people-search')).toBeFocused();
      expect(attempts).toBe(2);
    } finally {
      await context.close();
      await browser.close();
    }
  });
}
