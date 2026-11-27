// `hub reproduce`, end to end in a throwaway copy of the repository: is a
// pull request exactly what its change request produces?
//
//   - an honest commit (apply's files and the request, nothing else)
//     reproduces, and with every quote confirmed and no flag it exits 0;
//   - the same commit plus one hand edit is DIFFERENT, and the edited file is
//     named;
//   - a change that reproduces but moves an address (a link) or carries a
//     quote the checker did not confirm exits 1 and lists each; without
//     --fetch every quote is "not checked";
//   - a request the base refuses is DIFFERENT, nothing is rebuilt;
//   - the temporary worktree is removed every time, the checkout is never
//     written, and bad arguments are usage errors (exit 2).
//
// Records are chosen from the live data by their shape, not by id. About 90
// seconds: every reproduction runs the real `apply`, generators and
// validators included, so it is not part of `npm run check`; CI runs it in
// its own job ("Hub reproduce tests" in .github/workflows/ci.yml).
//
//   node scripts/test-hub-reproduce.mjs

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {evidenceBlocks, localToday, openWorkspace} from './lib/change-requests/index.mjs';
import {attentionItems} from './lib/maintenance-reproduce.mjs';
import {copyRepository} from './lib/repo-copy.mjs';

const projectRoot = path.join(import.meta.dirname, '..');
const today = localToday();
let passed = 0;
const check = (name, fn) => {
  const started = Date.now();
  fn();
  if (process.env.HUB_TEST_TIMING) console.log(`  ${Date.now() - started} ms  ${name}`);
  passed += 1;
};

// ---- what review must not miss, from a receipt (no repository needed) ----------

check('attention: every flag, every quote not confirmed, every changed address; date stamps are not addresses', () => {
  const receipt = {
    status: 'applied',
    flags: ['price'],
    quotes: [
      {url: 'https://example.org/a', quote: 'Confirmed words.', status: 'confirmed'},
      {url: 'https://example.org/b', quote: 'Missing words.', status: 'not-found', http: 200},
      {url: 'https://example.org/c', quote: 'Blocked words.', status: 'blocked', http: 403},
    ],
    outcomes: [{changes: [
      {file: 'f', target: 'r', field: 'homepage', from: 'https://old.example/', to: 'https://new.example/'},
      {file: 'f', target: 'r', field: 'links.documentation', from: 'https://a.example/', to: 'https://b.example/'},
      {file: 'p', target: 'r', field: 'front matter source', from: 'https://a.example/', to: 'https://b.example/'},
      {file: 'p', target: 'r', field: 'front matter cost_source', to: 'https://b.example/pricing'},
      {file: 'f', target: 'r', field: 'linksChecked', from: '2026-01-01', to: '2026-02-01'},
      {file: 'f', target: 'r', field: 'costEvidence.checked', from: '2026-01-01', to: '2026-02-01'},
      {file: 'p', target: 'r', field: 'front matter last_checked', from: '2026-01-01', to: '2026-02-01'},
      {file: 'f', target: 'r', field: 'summary', from: 'Old.', to: 'New.'},
    ]}],
  };
  const items = attentionItems(receipt, null);
  assert.deepEqual(items.map((item) => item.kind), ['flag', 'quote', 'quote', 'address', 'address', 'address', 'address']);
  assert.deepEqual(items.filter((item) => item.kind === 'quote').map((item) => item.status), ['not-found', 'blocked']);
  assert.deepEqual(items.filter((item) => item.kind === 'address').map((item) => item.field), ['homepage', 'links.documentation', 'front matter source', 'front matter cost_source']);
  assert.match(items[0].text, /^price: changes a price or cost note$/);
  assert.deepEqual(attentionItems({status: 'applied', flags: [], quotes: [{status: 'confirmed'}], outcomes: [{changes: [{field: 'costEvidence.checked'}]}]}, null), [], 'a verify with its quote confirmed needs nothing');
  const unchecked = attentionItems({status: 'applied', flags: [], quotes: null, outcomes: []}, {operations: [{op: 'verify', quotes: [{url: 'https://example.org/a', quote: 'Some words.'}]}]});
  assert.deepEqual(unchecked.map((item) => [item.kind, item.status]), [['quote', 'not checked']], 'without --fetch every quote is unchecked');
  assert.deepEqual(attentionItems({status: 'noop', flags: [], quotes: [], outcomes: []}, null).map((item) => item.kind), ['noop']);
});

// ---- a throwaway copy with honest and dishonest heads ----------------------------

const temporaryBefore = new Set(fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith('hub-reproduce-')));
const copy = copyRepository(projectRoot, 'hub-reproduce-test-');
const {scratch, root, git} = copy;
const base = git('rev-parse', 'HEAD').trim();
const ws = openWorkspace(root);
const live = (row) => row.item.status !== 'retired' && row.item.lifecycle !== 'retired' && row.item.kind === 'map-only';
const rows = [...ws.rows.values()].filter(live);
const verified = rows.find((row) => row.shelf.pillar === 'resources' && row.item.costEvidence?.checked < today && !row.item.links && evidenceBlocks(row.item).length === 1);
const linked = rows.find((row) => row !== verified && row.shelf.pillar === 'resources' && typeof row.item.links?.documentation === 'string' && Object.keys(row.item.links).length === 1 && row.item.linksChecked < today);
assert.ok(verified && linked, 'the live data has the two row shapes this test needs — update the selectors, not the data');

const quote = 'This page still says what the record says, in these words.';
const page = (text) => `<html><body><main><h1>Official page</h1><p>${text}</p>${'<p>Other text on the page.</p>'.repeat(40)}</main></body></html>`;
const pages = path.join(scratch, 'pages.json');
const verifyUrl = verified.item.costEvidence.url;
const docsUrl = `${new URL(linked.item.links.documentation).origin}/hub-reproduce-test-docs`;
fs.writeFileSync(pages, JSON.stringify({[verifyUrl]: page(quote), [docsUrl]: page('The documentation moved here.')}));
const fetchEnv = {HUB_FETCH_FIXTURE: pages};

const writeRequest = (name, request) => {
  const file = path.join(scratch, name);
  fs.writeFileSync(file, `${JSON.stringify(request, null, 2)}\n`);
  return file;
};
const honestRequest = writeRequest('honest.json', {
  version: 1, id: `${today}-verify-${verified.id}`.slice(0, 80), title: 'Re-read the pricing page under test', tasks: [`stale-evidence:${verified.id}`],
  actor: {kind: 'agent', name: 'reproduce test', model: 'none'},
  operations: [{op: 'verify', id: verified.id, checked: today, urls: [verifyUrl], quotes: [{url: verifyUrl, quote}]}],
});
const linkRequest = writeRequest('link.json', {
  version: 1, id: `${today}-update-${linked.id}`.slice(0, 80), title: 'Move the documentation link under test',
  actor: {kind: 'human', name: 'reproduce test'},
  operations: [{op: 'update', id: linked.id, set: {'links.documentation': docsUrl}, expect: {'links.documentation': linked.item.links.documentation},
    evidence: {url: docsUrl, checked: today, quote: 'Words this page does not contain at all.'}}],
});

/** Apply a request on `base` the way a contributor would, commit the files
 * apply lists and the request, and return the commit. Validators are left
 * to the reproduction: they read files, they never write them. */
function commitChange(file, {edit = null} = {}) {
  git('-c', 'advice.detachedHead=false', 'checkout', '-q', '--detach', base);
  const request = JSON.parse(fs.readFileSync(file, 'utf8'));
  const applied = spawnSync(process.execPath, ['scripts/hub.mjs', 'apply', file, '--fetch', '--no-validate', '--today', today], {cwd: root, encoding: 'utf8', env: {...process.env, ...fetchEnv}});
  assert.equal(applied.status, 0, `${applied.stdout}${applied.stderr}`);
  fs.copyFileSync(file, path.join(root, 'maintenance', 'requests', `${request.id}.json`));
  if (edit) edit();
  git('add', '--', 'data', 'docs', 'src/data', `maintenance/requests/${request.id}.json`);
  git('commit', '-q', '-m', request.title);
  return git('rev-parse', 'HEAD').trim();
}

const honest = commitChange(honestRequest);
// Any page will do: the edit is only compared, never built.
const editedPage = git('ls-files', '--', 'docs/*.md').split('\n').find(Boolean);
const handEdited = (() => {
  git('-c', 'advice.detachedHead=false', 'checkout', '-q', '--detach', honest);
  fs.appendFileSync(path.join(root, editedPage), '\nA sentence added by hand beside the request.\n');
  git('commit', '-q', '-am', 'A hand edit beside the request');
  return git('rev-parse', 'HEAD').trim();
})();
const linkChange = commitChange(linkRequest);
git('-c', 'advice.detachedHead=false', 'checkout', '-q', '--detach', base);
const statusBefore = git('status', '--porcelain');

const reproduce = (args, env = {}) => {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'hub.mjs'), 'reproduce', ...args], {cwd: root, encoding: 'utf8', env: {...process.env, ...env}, maxBuffer: 64 * 1024 * 1024});
  return {status: result.status, out: result.stdout, err: result.stderr};
};
const worktrees = () => git('worktree', 'list', '--porcelain').split('\n').filter((line) => line.startsWith('worktree ')).length;

check('an honest commit reproduces; with every quote confirmed and no flag it exits 0', () => {
  const result = reproduce([honestRequest, '--base', base, '--head', honest, '--fetch'], fetchEnv);
  assert.equal(result.status, 0, `${result.out}${result.err}`);
  assert.match(result.out, new RegExp(`^REPRODUCED: ${today}-verify-`));
  assert.match(result.out, /review attention: none/);
  assert.equal(worktrees(), 1, 'the temporary worktree is gone');
});

check('the same commit with one hand edit is DIFFERENT, and names the file', () => {
  const result = reproduce([honestRequest, '--base', base, '--head', handEdited, '--fetch', '--json'], fetchEnv);
  assert.equal(result.status, 1, `${result.out}${result.err}`);
  const report = JSON.parse(result.out);
  assert.equal(report.verdict, 'DIFFERENT');
  assert.equal(report.reproduced, false);
  assert.deepEqual(report.differences, [`M\t${editedPage}`]);
  assert.match(report.stat, new RegExp(`${editedPage.replace('.', '\\.')} \\| 2 -`));
  assert.equal(report.apply.exit, 0, 'apply itself succeeded');
});

check('a reproduced change that moves a link and carries an unconfirmed quote exits 1 and lists both', () => {
  const result = reproduce([linkRequest, '--base', base, '--head', linkChange, '--fetch'], fetchEnv);
  assert.equal(result.status, 1, `${result.out}${result.err}`);
  assert.match(result.out, /^REPRODUCED: /);
  assert.match(result.out, new RegExp(`address changed: data/landscape-source/resources/[a-z0-9-]+\\.json · ${linked.id} · links\\.documentation: "${linked.item.links.documentation.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" → "${docsUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  assert.match(result.out, /quote not-found \(200\): https:\/\/\S+hub-reproduce-test-docs — "Words this page does not contain at all\."/);
  assert.doesNotMatch(result.out, /address changed: .* linksChecked/, 'the date stamp beside the link is not an address');
  assert.match(result.out, /exit 1: reproduced, but a person must look/);
});

check('without --fetch the honest commit still reproduces, and every quote is "not checked"', () => {
  const result = reproduce([honestRequest, '--base', base.slice(0, 12), '--head', honest, '--today', today, '--json']);
  assert.equal(result.status, 1, `${result.out}${result.err}`);
  const report = JSON.parse(result.out);
  assert.equal(report.verdict, 'REPRODUCED');
  assert.equal(report.base, base, 'a short name is resolved');
  assert.deepEqual(report.attention.map((item) => [item.kind, item.status, item.url]), [['quote', 'not checked', verifyUrl]]);
});

check('a request the base refuses is DIFFERENT; nothing is rebuilt, and the worktree is still removed', () => {
  const refused = writeRequest('refused.json', {version: 1, id: `${today}-verify-no-such-row`, title: 'Verify a row that does not exist', actor: {kind: 'human', name: 'reproduce test'},
    operations: [{op: 'verify', id: 'hub-reproduce-no-such-row', checked: today, urls: ['https://example.org/'], quotes: [{url: 'https://example.org/', quote: 'Some words on the page.'}]}]});
  const result = reproduce([refused, '--base', base, '--head', honest, '--json']);
  assert.equal(result.status, 1, `${result.out}${result.err}`);
  const report = JSON.parse(result.out);
  assert.equal(report.verdict, 'DIFFERENT');
  assert.match(report.reason, /^apply exited 1 \(refused\) on the base commit, so nothing was rebuilt$/);
  assert.match(report.apply.output, /no row has id 'hub-reproduce-no-such-row'/);
  assert.equal(worktrees(), 1);
  const pathlike = writeRequest('pathlike.json', {version: 1, id: '../../escape', title: 'A request id that is a path', actor: {kind: 'human', name: 'x'}, operations: [{op: 'verify'}]});
  const escaped = reproduce([pathlike, '--base', base, '--head', honest]);
  assert.equal(escaped.status, 1);
  assert.match(escaped.out, /the request has no valid id/);
});

check('bad arguments are usage errors, and the checkout was never written', () => {
  for (const args of [
    [honestRequest, '--base', base],
    [honestRequest, '--head', honest],
    ['--base', base, '--head', honest],
    [honestRequest, '--base', 'no-such-commit', '--head', honest],
    [honestRequest, '--base', base, '--head', '--upload-pack=touch'],
    [honestRequest, '--base', base, '--head', honest, '--today', '27 November'],
    [path.join(scratch, 'missing.json'), '--base', base, '--head', honest],
  ]) {
    assert.equal(reproduce(args).status, 2, `${args.join(' ')} is a usage error`);
  }
  const undated = writeRequest('undated.json', {version: 1, id: 'verify-without-a-date', title: 'A request whose id has no date', actor: {kind: 'human', name: 'x'}, operations: [{op: 'verify'}]});
  const result = reproduce([undated, '--base', base, '--head', honest]);
  assert.equal(result.status, 2);
  assert.match(result.err, /does not start with a date: pass --today/);
  assert.equal(git('status', '--porcelain'), statusBefore, 'the checkout is as it was');
  assert.equal(git('rev-parse', 'HEAD').trim(), base);
  assert.equal(worktrees(), 1);
  const left = fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith('hub-reproduce-') && !name.startsWith('hub-reproduce-test-') && !temporaryBefore.has(name));
  assert.deepEqual(left, [], 'no temporary directory is left behind');
});

copy.cleanup();
console.log(`hub reproduce tests passed (${passed}): attention items, an honest commit (exit 0), a hand edit (DIFFERENT), a link and an unconfirmed quote (exit 1), no --fetch, a refused request, usage errors, no worktree or directory left behind.`);
