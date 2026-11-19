import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';
import fs from 'node:fs';
import path from 'node:path';

// ROUND 3 (2026-10-27): what an open map card says, in the site's words.
//
// - "Made by" names the organization where the registry has it, linking to
//   its /made-by page — what the entry page one click on says (convention 7).
//   The cards said "Made by a product company" for Gemini, ChatGPT, Claude,
//   GitHub Copilot, Cursor, the Student Developer Pack and Colab. A row the
//   registry has no organization for keeps its class.
//   REFINEMENT (2026-10-27): the record's own class decides first. Every
//   registry organization is a company, so a row is named only when its
//   made_by is product-company. Our guide "Choosing an open coding model"
//   (made_by: open-project) is listed by Ollama's /made-by page and said
//   "Made by Ollama" on three maps; it keeps "Made by an open project".
// - The cost word is the site's CostLabel (the dot and the word) on an open
//   card, as on the entry and organization pages (convention 5); the tiles
//   keep their own marks.
// - Dates are days in words ("20 Aug 2026"), in <time datetime>.
// - REFINEMENT (2026-10-27): the line of the next rows in the card's own list
//   says what they are, "Also in this group:", as the Learning card does;
//   "Similar:" claimed a likeness nobody measured (Cline → "Similar: Zoo
//   Code" was the list's next row).
// - A suggested start says which question it is the start for, from the
//   shelf's own routes: «Suggested starting point for “…”» (CHANGED
//   2026-10-31, terms round: it said «Our suggested start for “…”»), not
//   "A good place to start in this group — our suggestion." with no reason.

const landscape = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'materials-index', 'default', 'landscape.json'), 'utf8'),
) as {
  categories: Array<{
    subcategories: Array<{
      key: string;
      intents?: {groups?: Array<{question?: string; starts?: string[]}>} | null;
      items: Array<{id: string; name: string; madeBy?: string | null; routeStart?: boolean; adoption?: unknown; landmark?: string | null; onSite?: Array<{permalink: string}>}>;
    }>;
  }>;
};
const makers = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'entity-pages', 'default', 'entity-makers.json'), 'utf8'),
) as {orgs: Record<string, string>; pages: Record<string, string>; makers?: Record<string, string>};

const DAY = /^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/;

const ROWS = landscape.categories.flatMap((category) => category.subcategories.flatMap((sub) => sub.items));
const nameOf = (id: string) => ROWS.find((row) => row.id === id)!.name;

/** Opens a row's card on /landscape, searched by its name so no fold hides it. */
async function openCard(page: import('@playwright/test').Page, id: string) {
  await gotoHydrated(page, `landscape?q=${encodeURIComponent(nameOf(id))}`);
  // The search applied: a short answer lifts the row whose name matches into
  // "Names that match" (2026-10-31), so find it after it has moved there.
  await expect(page.getByRole('status').first()).toHaveText(/^[\d,]+ of [\d,]+ shown/, {timeout: 20_000});
  const tile = page.locator(`details[data-landscape-id="${id}"]`).first();
  await tile.locator('> summary').scrollIntoViewIfNeeded();
  await tile.locator('> summary').click();
  await expect(tile).toHaveAttribute('open', '');
  return tile;
}

test('an open Landscape card names its maker, prints its cost as CostLabel and its dates in words', async ({page}) => {
  test.slow(); // six loads of the whole map
  await page.setViewportSize({width: 1440, height: 900});
  const copilot = await openCard(page, 'github-copilot');
  const maker = copilot.locator('a[data-map-maker]');
  await expect(maker).toHaveText('GitHub');
  await expect(maker).toHaveAttribute('href', /\/made-by\/github$/);
  await expect(copilot).not.toContainText('Made by a product company');
  const cost = copilot.locator('[data-map-cost] [data-cost]');
  await expect(cost).toHaveAttribute('data-cost', 'freemium');
  await expect(cost).toHaveText('Freemium');
  // The survey share's "as of" day, in words.
  const asOf = copilot.locator('p', {hasText: '(as of'}).locator('time');
  if (await asOf.count()) {
    await expect(asOf).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
    await expect(asOf).toHaveText(DAY);
  }

  // Every row the registry names, the card names too (sampled: the first of
  // each organization); a row it does not keeps its class.
  const named = new Map<string, string>();
  for (const row of ROWS) {
    const page_ = row.onSite?.[0]?.permalink.replace(/\/$/, '');
    const slug = page_ ? makers.pages[page_] : undefined;
    if (slug && row.madeBy === 'product-company' && !named.has(slug)) named.set(slug, row.id);
  }
  expect(named.size, 'the registry names organizations for some rows').toBeGreaterThan(5);
  for (const [slug, id] of [...named].slice(0, 4)) {
    const card = await openCard(page, id);
    await expect(card.locator('a[data-map-maker]').first()).toHaveAttribute('href', new RegExp(`/made-by/${slug}$`));
    // The maker's own name where the registry carries one ("Anthropic"),
    // else its page's title, as the entry page prints it.
    await expect(card.locator('a[data-map-maker]').first()).toHaveText(makers.makers?.[slug] ?? makers.orgs[slug]!);
  }
  const unnamed = ROWS.find((row) => row.madeBy === 'product-company' && !row.onSite?.length);
  expect(unnamed, 'a map-only product-company row').toBeTruthy();
  const plain = await openCard(page, unnamed!.id);
  await expect(plain).toContainText('Made by a product company');
  await expect(plain.locator('a[data-map-maker]')).toHaveCount(0);

  // A listed row whose record names another kind of maker keeps that class:
  // the registry's organizations are companies, the record decides.
  const listedOther = ROWS.filter((row) => {
    const page_ = row.onSite?.[0]?.permalink.replace(/\/$/, '');
    return page_ && makers.pages[page_] && row.madeBy && row.madeBy !== 'product-company';
  });
  for (const row of listedOther.slice(0, 2)) {
    const card = await openCard(page, row.id);
    await expect(card.locator('a[data-map-maker]')).toHaveCount(0);
    await expect(card).toContainText(/Made by an? (university|government|nonprofit|open project|individual|commercial publisher)/);
  }
  if (ROWS.some((row) => row.id === 'choosing-an-open-coding-model')) {
    expect(listedOther.map((row) => row.id), 'the guide Ollama\'s page lists').toContain('choosing-an-open-coding-model');
  }
});

test('an open card names the rest of its list as what it is, not "Similar"', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape');
  // The map's first card, unfiltered: its list holds more rows than it.
  const tile = page.locator('details[data-landscape-id]').first();
  const id = (await tile.getAttribute('data-landscape-id'))!;
  await tile.locator('> summary').scrollIntoViewIfNeeded();
  await tile.locator('> summary').click();
  await expect(tile).toHaveAttribute('open', '');
  await expect(tile).not.toContainText('Similar:');
  const line = tile.locator('p', {has: page.locator('strong', {hasText: /^Also in this group:$/})});
  await expect(line).toHaveCount(1);
  const hrefs = await line.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThan(0);
  expect(hrefs.length).toBeLessThanOrEqual(3);
  for (const href of hrefs) {
    expect(href).toMatch(/^#landscape-entry-/);
    expect(href, 'never the card itself').not.toBe(`#landscape-entry-${id}`);
  }
});

test('a suggested start says which question it starts', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  // A start without a survey share (those print the share instead), and the
  // question whose authored starts name it on its own shelf.
  let sample: {id: string; question: string} | null = null;
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      for (const group of sub.intents?.groups ?? []) {
        for (const id of group.starts ?? []) {
          const row = sub.items.find((item) => item.id === id);
          if (!sample && row?.routeStart && !row.adoption && group.question) sample = {id, question: group.question};
        }
      }
    }
  }
  expect(sample, 'the data has a start with a question').toBeTruthy();
  const card = await openCard(page, sample!.id);
  await expect(card).toContainText(`Suggested starting point for “${sample!.question}”`);
  await expect(card).not.toContainText('A good place to start in this group');
  await expect(card).not.toContainText('Our suggested start');
  // CHANGED 2026-10-31 (terms round): a start that also has a usage number
  // says both, each in its own words: the two are separate signals (the old
  // card dropped the start line whenever a number was present).
  let both: {id: string; question: string} | null = null;
  for (const category of landscape.categories) {
    for (const sub of category.subcategories) {
      for (const group of sub.intents?.groups ?? []) {
        for (const id of group.starts ?? []) {
          const row = sub.items.find((item) => item.id === id);
          if (!both && row?.routeStart && row.adoption && group.question && !row.landmark) both = {id, question: group.question};
        }
      }
    }
  }
  expect(both, 'the data has a start with a usage number').toBeTruthy();
  await page.keyboard.press('Escape');
  const second = await openCard(page, both!.id);
  await expect(second.locator('[data-card-start]')).toHaveText(`Suggested starting point for “${both!.question}”`);
  await expect(second.locator('[data-widely-used]')).toContainText(/^Widely used: [\d,]+/);
});

test('a shelf card prints its cost as CostLabel and every day in words', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  // Liberapay's card said "source 2026-10-22" (journeys review).
  await gotoHydrated(page, 'docs/opportunities/funding-grants#shelf-entry-liberapay');
  const card = page.locator('#shelf-entry-liberapay');
  for (const ancestor of await page.locator('details').filter({has: card}).all()) {
    if (!(await ancestor.evaluate((element: HTMLDetailsElement) => element.open))) {
      await ancestor.locator(':scope > summary').click();
    }
  }
  if (!(await card.evaluate((element: HTMLDetailsElement) => element.open))) {
    await card.locator(':scope > summary').click();
  }
  await expect(card.locator('[data-map-cost] [data-cost]').first()).toBeVisible();
  // Every day on the card — each fact's, the cost's check, the links' check
  // ("Cost: Free · checked 2026-10-22", "Links checked 2026-10-22" before).
  expect(await card.locator('dl time').count(), 'the card lists dated facts').toBeGreaterThan(0);
  const days = await card.locator(':scope > div time').allTextContents();
  for (const day of days) expect(day, 'a day on the card').toMatch(DAY);
});
