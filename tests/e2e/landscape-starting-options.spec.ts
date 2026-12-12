import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Broad topic routes used to offer hundreds of mixed-level results with the
// newcomer level behind the phone's filter drawer. This is a refinement of
// those recorded levels, not another shortlist or a change to map ordering.
for (const width of [1280, 360]) {
  test(`newcomer topic refinement keeps choices and history at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await gotoHydrated(page, 'landscape?atlas=directory&topic=ai-assisted-coding&cost=freemium&compare=chatgpt,claude&_highlight=coding');
    const hint = page.locator('[data-landscape-newcomer]');
    const link = hint.getByRole('link', {name: /Show .+ options marked “Newcomer”/});
    await expect(link).toBeVisible();
    const label = await link.innerText();
    const count = Number(label.match(/Show ([\d,]+)/)![1].replaceAll(',', ''));
    expect(count).toBeGreaterThan(0);
    const allCount = await page.locator('details[data-landscape-id]').count();
    expect(count).toBeLessThan(allCount);
    const href = new URL((await link.getAttribute('href'))!, page.url());
    for (const [key, value] of Object.entries({atlas: 'directory', topic: 'ai-assisted-coding', cost: 'freemium', compare: 'chatgpt,claude', _highlight: 'coding', level: 'newcomer'})) {
      expect(href.searchParams.get(key), `the shareable link keeps ${key}`).toBe(value);
    }
    const bounds = await link.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);

    await link.click();
    await expect(page).toHaveURL(/level=newcomer/);
    await expect(page.locator('#landscape-cost')).toHaveValue('freemium');
    await expect(page.locator('#landscape-level')).toHaveValue('newcomer');
    await expect(page.locator('[data-landscape-filter-chip="level"]')).toBeFocused();
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(count);
    await expect(hint).toHaveCount(0);
    await expect(page.locator('details[data-landscape-id="chatgpt"]')).toHaveCount(1);
    await expect(page.locator('details[data-landscape-id="claude"]')).toHaveCount(1);

    // A beginner reaches a familiar tool, opens its native card, then can
    // recover the full topic without the refinement adding a history trap.
    const chatgpt = page.locator('details[data-landscape-id="chatgpt"]');
    await chatgpt.locator('> summary').click();
    await expect(chatgpt).toHaveAttribute('open', '');
    await expect(chatgpt.getByRole('link', {name: 'Our guide', exact: true})).toBeVisible();
    await page.keyboard.press('Escape');
    await page.goBack();
    await expect(page.locator('#landscape-level')).toHaveValue('all');
    await expect(link).toBeVisible();
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(allCount);
    await page.goForward();
    await expect(page.locator('#landscape-level')).toHaveValue('newcomer');
    await expect(page.locator('details[data-landscape-id]')).toHaveCount(count);

    await page.locator('[data-landscape-filter-chip="level"]').press('Enter');
    await expect(page.locator('#landscape-q')).toBeFocused();
    await expect(page.locator('#landscape-level')).toHaveValue('all');
    await expect(page.locator('#landscape-cost')).toHaveValue('freemium');
    await page.getByRole('button', {name: 'Clear all filters', exact: true}).press('Space');
    await expect(page.locator('#landscape-q')).toBeFocused();
    await expect(page.locator('#landscape-cost')).toHaveValue('all');
  });
}

test('newcomer refinement supports opening a separate tab', async ({page}) => {
  await gotoHydrated(page, 'landscape?topic=ai-assisted-coding&cost=freemium');
  const link = page.locator('[data-landscape-newcomer]').getByRole('link');
  await expect(link).toBeVisible();
  // Check the React handler's modifier guard directly. Native Cmd-click can
  // depend on OS browser focus in headless macOS; observing cancellation at
  // document bubble tests the actual handler without OS shortcut timing.
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
    const allowed = await link.evaluate((anchor, key) => {
      let allowedDefault = false;
      document.addEventListener('click', (event) => {
        allowedDefault = !event.defaultPrevented;
        // Avoid the synthetic event performing any browser navigation.
        event.preventDefault();
      }, {once: true});
      anchor.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, button: 0, [key]: true,
      }));
      return allowedDefault;
    }, modifier);
    expect(allowed, `${modifier} leaves native link behavior available`).toBe(true);
    await expect(page.locator('#landscape-level')).toHaveValue('all');
  }
  // Native middle-click then proves the actual href opens a separate tab.
  // Background tabs emit a context page event without a window.opener.
  const separateTab = page.context().waitForEvent('page');
  await link.click({button: 'middle'});
  const opened = await separateTab;
  await opened.waitForURL(/level=newcomer/);
  expect(new URL(opened.url()).searchParams.get('cost')).toBe('freemium');
  await expect(page).not.toHaveURL(/level=newcomer/);
  await expect(page.locator('#landscape-level')).toHaveValue('all');
  await opened.close();
});

test('newcomer refinements respect a chosen level and do not promise related-fill matches', async ({page}) => {
  await gotoHydrated(page, 'landscape?topic=ai-assisted-coding&level=advanced');
  await expect(page.locator('#landscape-level')).toHaveValue('advanced');
  await expect(page.locator('[data-landscape-newcomer]')).toHaveCount(0);
  await gotoHydrated(page, 'landscape?topic=ai-assisted-coding&q=zzzz-no-such-entry');
  await expect(page.getByRole('status')).toContainText('closest related');
  await expect(page.locator('[data-landscape-newcomer]')).toHaveCount(0);
});
