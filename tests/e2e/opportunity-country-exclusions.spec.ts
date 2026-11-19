import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

// Closing soon keeps its kinds behind the maps' counted "Filters" button on
// a phone (FilterDrawer), so a reader opens it, answers, and closes it. The
// country is in "For [group] in [country]" above it, at every width (review
// 2, 2026-11-12), so it is typed directly.
async function answer(page: Page, act: () => Promise<void>): Promise<void> {
  const inDrawer = (page.viewportSize()?.width ?? 1280) <= 767;
  if (inDrawer) await page.getByRole('button', {name: /^Filters/}).click();
  await act();
  if (inDrawer) await page.keyboard.press('Escape');
}

// These are whole applicant-location restrictions, not institution, passport,
// payment or cloud-region restrictions. Their real old broad scopes reproduced
// the defect before the metadata/filter fix was built.
// CHANGED (discovery round, 2026-10-30): the country field is on the group
// pages and need views (the landing asks who you are), so the route is read
// where its readers are: GSoC is on the open-source maintainers' page.
const routes = [
  {name: 'GSoC', country: 'Russia', page: 'opportunity-navigator/for/oss-maintainers', id: 'google-summer-of-code'},
];
for (const engine of ['chromium', 'webkit'] as const) for (const width of [360, 1280]) {
  for (const route of routes) test(`${engine} ${width}: Navigator omits ${route.name} for an excluded applicant location`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width === 360, isMobile: width === 360});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, route.page);
      const row = page.locator(`[data-kind-section] [data-offer="${route.id}"]`);
      await expect(row).toHaveCount(1);
      const country = page.locator('#oppnav-region');
      await country.fill(route.country);
      await expect(page).toHaveURL(new RegExp(`region=${route.country}`));
      await expect(row, 'excluded applicants must not receive the route').toHaveCount(0);
      // The reader can still see it, marked, by asking.
      await page.getByRole('button', {name: 'Show them, marked'}).click();
      await expect(row).toHaveCount(1);
      await expect(row.locator('[data-country-mark="excluded"]').first()).toHaveText(`Not open in ${route.country}`);
      // Navigator deliberately replaces filter edits. A second shared URL
      // is a real new history entry; Back must restore its preceding query.
      await gotoHydrated(page, `${route.page}?region=Atlantis`);
      await expect(country).toHaveValue('Atlantis');
      // CHANGED 2026-11-11: unknown text filters nothing and says so.
      await expect(row, 'text that is not a country filters nothing').toHaveCount(1);
      await expect(page.locator('#oppnav-region-hint')).toContainText('We have no country called “Atlantis”');
      await page.goBack();
      await expect(country).toHaveValue(route.country);
      await expect(row).toHaveCount(0);
      await page.goForward();
      await expect(country).toHaveValue('Atlantis');
      await expect(row).toHaveCount(1);
      await country.fill('');
      await expect(row, 'empty-query browsing preserves the complete catalogue').toHaveCount(1);
    } finally { await context.close(); await browser.close(); }
  });
  // CHANGED 2026-11-12: Amazon Research Awards left Closing soon when its call
  // closed on 11 November; Google's AI student offer (open to 31 December)
  // records an exclusion the same way: "supported plan markets except Albania,
  // Bolivia, Canada, Hong Kong, Macau and Tunisia".
  test(`${engine} ${width}: Closing soon filters a recorded country exclusion`, async ({playwright, baseURL}) => {
    const browser = await playwright[engine].launch();
    const context = await browser.newContext({baseURL, viewport: {width, height: 900}, hasTouch: width === 360, isMobile: width === 360});
    try {
      const page = await context.newPage();
      await gotoHydrated(page, 'closing-soon');
      const row = page.locator('[data-window="google-ai-student-offer"]');
      await expect(row).toHaveCount(1);
      // CHANGED 2026-11-11 (whole-site round): one country field for every
      // Opportunities view (it was a select of the countries the windows
      // named). Since review 2 it is outside the "Filters" drawer on a
      // phone; the kinds stay inside it.
      const country = page.locator('#closing-country');
      await country.fill('Bolivia');
      await expect(page).toHaveURL(/country=Bolivia/);
      await expect(row, 'a recorded exclusion is applied').toHaveCount(0);
      await country.fill('');
      await expect(row).toHaveCount(1);
      // History (review round 1 restored this check): typing a country
      // replaces the entry, so Back never steps through keystrokes; choosing
      // a kind pushes one, and Back and Forward move between the two choices
      // with the country kept in both and the field in step with the address.
      await country.fill('Bolivia');
      await expect(page).toHaveURL(/country=Bolivia/);
      await answer(page, () => page.getByRole('group', {name: 'Show'}).getByRole('button', {name: /^Money/}).click());
      await expect(page).toHaveURL(/kind=money/);
      await page.goBack();
      await expect(page).not.toHaveURL(/kind=/);
      await expect(page).toHaveURL(/country=Bolivia/);
      await expect(country).toHaveValue('Bolivia');
      await expect(row).toHaveCount(0);
      await page.goForward();
      await expect(page).toHaveURL(/kind=money/);
      await expect(page).toHaveURL(/country=Bolivia/);
      await expect(country).toHaveValue('Bolivia');
      // A shared address restores it.
      await gotoHydrated(page, 'closing-soon?country=Bolivia');
      await expect(country).toHaveValue('Bolivia');
      await expect(row).toHaveCount(0);
      // Text that is not a country filters nothing, and says so.
      await gotoHydrated(page, 'closing-soon?country=Atlantis');
      await expect(row).toHaveCount(1);
      await expect(page.locator('#closing-country-hint')).toContainText('We have no country called “Atlantis”');
    } finally { await context.close(); await browser.close(); }
  });
}
