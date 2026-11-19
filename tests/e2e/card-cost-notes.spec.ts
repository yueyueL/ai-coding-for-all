import {test, expect, type Locator} from '@playwright/test';
import fs from 'node:fs';
import {gotoHydrated} from './helpers';

// The same authored note must qualify "Free" / "Cost unknown" before a
// reader reaches Open. A note in a closed sources fold, or below all of the
// evidence, arrives too late. Use canonical text so a price-note refresh
// doesn't require a second authored copy in this regression.
const catalogue = JSON.parse(fs.readFileSync('data/landscape.json', 'utf8'));
const rows = catalogue.categories.flatMap((category: any) =>
  category.subcategories.flatMap((shelf: any) => shelf.items));
const fixtures = [
  {id: 'mineru', query: 'MinerU', deferred: true,
    shelf: 'docs/tools/ai-stack/building-blocks'},
  {id: 'deic-national-hpc-denmark', query: 'DeiC', deferred: false,
    shelf: 'docs/opportunities/cloud-compute/public-national-computing'},
] as const;
const course = {id: 'datawhale-deep-agents-in-action', shelf: 'docs/learn/courses'};

function canonical(id: string) {
  const row = rows.find((item: any) => item.id === id);
  expect(row?.costNote, `${id} has a real canonical cost boundary`).toEqual(expect.any(String));
  expect(row.costNote.length).toBeGreaterThan(20);
  return {note: row.costNote as string, source: row.costEvidence.url as string};
}

async function beforeOpen(card: Locator, id: string, width: number) {
  const {note} = canonical(id);
  const qualification = card.locator('p').filter({hasText: note});
  const action = card.locator('[data-primary-link]').first();
  await expect(action).toBeVisible();
  await action.scrollIntoViewIfNeeded();
  expect(await qualification.count(), 'one note, including after sources open').toBe(1);
  expect(await qualification.isVisible(), 'the cost boundary is not hidden in sources').toBe(true);
  const noteBox = await qualification.boundingBox();
  const actionBox = await action.boundingBox();
  expect(noteBox, 'the actual cost-note box exists').not.toBeNull();
  expect(actionBox, 'the actual Open action box exists').not.toBeNull();
  expect(noteBox!.y + noteBox!.height, 'read the complete cost note before Open').toBeLessThanOrEqual(actionBox!.y + 1);
  for (const [name, box] of [['note', noteBox!], ['Open', actionBox!]] as const) {
    expect(box.x, `${name} left edge`).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width, `${name} right edge`).toBeLessThanOrEqual(width + 1);
    expect(box.y, `${name} top edge after bringing Open into view`).toBeGreaterThanOrEqual(-1);
    expect(box.y + box.height, `${name} bottom edge`).toBeLessThanOrEqual(901);
  }
}

for (const engine of ['chromium', 'webkit'] as const) {
  for (const width of [360, 1280]) {
    for (const fixture of fixtures) {
    test(`${engine} ${width}: ${fixture.deferred ? 'deferred' : 'full'} Landscape card explains cost before Open`, async ({playwright, baseURL}) => {
      const browser = await playwright[engine].launch();
      const context = await browser.newContext({baseURL, viewport: {width, height: 900},
        hasTouch: width === 360, isMobile: width === 360, reducedMotion: 'reduce'});
      try {
        const page = await context.newPage();
          await gotoHydrated(page, `landscape?q=${encodeURIComponent(fixture.query)}`);
          // The search applied (since 2026-10-31 a short answer lifts the row
          // whose name matches into "Names that match", so wait for it there
          // rather than catch the row in the map before it moves).
          await expect(page.getByRole('status').first()).toHaveText(/^[\d,]+ of [\d,]+ shown/, {timeout: 20_000});
          const tile = page.locator(`details[data-landscape-id="${fixture.id}"]`);
          expect(await tile.getAttribute('data-evidence-deferred') !== null).toBe(fixture.deferred);
          await tile.locator(':scope > summary').click();
          const card = width === 360 ? page.locator('[data-map-sheet]') : tile.locator('[data-standard-card]');
          await expect(card).toBeVisible();
          await beforeOpen(card, fixture.id, width);
          const sources = card.locator('[data-map-card-more]');
          if (!await sources.evaluate((element: HTMLDetailsElement) => element.open)) {
            await sources.locator(':scope > summary').click();
          }
          await expect(sources.locator('[data-fact-kind="cost"]')).toHaveAttribute('href', canonical(fixture.id).source);
          expect(await sources.locator('time').count(), 'dated cost evidence stays in sources').toBeGreaterThan(0);
          await beforeOpen(card, fixture.id, width);
      } finally {
        await context.close();
        await browser.close();
      }
    });
    }

    for (const javaScriptEnabled of [true, false]) {
      test(`${engine} ${width}: canonical shelf cost note precedes Open (${javaScriptEnabled ? 'scripted' : 'no JavaScript'})`, async ({playwright, baseURL}) => {
        const browser = await playwright[engine].launch();
        const context = await browser.newContext({baseURL, viewport: {width, height: 900},
          hasTouch: width === 360, isMobile: width === 360, reducedMotion: 'reduce', javaScriptEnabled});
        try {
          const page = await context.newPage();
          await page.goto(`${course.shelf}#shelf-entry-${course.id}`);
          if (javaScriptEnabled) await page.waitForSelector('html[data-has-hydrated="true"]');
          const row = page.locator(`#shelf-entry-${course.id}`);
          // Without scripts, use the actual native summaries from outside in.
          // Opening attributes directly would miss an unusable reader control.
          for (const ancestor of await page.locator('details').filter({has: row}).all()) {
            if (!await ancestor.evaluate((element: HTMLDetailsElement) => element.open)) {
              await ancestor.locator(':scope > summary').click();
            }
          }
          if (!await row.evaluate((element: HTMLDetailsElement) => element.open)) {
            await row.locator(':scope > summary').click();
          }
          const card = row.locator(':scope > div');
          await beforeOpen(card, course.id, width);
          await expect(card.locator('[data-fact-kind="cost"]')).toHaveAttribute('href', canonical(course.id).source);
          expect(await card.locator('time').count(), 'dated evidence remains available').toBeGreaterThan(0);
        } finally {
          await context.close();
          await browser.close();
        }
      });
    }
  }
}
