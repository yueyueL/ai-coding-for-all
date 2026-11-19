import {test, expect, type Page} from '@playwright/test';
import fs from 'node:fs';
import {gotoHydrated} from './helpers';

/** The board has caught up with the live query: it draws exactly the tiles the
 * status line counts ("96 of 2,033"). The address's query is applied in an
 * effect after hydration and the tiles follow a deferred copy of it, so just
 * after data-has-hydrated the board can still be the server's unfiltered one
 * (measured 2026-11-19: 2,033 tiles under "96 of 2,033" for about 450 ms, far
 * longer on a loaded machine). Reading it then took a transient board as the
 * expected result. */
const boardSettled = (page: Page) => page.evaluate(() => {
  const counted = document.querySelector('main [role="status"]')?.textContent?.match(/^([\d,]+) of /);
  return !!counted && document.querySelectorAll('main details[data-learn-id]').length === Number(counted[1].replace(/,/g, ''));
});

for (const width of [390, 1280]) {
  test(`a natural learning question keeps its subject, cost and shareable result at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'learning?q=free%20Python%20course');
    const shownIds = () => page.locator('main details[data-learn-id]').evaluateAll(elements =>
      elements.filter(element => element.getBoundingClientRect().width > 0).map(element => element.getAttribute('data-learn-id')).sort());
    await expect.poll(() => boardSettled(page), {message: 'the board never drew the tiles its status line counts'}).toBe(true);
    const expected = await shownIds();
    expect(expected.length).toBeGreaterThan(5);
    const question = 'where can I find free Python courses?';
    await page.locator('#learning-search').fill(question);
    await expect.poll(shownIds).toEqual(expected);
    await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(question);
    await page.reload();
    await page.waitForSelector('html[data-has-hydrated="true"]');
    await expect(page.locator('#learning-search')).toHaveValue(question);
    await expect.poll(shownIds).toEqual(expected);

    await page.locator('#learning-search').fill('Python courses without payment');
    // The phrase now has an evidence-backed cost meaning. This assertion is
    // stronger than deleting its negation: every displayed name must carry
    // the exact Free label, never a free tier, freemium or paid badge.
    await expect.poll(async () => {
      const labels = await page.locator('main details[data-learn-id] > summary').evaluateAll(elements =>
        elements.filter(element => element.getBoundingClientRect().width > 0).map(element => element.getAttribute('aria-label') ?? ''));
      return labels.length > 5 && labels.every(label => /, Free(?:,|$)/.test(label));
    }).toBe(true);
    await page.locator('#learning-search').fill('Python courses without payment details');
    await expect.poll(shownIds).toEqual([]);
  });

  test(`an official learning question reaches its maker's evidence without admitting third-party courses at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    const query = 'show me official Claude Code courses';
    await gotoHydrated(page, `learning?q=${encodeURIComponent(query)}`);
    const owned = page.locator('#learn-anthropic-claude-code-101');
    await expect(owned).toBeVisible();
    await expect(page.locator('#learn-master-dev-free-claude-code-course')).toHaveCount(0);
    await expect(page.locator('#learn-fractal-claude-code-webdev-course')).toHaveCount(0);
    await owned.locator('> summary').click();
    await expect(owned).toHaveAttribute('open', '');
    const evidence = owned.getByRole('link', {name: 'Evidence', exact: true});
    await expect(evidence).toHaveAttribute('href', /\/docs\/learn\/courses#shelf-entry-anthropic-claude-code-101$/);
    await page.reload();
    await expect(page.locator('#learning-search')).toHaveValue(query);
    await expect(owned).toBeVisible();
  });
}

const catalogue = JSON.parse(fs.readFileSync('.docusaurus/materials-index/default/learning-index.json', 'utf8'));
const byId = new Map<string, {cost: string; madeBy?: string}>(catalogue.items.map((item: {id: string; cost: string; madeBy?: string}) => [item.id, item]));
for (const width of [390, 1280]) {
  test(`a paid university question agrees with exact publisher and cost facets at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    const ids = () => page.locator('main details[data-learn-id]').evaluateAll(elements =>
      elements.filter(element => element.getBoundingClientRect().width > 0)
        .map(element => element.getAttribute('data-learn-id')!).sort());
    await gotoHydrated(page, 'learning?cost=paid&maker=university&q=courses%20on%20AI%20agents');
    await expect(page.locator('#learning-cost')).toHaveValue('paid');
    await expect(page.locator('#learning-maker')).toHaveValue('university');
    await expect.poll(async () => {
      const shown = await ids();
      return shown.length > 0 && shown.every(id => byId.get(id)?.cost === 'paid' && byId.get(id)?.madeBy === 'university');
    }).toBe(true);
    const exact = await ids();
    const query = 'paid university courses on AI agents';
    await gotoHydrated(page, `learning?q=${encodeURIComponent(query)}`);
    await expect(page.locator('#learning-search')).toHaveValue(query);
    await expect.poll(ids).toEqual(exact);
    await page.reload();
    await expect(page.locator('#learning-search')).toHaveValue(query);
    await expect.poll(ids).toEqual(exact);
  });
}
