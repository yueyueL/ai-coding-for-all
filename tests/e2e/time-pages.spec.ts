import fs from 'node:fs';
import path from 'node:path';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * The catalogue's dates as a reader meets them: /closing-soon, /new and the
 * homepage's "What's new" strip (plugins/time-pages.js).
 *
 * EVERY TODAY IS PINNED. The build lists every dated window whatever day it
 * runs, and only the reader's clock groups them, so each test fixes the
 * browser's clock (page.clock.setFixedTime) to a day chosen from the build's
 * own data and works out here what that day must show. The expected groups
 * and counts are restated in this file from the dates in the route modules,
 * not imported from plugins/lib/window-dates.js, so the page is not graded
 * with its own arithmetic — and nothing here passes or fails because a date
 * went by.
 */

const GENERATED = path.join(process.cwd(), '.docusaurus', 'time-pages', 'default');
const readModule = <T,>(name: string): T =>
  JSON.parse(fs.readFileSync(path.join(GENERATED, name), 'utf8')) as T;

interface Window {
  id: string;
  name: string;
  lifecycle: 'deadline' | 'closing' | 'cohort';
  date: string;
  aoe?: boolean;
  kind: string;
  countries?: string[];
  note: string | null;
  region?: string;
  audience?: string[];
  get?: string | null;
  href: string;
  url: string | null;
}
interface Added {
  id: string;
  added: string;
  shelf: string;
  langs?: string[];
}

const {windows, updated} = readModule<{windows: Window[]; updated: string}>('closing-soon.json');
const recent = readModule<{
  from: string;
  to: string;
  total: number;
  items: Added[];
  shelves: Record<string, {pillar: string}>;
}>('recently-added.json');
const byId = new Map(windows.map((window) => [window.id, window]));

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) =>
  Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;
const plusDays = (iso: string, days: number) => new Date((dayNumber(iso) + days) * DAY_MS).toISOString().slice(0, 10);

/** The reader's clock at 09:00 UTC on `day`, fixed before the page loads. */
async function pinClock(page: Page, day: string): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day}T09:00:00Z`));
}

/** Days until a window's last day: an Anywhere-on-Earth deadline runs one
 * day later than its printed date; a cohort's date is the date. */
const daysLeft = (window: Window, today: string) =>
  dayNumber(window.date) - dayNumber(today) + (window.lifecycle !== 'cohort' && window.aoe ? 1 : 0);

/** The section a window belongs in on `today`, by the page's stated rule:
 * this week is today and the six days after it, next week the seven after
 * that, and a window behind the reader has recently closed. */
function expectedSection(window: Window, today: string): string {
  const left = daysLeft(window, today);
  if (left < 0) return 'recently-closed';
  if (left <= 6) return 'this-week';
  if (left <= 13) return 'next-week';
  return 'later';
}

// The day every closing-soon test reads the page on: the date of a deadline
// in the middle of the list, so windows fall before, on and after it.
const deadlines = windows.filter((window) => window.lifecycle === 'deadline' && !window.aoe);
const pivot = deadlines[Math.floor(deadlines.length / 2)]!;
const TODAY = pivot.date;

test.describe('/closing-soon', () => {
  test('the reader’s clock puts every window under its week, soonest first, and the passed ones last', async ({
    page,
  }) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    await expect(page.locator('#this-week')).toBeVisible();
    for (const section of ['this-week', 'next-week', 'later', 'recently-closed']) {
      const scope = page.locator(`main section[aria-labelledby="${section}"]`);
      const ids = await scope
        .locator('[data-window]')
        .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-window')!));
      const want = windows.filter((window) => expectedSection(window, TODAY) === section).map((window) => window.id);
      expect(ids.length, `${section} lists each of its windows once`).toBe(want.length);
      expect(new Set(ids), `${section} holds exactly the windows ${TODAY} puts there`).toEqual(new Set(want));
      const days = await scope
        .locator('[data-day]')
        .evaluateAll((blocks) => blocks.map((block) => block.getAttribute('data-day')!));
      const ascending = [...days].sort();
      expect(days, `${section} is in date order`).toEqual(
        section === 'recently-closed' ? ascending.reverse() : ascending,
      );
    }
    await expect(page.locator(`[data-window="${pivot.id}"] [data-when]`)).toHaveText('Closes today');
    // Nothing is dropped by date: the passed windows are all still listed.
    await expect(page.locator('main [data-window]')).toHaveCount(windows.length);
  });

  test('a kind and a country narrow the list, the address keeps them, and Back undoes a choice', async ({
    page,
  }) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const money = page.getByRole('button', {name: /^Money & scholarships/});
    await money.click();
    await expect(money).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/[?&]kind=money(&|$)/);
    const kinds = await page
      .locator('main [data-window]')
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-kind')));
    expect(kinds.length).toBe(windows.filter((window) => window.kind === 'money').length);
    expect(new Set(kinds)).toEqual(new Set(['money']));

    await page.goBack();
    await expect(page.getByRole('button', {name: /^Everything/})).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('main [data-window]')).toHaveCount(windows.length);

    // A country from the windows' own lists: a window whose list names it is
    // marked; one whose list does not is gone; one with no list may stay.
    // CHANGED 2026-11-11 (whole-site round): the field is the one country
    // control of every Opportunities view, over every canonical name (it
    // was a select of the countries the windows named), so the check types
    // a country some window's own list names.
    const named = [...new Set(windows.flatMap((window) => window.countries ?? []))].sort();
    expect(named.length, 'some window names a country on its own list').toBeGreaterThan(0);
    const label = named[0]!;
    await page.getByLabel('Your country').fill(label);
    await expect(page).toHaveURL(/[?&]country=/);
    const rows = await page
      .locator('main [data-window]')
      .evaluateAll(
        (elements, words) =>
          elements.map((row) => ({id: row.getAttribute('data-window')!, named: row.textContent!.includes(words)})),
        `Names ${label}`,
      );
    expect(rows.some((row) => row.named), `a window names ${label}`).toBe(true);
    for (const row of rows) {
      expect(
        row.named || !(byId.get(row.id)!.countries ?? []).length,
        `${row.id} is listed for ${label} only if its own list names it or it lists no countries`,
      ).toBe(true);
    }
  });

  test('each window has a calendar file, and one file holds them all', async ({page, request}) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const href = await page.locator(`[data-window="${pivot.id}"] a[type="text/calendar"]`).getAttribute('href');
    expect(href).toMatch(new RegExp(`/closing-soon/${pivot.id}\\.ics$`));
    const one = await request.get(href!);
    expect(one.status()).toBe(200);
    expect(one.headers()['content-type']).toContain('text/calendar');
    const event = (await one.text()).replace(/\r\n /g, '');
    expect(event).toContain('BEGIN:VCALENDAR');
    expect(event).toContain(`DTSTART;VALUE=DATE:${pivot.date.replace(/-/g, '')}`);
    const all = await request.get('closing-soon/all-dates.ics');
    expect(all.status()).toBe(200);
    expect(((await all.text()).match(/^BEGIN:VEVENT\r$/gm) ?? []).length).toBe(windows.length);
  });

  test('without JavaScript every window is listed by month, with its full date', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    await page.goto('closing-soon');
    await expect(page.locator('main [data-window]')).toHaveCount(windows.length);
    // What the data alone knows: a window dated before our last update had
    // closed by then, for every reader, so it is listed after the months.
    const ahead = windows.filter((window) => window.date >= updated);
    const before = windows.filter((window) => window.date < updated);
    const months = [...new Set(ahead.map((window) => `month-${window.date.slice(0, 7)}`))];
    const headings = await page
      .locator('main h2[id^="month-"]')
      .evaluateAll((elements) => elements.map((heading) => heading.id));
    expect(headings, 'one heading per month, in order').toEqual(months);
    for (const month of months) {
      const ids = await page
        .locator(`main section[aria-labelledby="${month}"] [data-window]`)
        .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-window')!));
      expect(ids, `${month} holds its windows still ahead at the update, in date order`).toEqual(
        ahead.filter((window) => `month-${window.date.slice(0, 7)}` === month).map((window) => window.id),
      );
    }
    const closedIds = await page
      .locator('main section[aria-labelledby="closed-before-update"] [data-window]')
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-window')!));
    expect(new Set(closedIds), 'the ones dated before our last update come last').toEqual(
      new Set(before.map((window) => window.id)),
    );
    await expect(page.locator('#this-week'), 'no week can be named without the reader’s clock').toHaveCount(0);
    // Rendered text: Playwright's text matchers skip a <noscript> subtree,
    // which is exactly what a browser without JavaScript shows.
    expect(await page.locator('main').innerText(), 'the page says why there are no filters').toContain(
      'Filters need JavaScript',
    );
    // One tap to the reader's own month, instead of scrolling past every
    // window since the last update (16.9 phone screens on 2026-10-17).
    if (months.length > 1) {
      const index = await page
        .locator('main [data-month-index] a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
      expect(index, 'a link to every month, in order').toEqual(months.map((month) => `#${month}`));
    }
    const first = ahead[0] ?? windows[0]!;
    // A window can be rechecked on its closing day. Its maintenance date is
    // a second <time> with the same value; assert the actual deadline line.
    await expect(page.locator(`[data-window="${first.id}"] > p:has(> [data-when]) time[datetime="${first.date}"]`)).toBeVisible();
    await context.close();
  });

  test('a chosen country is never called open to the reader: the status counts the rows that name it', async ({
    page,
  }) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    // CHANGED 2026-11-11: a country typed into the one country field.
    const label = [...new Set(windows.flatMap((window) => window.countries ?? []))].sort()[0]!;
    await page.getByLabel('Your country').fill(label);
    const status = page.locator('main [role="status"]').first();
    await expect(status).toContainText(' still open');
    const named = await page
      .locator(`main [data-window]`, {hasText: `Names ${label}`})
      .evaluateAll((rows) => rows.filter((row) => !row.closest('section[aria-labelledby="recently-closed"]')).length);
    await expect(status).toContainText(`${named.toLocaleString('en-US')} ${named === 1 ? 'names' : 'name'} ${label}`);
    await expect(status).not.toContainText(/open to (someone|you)/i);
  });

  test('a date has not passed while it is still that date on the reader’s device', async ({browser}) => {
    // 02:00 UTC the day after a deadline is 22:00 the day before in Caracas
    // (UTC-4): the deadline's own day there, with two hours to go.
    const context = await browser.newContext({timezoneId: 'America/Caracas'});
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(`${plusDays(pivot.date, 1)}T02:00:00Z`));
    await gotoHydrated(page, 'closing-soon');
    const row = page.locator(`main section[aria-labelledby="this-week"] [data-window="${pivot.id}"]`);
    await expect(row, 'still under This week, not Recently closed').toHaveCount(1);
    await expect(row.locator('[data-when]')).toHaveText('Closes today');
    await expect(row.locator('[data-closes-today]'), 'and the reader is told to check the time').toContainText(
      'check the closing time',
    );
    await context.close();
  });

  test('the kinds add up to Everything, the shutdowns included, and the door’s 14-day count is printed here', async ({
    page,
  }) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const counts = await page
      .getByRole('group', {name: 'Show'})
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((button) => ({
          label: button.textContent!.replace(/\s*[\d,]+\s*$/, '').trim(),
          count: Number(button.querySelector('span')!.textContent!.replace(/,/g, '')),
        })),
      );
    const everything = counts.find((chip) => chip.label === 'Everything')!;
    const kinds = counts.filter((chip) => chip.label !== 'Everything');
    expect(kinds.reduce((sum, chip) => sum + chip.count, 0), 'every open window is in exactly one kind').toBe(
      everything.count,
    );
    const closing = windows.filter((window) => {
      if (window.lifecycle === 'cohort') return false;
      const left = daysLeft(window, TODAY);
      return left >= 0 && left <= 13;
    }).length;
    if (closing > 0) {
      await expect(page.locator('main [role="status"]').first()).toContainText(
        `${closing.toLocaleString('en-US')} ${closing === 1 ? 'closes' : 'close'} in the next 14 days`,
      );
    }
  });

  test('a closed window’s note is what we noted then, and a shutdown says what has already stopped', async ({
    page,
  }) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const closedWithNote = windows.find((window) => expectedSection(window, TODAY) === 'recently-closed' && window.note);
    if (closedWithNote) {
      const closed = page.locator('main section[aria-labelledby="recently-closed"]');
      await closed.locator('summary').first().click();
      const row = closed.locator(`[data-window="${closedWithNote.id}"]`);
      await row.locator('summary').click();
      // CHANGED 2026-11-11: Details opens on the record's "Who and where"
      // (it left the compact row); the note follows it.
      await expect(row.locator('details p', {hasText: /^Our earlier note/})).toHaveCount(1);
    }
    for (const tool of windows.filter((window) => window.kind === 'tools' && expectedSection(window, TODAY) !== 'recently-closed')) {
      const row = page.locator(`[data-window="${tool.id}"]`);
      await expect(row.locator('[data-when]')).toContainText(/^Shuts down/);
      await expect(row, 'a tool takes no applications').not.toContainText('Who can apply');
      await expect(row, 'a tool takes no applications').not.toContainText('Who and where');
    }
  });

  test('the record’s eligibility sentence is labelled “Who and where”, its groups alone “Who can apply”', async ({
    page,
  }) => {
    // The sentence often starts with a place ("In person in Espoo, Finland."),
    // so its label names both; the groups (students, researchers…) are only
    // ever who (polish round 3).
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const open = windows.filter((window) => window.kind !== 'tools' && expectedSection(window, TODAY) !== 'recently-closed');
    const withSentence = open.find((window) => window.region);
    const groupsOnly = open.find((window) => !window.region && (window.audience?.length ?? 0) > 0);
    expect(withSentence, 'a listed window records an eligibility sentence').toBeTruthy();
    const sentenceRow = page.locator(`[data-window="${withSentence!.id}"] [data-who-where]`);
    await expect(sentenceRow).toHaveText(`Who and where: ${withSentence!.region}`);
    if (groupsOnly) {
      const row = page.locator(`[data-window="${groupsOnly.id}"]`);
      await expect(row).toContainText('Who can apply:');
      await expect(row.locator('[data-who-where]')).toHaveCount(0);
    }
  });

  // WHOLE-SITE ROUND (2026-11-11): a row says what it gives and links its
  // name to our page, the official page last; a cohort's date in its note's word; a
  // strip of twelve weeks jumps to a week; "Who you are" hides the windows
  // that name other groups only (the ones that name none stay).
  test('a compact row, a twelve-week strip and who you are', async ({page}) => {
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const open = windows.filter((window) => expectedSection(window, TODAY) !== 'recently-closed');
    const first = page.locator(`main [data-window="${open[0]!.id}"]`);
    await expect(first.locator('p').first().locator('a')).toHaveAttribute('href', new RegExp(open[0]!.href.split('#')[0]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const links = await first.locator('a').evaluateAll((items) => items.map((item) => item.textContent?.trim() ?? ''));
    if (open[0]!.url) expect(links.at(-1), 'the official page is the last link').toMatch(/^Official/);
    const withGet = open.find((window) => window.get && window.kind !== 'tools');
    if (withGet) await expect(page.locator(`[data-window="${withGet.id}"] [data-get]`)).toHaveText(withGet.get!);
    // A cohort's date says what its note says it is, never "Starts" by
    // default (review 2, 2026-11-12: AFB's and Cyberport's dates are the last
    // day to apply, Skooldio's the cohort's last day).
    const cohortWords = {starts: /^Starts/, 'apply-by': /^Applications close/, ends: /^Ends/} as const;
    for (const cohort of open.filter((window) => window.lifecycle === 'cohort')) {
      const means = (cohort as {means?: keyof typeof cohortWords}).means;
      await expect(page.locator(`[data-window="${cohort.id}"] [data-when]`)).toHaveText(means ? cohortWords[means] : /^Cohort date/);
    }
    const afb = open.find((window) => window.id === 'afb-digital-accessibility-internships' && window.lifecycle === 'cohort');
    if (afb) await expect(page.locator(`[data-window="${afb.id}"] [data-when]`)).toHaveText(/^Applications close/);
    // Twelve weeks and "Later"; each count is the open windows dated in it,
    // so the cells add up to the open count; a week with dates jumps to its
    // first day. (Review round 1: the first cell said "Today" for a week,
    // and nothing past week twelve could be reached from the strip.)
    const cells = page.locator('[data-week-strip] li');
    await expect(cells).toHaveCount(13);
    await expect(cells.first()).toContainText('This week');
    const later = open.filter((window) => window.date >= plusDays(TODAY, 84));
    await expect(cells.last()).toHaveAttribute('data-week', 'later');
    await expect(cells.last()).toContainText(`Later${later.length}`);
    if (later.length > 0) await expect(cells.last().locator('a')).toHaveAttribute('href', `#day-${later[0]!.date}`);
    for (const cell of (await cells.all()).slice(0, 4)) {
      const from = (await cell.getAttribute('data-week'))!;
      const to = plusDays(from, 6);
      const expected = open.filter((window) => window.date >= from && window.date <= to).length;
      await expect(cell).toContainText(String(expected));
      if (expected > 0) {
        const first = open.find((window) => window.date >= from && window.date <= to)!;
        await expect(cell.locator('a')).toHaveAttribute('href', `#day-${first.date}`);
      }
    }
    const jump = page.locator('[data-week-strip] li a').nth(1);
    const target = (await jump.getAttribute('href'))!;
    await jump.click();
    await expect(page.locator(target)).toBeInViewport();
    // Who you are: students (the profile bar is outside the phone's
    // "Filters" drawer since review 2).
    await expect(page.locator('#closing-for option')).toHaveText(['Any group', 'Students', 'Teachers and educators', 'Researchers', 'Open-source maintainers', 'Startups', 'Nonprofits', 'School pupils and young people', 'Recent graduates', 'Women and gender minorities', 'Companies and institutions', 'Public servants']);
    await page.locator('#closing-for').selectOption('students');
    await expect(page).toHaveURL(/[?&]for=students(&|#|$)/);
    const shown = await page.locator('main [data-window]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-window')!));
    for (const id of shown) {
      const audience = byId.get(id)!.audience ?? [];
      expect(audience.length === 0 || audience.includes('students') || audience.includes('anyone'), `${id} names students, no status, or no group`).toBe(true);
    }
    const otherOnly = windows.find((window) => (window.audience ?? []).length > 0 && !window.audience!.includes('students') && !window.audience!.includes('anyone'));
    if (otherOnly) expect(shown).not.toContain(otherOnly.id);
  });

  test('on a phone the week strip is a line of whole chips, 44px to a finger', async ({browser}) => {
    // Review round 1: in fixed 68px chips the count ran into the label
    // ("25 No13", "Today12"), and a chip was 36px tall.
    const context = await browser.newContext({viewport: {width: 360, height: 780}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    await pinClock(page, TODAY);
    await gotoHydrated(page, 'closing-soon');
    const cells = page.locator('[data-week-strip] li > *');
    await expect(cells).toHaveCount(13);
    const sizes = await cells.evaluateAll((items) =>
      items.map((item) => {
        const label = item.firstElementChild!.getBoundingClientRect();
        const count = item.children[1]!.getBoundingClientRect();
        return {over: item.scrollWidth - item.clientWidth, height: item.getBoundingClientRect().height, gap: count.left - label.right};
      }),
    );
    for (const size of sizes) {
      expect(size.over, 'nothing spills out of a chip').toBeLessThanOrEqual(0);
      expect(size.gap, 'the count stands apart from its label').toBeGreaterThanOrEqual(4);
      expect(size.height).toBeGreaterThanOrEqual(44);
    }
    await context.close();
  });

  test('before the page has hydrated, the filters are not there to be pressed', async ({page}) => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/assets\/js\/.*\.js$/, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('closing-soon', {waitUntil: 'commit'});
    await page.waitForSelector('footer', {state: 'attached'});
    await expect(page.getByRole('group', {name: 'Show'}), 'a chip tapped now would be lost').toBeHidden();
    await expect(page.getByLabel('Your country'), 'a country chosen now would be reset').toBeHidden();
    release();
    await page.waitForSelector('html[data-has-hydrated="true"]', {state: 'attached', timeout: 30_000});
    await expect(page.getByRole('group', {name: 'Show'})).toBeVisible();
    await expect(page.getByLabel('Your country')).toBeVisible();
  });
});

test.describe('/new', () => {
  test('every addition, newest day first, narrowed by pillar and by language', async ({page}) => {
    await pinClock(page, recent.to);
    await gotoHydrated(page, 'new');
    await expect(page.locator('main [data-added]')).toHaveCount(recent.items.length);
    const days = await page
      .locator('main section[aria-labelledby^="added-"] h2 time')
      .evaluateAll((elements) => elements.map((time) => time.getAttribute('datetime')!));
    expect(days, 'a heading per day, newest first').toEqual([...new Set(recent.items.map((item) => item.added))]);
    expect([...days].sort().reverse()).toEqual(days);
    // On the day of the newest addition there is no lapse to report.
    await expect(page.locator('[data-since-newest]')).toHaveCount(0);

    const pillarOf = (item: Added) => recent.shelves[item.shelf]?.pillar;
    await page.getByRole('button', {name: /^Tools/}).click();
    await expect(page).toHaveURL(/[?&]pillar=tools(&|$)/);
    const tools = recent.items.filter((item) => pillarOf(item) === 'tools');
    const pillars = await page
      .locator('main [data-added]')
      .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-pillar')));
    expect(pillars.length).toBe(tools.length);
    expect(new Set(pillars)).toEqual(new Set(['tools']));

    await page.getByRole('button', {name: /^Not only English/}).click();
    await expect(page).toHaveURL(/[?&]language=other(&|$)/);
    await expect(page.locator('main [data-added]')).toHaveCount(
      tools.filter((item) => (item.langs ?? []).length > 0).length,
    );
  });

  test('a reader long after the newest addition is told so, plainly', async ({page}) => {
    await pinClock(page, plusDays(recent.to, 40));
    await gotoHydrated(page, 'new');
    await expect(page.locator('[data-since-newest]')).toContainText('Nothing has been added since');
  });

  test('the notice is in the page before any script runs, so nothing jumps when it does', async ({browser}) => {
    // It used to be inserted at hydration and push the filters and the list
    // 121px down on a phone (CLS 0.085). Without JavaScript the words the
    // data alone can say are already there; the clock only adds "N days ago".
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    await page.goto('new');
    await expect(page.locator('[data-since-newest]')).toContainText('Nothing has been added since');
    await context.close();
  });
});

test.describe('the homepage strip', () => {
  // Ten days after the newest addition: the reader's own last 30 days then
  // hold some of the additions, not all — and the door still says the count
  // /new opens with, which is the point.
  const DAY = plusDays(recent.to, 10);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayWords = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

  test('each door says the number the page it opens leads with, on the reader’s clock', async ({page}) => {
    const closing = windows.filter((window) => {
      if (window.lifecycle === 'cohort') return false;
      const left = daysLeft(window, DAY);
      return left >= 0 && left <= 13;
    }).length;
    await pinClock(page, DAY);
    await gotoHydrated(page, '');
    const strip = page.locator('[data-hub-pulse]');
    // CHANGED 2026-11-11: each column is a heading, its names and, at its
    // foot, the door to its list, which says the number (the door was the
    // column's heading, "Closing soon →", with the number under it).
    const closingDoor = strip.getByRole('region', {name: 'Closing soon'}).locator('a[data-hub-pulse-closing]');
    await expect(closingDoor).toHaveAttribute('data-hub-pulse-closing', String(closing));
    await expect(closingDoor).toHaveText(
      closing === 0 ? 'All dates: nothing closes in the next 14 days' : `All dates: ${closing.toLocaleString('en-US')} close in the next 14 days`,
    );
    await expect(closingDoor).toHaveAttribute('href', /\/closing-soon$/);
    const addedDoor = strip.getByRole('region', {name: 'Recently added'}).locator('a[data-hub-pulse-added]');
    await expect(addedDoor).toHaveAttribute('data-hub-pulse-added', String(recent.total));
    const words = `${recent.total.toLocaleString('en-US')} added in the 30 days to ${dayWords(recent.to)}`;
    await expect(addedDoor).toHaveText(`All ${words}`);
    await expect(addedDoor).toHaveAttribute('href', /\/new$/);

    // The pages behind the doors print the same numbers.
    await gotoHydrated(page, 'new');
    await expect(page.locator('main header')).toContainText(`The ${recent.total.toLocaleString('en-US')} `);
    await expect(page.locator('main header')).toContainText(`in the 30 days to ${dayWords(recent.to)}`);
    if (closing > 0) {
      await gotoHydrated(page, 'closing-soon');
      await expect(page.locator('main [role="status"]').first()).toContainText(
        `${closing.toLocaleString('en-US')} ${closing === 1 ? 'closes' : 'close'} in the next 14 days`,
      );
    }
  });

  test('it names the next three deadlines on the reader’s day, each linking to its card', async ({page}) => {
    // Restated from closing-soon.json: deadlines only (never a cohort's date
    // or a shutdown), from our last update on, the first dozen in the list's
    // order; on the reader's day, the first three not yet passed (an
    // Anywhere-on-Earth one counts a day longer).
    const carried = windows.filter((window) => window.lifecycle === 'deadline' && window.date >= updated).slice(0, 12);
    const day = plusDays(updated, 2);
    const left = (window: Window) => dayNumber(window.date) - dayNumber(day) + (window.aoe ? 1 : 0);
    const expected = carried.filter((window) => left(window) >= 0).slice(0, 3);
    test.skip(expected.length === 0, 'no deadline in the build after its last update');
    await pinClock(page, day);
    await gotoHydrated(page, '');
    const items = page.locator('[data-hub-pulse] [data-hub-pulse-next] > li');
    await expect(items).toHaveCount(expected.length);
    expect(await items.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-window')))).toEqual(
      expected.map((window) => window.id),
    );
    // Every item keeps its day for a screen reader; a day is shown once, on
    // the first item that closes on it (round 2 review, fix 5).
    for (const [index, window] of expected.entries()) {
      const when = items.nth(index).locator('time');
      await expect(when).toHaveAttribute('datetime', window.date);
      const sameDay = index > 0 && expected[index - 1]!.date === window.date;
      const shown = await when.evaluate((node) => node.closest('p')!.getBoundingClientRect().width > 1);
      expect(shown, `${window.id}: its day is ${sameDay ? 'said once, above' : 'shown'}`).toBe(!sameDay);
      // Its date column says "Same day" to the eye, so it does not read as
      // undated (round 3 review, fix 7); a screen reader hears the date.
      const same = items.nth(index).getByText('Same day', {exact: true});
      if (sameDay) await expect(same).toBeVisible();
      else await expect(same).toHaveCount(0);
    }
    // Round 3 (2026-10-26): a line quoted from the record's region sentence,
    // which may name only a place ("In person in Espoo, Finland."), is
    // labelled "Who and where", as on /closing-soon; only the recorded groups
    // read "Who can apply".
    for (const [index, window] of expected.entries()) {
      if (window.region) {
        await expect(items.nth(index)).toContainText('Who and where:');
        await expect(items.nth(index)).not.toContainText('Who can apply:');
      }
    }
    const first = items.first();
    await expect(first).toContainText(left(expected[0]!) === 0 ? 'closes today' : 'closes ');
    const href = await first.getByRole('link').first().getAttribute('href');
    expect(href, 'its card here, not the provider').toMatch(/^\/ai-coding-for-all\/docs\//);
  });

  test('without JavaScript it says what the data alone can say', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    await page.goto('');
    const strip = page.locator('[data-hub-pulse]');
    const ahead = windows.filter((window) => window.date >= updated).length;
    await expect(strip.locator('a[data-hub-pulse-closing]')).toHaveText(
      `All ${ahead.toLocaleString('en-US')} deadlines and start dates, in date order`,
    );
    await expect(strip.locator('a[data-hub-pulse-added]')).toContainText(
      `All ${recent.total.toLocaleString('en-US')} added in the 30 days to `,
    );
    await expect(strip).toContainText('The Landscape was last updated on');
    await expect(strip).toContainText('including re-checks of existing entries.');
    // The next deadlines after our last update are named before any script
    // runs, with their full dates (2026-10-25).
    const firstAfterUpdate = windows.find((window) => window.lifecycle === 'deadline' && window.date >= updated);
    if (firstAfterUpdate) {
      await expect(strip.locator('[data-hub-pulse-next] > li').first()).toHaveAttribute('data-window', firstAfterUpdate.id);
      await expect(strip.locator('[data-hub-pulse-next] > li').first()).toContainText(dayWords(firstAfterUpdate.date));
    }
    // The newest Updates post, by its own title (2026-10-25), with its date
    // and its own description, then the posts before it and the door to all
    // of them (2026-11-11).
    const dispatch = strip.locator('a[data-hub-pulse-dispatch]');
    await expect(dispatch).toHaveCount(1);
    await expect(dispatch).toHaveAttribute('href', /\/updates\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9-]+$/);
    await expect(dispatch).not.toBeEmpty();
    const update = strip.getByRole('region', {name: 'Latest update'});
    await expect(update.locator('time').first()).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
    expect((await update.locator('p').nth(1).innerText()).length, 'the post’s own description').toBeGreaterThan(40);
    await expect(update.getByRole('link', {name: 'All updates'})).toHaveAttribute('href', /\/updates$/);
    // The five names under "Recently added" are in the page too.
    await expect(strip.locator('[data-hub-pulse-latest] > li')).toHaveCount(5);
    await context.close();
  });

  // "Recently added" was a count over about 120px of nothing. It names five
  // of the newest additions in /new's row design: from the newest day, one
  // from each pillar in turn, a shelf once (the first five rows of /new are
  // usually one shelf). Restated here from recently-added.json.
  test('it names five of the newest additions, as /new lists them', async ({page}) => {
    const newest = recent.items.filter((item) => item.added === recent.to);
    test.skip(newest.length < 5, 'the newest day holds fewer than five additions');
    const pillars = [...new Set(newest.map((item) => recent.shelves[item.shelf]!.pillar))];
    const expected: Added[] = [];
    const shelves = new Set<string>();
    for (const fresh of [true, false]) {
      for (let found = true; found && expected.length < 5; ) {
        found = false;
        for (const pillar of pillars) {
          const row = newest.find(
            (item) => recent.shelves[item.shelf]!.pillar === pillar && !expected.includes(item) && (!fresh || !shelves.has(item.shelf)),
          );
          if (!row || expected.length >= 5) continue;
          expected.push(row);
          shelves.add(row.shelf);
          found = true;
        }
      }
    }
    await gotoHydrated(page, '');
    const rows = page.locator('[data-hub-pulse] [data-hub-pulse-latest] > li');
    expect(await rows.evaluateAll((items) => items.map((item) => item.getAttribute('data-added')))).toEqual(expected.map((item) => item.id));
    // Each is one link — the whole row — with its pillar and shelf and its
    // cost in words beside a dot, as on /new.
    for (const row of await rows.all()) {
      await expect(row.getByRole('link')).toHaveCount(1);
      await expect(row).toContainText(/(Tools|Learning|Opportunities) › /);
      await expect(row.locator('[data-cost]')).toHaveText(/^(Free|Free tier|Freemium|Student offer|Paid|Cost unknown)$/);
      expect((await row.getByRole('link').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // The first opens the card /new opens for the same row.
    const first = await rows.first().getByRole('link').getAttribute('href');
    await gotoHydrated(page, 'new');
    await expect(page.locator(`[data-added="${expected[0]!.id}"] a`).first()).toHaveAttribute('href', first!);
  });

  // No column of the box stands empty: each has names, and the three doors
  // stand on one line.
  test('three columns in one box, each with names, their doors on one line', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await pinClock(page, plusDays(updated, 2));
    await gotoHydrated(page, '');
    const layout = await page.locator('[data-hub-pulse]').evaluate((strip) => {
      const cells = [...strip.querySelectorAll('section')];
      return {
        titles: cells.map((cell) => cell.querySelector('h3')!.textContent!.trim()),
        lefts: new Set(cells.map((cell) => Math.round(cell.getBoundingClientRect().left))).size,
        names: cells.map((cell) => cell.querySelectorAll('li').length),
        doors: new Set(cells.map((cell) => Math.round(cell.querySelector(':scope > p:last-child a')!.getBoundingClientRect().bottom))).size,
        // The longest run of nothing in a cell: from its last name to its door.
        holes: cells.map((cell) => {
          const door = cell.querySelector(':scope > p:last-child')!.getBoundingClientRect().top;
          const last = cell.querySelector(':scope > :nth-last-child(2)')!.getBoundingClientRect().bottom;
          return Math.round(door - last);
        }),
      };
    });
    expect(layout.titles).toEqual(['Recently added', 'Closing soon', 'Latest update']);
    expect(layout.lefts).toBe(3);
    for (const names of layout.names) expect(names).toBeGreaterThanOrEqual(2);
    expect(layout.doors, 'the three doors stand on one line').toBe(1);
    for (const hole of layout.holes) expect(hole, 'no column ends in a hole').toBeLessThan(120);
  });
});
