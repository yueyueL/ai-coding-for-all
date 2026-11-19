import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

for (const width of [360, 1280]) {
  for (const [id, query] of [
    ['cmu-11-768-ai-agents', 'CMU 11-768'],
    ['stanford-cs329z-engineering-ai-agents', 'Stanford CS329Z'],
  ]) {
    test(`a Landscape Evidence link reveals ${id} at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 800});
      await page.emulateMedia({reducedMotion: 'reduce'});
      await gotoHydrated(page, `landscape?q=${encodeURIComponent(query)}#landscape-entry-${id}`);
      const card = page.locator(`details[data-landscape-id="${id}"][open]`);
      await expect(card).toBeVisible();
      await card.getByRole('link', {name: 'Evidence', exact: true}).focus();
      await page.keyboard.press('Enter');
      // These are public university-class materials, rather than self-paced
      // courses. The evidence destination follows their corrected shelf.
      await expect(page).toHaveURL(new RegExp(`/docs/learn/university-ai-coding-courses#shelf-entry-${id}$`));
      const row = page.locator(`#shelf-entry-${id}`);
      await expect(row).toHaveJSProperty('open', true);
      await expect(row, 'opened evidence must be visible through every enclosing fold').toBeVisible();
      await expect(row.locator(':scope > summary')).toBeInViewport();
      await expect(row.getByRole('link', {name: /Open /}).first()).toBeVisible();
      // Revealing a fragment must not force the group to stay expanded when
      // the reader subsequently chooses to fold it again. CHANGED 2026-11-11:
      // the row opens in the drawer (the bottom sheet on a phone, which keeps
      // the page behind it inert), so the reader closes it first.
      await page.keyboard.press('Escape');
      await expect(row).toHaveJSProperty('open', false);
      const group = row.locator('xpath=ancestor::details[1]');
      await group.locator(':scope > summary').click();
      await expect(row).toBeHidden();
      await group.locator(':scope > summary').click();
      await expect(row).toBeVisible();
    });
  }
}
