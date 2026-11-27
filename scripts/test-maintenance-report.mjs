// `hub report`: the daily status, deterministic for the same inputs.
//
//   - time-sensitive tasks (deadline-passed, closing-soon, date-passed) come
//     first, in the worklist's order; then open tasks by area and kind, with
//     what the pending and set-aside files kept out (said only for a file
//     that was given);
//   - open proposals list number, URL and task keys, read with the --pending
//     rule (last marker; forks ignored); closed ones are counted;
//   - set-aside entries are the active ones, marked when their task is gone;
//   - the live site: build-info.json's sha against origin/main, and "could
//     not read" for every failure (HTTP error, network error, not JSON, no
//     sha, no origin/main) — never an empty value;
//   - text from a pull request or a note cannot add HTML, a mention or a
//     closing keyword.
//
// The worklist, the fetch and origin/main are inputs, so most of this runs
// on fixtures; one run of the command over the real catalogue checks the
// wiring (with the fetch fixture of scripts/hub.mjs). About 15 seconds.
//
//   node scripts/test-maintenance-report.mjs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildReport, renderReport, siteStatus} from './lib/maintenance-report.mjs';

const root = path.join(import.meta.dirname, '..');
const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hub-report-')));
let passed = 0;
const check = async (name, fn) => {
  const started = Date.now();
  await fn();
  if (process.env.HUB_TEST_TIMING) console.log(`  ${Date.now() - started} ms  ${name}`);
  passed += 1;
};
const marker = (tasks) => `Body.\n<!-- hub-change-request ${JSON.stringify({id: 'x', tasks, ids: [], homepages: []})} -->`;
const MAIN = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const respond = (body, status = 200) => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), {status});

// A worklist result as worklist() returns it (area "all", today pinned).
const task = (key, area, priority, question, extra = {}) => ({key, area, kind: key.split(':')[0], priority, question, focus: false, ...extra});
const list = {
  today: '2026-11-12',
  total: 7,
  skipped: 2,
  setAside: [{key: 'stale-evidence:blocked-row', reason: 'page-blocked', on: '2026-11-10', until: '2026-11-23'}],
  tasks: [
    task('deadline-passed:old-fund', 'verify', 1, 'Old Fund: the window we list closed 2026-11-10.'),
    task('date-passed:a-cohort', 'verify', 1, 'A Cohort: its cohort date 2026-11-11 has passed.'),
    task('closing-soon:soon-prize', 'verify', 1, 'Soon Prize closes 2026-11-20.'),
    task('stale-evidence:central-tool', 'verify', 2, 'Central Tool: evidence last read 2026-07-01.', {focus: true}),
    task('stale-evidence:other-row', 'verify', 3, 'Other Row: evidence last read 2026-07-02.'),
    task('about-missing:a-course', 'connect', 2, 'A course links a tool.'),
    task('learning-gap:a-tool', 'discover', 3, 'No course is about A Tool.', {focus: true}),
  ],
};
const pending = {file: 'open-prs.json', entries: [
  {number: 41, url: 'https://github.com/example/hub/pull/41', state: 'OPEN', isCrossRepository: false, body: `${marker(['stale-evidence:planted'])}\n${marker(['deadline-passed:proposed-row'])}`},
  {number: 40, url: 'https://github.com/example/hub/pull/40', state: 'MERGED', isCrossRepository: false, body: marker(['closing-soon:merged-row'])},
  {number: 42, url: 'https://github.com/example/hub/pull/42', state: 'OPEN', isCrossRepository: true, body: marker(['deadline-passed:fork-row'])},
  {number: 43, url: 'https://github.com/example/hub/pull/43', isCrossRepository: false, body: 'A hand-saved open pull request with no marker.'},
]};
const setAside = {file: 'maintenance/.set-aside.json', entries: [
  {key: 'stale-evidence:blocked-row', reason: 'page-blocked', on: '2026-11-10', days: 14, note: 'The pricing page answered 403. <img src=x onerror=alert(1)> @someone fixes #12'},
  {key: 'stale-evidence:settled-row', reason: 'no-clear-answer', on: '2026-11-11', days: 14},
  {key: 'stale-evidence:over-row', reason: 'other', on: '2026-10-01', days: 14},
  {key: 'stale-evidence:future-row', reason: 'other', on: '2026-12-01', days: 14},
]};

await check('the report puts time-sensitive tasks first, then counts by area and kind with what each file kept out', async () => {
  const report = await buildReport({list, focusFile: 'maintenance/focus.json', pending, setAside});
  assert.deepEqual(report.timeSensitive.map((entry) => entry.key), ['deadline-passed:old-fund', 'date-passed:a-cohort', 'closing-soon:soon-prize']);
  assert.deepEqual(report.worklist.areas, {
    verify: {total: 5, kinds: {'stale-evidence': 2, 'closing-soon': 1, 'date-passed': 1, 'deadline-passed': 1}},
    connect: {total: 1, kinds: {'about-missing': 1}},
    discover: {total: 1, kinds: {'learning-gap': 1}},
  });
  assert.equal(report.worklist.focus, 2);
  const text = renderReport(report);
  assert.ok(text.startsWith('# Maintenance status, 2026-11-12\n\n7 open tasks; 2 already proposed in a pull request; 1 set aside. 2 of the open tasks are in focus (maintenance/focus.json).\n\n## Time-sensitive (3)\n\n- `deadline-passed:old-fund`: Old Fund'), text);
  const sections = [...text.matchAll(/^## (.+?)(?: \(|$)/gm)].map((match) => match[1]);
  assert.deepEqual(sections, ['Time-sensitive', 'Open tasks by area and kind', 'Open proposals', 'Set aside'], 'no live-site section without --site');
  assert.match(text, /\| verify \| stale-evidence \| 2 \|\n\| verify \| closing-soon \| 1 \|/);
  assert.match(text, /\| discover \| \*\*all\*\* \| \*\*1\*\* \|/);
});

await check('open proposals carry number, URL and task keys by the --pending rule; set-aside lists the active entries', async () => {
  const report = await buildReport({list, pending, setAside});
  assert.deepEqual(report.proposals.open.map((entry) => [entry.number, entry.tasks]), [[41, ['deadline-passed:proposed-row']], [43, []]], 'the last marker counts; a fork is ignored; an entry with no state is open');
  assert.equal(report.proposals.closed, 1);
  assert.deepEqual(report.setAside.entries.map((entry) => [entry.key, entry.until, entry.inWorklist]), [
    ['stale-evidence:blocked-row', '2026-11-23', true],
    ['stale-evidence:settled-row', '2026-11-24', false],
  ], 'over and future-dated entries are not listed');
  const text = renderReport(report);
  assert.match(text, /^- #41 <https:\/\/github\.com\/example\/hub\/pull\/41>: `deadline-passed:proposed-row`$/m);
  assert.match(text, /^- #43 <https:\/\/github\.com\/example\/hub\/pull\/43>: no task named$/m);
  assert.match(text, /^1 recently closed or merged pull request also keeps its tasks out of the worklist\.$/m);
  assert.match(text, /^- `stale-evidence:settled-row`: no-clear-answer, until 2026-11-24 \(no longer in the worklist\)$/m);
  const blocked = text.split('\n').find((line) => line.includes('blocked-row'));
  assert.ok(!blocked.includes('<img') && !/(^|[^\w])@someone/.test(blocked) && !/fixes #12/.test(blocked), `a note cannot add HTML, a mention or a closing keyword: ${blocked}`);
});

await check('without a pending or set-aside file the report claims nothing about them', async () => {
  const text = renderReport(await buildReport({list}));
  assert.match(text, /^7 open tasks\.$/m, 'no "0 already proposed" for a check that never ran');
  assert.doesNotMatch(text, /## Open proposals|## Set aside|## Live site/);
});

await check('the live site: the same sha as origin/main, another sha, or "could not read" for every failure', async () => {
  const url = 'https://example.invalid/build-info.json';
  const same = await siteStatus(url, {fetchImpl: respond({sha: MAIN, shortSha: 'aaaaaaa'}), mainSha: MAIN});
  assert.equal(same.serving, 'main');
  assert.equal(same.text, `the live site serves origin/main (${MAIN.slice(0, 12)})`);
  const behind = await siteStatus(url, {fetchImpl: respond({sha: OTHER}), mainSha: MAIN});
  assert.equal(behind.serving, 'other');
  assert.match(behind.text, /serves bbbbbbbbbbbb, not origin\/main \(aaaaaaaaaaaa, as last fetched\)/);
  const failures = [
    [respond('not found', 404), /^could not read https:\/\/example\.invalid\/build-info\.json \(HTTP 404\)$/],
    [async () => { throw new TypeError('fetch failed'); }, /^could not read .* \(fetch failed\)$/],
    [async () => { throw Object.assign(new Error('The operation timed out.'), {name: 'TimeoutError'}); }, /^could not read .* \(timed out\)$/],
    [respond('<html>Site not found</html>'), /^could not read .* \(it is not JSON\)$/],
    [respond({sha: 'unknown', shortSha: 'unknown'}), /^could not read .* \(it names no commit \(sha\)\)$/],
    [respond({sha: ''}), /^could not read .*names no commit/],
  ];
  for (const [fetchImpl, pattern] of failures) {
    const status = await siteStatus(url, {fetchImpl, mainSha: MAIN});
    assert.equal(status.serving, null);
    assert.equal(status.sha, null);
    assert.match(status.text, pattern);
  }
  const noMain = await siteStatus(url, {fetchImpl: respond({sha: MAIN}), mainSha: null});
  assert.equal(noMain.serving, null);
  assert.match(noMain.text, /could not read origin\/main/);
  const text = renderReport(await buildReport({list, site: url, fetchImpl: respond('', 500), mainSha: MAIN}));
  assert.match(text, /^## Live site\n\n- could not read https:\/\/example\.invalid\/build-info\.json \(HTTP 500\)\.$/m);
});

await check('the same inputs give the same report, byte for byte', async () => {
  const inputs = () => ({list: structuredClone(list), focusFile: 'maintenance/focus.json', pending: structuredClone(pending), setAside: structuredClone(setAside), site: 'https://example.invalid/build-info.json', fetchImpl: respond({sha: MAIN}), mainSha: MAIN});
  const first = renderReport(await buildReport(inputs()));
  const shuffled = inputs();
  shuffled.pending.entries.reverse();
  shuffled.setAside.entries.reverse();
  assert.equal(renderReport(await buildReport(shuffled)), first, 'file order does not matter');
  assert.equal(renderReport(await buildReport(inputs())), first);
});

await check('hub report over the real catalogue: the files, the fetch fixture and --json', async () => {
  const prs = path.join(scratch, 'prs.json');
  const aside = path.join(scratch, 'aside.json');
  const pages = path.join(scratch, 'pages.json');
  fs.writeFileSync(prs, JSON.stringify(pending.entries));
  fs.writeFileSync(aside, JSON.stringify({version: 1, entries: setAside.entries}));
  fs.writeFileSync(pages, JSON.stringify({}));
  const run = (extra = []) => spawnSync(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), 'report', '--pending', prs, '--set-aside', aside, '--site', 'https://example.invalid/build-info.json', '--today', '2026-11-12', ...extra], {cwd: root, encoding: 'utf8', env: {...process.env, HUB_FETCH_FIXTURE: pages}, maxBuffer: 64 * 1024 * 1024});
  const result = run(['--json']);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.today, '2026-11-12');
  assert.ok(report.worklist.total > 0 && Object.keys(report.worklist.areas).includes('verify'));
  assert.ok(report.timeSensitive.every((entry) => ['deadline-passed', 'closing-soon', 'date-passed'].includes(entry.kind)));
  assert.equal(report.site.serving, null);
  assert.match(report.site.text, /^could not read https:\/\/example\.invalid\/build-info\.json \(HTTP 404\)$/, 'a page the fixture does not have answers 404');
  assert.equal(report.worklist.focusFile, 'maintenance/focus.json');
  const markdown = run();
  assert.equal(markdown.status, 0, markdown.stderr);
  assert.match(markdown.stdout, /^# Maintenance status, 2026-11-12\n/);
  assert.match(markdown.stdout, /^## Live site\n\n- could not read /m);
  assert.equal(spawnSync(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), 'report', '--site', 'file:///etc/passwd'], {cwd: root, encoding: 'utf8'}).status, 2, '--site takes an http(s) URL only');
});

fs.rmSync(scratch, {recursive: true, force: true});
console.log(`Maintenance report tests passed (${passed}): time-sensitive first, counts by area and kind, proposals and set-aside entries, live site or "could not read", inert text, deterministic output, the command over the real catalogue.`);
