import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// ROUND 2 (2026-10-27): no row of choices is cut at a phone's right edge
// without saying so (SITE-REVIEW item 13, convention 8). The Landscape's
// sections row ended "Oppo…", Closing soon's kinds "Course…" and Learning's
// "I want to…" row "code wit…", each with nothing to show there was more; and
// People's ten subjects took a whole screen before the first person.
// Refinement: Closing soon's kinds and People's subjects leave the first
// screen to the list (a Filters drawer, a select).

const inView = (selector: string) =>
  (all: Element[]) => all
    .filter((el) => el.getClientRects().length > 0)
    .map((el) => {
      const box = el.getBoundingClientRect();
      return {text: (el.textContent ?? '').trim().slice(0, 30), whole: box.left >= -0.5 && box.right <= document.documentElement.clientWidth + 0.5};
    })
    .filter((row) => !row.whole)
    .map((row) => `${selector}: ${row.text}`);

for (const width of [360, 390]) {
  test(`${width}px: the Landscape's three sections are on the screen, and Closing soon opens on its soonest date`, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await gotoHydrated(page, 'landscape');
    const sections = page.locator('nav[aria-label="Map sections"] a');
    await expect(sections).toHaveCount(3);
    expect(await sections.evaluateAll(inView('section'))).toEqual([]);
    // In one row at 390, so the first tile stays where it was (at 360 a wider
    // fallback font may take the third to a second line; never cut).
    const tops = await sections.evaluateAll((all) => new Set(all.map((a) => Math.round(a.getBoundingClientRect().top))).size);
    if (width === 390) expect(tops, 'one row').toBe(1);

    // Closing soon's kinds and country wait behind the maps' one "Filters"
    // button on a phone (round 2 refinement, critique fix 3), so the soonest
    // deadline is on the first screen: its name ends above the fold. Opened,
    // all seven kinds are in view, none cut.
    await gotoHydrated(page, 'closing-soon');
    const firstRow = page.locator('main [data-window]').first();
    expect((await firstRow.boundingBox())!.y, 'the soonest window starts on the first screen').toBeLessThan(700);
    const name = (await firstRow.locator('a').first().boundingBox())!;
    expect(name.y + name.height, 'and its name is readable on arrival').toBeLessThan(844);
    await page.getByRole('button', {name: /^Filters/}).click();
    const kinds = page.getByRole('group', {name: 'Show'}).getByRole('button');
    // CHANGED 2026-11-11: seven kinds since the taxonomy round gave
    // "Free & discounted plans" its own (20df6f88); every one still in view.
    await expect(kinds).toHaveCount(7);
    expect(await kinds.evaluateAll(inView('kind'))).toEqual([]);
    await kinds.filter({hasText: /^Courses/}).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', {name: /^Filters/}), 'the toggle counts the kind chosen').toContainText('1');
    await expect(page.getByRole('status').filter({hasText: 'still open'})).toContainText('(courses & training)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
}

// CHANGED round 3 (2026-10-27, convention 8): with JavaScript, a phone gets
// one "I want to…" select instead of the 2,406px sideways row (mobile.spec.ts
// pins its options and target size). The row is only drawn on a phone
// without JavaScript, where the select could do nothing; there it still says
// where it continues: the end fades.
test('Learning on a phone: a select, not a sideways row', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'learning');
  await expect(page.locator('nav[aria-label="Starting points"]')).toBeHidden();
  const select = page.getByLabel('I want to…', {exact: true});
  await expect(select).toBeVisible();
  expect(await select.evaluateAll(inView('select'))).toEqual([]);
});

test('Learning’s sideways row still fades at its end without JavaScript', async ({browser}) => {
  const context = await browser.newContext({viewport: {width: 390, height: 844}, javaScriptEnabled: false});
  const page = await context.newPage();
  await page.goto('learning');
  const row = page.locator('nav[aria-label="Starting points"]');
  await expect(row).toBeVisible();
  await expect(page.locator('#learning-route')).toBeHidden();
  const mask = await row.evaluate((nav) => getComputedStyle(nav).maskImage || getComputedStyle(nav).webkitMaskImage);
  expect(mask).toContain('gradient');
  await context.close();
});

test('People on a phone: every subject one choice away, with its people right under them', async ({page}) => {
  // CHANGED 2026-11-11 ("People to follow"): the Subject select is Start
  // here, Everyone, Never coded, Featured and the 18 topics, in the one
  // sticky bar; Start here's first person starts on the first screen.
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'people');
  // The select by its id: the rail's Subject list (hidden on a phone) is
  // named "Subject" too.
  const subject = page.locator('#people-subject');
  await expect(subject).toBeVisible();
  await expect(subject.locator('option')).toHaveCount(22);
  const box = (await subject.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  const row = page.locator('[data-people-start] details[data-person-id]').first();
  expect((await row.boundingBox())!.y, 'the first person starts on the first screen').toBeLessThan(844 - 120);
});

test('an opportunity’s card says who can apply and where before its buttons', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'landscape?q=GitHub%20Student%20Developer%20Pack');
  const tile = page.locator('details[data-landscape-id="github-student-developer-pack"]').first();
  await tile.locator('> summary').click();
  const who = tile.locator('[data-who-where]').first();
  await expect(who).toContainText(/^Who and where: \S/);
  const open = tile.getByRole('link', {name: /^Open GitHub Student Developer Pack/});
  const order = await who.evaluate((line, button) =>
    Boolean(line.compareDocumentPosition(button as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await open.elementHandle());
  expect(order, '"Who and where" comes before the Open button').toBe(true);
});

// ROUND 4 (2026-10-27, r4p-landscape-tool-sheet-hides-limits). A tool's
// recorded region sat in the sheet's fold, under "More details and sources",
// while an opportunity's "Who and where" sits above Open (the owner's rule:
// limits immediately discoverable). A tool with a recorded region now says it
// in the tool header's words, "Who can use it:", before Open, on a phone.
test('a tool’s sheet on a phone says who can use it before its buttons', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  await gotoHydrated(page, 'landscape#landscape-entry-claude');
  const sheet = page.locator('[data-map-sheet]');
  await expect(sheet).toBeVisible();
  const who = sheet.locator('[data-who-where]');
  await expect(who).toHaveCount(1);
  await expect(who).toContainText(/^Who can use it: \S/);
  const open = sheet.getByRole('link', {name: /^Open Claude/});
  const order = await who.evaluate((line, button) =>
    Boolean(line.compareDocumentPosition(button as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await open.elementHandle());
  expect(order, '"Who can use it" comes before the Open button').toBe(true);
  // Not inside the fold: the reader sees it without opening anything.
  // CHANGED 2026-11-11: the fold's one line says when the card was checked
  // ("Checked 20 Oct 2026 · sources and details"); it said "More details
  // and sources" over four separate date stamps.
  const fold = sheet.locator('details[data-map-card-more]', {has: page.locator('> summary', {hasText: /sources and details/i})});
  await expect(fold).toHaveCount(1);
  await expect(fold.locator('[data-who-where]')).toHaveCount(0);
  await expect(who).toBeVisible();
});
