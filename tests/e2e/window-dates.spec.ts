import fs from 'node:fs';
import path from 'node:path';
import {test, expect, type Page} from '@playwright/test';
import {gotoHydrated} from './helpers';

/**
 * A dated window on the pages that are not about dates: a shelf page's tile
 * (mapStatusText — the words the map, the Directory and the shelf cards
 * share), an entry page's header (ResourceMeta) and the Opportunity
 * Navigator's deadline view.
 *
 * WHY. On 2026-10-16 the tile said "Has a deadline" and made a reader open
 * the card for the date; four entry pages showed a passed deadline beside a
 * primary "Open …" button as if it were current; and the Navigator's "apply
 * before a deadline" view folded the windows closing that day into a closed
 * "Show the remaining" disclosure. Each test pins the reader's clock to a day
 * worked out from the build's own data, so none passes or fails because a
 * date went by.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;
const dayNumber = (iso: string) =>
  Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;
const plusDays = (iso: string, days: number) => new Date((dayNumber(iso) + days) * DAY_MS).toISOString().slice(0, 10);
/** "20 Oct", or "20 Oct 2026" with the year: day before month, in words. */
const dayWords = (iso: string, year: boolean) =>
  `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}${year ? ` ${iso.slice(0, 4)}` : ''}`;
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function pinClock(page: Page, day: string): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day}T09:00:00Z`));
}

const generated = path.join(process.cwd(), '.docusaurus', 'materials-index', 'default');
const readGenerated = (name: string) => JSON.parse(fs.readFileSync(path.join(generated, name), 'utf8'));

// A map row with a dated deadline, on the smallest shelf page that holds one:
// the test needs the row, not the weight of a large page.
const dated = (() => {
  const landscape = readGenerated('landscape.json');
  const sectionPages = readGenerated('shelf-section-pages.json') as Record<string, string>;
  let best: {page: string; id: string; date: string; size: number} | null = null;
  for (const category of landscape.categories) {
    for (const shelf of category.subcategories) {
      const page = sectionPages[shelf.key];
      if (!page) continue;
      const item = shelf.items.find(
        (row: {external?: boolean; lifecycle?: string; lifecycleDate?: string}) =>
          row.external && row.lifecycle === 'deadline' && /^\d{4}-\d{2}-\d{2}$/.test(row.lifecycleDate ?? ''),
      );
      if (item && (best === null || shelf.items.length < best.size)) {
        best = {page: page.replace(/^\//, ''), id: item.id, date: item.lifecycleDate, size: shelf.items.length};
      }
    }
  }
  if (best === null) throw new Error('no map row with a dated deadline sits on a shelf page');
  return best;
})();

test.describe('a dated row on its shelf page', () => {
  const tile = (page: Page) => page.locator(`details[data-landscape-id="${dated.id}"] > summary`).first();

  test('its tile says the day it closes, without the year inside the reader’s year', async ({page}) => {
    const today = plusDays(dated.date, -3);
    await pinClock(page, today);
    await gotoHydrated(page, dated.page);
    const words = `Closes ${dayWords(dated.date, today.slice(0, 4) !== dated.date.slice(0, 4))}`;
    await expect(tile(page)).toHaveAttribute('aria-label', new RegExp(`, ${escapeRegExp(words)}, `));
    await expect(tile(page)).toContainText(words);
    await expect(tile(page)).not.toContainText('Has a deadline');
  });

  test('the day after it, the tile says the date has passed', async ({page}) => {
    await pinClock(page, plusDays(dated.date, 1));
    await gotoHydrated(page, dated.page);
    await expect(tile(page)).toHaveAttribute('aria-label', /, Date passed, /);
  });

  test('without JavaScript it prints the year: "20 Oct" could be any year', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    await page.goto(dated.page);
    await expect(tile(page)).toHaveAttribute(
      'aria-label',
      new RegExp(`, ${escapeRegExp(`Closes ${dayWords(dated.date, true)}`)}, `),
    );
    await context.close();
  });
});

// An entry page whose front matter records a deadline with a day, read the
// way docs-pages.spec.ts reads front matter. The first by path, so every run
// picks the same one.
const entry = (() => {
  const root = path.join(process.cwd(), 'docs');
  const files = (fs.readdirSync(root, {recursive: true}) as string[])
    .filter((file) => file.endsWith('.md'))
    .sort();
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1];
    if (!block) continue;
    const field = (key: string) =>
      block
        .match(new RegExp(`^${key}:\\s*(.*)$`, 'm'))?.[1]
        ?.trim()
        .replace(/^["']/, '') ?? '';
    const date = /^(\d{4}-\d{2}-\d{2})/.exec(field('access_deadline'))?.[1];
    if (field('access_status').replace(/["']/g, '') === 'deadline' && date && field('source')) {
      return {path: `docs/${file.replace(/\.md$/, '')}`, date, lastChecked: field('last_checked').replace(/["']/g, '')};
    }
  }
  throw new Error('no docs page records a dated access_deadline');
})();

test.describe('an entry page with a recorded deadline', () => {
  const header = (page: Page) => page.locator('article header [data-entry-header]');
  // "Availability", the map's word for access_status, since 2026-10-17 (it
  // was "Intake").
  const intake = (page: Page) =>
    header(page).locator('dt', {hasText: /^Availability$/}).locator('xpath=following-sibling::dd');

  test('the day after it, the header says it has passed, above the Open button', async ({page}) => {
    await pinClock(page, plusDays(entry.date, 1));
    await gotoHydrated(page, entry.path);
    const notice = header(page).locator('[data-entry-date-passed]');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(`${dayWords(entry.date, true)}, has passed`);
    const noticeBox = await notice.boundingBox();
    const openBox = await header(page).locator('[data-entry-official]').boundingBox();
    expect(noticeBox!.y, 'the reader meets the notice before the Open button').toBeLessThan(openBox!.y);
    await expect(intake(page)).toHaveText('Date passed');
  });

  test('on its last day it is still open', async ({page}) => {
    await pinClock(page, entry.date);
    await gotoHydrated(page, entry.path);
    await expect(header(page).locator('[data-entry-date-passed]')).toHaveCount(0);
    await expect(intake(page)).not.toHaveText('Date passed');
  });

  test('without JavaScript the deadline is printed with the day it was recorded', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    await page.goto(entry.path);
    await expect(header(page).locator('[data-entry-date-passed]')).toHaveCount(0);
    await expect(header(page)).toContainText(`(as recorded on ${dayWords(entry.lastChecked, true)})`);
    await context.close();
  });
});

test.describe('the Opportunity Navigator', () => {
  const navigator = readGenerated('opportunity-navigator-entries.json') as Array<{
    permalink: string;
    cost: string | null;
    shelf?: string | null;
    access: {status: string; deadline: string | null; region?: string | null; audience?: string[] | null} | null;
  }>;

  test('"apply before a deadline" is one list, soonest first, with no pick and nothing folded', async ({page}) => {
    // The earliest deadline among the routes the page lists (verified free
    // or low-cost access, as its own filter keeps them): every dated route is
    // still ahead that day, and the first one closes on it.
    const deadlines = navigator
      .filter((row) => row.access && row.cost && row.cost !== 'paid' && row.cost !== 'unknown')
      .map((row) => (row.access!.status === 'deadline' ? /^\s*(\d{4}-\d{2}-\d{2})/.exec(row.access!.deadline ?? '')?.[1] : null))
      .filter((date): date is string => Boolean(date))
      .sort();
    const today = deadlines[0]!;
    await pinClock(page, today);
    await gotoHydrated(page, 'opportunity-navigator?status=apply-now');
    // CHANGED (discovery round, 2026-10-30): the view is the need view for
    // every kind, refined to "apply before a deadline": one section, its rows
    // in date order. The promise is unchanged.
    const results = page.locator('[data-by-date]');
    await expect(results).toBeVisible();
    const count = Number((await results.locator('h2').innerText()).match(/(\d[\d,]*)\s*$/)![1].replace(/,/g, ''));
    expect(count, 'enough routes for an order to mean something').toBeGreaterThan(1);
    // The deadline view suggests no start.
    await expect(page.locator('[data-starts]')).toHaveCount(0);
    // Nothing folded: no index, no "Show N more" (each row keeps its own
    // "Who qualifies" receipt, which folds nothing away from the list).
    await expect(results.locator('[data-index]')).toHaveCount(0);
    await expect(results.locator('summary', {hasText: /^Show \d+ more/})).toHaveCount(0);
    const rows = results.locator('ul[role="list"]').first().locator(':scope > li');
    const days = await rows.evaluateAll((items) => items.map((item) => item.getAttribute('data-deadline')));
    expect(days.length, 'every match is in the one list, none folded away').toBe(count);
    const dated = days.filter((day): day is string => Boolean(day));
    expect(dated, 'soonest first').toEqual([...dated].sort());
    expect(days.slice(dated.length).every((day) => !day), 'a deadline with no day comes after every dated one').toBe(true);
    expect(dated[0], 'nothing already closed, and the first closes today').toBe(today);
    await expect(rows.first()).toContainText('closes today');
  });

  // CHANGED (discovery round, 2026-10-30): the say-once header line is gone
  // with the old list ("Unless a row says otherwise: Has a deadline — apply");
  // each row's one facts line now carries its own state, so what is checked is
  // that state's words. The "anyone" rule (inspect3 review, fix 1) is kept:
  // no row prints "no status needed" beside a region sentence it records.
  test('in the deadline view each row says its deadline in words, and never "no status needed" beside a place', async ({page}) => {
    await gotoHydrated(page, 'opportunity-navigator?status=apply-now');
    const rows = page.locator('[data-by-date] ul[role="list"]').first().locator(':scope > li');
    // CHANGED 2026-10-31 (maintenance round): the same "more than three rows"
    // bar, polled. The deadline list renders in a deferred pass after
    // hydration; a one-shot count under the full suite's load read 0 twice
    // (6/6 passed alone), as landscape-compare-downloads did on 2026-10-30.
    await expect.poll(() => rows.count()).toBeGreaterThan(3);
    // CHANGED 2026-11-11 (one row type): the date is the row's When column
    // ("Closes 11 Nov", then how far off), and "No status needed" lives only
    // in its labelled Who column, beside a short Where ("Kenya only"), never
    // in the facts line beside a place sentence.
    const own = await rows.evaluateAll((items) => items.map((item) => ({
      deadline: item.getAttribute('data-deadline'),
      when: (item.querySelector(':scope > div [data-when] [data-deadline]') as HTMLElement | null)?.textContent ?? '',
      facts: (item.querySelector('[data-row-facts]') as HTMLElement | null)?.textContent ?? '',
      time: item.querySelector(':scope > div [data-when] time')?.getAttribute('datetime') ?? null,
      href: item.querySelector('a[href]')?.getAttribute('href') ?? '',
    })));
    const byPermalink = new Map(navigator.map((row) => [row.permalink, row]));
    for (const row of own) {
      if (row.deadline) {
        // A cohort's date in its note's word ("Apply by 4 Dec", "Starts 12
        // Oct", "Cohort date 9 Nov"), never "Starts" by default (review 2).
        expect(row.when, 'a dated row says its date in words').toMatch(new RegExp(`^(Closes|Apply by|Starts|Ends|Cohort date) ${dayWords(row.deadline, false)}|^(Closed|Started|Ended|Cohort date passed) ${dayWords(row.deadline, true)}`));
        expect(row.time, 'with its date machine-readable').toBe(row.deadline);
      }
      const permalink = row.href.replace(/^\/ai-coding-for-all/, '');
      const record = byPermalink.get(permalink);
      expect(record, `row ${permalink} is a generated entry`).toBeTruthy();
      if (record!.access?.region) {
        expect(row.facts, `${permalink} records a sentence, so it does not also say "no status needed"`).not.toMatch(/no status needed/i);
      }
    }
  });

  test('"a free AI coding tool" starts with a coding tool, never one built for one way of working', async ({page}) => {
    const assistive = new Set(navigator.filter((row) => row.shelf === 'accessible-input').map((row) => row.permalink));
    expect(assistive.size, 'the build still has voice, screen-reader or switch-input tools to keep out').toBeGreaterThan(0);
    await gotoHydrated(page, 'opportunity-navigator?need=tools');
    // Round 3: the starts are the Featured rows for this need, in their
    // reviewed order (NEED_PICK_ORDER), shown above the list ("Suggested
    // starting points" since 2026-10-31).
    const starts = page.locator('[data-starts] [data-start]');
    const hrefs = await starts.evaluateAll((items) =>
      items.map((item) => (item.querySelector('h3 a[href]')?.getAttribute('href') ?? '').replace(/^\/ai-coding-for-all/, '')));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs[0], 'a coding tool you use, not a plan or a sandbox').toMatch(/^\/docs\/tools\//);
    for (const href of hrefs) expect(assistive.has(href), `the start ${href} is not built for one way of working`).toBe(false);
  });

  // REVIEW 2026-11-28: the day after its printed date, a window its own
  // evidence dates Anywhere on Earth is still open, and /closing-soon said
  // "Closes today" while this view had dropped it and its row read "Closed".
  test('an Anywhere-on-Earth deadline is still listed, and open, the day after its date', async ({page}) => {
    const front = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.docusaurus', 'opportunity-pages', 'default', 'opportunity-front.json'), 'utf8')) as {
      catalogue: Array<{id: string; aoe?: true; access: {status: string; deadline: string | null}}>;
    };
    const aoe = front.catalogue.find((offer) => offer.aoe && offer.access.status === 'deadline' && /^\d{4}-\d{2}-\d{2}/.test(offer.access.deadline ?? ''));
    test.skip(!aoe, 'this build has no Anywhere-on-Earth deadline in the Navigator');
    const day = aoe!.access.deadline!.slice(0, 10);
    await pinClock(page, plusDays(day, 1));
    await gotoHydrated(page, 'opportunity-navigator?status=apply-now');
    const row = page.locator(`[data-by-date] li[data-offer="${aoe!.id}"]`);
    await expect(row, 'still under "Apply by a deadline"').toHaveCount(1);
    const when = row.locator(':scope > div [data-when] [data-deadline]');
    await expect(when).toContainText(`Closes ${dayWords(day, false)}`);
    await expect(when).toContainText('today · Anywhere on Earth time');
    // A day later it has closed everywhere, and this view drops it.
    await pinClock(page, plusDays(day, 2));
    await gotoHydrated(page, 'opportunity-navigator?status=apply-now');
    await expect(page.locator('[data-by-date]')).toBeVisible();
    await expect(page.locator(`[data-by-date] li[data-offer="${aoe!.id}"]`)).toHaveCount(0);
  });
});

// A cohort's day on the Landscape and on its shelf page, in the Navigator's
// words (src/lib/dayWords.ts, read from the record's own note at build).
// FINAL REVIEW, 2026-11-12: every cohort tile said "Starts on set dates" —
// Code the Dream eleven days after its applications closed on 1 November,
// while the Navigator said "Closed 1 Nov 2026" and Closing soon
// "Applications closed". These three are the review's measured rows; each
// expectation is checked against the build's own reading first, so a later
// data change fails here with a reason instead of a riddle.
test.describe('a cohort with a day says what the day is', () => {
  const landscape = readGenerated('landscape.json');
  const sectionPages = readGenerated('shelf-section-pages.json') as Record<string, string>;
  const rowOf = (id: string) => {
    for (const category of landscape.categories) {
      for (const shelf of category.subcategories) {
        const item = shelf.items.find((row: {id: string}) => row.id === id);
        if (item) return {item, page: (sectionPages[shelf.key] ?? '').replace(/^\//, '')};
      }
    }
    throw new Error(`${id} is not on the Landscape`);
  };
  const READER_DAY = '2026-11-12';
  // A day after the apply-by cohort below has closed on the reader's clock.
  const AFTER_CLOSE_DAY = '2026-12-05';
  const COHORTS = [
    // [id, what its note says the day is, passed at build, server words, words on READER_DAY]
    // 2026-11-28: Code the Dream left this table: re-read that day, 21 March 2027
    // is its Summer 2027 last day to apply, so its row is now a deadline, not a
    // cohort. The NeurIPS Competition Track's workshops start on 11 December.
    ['neurips-competition-track', 'starts', false, 'Starts 11 Dec 2026', 'Starts 11 Dec'],
    ['cyberport-ccmf-hong-kong-programme', 'apply-by', false, 'Apply by 1 Dec 2026', 'Apply by 1 Dec'],
    ['school-21-uzbekistan', 'starts', false, 'Starts 30 Nov 2026', 'Starts 30 Nov'],
  ] as const;
  const tile = (page: Page, id: string) => page.locator(`details[data-landscape-id="${id}"] > summary`).first();
  const said = (words: string) => new RegExp(`, ${escapeRegExp(words)}, `);

  test('the build reads each note as the Opportunities pages do', () => {
    for (const [id, means, passed] of COHORTS) {
      const {item} = rowOf(id);
      expect(item.lifecycle, id).toBe('cohort');
      expect(item.cohortMeans, `${id}: what its note says the day is`).toBe(means);
      expect(Boolean(item.cohortPassed), `${id}: behind the catalogue's last update`).toBe(passed);
    }
  });

  test('without JavaScript the Landscape tile says it, with the year, and never "Starts on set dates"', async ({browser}) => {
    const context = await browser.newContext({javaScriptEnabled: false, viewport: {width: 1440, height: 900}});
    const page = await context.newPage();
    await page.goto('landscape');
    for (const [id, , , server] of COHORTS) {
      await expect(tile(page, id), id).toHaveAttribute('aria-label', said(server));
      await expect(tile(page, id).locator('[data-map-name]'), id).toHaveAttribute(
        'data-fact',
        `${server.charAt(0).toLowerCase()}${server.slice(1)}`.replace(/ /g, ' '),
      );
      await expect(tile(page, id), id).not.toHaveAttribute('aria-label', /Starts on set dates/);
    }
    await context.close();
  });

  test('on the reader’s clock the Landscape tile and its card say it, and a closed one says so', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await pinClock(page, READER_DAY);
    await gotoHydrated(page, 'landscape');
    for (const [id, , , , reader] of COHORTS) {
      await expect(tile(page, id), id).toHaveAttribute('aria-label', said(reader));
    }
    // Once a cohort's day passes on the reader's clock, its card says Closed,
    // the day, and what to do now.
    await pinClock(page, AFTER_CLOSE_DAY);
    await gotoHydrated(page, `landscape?q=${encodeURIComponent('Cyberport')}`);
    await expect(page.getByRole('status').first()).toHaveText(/^[\d,]+ of [\d,]+ shown/, {timeout: 20_000});
    const entry = page.locator('details[data-landscape-id="cyberport-ccmf-hong-kong-programme"]').first();
    await entry.locator('> summary').scrollIntoViewIfNeeded();
    await entry.locator('> summary').click();
    await expect(entry).toHaveAttribute('open', '');
    await expect(entry.locator('[class*="cardLifecycle"]').first()).toContainText(
      'Closed 1 Dec 2026 — check the official page for the next round.',
    );
  });

  test('on its shelf page the tile and the card say it too', async ({page}) => {
    await pinClock(page, AFTER_CLOSE_DAY);
    const {page: shelfPage} = rowOf('cyberport-ccmf-hong-kong-programme');
    expect(shelfPage, 'Cyberport CCMF has a shelf page').not.toBe('');
    // Arriving at its card the way Closing soon and the Navigator link it.
    await gotoHydrated(page, `${shelfPage}#shelf-entry-cyberport-ccmf-hong-kong-programme`);
    await expect(tile(page, 'cyberport-ccmf-hong-kong-programme')).toHaveAttribute('aria-label', said('Closed 1 Dec 2026'));
    const line = page.locator('details[data-landscape-id="cyberport-ccmf-hong-kong-programme"][open] [class*="lifecycle"]').first();
    await expect(line).toContainText('Closed 1 Dec 2026 — check the official page for what’s open now.');
  });
});
