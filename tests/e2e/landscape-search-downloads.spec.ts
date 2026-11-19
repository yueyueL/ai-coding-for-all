import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

test('search downloads compact tokens; metadata comparison needs no evidence download', async ({page}) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await gotoHydrated(page, 'landscape');
  await expect(page.getByRole('status')).toHaveText(/^All [\d,]+ shown$/);
  expect(requested.some((url) => /landscape-(facts|search-tokens)/.test(url))).toBe(false);

  const tokenResponse = page.waitForResponse((response) => response.url().includes('landscape-search-tokens'));
  await page.locator('#landscape-q').fill('nonprofit git hosting berlin');
  await (await tokenResponse).finished();
  await expect(page.getByRole('status')).toContainText('closest related');
  await expect(page.locator('details[data-landscape-id]')).toHaveCount(10);
  expect(requested.some((url) => url.includes('landscape-facts')), 'typing must not download full evidence prose').toBe(false);

  for (const index of [0, 1]) {
    const entry = page.locator('details[data-landscape-id]').nth(index);
    await entry.locator('> summary').click();
    await entry.getByRole('button', {name: /Add .+ to compare/}).click();
  }
  await page.locator('[data-compare-tray]').getByRole('button', {name: 'Compare', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Side by side'});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('columnheader')).toHaveCount(3);
  await expect(dialog.getByRole('rowheader')).toHaveText(['Purpose', 'Who it suits', 'Cost', 'Access', 'Last checked', 'Our guide']);
  expect(requested.some((url) => url.includes('landscape-facts')), 'comparison reuses visible metadata without downloading unused evidence').toBe(false);
});
