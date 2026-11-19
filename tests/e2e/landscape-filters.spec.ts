import {test, expect} from '@playwright/test';
import {gotoHydrated} from './helpers';

// The /landscape filter behaviours that regressed or confused readers in
// August 2026, pinned so they cannot silently return.

test('Clear all filters also resets adoption ordering', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  await page.locator('#landscape-adoption').click();
  await expect(page.locator('#landscape-adoption')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.locator('#landscape-cost').selectOption('free');
  await page.getByRole('button', {name: 'Clear all filters'}).click();
  await expect(page.locator('#landscape-adoption')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.locator('#landscape-cost')).toHaveValue('all');
});

test('cost filter narrows the count, and one wording is used', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  const status = page.getByRole('status');
  // Nothing narrows the map yet: "All 3,713 shown", never "3713 of 3713".
  await expect(status).toHaveText(/^All [\d,]+ shown$/);
  const before = await status.textContent();

  await page.locator('#landscape-cost').selectOption('free');
  await expect(status).not.toHaveText(before ?? '', {timeout: 10_000});
  // Regression 863b943: the count once flipped between two wordings
  // depending on which facet was active. One wording, everywhere, with
  // thousands separators.
  await expect(status).toHaveText(/^\d{1,3}(,\d{3})* of \d{1,3}(,\d{3})* shown$/);
  await expect(status).not.toContainText('entries this filter applies to');
});

test('clearing the text filter resets the count immediately', async ({page}) => {
  // Regression c6bed88: the chip cleared but the count stayed stale until
  // some OTHER filter changed, because count and chip read different state.
  await gotoHydrated(page, 'landscape');
  const status = page.getByRole('status');
  const initial = await status.textContent();

  await page.locator('#landscape-q').fill('zzzz-no-such-entry');
  // The site deliberately never shows a dead-end zero: a no-match query
  // falls back to closest related entries, and the status line says so.
  // Pinning that sentence keeps the fallback feature honest too.
  await expect(status).toContainText('closest related', {timeout: 10_000});

  await page.locator('#landscape-q').fill('');
  await expect(status).toHaveText(initial ?? '', {timeout: 10_000});
});

test('every filter control has an accessible label', async ({page}) => {
  // The labels are visually hidden (sr-only) by design; this pins that they
  // EXIST, which a static grep half-missed and an external review claimed
  // (wrongly) was broken. If someone deletes the sr-only labels, this fails.
  await page.goto('landscape');
  for (const id of [
    'landscape-q',
    'landscape-cost',
    'landscape-topic',
    'landscape-skill',
    'landscape-level',
    'landscape-scope',
    'landscape-coverage',
    'landscape-lifecycle',
    'landscape-maker',
  ]) {
    const control = page.locator(`#${id}`);
    if ((await control.count()) === 0) continue; // facet hidden for category
    await expect(page.locator(`label[for="${id}"]`)).toHaveCount(1);
  }
});

test('landscape weight per entry stays inside its budget', async ({page}) => {
  // WHAT THIS GATE IS FOR, and why it is no longer one absolute number.
  //
  // The first version allowed 120,000 elements — a figure taken from counting
  // '<' in the HTML rather than measuring the DOM. It was more than twice the
  // real number and could never have failed. The second version fixed that by
  // freezing the 2026-08-13 measurement (54,887 elements at 1,419 entries)
  // as a ceiling. That was honest arithmetic and the wrong shape: this map is
  // deliberately comprehensive, so the ceiling was guaranteed to be hit by
  // adding evidence rather than by writing wasteful markup, and a gate that
  // fails for doing the thing the project exists to do gets raised or
  // deleted. It was in fact deleted, and replaced with an assertion that a
  // link existed.
  //
  // MEASURED IN CHROMIUM, 2026-08-15, at 1,939 live entries:
  //   77,031 DOM elements          =  39.7 per entry
  //   6.25 MB of HTML, 1,028 KiB gzipped  = 3.30 KiB per entry
  //   1,939 closed <details>       =   1.0 per entry
  //   908 KiB gzipped route JavaScript
  //
  // Against 2026-08-13 (1,419 entries, 38.7 elements and 3.22 KiB each), the
  // per-entry cost moved +2.6% and +2.5% — the two evidence rows that
  // learning-language and structured-access claims added. The page grew
  // because the catalogue grew. THAT is the distinction this test now makes,
  // and it is the one worth gating: per-entry cost is engineering, total size
  // is a content decision the maintainer has already made explicitly.
  //
  // The absolute caps below are not a target. They are the point at which the
  // content decision stops being available and the architecture has to change
  // — roughly 2,500 entries at today's per-entry cost.
  //
  // SOLVED 2026-09-08, and the note above is now stale in one specific way:
  // it assumed slicing the SSR copy costs the no-JavaScript reader their
  // evidence. It does not, because the evidence was never only here. Measured
  // across the whole build, all 3,147 entries ALREADY render a complete,
  // server-rendered card on another page; /landscape held a second copy.
  //
  // So 2,840 tiles — the ones whose facts already deferred to a section page —
  // now serialize a compact card (name, purpose, official link, and a link to
  // their evidence) instead of the full body, and validate-build.mjs follows
  // data-evidence-deferred to check provenance at the far end. The remaining
  // 307 keep the full card: hub-backed entries because their claim sources are
  // anchored here, shelf-less entries because they have nowhere to defer to.
  //
  // Measured at 3,147 entries, before -> after:
  //   HTML        6,681 -> 4,455 KiB raw   (688 -> 469 KiB gzip)
  //   DOM         78,620 -> 46,955 elements
  //   per entry   25.0 -> 14.9 elements, 2,174 -> 1,450 bytes
  // The ceilings below were lowered to match; they are no longer 3x slack.
  //
  // STILL UNSOLVED: the route's JavaScript module carries the whole dataset a
  // second time (1,490 KiB gzip), and that, not the HTML, is the larger share
  // of a cold load.
  //
  // AND THE COMPACT CARD ITSELF, 2026-10-17. The compact card above still
  // repeated what the tile and the section page print: its name line, its
  // shelf · maker line and a pick's "Why we recommend it" block. A closed
  // deferred card now serializes its purpose, its fact strip (cost · account
  // · language · level), Open and Evidence, which are what a reader without
  // JavaScript opens it for, and of the rest only what its face cannot print:
  // the name of a pick or of a "U. …" tile, and a pick's reason and scope
  // (no-javascript.spec.ts checks both). The rest renders when the card
  // opens, from the row the page already holds, and the test below checks
  // that it does.
  //
  // Measured at 3,713 entries (3,383 deferred), before -> after:
  //   HTML        5,831,911 -> 5,350,555 characters   (655 -> 626 KiB gzip)
  //   DOM         60,159 -> 52,940 elements
  //   per entry   16.2 -> 14.3 elements, 1,571 -> 1,441 characters
  //   a new deferred row  13.5 -> 11.4 elements, 1,385 -> 1,243 characters
  // so the totals at the end of this test now admit about 522 more such rows
  // instead of 121. The per-entry ceilings were lowered to just above the new
  // measure (from 18 and 1,800), so that room is spent on rows: rebuilt with
  // the old head back on closed cards, the site measured 16.2 and 1,571 again
  // and failed both. A closed card that only names itself again is too small
  // for an average to be sure of: with just the name line back on every
  // closed card (3,555 elements and 191,820 characters, priced from main's
  // own cards) the site comes to 15.2 and 1,493, so only the element budget
  // fails, and about 300 more rows at today's cost would pass both. The test
  // below checks that case on every closed deferred card.
  //
  // IF THE PER-ENTRY BUDGET TRIPS: do not raise it. Something started
  // rendering more markup per entry, and every reader pays for it once per
  // entry: 3,713 times on 2026-10-17. The one other thing that moves these
  // averages is the mix: a full card's row is 34.2 elements and 2,839
  // characters, so about 140 more hub-backed rows at today's cost would trip
  // the element budget with no markup change. That is a content decision,
  // the kind the totals below record, not a quiet edit here.
  await page.goto('landscape');
  const measured = await page.evaluate(() => ({
    dom: document.querySelectorAll('*').length,
    entries: document.querySelectorAll('details[data-landscape-id]').length,
    closed: document.querySelectorAll('details:not([open])').length,
    html: document.documentElement.outerHTML.length,
    shelfHeadings: document.querySelectorAll('[class*="blockHeading"]').length,
    shelfLinks: document.querySelectorAll('[class*="blockHeading"] a[href*="/docs/"]').length,
  }));

  // The map holds the WHOLE catalogue. This floor was lowered to 200 on
  // 2026-08-16 while the map was trimmed to guide-backed entries; the trim was
  // reverted but the floor was not, which left the exact state the reader
  // rejected passing silently. It is back near the real size, so a map cut
  // back to a few hundred tiles fails here.
  expect(measured.entries, 'entries tiled on /landscape').toBeGreaterThan(2_000);
  // Every shelf heading is the door to its own section page — that is the one
  // affordance replacing a sentence that used to be repeated under each shelf.
  // Asserted as EQUALITY, not a floor: a `> 20` floor permitted deleting 35 of
  // the 55 links, which is not what the message claims to protect. (An earlier
  // version counted every /docs/ link on the page, 3,140 of them, and could not
  // fail at all.)
  expect(measured.shelfHeadings, 'shelf headings on /landscape').toBeGreaterThan(50);
  expect(
    measured.shelfLinks,
    'every shelf heading links to its section page',
  ).toBe(measured.shelfHeadings);
  const note = `${measured.entries} entries · ${measured.dom} elements · ${Math.round(measured.html / 1024)} KiB`;

  expect(
    measured.dom / measured.entries,
    `DOM elements per entry (${note})`,
  ).toBeLessThan(15);
  expect(
    measured.html / measured.entries,
    `HTML bytes per entry (${note})`,
  ).toBeLessThan(1_500);
  // One closed <details> per entry and no more: a second collapsed layer per
  // card would double the hidden text every reader downloads unseen.
  expect(
    measured.closed / measured.entries,
    `closed <details> per entry (${note})`,
  ).toBeLessThan(1.1);

  // The absolute limits. Crossing either means the per-entry budget is being
  // met and the map has simply outgrown one document; that is a real decision
  // about slicing or on-demand evidence, never a quiet edit to these numbers.
  //
  // DECIDED 2026-09-24 (audits/2026-09-24-taxonomy-design-research.md, Design):
  // 60,277 elements and 5.56 MiB on 3,532 entries, 17.1 elements and ~1.6 KB
  // each, so both per-entry budgets above still held. The totals crossed
  // because the catalogue grew by 295 rows and every tile now shows its name
  // (the chosen map design), not because an entry got heavier. On-demand card
  // bodies were rejected: a reader without JavaScript must still open every
  // card. So the map stays one document, and these totals move ONCE, to about
  // 5% above what was measured. The next crossing is the slicing decision:
  // one server-rendered document per pillar, with /landscape as their index.
  //
  // 2026-10-17: these totals did not move, and that decision stands; every
  // card still opens without JavaScript. What changed is the weight of a row
  // under them (the compact-card note above): the crossing went from about
  // 121 more rows away to about 522, with the HTML total still the one that
  // binds (the DOM total admits about 929).
  //
  // 2026-11-12: nor did they move here. The whole-site round's ~370 new rows
  // took the HTML total to 6,057,632. What brought it back under was the
  // marker, not these numbers: each deferred tile's data-evidence-deferred
  // repeated the address its own Evidence link holds (248,095 characters on
  // 3,754 tiles), and it is bare now. Measured at 4,083 entries: 5,809,681
  // characters (1,423 each) and 57,207 elements. About 160 compact rows of
  // room; slicing is still the next crossing's decision.
  expect(measured.dom, `total DOM elements (${note})`).toBeLessThan(63_500);
  expect(measured.html, `total HTML bytes (${note})`).toBeLessThan(6_000_000);
});

// ADDED 2026-10-17 with the compact closed card (the budget note above). The
// budget notices if a closed card grows back, but not reliably if it only
// names itself again; this checks that on one closed card, and notices if an
// OPEN one stops growing. No other test reads the head of an opened deferred
// card: the pick test in landscape-landmarks.spec.ts opens the first pick on
// the map (ChatGPT on 2026-10-17), whose card is a full one. Built with the
// head gated on `!deferCard` instead of `full`, so that 3,383 cards stayed
// compact when they opened and a reader with JavaScript lost their name,
// shelf line and reason, the site still passed that pick test and the budget
// above; this test is the one that failed. It failed too, at its first
// check, with the whole head or only the name line back on closed cards.
//
// CHANGED in review the same day. A pick, and a tile whose face prints
// "U. …", keep their name on the closed card, and a pick its reason and
// scope, because the face cuts them (landscape.tsx, `faceCutsName`;
// no-javascript.spec.ts holds every such card to it). So the closed checks
// now ask EVERY closed deferred card, in one pass, for no "what it is" line
// and, unless its face cuts the name, no name line; and the card opened is
// an ordinary deferred tile (ChatPRD on 2026-10-17), whose face prints its
// whole name. One click, not one per tile: a second one took this test past
// its 30 s at a load average of 500.
test('a deferred card adds its name and what it is when it opens', async ({page}) => {
  await gotoHydrated(page, 'landscape');
  // Closed, a card is what the server sent: purpose, facts, Open, Evidence,
  // and what its face cannot print.
  const closed = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('details[data-evidence-deferred]:not([open])')];
    const faceCutsName = (tile: Element) =>
      Boolean(tile.closest('li[data-map-pick]') || tile.querySelector('summary [class*="nameFace"]'));
    return {
      tiles: tiles.length,
      sayWhat: tiles.filter((tile) =>
        tile.querySelector('[data-standard-card] [class*="cardWhat"]'),
      ).length,
      repeatName: tiles.filter(
        (tile) => !faceCutsName(tile) && tile.querySelector('[data-standard-card] [class*="cardName"]'),
      ).length,
    };
  });
  expect(closed.tiles, 'closed deferred cards').toBeGreaterThan(1000);
  expect(closed.sayWhat, 'closed deferred cards that say what they are').toBe(0);
  expect(closed.repeatName, 'closed deferred cards that repeat a name their face prints').toBe(0);

  const tile = page
    .locator('main li:not([data-map-pick]) > details[data-evidence-deferred]')
    .filter({hasNot: page.locator('summary [class*="nameFace"]')})
    .first();
  const card = tile.locator('> [data-standard-card]');
  const name = ((await tile.locator('> summary [data-map-name]').textContent()) ?? '').trim();
  expect(name.length, 'an ordinary deferred tile is on the map').toBeGreaterThan(1);
  await tile.locator('> summary').click();
  await expect(tile).toHaveJSProperty('open', true);
  await expect(card.locator('p[class*="cardName"]'), 'the open card names the row').toHaveText(name);
  await expect(card.locator('p[class*="cardWhat"]'), 'and says what it is').not.toBeEmpty();
  // And it keeps what the closed card carried.
  await expect(card.locator('a[data-primary-link]')).toHaveCount(1);
  await expect(card.locator('p[class*="cardSummary"]')).not.toBeEmpty();
});

// The fact prose of the 2,823 deferred tiles is no longer in the route module
// — it was 789 of its 1,410 KiB gzip, for text the map never displays — and is
// fetched instead when the browser goes idle (see plugins/materials-index.js).
//
// That is only acceptable if it actually arrives. "treesitter" appears in
// exactly one entry's facts and in NO entry's name, purpose, topic or shelf
// label anywhere in the catalogue, so it can only be matched through the
// deferred payload. If the idle fetch, the merge, or the memo invalidation
// breaks, this test is what notices; a search test using an ordinary word
// would keep passing on the name index alone.
test('a query that only fact text can answer still finds its entry', async ({
  page,
}) => {
  await gotoHydrated(page, 'landscape');
  const status = page.getByRole('status');
  await page.locator('#landscape-q').fill('treesitter');

  // Assert the RESULT, not the tile's visibility. The first version of this
  // test asserted only that the tile was visible, and passed with the merge
  // deliberately disabled: the server-rendered tile is on screen from the
  // start, so the assertion resolved before React had applied the query at
  // all. What separates a working merge from a broken one is the count.
  //   merged:   "1 of 3,147 shown — No exact matches; these are the closest related"
  //   unmerged: "0 of 3,147 shown"
  // The word reaches the map only through the deferred fact payload, and only
  // as related-entry evidence (weight 0.75), never as a direct match — which
  // is exactly why the count goes to one rather than zero.
  await expect(status, 'the deferred fact payload has landed and been merged').toContainText(
    /\b1 of [\d,]+ shown/,
    {timeout: 15_000},
  );
  await expect(
    page.locator('details[data-landscape-id="codecompanion-nvim"]'),
    'the entry whose facts are the only place this word occurs',
  ).toBeVisible();
});

// A <Link> from /landscape to /landscape is a ROUTER push: it fires neither
// popstate, which the page's URL reader listened for, nor hashchange, which
// re-ran its deep-link effect. So until 2026-09-18 such a link changed the
// address and nothing else — the query box, the filter and the open card
// stayed as they were. The link that made it matter is rowHref's fallback,
// `/landscape?q=<name>#landscape-entry-<id>`, which a "Replaced by" or "Learn
// it:" line on this page renders for a row on a shelf no section page mounts;
// no such row exists today, so the site's own footer link to this route stands
// in for it — the same router push, with an address that differs in search.
test('a link to /landscape from /landscape itself resets the view to the new address', async ({
  page,
}) => {
  await gotoHydrated(page, 'landscape?q=agent');
  const query = page.locator('#landscape-q');
  await expect(query).toHaveValue('agent');

  await page.locator('footer a', {hasText: /^Landscape$/}).click();
  await expect(page).toHaveURL(/\/landscape$/);
  await expect(query, 'the page read the address the router moved to').toHaveValue('');

  // And the router's entry is a real one: Back returns to the query.
  await page.goBack();
  await expect(page).toHaveURL(/\/landscape\?q=agent$/);
  await expect(query).toHaveValue('agent');
});

// ADDED 2026-09-24 (judge.md finding 3): "李宏毅" and "Hung-yi" found nothing on
// this map, and neither did a language's name, while /learning answered both.
// The page now attaches each row's languages (English name and endonym) and
// the people who make it to what the box searches (itemHaystack's
// `searchExtra`), so the same words find the same rows on both maps. The
// generated data the scripts score carries no such field, so the findability
// and deep-link gates measure exactly what they did.
test('the search box finds a row by its language, in English or its own name, and by who makes it', async ({
  page,
}) => {
  await gotoHydrated(page, 'landscape');
  const status = page.getByRole('status');
  const box = page.locator('#landscape-q');
  const strict = async () => {
    const text = (await status.textContent()) ?? '';
    // "N of M shown — K exact matches, plus J related" when related rows
    // fill in ("— No exact matches — …" when none match the words typed).
    if (/— No exact matches/.test(text)) return 0;
    const related = text.match(/— ([\d,]+) exact match/);
    return Number((related?.[1] ?? text.match(/^([\d,]+) of/)?.[1] ?? '0').replace(/,/g, ''));
  };
  for (const query of ['korean', '한국어']) {
    await box.fill(query);
    await expect.poll(strict, {timeout: 15_000, message: `"${query}" matched nothing`}).toBeGreaterThan(1);
  }
  await box.fill('Hung-yi Lee');
  await expect(page.locator('details[data-landscape-id="ntu-taiwan-introduction-generative-ai-2024"]')).toBeVisible({
    timeout: 15_000,
  });
  await box.fill('李宏毅');
  await expect(page.locator('details[data-landscape-id="ntu-taiwan-introduction-generative-ai-2024"]')).toBeVisible({
    timeout: 15_000,
  });
});
