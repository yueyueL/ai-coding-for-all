// .github/workflows/agent-pr-check.yml: the optional check that an agent's
// pull request is exactly what its change request produces.
//
// Its shape is what keeps it safe to run on anyone's pull request, so it is
// asserted: pull_request only (never pull_request_target), agent/ branches
// only, a read-only token, no secret, the BASE commit checked out (never the
// merge commit), the head checked out apart, without credentials, and removed
// before any tool runs, the install without scripts, and `hub reproduce
// --fetch` against the head. Its action pins are the ones every other
// workflow uses.
//
// The step that finds the request and checks the changed paths is then run
// as written (bash -eo pipefail, as GitHub runs it) against small
// repositories: one request and allowed paths pass, and main moving on after
// the branch started does not count against it; no request, two requests, a
// request outside maintenance/requests/<id>.json and a path outside data/,
// docs/, src/data/ are refused. `hub reproduce` itself is tested by
// scripts/test-hub-reproduce.mjs. A few seconds.
//
//   node scripts/test-agent-pr-check.mjs

import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const yaml = createRequire(import.meta.url)('js-yaml');
const file = path.join(root, '.github', 'workflows', 'agent-pr-check.yml');
const source = fs.readFileSync(file, 'utf8');
const workflow = yaml.load(source);
const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agent-pr-check-')));
let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
};
const job = workflow.jobs.reproduce;
const steps = job.steps;

check('it runs on pull requests to main from agent/ branches only, never with the base repository\'s privileges', () => {
  assert.deepEqual(Object.keys(workflow.on), ['pull_request'], 'pull_request only: no pull_request_target, workflow_run or schedule');
  assert.deepEqual(workflow.on.pull_request, {branches: ['main']});
  assert.deepEqual(Object.keys(workflow.jobs), ['reproduce']);
  assert.equal(job.if, "startsWith(github.head_ref, 'agent/')");
});

check('a read-only token and no secret anywhere', () => {
  assert.deepEqual(workflow.permissions, {contents: 'read'});
  assert.deepEqual(job.permissions, {contents: 'read'});
  assert.doesNotMatch(source, /\bsecrets\./, 'no secret is named');
  assert.doesNotMatch(source, /github\.token|GH_TOKEN|GITHUB_TOKEN/, 'no token is handed to a step');
  assert.doesNotMatch(source, /:\s*write\b/, 'nothing asks for write access');
});

check('the base commit is checked out, the head apart and removed before any tool runs, and the install runs no script', () => {
  const checkouts = steps.filter((step) => String(step.uses).startsWith('actions/checkout@'));
  assert.equal(checkouts.length, 2);
  const [baseCheckout, headCheckout] = checkouts;
  assert.equal(steps[0], baseCheckout, 'the base is the first thing on disk');
  assert.equal(baseCheckout.with.ref, '${{ github.event.pull_request.base.sha }}', 'the base commit, not the merge commit the event checks out by default');
  assert.equal(baseCheckout.with['persist-credentials'], false);
  assert.equal(baseCheckout.with['fetch-depth'], 0, 'full history, to find where the branch started');
  assert.equal(headCheckout.with.ref, 'refs/pull/${{ github.event.pull_request.number }}/head');
  assert.equal(headCheckout.with['persist-credentials'], false);
  const headPath = headCheckout.with.path;
  assert.ok(headPath && !headPath.includes('/') && headPath !== '.', 'the head goes into a directory of its own');
  const install = steps.findIndex((step) => /\bnpm ci\b/.test(step.run ?? ''));
  assert.equal(steps[install].run.trim(), 'npm ci --ignore-scripts');
  assert.ok(install < steps.indexOf(headCheckout), 'the install runs before the head is on disk');
  const removal = steps.findIndex((step) => (step.run ?? '').includes(`rm -rf ${headPath}`));
  assert.equal(removal, steps.indexOf(headCheckout) + 1, 'the head\'s files are removed in the very next step');
  steps.forEach((step, index) => {
    if (/(?:^|[;&|(]\s*|\n\s*)(?:node|npm|npx|python3?)\b/.test(step.run ?? '') && index > install) assert.ok(index > removal, `${step.name}: no tool runs while the head's files are on disk`);
  });
  assert.ok(steps.every((step) => step.with?.cache === undefined && !String(step.uses).startsWith('actions/cache@')), 'no cache another run could restore');
});

check('it reproduces the head from its own request with the base\'s tool, quotes fetched, and stops workflow commands around the output', () => {
  const step = steps.find((entry) => /hub\.mjs reproduce/.test(entry.run ?? ''));
  assert.ok(step, 'a reproduce step');
  assert.match(step.run, /node scripts\/hub\.mjs reproduce "\$RUNNER_TEMP\/request\.json" --base "\$BASE" --head "\$HEAD_SHA" --fetch/);
  assert.match(step.run, /git show "\$HEAD_SHA:\$REQUEST" > "\$RUNNER_TEMP\/request\.json"/, 'the request is read from the head as data');
  assert.match(step.run, /echo "::stop-commands::\$token"[\s\S]*hub\.mjs reproduce[\s\S]*echo "::\$token::"/);
  assert.match(step.run, /exit "\$status"/, 'the reproduction decides the job');
  assert.equal(step.env.HEAD_SHA, '${{ github.event.pull_request.head.sha }}');
  for (const entry of steps.filter((s) => s.run)) assert.ok(!/\|\s*grep\s+-[a-zA-Z]*q/.test(entry.run), `${entry.name}: no pipe into an early-exit grep`);
  const summary = steps.find((entry) => entry.name === 'Summary');
  assert.equal(summary.if, 'always()');
  assert.match(summary.run, /sed 's\/\^\/    \/'/, 'the output is an indented block: no line of it can close a fence');
});

check('every action is pinned to the commit the other workflows use', () => {
  const pins = new Map();
  for (const name of fs.readdirSync(path.join(root, '.github', 'workflows'))) {
    if (name === 'agent-pr-check.yml') continue;
    for (const match of fs.readFileSync(path.join(root, '.github', 'workflows', name), 'utf8').matchAll(/uses: (\S+)@([0-9a-f]{40}) # (v[\d.]+)/g)) pins.set(match[1], `${match[2]} # ${match[3]}`);
  }
  const uses = [...source.matchAll(/uses: (\S+)@(\S+)(?: # (\S+))?/g)];
  assert.ok(uses.length >= 4);
  for (const [, action, ref, version] of uses) {
    assert.match(ref, /^[0-9a-f]{40}$/, `${action} is pinned to a commit`);
    assert.equal(`${ref} # ${version}`, pins.get(action), `${action} uses the same pin as the other workflows`);
  }
});

// ---- the path check, run as written ------------------------------------------------

const stepRun = steps.find((step) => step.id === 'request').run;
const script = path.join(scratch, 'request-step.sh');
fs.writeFileSync(script, stepRun);
const repo = path.join(scratch, 'repo');
fs.mkdirSync(repo);
const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], {cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(repo, rel)), {recursive: true});
  fs.writeFileSync(path.join(repo, rel), text);
};
git('init', '-q', '-b', 'main');
write('data/a.json', '{"a": 1}\n');
write('docs/page.md', 'A page.\n');
write('scripts/tool.mjs', 'export {};\n');
git('add', '-A');
git('commit', '-q', '-m', 'base');
const start = git('rev-parse', 'HEAD');

/** A branch from `from` with these files written, as one commit. */
function branch(name, files, from = start) {
  git('checkout', '-q', '-b', name, from);
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  git('add', '-A');
  git('commit', '-q', '-m', name);
  const head = git('rev-parse', 'HEAD');
  git('checkout', '-q', 'main');
  return head;
}
function runStep(head, base = start) {
  const output = path.join(scratch, `output-${head}.txt`);
  const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', script], {cwd: repo, encoding: 'utf8', env: {...process.env, BASE_SHA: base, HEAD_SHA: head, GITHUB_OUTPUT: output}});
  return {...result, output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : ''};
}
const request = (id) => [`maintenance/requests/${id}.json`, `{"id": "${id}"}\n`];

check('one new request and allowed paths pass, and hand the request and the branch\'s start to the next step', () => {
  const head = branch('agent/good', Object.fromEntries([request('2026-11-28-verify-a'), ['data/a.json', '{"a": 2}\n'], ['docs/page.md', 'A page, re-dated.\n']]));
  const result = runStep(head);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.output, new RegExp(`^base=${start}$`, 'm'));
  assert.match(result.output, /^request=maintenance\/requests\/2026-11-28-verify-a\.json$/m);
  assert.match(result.stdout, /3 changed path\(s\), all allowed/);
});

check('main moving on after the branch started does not count against the pull request', () => {
  const head = branch('agent/older', Object.fromEntries([request('2026-11-28-verify-b'), ['data/a.json', '{"a": 3}\n']]));
  write('scripts/tool.mjs', 'export const changedOnMain = true;\n');
  git('commit', '-q', '-am', 'main moves on');
  const result = runStep(head, git('rev-parse', 'HEAD'));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.output, new RegExp(`^base=${start}$`, 'm'), 'compared from where the branch started, not from the newer main');
});

check('no request, two requests, a request that is not <id>.json, or a path outside the allowed ones is refused', () => {
  const cases = [
    [branch('agent/none', {'data/a.json': '{"a": 4}\n'}), /expected exactly one new maintenance\/requests\/<id>\.json, found 0/],
    [branch('agent/two', Object.fromEntries([request('2026-11-28-one'), request('2026-11-28-two')])), /found 2/],
    [branch('agent/nested', {'maintenance/requests/sub/2026-11-28-x.json': '{}\n'}), /is not maintenance\/requests\/<id>\.json with a request id/],
    [branch('agent/upper', {'maintenance/requests/2026-11-28-X.json': '{}\n'}), /is not maintenance\/requests\/<id>\.json with a request id/],
    [branch('agent/script', Object.fromEntries([request('2026-11-28-c'), ['scripts/tool.mjs', 'process.exit(0);\n']])), /changes scripts\/tool\.mjs, outside data\/, docs\/, src\/data\/ and maintenance\/requests\/2026-11-28-c\.json/],
    [branch('agent/workflow', Object.fromEntries([request('2026-11-28-d'), ['.github/workflows/x.yml', 'name: x\n']])), /changes \.github\/workflows\/x\.yml, outside/],
    [branch('agent/other-request', Object.fromEntries([request('2026-11-28-e'), ['maintenance/requests/2026-11-19-old.json', '{}\n'], ['data/a.json', '{"a": 5}\n']])), /found 2/],
    [branch('agent/spaces', Object.fromEntries([request('2026-11-28-f'), ['data/a b.json', '{}\n']])), /changes data\/a b\.json, outside/],
  ];
  for (const [head, pattern] of cases) {
    const result = runStep(head);
    assert.notEqual(result.status, 0, `${pattern}: refused`);
    assert.match(result.stderr, pattern);
    assert.equal(result.output, '', 'a refusal hands nothing on');
  }
  const unrelated = execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit-tree', '-m', 'orphan', git('rev-parse', `${start}^{tree}`)], {cwd: repo, encoding: 'utf8'}).trim();
  const orphan = runStep(unrelated);
  assert.notEqual(orphan.status, 0);
  assert.match(orphan.stderr, /shares no history with main/);
});

fs.rmSync(scratch, {recursive: true, force: true});
console.log(`Agent pull request check tests passed (${passed}): trigger, permissions, no secret, base checkout, head apart and removed, pinned actions, and the path check run as written.`);
