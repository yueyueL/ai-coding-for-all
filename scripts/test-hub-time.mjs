// The catalogue's dates as a reader meets them: the day rules shared by the
// build and the browser (plugins/lib/window-dates.js and the day-words.js it
// re-exports), the three projections
// plugins/time-pages.js writes (plugins/lib/dated-windows.js), the calendar
// files, and the sitemap gate's rule for the two routes.
//
// EVERY "TODAY" HERE IS PASSED IN. Nothing below reads the clock, so this
// passes and fails the same way on any day — the rule `npm run check` keeps
// (README, "Nothing in npm run check depends on today's date"). The fixture
// dates are arbitrary; several are deliberately years in the past, because
// the build must list a window whatever day it runs.
//
//   node scripts/test-hub-time.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const dates = require('../plugins/lib/window-dates.js');
const dayWords = require('../plugins/lib/day-words.js');
const projection = require('../plugins/lib/dated-windows.js');
const timePages = require('../plugins/time-pages.js');

// ------------------------------------------------------------- the day rules

{
  // A card face imports day-words.js alone (it is bundled into dozens of
  // route chunks); everything else imports window-dates.js. They must be the
  // same functions, never two copies that could drift by a day.
  for (const [name, value] of Object.entries(dayWords)) {
    assert.equal(dates[name], value, `window-dates.js re-exports day-words.js's ${name}`);
  }
}

{
  const {isoDay, formatDay, relativeDayWords, daysUntil, addDays, monthLabel, needsYear} = dates;
  assert.equal(isoDay('2026-10-20'), '2026-10-20');
  assert.equal(isoDay('2026-11-03 at 12:00 CET (noon) — two funds'), '2026-11-03', 'a hub deadline starts with its date');
  assert.equal(isoDay('  2026-10-01; no time zone'), '2026-10-01');
  assert.equal(isoDay('No window is open. 2026-11-01'), null, 'a record that does not START with a date has none');
  assert.equal(isoDay('2026-02-30'), null, 'an impossible day is not rolled over to March');
  assert.equal(isoDay('2026-10-051'), null);
  assert.equal(isoDay(null), null);

  assert.equal(formatDay('2026-10-20'), '20 Oct 2026');
  assert.equal(formatDay('2026-10-20', {year: false}), '20 Oct');
  assert.equal(formatDay('2026-10-20', {weekday: true, long: true}), 'Tuesday 20 October 2026');
  assert.equal(formatDay('2027-01-03', {weekday: true, year: false}), 'Sun 3 Jan', 'the weekday is the date\'s own, in UTC');
  assert.equal(monthLabel('2026-12-31'), 'December 2026');

  assert.equal(daysUntil('2026-10-16', '2026-10-20'), 4);
  assert.equal(daysUntil('2026-12-31', '2027-01-01'), 1, 'across a year');
  assert.equal(daysUntil('2028-02-28', '2028-03-01'), 2, 'across a leap day');
  assert.equal(addDays('2026-10-30', 3), '2026-11-02');
  assert.equal(addDays('2026-03-29', 1), '2026-03-30', 'no daylight-saving day is 23 hours long in UTC');

  for (const [days, words] of [
    [0, 'today'],
    [1, 'tomorrow'],
    [-1, 'yesterday'],
    [4, 'in 4 days'],
    [31, 'in 31 days'],
    [32, 'in 4 weeks'],
    [60, 'in 8 weeks'],
    [61, 'in 2 months'],
    [364, 'in 11 months'],
    [400, 'in a year'],
    [2270, 'in 6 years'],
    [-12, '12 days ago'],
    [-45, '6 weeks ago'],
  ]) {
    assert.equal(relativeDayWords(days), words, `relativeDayWords(${days})`);
  }

  assert.equal(needsYear('2026-10-20', null), true, 'without the reader\'s clock the year is always printed');
  assert.equal(needsYear('2026-10-20', '2026-10-16'), false);
  assert.equal(needsYear('2027-01-03', '2026-10-16'), true);
}

{
  const {windowPassed, weekGroup, daysLeft} = dates;
  const today = '2026-10-16';
  const deadline = (date, extra = {}) => ({lifecycle: 'deadline', date, ...extra});
  // A deadline is open through its own day, closed the day after.
  assert.equal(windowPassed(deadline('2026-10-16'), today), false, 'closes today is still open');
  assert.equal(windowPassed(deadline('2026-10-15'), today), true);
  assert.equal(windowPassed({lifecycle: 'closing', date: '2026-10-15'}, today), true);
  assert.equal(windowPassed(deadline('2020-01-01'), null), false, 'nothing is passed before the clock is known');
  // Anywhere on Earth runs a day later than UTC (scripts/lib/deadline-clock.mjs).
  assert.equal(windowPassed(deadline('2026-10-15', {aoe: true}), today), false, 'AoE: 15 Oct 23:59 UTC-12 is still ahead on 16 Oct UTC');
  assert.equal(windowPassed(deadline('2026-10-14', {aoe: true}), today), true);
  assert.equal(daysLeft(deadline('2026-10-15', {aoe: true}), today), 0, 'and it closes today, not yesterday');
  // A cohort date may be a start: behind the reader, it is passed (worded so).
  assert.equal(windowPassed({lifecycle: 'cohort', date: '2026-10-15'}, today), true);
  assert.equal(windowPassed({lifecycle: 'cohort', date: '2026-10-16'}, today), false);

  for (const [date, group] of [
    ['2026-10-16', 'this-week'],
    ['2026-10-22', 'this-week'],
    ['2026-10-23', 'next-week'],
    ['2026-10-29', 'next-week'],
    ['2026-10-30', 'later'],
    ['2026-10-15', 'passed'],
  ]) {
    assert.equal(weekGroup(deadline(date), today), group, `weekGroup(${date}) on ${today}`);
  }
  assert.equal(weekGroup(deadline('2026-10-29', {aoe: true}), today), 'later', 'AoE moves the last day of next week to later');
  assert.equal(weekGroup({lifecycle: 'cohort', date: '2026-10-22'}, today), 'this-week');
}

{
  const {closesChipText, recordedDateText, splitRecordedDate, addedInLast30Days, closingWithin14Days} = dates;
  assert.equal(closesChipText({lifecycle: 'deadline', lifecycleDate: '2026-10-20'}), 'Closes 20 Oct 2026', 'the server prints the year');
  assert.equal(closesChipText({lifecycle: 'deadline', lifecycleDate: '2026-10-20'}, '2026-10-16'), 'Closes 20 Oct');
  assert.equal(closesChipText({lifecycle: 'deadline', lifecycleDate: '2027-01-03'}, '2026-10-16'), 'Closes 3 Jan 2027');
  assert.equal(closesChipText({lifecycle: 'closing', lifecycleDate: '2027-03-22'}, '2027-01-01'), 'Closes 22 Mar');
  assert.equal(
    closesChipText({lifecycle: 'deadline', lifecycleDate: '2026-11-03 at 12:00 CET — two funds'}, '2026-10-16'),
    'Closes 3 Nov',
    'a hub page\'s prose deadline still gives its day',
  );
  assert.equal(closesChipText({lifecycle: 'cohort', lifecycleDate: '2026-10-20'}), null, 'a cohort keeps its own words');
  assert.equal(closesChipText({lifecycle: 'deadline', lifecycleDate: 'No window is open'}), null);
  assert.equal(closesChipText({lifecycle: 'check', lifecycleDate: '2026-10-20'}), null);

  assert.equal(recordedDateText('2026-11-03 at 12:00 CET (noon)'), '3 Nov 2026 at 12:00 CET (noon)');
  assert.equal(recordedDateText('2026-10-01; no time zone is published'), '1 Oct 2026; no time zone is published');
  assert.equal(recordedDateText('2026-10-20'), '20 Oct 2026');
  assert.equal(recordedDateText('No window is open.'), 'No window is open.');
  assert.deepEqual(splitRecordedDate('2026-10-05 — ONE AI for Business'), {date: '2026-10-05', day: '5 Oct 2026', rest: 'ONE AI for Business'});
}

{
  // datesInProse (round 3, 2026-10-27): the People evidence lines are our own
  // sentences, and they wrote one day five ways in one lane of ten cards
  // ("Post dated 1 Sep 2025", "dated 14 July 2025", "Dated October 11, 2025",
  // "published 2026-06-30", "2026-09-01 video"). At display time each whole
  // date outside quotation marks reads "1 Sep 2025"; what is quoted from a
  // source stays exactly as quoted. The cases are the records' own shapes.
  const {datesInProse} = dates;
  assert.equal(datesInProse('Post dated 2026-07-12, launching it'), 'Post dated 12 Jul 2026, launching it');
  assert.equal(datesInProse('2026-09-01 video building an agent'), '1 Sep 2026 video building an agent');
  assert.equal(datesInProse('Dated October 11, 2025: the post'), 'Dated 11 Oct 2025: the post');
  assert.equal(datesInProse('dated 14 July 2025 — the write-up'), 'dated 14 Jul 2025 — the write-up');
  assert.equal(datesInProse('Issue #349, October 08, 2026, summarises'), 'Issue #349, 8 Oct 2026, summarises', 'a leading zero goes');
  assert.equal(datesInProse('dated Aug 15, 2025, subtitled'), 'dated 15 Aug 2025, subtitled', 'a short month too');
  assert.equal(datesInProse('Uploaded Sep. 02 2026 and Oct 21 2025'), 'Uploaded 2 Sep 2026 and 21 Oct 2025', 'no comma, a dotted month');
  assert.equal(datesInProse('released 28 July, 2026.'), 'released 28 Jul 2026.');
  assert.equal(datesInProse('Post dated 1 Sep 2025'), 'Post dated 1 Sep 2025', 'the house form is left as it is');
  assert.equal(datesInProse('read 2026-09-24; fetched 2 Sep 2026'), 'read 24 Sep 2026; fetched 2 Sep 2026');
  assert.equal(datesInProse('(2026-07-10)'), '(10 Jul 2026)', 'in brackets, still our words');
  // What is quoted stays as quoted: a title, a dateline, a byline, markup.
  assert.equal(
    datesInProse("Post 'Updates for May 3, 2026', dated 2026-05-04"),
    "Post 'Updates for May 3, 2026', dated 4 May 2026",
  );
  assert.equal(datesInProse('Episode dated "July 31, 2026" whose notes'), 'Episode dated "July 31, 2026" whose notes');
  assert.equal(datesInProse("Bylined 'Ben Dicken | July 15, 2026', on shards"), "Bylined 'Ben Dicken | July 15, 2026', on shards");
  assert.equal(datesInProse('Post 「MCP 2026-07-28 規格更新」, 2026-09-01'), 'Post 「MCP 2026-07-28 規格更新」, 1 Sep 2026');
  assert.equal(datesInProse('the page carries content="2026-08-21" and'), 'the page carries content="2026-08-21" and');
  assert.equal(datesInProse('as <time datetime="2026-08-17">17.08.26</time>'), 'as <time datetime="2026-08-17">17.08.26</time>');
  // French guillemets stand a space apart from what they quote — a space, a
  // no-break space (U+00A0) or a narrow one (U+202F) — and still quote it
  // (refinement 2026-10-27: "« publié le 1 Sept. 2025 »" became "… 1 Sep
  // 2025 »", a change inside a quotation).
  assert.equal(
    datesInProse('Article « publié le 1 Sept. 2025 », dated 2026-07-12'),
    'Article « publié le 1 Sept. 2025 », dated 12 Jul 2026',
  );
  assert.equal(datesInProse('Billet «\u00a0mis à jour le 2026-09-03\u00a0».'), 'Billet «\u00a0mis à jour le 2026-09-03\u00a0».');
  assert.equal(datesInProse('Titre «\u202fOctober 11, 2025\u202f» puis 2026-06-30'), 'Titre «\u202fOctober 11, 2025\u202f» puis 30 Jun 2026');
  assert.equal(datesInProse('«Sans espace 2026-09-03»'), '«Sans espace 2026-09-03»', 'unspaced guillemets still quote');
  // A guillemet that never closes quotes nothing.
  assert.equal(datesInProse('« not closed, dated 2026-07-12'), '« not closed, dated 12 Jul 2026');
  // An apostrophe is not a quotation mark.
  assert.equal(
    datesInProse("Simon Willison's post, the editors' pick, dated 2026-08-01"),
    "Simon Willison's post, the editors' pick, dated 1 Aug 2026",
  );
  assert.equal(datesInProse("'He's here' on 2026-08-01"), "'He's here' on 1 Aug 2026");
  // Left as written: a range, a month without a day, an address, a
  // timestamp, a day that does not exist, a slash date (which order?).
  assert.equal(datesInProse('dated 14-16 July 2026 in Tunisia'), 'dated 14-16 July 2026 in Tunisia');
  assert.equal(datesInProse('since September 2026'), 'since September 2026');
  assert.equal(datesInProse('baoyu.io/blog/2026-07-12/caveman'), 'baoyu.io/blog/2026-07-12/caveman');
  assert.equal(datesInProse('published 2026-09-02T10:00Z'), 'published 2026-09-02T10:00Z');
  assert.equal(datesInProse('dated Sep 31, 2026'), 'dated Sep 31, 2026');
  assert.equal(datesInProse('2026-02-30 is no day'), '2026-02-30 is no day');
  assert.equal(datesInProse('read 2026/08/28'), 'read 2026/08/28');
  assert.equal(datesInProse('no dates here'), 'no dates here');
  assert.equal(datesInProse(undefined), '');
  // Display only and idempotent: twice is once.
  const once = datesInProse('Dated October 11, 2025 and 2026-06-30');
  assert.equal(datesInProse(once), once);
}

{
  const {addedInLast30Days, closingWithin14Days} = dates;

  const perDay = [['2026-10-16', 2], ['2026-09-17', 5], ['2026-09-16', 7], ['2026-10-20', 9]];
  assert.equal(addedInLast30Days(perDay, '2026-10-16'), 7, 'today and the 29 days before it; not the 30th, not the future');
  const windows = [
    ['2026-10-15', 'deadline'],
    ['2026-10-16', 'deadline'],
    ['2026-10-29', 'closing'],
    ['2026-10-30', 'deadline'],
    ['2026-10-17', 'cohort'],
    ['2026-10-15', 'deadline', 1],
  ];
  assert.equal(closingWithin14Days(windows, '2026-10-16'), 3, 'today to 13 days ahead, AoE yesterday included, cohorts never');
}

// --------------------------------------------------------- the projections

/** A generated landscape module (plugins/materials-index.js) in miniature. */
function fixtureLandscape() {
  const mapRow = (id, extra = {}) => ({id, name: extra.name ?? id, external: true, cost: 'free', officialUrl: `https://example.org/${id}`, ...extra});
  return {
    categories: [
      {
        key: 'tools',
        subcategories: [
          {
            key: 'fx-builders',
            label: 'Builders',
            group: 'fx-tools-group',
            items: [mapRow('fx-closing-tool', {lifecycle: 'closing', lifecycleDate: '2027-03-22', cost: 'freemium'})],
          },
        ],
      },
      {
        key: 'resources',
        subcategories: [
          {
            key: 'fx-courses',
            label: 'Courses',
            group: 'fx-res-group',
            items: [
              mapRow('fx-course', {lifecycle: 'cohort', lifecycleDate: '2026-10-12', languageCodes: ['es']}),
              mapRow('fx-checked', {lifecycle: 'check', lifecycleDate: '2026-10-01'}),
              mapRow('fx-open', {lifecycle: 'open'}),
            ],
          },
        ],
      },
      {
        key: 'opportunities',
        subcategories: [
          {
            key: 'funding-grants',
            label: 'Scholarships, grants & funding',
            group: 'funding-participation',
            items: [
              mapRow('fx-zebra', {
                name: 'Zebra scholarship',
                lifecycle: 'deadline',
                lifecycleDate: '2026-10-20',
                lifecycleNote: 'Closes at 16:00 BST.',
                lifecycleEvidence: {url: 'https://api.example.org/raw', checked: '2026-09-25'},
                access: {region: 'Listed countries', countries: ['Kenya', 'Ghana'], excludedCountries: ['Cuba'], audience: ['students']},
                cost: 'unknown',
              }),
              // Its id sorts AFTER fx-zebra and its name before "Zebra scholarship":
              // the two disagree, so only an order by name puts it first.
              mapRow('fx-zz-alpha', {
                name: 'Alpha scholarship',
                lifecycle: 'deadline',
                lifecycleDate: '2026-10-20',
                facts: [],
                factsCount: 1,
              }),
              mapRow('fx-ancient', {name: 'Ancient grant', lifecycle: 'deadline', lifecycleDate: '2019-05-01'}),
              mapRow('fx-retired', {lifecycle: 'retired', lifecycleDate: '2026-10-25'}),
              {
                id: 'fx-hub-grant',
                name: 'Hub grant',
                external: false,
                cost: 'free',
                primarySourceUrl: 'https://hub.example.org/',
                lastChecked: '2026-09-20',
                lifecycle: 'deadline',
                lifecycleDate: '2026-11-03 at 12:00 CET (noon) — the Restack fund',
                onSite: [{permalink: '/docs/opportunities/funding-grants/hub-grant', title: 'Hub grant'}],
              },
              {
                id: 'fx-hub-prose',
                name: 'Hub prose',
                external: false,
                lifecycle: 'cohort',
                lifecycleDate: 'No window is open; watch the page.',
                onSite: [{permalink: '/docs/opportunities/funding-grants/hub-prose', title: 'Hub prose'}],
              },
            ],
          },
          {key: 'research-computing', label: 'Research computing', group: 'credits-access', items: [mapRow('fx-hpc', {lifecycle: 'deadline', lifecycleDate: '2026-10-30'})]},
          {key: 'competitions-hackathons', label: 'Competitions & hackathons', group: 'funding-participation', items: [mapRow('fx-hack', {lifecycle: 'deadline', lifecycleDate: '2026-10-25'})]},
          {key: 'fx-new-shelf', label: 'A shelf the table does not name', group: 'programmes-pathways', items: [mapRow('fx-new', {lifecycle: 'deadline', lifecycleDate: '2026-12-01'})]},
          {key: 'fx-plan-shelf', label: 'A plan shelf the table does not name', group: 'plans-by-status', items: [mapRow('fx-plan', {lifecycle: 'deadline', lifecycleDate: '2026-12-15'})]},
          {key: 'startup-research-credits', label: 'Credits for startups & research labs', group: 'plans-by-status', items: [mapRow('fx-credit', {lifecycle: 'deadline', lifecycleDate: '2026-12-20'})]},
        ],
      },
    ],
  };
}

{
  const landscape = fixtureLandscape();
  const sectionPages = {'funding-grants': '/docs/opportunities/funding-grants', 'fx-courses': '/docs/learn/courses'};
  const deferred = {'fx-zz-alpha': [{kind: 'deadline', value: 'Closes 20 October 2026, 23:59 Anywhere on Earth'}]};
  const anywhereOnEarth = (item) =>
    [item.lifecycleNote, ...(item.facts ?? []).map((fact) => fact.value)].some((text) => /anywhere on earth|\bAoE\b/i.test(text ?? ''));
  const windows = projection.datedWindows({landscape, sectionPages, facts: deferred, anywhereOnEarth});
  const ids = windows.map((window) => window.id);
  assert.deepEqual(
    ids,
    ['fx-ancient', 'fx-course', 'fx-zz-alpha', 'fx-zebra', 'fx-hack', 'fx-hpc', 'fx-hub-grant', 'fx-new', 'fx-plan', 'fx-credit', 'fx-closing-tool'],
    'every dated deadline, cohort and closing — 2019 included, the build has no today — in date order, then by name',
  );
  assert.ok(!ids.includes('fx-checked') && !ids.includes('fx-open') && !ids.includes('fx-retired'), 'check, open and retired are not windows');
  assert.ok(!ids.includes('fx-hub-prose'), 'a record that does not start with a date is not placed on a day');
  const byId = Object.fromEntries(windows.map((window) => [window.id, window]));
  assert.deepEqual(
    Object.fromEntries(windows.map((window) => [window.id, window.kind])),
    {
      'fx-ancient': 'money',
      'fx-course': 'training',
      'fx-zz-alpha': 'money',
      'fx-zebra': 'money',
      'fx-hack': 'events',
      'fx-hpc': 'compute',
      'fx-hub-grant': 'money',
      'fx-new': 'training',
      'fx-plan': 'plans',
      'fx-credit': 'compute',
      'fx-closing-tool': 'tools',
    },
    'the kind follows the shelf, then its group, and every Resources row is something to learn from',
  );
  // A group the table has no line for stops the build instead of filing its
  // rows under a guessed chip: that is how student plans were counted as
  // computing while their shelves shared a group with the cloud shelves.
  assert.throws(
    () => projection.kindFor({pillar: 'opportunities', shelf: 'fx-unplaced', group: 'fx-group-nobody-listed'}),
    /no \/closing-soon kind for the Opportunities shelf 'fx-unplaced' in group 'fx-group-nobody-listed'/,
  );
  // And the live manifest never reaches that error: every Opportunities
  // group has its line, and every line names a kind the page has a chip for.
  const manifest = JSON.parse(fs.readFileSync(new URL('../data/landscape-source/manifest.json', import.meta.url), 'utf8'));
  for (const group of manifest.categories.find((category) => category.key === 'opportunities').groups) {
    assert.ok(projection.KIND_FOR_GROUP[group.key], `plugins/lib/dated-windows.js: KIND_FOR_GROUP has no line for the Opportunities group '${group.key}'`);
  }
  for (const kind of [...Object.values(projection.KIND_FOR_GROUP), ...Object.values(projection.KIND_FOR_SHELF)]) {
    assert.ok(projection.KINDS.includes(kind), `'${kind}' is not one of the kinds /closing-soon offers`);
  }
  const chips = fs.readFileSync(new URL('../src/components/ClosingSoon/index.tsx', import.meta.url), 'utf8');
  const filters = chips.match(/const KIND_FILTERS: readonly KindFilter\[\] = \[([^\]]*)\]/)?.[1].match(/'[a-z]+'/g).map((word) => word.slice(1, -1));
  assert.deepEqual(filters, ['all', ...projection.KINDS], 'the page offers a chip for every kind the build files rows under, in the same order');
  assert.equal(byId['fx-zz-alpha'].aoe, true, 'Anywhere on Earth is read from the deferred facts too');
  assert.equal(byId['fx-zebra'].aoe, undefined);
  assert.equal(byId['fx-zebra'].url, 'https://example.org/fx-zebra', 'the official page, never the evidence URL');
  assert.equal(byId['fx-zebra'].checked, '2026-09-25', 'the day the window itself was read');
  assert.equal(byId['fx-zebra'].cost, 'unknown', 'the cost exactly as recorded');
  assert.deepEqual(byId['fx-zebra'].countries, ['Kenya', 'Ghana']);
  assert.deepEqual(byId['fx-zebra'].excludedCountries, ['Cuba'], 'dated window preserves explicit applicant-location exclusions');
  assert.deepEqual(byId['fx-zebra'].audience, ['students']);
  assert.equal(byId['fx-zebra'].note, 'Closes at 16:00 BST.');
  assert.equal(byId['fx-zebra'].href, '/docs/opportunities/funding-grants#shelf-entry-fx-zebra', 'its card on its shelf page');
  assert.equal(byId['fx-hpc'].href, '/landscape?q=fx-hpc#landscape-entry-fx-hpc', 'or on the map, with no shelf page');
  assert.equal(byId['fx-hub-grant'].href, '/docs/opportunities/funding-grants/hub-grant', 'an explained row opens its own page');
  assert.equal(byId['fx-hub-grant'].date, '2026-11-03');
  assert.equal(byId['fx-hub-grant'].note, 'At 12:00 CET (noon) — the Restack fund', 'a hub page\'s words after its date are its note');
  assert.equal(byId['fx-hub-grant'].url, 'https://hub.example.org/');
  assert.equal(byId['fx-hub-grant'].hub, true);
  assert.deepEqual(byId['fx-course'].langs, ['es']);
  assert.deepEqual(
    projection.datedWindows({landscape, sectionPages, facts: deferred, anywhereOnEarth}),
    windows,
    'the same inputs give the same list',
  );
}

/** data/landscape.json in miniature: the source rows carry `added`. */
function fixtureRaw() {
  const row = (id, added, extra = {}) => ({kind: 'map-only', id, added, ...extra});
  return {
    categories: [
      {key: 'tools', subcategories: [{key: 'fx-builders', items: [row('t1', '2026-09-25', {costEvidence: {checked: '2026-09-29'}}), row('t2', '2026-08-26')]}]},
      {key: 'resources', subcategories: [{key: 'fx-courses', items: [row('r1', '2026-09-25'), row('r2', '2026-09-01'), row('r3', '2026-08-27'), row('gone', '2026-09-24')]}]},
      {key: 'opportunities', subcategories: [{key: 'funding-grants', items: [row('o1', '2026-09-25', {lifecycleDate: '2031-01-01'})]}]},
    ],
  };
}

function fixtureAddedLandscape() {
  const item = (id, extra = {}) => ({id, name: extra.name ?? id, external: true, cost: 'free', officialUrl: `https://example.jp/${id}`, ...extra});
  return {
    categories: [
      {key: 'tools', subcategories: [{key: 'fx-builders', label: 'Builders', items: [item('t1'), item('t2')]}]},
      {
        key: 'resources',
        subcategories: [
          {
            key: 'fx-courses',
            label: 'Courses',
            items: [
              item('r1', {name: 'AIエージェント入門', languageCodes: ['ja', 'en']}),
              item('r2', {languageCodes: ['en']}),
              item('r3'),
              item('gone', {lifecycle: 'retired'}),
            ],
          },
        ],
      },
      {key: 'opportunities', subcategories: [{key: 'funding-grants', label: 'Funding', items: [item('o1'), {id: 'hub-page', name: 'Hub page', external: false, lastChecked: '2026-10-02'}]}]},
    ],
  };
}

{
  const raw = fixtureRaw();
  const landscape = fixtureAddedLandscape();
  const recent = projection.recentlyAdded({landscape, raw, sectionPages: {'fx-courses': '/docs/learn/courses'}});
  assert.equal(recent.to, '2026-09-25', 'the span ends at the newest addition in the data, not at today');
  assert.equal(recent.from, '2026-08-27', 'and runs 30 days back, that day included');
  assert.deepEqual(
    recent.items.map((item) => item.id),
    ['t1', 'r1', 'o1', 'r2', 'r3'],
    'newest first, then in the map\'s order; withdrawn and too-old rows left out',
  );
  assert.equal(recent.total, 5);
  const r1 = recent.items.find((item) => item.id === 'r1');
  assert.deepEqual(r1.langs, ['ja'], 'only the languages besides English');
  assert.equal(r1.homepage, 'https://example.jp/r1', 'a non-Latin name keeps its homepage for language marking');
  assert.equal(recent.items.find((item) => item.id === 'r2').homepage, undefined, 'a Latin name does not');
  assert.equal(recent.items.find((item) => item.id === 'r2').langs, undefined);
  assert.deepEqual(recent.homes, {'fx-courses': '/docs/learn/courses'});
  assert.equal(recent.shelves['funding-grants'].pillar, 'opportunities');

  const updated = projection.newestChange({raw, landscape, registry: {landscape: {old: {removed: '2026-09-28'}}}});
  assert.equal(updated, '2026-10-02', 'the newest added, checked, reviewed or removed date, a hub page\'s last_checked included');
  assert.equal(
    projection.newestChange({raw, landscape: {categories: []}, registry: {}}),
    '2026-09-29',
    'never a window\'s own date (2031-01-01 is a lifecycleDate)',
  );

  const pulse = projection.hubPulse({windows: [{date: '2026-10-20', lifecycle: 'deadline'}, {date: '2026-10-21', lifecycle: 'cohort', aoe: true}], recent, updated});
  assert.deepEqual(pulse.added.days, [['2026-09-25', 3], ['2026-09-01', 1], ['2026-08-27', 1]]);
  assert.deepEqual(pulse.windows, [['2026-10-20', 'deadline'], ['2026-10-21', 'cohort', 1]]);
  assert.equal(pulse.updated, '2026-10-02');

  // The names under "Recently added" on the homepage (2026-11-11): five of
  // the newest additions, each as /new's row — name, pillar and shelf, cost,
  // language — with the address /new gives it. Here: the newest day's three
  // (one per pillar), then the days before.
  assert.deepEqual(pulse.latest.map((item) => item.id), ['t1', 'r1', 'o1', 'r2', 'r3']);
  assert.deepEqual(pulse.latest[0], {
    id: 't1', name: 't1', href: '/landscape?q=t1#landscape-entry-t1', pillar: 'tools', shelf: 'Builders', cost: 'free',
  }, 'a row on a shelf with no page links to its tile on the map');
  assert.deepEqual(pulse.latest[1], {
    id: 'r1', name: 'AIエージェント入門', href: '/docs/learn/courses#shelf-entry-r1', pillar: 'resources', shelf: 'Courses', cost: 'free',
    language: {text: 'ja', lang: 'ja'}, lang: 'ja', homepage: 'https://example.jp/r1',
  }, 'its card on the shelf\'s page, its one other language, and the homepage a non-Latin name needs');
  assert.equal(
    projection.hubPulse({windows: [], recent, updated, languageName: (code) => ({ja: '日本語'})[code] ?? code}).latest[1].language.text,
    '日本語',
    'the language by its own name, when the caller knows it',
  );
  assert.equal(pulse.dispatch, undefined, 'no post, no description');
  assert.deepEqual(
    projection.hubPulse({windows: [], recent, updated, dispatch: {date: '2026-10-01', summary: 'What changed.'}}).dispatch,
    {date: '2026-10-01', summary: 'What changed.'},
  );

  // Which five (latestAdded): the newest day first; within a day one row
  // from each pillar in turn and a shelf once, so the list is not five rows
  // of one shelf; then the day's other rows, then the day before.
  {
    const shelves = {a1: {label: 'A1', pillar: 'tools'}, a2: {label: 'A2', pillar: 'tools'}, b1: {label: 'B1', pillar: 'resources'}, c1: {label: 'C1', pillar: 'opportunities'}};
    const item = (id, added, shelf) => ({id, name: id, added, shelf, cost: 'free'});
    const many = {
      shelves,
      homes: {},
      items: [
        item('t1', '2026-09-25', 'a1'), item('t2', '2026-09-25', 'a1'), item('t3', '2026-09-25', 'a1'), item('t4', '2026-09-25', 'a2'),
        item('r1', '2026-09-25', 'b1'), item('r2', '2026-09-25', 'b1'),
        item('o1', '2026-09-24', 'c1'),
      ],
    };
    assert.deepEqual(
      projection.latestAdded(many).map((row) => row.id),
      ['t1', 'r1', 't4', 't2', 'r2'],
      'a pillar in turn and a new shelf first (t1, r1, t4), then the newest day\'s other rows in /new\'s order — never an older day while the newest has rows',
    );
    assert.deepEqual(
      projection.latestAdded({...many, items: many.items.filter((row) => !['t2', 't3', 'r2'].includes(row.id))}).map((row) => row.id),
      ['t1', 'r1', 't4', 'o1'],
      'the day before fills in when the newest day runs out; fewer than five when there are fewer',
    );
    assert.deepEqual(projection.latestAdded(many, 2).map((row) => row.id), ['t1', 'r1']);
    assert.deepEqual(projection.latestAdded({shelves, homes: {}, items: []}), []);
  }

  // The next deadlines by name (2026-10-25, HOME-4): only deadlines on or
  // after our last update, in the list's order, at most a dozen; who can apply
  // as the record's first sentence ("U.S." does not end it, and since the
  // round 2 review a semicolon does not either: the limit after one stays),
  // marked "…" when the record says more, else the recorded groups; a name's language only when it is not English.
  const row = (id, date, lifecycle, extra = {}) => ({
    id, name: `Name ${id}`, date, lifecycle, href: `/docs/x#shelf-entry-${id}`, region: null, audience: null, ...extra,
  });
  const next = projection.hubPulse({
    windows: [
      row('before', '2026-10-01', 'deadline'),
      row('us', '2026-10-02', 'deadline', {region: 'Students in a U.S. House district. Entries close at noon.', aoe: true}),
      row('cohort', '2026-10-03', 'cohort'),
      row('shutdown', '2026-10-03', 'closing'),
      row('semi', '2026-10-04', 'deadline', {region: 'Open to anyone worldwide; no list is published.'}),
      row('groups', '2026-10-05', 'deadline', {audience: ['students', 'young-people'], langs: ['en', 'ja'], homepage: 'https://example.jp/', name: '東京 course'}),
      row('nothing', '2026-10-06', 'deadline', {langs: ['en'], homepage: 'https://example.org/'}),
      ...Array.from({length: 12}, (_, i) => row(`more-${i}`, `2026-11-${String(i + 10).padStart(2, '0')}`, 'deadline')),
    ],
    recent,
    updated,
  }).next;
  assert.equal(next.length, 12, 'a dozen at most');
  assert.deepEqual(next.slice(0, 4).map((item) => item.id), ['us', 'semi', 'groups', 'nothing'], 'deadlines from our last update on, in order');
  assert.deepEqual(next[0], {
    id: 'us', name: 'Name us', date: '2026-10-02', aoe: true, href: '/docs/x#shelf-entry-us', who: 'Students in a U.S. House district. …', whoLabel: 'Who and where',
  });
  // Round 3 (2026-10-26): a line from the region sentence, which may name only
  // a place, is labelled "Who and where"; one from the groups keeps the
  // homepage's default, "Who can apply".
  assert.equal(next[1].whoLabel, 'Who and where');
  assert.equal(next[2].whoLabel, undefined, 'the recorded groups say who can apply');
  assert.equal(next[1].who, 'Open to anyone worldwide; no list is published.', 'a semicolon does not end it, and a whole sentence has no "…"');
  assert.equal(next[2].who, 'Students, young people.');
  assert.equal(next[2].lang, 'ja');
  assert.equal(next[2].homepage, 'https://example.jp/', 'a non-Latin name keeps its homepage');
  assert.equal(next[3].who, null);
  assert.equal(next[3].lang, undefined);
  assert.equal(next[3].homepage, undefined, 'a Latin name does not');
}

// -------------------------------------------------------------- the calendar

{
  const window = {
    id: 'fx-zebra',
    name: 'Zebra scholarship, for 開発者; really',
    lifecycle: 'deadline',
    date: '2026-12-31',
    note: 'Closes at 16:00 BST; nominators may close earlier, so apply early — the round runs once a year and nobody can apply late.',
    region: 'Listed countries',
    cost: 'free',
    url: 'https://example.org/zebra',
    checked: '2026-09-25',
  };
  const site = 'https://example.github.io/hub';
  const ics = projection.icsCalendar([window], site, 'Hub — dated windows');
  const lines = ics.split('\r\n');
  assert.ok(ics.endsWith('\r\n') && !/[^\r]\n/.test(ics), 'CRLF line ends (RFC 5545 §3.1)');
  for (const line of lines) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `a line over 75 octets: ${line}`);
  }
  const unfolded = ics.replace(/\r\n /g, '');
  assert.match(unfolded, /\r\nDTSTART;VALUE=DATE:20261231\r\n/);
  assert.match(unfolded, /\r\nDTEND;VALUE=DATE:20270101\r\n/, 'an all-day event ends the next day, across a year');
  assert.match(unfolded, /\r\nDTSTAMP:20260925T000000Z\r\n/, 'stamped with the day the date was read, never the build clock');
  assert.match(unfolded, /\r\nUID:fx-zebra-20261231@example\.github\.io\/hub\r\n/);
  assert.match(unfolded, /SUMMARY:Closes: Zebra scholarship\\, for 開発者\\; really\r\n/, 'commas and semicolons escaped, multi-byte text unbroken');
  assert.match(unfolded, /TRIGGER;RELATED=START:-P3D/, 'a reminder three days before');
  assert.match(unfolded, /check the official page before you apply/);
  assert.equal(
    projection.icsCalendar([window], site, 'Hub — dated windows'),
    ics,
    'the same window writes the same bytes on every build',
  );
  assert.match(projection.icsCalendar([{...window, lifecycle: 'cohort'}], site, 'x').replace(/\r\n /g, ''), /SUMMARY:Cohort date: /, 'a cohort date is not a closing');
  assert.equal(projection.icsPath(window), 'closing-soon/fx-zebra.ics');
  assert.equal(projection.foldLine('a'.repeat(75)), 'a'.repeat(75));
  assert.equal(projection.foldLine('a'.repeat(76)), `${'a'.repeat(75)}\r\n a`);
}

// ------------------------------------------------------- the sitemap rule

{
  const {sitemapTimeProblems, routesManifest, ROUTES} = timePages;
  const manifest = routesManifest();
  assert.deepEqual(manifest.routes.map((route) => route.path), ['/closing-soon', '/new']);
  const good = sitemapTimeProblems({manifest, sitemapPaths: ['/', '/closing-soon', '/new', '/landscape']});
  assert.deepEqual(good, {routes: ['/closing-soon', '/new'], problems: []}, 'the ceiling rises by exactly the two routes');
  assert.match(sitemapTimeProblems({manifest: null, sitemapPaths: []}).problems.join(), /build before validating/);
  const missing = sitemapTimeProblems({manifest, sitemapPaths: ['/closing-soon']});
  assert.deepEqual(missing.routes, ['/closing-soon'], 'a route missing from the sitemap buys no headroom');
  assert.match(missing.problems.join(), /missing \/new/);
  const stale = sitemapTimeProblems({manifest: {routes: [manifest.routes[0]]}, sitemapPaths: ['/closing-soon', '/new']});
  assert.match(stale.problems.join(), /the build is stale/);
  assert.deepEqual(stale.routes, ['/closing-soon'], 'and a route the build did not register buys none either');
  const unargued = sitemapTimeProblems({
    manifest: {routes: manifest.routes.map((route) => ({...route, reason: 'because'}))},
    sitemapPaths: ['/closing-soon', '/new'],
  });
  assert.match(unargued.problems.join(), /no dated sitemap reason/);
  for (const route of ROUTES) assert.ok(route.reason.length >= 40 && /^\d{4}-\d{2}-\d{2}$/.test(route.since));

  // And the gate uses it: validate-build reads the manifest the plugin wrote,
  // reports its problems, and raises the ceiling by exactly these routes —
  // the line scripts/test-explore.mjs pins for /explore.
  const validator = fs.readFileSync(new URL('./validate-build.mjs', import.meta.url), 'utf8');
  assert.match(validator, /timePages\.sitemapTimeProblems\(/);
  assert.match(validator, /path\.join\(projectRoot, '\.docusaurus', 'time-pages', 'default', timePages\.ROUTES_MANIFEST\)/);
  assert.match(validator, /for \(const problem of timeSitemap\.problems\) errors\.push/);
  assert.match(
    validator,
    // Later plugins' registered routes may follow (opportunity-pages since
    // 2026-10-30), each as its own `<name>Sitemap.routes.length` term, as the
    // explore test allows.
    /const SITEMAP_ROUTE_CEILING =\s*SITEMAP_BASE_CEILING \+ exploreSitemap\.exploreRoutes\.length \+ timeSitemap\.routes\.length(?:\s*\+\s*\w+Sitemap\.routes\.length)*;/,
  );
}

// An earlier closing a note names is said on the row (2026-11-11, C1): only
// a closing verb tied to a day before the row's date, never a passed one.
{
  const {earlierClosing} = projection;
  assert.equal(
    earlierClosing('General applications are extended to 20 November 2026. International general applications close 15 November; the scholarship deadline has passed.', '2026-11-20'),
    'International general applications close 15 November.',
  );
  assert.equal(earlierClosing('Registrations opened 20 August 2026 and close 31 December 2026;', '2026-12-31'), null, 'an opening is not a closing');
  assert.equal(earlierClosing('The earlier Round 74 deadline of 15 September 2026 has passed.', '2026-12-15'), null, 'a passed date is history');
  assert.equal(earlierClosing(null, '2026-12-15'), null);
}

// A cohort's date is what its note's sentence about that day says, never
// assumed to be a start (review 2, 2026-11-12: three of four future cohort
// dates printed "Starts" were the last day to apply or a cohort's last day).
{
  const {cohortDateMeans} = projection;
  const cases = [
    ['Applications for the Summer 2027 bootcamp opened 5 October 2026 and run to 4 December 2026, with video interviews in January 2027; the bootcamp runs 24 May to 20 August 2027.', '2026-12-04', 'apply-by'],
    ['Application Timeline still lists the next open Hong Kong Programme intake as February 2027 with online application deadline 1 December 2026 (vetting January 2027).', '2026-12-01', 'apply-by'],
    ['The active fourth cohort is scheduled for 8–29 November 2026; recheck after its final session.', '2026-11-29', 'ends'],
    ['The autumn-winter 2026 cohort starts 27 September 2026 and runs 14 weeks.', '2026-09-27', 'starts'],
    ['The instructor-led Spanish run (2026_T1_ESP) starts at 00:00 UTC on 12 October 2026 and ends 20 November 2026.', '2026-10-12', 'starts'],
    ['The next listed, the AI Collusion Research Sprint, runs 23–25 October 2026 online.', '2026-10-23', 'starts'],
    ['Programming Basics with Python (November 2026 cohort) enrolment is free and open through 29 October 2026; the cohort starts 2 November 2026.', '2026-10-29', 'apply-by'],
    ['The homepage lists the next selection intensives as 9 November in Samarkand.', '2026-11-09', null],
    [null, '2026-11-09', null],
  ];
  for (const [note, date, means] of cases) {
    assert.equal(cohortDateMeans(note, date), means, `${date}: ${note}`);
  }
}

console.log(
  'Hub time tests passed: the shared day rules, every dated window and the 30 days of additions projected without a clock, deterministic calendar files, and the sitemap rule for /closing-soon and /new.',
);
