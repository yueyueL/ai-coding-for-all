import {test, expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {gotoHydrated} from './helpers';

// Use actual applied transitions: a historical review must not pin records in
// place merely so a browser fixture keeps passing.
const transitions = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  import fs from 'node:fs';
  import {loadModel} from './scripts/find-landscape.mjs';
  const rows = loadModel(process.cwd()).rows;
  const current = new Map(rows.map(r => [r.id, r]));
  const baseline = JSON.parse(fs.readFileSync('maintenance/reviews/2026-11-02/baseline.json'));
  const registry = JSON.parse(fs.readFileSync('data/retired-ids.json')).landscape;
  const removals = Object.entries(registry).filter(([id,r]) => r.removed === '2026-11-02' && !current.has(id));
  console.log(JSON.stringify({removed: removals.find(([,r]) => !r.replacedBy),
    merged: removals.find(([,r]) => r.replacedBy && current.has(r.replacedBy)),
    moved: baseline.rows.filter(r => current.has(r.id) && r.shelf.split('/')[0] !== current.get(r.id).placement.split('/')[0])
      .map(r => ({id:r.id, placement:current.get(r.id).placement})).slice(0,2)}));
`], {encoding: 'utf8'}));

for (const width of [1280, 390]) {
  test(`removed bookmarks explain the decision and merged bookmarks reach the survivor at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    expect(transitions.removed).toBeTruthy();
    const [id, removed] = transitions.removed;
    await gotoHydrated(page, `landscape?${width === 1280 ? 'atlas=start' : 'q=old-query'}#landscape-entry-${id}`);
    const notice = page.getByRole('region', {name: 'Removed directory entry'});
    await expect(notice).toBeVisible();
    await expect(notice).toBeFocused();
    await expect(notice).toContainText(removed.name);
    await expect(notice).toContainText(removed.reason);
    await notice.getByRole('button', {name: 'Browse the complete directory'}).click();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole('tab', {name: 'List', exact: true})).toHaveAttribute('aria-selected', 'true');
    await expect(page).not.toHaveURL(/#landscape-entry-/);
    await expect(page.locator('details[data-landscape-id]').first()).toBeVisible();
    await gotoHydrated(page, `docs/tools#shelf-entry-${id}`);
    await expect(page).toHaveURL(new RegExp(`/landscape#landscape-entry-${id}$`));
    await expect(page.getByRole('region', {name: 'Removed directory entry'})).toContainText(removed.reason);
    expect(transitions.merged).toBeTruthy();
    const [oldId, merged] = transitions.merged;
    await gotoHydrated(page, `landscape#landscape-entry-${oldId}`);
    await expect(page).toHaveURL(new RegExp(`#landscape-entry-${merged.replacedBy}$`));
    const target = page.locator(`details[data-landscape-id="${merged.replacedBy}"]`);
    await expect(target).toBeVisible();
    await expect(target).toHaveJSProperty('open', true);
  });
}

test('cross-pillar reclassifications preserve their stable entry bookmarks', async ({page}) => {
  expect(transitions.moved.length).toBeGreaterThan(0);
  for (const row of transitions.moved) {
    await gotoHydrated(page, `landscape#landscape-entry-${row.id}`);
    const shelf = page.locator(`[id="${row.placement.replace('/', '-')}"]`).locator('..');
    const target = shelf.locator(`details[data-landscape-id="${row.id}"]`);
    await expect(target).toBeVisible();
    await expect(target).toHaveJSProperty('open', true);
    await expect(target).toBeInViewport();
  }
});
