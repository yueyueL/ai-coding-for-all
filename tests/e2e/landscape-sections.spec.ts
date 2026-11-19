import fs from 'node:fs';
import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

const catalogue = JSON.parse(fs.readFileSync('.docusaurus/materials-index/default/landscape.json', 'utf8'));
const learning = catalogue.categories.find((category: {key: string}) => category.key === 'resources');
const agentLessons = learning.subcategories
  .filter((shelf: {group: string}) => shelf.group === 'structured-learning')
  .flatMap((shelf: {items: {id: string; topics?: string[]}[]}) => shelf.items)
  .filter((item: {topics?: string[]}) => item.topics?.includes('ai-agents'));

// Broad topics mix tools, learning and programs, and a reader can ask for a
// kind of help, then one of its areas, without losing the topic, the compare
// selection or browser history.
//
// CHANGED 2026-10-31 (the Map, DESIGN.md "Landscape" 2): the Section and Group
// selects are gone — the contents and the index jump to any area instead —
// but `?pillar=&group=` keep working exactly as before: an address (a guide's
// link, a shared URL, Back) narrows the map to that area and says so in a
// removable "Show" chip. So the same journey now arrives by its address.
for (const width of [1280, 360]) {
  test(`topic to courses keeps context and history at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape?topic=ai-agents&compare=chatgpt,claude&_highlight=agents');
    await expect(page.getByLabel('Section', {exact: true})).toHaveCount(0);
    const broadCount = await page.locator('details[data-landscape-id]').count();
    await gotoHydrated(page, 'landscape?topic=ai-agents&pillar=resources&group=structured-learning&compare=chatgpt,claude&_highlight=agents');
    const chip = page.locator('[data-landscape-filter-chip="pillar"]');
    await expect(chip).toContainText('Resources / Courses & lessons');
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(agentLessons.length);
    await expect(page.getByRole('status')).toContainText(`${agentLessons.length} of`);
    await expect(page.locator('[id="resources-structured-learning"]')).toBeVisible();
    await expect(page.locator('#tools')).toHaveCount(0);
    await expect(page.locator('#opportunities')).toHaveCount(0);
    const current = new URL(page.url());
    for (const [key, value] of Object.entries({topic: 'ai-agents', pillar: 'resources', group: 'structured-learning', compare: 'chatgpt,claude', _highlight: 'agents'})) {
      expect(current.searchParams.get(key), `scope keeps ${key}`).toBe(value);
    }
    const bounds = await chip.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    const validIds = new Set(agentLessons.map((item: {id: string}) => item.id));
    const ids = await page.locator('details[data-landscape-id]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-landscape-id')));
    expect(ids.every((id) => validIds.has(id))).toBe(true);

    // A shared address restores the actual group.
    await page.reload();
    await page.waitForSelector('html[data-has-hydrated="true"]');
    await expect(chip).toBeVisible();
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(agentLessons.length);

    const newcomerCount = agentLessons.filter((item: {level?: string}) => item.level === 'newcomer').length;
    if (newcomerCount > 0 && newcomerCount < agentLessons.length && agentLessons.length > 12) {
      await page.locator('[data-landscape-newcomer]').getByRole('link').click();
      await expect(page.locator('#landscape-level')).toHaveValue('newcomer');
      await expect(page.locator('details[data-landscape-id]')).toHaveCount(newcomerCount);
      await page.goBack();
      await expect(page.locator('#landscape-level')).toHaveValue('all');
      await expect(page.locator('details[data-landscape-id]')).toHaveCount(agentLessons.length);
    }
    // The chip is the way back to the whole topic, and a history step.
    await chip.click();
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(broadCount);
    await expect(page).not.toHaveURL(/pillar=/);
    expect(new URL(page.url()).searchParams.get('compare')).toBe('chatgpt,claude');
    await expect(page.locator('#landscape-q'), 'focus goes back to the search').toBeFocused();
    await page.goBack();
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(agentLessons.length);
    await page.goForward();
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(broadCount);
  });
}

test('scoped text recovery stays within the selected kind and group', async ({page}) => {
  await gotoHydrated(page, 'landscape?pillar=resources&group=reference-evidence&q=nonprofit%20git%20hosting%20berlin');
  await expect(page.locator('[data-landscape-filter-chip="pillar"]')).toContainText('Resources / Guides, docs & research');
  await expect(page.getByRole('status')).toContainText('closest related');
  const ids = await page.locator('details[data-landscape-id]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-landscape-id')));
  const validIds = new Set(learning.subcategories
    .filter((shelf: {group: string}) => shelf.group === 'reference-evidence')
    .flatMap((shelf: {items: {id: string}[]}) => shelf.items.map((item) => item.id)));
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.every((id) => validIds.has(id))).toBe(true);
  await expect(page.locator('#tools')).toHaveCount(0);
  await expect(page.locator('#opportunities')).toHaveCount(0);
});

test('an explicit entry anchor heals conflicting sections without losing its query', async ({page}) => {
  await gotoHydrated(page, 'landscape?pillar=resources&group=structured-learning&q=ChatGPT&_highlight=chat#landscape-entry-chatgpt');
  await expect(page.locator('[data-landscape-filter-chip="pillar"]')).toHaveCount(0);
  const entry = page.locator('details[data-landscape-id="chatgpt"]');
  await expect(entry).toHaveAttribute('open', '');
  // Keyboard openings deliberately move focus into the evidence card.
  await expect(entry.locator('[data-standard-card]')).toBeFocused();
  const search = new URL(page.url()).searchParams;
  expect(search.has('pillar')).toBe(false);
  expect(search.has('group')).toBe(false);
  expect(search.get('q')).toBe('ChatGPT');
  expect(search.get('_highlight')).toBe('chat');
});
