import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';
import fs from 'node:fs';
import path from 'node:path';

// /learning — the learning map.
//
// The properties pinned here are the ones that would make the page not worth
// its own route if they broke: the whole catalogue must be in the server HTML
// (a reader with scripting off gets every row and every link, not an empty
// shell), a question that crosses shelves must actually be answerable, the
// answer must be shareable as a URL, and nothing may be ranked.
//
// The route is the third map beside /landscape and /people, so the visual
// contract is checked too: same tile grammar, same group header, real cells in
// both themes.

/** The number the status line leads with. It reads "All 1,855" until a filter
 * is set and "277 of 1,855" after (2026-10-17; it was "1855 of 1855 shown"),
 * so a bare /^(\d+)/ would read the thousands digit alone. */
const statusNumber = (text: string | null): number =>
  Number(/^\s*(?:All\s+)?(\d[\d,]*)/.exec(text ?? '')?.[1]?.replace(/,/g, '') ?? -1);

const index = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), '.docusaurus', 'materials-index', 'default', 'learning-index.json'),
    'utf8',
  ),
) as {
  shelves: Array<{key: string; label: string}>;
  items: Array<{
    id: string;
    name: string;
    shelf: string;
    cost?: string;
    level?: string;
    langs?: string[];
    routeStart?: boolean;
    logo?: string;
    landmark?: string;
    recommendedFor?: string;
    summary?: string;
    topics?: string[];
    onSite?: Array<{permalink: string; title: string}>;
    mentionedIn?: Array<{permalink: string; title: string}>;
    madeBy?: string;
    lifecycle?: string;
    lifecycleDate?: string;
    scope?: string;
  }>;
};

/** Since 2026-11-04 a long list folds on wide screens too: open the fold that
 * holds a row, as a reader would, before reading or pressing it. */
async function reveal(page: import('@playwright/test').Page, id: string): Promise<void> {
  const tile = page.locator(`#learn-${id}`);
  if (await tile.isVisible()) return;
  await tile.locator('xpath=ancestor::*[@data-map-fold-scope][1]/details[@data-map-fold]/summary').click();
  await expect(tile).toBeVisible();
}


// CHANGED 2026-09-24: /learning's tiles take the Landscape's accessible-name
// pattern — "Name, Free, expand for sources and links", with "recommended
// pick" on a pick — so cost and emphasis are heard on every map. What this
// pins is unchanged: the name is said once, and the aria-hidden monogram is
// not read as a second word before it.
test('a fallback monogram does not repeat the learning item name for assistive tech', async ({page}) => {
  const item = index.items.find((row) => !row.logo && !row.landmark)!;
  expect(item, 'the catalogue has a compact item without a logo').toBeTruthy();
  await gotoHydrated(page, 'learning');
  await reveal(page, item.id);
  const summary = page.locator(`#learn-${item.id} > summary`);
  const escaped = item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await expect(summary).toHaveAccessibleName(new RegExp(`^${escaped}, .*expand for sources and links$`));
  const label = (await summary.getAttribute('aria-label')) ?? '';
  expect(label.split(item.name).length - 1, 'the name is said once').toBe(1);
});

test('the whole catalogue is in the server HTML, not fetched', async ({page}) => {
  // Scripting off. Every row must still be there, with its link, inside a
  // closed <details> — the same contract the shelf pages hold.
  await page.context().addInitScript(() => {});
  const response = await page.goto('learning');
  const html = (await response!.text()) ?? '';
  expect(html.length).toBeGreaterThan(100_000);
  // The production HTML is minified with unquoted attributes, so `id=learn-x`
  // and `id="learn-x"` both occur depending on how the build ran.
  // Anchor specifically on the details start tag. `data-learn-id=learn-x`
  // also contains the substring `id=learn-`; the old loose regex counted a
  // second row whenever an item's canonical id itself began with `learn-`.
  const rendered = (html.match(/<details[^>]+\bid="?learn-/g) ?? []).length;
  expect(rendered, 'every projected row is server-rendered').toBe(index.items.length);
  expect(html).not.toContain('<details open');
});

test('without JavaScript an opened card is not clipped by the fixed row unit', async ({
  browser,
}) => {
  // The landmark geometry gives .tiles a fixed row unit so compact tiles can
  // stack beside a two-row cell. Without scripting a card opens IN FLOW and is
  // far taller than one row, so the same rule that makes the landmarks work
  // could clip every card to 38px — and no gate reads a page with JavaScript
  // off, so nothing else would notice.
  const context = await browser.newContext({javaScriptEnabled: false});
  const page = await context.newPage();
  await page.goto('learning');
  await page.locator('main details[id^="learn-"] > summary').first().click();
  const measured = await page.locator('main details[open]').first().evaluate((details) => {
    const cell = details.parentElement!;
    const card = details.querySelector('div')!;
    return {
      cardBottom: card.getBoundingClientRect().bottom,
      cellBottom: cell.getBoundingClientRect().bottom,
      cardHeight: card.getBoundingClientRect().height,
    };
  });
  expect(measured.cardHeight, 'the card actually rendered').toBeGreaterThan(60);
  expect(
    measured.cardBottom,
    'the card is clipped out of its grid cell with scripting off',
  ).toBeLessThanOrEqual(measured.cellBottom + 2);
  await context.close();
});

test('a question that crosses shelves is answerable, and the answer is a URL', async ({page}) => {
  // The reason the page exists. Free + newcomer + Spanish spans several
  // shelves; on the shelf pages that is one visit each, with no shareable
  // result at the end of it.
  await gotoHydrated(page, 'learning?cost=free&level=newcomer&language=es');
  const status = await page.locator('[role="status"]').textContent();
  const shown = Number((status ?? '').match(/^(\d+)/)?.[1] ?? 0);
  expect(shown).toBeGreaterThan(5);
  expect(shown).toBeLessThan(index.items.length);

  const groups = await page.locator('main section[aria-labelledby^="lgrp-"]').count();
  expect(groups, 'a single-shelf answer belongs on that shelf, not here').toBeGreaterThan(3);

  // The controls show what the URL asked for, rather than the URL quietly
  // filtering behind an unchanged-looking bar.
  await expect(page.locator('#learning-level')).toHaveValue('newcomer');
  await expect(page.locator('#learning-language')).toHaveValue('es');
});

test('filters, the axis and the back button all agree with the address bar', async ({page}) => {
  await gotoHydrated(page, 'learning');
  const status = () => page.locator('[role="status"]').textContent();
  const all = statusNumber(await status());
  expect(all, 'the unfiltered board counts every row').toBe(index.items.length);

  // The chip finishes the row's "I want to…" (2026-10-17).
  await page.getByRole('button', {name: /^build agents/}).click();
  await expect.poll(async () => new URL(page.url()).search).toContain('topic=ai-agents');
  const filtered = statusNumber(await status());
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(all);

  // Reading the URL only on mount is the version that looks right and is not:
  // Back returns the address bar and leaves the board filtered.
  await page.goBack();
  await expect.poll(async () => new URL(page.url()).search).toBe('');
  await expect.poll(async () => statusNumber(await status())).toBe(all);

  await page.goForward();
  await expect.poll(async () => statusNumber(await status())).toBe(filtered);

  // The axis is in the URL too, so a grouped view can be linked.
  await page.getByRole('button', {name: 'Topic'}).click();
  await expect.poll(async () => new URL(page.url()).search).toContain('by=topic');
});

// A dated row's chip used to say only "Has a deadline", on this map alone:
// Code in Place read so 19 days after it closed, while /landscape said "Date
// passed" of the same row (promises P2, visual D4). The tile and the card now
// say the day, and that it has passed, on the reader's clock.
test('a dated row says the day it closes, and that the date has passed once it has', async ({page}) => {
  const row = index.items.find(
    (item) => item.lifecycle === 'deadline' && /^\d{4}-\d{2}-\d{2}/.test(item.lifecycleDate ?? ''),
  );
  expect(row, 'a learning row carries a dated deadline').toBeTruthy();
  const day = row!.lifecycleDate!.slice(0, 10);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const words = `${Number(day.slice(8, 10))} ${months[Number(day.slice(5, 7)) - 1]}`;
  const shift = (iso: string, days: number) =>
    new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const summary = page.locator(`#learn-${row!.id} > summary`);

  await page.clock.setFixedTime(new Date(`${shift(day, -1)}T09:00:00Z`));
  await gotoHydrated(page, 'learning');
  await expect(summary).toContainText(`Closes ${words}`);
  await expect(summary).not.toContainText('Has a deadline');

  await page.clock.setFixedTime(new Date(`${shift(day, 1)}T09:00:00Z`));
  await gotoHydrated(page, 'learning');
  await expect(summary).toContainText('Date passed');
  await reveal(page, row!.id);
  await summary.click();
  const line = page.locator(`#learn-${row!.id} [data-learn-lifecycle]`);
  await expect(line, 'the card says the date and that it has passed').toContainText('Date passed');
  await expect(line).toContainText(words);
  await expect(line).toContainText('check the official page for the next round');
});

// The Language Navigator hands a reader to /learning?language=es (newcomer
// judge D1, 2026-10-17). The first chip they pressed there, "code with AI
// tools", used to drop the language: 113 became 435, opening on an NPTEL
// course and a Polish one. A chip keeps the language and the cost.
test('a starting point keeps the language and cost the reader arrived with', async ({page}) => {
  await gotoHydrated(page, 'learning?language=es&cost=free');
  const chip = page.getByRole('button', {name: /^code with AI tools/});
  const promised = Number(((await chip.locator('span').textContent()) ?? '').replace(/,/g, ''));
  const want = index.items.filter(
    (item) =>
      item.cost === 'free' &&
      (item.langs ?? []).some((code) => code === 'es' || code.startsWith('es-')) &&
      (item.topics ?? []).includes('ai-assisted-coding'),
  ).length;
  expect(want, 'the catalogue has free Spanish rows about coding with AI').toBeGreaterThan(0);
  expect(promised, 'the chip counts what a press gives in Spanish, free').toBe(want);
  await chip.click();
  await expect.poll(async () => new URL(page.url()).searchParams.get('topic')).toBe('ai-assisted-coding');
  const params = new URL(page.url()).searchParams;
  expect(params.get('language'), 'the language survives the chip').toBe('es');
  expect(params.get('cost'), 'and so does the cost').toBe('free');
  await expect(page.locator('#learning-language')).toHaveValue('es');
  await expect.poll(async () => statusNumber(await page.locator('[role="status"]').first().textContent())).toBe(want);
  // Pressing it again steps back to Spanish, not to the whole map.
  await chip.click();
  await expect.poll(async () => new URL(page.url()).searchParams.get('topic')).toBe(null);
  expect(new URL(page.url()).searchParams.get('language')).toBe('es');
});

test('a facet menu never offers a value that returns nothing', async ({page}) => {
  await gotoHydrated(page, 'learning?kind=books');
  for (const id of ['#learning-level', '#learning-kind']) {
    const zeros = await page.locator(`${id} option`).evaluateAll((options) =>
      options
        .map((option) => (option as HTMLOptionElement).textContent ?? '')
        .filter((text) => / \(0\)$/.test(text)),
    );
    expect(zeros, `${id} offers a dead end`).toEqual([]);
  }
});

// A shelf key is a public address (?kind=), and until 2026-09-24 a dead one
// opened "0 of 1575 shown" with a blank Kind select. A value that names no
// shelf is now dropped, said in one line, and cleared from the address; a
// RETIRED key (data/retired-ids.json `shelves`) is forwarded to its successor.
// Both are resolved where the URL is read (learningStateFromSearch), so the
// board never counts the dead key first.
test('a ?kind= that names no shelf says so and shows every kind, never "0 of N"', async ({page}) => {
  await gotoHydrated(page, 'learning?kind=no-such-shelf&level=newcomer');
  await expect(page.getByText(/a kind of material called “no-such-shelf”, so here is every kind/)).toBeVisible();
  await expect(page.locator('#learning-kind')).toHaveValue('');
  await expect.poll(() => new URL(page.url()).search).toBe('?level=newcomer');
  const text = (await page.locator('[role="status"]').first().textContent()) ?? '';
  expect(Number(/^(\d+) of/.exec(text.trim())?.[1] ?? 0)).toBeGreaterThan(0);
  // The notice describes the arrival, not the board: the next choice clears it.
  await page.locator('#learning-level').selectOption('');
  await expect(page.getByText(/a kind of material called/)).toHaveCount(0);
});

// Publisher (2026-09-24): ?maker= (?by= is the axis) is a select under More
// filters, opened on arrival like every other field that lives there, and the
// count is exactly the rows the projection records with that publisher.
test('?maker= filters by publisher, shows its control, and survives the URL', async ({page}) => {
  const expected = index.items.filter((item) => item.madeBy === 'university').length;
  expect(expected, 'no learning row records madeBy university — the hub pages carry made_by').toBeGreaterThan(0);
  await gotoHydrated(page, 'learning?maker=university&by=topic');
  await expect(page.locator('#learning-maker')).toHaveValue('university');
  await expect(page.locator('#learning-maker')).toBeVisible();
  await expect
    .poll(async () => Number(/^(\d+) of/.exec(((await page.locator('[role="status"]').first().textContent()) ?? '').trim())?.[1] ?? -1))
    .toBe(expected);
  expect(new URL(page.url()).searchParams.get('by')).toBe('topic');
  await page.locator('#learning-maker').selectOption('');
  await expect.poll(() => new URL(page.url()).searchParams.get('maker')).toBe(null);
  await page.goBack();
  await expect(page.locator('#learning-maker')).toHaveValue('university');
});

test('a retired ?kind= is forwarded to the shelf that replaced it', async ({page}) => {
  const shelves =
    (
      JSON.parse(
        fs.readFileSync(
          path.join(process.cwd(), '.docusaurus', 'materials-index', 'default', 'retired-aliases.json'),
          'utf8',
        ),
      ) as {shelves?: Record<string, string>}
    ).shelves ?? {};
  const forward = Object.entries(shelves).find(
    ([from, to]) => from.startsWith('resources/') && to.startsWith('resources/'),
  );
  test.skip(!forward, 'no retired Resources shelf key is registered yet');
  const [from, to] = forward!.map((key) => key.split('/')[1]);
  await gotoHydrated(page, `learning?kind=${from}`);
  await expect(page.locator('#learning-kind')).toHaveValue(to);
  await expect.poll(() => new URL(page.url()).searchParams.get('kind')).toBe(to);
  await expect(page.getByText(/a kind of material called/)).toHaveCount(0);
});

test('opening a row shows what it is and links out to its evidence', async ({page}) => {
  await gotoHydrated(page, 'learning');
  const first = page.locator('main details[id^="learn-"]').first();
  await first.locator('> summary').click();
  await expect(first).toHaveJSProperty('open', true);

  // The name leads; the maintenance date stays quiet at the foot of the card.
  // CHANGED round 3 (2026-10-27): the day in words, in <time datetime>, as
  // the other maps print it ("Checked 4 Aug 2026"; it was "2026-08-04").
  await expect(first.locator('p[class*="cardName"]')).not.toBeEmpty();
  await expect(first.locator('p[class*="checked"]')).toHaveText(
    /Checked \d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}/,
  );
  await expect(first.locator('p[class*="checked"] time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);

  // The evidence lives once, on the shelf that owns the row. The map links to
  // it rather than copying it.
  const toShelf = first.locator('a[href*="#shelf-entry-"]');
  expect(await toShelf.count()).toBeGreaterThan(0);

  // One card at a time, like the other two maps.
  const second = page.locator('main details[id^="learn-"]').nth(1);
  await second.locator('> summary').click();
  await expect(second).toHaveJSProperty('open', true);
  await expect(first).toHaveJSProperty('open', false);
  await expect(second.locator('> div')).toBeFocused();
});

// CHANGED 2026-09-24: the board is no longer a grey slab of 1px-gap cells;
// each tile is its own bordered row on the page ground (the maps' shared
// family). So a cell is "drawn" when its tile has an opaque ground, a border
// that reads against the page, and a name in readable ink — in both themes.
test('the board draws cells in both themes, and groups are not ordered by size', async ({page}) => {
  await gotoHydrated(page, 'learning');
  const luminance = (rgb: string) => {
    const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
    const seen = await page.locator('main details[data-learn-id] > summary').first().evaluate((tile) => ({
      ground: getComputedStyle(tile).backgroundColor,
      border: getComputedStyle(tile).borderTopColor,
      ink: getComputedStyle(tile.querySelector('[data-map-name]')!).color,
    }));
    expect(seen.ground, `a tile is transparent in ${theme}`).not.toMatch(
      /rgba\(0, 0, 0, 0\)|transparent/,
    );
    expect(ratio(seen.border, seen.ground), `the tile edge is invisible in ${theme}`).toBeGreaterThan(1.2);
    expect(ratio(seen.ink, seen.ground), `the tile name is unreadable in ${theme}`).toBeGreaterThanOrEqual(4.5);
  }
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));

  // Group order is the shelf order, fixed. If it followed size, the board
  // would reorder itself as the reader filtered — a ranking wearing a layout.
  const counts = await page
    .locator('main section[aria-labelledby^="lgrp-"] h2 [class*="count_"]')
    .allTextContents();
  const numbers = counts.map((text) => Number(text.replace(/,/g, '').match(/\d+/)?.[0] ?? 0));
  const descending = [...numbers].sort((a, b) => b - a);
  expect(numbers).not.toEqual(descending);
});

test('a landmark is the same tile with more space, and it carries its own reason', async ({
  page,
}) => {
  // CHANGED 2026-09-08: emphasis used to come from `routeStart` — a shelf's
  // own routing decision, 99 rows of it — so this test asserted 99 enlarged
  // tiles and that each one appeared in some shelf's intents block. It now
  // comes from `landmark`, an authored sentence on the entry itself saying why
  // it is a reference point, so what is asserted is the sentence: the reader
  // sees the reason for the size, not just the size.
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');

  const landmarks = page.locator('main li[data-map-pick]');
  const count = await landmarks.count();
  const authored = new Map(
    index.items.filter((item) => item.landmark).map((item) => [item.id, item.landmark!]),
  );
  expect(authored.size, 'no learning row carries a landmark sentence').toBeGreaterThan(0);
  expect(count, 'every authored landmark is drawn as one').toBe(authored.size);
  expect(count / index.items.length, 'emphasis stays a minority of the map').toBeLessThan(0.05);

  // WHICH rows are emphasised is not a judgement this page makes: it is
  // authored on the Landscape row and gated by validate-landscape.mjs. If the
  // page ever started picking its own, this is what would catch it.
  const rendered = await landmarks.evaluateAll((cells) =>
    cells.map((cell) => (cell.querySelector('details')?.id ?? '').replace(/^learn-/, '')),
  );
  for (const id of rendered) {
    expect(authored.has(id), `${id} is drawn as a landmark with no authored reason`).toBe(true);
  }

  // The sentence under the name is the AUTHORED reason, not the summary. A
  // summary says what the thing is, which every tile could say; only the
  // reason justifies the size.
  //
  // The SCOPE — "Recommended for: …" — is what stops a recommendation being
  // puffery. Since 2026-09-23 it leads the open card instead of trailing the
  // tile line, where the two-line clamp cut it on 19 of 54 picks at 1440px.
  // So: the tile shows exactly the authored reason, and opening it shows who
  // the pick is for.
  const firstId = rendered[0];
  const why = (await landmarks.first().locator('summary [class*="why_"]').textContent())?.trim() ?? '';
  const reason = authored.get(firstId)!;
  expect(why, 'the tile does not show its authored reason').toBe(reason);
  const scope = index.items.find((item) => item.id === firstId)?.recommendedFor;
  if (scope) {
    await landmarks.first().locator('summary').click();
    await expect(
      landmarks.first().locator('[class*="cardWhy"]'),
      'the open card does not say who the pick is for',
    ).toContainText(`Recommended for: ${scope}`);
    await page.keyboard.press('Escape');
  }
  const summary = index.items.find((item) => item.id === firstId)?.summary;
  if (summary && summary !== authored.get(firstId)) {
    expect(why, 'the tile is showing the summary, not the reason').not.toBe(summary);
  }

  // Same component, more space.
  const landmarkBox = await landmarks.first().boundingBox();
  const plainBox = await page
    .locator('main li:not([data-map-pick])')
    .filter({has: page.locator('details[id^="learn-"]')})
    .first()
    .boundingBox();
  expect(landmarkBox!.width).toBeGreaterThan(plainBox!.width * 1.8);
  expect(landmarkBox!.width).toBeLessThan(plainBox!.width * 2.3);
  await expect(landmarks.first().locator('[data-map-name]')).toHaveCount(1);
});

test('a landmark leads its group, on every axis', async ({page}) => {
  // CHANGED 2026-09-08, and this is the assertion that replaced 'emphasis only
  // appears on the axis whose reason it carries'. That gate was right about
  // `routeStart`: "this SHELF names it as a start" is false of the language
  // group the same row lands in, and drawing every enlarged tile into the
  // English group was a claim this site does not make. `landmark` is a
  // judgement about the ENTRY, authored on it with its own sentence, so it
  // holds wherever the entry appears — and the sentence travels with it.
  //
  // CHANGED 2026-09-20: the axis is switched with the control a reader uses,
  // not by reloading the page four times. Four hydrations of /learning cost
  // 14s alone and timed out at 30s beside five other workers. `updateAxis`
  // sets the same state the URL does and writes the URL from it, and the URL
  // half is pinned by 'filters, the axis and the back button all agree with
  // the address bar'. Each switch is confirmed through the control's own
  // aria-pressed before anything is measured, so a click that did nothing
  // fails here instead of measuring the previous axis a second time.
  await gotoHydrated(page, 'learning');
  const axes = page.getByRole('group', {name: 'Browse by'});
  for (const [axis, label] of [
    ['shelf', 'Kind of material'],
    ['topic', 'Topic'],
    ['level', 'Level'],
    ['language', 'Language'],
  ] as const) {
    const button = axes.getByRole('button', {name: label, exact: true});
    await button.click();
    await expect(button, `the ${axis} axis did not take`).toHaveAttribute('aria-pressed', 'true');
    const drawn = await page.locator('li[data-map-pick]').count();
    expect(drawn, `browsing by ${axis} lost every reference point`).toBeGreaterThan(0);
    const offenders = await page.evaluate(() => {
      const bad: string[] = [];
      for (const list of document.querySelectorAll('main [data-map-fold-scope] > ul')) {
        const cells = [...list.children] as HTMLElement[];
        const marked = cells.filter((cell) => cell.hasAttribute('data-map-pick'));
        if (marked.length === 0) continue;
        if (cells.slice(0, marked.length).some((cell) => !cell.hasAttribute('data-map-pick'))) {
          bad.push(cells[0]?.querySelector('details')?.id ?? '?');
        }
      }
      return bad;
    });
    expect(offenders, `a group on the ${axis} axis does not open with its landmarks`).toEqual([]);
  }
});

test('no landmark spills out of its cell, at any column width', async ({page}) => {
  // The failure this catches actually happened: a 68-character title asked for
  // its intrinsic width as a flex basis, would not fit beside the logo, and
  // wrapped the head into four lines — 46px past the two rows the cell has,
  // over the tiles below. It was invisible at 1440 in a screenshot and obvious
  // in a measurement.
  //
  // CHANGED 2026-09-20: ONE load, ten resizes. It used to reload /learning at
  // every width — ten hydrations of the heaviest page in this file, 17s alone
  // and a 30s timeout beside five other workers, which reported the machine
  // rather than the page. The board is a plain CSS grid (`repeat(auto-fill,
  // minmax(17rem, 1fr))`), so a resize re-lays it out exactly as a reload
  // does; measured both ways at all ten widths on 2026-09-20, same cells, same
  // columns, same overflow.
  //
  // What a resize would NOT survive is a board that measured its columns once
  // at mount: the ten widths would silently all be the first one and every
  // assertion would pass against a layout nobody tested. So the column count
  // is read at each width and the run fails unless the sweep really did draw
  // different boards.
  await page.setViewportSize({width: 1520, height: 900});
  await gotoHydrated(page, 'learning');
  await expect(page.locator('main li[data-map-pick]').first()).toBeVisible();

  const columnCounts = new Set<number>();
  // Down to 480 since 2026-09-24: the columns are 4 / 2 / 1 by the list's
  // own width, and a one-track list needs a phone-sized window to appear.
  for (const width of [1520, 1440, 1340, 1240, 1120, 1020, 900, 780, 660, 480]) {
    await page.setViewportSize({width, height: 900});
    const board = await page.evaluate(async () => {
      // Let the resize reach layout before anything is measured.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const list = document.querySelector('main [data-map-fold-scope] > ul');
      const cells = [...document.querySelectorAll('main li[data-map-pick]')];
      return {
        width: window.innerWidth,
        columns: list ? getComputedStyle(list).gridTemplateColumns.split(' ').length : 0,
        cells: cells.length,
        spills: cells
          .map((cell) => {
            const head = cell.querySelector('summary');
            if (!head) return null;
            const over = head.scrollHeight - cell.getBoundingClientRect().height;
            const name = cell.querySelector('[data-map-name]')?.textContent ?? '?';
            return over > 1 ? `${name} (+${Math.round(over)}px)` : null;
          })
          .filter(Boolean),
      };
    });
    expect(board.width, 'the resize did not reach the page').toBe(width);
    expect(board.cells, `no landmark is drawn at ${width}px`).toBeGreaterThan(0);
    columnCounts.add(board.columns);
    expect(board.spills, `landmarks overflow their cell at ${width}px`).toEqual([]);
  }
  expect(
    columnCounts.size,
    `1520px down to 620px drew ${[...columnCounts].join('/')} columns: the board is not
     re-laying out on a resize, so the widths above were never really tested`,
  ).toBeGreaterThanOrEqual(3);
});

test('a deep link into a shelf lands on an anchor that survives hydration', async ({page}) => {
  // The failure this pins was 327 broken anchors across /learning, /landscape
  // and /language-navigator, and it was invisible to every static gate: the
  // anchors were all present in the server HTML and removed on load.
  //
  // A shelf resolves to ONE page for deep links. Four pages mount the courses
  // shelf and three of them pass `initialTopic`, which filters the list after
  // hydration — so an entry outside that topic exists in the HTML and is gone
  // from the page a reader sees. The resolver now prefers the shallowest page
  // that mounts a shelf whole. This test walks real links rather than checking
  // the mapping, because the mapping looked correct the whole time it was wrong.
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');

  const links = await page.locator('main a[href*="#shelf-entry-"]').evaluateAll((anchors) =>
    anchors.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''),
  );
  expect(links.length, 'the card links out to the shelf that owns the row').toBeGreaterThan(0);

  // Sample across the list rather than taking the first few: the head of a
  // shelf is exactly where a topic-seeded page still has the entry.
  const sample = [0, Math.floor(links.length / 3), Math.floor((links.length * 2) / 3), links.length - 1]
    .map((index) => links[index])
    .filter((value, index, all) => value && all.indexOf(value) === index);

  for (const href of sample) {
    const [route, fragment] = href.split('#');
    await gotoHydrated(page, route.replace(/^\/ai-coding-for-all\//, ''));
    const found = await page.locator(`[id="${fragment}"]`).count();
    expect(found, `${href} points at an anchor that is not on the hydrated page`).toBeGreaterThan(0);
    // No return trip to /learning: `links` was read before the loop, and
    // reloading the heaviest page in the file between samples bought nothing
    // but four more hydrations (removed 2026-09-20, after this test timed out
    // at 30s under six workers).
  }
});

test('the three maps point at each other from shared metadata', async ({page}) => {
  await gotoHydrated(page, 'learning?by=topic');
  const toPeople = page.locator('main a[href*="/people?topic="]').first();
  await expect(toPeople).toBeVisible();
  await expect(toPeople).toHaveText(/\d+ people publishing about this/);
  await expect(page.locator('main a[href*="/landscape?topic="]').first()).toBeVisible();

  // ...and the link lands somewhere with people on it, rather than at a
  // parameter the other map ignores.
  const href = await toPeople.getAttribute('href');
  await gotoHydrated(page, href!.replace(/^\/ai-coding-for-all\//, ''));
  // People to follow's list header (a phone's bar carries the same count).
  const peopleStatus = await page.locator('[role="status"][data-people-count]').textContent();
  expect(Number((peopleStatus ?? '').match(/^(\d+)/)?.[1] ?? 0)).toBeGreaterThan(0);
});

test('the Language Navigator hands its language to the learning map, and its count is the truth', async ({
  page,
}) => {
  // Its "narrowing further" link went to bare /learning, so a Spanish reader
  // who chose Spanish there landed on every row in every language. Pick a
  // language, follow the link, and count what the learning map shows.
  await gotoHydrated(page, 'language-navigator');
  const plain = page.locator('main a[href$="/learning"]');
  await expect(plain, 'before a choice the link is the whole map').toHaveCount(1);
  // CHANGED (discovery round, 2026-10-30): a language is chosen from the
  // atlas (the select is on a language's home); the hand-off is the same.
  await page.locator('[data-language-atlas] a[href="?language=es#language-results"]').click();
  const link = page.locator('main a[href*="/learning?language=es"]');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveText(/Español \(\d+\)/);
  const promised = Number(((await link.textContent()) ?? '').match(/\((\d+)\)/)?.[1] ?? -1);
  await link.click();
  await expect(page).toHaveURL(/\/learning\?language=es$/);
  // The global marker persists while the old route preloads its destination.
  await page.waitForSelector('html[data-has-hydrated="true"] [data-learning-filter-bar]', {state: 'attached'});
  await expect(page.locator('#learning-language')).toHaveValue('es');
  await expect
    .poll(async () =>
      Number(((await page.locator('[role="status"]').textContent()) ?? '').match(/^(\d+)/)?.[1] ?? -1),
    )
    .toBe(promised);
});

test('nothing the page SAYS ranks or recommends', async ({page}) => {
  // Scoped to the page's own prose, deliberately. The catalogue contains
  // "Best practices for Claude Code" and "GitHub Copilot best practices" —
  // real titles of real documents. A merit check that reads the rows it
  // renders flags the catalogue for the words its authors chose, which is the
  // false positive this repo has hit before and the reason a check like this
  // must know whose sentence it is reading.
  await gotoHydrated(page, 'learning');
  const ours = await page.evaluate(() => {
    const parts: string[] = [];
    for (const selector of [
      'main header',
      'main nav[aria-label="Starting points"]',
      'main [class*="orderNote"]',
      'main [class*="moreNote"]',
      'main [class*="blurb_"]',
      'main [class*="footerNav"]',
    ]) {
      for (const node of document.querySelectorAll(selector)) parts.push(node.textContent ?? '');
    }
    return parts.join(' ');
  });
  expect(ours.length, 'the prose selectors matched nothing').toBeGreaterThan(200);
  // "recommended" is not on this list because the page's own disclaimer uses
  // it — "nothing here is ranked or recommended". Ban the act, not the word.
  for (const word of ['best ', 'top 10', 'top ten', 'we recommend', 'our pick', 'must-read', 'essential']) {
    expect(ours.toLowerCase(), `the map claims a ranking: ${word}`).not.toContain(word);
  }
  // And it says so out loud. The CLAIM is what is pinned, not one wording of
  // it: on the shelf axis the sentence also has to explain why a few tiles are
  // drawn larger, so it read "nothing here is globally ranked".
  //
  // Widened 2026-09-14. Those larger tiles became explicit RECOMMENDATIONS, so
  // the sentence now has to carry two claims at once — that a judgement is
  // being made, and that it is not a ranking — and "nothing here is ranked"
  // sitting above tiles the same paragraph calls recommended picks would have
  // been the contradiction, not the safeguard. It reads "an editorial
  // judgement, not a ranking". The disclaimer is pinned; the wording is not.
  expect(ours.toLowerCase()).toMatch(/nothing here is (globally )?ranked|not a ranking/);
});

test('a shared size filter is visible in the control that set it', async ({page}) => {
  // scope lives inside the collapsed "More filters" disclosure. A link that
  // filters the board by something the reader cannot see is the bug the filter
  // trail exists to prevent.
  await gotoHydrated(page, 'learning?scope=single');
  const more = page.locator('details[class*="more_"]');
  await expect(more).toHaveJSProperty('open', true);
  await expect(page.locator('#learning-scope')).toHaveValue('single');
  const status = (await page.getByRole('status').first().textContent()) ?? '';
  expect(status).toMatch(/^\d+ of/);
  expect(Number(/^(\d[\d,]*)/.exec(status.trim())?.[1]?.replace(/,/g, '') ?? '0')).toBeLessThan(1501);
});

// --- the language tail --------------------------------------------------------
//
// Browsing the whole Language axis, a third of its languages carry one or two
// rows, and each drew a full group box: heading, one tile, a grey strip. They
// now share one group at the end of the board, each language still under its
// own label (src/lib/learningFilter.ts, foldLanguageTail). What is pinned is
// the rule and what the rule must not cost: no small group outside the tail,
// no language lost or merged, a named language exempt, and counts that add up.

const LANGUAGE_TAIL_MIN = 3;

/** The same reduction learningFilter.ts makes (languageGroupKey): a region
 * subtag collapses to the base, a four-letter script subtag is kept and
 * spelled title-case. Re-stated here rather than imported so the test cannot
 * pass by sharing the code under test. */
function languageGroupKey(code: string): string {
  const [base, ...rest] = code.split('-');
  const script = rest.find((part) => /^[A-Za-z]{4}$/.test(part));
  const key = base.toLowerCase();
  return script ? `${key}-${script[0].toUpperCase()}${script.slice(1).toLowerCase()}` : key;
}

/** Every language group key that appears in the projection, with how many rows
 * it holds — the same reduction groupLearning makes. */
function languageRowCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of index.items) {
    const keys = new Set((item.langs ?? []).map(languageGroupKey));
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

async function groupBadges(page: import('@playwright/test').Page) {
  return page.locator('main section[aria-labelledby^="lgrp-"]').evaluateAll((sections) =>
    sections.map((section) => ({
      key: (section.getAttribute('aria-labelledby') ?? '').replace(/^lgrp-/, ''),
      label: (section.querySelector('h2')?.childNodes[0]?.textContent ?? '').trim(),
      // The first number: while a filter is on a heading reads "n of N".
      count: Number(
        (section.querySelector('h2 [class*="count_"]')?.textContent ?? '').replace(/,/g, '').match(/\d+/)?.[0],
      ),
      tiles: section.querySelectorAll('details[id^="learn-"]').length,
      isTail: section.hasAttribute('data-language-tail'),
    })),
  );
}

test('browsing by language, no group has fewer than three rows unless it is inside the tail', async ({
  page,
}) => {
  await gotoHydrated(page, 'learning?by=language');
  const groups = await groupBadges(page);
  const tails = groups.filter((group) => group.isTail);
  expect(tails, 'exactly one tail group').toHaveLength(1);
  // The tail closes the named languages; only "Language not recorded" — not
  // a language, and 1,074 rows — comes after it.
  const named = groups.filter((group) => group.key !== 'unstated');
  expect(named.at(-1)?.isTail, 'the tail is the last named-language group').toBe(true);
  expect(groups.at(-1)?.key, 'rows with no recorded language come last').toBe('unstated');
  for (const group of groups.filter((group) => !group.isTail)) {
    expect(group.count, `${group.label} is a small group outside the tail`).toBeGreaterThanOrEqual(
      LANGUAGE_TAIL_MIN,
    );
  }
  // The heading names the rule in plain words, and not with a word that talks
  // the languages down.
  expect(tails[0].label).toBe('Languages with one or two listings');
  expect(tails[0].label.toLowerCase()).not.toMatch(/other|misc|long tail/);
  // The tail's widest row must not widen the board. At 360 the one-tile
  // Maltese row's nowrap name ("EU AI Act (Regulation (EU) 2024/1689)") was
  // the board's min-content, a bare `1fr` column grew to it, and the page
  // scrolled sideways by 17px (2px at 375). `.board` is minmax(0, 1fr) now.
  for (const width of [360, 375, 390]) {
    await page.setViewportSize({width, height: 740});
    const overflow = await page.evaluate(() => {
      const root = document.scrollingElement!;
      return root.scrollWidth - root.clientWidth;
    });
    expect(overflow, `horizontal overflow at ${width}px`).toBe(0);
  }
});

test('the tail lists every small language under its own label, sorted, and nothing is merged', async ({
  page,
}) => {
  await gotoHydrated(page, 'learning?by=language');
  const expected = [...languageRowCounts()]
    .filter(([code, count]) => count < LANGUAGE_TAIL_MIN && code !== 'unstated')
    .map(([code]) => code)
    .sort();
  expect(expected.length, 'the data has a tail to test').toBeGreaterThan(5);

  const parts = await page
    .locator('main section[data-language-tail] section[aria-labelledby^="ltail-"]')
    .evaluateAll((rows) =>
      rows.map((row) => ({
        key: (row.getAttribute('aria-labelledby') ?? '').replace(/^ltail-/, ''),
        label: (row.querySelector('h3 a[class*="tailLink"]')?.textContent ?? '').trim(),
        count: Number(row.querySelector('[class*="tailCount"]')?.textContent?.replace(/\D/g, '')),
        tiles: row.querySelectorAll('details[id^="learn-"]').length,
      })),
    );
  expect(parts.map((part) => part.key).sort()).toEqual(expected);
  for (const part of parts) {
    expect(part.label, `${part.key} has no visible label`).not.toBe('');
    expect(part.label, `${part.key} shows its code instead of its name`).not.toBe(part.key);
    expect(part.tiles, `${part.label} lost a row`).toBe(languageRowCounts().get(part.key));
    expect(part.count).toBe(part.tiles);
    // The label is readable at the size it is drawn: a real box, not clipped.
    // `a[class*="tailLink"]`, not `a`: the theme's Heading adds a hidden hash-link anchor.
    const box = await page.locator(`#ltail-${part.key} a[class*="tailLink"]`).boundingBox();
    expect(box?.width ?? 0, `${part.label} label is clipped`).toBeGreaterThan(20);
  }
  const labels = parts.map((part) => part.label.toLowerCase());
  expect(labels, 'the tail is alphabetical by label').toEqual([...labels].sort());
  // Landmarks keep their reason wherever they sit, and no label is a link to a
  // filter that returns nothing.
  const first = parts[0];
  await page.locator(`#ltail-${first.key} a[class*="tailLink"]`).click();
  await expect.poll(() => new URL(page.url()).search).toContain(`language=${first.key}`);
  await expect(page.locator(`main section[aria-labelledby="lgrp-${first.key}"]`)).toHaveCount(1);
});

test('a language asked for by name is a normal group, whatever its count', async ({page}) => {
  // A reader who typed ?language=af asked for Afrikaans and gets Afrikaans:
  // its full label and its one tile as a group of its own, not a row inside
  // the tail. The OTHER languages that entry is published in still fold —
  // measured without that: the one Amharic entry is published in about ninety
  // languages, and the board drew ninety single-tile boxes.
  const [code, count] = [...languageRowCounts()].find(([, n]) => n === 1)!;
  await gotoHydrated(page, `learning?language=${code}&by=language`);
  // The board is drawn from a deferred copy of the filters, so for a moment
  // after hydration it still shows every language (measured on the dev
  // server: ~300ms). Read it once it has caught up with the link; what is
  // asserted below is unchanged (2026-10-27).
  await expect(page.locator(`main section[aria-labelledby="lgrp-${code}"]`)).toHaveCount(1);
  const groups = await groupBadges(page);
  const own = groups.find((group) => group.key === code);
  expect(own, `${code} is not drawn as its own group`).toBeTruthy();
  expect(own!.isTail).toBe(false);
  expect(own!.count).toBe(count);
  expect(own!.tiles).toBe(count);
  expect(own!.label).not.toBe(code);
  expect(own!.label.length).toBeGreaterThan(2);
  expect(
    await page.locator(`main section[data-language-tail] #ltail-${code}`).count(),
    'the named language also appears inside the tail',
  ).toBe(0);
  for (const group of groups.filter((group) => !group.isTail && group.key !== code)) {
    expect(group.count, `${group.label} is a small group outside the tail`).toBeGreaterThanOrEqual(
      LANGUAGE_TAIL_MIN,
    );
  }
  await expect(page.locator('#learning-language')).toHaveValue(code);
});

test('the counts add up: every group badge is real, and the tail badge is the sum of its rows', async ({
  page,
}) => {
  await gotoHydrated(page, 'learning?by=language');
  const groups = await groupBadges(page);
  for (const group of groups) {
    expect(group.count, `${group.label} badge disagrees with its tiles`).toBe(group.tiles);
  }
  // On the Language axis an entry sits in one group per language it carries,
  // so the badges sum to the number of language slots, not to the status line
  // (86 entries carry more than one language). The status line is the number
  // of distinct entries, and is checked separately: unfiltered, "All 1,855".
  const status = (await page.getByRole('status').textContent()) ?? '';
  expect(status.trim()).toBe(`All ${index.items.length.toLocaleString('en-US')}`);
  const slots = index.items.reduce((sum, item) => {
    const keys = new Set((item.langs ?? []).map(languageGroupKey));
    return sum + Math.max(1, keys.size);
  }, 0);
  expect(groups.reduce((sum, group) => sum + group.count, 0)).toBe(slots);
  const tail = groups.find((group) => group.isTail)!;
  const partCounts = await page
    .locator('main section[data-language-tail] [class*="tailCount"]')
    .allTextContents();
  expect(partCounts.reduce((sum, text) => sum + Number(text.replace(/\D/g, '')), 0)).toBe(tail.count);
});

// --- two Chinese groups --------------------------------------------------------
//
// Until 2026-09-10 the Language axis keyed on the bare base code, so zh-Hans
// and zh-Hant — two scripts, each unreadable to many readers of the other —
// were one "Chinese" group, while pt + pt-BR + pt-PT (one script, regional
// variants) were correctly one Portuguese. The script subtag is now part of
// the key. These tests read the expected counts from the projection, never
// from a written-down number.

test('browsing by language, Simplified and Traditional Chinese are two adjacent groups', async ({
  page,
}) => {
  const rows = languageRowCounts();
  const hans = rows.get('zh-Hans') ?? 0;
  const hant = rows.get('zh-Hant') ?? 0;
  expect(hans, 'the data has Simplified rows').toBeGreaterThanOrEqual(LANGUAGE_TAIL_MIN);
  expect(hant, 'the data has Traditional rows').toBeGreaterThanOrEqual(LANGUAGE_TAIL_MIN);
  expect(hans).not.toBe(hant);
  await gotoHydrated(page, 'learning?by=language');
  const groups = await groupBadges(page);
  const iHans = groups.findIndex((group) => group.key === 'zh-Hans');
  const iHant = groups.findIndex((group) => group.key === 'zh-Hant');
  expect(iHans, 'no Chinese (Simplified) group').toBeGreaterThanOrEqual(0);
  expect(iHant, 'no Chinese (Traditional) group').toBeGreaterThanOrEqual(0);
  expect(iHant - iHans, 'the two Chinese groups sit side by side').toBe(1);
  expect(groups[iHans]).toMatchObject({label: 'Chinese (Simplified)', count: hans, tiles: hans, isTail: false});
  expect(groups[iHant]).toMatchObject({label: 'Chinese (Traditional)', count: hant, tiles: hant, isTail: false});
  expect(groups.some((group) => group.key === 'zh'), 'a merged "zh" group survives').toBe(false);
  // Portuguese is the control: one script, so its regional variants stay one group.
  const pt = groups.filter((group) => /^pt/.test(group.key));
  expect(pt.map((group) => group.key)).toEqual(['pt']);
  expect(pt[0].count).toBe(rows.get('pt'));
});

test('?language=zh-Hant shows only Traditional rows, and the select lists both scripts', async ({
  page,
}) => {
  const rows = languageRowCounts();
  const wanted = new Set(
    index.items
      .filter((item) => (item.langs ?? []).some((code) => languageGroupKey(code) === 'zh-Hant'))
      .map((item) => item.id),
  );
  // Default axis, where every row is drawn once.
  await gotoHydrated(page, 'learning?language=zh-Hant');
  await expect(page.locator('#learning-language')).toHaveValue('zh-Hant');
  const status = (await page.getByRole('status').first().textContent()) ?? '';
  expect(Number(/^(\d+) of/.exec(status.trim())?.[1])).toBe(wanted.size);
  // The board follows a deferred copy of the filters: wait for it to catch
  // up with the link before reading its rows (2026-10-27; the rows asserted
  // are unchanged).
  await expect(page.locator('main details[id^="learn-"]')).toHaveCount(wanted.size);
  const ids = await page
    .locator('main details[id^="learn-"]')
    .evaluateAll((all) => all.map((el) => el.id.replace(/^learn-/, '')));
  expect(ids.length).toBe(wanted.size);
  for (const id of ids) expect(wanted.has(id), `${id} is not a Traditional Chinese row`).toBe(true);
  // A Simplified-only row is not among them.
  const hansOnly = index.items.find(
    (item) =>
      (item.langs ?? []).some((code) => languageGroupKey(code) === 'zh-Hans') && !wanted.has(item.id),
  )!;
  expect(hansOnly, 'the data has a Simplified-only row').toBeTruthy();
  expect(ids).not.toContain(hansOnly.id);

  const options = await page
    .locator('#learning-language option')
    .evaluateAll((all) => all.map((option) => [(option as HTMLOptionElement).value, option.textContent?.trim()]));
  const byValue = new Map(options.map(([value, text]) => [value, text ?? '']));
  // English name, then the language's own name, so a reader who does not
  // read English can find their script (src/data/languageEndonyms.json).
  expect(byValue.get('zh-Hans')).toBe(`Chinese (Simplified) · 简体中文 (${rows.get('zh-Hans')})`);
  expect(byValue.get('zh-Hant')).toBe(`Chinese (Traditional) · 繁體中文 (${rows.get('zh-Hant')})`);
  expect(byValue.has('zh'), 'a merged "zh" option survives').toBe(false);
  expect(byValue.has('pt-BR'), 'a regional Portuguese option split off').toBe(false);
});

test('a Traditional-only card says "In Chinese (Traditional)"', async ({page}) => {
  const hantOnly = index.items.find((item) => {
    const keys = new Set((item.langs ?? []).map(languageGroupKey));
    return keys.has('zh-Hant') && !keys.has('zh-Hans');
  })!;
  expect(hantOnly, 'the data has a Traditional-only row').toBeTruthy();
  await gotoHydrated(page, 'learning?language=zh-Hant');
  const details = page.locator(`main #learn-${hantOnly.id}`);
  await details.locator('> summary').click();
  const line = details.locator('p[class*="cardFacts"]');
  await expect(line).toBeVisible();
  const text = (await line.textContent()) ?? '';
  expect(text).toContain('Chinese (Traditional)');
  expect(text).not.toContain('Chinese (Simplified)');
  expect(text, 'the card shows a code instead of a name').not.toMatch(/\bzh\b/);
});

test('a Chinese reader can find Chinese-language material by its own name', async ({page}) => {
  test.slow();
  // The entries carry the native title in the `Latin (Native)` shape, so the
  // name a Chinese reader would type is an index term. This pins the property
  // that the Unicode trimmer and those titles exist to provide.
  //
  // What it deliberately does NOT pin is infix search: 深度学习 sits inside
  // 动手学深度学习 and returns nothing, because the query is one token and the
  // client segments it against a dictionary of whole names. That is measured
  // and recorded in scripts/doctor.mjs; it needs a word segmenter, not a test.
  //
  // RESULT TITLES ONLY. This used to read every link in <main>, and the
  // zero-result state renders 'Search every catalogue entry for “<q>”', whose
  // text contains the query: measured 2026-09-23, the test passed on a
  // made-up Han string with no results at all. The negative control below
  // proves it can fail now.
  const hits = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main article h2')].map((h) =>
        (h.textContent ?? '').trim(),
      ),
    );
  for (const q of ['动手学深度学习', 'AI编程与智能体开发', '生成式人工智慧導論']) {
    await page.goto(`search?q=${encodeURIComponent(q)}`);
    // The search page fetches its index and renders when it lands, so this
    // waits for the answer rather than for 1.2 seconds. The fixed sleep was
    // not a slow test, it was a WRONG one: under six local workers on
    // 2026-09-20 the index had not arrived inside 1.2s and the test reported
    // "searching 动手学深度学习 found nothing" — a search defect that did not
    // exist. Waiting for the hit that names the query says either that it
    // arrived or, with the last list in the message, exactly what did.
    await expect
      .poll(async () => (await hits()).join(' | '), {
        timeout: 15_000,
        message: `searching ${q} found nothing that names it`,
      })
      .toContain(q);
  }
  // Negative control: a Han string that names nothing returns no titles.
  await page.goto(`search?q=${encodeURIComponent('完全不存在的课程名称')}`);
  // Wait for the searched-and-empty state, so an index that never loaded
  // cannot pass this control either.
  await expect(page.locator('[data-search-dead-end]')).toBeVisible({timeout: 15_000});
  expect(await hits(), 'a query that names nothing must list no result titles').toEqual([]);
});

// An old bookmark to a row the catalogue retired is forwarded to its successor
// (data/retired-ids.json) — but only when THIS page lists the successor. The
// aliases resolve against every row on /landscape, tools included, and until
// 2026-09-18 the handler healed the address first and looked second: a
// /learning#learn-<old> whose successor is a tool was rewritten to
// #learn-<tool>, opened nothing, and left the reader a link that was dead here
// too. Driven by the generated alias map, so it follows the registry.
test('an old #learn- bookmark is forwarded only to a card this page lists', async ({page}) => {
  const aliases = (
    JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), '.docusaurus', 'materials-index', 'default', 'retired-aliases.json'),
        'utf8',
      ),
    ) as {landscape?: Record<string, string>}
  ).landscape ?? {};
  const listed = new Set(index.items.map((item) => item.id));
  const offPage = Object.entries(aliases).find(
    ([oldId, next]) => !listed.has(oldId) && !listed.has(next),
  );
  test.skip(!offPage, 'no retired id forwards to a row /learning does not list today');
  const [oldId] = offPage!;

  // As a bookmark: the handler runs in the commit that hydrates the page,
  // before the attribute gotoHydrated waits for, so its answer is already in
  // the address.
  const oldHash = `#learn-${encodeURIComponent(oldId)}`;
  await gotoHydrated(page, `learning${oldHash}`);
  expect(await page.evaluate(() => window.location.hash)).toBe(oldHash);
  await expect(page.locator('main details[id^="learn-"][open]')).toHaveCount(0);

  // As an in-page fragment change, which removes any doubt about timing: this
  // listener is registered after the page's own, so it resolves only once the
  // page's handler has had its turn.
  const settle = (hash: string) =>
    page.evaluate(
      (next) =>
        new Promise<string>((resolve) => {
          window.addEventListener(
            'hashchange',
            () => setTimeout(() => resolve(window.location.hash), 0),
            {once: true},
          );
          window.location.hash = next;
        }),
      hash,
    );
  const live = index.items[0].id;
  expect(await settle(`#learn-${live}`)).toBe(`#learn-${live}`);
  await expect(page.locator(`main details[id="learn-${live}"]`)).toHaveJSProperty('open', true);
  // The control above proves the handler is running; this is the case under
  // test. Left exactly as it arrived, and nothing new opened.
  expect(await settle(oldHash)).toBe(oldHash);
  await expect(page.locator(`main details[id="learn-${live}"]`)).toHaveJSProperty('open', true);
  await expect(page.locator('main details[id^="learn-"][open]')).toHaveCount(1);
});

// "Mentioned in:" — the guides whose authored links name a row. The Landscape
// and shelf cards printed it; this card did not until 2026-09-18, so a reader
// who reached a row through /learning was the one reader with no way back to
// the guide that discusses it. Driven by the generated index, so it follows
// the data: whichever row carries the line today is the one opened.
test('a card names the guides that link it, on one quiet line after the way out', async ({
  page,
}) => {
  const row = index.items.find((item) => (item.mentionedIn ?? []).length > 0);
  expect(row, 'some learning row carries "Mentioned in:" (plugins/lib/relationships.js)').toBeTruthy();
  await gotoHydrated(page, `learning#learn-${encodeURIComponent(row!.id)}`);
  const card = page.locator(`main details[id="learn-${row!.id}"]`);
  await expect(card).toHaveJSProperty('open', true);
  // Since 2026-09-23 the mentions are one muted line after the links, not
  // pills inside the link list that pushed "Open" to third place.
  const line = card.locator('p[class*="cardRelation"]', {hasText: 'Mentioned in:'});
  await expect(line).toHaveCount(1);
  const links = line.locator('a');
  const texts = await links.allTextContents();
  const hrefs = await links.evaluateAll((anchors) =>
    anchors.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''),
  );
  const mentioned = row!.mentionedIn!;
  mentioned.forEach((entry, at) => {
    // In the order the build ranked them.
    expect(texts[at], `mention ${at} on the card`).toBe(entry.title);
    expect(hrefs[at].endsWith(entry.permalink), `${hrefs[at]} ends with ${entry.permalink}`).toBe(true);
    // The sidebar's ": overview" suffix is not part of a page's name here.
    expect(entry.title).not.toMatch(/:\s*overview\s*$/i);
  });
  // After the way out, when the card has one.
  const open = card.locator('p[class*="cardActions"] a', {hasText: /^Open /});
  if ((await open.count()) > 0) {
    const follows = await open
      .first()
      .evaluate(
        (a, p) => Boolean(a.compareDocumentPosition(p as Node) & Node.DOCUMENT_POSITION_FOLLOWING),
        await line.elementHandle(),
      );
    expect(follows, 'the Mentioned in line follows the Open link').toBe(true);
  }

  // Control: a row with no mention says nothing about mentions.
  const quiet = index.items.find((item) => !(item.mentionedIn ?? []).length)!;
  await page.evaluate((next) => {
    window.location.hash = next;
  }, `learn-${quiet.id}`);
  const quietCard = page.locator(`main details[id="learn-${quiet.id}"]`);
  await expect(quietCard).toHaveJSProperty('open', true);
  await expect(quietCard).not.toContainText('Mentioned in:');
});

test('topic links keep cost and level when moving from Learning to Landscape', async ({page}) => {
  await page.setViewportSize({width: 360, height: 800});
  const filters = 'topic=programming-foundations&level=newcomer&cost=free';
  await gotoHydrated(page, 'learning?by=topic&kind=courses-you-can-finish&' + filters);
  const links = page.locator('main a[href*="/landscape?topic=programming-foundations"]');
  // Both the topic summary and the group heading, without the Learning-only kind.
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    expect(await link.getAttribute('href')).toMatch(/\/landscape\?topic=programming-foundations&level=newcomer&cost=free$/);
  }
  await links.first().click();
  await expect(page.locator('#landscape-level')).toHaveValue('newcomer');
  await expect(page.locator('#landscape-cost')).toHaveValue('free');
});

// A topic asked for by name. /landscape's "Things to learn from on this" sends
// a reader here as ?topic=<key> on the default Kind axis, and until
// 2026-09-18 they got a filtered list and nothing else: the ordered route the
// Landscape names for the topic was not on this page, and the people and
// Landscape links were per-group lines on the Topic axis only.
test('a topic asked for by name shows its route and both other maps, on any axis', async ({
  page,
}) => {
  const block = page.locator('main div[class*="topicRoute"]');
  for (const address of ['learning?topic=mcp-and-tools', 'learning?topic=mcp-and-tools&by=level']) {
    await gotoHydrated(page, address);
    await expect(block.locator('a[href$="/docs/tools/mcp-servers"]')).toBeVisible();
    await expect(block.locator('a[href*="/people?topic=mcp-and-tools"]')).toHaveText(
      /^\d+ people publishing about this$/,
    );
    await expect(block.locator('a[href*="/landscape?topic=mcp-and-tools"]')).toBeVisible();
  }

  // A route may name a heading, not just a page, and those links are drawn
  // after hydration, where the build's broken-anchor check cannot see them
  // (scripts/validate-build.mjs checks them against the built HTML). Follow
  // the one that does, and land on its heading.
  await gotoHydrated(page, 'learning?topic=model-customization');
  const route = block.locator('p[class*="topicRouteHint"] a');
  await expect(route).toHaveAttribute('href', /#how-it-learned-to-follow-instructions$/);
  await route.click();
  await expect(page).toHaveURL(/how-ai-coding-models-actually-work#how-it-learned-to-follow-instructions$/);
  await expect(page.locator('[id="how-it-learned-to-follow-instructions"]')).toBeVisible();

  // Control: no topic, no block — it follows the filter, it is not chrome.
  await gotoHydrated(page, 'learning?by=topic');
  await expect(block).toHaveCount(0);
});

// ADDED 2026-10-25: the tile's fact line (MapTileFace's factLine) leads with
// the level and says the language in the record's words (audit LRN-2, LRN-4).
// These pin the words a reader decides on, from the summary's own facts.

/** The [data-map-fact] words of one tile's summary, whitespace-normalised. */
async function tileFacts(page: import('@playwright/test').Page, selector: string) {
  return page.locator(`${selector} > summary [data-map-fact]`).evaluateAll((facts) =>
    facts.map((fact) => ({
      text: (fact.textContent ?? '').replace(/\s+/g, ' ').trim(),
      kind: (fact as HTMLElement).dataset.fact ?? '',
      lang: fact.querySelector('[lang]')?.getAttribute('lang') ?? fact.getAttribute('lang') ?? '',
    })),
  );
}

const LEVEL_WORDS: Record<string, string> = {newcomer: 'Newcomer', intermediate: 'Intermediate', advanced: 'Advanced'};

test('a tile leads its fact line with the level, except where every tile shares it', async ({page}) => {
  const item = index.items.find((row) => row.level && !row.landmark && !row.lifecycle)!;
  expect(item, 'the catalogue has an ordinary row with a level').toBeTruthy();
  await gotoHydrated(page, 'learning');
  const facts = await tileFacts(page, `main #learn-${item.id}`);
  expect(facts[0], 'the level comes first').toMatchObject({text: LEVEL_WORDS[item.level!], kind: 'level'});
  await expect(page.locator(`main #learn-${item.id} > summary`)).toHaveAttribute(
    'aria-label',
    new RegExp(`, ${LEVEL_WORDS[item.level!]}, `),
  );
  // The Level groups, and a Level filter: the band or the query says it once.
  // Polled: the board is drawn from the DEFERRED query, a beat after hydration.
  for (const route of ['learning?by=level', `learning?level=${item.level}`]) {
    await gotoHydrated(page, route);
    await expect
      .poll(
        () =>
          page.locator('main details[data-learn-id] > summary [data-map-fact]').evaluateAll((all) => {
            const kinds = all.slice(0, 200).map((fact) => (fact as HTMLElement).dataset.fact ?? '');
            return kinds.length > 0 && !kinds.includes('level');
          }),
        {message: `${route} repeats the level on its tiles`, timeout: 15000},
      )
      .toBe(true);
  }
});

test('a status chip leads the fact line, so the name keeps the tile\'s width', async ({page}) => {
  // Polish round 3: "Closes 30 Jun 2027" and "Status unclear" sat beside the
  // name and squeezed it to three lines, cutting some short. The chip now
  // starts the line of facts under the name, still a chip and still first.
  await gotoHydrated(page, 'learning');
  const placed = await page.locator('main details[data-learn-id] > summary [class*="factStatus"]').evaluateAll((chips) =>
    chips.slice(0, 200).map((chip) => ({
      inLine: /factLine/.test((chip.parentElement as HTMLElement).className),
      first: chip.parentElement?.firstElementChild === chip,
    })),
  );
  expect(placed.length, 'some tile on the board carries a status').toBeGreaterThan(0);
  for (const chip of placed) expect(chip, 'the chip is the first thing on the fact line').toEqual({inLine: true, first: true});
});

test('a closing date takes the warning fill only within 30 days of the reader\'s day', async ({page}) => {
  // Inspect3 review, fix 7: "Closes 30 Jun 2027", eight months away, led the
  // fact line in the warning fill, ahead of the level. Far off it is a plain
  // chip (still first); the same chip 10 days before the date is filled.
  const row = index.items.find(
    (item) => item.lifecycle === 'deadline' && /^\d{4}-\d{2}-\d{2}/.test(item.lifecycleDate ?? ''),
  );
  expect(row, 'a learning row carries a dated deadline').toBeTruthy();
  const day = row!.lifecycleDate!.slice(0, 10);
  const shift = (iso: string, days: number) =>
    new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const chip = page.locator(`#learn-${row!.id} > summary [class*="factStatus"]`);
  const filled = () =>
    chip.evaluate((el) => {
      const parts = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      return parts.length >= 3 && (parts.length < 4 || parts[3] > 0);
    });

  await page.clock.setFixedTime(new Date(`${shift(day, -90)}T09:00:00Z`));
  await gotoHydrated(page, 'learning');
  await expect(chip).toContainText('Closes');
  expect(await filled(), 'a date 90 days off is not drawn as a warning').toBe(false);

  await page.clock.setFixedTime(new Date(`${shift(day, -10)}T09:00:00Z`));
  await gotoHydrated(page, 'learning');
  await expect(chip).toContainText('Closes');
  expect(await filled(), 'a date 10 days off takes the warning fill').toBe(true);
});

test('a row in English and one other language never says "Taught in" that language', async ({page}) => {
  // "Taught in Čeština" on a row whose list is ["en","cs"] told an English
  // reader it is not in English (review 2026-10-25). It reads "English and
  // Čeština" — the other language first once the reader has chosen it — and
  // in the English group it reads as it does unfiltered.
  const base = (code: string) => code.split('-')[0].toLowerCase();
  const item = index.items.find((row) => {
    const bases = new Set((row.langs ?? []).map(base));
    return bases.size === 2 && bases.has('en') && row.scope === 'course';
  })!;
  expect(item, 'the catalogue has a course in English and one other language').toBeTruthy();
  const other = (item.langs ?? []).find((code) => base(code) !== 'en')!;
  const tile = `main #learn-${item.id}`;
  const langFact = async () => (await tileFacts(page, tile)).find((fact) => fact.kind === 'lang');

  await gotoHydrated(page, 'learning');
  const plain = await langFact();
  expect(plain?.text).toMatch(/^English and \S/);
  expect(plain?.lang, 'the other language is lang-marked').toBe(other);
  const label = (await page.locator(`${tile} > summary`).getAttribute('aria-label')) ?? '';
  expect(label, 'the accessible name says the same, in English names').toMatch(/, English and [A-Z][^,]*, /);
  expect(label).not.toMatch(/Taught in/);

  await gotoHydrated(page, `learning?language=${languageGroupKey(other)}`);
  await expect.poll(async () => (await langFact())?.text ?? '', {timeout: 15000}).toMatch(/\S and English$/);
  expect((await langFact())?.lang).toBe(other);
  await expect(page.locator(`${tile} > summary`)).toHaveAttribute('aria-label', /, [A-Z][^,]* and English, /);

  await gotoHydrated(page, 'learning?by=language');
  const englishGroup = `main section[aria-labelledby="lgrp-en"] [data-learn-id="${item.id}"]`;
  await expect
    .poll(async () => (await tileFacts(page, englishGroup)).find((fact) => fact.kind === 'lang')?.text ?? '', {
      message: 'the English group reads as unfiltered',
      timeout: 15000,
    })
    .toBe(plain?.text);
});

test('the language words: "Taught in" a course, "In" anything else, "N languages" or "X and N more"', async ({
  page,
}) => {
  const base = (code: string) => code.split('-')[0].toLowerCase();
  const bases = (row: (typeof index.items)[number]) => new Set((row.langs ?? []).map(base));
  const only = (scope: (s?: string) => boolean) =>
    index.items.find((row) => bases(row).size === 1 && !bases(row).has('en') && scope(row.scope))!;
  const course = only((s) => s === 'course');
  const other = only((s) => s !== 'course');
  const many = index.items.find((row) => bases(row).has('es') && bases(row).size >= 3)!;
  for (const [what, row] of [['a course in one other language', course], ['a non-course in one', other], ['a Spanish row in 3+', many]] as const) {
    expect(row, `the catalogue has ${what}`).toBeTruthy();
  }
  const lang = async (id: string) =>
    (await tileFacts(page, `main #learn-${id}`)).find((fact) => fact.kind === 'lang')?.text ?? '';

  await gotoHydrated(page, 'learning');
  expect(await lang(course.id)).toMatch(/^Taught in \S/);
  expect(await lang(other.id)).toMatch(/^In \S/);
  expect(await lang(many.id)).toBe(`${bases(many).size} languages`);

  await gotoHydrated(page, 'learning?language=es');
  await expect.poll(() => lang(many.id), {timeout: 15000}).toBe(`Español and ${bases(many).size - 1} more`);
  await expect(page.locator(`main #learn-${many.id} > summary`)).toHaveAttribute(
    'aria-label',
    new RegExp(`, Spanish and ${bases(many).size - 1} more languages, `),
  );
});

// ---------------------------------------------------------------------------
// ADDED 2026-10-26 (design-led pages): the guided journeys above the
// catalogue. The page used to answer only "what exists"; it now opens on where
// to start (the full path as a timeline), what comes after it (the five
// long-term directions, as branches off that timeline) and what to learn next
// in a topic (its three levels). Every node is authored data; these pin that.

const guidedPath = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'guidedPath.json'), 'utf8'),
) as {
  stages: Array<{id: string; shortTitle: string; optional?: boolean; items: string[]}>;
  titles: Record<string, string>;
  contracts: Record<string, {time: string; result: string}>;
};

test('phone readers can jump straight to the path or a topic without passing the places list', async ({page}) => {
  await page.setViewportSize({width: 360, height: 800});
  await gotoHydrated(page, 'learning');
  const jumps = page.getByRole('navigation', {name: 'On the Learning map'});
  await expect(jumps.getByRole('link')).toHaveCount(4);
  for (const link of await jumps.getByRole('link').all()) {
    const box = await link.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  }

  for (const [name, id] of [['Beginner path', 'start-here-title'], ['By topic', 'next-by-topic-title']]) {
    const jump = jumps.getByRole('link', {name, exact: true});
    await jump.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#' + id)).toBeFocused();
    await expect(page.locator('#' + id)).toBeInViewport();
  }

  await gotoHydrated(page, 'learning?kind=books');
  await expect(jumps).toBeHidden();
  await expect(page.locator('main [data-map-name]').first()).toBeInViewport();
});

test('the journeys come first: the full path, stage by stage, then the catalogue', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');
  const journeys = page.locator('main [data-journeys]');
  await expect(journeys).toBeVisible();
  // Every stage in order, each step with its own time and result.
  const stages = journeys.locator('[data-guided-stage]');
  await expect(stages).toHaveCount(guidedPath.stages.length);
  expect(await stages.evaluateAll((all) => all.map((el) => el.getAttribute('data-guided-stage')))).toEqual(
    guidedPath.stages.map((stage) => stage.id),
  );
  for (const stage of guidedPath.stages) {
    const row = journeys.locator(`[data-guided-stage="${stage.id}"]`);
    await expect(row).toContainText(stage.shortTitle);
    if (stage.optional) await expect(row).toHaveAttribute('data-optional', '');
    for (const id of stage.items) {
      const step = row.locator(`a[data-guided-activity="${id}"]`);
      await expect(step).toHaveText(guidedPath.titles[id]);
      expect(await step.getAttribute('href')).toMatch(new RegExp(`/docs/${id}$`));
      const item = row.locator('li', {has: page.locator(`a[data-guided-activity="${id}"]`)});
      await expect(item).toContainText(guidedPath.contracts[id].time);
      await expect(item).toContainText(guidedPath.contracts[id].result);
    }
  }
  // One start, and it is the path's first step.
  const start = page.locator('main a', {hasText: /^(Start|Continue): /});
  await expect(start).toHaveCount(1);
  expect(await start.getAttribute('href')).toMatch(new RegExp(`/docs/${guidedPath.stages[0].items[0]}$`));
  // The journeys sit above the catalogue, whose heading the header's jump reaches.
  const order = await page.evaluate(() => {
    const y = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top;
    return {journeys: y('[data-journeys]'), browse: y('#learning-browse'), board: y('[class*="board"]')};
  });
  expect(order.journeys).toBeLessThan(order.browse);
  expect(order.browse).toBeLessThan(order.board);
  await page.locator('main [data-jump-browse]').click();
  await expect(page.locator('#learning-browse')).toBeInViewport();
});

test('the five directions are the guide\'s own words, and each opens its section', async ({page}) => {
  // Drift guard: every string the branches print must still be on the guide.
  const guide = fs
    .readFileSync(path.join(process.cwd(), 'docs', 'handbook', 'grow', 'learning-paths.md'), 'utf8')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ');
  await gotoHydrated(page, 'learning');
  const branches = page.locator('main [data-direction]');
  await expect(branches).toHaveCount(5);
  for (const branch of await branches.all()) {
    const id = (await branch.getAttribute('data-direction'))!;
    const link = branch.locator('a').first();
    expect(await link.getAttribute('href')).toMatch(new RegExp(`/docs/handbook/grow/learning-paths#${id}$`));
    expect(guide, `the guide has a "## ${await link.textContent()}" section`).toContain(`## ${await link.textContent()}`);
    for (const text of await branch.locator('p').allTextContents()) {
      const quoted = text.replace(/^First\s+/, '').trim();
      expect(guide.toLowerCase(), `"${quoted}" is no longer on the guide`).toContain(quoted.toLowerCase());
    }
  }
});

test('the directions show their evidence on a wide screen, and fold into one line on a phone', async ({page}) => {
  // Wide: every row shows its first action and its evidence, no disclosure
  // per card (five identical "Evidence of progress" toggles stretched the
  // row of cards when one opened — refinement 2026-10-26).
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');
  const list = page.locator('#directions-list');
  await expect(list).toHaveAttribute('open', '');
  for (const branch of await page.locator('main [data-direction]').all()) {
    await expect(branch.locator('p').last()).toBeVisible();
    await expect(branch.locator('details')).toHaveCount(0);
  }
  await expect(page.locator('main')).toContainText(
    'None pulls you yet? Choose Connected software: it continues the project you already have.',
  );
  // Phone: folded before the first paint, one native toggle opens all five.
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'learning');
  await expect(list).not.toHaveAttribute('open', '');
  await expect(page.locator('main [data-direction]').first()).toBeHidden();
  await page.locator('#directions-list > summary').click();
  await expect(page.locator('main [data-direction]')).toHaveCount(5);
  await expect(page.locator('main [data-direction]').first()).toBeVisible();
});

test('a rung names courses and classes before docs and research, and says how many it chose from', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');
  // The kind tiers of learningLadders (src/lib/learningFilter.ts).
  const tiers = [
    ['courses-you-can-finish', 'university-class-materials', 'learning-platforms'],
    ['single-lessons-and-material', 'practice-projects', 'guides-cookbooks', 'books', 'video-podcasts'],
    ['official-docs', 'specifications-references', 'forums-qa'],
    ['blogs-newsletters', 'research-benchmarks'],
  ];
  const tierOf = (shelf: string) => {
    const tier = tiers.findIndex((shelves) => shelves.includes(shelf));
    return tier === -1 ? tiers.length : tier;
  };
  const byId = new Map(index.items.map((item) => [item.id, item]));
  for (const level of ['newcomer', 'intermediate', 'advanced']) {
    const rung = page.locator('#ladder-ai-assisted-coding li', {hasText: new RegExp(`^\\d?${level}`, 'i')}).first();
    const ids = await rung.locator('a[href^="#learn-"]').evaluateAll((all) =>
      all.map((a) => a.getAttribute('href')!.slice('#learn-'.length)),
    );
    const shown = ids.map((id) => tierOf(byId.get(id)!.shelf));
    expect(shown, `${level}: kinds in tier order`).toEqual([...shown].sort((a, b) => a - b));
    const pool = index.items.filter(
      (item) =>
        item.level === level &&
        (item.topics ?? []).includes('ai-assisted-coding') &&
        (item.landmark || item.routeStart),
    );
    // No marked row of an earlier tier was left out for one of a later tier.
    const worst = Math.max(...shown);
    const skipped = pool.filter((item) => !ids.includes(item.id) && tierOf(item.shelf) < worst);
    expect(skipped.map((item) => item.id), `${level}: nothing earlier was cut`).toEqual([]);
    if (pool.length > ids.length) {
      // CHANGED 2026-10-31 (terms round): "featured entries and starting
      // points" (it said "picks and starting points"). CHANGED 2026-11-28
      // (first-visit review, ux-1): "featured or suggested entries shown".
      await expect(rung).toContainText(`${ids.length} of ${pool.length.toLocaleString('en-US')} featured or suggested entries shown`);
    }
  }
  // The real case the critique found: Intermediate opens on courses and classes, not on arXiv.
  const intermediate = page.locator('#ladder-ai-assisted-coding li', {hasText: /^\d?intermediate/i}).first();
  await expect(intermediate).not.toContainText('arXiv');
});

test('each topic\'s levels: one panel at a time, counts that match their link, and only marked names', async ({
  page,
}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await gotoHydrated(page, 'learning');
  const visiblePanels = () =>
    page.locator('main [data-ladder-panel]').evaluateAll((all) =>
      all.filter((el) => (el as HTMLElement).offsetParent !== null).map((el) => el.id),
    );
  expect(await visiblePanels()).toEqual(['ladder-ai-assisted-coding']);
  // A radio group: arrow keys move between topics, and the panel follows.
  await page.locator('#ladder-pick-ai-assisted-coding').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#ladder-pick-ai-agents')).toBeChecked();
  expect(await visiblePanels()).toEqual(['ladder-ai-agents']);
  // Every rung names only a Featured entry or a kind's starting point, and its
  // count is what the map holds at that topic and level.
  const byId = new Map(index.items.map((item) => [item.id, item]));
  for (const level of ['newcomer', 'intermediate', 'advanced']) {
    const rows = index.items.filter((item) => item.level === level && (item.topics ?? []).includes('ai-agents'));
    const rung = page.locator('#ladder-ai-agents li', {hasText: new RegExp(`^\\d?${level}`, 'i')}).first();
    const names = await rung.locator('a[href^="#learn-"]').evaluateAll((all) =>
      all.map((a) => a.getAttribute('href')!.slice('#learn-'.length)),
    );
    expect(names.length).toBeLessThanOrEqual(3);
    for (const id of names) {
      const item = byId.get(id)!;
      expect(item.level).toBe(level);
      expect(Boolean(item.landmark) || Boolean(item.routeStart), `${id} is a pick or a start`).toBe(true);
    }
    if (rows.length > 0) await expect(rung.locator('a', {hasText: /^All /})).toContainText(rows.length.toLocaleString('en-US'));
  }
  // A rung's "All N" opens the catalogue on that topic and level, and says the same number.
  await page.locator('#ladder-ai-agents a', {hasText: /^All /}).first().click();
  await expect(page).toHaveURL(/\/learning\?topic=ai-agents&level=newcomer$/);
  await expect(page.locator('#learning-browse')).toBeFocused();
  const expected = index.items.filter(
    (item) => item.level === 'newcomer' && (item.topics ?? []).includes('ai-agents'),
  ).length;
  await expect.poll(async () => statusNumber(await page.getByRole('status').first().textContent())).toBe(expected);
});

test('on a phone the topic is a native select, and the panel follows it', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'learning');
  await expect(page.locator('main fieldset').filter({has: page.locator('#ladder-pick-ai-agents')})).toBeHidden();
  await page.locator('#ladder-select').selectOption('llm-foundations');
  const shown = await page.locator('main [data-ladder-panel]').evaluateAll((all) =>
    all.filter((el) => (el as HTMLElement).offsetParent !== null).map((el) => el.id),
  );
  expect(shown).toEqual(['ladder-llm-foundations']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a link that asks for the catalogue folds the journeys to one line, and one press brings them back', async ({
  page,
}) => {
  await page.setViewportSize({width: 390, height: 844});
  await gotoHydrated(page, 'learning?kind=books');
  await expect(page.locator('main [data-journeys]')).toBeHidden();
  const show = page.getByRole('button', {name: 'New here? Show where to start'});
  await expect(show).toBeVisible();
  await expect(page.locator('main [data-map-name]').first()).toBeInViewport();
  await show.click();
  await expect(page.locator('main [data-journeys]')).toBeVisible();
  await expect(page.locator('#start-here-title')).toBeFocused();
  // Filtering on the page never folds them: they fold only on arrival.
  await gotoHydrated(page, 'learning');
  await page.locator('#ladder-select').selectOption('ai-agents');
  await page.locator('#ladder-ai-agents a', {hasText: /^All /}).first().click();
  await expect(page.locator('main [data-journeys]')).toBeVisible();
});

test('an open card says where its neighbours are, its check day in words, and its maker by name', async ({page}) => {
  // ROUND 3 (2026-10-27). "Similar:" listed the first three other rows of the
  // list the card sits in (the Hugging Face LLM Course "resembled" Harvard
  // CS50x): it is labelled as what it is now, with no likeness claimed. The
  // check day read "Checked 2026-08-04"; it is a day in words in <time>, as on
  // the other maps. And "Made by" names the organization the registry lists
  // for the row's page, linking to its /made-by page (convention 7).
  await page.setViewportSize({width: 1440, height: 900});
  const row = index.items.find((item) => item.id === 'hugging-face-llm-course') ?? index.items.find((item) => item.onSite?.length)!;
  await gotoHydrated(page, `learning?q=${encodeURIComponent(row.name)}`);
  const details = page.locator(`main #learn-${row.id}`);
  await details.locator('> summary').click();
  const card = details.locator('> summary + *');
  await expect(card).toBeVisible();
  await expect(card).not.toContainText('Similar:');
  const neighbours = card.locator('p strong', {hasText: /^Also in this (route|group|language):$/});
  if ((await card.locator('a[href^="#learn-"]').count()) > 0) await expect(neighbours).toHaveCount(1);
  const checked = card.locator('p[class*="checked_"] time');
  await expect(checked).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
  await expect(checked).toHaveText(/^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/);
  if (row.id === 'hugging-face-llm-course') {
    await expect(card.locator('a[data-map-maker]')).toHaveAttribute('href', /\/made-by\/hugging-face$/);
  }
  // The open card's cost word is the site's CostLabel, as on the Landscape.
  await expect(card.locator('[data-map-cost] [data-cost]')).toHaveCount(1);
});
