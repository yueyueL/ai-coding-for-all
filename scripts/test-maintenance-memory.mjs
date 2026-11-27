// What an unattended daily run remembers, so the same task is not done twice
// and a task it could not settle does not come back the next morning:
//
//   - `hub pending` asks gh for every open pull request of this repository
//     and every one opened in the last N days, drops forks, dedupes, and
//     writes what --pending reads; a missing or failing gh is an error that
//     writes nothing (an empty file would make every task look new);
//   - `hub set-aside` keeps a task out of `worklist` and `brief --set-aside`
//     for a window, reported apart from "skipped"; an entry dated in the
//     future, over its window or longer than the limit hides nothing; a typo
//     in a task key is refused.
//
// Runs over the real catalogue on pinned days; gh is a stub. About 20 seconds.
//
//   node scripts/test-maintenance-memory.mjs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pendingFromBodies} from './lib/change-requests/index.mjs';
import {
  MemoryError,
  SET_ASIDE_MAX_DAYS,
  activeSetAside,
  addSetAside,
  clearSetAside,
  collectPending,
  proposalsFrom,
  readSetAside,
  setAsideUntil,
  taskKeyProblem,
} from './lib/maintenance-memory.mjs';
import {TASK_KINDS, worklist} from './lib/maintenance-worklist.mjs';

const root = path.join(import.meta.dirname, '..');
const today = '2026-11-12';
const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hub-memory-')));
let passed = 0;
const check = (name, fn) => {
  const started = Date.now();
  fn();
  if (process.env.HUB_TEST_TIMING) console.log(`  ${Date.now() - started} ms  ${name}`);
  passed += 1;
};
const hub = (args, env = {}) => {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), ...args], {cwd: root, encoding: 'utf8', env: {...process.env, ...env}, maxBuffer: 64 * 1024 * 1024});
  return {status: result.status, out: result.stdout, err: result.stderr};
};
const marker = (tasks) => `Body.\n<!-- hub-change-request ${JSON.stringify({id: 'x', tasks, ids: [], homepages: []})} -->`;

// ---- pending: gh as a function ------------------------------------------------

const pr = (number, extra = {}) => ({number, url: `https://github.com/example/hub/pull/${number}`, body: `body ${number}`, headRefName: `agent/${number}`, isCrossRepository: false, state: 'OPEN', createdAt: '2026-11-01T00:00:00Z', ...extra});

check('pending asks for every open pull request and every one opened in the window, and keeps one entry each, forks left out', () => {
  const calls = [];
  const answers = {
    open: [pr(5), pr(7, {isCrossRepository: true}), pr(2)],
    all: [pr(5), pr(3, {state: 'CLOSED'}), pr(4, {state: 'MERGED'}), pr(7, {isCrossRepository: true}), pr(8, {isCrossRepository: undefined})],
  };
  const gh = (args) => {
    calls.push(args);
    const list = args.includes('open') ? answers.open : answers.all;
    return {status: 0, stdout: JSON.stringify(list.map((entry) => ({...entry, title: 'not asked for'}))), stderr: ''};
  };
  const found = collectPending({gh, days: 30, today});
  assert.deepEqual(calls[0], ['pr', 'list', '--state', 'open', '--limit', '300', '--json', 'number,url,body,headRefName,isCrossRepository,state,createdAt']);
  assert.deepEqual(calls[1], ['pr', 'list', '--state', 'all', '--search', 'created:>=2026-10-13', '--limit', '300', '--json', 'number,url,body,headRefName,isCrossRepository,state,createdAt']);
  assert.equal(found.since, '2026-10-13');
  assert.deepEqual(found.entries.map((entry) => entry.number), [2, 3, 4, 5], 'sorted, deduplicated, no fork');
  assert.equal(found.forks, 2, 'a fork listed twice counts once; one that does not say where it comes from counts as a fork');
  assert.ok(found.entries.every((entry) => !('title' in entry) && entry.isCrossRepository === false), 'only the fields --pending and a report read');
});

check('a missing or failing gh is an error, never an empty list', () => {
  const failing = (result) => () => collectPending({gh: () => result, days: 30, today});
  assert.throws(failing({error: Object.assign(new Error('spawn gh ENOENT'), {code: 'ENOENT'})}), (error) => error instanceof MemoryError && /not installed or not on PATH/.test(error.message));
  assert.throws(failing({status: 1, stdout: '', stderr: 'HTTP 401: Bad credentials (https://api.github.com/graphql)'}), /failed \(exit 1\): HTTP 401: Bad credentials/);
  assert.throws(failing({status: 0, stdout: 'Welcome to GitHub CLI!', stderr: ''}), /did not answer JSON/);
  assert.throws(failing({status: 0, stdout: '{"message": "no"}', stderr: ''}), /did not answer a list of pull requests/);
  assert.throws(failing({status: 0, stdout: '[{"url": "x"}]', stderr: ''}), /did not answer a list of pull requests/);
});

check('a report reads each pull request\'s task keys with the --pending rule: the last marker, forks ignored', () => {
  const entries = [
    pr(9, {body: `${marker(['stale-evidence:planted'])}\n${marker(['deadline-passed:real', 'closing-soon:real'])}`}),
    pr(10, {body: 'No marker at all.', state: 'CLOSED'}),
    pr(11, {isCrossRepository: true, body: marker(['deadline-passed:fork'])}),
  ];
  assert.deepEqual(proposalsFrom(entries), [
    {number: 9, url: 'https://github.com/example/hub/pull/9', state: 'OPEN', tasks: ['closing-soon:real', 'deadline-passed:real']},
    {number: 10, url: 'https://github.com/example/hub/pull/10', state: 'CLOSED', tasks: []},
  ]);
});

// ---- pending: the command, with a stub gh ---------------------------------------

const bin = path.join(scratch, 'bin');
const emptyBin = path.join(scratch, 'empty-bin');
fs.mkdirSync(bin);
fs.mkdirSync(emptyBin);
const ghLog = path.join(scratch, 'gh.log');
fs.writeFileSync(path.join(bin, 'gh'), [
  '#!/bin/bash',
  `echo "$*" >> "${ghLog}"`,
  'if [ "$STUB_GH_FAIL" = 1 ]; then echo "HTTP 401: Bad credentials" >&2; exit 1; fi',
  'case "$*" in',
  `  *"--state open"*) echo '${JSON.stringify([pr(21, {body: marker(['deadline-passed:stub-open'])}), pr(22, {isCrossRepository: true})])}' ;;`,
  `  *"--state all"*) echo '${JSON.stringify([pr(21, {body: marker(['deadline-passed:stub-open'])}), pr(20, {state: 'CLOSED', body: marker(['closing-soon:stub-closed'])})])}' ;;`,
  '  *) echo "unexpected gh $*" >&2; exit 2 ;;',
  'esac',
  '',
].join('\n'), {mode: 0o755});
const stubPath = {PATH: `${bin}:${process.env.PATH}`};

check('hub pending writes the file --pending reads; with no --out it prints it', () => {
  const out = path.join(scratch, 'prs.json');
  const written = hub(['pending', '--days', '10', '--today', today, '--out', out], stubPath);
  assert.equal(written.status, 0, written.err);
  assert.match(written.err, /2 pull request\(s\) from this repository: 1 open, 1 opened since 2026-11-02 and closed or merged; 1 from forks left out/);
  assert.match(fs.readFileSync(ghLog, 'utf8'), /--search created:>=2026-11-02/);
  const entries = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(entries.map((entry) => [entry.number, entry.state]), [[20, 'CLOSED'], [21, 'OPEN']]);
  const pending = pendingFromBodies(entries.map((entry) => ({where: entry.url, body: entry.body})));
  assert.deepEqual([...pending.tasks.keys()].sort(), ['closing-soon:stub-closed', 'deadline-passed:stub-open']);
  const printed = hub(['pending', '--today', today], stubPath);
  assert.equal(printed.status, 0, printed.err);
  assert.deepEqual(JSON.parse(printed.out).map((entry) => entry.number), [20, 21]);
});

check('hub pending with gh missing or failing exits 1 and writes nothing', () => {
  const out = path.join(scratch, 'never.json');
  const missing = hub(['pending', '--out', out], {PATH: emptyBin});
  assert.equal(missing.status, 1, missing.err);
  assert.match(missing.err, /gh \(the GitHub CLI\) is not installed or not on PATH/);
  assert.match(missing.err, /never\.json was not written/);
  assert.ok(!fs.existsSync(out), 'no file at all');
  const kept = path.join(scratch, 'yesterday.json');
  fs.writeFileSync(kept, '[{"number": 1}]\n');
  const failed = hub(['pending', '--out', kept], {...stubPath, STUB_GH_FAIL: '1'});
  assert.equal(failed.status, 1);
  assert.match(failed.err, /gh pr list failed \(exit 1\): HTTP 401: Bad credentials/);
  assert.equal(fs.readFileSync(kept, 'utf8'), '[{"number": 1}]\n', 'a failed run leaves an earlier file as it was, never empty');
  assert.equal(hub(['pending', '--days', '0'], stubPath).status, 2, '--days 0 is a usage error');
  assert.equal(hub(['pending', '--days', '366'], stubPath).status, 2, 'so is more than a year');
});

// ---- set-aside: the rules -------------------------------------------------------

check('a set-aside entry hides its task from the day it was set aside to its last day, and no longer', () => {
  const entry = {key: 'stale-evidence:x', reason: 'page-blocked', on: '2026-11-10', days: 3};
  assert.equal(setAsideUntil(entry), '2026-11-12');
  assert.ok(activeSetAside([entry], '2026-11-10').has(entry.key), 'the day it was set aside');
  assert.equal(activeSetAside([entry], '2026-11-12').get(entry.key).until, '2026-11-12', 'its last day');
  assert.ok(!activeSetAside([entry], '2026-11-13').has(entry.key), 'asked again after the window');
  assert.ok(!activeSetAside([entry], '2026-11-09').has(entry.key), 'an entry dated in the future hides nothing');
  for (const broken of [{...entry, days: SET_ASIDE_MAX_DAYS + 1}, {...entry, days: 0}, {...entry, days: 2.5}, {...entry, reason: 'bored'}, {...entry, on: '10 November'}, {...entry, key: 7}, null]) {
    assert.ok(!activeSetAside([broken], '2026-11-11').size, `${JSON.stringify(broken)} hides nothing`);
  }
});

check('setting a task aside again replaces its entry, and entries already over are dropped', () => {
  let doc = {version: 1, entries: [
    {key: 'stale-evidence:old', reason: 'other', on: '2026-10-01', days: 5},
    {key: 'stale-evidence:kept', reason: 'other', on: '2026-11-10', days: 14},
  ]};
  doc = addSetAside(doc, {key: 'deadline-passed:x', reason: 'page-blocked', note: '  The page\n answered 403.  ', today});
  doc = addSetAside(doc, {key: 'deadline-passed:x', reason: 'no-clear-answer', days: 3, today});
  assert.deepEqual(doc.entries.map((entry) => entry.key), ['deadline-passed:x', 'stale-evidence:kept']);
  assert.deepEqual(doc.entries[0], {key: 'deadline-passed:x', reason: 'no-clear-answer', on: today, days: 3});
  assert.equal(addSetAside(doc, {key: 'a:b', reason: 'other', note: '  The page\n answered 403.  ', today}).entries[0].note, 'The page answered 403.');
  assert.throws(() => addSetAside(doc, {key: 'a:b', reason: 'tired', today}), /--reason must be one of/);
  assert.throws(() => addSetAside(doc, {key: 'a:b', reason: 'other', days: SET_ASIDE_MAX_DAYS + 1, today}), /--days must be a whole number from 1 to 90/);
  assert.throws(() => addSetAside(doc, {key: 'a:b', reason: 'other', note: 'x'.repeat(301), today}), /at most 300 characters/);
  const cleared = clearSetAside(doc, 'deadline-passed:x');
  assert.equal(cleared.removed, 1);
  assert.equal(clearSetAside(cleared.doc, 'deadline-passed:x').removed, 0);
  assert.equal(taskKeyProblem('stale-evidence:cursor-cli', TASK_KINDS), null);
  assert.match(taskKeyProblem('stale-evidense:cursor-cli', TASK_KINDS), /'stale-evidense' is not a task kind/);
  assert.match(taskKeyProblem('cursor-cli', TASK_KINDS), /is not a task key/);
});

check('hub set-aside writes, lists and clears entries; a bad key, reason or window is a usage error', () => {
  const file = path.join(scratch, 'aside-cli.json');
  const added = hub(['set-aside', 'deadline-passed:example-row', '--reason', 'page-blocked', '--note', 'The page answered 403.', '--file', file, '--today', today]);
  assert.equal(added.status, 0, added.err);
  assert.match(added.out, /set aside deadline-passed:example-row \(page-blocked\) until 2026-11-25/, 'fourteen days by default');
  assert.equal(hub(['set-aside', 'stale-evidence:example-row', '--reason', 'tool-refused', '--days', '3', '--file', file, '--today', today]).status, 0);
  assert.deepEqual(readSetAside(file).entries.map((entry) => [entry.key, entry.days]), [['deadline-passed:example-row', 14], ['stale-evidence:example-row', 3]]);
  const listed = hub(['set-aside', '--list', '--file', file, '--today', '2026-11-20']);
  assert.match(listed.out, /1 active of 2/);
  assert.match(listed.out, /deadline-passed:example-row — page-blocked, active until 2026-11-25: The page answered 403\./);
  assert.match(listed.out, /stale-evidence:example-row — tool-refused, over since 2026-11-14/);
  assert.equal(JSON.parse(hub(['set-aside', '--list', '--json', '--file', file, '--today', '2026-11-11']).out).entries[0].state, 'dated in the future (hides nothing)');
  assert.equal(hub(['set-aside', '--clear', 'stale-evidence:example-row', '--file', file]).status, 0);
  const again = hub(['set-aside', '--clear', 'stale-evidence:example-row', '--file', file]);
  assert.equal(again.status, 1, 'nothing to clear is said, not passed over');
  assert.match(again.err, /has no entry/);
  for (const args of [['stale-evidense:x', '--reason', 'other'], ['stale-evidence:x'], ['stale-evidence:x', '--reason', 'bored'], ['stale-evidence:x', '--reason', 'other', '--days', '91'], ['--reason', 'other']]) {
    assert.equal(hub(['set-aside', ...args, '--file', file]).status, 2, `${args.join(' ')} is a usage error`);
  }
  fs.writeFileSync(path.join(scratch, 'broken.json'), '{"entries": ');
  const broken = hub(['set-aside', '--list', '--file', path.join(scratch, 'broken.json')]);
  assert.equal(broken.status, 1);
  assert.match(broken.err, /cannot read the set-aside file/);
});

// ---- the worklist and brief with both kinds of memory -----------------------------

// A day when every record's evidence is old and every listed date has
// passed, so the catalogue always has the tasks these checks need, however
// recently its rows were re-read.
const day = '2099-01-01';
const plain = worklist(root, {today: day});
const byKey = new Map(plain.tasks.map((task) => [task.key, task]));
const stale = plain.tasks.filter((task) => task.kind === 'stale-evidence');
const [proposedKey, asideKey, bothKey, futureKey, overKey, longKey] = stale.slice(0, 6).map((task) => task.key);
assert.ok(longKey, 'the catalogue has six stale-evidence tasks on this day');
const pending = pendingFromBodies([{where: '#31', body: marker([proposedKey, bothKey])}]);
const setAside = [
  {key: asideKey, reason: 'page-blocked', on: '2098-12-25', days: 14, note: 'The pricing page answered 403.'},
  {key: bothKey, reason: 'other', on: day, days: 14},
  {key: futureKey, reason: 'other', on: '2099-01-09', days: 14},
  {key: overKey, reason: 'other', on: '2098-11-01', days: 14},
  {key: longKey, reason: 'other', on: day, days: 365},
  {key: 'stale-evidence:no-such-row', reason: 'other', on: day, days: 14},
];
const remembered = worklist(root, {today: day, pending, setAside});

check('set-aside tasks leave the worklist and are listed apart from tasks already proposed; each is counted once', () => {
  const open = new Set(remembered.tasks.map((task) => task.key));
  assert.ok(!open.has(proposedKey) && !open.has(asideKey) && !open.has(bothKey));
  assert.equal(remembered.skipped, 2, 'the pull request holds back two tasks, one of them also set aside');
  assert.deepEqual(remembered.setAside, [{key: asideKey, reason: 'page-blocked', on: '2098-12-25', until: '2099-01-07', note: 'The pricing page answered 403.'}]);
  for (const key of [futureKey, overKey, longKey]) assert.ok(open.has(key), `${key}: an entry dated in the future, over, or longer than ${SET_ASIDE_MAX_DAYS} days hides nothing`);
  assert.equal(remembered.total, plain.total - 3);
  assert.deepEqual(new Set([...open, proposedKey, asideKey, bothKey]), new Set(byKey.keys()), 'nothing else came or went');
});

check('brief names why a known task is out: set aside, or already proposed', () => {
  const file = path.join(scratch, 'aside-brief.json');
  fs.writeFileSync(file, JSON.stringify({version: 1, entries: [setAside[0]]}));
  const prs = path.join(scratch, 'prs-brief.json');
  fs.writeFileSync(prs, JSON.stringify([{number: 31, url: 'https://github.com/example/hub/pull/31', isCrossRepository: false, body: marker([proposedKey])}]));
  const brief = hub(['brief', asideKey, '--set-aside', file, '--today', day]);
  assert.equal(brief.status, 2);
  assert.match(brief.err, new RegExp(`task '${asideKey}' is set aside until 2099-01-07 \\(page-blocked\\)`));
  assert.match(brief.err, /set-aside --clear/);
  const proposed = hub(['brief', proposedKey, '--pending', prs, '--today', day]);
  assert.equal(proposed.status, 2);
  assert.match(proposed.err, new RegExp(`task '${proposedKey}' is already proposed in https://github\\.com/example/hub/pull/31`));
});

check('a missing or malformed --pending file is a one-line usage error, never a stack trace', () => {
  const missing = hub(['worklist', '--area', 'verify', '--json', '--pending', path.join(scratch, 'no-such-pending.json')]);
  assert.equal(missing.status, 2);
  assert.match(missing.err, /^hub: --pending .*no-such-pending\.json: no such file \(npm run hub -- pending --out /);
  assert.doesNotMatch(missing.err, /\bat \w|node:internal/);
  const bad = path.join(scratch, 'not-a-list.json');
  fs.writeFileSync(bad, '{"number": 1}');
  const malformed = hub(['worklist', '--area', 'verify', '--json', '--pending', bad]);
  assert.equal(malformed.status, 2);
  assert.match(malformed.err, /is not a list of pull requests/);
});

check('TASK_KINDS lists every kind the worklist raises, so set-aside can refuse a typo', () => {
  assert.deepEqual([...new Set(plain.tasks.map((task) => task.kind))].filter((kind) => !TASK_KINDS.includes(kind)), []);
});

fs.rmSync(scratch, {recursive: true, force: true});
console.log(`Maintenance memory tests passed (${passed}): pending via gh (forks out, deduplicated, failures write nothing), set-aside windows and the command, worklist and brief with both, TASK_KINDS.`);
