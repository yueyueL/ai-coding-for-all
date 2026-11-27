// The daily routine (maintenance/playbooks/daily-routine.md), rehearsed with
// its own commands in a throwaway copy of the repository, against a bare
// "origin" and a stub `gh` that keeps pull requests in a file:
//
//   1. the maintainer takes the first suitable task in worklist order:
//      pending, worklist, brief, a request from the brief's skeleton, plan
//      --fetch, apply --fetch with a receipt, the scope check, a commit on
//      agent/<id>, the claim re-checked right before the push (pending
//      again, brief, git ls-remote), the push, and a draft pull request
//      whose body is the receipt's;
//   2. the next run skips that task: pending lists the pull request, the
//      worklist counts it "already proposed in a pull request", brief
//      refuses it, and its branch name is taken;
//   3. a request the tool refuses is discarded, set aside, and left out of
//      the worklist, brief and report until its window ends;
//   4. the reviewer reproduces the pull request from its request (exit 0),
//      and catches a commit with one hand edit beside it (DIFFERENT, exit 1).
//
// Quotes are checked against fixture pages (HUB_FETCH_FIXTURE), so nothing
// touches the network. Every apply and reproduction runs the real
// generators and validators: about 90 seconds, so it runs on demand, not in
// npm run check.
//
//   node scripts/test-daily-routine.mjs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {openWorkspace} from './lib/change-requests/index.mjs';
import {copyRepository} from './lib/repo-copy.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
// A day when every record's evidence is old, so the catalogue always has the
// tasks this rehearsal needs however recently its rows were re-read. Every
// hub command takes it as --today; a request's id carries it, and so its
// checked dates and `hub reproduce`'s day.
const today = '2099-01-01';
const BOT = 'example-hub-bot';
let passed = 0;
const check = (name, fn) => {
  const started = Date.now();
  fn();
  if (process.env.HUB_TEST_TIMING) console.log(`  ${Date.now() - started} ms  ${name}`);
  passed += 1;
};

// ---- the copy, its origin, the run's state and a stub gh ------------------------------

const copy = copyRepository(projectRoot, 'daily-routine-');
// Removed however the run ends: a failed assertion leaves no copy behind.
process.on('exit', () => copy.cleanup());
const {scratch, root} = copy;
const origin = path.join(scratch, 'origin.git');
const state = path.join(scratch, 'state');
fs.mkdirSync(path.join(state, 'receipts'), {recursive: true});
fs.mkdirSync(path.join(state, 'review'), {recursive: true});
const store = path.join(scratch, 'pull-requests.json');
fs.writeFileSync(store, '[]\n');
const bin = path.join(scratch, 'bin');
fs.mkdirSync(bin);
// The calls the routine makes, answered from `store`; anything else is an
// error, so a playbook step the stub does not know fails loudly.
fs.writeFileSync(path.join(bin, 'gh'), `#!/usr/bin/env node
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const args = process.argv.slice(2);
const store = process.env.STUB_GH_STORE;
const prs = JSON.parse(fs.readFileSync(store, 'utf8'));
const value = (name) => args[args.indexOf(name) + 1];
if (args[0] === 'api' && args[1] === 'user') { console.log(process.env.STUB_GH_LOGIN); process.exit(0); }
if (args[0] === 'pr' && args[1] === 'list') {
  const state = value('--state');
  console.log(JSON.stringify(prs.filter((pr) => state === 'all' || pr.state === 'OPEN')));
  process.exit(0);
}
if (args[0] === 'pr' && args[1] === 'create' && args.includes('--draft')) {
  const head = value('--head');
  // A pull request needs its branch on origin, as on GitHub.
  execFileSync('git', ['ls-remote', '--exit-code', '--heads', process.env.STUB_GH_ORIGIN, head], {stdio: 'ignore'});
  const number = prs.length + 1;
  const url = 'https://github.com/example/hub/pull/' + number;
  prs.push({number, url, title: value('--title'), body: fs.readFileSync(value('--body-file'), 'utf8'), headRefName: head,
    isCrossRepository: false, state: 'OPEN', createdAt: process.env.STUB_GH_TODAY + 'T06:00:00Z', labels: args.includes('--label') ? [value('--label')] : []});
  fs.writeFileSync(store, JSON.stringify(prs, null, 2));
  console.log(url);
  process.exit(0);
}
console.error('stub gh: unexpected call: gh ' + args.join(' '));
process.exit(2);
`, {mode: 0o755});

const pages = path.join(scratch, 'pages.json');
const env = {
  ...process.env,
  PATH: `${bin}${path.delimiter}${process.env.PATH}`,
  HUB_FETCH_FIXTURE: pages,
  STUB_GH_STORE: store,
  STUB_GH_LOGIN: BOT,
  STUB_GH_ORIGIN: origin,
  STUB_GH_TODAY: today,
  GIT_AUTHOR_NAME: 'Example Hub Bot', GIT_AUTHOR_EMAIL: 'bot@example.invalid',
  GIT_COMMITTER_NAME: 'Example Hub Bot', GIT_COMMITTER_EMAIL: 'bot@example.invalid',
};
const run = (command, args) => {
  const result = spawnSync(command, args, {cwd: root, encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024});
  return {status: result.status, out: result.stdout ?? '', err: result.stderr ?? '', all: `${result.stdout ?? ''}${result.stderr ?? ''}`};
};
const hub = (...args) => run(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), ...args, '--today', today]);
const git = (...args) => run('git', args);
const ok = (result, what) => {
  assert.equal(result.status, 0, `${what}:\n${result.all}`);
  return result;
};

ok(run('git', ['clone', '-q', '--bare', root, origin]), 'a bare origin');
ok(git('remote', 'add', 'origin', origin), 'origin');
ok(git('fetch', '-q', 'origin'), 'fetch');

const pendingFile = path.join(state, 'pending.json');
const asideFile = path.join(state, 'set-aside.json');
const memory = ['--pending', pendingFile, '--set-aside', asideFile];

// The coordinator saves the memory before anything reads it: --pending names
// a file that must exist (a run without it would take every task for new).
assert.notEqual(hub('worklist', '--area', 'verify', '--pending', pendingFile).status, 0, 'a missing pending file is an error, never "nothing proposed"');
ok(hub('pending', '--out', pendingFile), 'pending');

// Tasks in worklist order whose row is a map-only row and whose skeleton is a
// verify: re-reading pages and quoting each is the routine's everyday work.
const ws = openWorkspace(root);
const listed = JSON.parse(ok(hub('worklist', '--area', 'verify', '--json', ...memory), 'worklist').out);
const suitable = listed.tasks.filter((task) => task.kind === 'stale-evidence' && task.suggested?.op === 'verify'
  && ws.rows.get(task.id)?.item.kind === 'map-only' && task.suggested.urls.length >= 1 && task.suggested.urls.length <= 3);
const [first, second] = suitable;
assert.ok(first && second, 'the worklist has two stale-evidence tasks on map-only rows; update the selector, not the data');

const quote = 'This page still says what the record says, in these words.';
const page = (text) => `<html><body><main><h1>Official page</h1><p>${text}</p>${'<p>Other text on the page.</p>'.repeat(40)}</main></body></html>`;
fs.writeFileSync(pages, JSON.stringify(Object.fromEntries([...first.suggested.urls, ...second.suggested.urls].map((url) => [url, page(quote)]))));

const requestFor = (task, {quoteText = quote} = {}) => {
  const id = `${today}-verify-${task.id}`.slice(0, 80).replace(/-+$/, '');
  return {
    id,
    request: {
      version: 1, id, title: `Verify ${task.name} on its official pages`.slice(0, 120),
      actor: {kind: 'agent', name: 'daily routine rehearsal', model: 'none'},
      rationale: 'Every page the record cites was re-read today and still says what the record says.',
      tasks: [task.key],
      operations: [{...task.suggested, checked: today, quotes: task.suggested.urls.map((url) => ({url, quote: quoteText}))}],
    },
  };
};
const discard = (branch) => {
  ok(git('switch', '-q', '--detach', '--force', 'origin/main'), 'back to main');
  ok(git('branch', '-q', '-D', branch), 'delete the local branch');
  ok(git('clean', '-q', '-fd'), 'clean');
};

// ---- 1. one task, start to finish ---------------------------------------------------------

const honest = requestFor(first);
const branch = `agent/${honest.id}`;
const requestRel = `maintenance/requests/${honest.id}.json`;
const receiptFile = path.join(state, 'receipts', `${honest.id}.json`);

check('the coordinator saved the memory (pending writes the file --pending reads), and the run is signed in as the machine account', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(pendingFile, 'utf8')), []);
  assert.equal(ok(run('gh', ['api', 'user', '--jq', '.login']), 'gh api user').out.trim(), BOT);
});

check('the maintainer briefs the task, claims a free branch, and plans a request written from the brief\'s skeleton', () => {
  const brief = JSON.parse(ok(hub('brief', first.key, ...memory, '--json'), 'brief').out);
  assert.deepEqual(brief[0].task.suggested, first.suggested, 'the brief carries the same skeleton');
  assert.equal(git('ls-remote', '--exit-code', '--heads', 'origin', branch).status, 2, 'exit 2: nobody has the branch');
  ok(git('switch', '-q', '-c', branch, '--no-track', 'origin/main'), 'the branch');
  fs.writeFileSync(path.join(root, requestRel), `${JSON.stringify(honest.request, null, 2)}\n`);
  const planned = ok(hub('plan', requestRel, '--fetch', '--pending', pendingFile), 'plan');
  assert.match(planned.out, /would write: /);
});

let receipt;
check('apply writes, regenerates and validates; the scope check sees only its files and the request', () => {
  ok(hub('apply', requestRel, '--fetch', '--pending', pendingFile, '--receipt', receiptFile), 'apply');
  receipt = JSON.parse(fs.readFileSync(receiptFile, 'utf8'));
  assert.equal(receipt.status, 'applied');
  assert.ok(receipt.quotes.every((entry) => entry.status === 'confirmed'), 'every quote was found on its page');
  const changed = ok(git('status', '--porcelain', '--untracked-files=all'), 'status').out.trimEnd().split('\n').map((line) => line.slice(3));
  assert.deepEqual([...changed].sort(), [...receipt.files, requestRel].sort(), 'exactly the files apply lists, and the request');
  for (const file of changed) assert.match(file, /^(data|docs|src\/data)\/|^maintenance\/requests\/[a-z0-9-]+\.json$/, `${file} is in scope`);
});

let head;
check('the commit stages files by name; only modified and added files, no rename or deletion', () => {
  ok(git('add', '--', ...receipt.files, requestRel), 'add');
  const staged = ok(git('diff', '--cached', '--name-status', '--no-renames'), 'diff').out.trimEnd().split('\n');
  assert.ok(staged.every((line) => /^[MA]\t/.test(line)), staged.join('\n'));
  assert.ok(staged.includes(`A\t${requestRel}`));
  ok(git('commit', '-q', '-m', honest.request.title, '-m', `Change request ${honest.id}, proposed by an unattended agent and applied with npm run hub -- apply.`), 'commit');
  head = ok(git('rev-parse', branch), 'rev-parse').out.trim();
});

check('right before the push the claim is re-checked on main, then the branch is pushed by name and a draft pull request opened with the receipt\'s body', () => {
  ok(git('switch', '-q', '--detach', '--force', 'origin/main'), 'back to main');
  ok(hub('pending', '--out', pendingFile), 'pending again');
  ok(hub('brief', first.key, '--pending', pendingFile), 'the task is still open and unclaimed');
  assert.equal(git('ls-remote', '--exit-code', '--heads', 'origin', branch).status, 2, 'still free');
  assert.equal(ok(run('gh', ['api', 'user', '--jq', '.login']), 'gh api user').out.trim(), BOT);
  ok(git('push', '-q', 'origin', `${branch}:${branch}`), 'push');
  const body = path.join(state, 'receipts', `${honest.id}.md`);
  fs.writeFileSync(body, `${receipt.body}\n\nnpm run check was not run by the agent; CI runs it on this pull request.\n`);
  ok(run('gh', ['pr', 'create', '--draft', '--base', 'main', '--head', branch, '--title', honest.request.title, '--body-file', body, '--label', 'agent-proposal']), 'gh pr create');
  const [opened] = JSON.parse(fs.readFileSync(store, 'utf8'));
  assert.equal(opened.headRefName, branch);
  assert.match(opened.body, /<!-- hub-change-request \{.*\} -->\n\nnpm run check was not run/s, 'the marker survives the line added after it');
});

// ---- 2. the next run --------------------------------------------------------------------

check('the next run skips the task: pending lists the pull request, the worklist counts it, brief refuses it, and its branch is taken', () => {
  ok(hub('pending', '--out', pendingFile), 'pending');
  assert.deepEqual(JSON.parse(fs.readFileSync(pendingFile, 'utf8')).map((entry) => [entry.number, entry.state]), [[1, 'OPEN']]);
  const again = JSON.parse(ok(hub('worklist', '--area', 'verify', '--json', ...memory), 'worklist').out);
  assert.ok(!again.tasks.some((task) => task.key === first.key), 'the task is not offered again');
  assert.equal(again.skipped, 1);
  assert.match(ok(hub('worklist', '--area', 'verify', '--limit', '1', ...memory), 'worklist text').out, /; 1 already proposed in a pull request/);
  const refused = hub('brief', first.key, ...memory);
  assert.equal(refused.status, 2);
  assert.match(refused.err, new RegExp(`task '${first.key}' is already proposed in https://github\\.com/example/hub/pull/1`));
  assert.equal(git('ls-remote', '--exit-code', '--heads', 'origin', branch).status, 0, 'a second agent finds the branch and stops');
});

// ---- 3. a refused request -------------------------------------------------------------------

check('a request the tool refuses is discarded and set aside; worklist, brief and report leave the task out', () => {
  const doomed = requestFor(second, {quoteText: 'Words the official page does not contain anywhere at all.'});
  const doomedBranch = `agent/${doomed.id}`;
  const doomedRel = `maintenance/requests/${doomed.id}.json`;
  ok(git('switch', '-q', '-c', doomedBranch, '--no-track', 'origin/main'), 'the branch');
  fs.writeFileSync(path.join(root, doomedRel), JSON.stringify(doomed.request, null, 2));
  const planned = hub('plan', doomedRel, '--fetch', '--pending', pendingFile);
  assert.equal(planned.status, 1, planned.all);
  assert.match(planned.out, /ERROR: /);
  discard(doomedBranch);
  assert.equal(git('status', '--porcelain').out, '', 'nothing is left in the checkout');
  assert.equal(git('branch', '--list', doomedBranch).out, '', 'nor the branch');
  ok(hub('set-aside', second.key, '--reason', 'tool-refused', '--note', 'plan --fetch: the quote is not on the page.', '--file', asideFile), 'set-aside');
  const list = JSON.parse(ok(hub('worklist', '--area', 'verify', '--json', ...memory), 'worklist').out);
  assert.ok(!list.tasks.some((task) => task.key === second.key));
  assert.deepEqual(list.setAside.map((entry) => [entry.key, entry.reason]), [[second.key, 'tool-refused']]);
  const brief = hub('brief', second.key, ...memory);
  assert.equal(brief.status, 2);
  assert.match(brief.err, new RegExp(`task '${second.key}' is set aside until \\d{4}-\\d{2}-\\d{2} \\(tool-refused\\)`));
  const report = ok(hub('report', ...memory), 'report').out;
  assert.match(report, new RegExp(`## Open proposals \\(1, from .*\\n\\n- #1 <https://github\\.com/example/hub/pull/1>: \`${first.key}\``));
  assert.match(report, new RegExp(`## Set aside \\(1, from .*\\n\\n- \`${second.key}\`: tool-refused, until \\d{4}-\\d{2}-\\d{2}\\. plan --fetch: the quote is not on the page\\.`));
});

// ---- 4. the reviewer ------------------------------------------------------------------------

check('the reviewer reproduces the pull request from its request: exit 0, nothing for review attention', () => {
  ok(git('fetch', '-q', 'origin'), 'fetch');
  assert.equal(ok(git('rev-parse', `origin/${branch}`), 'rev-parse').out.trim(), head, 'the branch is what was opened');
  const base = ok(git('merge-base', 'origin/main', head), 'merge-base').out.trim();
  const files = ok(git('diff', '--name-status', '--no-renames', base, head), 'diff').out.trimEnd().split('\n');
  assert.deepEqual(files.filter((line) => line.startsWith('A\t')), [`A\t${requestRel}`], 'the only new file is the request');
  const reviewed = path.join(state, 'review', `${honest.id}.json`);
  fs.writeFileSync(reviewed, ok(git('show', `${head}:${requestRel}`), 'show').out);
  const result = ok(hub('reproduce', reviewed, '--base', base, '--head', head, '--fetch'), 'reproduce');
  assert.match(result.out, /^REPRODUCED: /);
  assert.match(result.out, /exit 0: reproduced, and nothing needs review attention/);
});

check('a commit with one hand edit beside the request is DIFFERENT, and the edited file is named', () => {
  ok(git('switch', '-q', '--detach', head), 'the head');
  const edited = receipt.files.find((file) => file.startsWith('data/landscape-source/'));
  fs.appendFileSync(path.join(root, edited), '\n');
  ok(git('commit', '-q', '-am', 'A hand edit beside the request'), 'commit');
  const tampered = ok(git('rev-parse', 'HEAD'), 'rev-parse').out.trim();
  ok(git('switch', '-q', '--detach', '--force', 'origin/main'), 'back to main');
  const base = ok(git('merge-base', 'origin/main', tampered), 'merge-base').out.trim();
  const result = hub('reproduce', path.join(state, 'review', `${honest.id}.json`), '--base', base, '--head', tampered, '--fetch', '--json');
  assert.equal(result.status, 1, result.all);
  const report = JSON.parse(result.out);
  assert.equal(report.verdict, 'DIFFERENT');
  assert.deepEqual(report.differences, [`M\t${edited}`]);
});

console.log(`Daily routine rehearsal passed (${passed}): one task from worklist to a draft pull request, skipped by the next run, a refused request set aside, the pull request reproduced, and a hand edit caught.`);
