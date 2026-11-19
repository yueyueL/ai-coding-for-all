// Negative controls for the landscape auditors.
//
// A check that has never been seen to fail is not a check. This injects one
// defect at a time into a THROWAWAY COPY of the tree and asserts the auditor
// reports it, then asserts the unmodified tree reports none of them — so the
// audit is proven both able to fire and quiet when it should be.
//
// It never writes to the real data/landscape.json: everything happens in a
// temp directory that is removed on exit.
//
//   node scripts/test-audit-controls.mjs
//
// Two auditors are covered: audit-landscape-inventory.mjs (the ten injected
// defect kinds below) and audit-stale-deadlines.mjs, whose newest rule caught
// a real shipped bug on 2026-08-29 — a scholarship window described in the
// past tense while it was open with three days left.
//
// This test earned its place. The first audit run produced 146 findings, of
// which 4 classes were false positives (a complete sentence read as truncated,
// "no powerful computer needed" read as marketing, a closure sentence about a
// different product, and open-source co-occurring with "model"). Removing
// those cost 3 real checks' worth of trust in the tool. The controls below are
// what keep the remaining checks honest.

import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const projectRoot = process.cwd();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-controls-'));

function cleanup() {
  fs.rmSync(tmp, {recursive: true, force: true});
}
process.on('exit', cleanup);

// Copy only what the auditor reads. `plugins` is in the list because the
// relationship-health library the stale-deadline auditor reads docs front
// matter through imports the build's own modules from there: without it the
// auditor crashes in this tree and every negative control "fires".
// `src` joins the list for validate-content.mjs, which reads
// src/data/languageLabels.json at import time: without it the script throws
// before it reads a single table and every control "passes".
for (const dir of ['data', 'docs', 'blog', 'scripts', 'plugins', 'src']) {
  const from = path.join(projectRoot, dir);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(tmp, dir), {recursive: true});
}

const dataFile = path.join(tmp, 'data', 'landscape.json');
const pristine = fs.readFileSync(dataFile, 'utf8');

function anyMapOnly(data) {
  for (const c of data.categories) {
    for (const s of c.subcategories) {
      for (const i of s.items) if (i.kind === 'map-only') return i;
    }
  }
  throw new Error('fixture has no map-only entry to mutate');
}

function mapOnlyRows(data) {
  return data.categories
    .flatMap((category) => category.subcategories)
    .flatMap((subcategory) => subcategory.items)
    .filter((item) => item.kind === 'map-only' && item.homepage);
}

function twoIndependentMapOnly(data) {
  const rows = mapOnlyRows(data).filter(
    (item) => item.sharesDomainWith === undefined,
  );
  for (const left of rows) {
    const right = rows.find(
      (candidate) =>
        candidate !== left && candidate.homepage !== left.homepage,
    );
    if (right) return [left, right];
  }
  throw new Error('fixture has no independent map-only pair to mutate');
}

function mapOnlyById(data, id) {
  const row = mapOnlyRows(data).find((item) => item.id === id);
  if (!row) throw new Error(`fixture has no map-only row '${id}'`);
  return row;
}

const CASES = [
  ['duplicate-id', (d) => {
    const items = d.categories[0].subcategories[0].items;
    items.push({...anyMapOnly(d)});
  }],
  ['duplicate-url', (d) => {
    const [left, right] = twoIndependentMapOnly(d);
    right.homepage = left.homepage;
  }],
  ['tracking-params', (d) => { const m = anyMapOnly(d); m.homepage += '?utm_source=hub'; }],
  ['no-url', (d) => { delete anyMapOnly(d).homepage; }],
  ['no-check-date', (d) => { delete anyMapOnly(d).costEvidence; }],
  ['bad-date', (d) => { anyMapOnly(d).costEvidence.checked = '07/2026'; }],
  ['unsupported-reviewed', (d) => { anyMapOnly(d).status = 'reviewed'; }],
  ['summary-unterminated', (d) => { anyMapOnly(d).summary = 'A tool that does things and'; }],
  ['marketing-language', (d) => { anyMapOnly(d).summary = 'A blazing fast, best-in-class editor.'; }],
  ['model-openness-overclaim', (d) => { anyMapOnly(d).summary = 'Ships an open source model for coding.'; }],
];

function runAudit() {
  const out = execFileSync('node', [path.join(tmp, 'scripts', 'audit-landscape-inventory.mjs'), '--json'],
    {encoding: 'utf8', cwd: tmp});
  return JSON.parse(out);
}

let dead = [];
for (const [kind, mutate] of CASES) {
  const data = JSON.parse(pristine);
  mutate(data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const fired = (runAudit().byKind[kind] ?? 0) > 0;
  console.log(`  ${fired ? 'PASS' : 'FAIL'}  ${kind}${fired ? '' : '  ← check is dead, it cannot detect its own defect'}`);
  if (!fired) dead.push(kind);
}

fs.writeFileSync(dataFile, pristine);
const clean = runAudit();
const leaked = CASES.map(([k]) => k).filter((k) => (clean.byKind[k] ?? 0) > 0);

const hashRoute = JSON.parse(pristine);
const [hashParent, hashChild] = twoIndependentMapOnly(hashRoute);
hashParent.homepage = 'https://example.invalid/catalog';
hashChild.homepage = 'https://example.invalid/catalog#apply';
fs.writeFileSync(dataFile, JSON.stringify(hashRoute, null, 2));
const hashRouteResult = runAudit();
const arbitraryHashCaught = (hashRouteResult.byKind['duplicate-url'] ?? 0) > 0;

const approvedHashRoutesClean = (clean.byKind['duplicate-url'] ?? 0) === 0;

const bogusApprovedRoutesCaught = [
  [
    'dynamous-ai-native-engineering-workshop',
    'https://dynamous.ai/#/definitely-not-a-real-route',
  ],
  [
    'ai-engineer-2027-partner-event-organizers',
    'https://www.ai.engineer/#definitely-not-a-real-route',
  ],
].every(([id, homepage]) => {
  const data = JSON.parse(pristine);
  mapOnlyById(data, id).homepage = homepage;
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  return (runAudit().byKind['duplicate-url'] ?? 0) > 0;
});

// --- The stale-deadline auditor, proven the same way. --------------------
//
// Two of these are POSITIVE controls (the defect must be reported) and two are
// NEGATIVE (correct writing that an over-eager rule would flag). The negatives
// matter as much: the first draft of this rule flagged 36 sentences, of which
// 34 were ordinary correct English about finished things.
function runDeadlines() {
  try {
    execFileSync('node', [path.join(tmp, 'scripts', 'audit-stale-deadlines.mjs')], {
      encoding: 'utf8',
      cwd: tmp,
      stdio: 'pipe',
    });
    return 0;
  } catch (error) {
    return error.status ?? 1;
  }
}

function liveRowWithFact(data) {
  const live = new Set(['open', 'closing', 'deadline', 'cohort']);
  const row = mapOnlyRows(data).find(
    (item) => live.has(item.lifecycle) && Array.isArray(item.facts) && item.facts.length > 0,
  );
  if (!row) throw new Error('fixture has no live entry carrying a fact');
  return row;
}

/** UTC, to match the auditor's own clock. */
function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

// Year 2099 so these never depend on the day the suite runs.
const DEADLINE_CASES = [
  ['window-not-closed-in-a-fact', true, (d) => {
    liveRowWithFact(d).facts[0].value = 'Applications ran 18 August to 1 September 2099.';
  }],
  ['window-not-closed-in-a-lifecycle-note', true, (d) => {
    liveRowWithFact(d).lifecycleNote = 'The round ran 18 August to 1 September 2099.';
  }],
  ['date-already-gone', true, (d) => {
    liveRowWithFact(d).facts[0].value = 'Apply by 1 March 2020 to be considered.';
  }],
  ['a-finished-round-in-the-past-tense', false, (d) => {
    liveRowWithFact(d).facts[0].value = 'The 2020 round ran until 1 March 2020.';
  }],
  ['an-open-window-in-the-present-tense', false, (d) => {
    liveRowWithFact(d).facts[0].value = 'Applications run 18 August to 1 September 2099.';
  }],
  // The card's own machine-readable date. Nothing read this field until
  // 2026-08-29, when three entries were live with a date already gone.
  ['lifecycle-date-already-passed', true, (d) => {
    const row = mapOnlyRows(d).find((item) => item.lifecycle === 'deadline');
    if (!row) throw new Error('fixture has no deadline row');
    row.lifecycleDate = '2020-01-01';
  }],
  // ...and the rule must stay off "cohort", where the date can be a START
  // date. Flagging that would cost the precision that makes this worth running.
  ['a-cohort-that-already-started', false, (d) => {
    const row = mapOnlyRows(d).find((item) => item.lifecycle === 'cohort');
    if (!row) throw new Error('fixture has no cohort row');
    row.lifecycleDate = '2020-01-01';
  }],
  // Anywhere on Earth is UTC-12, so a window dated yesterday is still open for
  // up to another twelve hours. The gate learnt that from djangonaut-space,
  // which it called stale on 2026-09-07 while the programme's own page was
  // still showing an Apply button.
  //
  // These three fix the SHAPE of that grace, because a one-day margin is
  // exactly the kind of concession that quietly becomes a general one:
  //   - yesterday + says AoE          -> must stay quiet
  //   - yesterday + does NOT say AoE  -> must still fire (the grace is scoped)
  //   - long gone + says AoE          -> must still fire (it is a day, not a pass)
  ['an-aoe-window-that-closed-yesterday', false, (d) => {
    const row = mapOnlyRows(d).find((item) => item.lifecycle === 'deadline');
    if (!row) throw new Error('fixture has no deadline row');
    row.lifecycleDate = isoDaysAgo(1);
    row.lifecycleNote = 'Applications close Anywhere on Earth.';
  }],
  ['a-plain-window-that-closed-yesterday', true, (d) => {
    const row = mapOnlyRows(d).find((item) => item.lifecycle === 'deadline');
    if (!row) throw new Error('fixture has no deadline row');
    row.lifecycleDate = isoDaysAgo(1);
    row.lifecycleNote = 'Applications close at the end of the day.';
  }],
  // ...and the SIZE of the grace, not only its scope. The three controls above
  // pin who gets the extra day; without this one the day could be widened to a
  // week, or years, and every one of them would stay green.
  ['an-aoe-window-that-closed-two-days-ago', true, (d) => {
    const row = mapOnlyRows(d).find((item) => item.lifecycle === 'deadline');
    if (!row) throw new Error('fixture has no deadline row');
    row.lifecycleDate = isoDaysAgo(2);
    row.lifecycleNote = 'Applications close Anywhere on Earth.';
  }],
  ['an-aoe-window-long-gone', true, (d) => {
    const row = mapOnlyRows(d).find((item) => item.lifecycle === 'deadline');
    if (!row) throw new Error('fixture has no deadline row');
    row.lifecycleDate = '2020-01-01';
    row.lifecycleNote = 'Applications closed Anywhere on Earth.';
  }],
];

const deadlineFailures = [];
console.log('');
for (const [name, shouldFire, mutate] of DEADLINE_CASES) {
  const data = JSON.parse(pristine);
  mutate(data);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
  const fired = runDeadlines() !== 0;
  const ok = fired === shouldFire;
  if (!ok) deadlineFailures.push(name);
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  deadlines: ${name}${
      ok ? '' : shouldFire ? '  ← defect not reported' : '  ← false positive on correct writing'
    }`,
  );
}
fs.writeFileSync(dataFile, pristine);
const deadlinesCleanOnPristine = runDeadlines() === 0;
console.log(
  `  ${deadlinesCleanOnPristine ? 'PASS' : 'FAIL'}  deadlines: silent on the unmodified tree`,
);

// The hub half of the same auditor, proven the same way. Every case above
// mutates data/landscape.json, where a hub row carries permalink, links and
// topics and no prose at all — so an implementation that read docs front
// matter and did nothing with it would look exactly like a passing suite.
// These three mutate a docs page instead: one defect, one piece of correct
// writing about a finished round, and one `check` page whose own prose says a
// window has opened, which PRINTS and must not fail the gate.
function liveAccessPage() {
  const walk = (dir) =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return /\.mdx?$/.test(entry.name) ? [full] : [];
    });
  for (const file of walk(path.join(tmp, 'docs')).sort()) {
    const text = fs.readFileSync(file, 'utf8');
    const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!front) continue;
    if (!/^access_status:\s*(open|cohort|deadline|closing)\s*$/m.test(front[1])) continue;
    if (!/^access:\s*".*"\s*$/m.test(front[1])) continue;
    return {file, text};
  }
  throw new Error('fixture has no docs page with a live access_status and access prose');
}

function runDeadlinesOn({access, status = null}) {
  const {file, text} = liveAccessPage();
  let mutated = text.replace(/^access:\s*".*"\s*$/m, `access: "${access}"`);
  if (status) mutated = mutated.replace(/^access_status:\s*\S+\s*$/m, `access_status: ${status}`);
  fs.writeFileSync(file, mutated);
  try {
    const result = spawnSync('node', [path.join(tmp, 'scripts', 'audit-stale-deadlines.mjs')], {
      encoding: 'utf8',
      cwd: tmp,
    });
    return {status: result.status ?? 1, out: `${result.stdout ?? ''}${result.stderr ?? ''}`};
  } finally {
    fs.writeFileSync(file, text);
  }
}

const HUB_CASES = [
  ['a-hub-page-inviting-a-reader-to-a-date-gone', true, {access: 'Apply by 1 March 2020 to be considered.'}],
  ['a-hub-page-describing-a-finished-round', false, {access: 'The 2020 round ran until 1 March 2020.'}],
];
for (const [name, shouldFire, shape] of HUB_CASES) {
  const fired = runDeadlinesOn(shape).status !== 0;
  const ok = fired === shouldFire;
  if (!ok) deadlineFailures.push(`hub:${name}`);
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  deadlines: ${name}${
      ok ? '' : shouldFire ? '  ← defect not reported' : '  ← false positive on correct writing'
    }`,
  );
}
{
  const reopened = runDeadlinesOn({
    access: 'Submissions are closed. New calls open 2020-01-05.',
    status: 'check',
  });
  const ok = reopened.status === 0 && reopened.out.includes('says a window opened on 2020-01-05');
  if (!ok) deadlineFailures.push('hub:a-check-page-whose-window-has-reopened');
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  deadlines: a-check-page-whose-window-has-reopened${
      ok ? '' : reopened.status === 0 ? '  ← reopening not printed' : '  ← printed rule failed the gate'
    }`,
  );
}

// The same Anywhere-on-Earth grace, in the OTHER gate that reads deadlines.
// freshness-report.mjs (run weekly by freshness.yml) judged
// every date on the plain UTC floor until 2026-09-19, when it failed the build
// on ICLR 2027's abstract deadline, "Sep 18, 2026 11:59 PM AOE", with nine
// hours of the window left. It reads the shelf SOURCE files, not
// data/landscape.json, so these controls mutate a source shelf in the copy.
const PROSE_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
function proseDaysAgo(days) {
  const [year, month, day] = isoDaysAgo(days).split('-');
  return `${Number(day)} ${PROSE_MONTHS[Number(month) - 1]} ${year}`;
}
const opportunitiesSource = path.join(tmp, 'data', 'landscape-source', 'opportunities');
function freshnessDeadlineRow() {
  for (const file of fs.readdirSync(opportunitiesSource).sort()) {
    if (!file.endsWith('.json')) continue;
    const full = path.join(opportunitiesSource, file);
    const text = fs.readFileSync(full, 'utf8');
    const shelf = JSON.parse(text);
    const index = (shelf.items ?? []).findIndex(
      (item) =>
        item.kind === 'map-only' &&
        item.lifecycle === 'deadline' &&
        (item.facts ?? []).some((fact) => fact.kind === 'deadline'),
    );
    if (index !== -1) return {full, text, shelf, index};
  }
  throw new Error('fixture has no map-only deadline row in the opportunities source');
}
function freshnessReportsPassed({daysAgo, anywhereOnEarth}) {
  const {full, text, shelf, index} = freshnessDeadlineRow();
  const row = shelf.items[index];
  const zone = anywhereOnEarth ? ' Anywhere on Earth' : '';
  const fact = row.facts.find((entry) => entry.kind === 'deadline');
  row.facts = [{...fact, value: `Applications close ${proseDaysAgo(daysAgo)}${zone}.`}];
  row.lifecycleNote = `Applications close at the end of the day${zone}.`;
  if (row.access) row.access.region = 'Open to anyone.';
  fs.writeFileSync(full, JSON.stringify(shelf, null, 2));
  try {
    const output = execFileSync('node', [path.join(tmp, 'scripts', 'freshness-report.mjs')], {
      encoding: 'utf8',
      cwd: tmp,
      stdio: 'pipe',
    });
    return output.includes(`[deadline passed] ${row.name} `);
  } finally {
    fs.writeFileSync(full, text);
  }
}
// --- The "Checked" column in docs tables, proven the same way. ------------
//
// Nine docs pages restate a catalogue row's cost and its check date side by
// side. `npm run check` validated the Cost cell and read none of the 166 date
// cells: a column literally headed "Checked" was the one verification claim on
// the site that no gate read, and 40 of them disagreed with the record. The
// rule added on 2026-09-20 compares the cell with the dates the record
// actually carries, so these two controls pin both directions.
function tableRowWithCheckedCell() {
  for (const rel of [
    'docs/opportunities/educators.md',
    'docs/learn/collections/listening-only.md',
    'docs/learn/collections/under-18-and-signing-up.md',
  ]) {
    const full = path.join(tmp, rel);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, 'utf8');
    for (const line of text.split('\n')) {
      const cells = line.split('|').map((cell) => cell.trim());
      const date = cells.find((cell) => /^\d{4}-\d{2}-\d{2}$/.test(cell));
      if (date && /#landscape-entry-[a-z0-9-]+\)/.test(line)) return {full, text, line, date};
    }
  }
  throw new Error('fixture has no docs table row carrying a landscape id and a checked date');
}
function contentFiresOnCheckedCell(replacement) {
  const {full, text, line, date} = tableRowWithCheckedCell();
  fs.writeFileSync(full, text.replace(line, line.replace(date, replacement(date))));
  try {
    const run = spawnSync('node', [path.join(tmp, 'scripts', 'validate-content.mjs')], {
      encoding: 'utf8',
      cwd: tmp,
      stdio: 'pipe',
    });
    return (run.stdout + run.stderr).includes('says it was checked');
  } finally {
    fs.writeFileSync(full, text);
  }
}
const CHECKED_CELL_CASES = [
  // A date the record has never carried is the defect: it claims a
  // verification that did not happen.
  ['a-checked-cell-the-record-cannot-support', true, () => '2019-01-01'],
  // The date the record does carry must stay silent, or the rule would fire on
  // every correctly maintained row on the site.
  ['the-date-the-record-actually-carries', false, (date) => date],
];
for (const [name, shouldFire, replacement] of CHECKED_CELL_CASES) {
  const ok = contentFiresOnCheckedCell(replacement) === shouldFire;
  if (!ok) deadlineFailures.push(`checked-cell:${name}`);
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  checked column: ${name}${
      ok ? '' : shouldFire ? '  ← an unsupported date passed' : '  ← a correct row was flagged'
    }`,
  );
}

// Who can apply, as `access_audience` front matter on an opportunity page
// (2026-09-24; the list lives in plugins/lib/audience.js). The rule is shared
// with the shelf-row validator; these controls pin validate-content's wiring
// of it — the inline-list read, the page's pillar and its access block —
// both ways round.
function accessPage() {
  const root = path.join(tmp, 'docs', 'opportunities');
  const walk = (dir) =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : /\.md$/.test(entry.name) ? [full] : [];
    });
  for (const full of walk(root).sort()) {
    const text = fs.readFileSync(full, 'utf8');
    if (/^access_region:/m.test(text) && !/^access_audience:/m.test(text)) return {full, text};
  }
  throw new Error('fixture has no opportunity page with an access block to add access_audience to');
}
function contentOnAudience(value, {withoutAccess = false} = {}) {
  const {full, text} = accessPage();
  let mutated = text.replace(/^(access_region:.*)$/m, `$1\naccess_audience: ${value}`);
  if (withoutAccess) mutated = mutated.replace(/^access_region:.*\n/m, '');
  fs.writeFileSync(full, mutated);
  try {
    const run = spawnSync('node', [path.join(tmp, 'scripts', 'validate-content.mjs')], {
      encoding: 'utf8',
      cwd: tmp,
      stdio: 'pipe',
    });
    return run.stdout + run.stderr;
  } finally {
    fs.writeFileSync(full, text);
  }
}
const AUDIENCE_CASES = [
  ['a-value-outside-the-list', '[students, wizards]', {}, /'access_audience' names 'wizards'/],
  ['anyone-beside-another-group', '[anyone, students]', {}, /'access_audience' combines 'anyone'/],
  ['not-an-inline-list', 'students', {}, /'access_audience' must be a single-line inline list/],
  ['audience-without-its-access-block', '[students]', {withoutAccess: true}, /'access_audience' needs the access block/],
  // The legal shape must stay silent.
  ['a-recorded-audience', '[students, educators]', {}, null],
];
for (const [name, value, options, pattern] of AUDIENCE_CASES) {
  const out = contentOnAudience(value, options);
  const ok = pattern ? pattern.test(out) : !/access_audience/.test(out);
  if (!ok) deadlineFailures.push(`access-audience:${name}`);
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  access_audience: ${name}${
      ok ? '' : pattern ? '  ← the defect passed' : '  ← a legal audience was flagged'
    }`,
  );
}

// The optional country exclusions must be wired through real frontmatter
// parsing, not merely validated on standalone map rows.
function contentOnCountryExclusions(value, {included, withoutAccess = false} = {}) {
  const {full, text} = accessPage();
  let mutated = text.replace(/^(access_region:.*)$/m, `$1\naccess_excluded_countries: ${value}`)
    .replace(/^access_countries:.*\n/m, '');
  if (included) mutated = mutated.replace(/^(access_region:.*)$/m, `$1\naccess_countries: ${included}`);
  if (withoutAccess) mutated = mutated.replace(/^access_region:.*\n/m, '');
  fs.writeFileSync(full, mutated);
  try {
    const run = spawnSync('node', [path.join(tmp, 'scripts', 'validate-content.mjs')], {encoding: 'utf8', cwd: tmp, stdio: 'pipe'});
    return run.stdout + run.stderr;
  } finally { fs.writeFileSync(full, text); }
}
for (const [name, value, options, pattern] of [
  ['not-a-list', 'Canada', {}, /access_excluded_countries.*must be a non-empty list/],
  ['empty-list', '[]', {}, /access_excluded_countries.*must be a non-empty list/],
  ['scope-not-country', '[Global]', {}, /access_excluded_countries.*contains scope/],
  ['duplicate-alias', '[United States, USA]', {}, /access_excluded_countries.*repeats country/],
  ['contradictory-alias', '[USA]', {included: '[United States]'}, /access_excluded_countries.*both includes and excludes/],
  ['needs-access-block', '[Cuba]', {withoutAccess: true}, /access metadata is incomplete: missing 'access_region'/],
  ['legal-location-list', '[Cuba, Iran]', {}, null],
]) {
  const out = contentOnCountryExclusions(value, options);
  const ok = pattern ? pattern.test(out) : !/access_excluded_countries|unknown front matter field/.test(out);
  if (!ok) deadlineFailures.push(`access-excluded-countries:${name}`);
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  access_excluded_countries: ${name}`);
}

const FRESHNESS_CASES = [
  ['an-aoe-window-that-closed-yesterday', false, {daysAgo: 1, anywhereOnEarth: true}],
  ['a-plain-window-that-closed-yesterday', true, {daysAgo: 1, anywhereOnEarth: false}],
  ['an-aoe-window-that-closed-two-days-ago', true, {daysAgo: 2, anywhereOnEarth: true}],
];
for (const [name, shouldFire, shape] of FRESHNESS_CASES) {
  const ok = freshnessReportsPassed(shape) === shouldFire;
  if (!ok) deadlineFailures.push(`freshness:${name}`);
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  freshness deadlines: ${name}${
      ok ? '' : shouldFire ? '  ← defect not reported' : '  ← window still open called passed'
    }`,
  );
}

console.log(`\n  ${CASES.length - dead.length}/${CASES.length} checks proven able to fail`);
console.log(`  unmodified tree: ${leaked.length
  ? `LEAKS ${leaked.join(', ')} — false positives`
  : 'reports none of the injected kinds'}`);
console.log(
  `  fragment identity boundary: ${
    arbitraryHashCaught && approvedHashRoutesClean && bogusApprovedRoutesCaught
      ? 'arbitrary anchors collapse; only exact reviewed application/SPA routes remain distinct'
      : 'FAIL — fragment exception is too broad or approved routes collapsed'
  }`,
);

if (
  dead.length ||
  leaked.length ||
  deadlineFailures.length ||
  !deadlinesCleanOnPristine ||
  !arbitraryHashCaught ||
  !approvedHashRoutesClean ||
  !bogusApprovedRoutesCaught
) {
  console.error('\naudit control test FAILED');
  process.exit(1);
}
console.log('\naudit controls pass');
