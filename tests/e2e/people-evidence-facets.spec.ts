import {test, expect, chromium, webkit} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {gotoHydrated} from './helpers';
import {TOPIC_LABELS} from '../../src/lib/landscapeFilter';
import {EMPTY_QUERY, facetCounts, selectPeople, type Person, type PeopleQuery} from '../../src/lib/peopleFilter';

const people = (JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/people.json'), 'utf8')) as {people: Person[]}).people;
const sourceQuery = {...EMPTY_QUERY, search: 'backpropagation'};
const evidenceChunk = /\/people-(?:evidence|search-words)\.[^/]+\.js$/;
// The page's five facets, and where each prints its counts since 2026-11-11
// ("People to follow"): the topics in the Subject select (and the rail),
// Where and Language as the rail's toggles, Kind and Region as selects.
const facetControls: Array<[(key: string) => string, keyof PeopleQuery]> = [
  [(key) => `#people-subject option[value="${key}"]`, 'topic'],
  [(key) => `button[data-filter="language:${key}"]`, 'language'],
  [(key) => `button[data-filter="platform:${key}"]`, 'platform'],
  [(key) => `#people-type option[value="${key}"]`, 'personType'],
  [(key) => `#people-region option[value="${key}"]`, 'region'],
];
/** A count as the page prints it: in brackets in an option, bare in the rail. */
const printed = (selector: string, count: number) => (selector.includes('option') ? `(${count})` : String(count));
const expectedIds = selectPeople(people, sourceQuery, TOPIC_LABELS).map((person) => person.id).sort();

for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]] as const) {
  test(`${name} People facet counts refresh when an evidence-only search completes`, async ({baseURL}) => {
    const browser = await engine.launch();
    const context = await browser.newContext({baseURL, viewport: {width: 390, height: 844},
      isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
    let release = () => {};
    const gate = new Promise<void>((resolve) => {release = resolve;});
    try {
      const page = await context.newPage();
      let requests = 0;
      await page.route(evidenceChunk, async (route) => {
        requests += 1;
        await gate;
        await route.continue().catch(() => {});
      });
      await gotoHydrated(page, 'people');
      await page.locator('#people-search').fill(sourceQuery.search);
      await expect.poll(() => requests).toBe(1);
      await expect(page.getByText('Looking in sources…')).toBeVisible();
      // Wait for the deferred query to reach the controls before releasing the
      // source response. The profile alone has no match for this fixture.
      // The Kind of person select draws every kind at every count, so its
      // "(0)" is on the page (the Topic select drops an empty topic).
      await expect(page.locator('#people-type option[value="educator"]')).toHaveText(/\(0\)$/);
      await expect(page.locator('details[data-person-id]')).toHaveCount(0);
      release();
      await expect(page.getByText('Looking in sources…')).toHaveCount(0);
      await expect.poll(async () => page.locator('details[data-person-id]').evaluateAll((elements) =>
        [...new Set(elements.map((element) => element.getAttribute('data-person-id')))].sort(),
      )).toEqual(expectedIds);
      expect(expectedIds).toContain('andrej-karpathy');
      for (const [control, facet] of facetControls) {
        const expected = facetCounts(people, sourceQuery, facet, TOPIC_LABELS);
        for (const [key, count] of expected) {
          await expect(page.locator(control(key)).first()).toContainText(printed(control(key), count));
        }
      }
      await expect(page.locator('label[for="people-smaller"]')).toContainText(
        `(${facetCounts(people, sourceQuery, 'reach', TOPIC_LABELS).get('under-10k') ?? 0})`,
      );
      // This fixture's sole match has a linked course, not only a personal
      // channel; its nonzero Made count must arrive with the other facets.
      await expect(page.locator('label[for="people-made"]')).toContainText('Made something we list (1)');
      await page.getByRole('button', {name: /^Filters/}).tap();
      const drawer = page.getByRole('dialog', {name: 'Filters', exact: true});
      const youtube = drawer.locator('button[data-filter="platform:youtube"]');
      await expect(youtube).toHaveText(/^YouTube\s*1$/);
      await youtube.tap();
      await drawer.getByRole('button', {name: 'Close filters', exact: true}).tap();
      await expect(page.locator('#people-search')).toHaveValue(sourceQuery.search);
      await expect(page.locator('[data-bar-count]')).toHaveText(/^1\b/);
      expect(new URL(page.url()).searchParams.get('platform')).toBe('youtube');
      expect(requests).toBe(1);
    } finally {
      release();
      await context.close();
      await browser.close();
    }
  });
}
