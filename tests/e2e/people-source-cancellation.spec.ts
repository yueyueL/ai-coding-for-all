import {test, expect, chromium, webkit} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {gotoHydrated} from './helpers';
import {peopleEvidenceBucket} from '../../plugins/lib/people-evidence-buckets';
import type {Person} from '../../src/lib/peopleFilter';
const people = (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/people.json'), 'utf8')) as {people: Person[]}).people;
const first = people.find((person) => person.id === 'andrej-karpathy')!;
const firstBucket = peopleEvidenceBucket(first.id);
const next = people.find((person) => peopleEvidenceBucket(person.id) !== firstBucket)!;
const bodyChunk = /\/people-evidence\.[^/]+\.js$/;
const searchChunk = /\/people-search-words\.[^/]+\.js$/;
for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name} an earlier People bucket cannot replace the current card's failure and retry`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    let release = () => {};
    const gate = new Promise<void>((resolve) => {release = resolve;});
    try {
      const page = await context.newPage();
      let firstRequests = 0, nextRequests = 0, searches = 0;
      page.on('request', (request) => {if (searchChunk.test(new URL(request.url()).pathname)) searches += 1;});
      await page.route(bodyChunk, async (route) => {
        if (new URL(route.request().url()).pathname.includes(`/people-evidence.${firstBucket}.`)) {
          firstRequests += 1;
          await gate;
          await route.continue().catch(() => {});
        } else if (++nextRequests === 1) await route.abort('failed');
        else await route.continue();
      });
      await gotoHydrated(page, `people#person-${first.id}`);
      const firstCard = page.getByRole('dialog', {name: first.name, exact: true});
      await expect(firstCard).toBeVisible();
      await expect.poll(() => firstRequests).toBe(1);
      await page.evaluate((id) => {window.location.hash = `person-${id}`;}, next.id);
      const card = page.getByRole('dialog', {name: next.name, exact: true});
      await expect(card).toBeVisible();
      // "On the record" is open on the card since 2026-10-26 (it was behind a
      // "Why this person is listed" disclosure; e2e-fix 2026-10-26).
      const sources = card.getByRole('region', {name: `${next.name} on the record`});
      await expect(sources).toContainText('Sources did not load');
      const oldResponse = page.waitForResponse((response) => new URL(response.url()).pathname.includes(`/people-evidence.${firstBucket}.`));
      release();
      await (await oldResponse).finished();
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await expect(firstCard).toHaveCount(0);
      await expect(sources).toContainText('Sources did not load');
      await sources.getByRole('button', {name: 'Retry loading sources', exact: true}).tap();
      await expect(sources.locator('ul li')).toHaveCount(next.evidence!.length);
      expect(await sources.locator('ul li a').evaluateAll((links) => links.map((link) => link.getAttribute('href'))))
        .toEqual(next.evidence!.map((item) => item.url));
      await page.goBack();
      await expect(firstCard).toBeVisible();
      const firstSources = firstCard.getByRole('region', {name: `${first.name} on the record`});
      await expect(firstSources.locator('ul li')).toHaveCount(first.evidence!.length);
      expect(await firstSources.locator('ul li a').evaluateAll((links) => links.map((link) => link.getAttribute('href'))))
        .toEqual(first.evidence!.map((item) => item.url));
      expect(firstRequests, 'Back consumes the completed module rather than another download').toBe(1);
      expect(nextRequests).toBe(2);
      expect(searches).toBe(0);
    } finally {
      release();
      await context.close();
      await browser.close();
    }
  });
}
