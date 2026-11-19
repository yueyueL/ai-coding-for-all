import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {GENERATED, allowedInput, collectInputs, createCandidate, restoreCandidate, testIds, validateGate, validatePlan, verifyFiles} from './ci-e2e-artifact.mjs';

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'ai4se-ci-artifact-test-'));
const sourceSha = 'a'.repeat(40);
const plan = {ids: ['a', 'b', 'c', 'd'], shards: ['a', 'b', 'c', 'd'].map((id, index) => ({shard: index + 1, ids: [id]}))};
const clone = (value) => JSON.parse(JSON.stringify(value));
let checks = 0;
function check(label, work) { work(); checks++; }
function fixture(name) {
  const root = path.join(temporary, name);
  fs.mkdirSync(path.join(root, 'build/assets/js'), {recursive: true});
  fs.writeFileSync(path.join(root, 'build/build-info.json'), JSON.stringify({sha: sourceSha}));
  fs.writeFileSync(path.join(root, 'build/search-index.json'), '[]');
  fs.writeFileSync(path.join(root, 'build/index.html'), '<main>A real candidate</main>');
  fs.writeFileSync(path.join(root, 'build/assets/js/main.js'), 'console.log("public");');
  fs.writeFileSync(path.join(root, 'package-lock.json'), '{"lockfileVersion":3}');
  for (const plugin of GENERATED) {
    const directory = path.join(root, '.docusaurus', plugin, 'default');
    fs.mkdirSync(directory, {recursive: true});
    fs.writeFileSync(path.join(directory, 'public.json'), '{"value":"public fixture"}');
    fs.writeFileSync(path.join(directory, 'generated.js'), 'throw new Error("must not ship");');
  }
  fs.writeFileSync(path.join(root, '.env'), 'must not ship');
  return root;
}
function recipient(name) {
  const root = path.join(temporary, name);
  fs.mkdirSync(root); fs.writeFileSync(path.join(root, 'package-lock.json'), '{"lockfileVersion":3}');
  return root;
}
try {
  const producer = fixture('producer');
  const output = path.join(temporary, 'candidate');
  const control = createCandidate(producer, output, sourceSha, plan);
  let restored;
  check('real tar restores all public built bytes and hidden JSON, excluding generated JavaScript and env', () => {
    const root = recipient('recipient');
    restored = {root, ...restoreCandidate(root, output, sourceSha)};
    assert.deepEqual(collectInputs(root), collectInputs(producer));
    for (const file of restored.manifest.files) assert.deepEqual(fs.readFileSync(path.join(root, file.path)), fs.readFileSync(path.join(producer, file.path)));
    assert.equal(fs.existsSync(path.join(root, '.env')), false);
    assert.equal(fs.existsSync(path.join(root, '.docusaurus/materials-index/default/generated.js')), false);
  });
  const generated = '.docusaurus/materials-index/default/public.json';
  check('a missing generated input is a failure, never reduced coverage', () => {
    const file = path.join(restored.root, generated); const bytes = fs.readFileSync(file); fs.unlinkSync(file);
    assert.throws(() => verifyFiles(restored.root, restored.manifest), /missing|extra|JSON/i);
    fs.writeFileSync(file, bytes);
  });
  check('changed served JavaScript fails its real content checksum', () => {
    const file = path.join(restored.root, 'build/assets/js/main.js'); const bytes = fs.readFileSync(file); fs.appendFileSync(file, ' changed');
    assert.throws(() => verifyFiles(restored.root, restored.manifest), /changed candidate input/);
    fs.writeFileSync(file, bytes);
  });
  check('an unexpected new input cannot escape the producer manifest', () => {
    const file = path.join(restored.root, 'build/extra.html');fs.writeFileSync(file, 'unexpected');
    assert.throws(() => verifyFiles(restored.root, restored.manifest), /Candidate files/);fs.unlinkSync(file);
  });
  check('archive tampering fails before extraction', () => {
    const file = path.join(output, 'site.tar.gz');const bytes = fs.readFileSync(file);const changed = Buffer.from(bytes);changed[changed.length - 1] ^= 1;fs.writeFileSync(file, changed);
    const target = recipient('bad-archive');assert.throws(() => restoreCandidate(target, output, sourceSha), /archive checksum/);assert.equal(fs.existsSync(path.join(target, 'build')), false);fs.writeFileSync(file, bytes);
  });
  check('an artifact from another source SHA is rejected', () => assert.throws(() => restoreCandidate(recipient('wrong-source'), output, 'b'.repeat(40)), /source SHA/));
  check('a changed dependency lock is rejected', () => {
    fs.writeFileSync(path.join(restored.root, 'package-lock.json'), '{}');assert.throws(() => verifyFiles(restored.root, restored.manifest), /lock differs/);fs.copyFileSync(path.join(producer, 'package-lock.json'), path.join(restored.root, 'package-lock.json'));
  });
  check('a symbolic-link JSON input is rejected by packaging', () => {
    const link = path.join(producer, '.docusaurus/materials-index/default/link.json');fs.symlinkSync(path.join(producer, generated), link);assert.throws(() => collectInputs(producer), /Not a regular JSON/);fs.unlinkSync(link);
  });
  for (const name of ['line\nbreak.json', 'back\\slash.json']) check('invalid generated filenames fail before tar reads its file list', () => {
    const file = path.join(producer, '.docusaurus/materials-index/default', name);fs.writeFileSync(file, '{}');assert.throws(() => collectInputs(producer), /Unexpected generated input/);fs.unlinkSync(file);
  });
  check('public build inputs cannot contain an env file', () => {
    const file = path.join(producer, 'build/.env');fs.writeFileSync(file, 'private');assert.throws(() => collectInputs(producer), /Unexpected site input/);fs.unlinkSync(file);
  });
  check('the production search index is mandatory rather than a skipped browser check', () => {
    const file = path.join(producer, 'build/search-index.json');const bytes = fs.readFileSync(file);fs.unlinkSync(file);assert.throws(() => collectInputs(producer), /Missing required production input/);fs.writeFileSync(file, bytes);
  });
  for (const bad of ['../file', 'build/../file', '/build/file', 'build/.env', '.docusaurus/materials-index/default/.env.json', '.docusaurus/materials-index/default/.env.local.json', '.docusaurus/other/default/file.json', '.docusaurus/materials-index/default/file.js', '.docusaurus/explore-details/default/explore-detail-loaders.js', '.docusaurus/materials-index/default/nested/file.json']) check(`reject nonpublic path ${bad}`, () => assert.equal(allowedInput(bad), false));
  check('every generated folder a browser spec reads ships in the candidate', () => {
    const specs = fileURLToPath(new URL('../tests/e2e/', import.meta.url));
    const read = new Set();
    for (const name of fs.readdirSync(specs, {recursive: true})) {
      if (!/\.[cm]?[jt]s$/.test(name)) continue;
      const text = fs.readFileSync(path.join(specs, name), 'utf8');
      // Generated data is <plugin>/default/<file>, as one path or as join() parts.
      if (text.includes('.docusaurus')) for (const [, plugin] of text.matchAll(/['"`\/]([a-z][a-z0-9-]*)(?:['"]\s*,\s*['"]|\/)default(?=['"`\/])/g)) read.add(plugin);
    }
    assert.ok(read.has('materials-index') && read.has('explore-details'), 'the scan finds the generated folders specs read');
    assert.deepEqual([...read].filter((plugin) => !GENERATED.includes(plugin)), [], 'a browser spec reads generated JSON the shards never receive');
  });
  const proofs = plan.shards.map((item) => ({shard: item.shard, outcome: 'success', sourceSha, manifestSha256: control.manifestSha256, archiveSha256: control.archiveSha256, ids: item.ids, skippedIds: [], flakyIds: [], counts: {passed: item.ids.length, skipped: 0, flaky: 0}}));
  check('four successful proofs have the exact complete union', () => assert.deepEqual(validateGate(control, proofs, 'success', 'success'), {tests: 4, shards: 4, passed: 4, skipped: 0, flaky: 0}));
  check('existing runtime skips and successful retries remain explicit in the aggregate', () => {
    const reported = clone(proofs);reported[0].skippedIds = ['a'];reported[0].counts = {passed: 0, skipped: 1, flaky: 0};reported[1].flakyIds = ['b'];reported[1].counts = {passed: 0, skipped: 0, flaky: 1};
    assert.deepEqual(validateGate(control, reported, 'success', 'success'), {tests: 4, shards: 4, passed: 2, skipped: 1, flaky: 1});
  });
  check('outcome lists cannot invent a skipped identity', () => {
    const reported = clone(proofs);reported[0].skippedIds = ['outside'];assert.throws(() => validateGate(control, reported, 'success', 'success'), /Invalid reported test outcomes/);
  });
  check('missing proof fails', () => assert.throws(() => validateGate(control, proofs.slice(0, 3), 'success', 'success'), /Missing or extra/));
  check('duplicated shard cannot replace a missing shard', () => assert.throws(() => validateGate(control, [...proofs.slice(0, 3), proofs[0]], 'success', 'success'), /duplicate shard/));
  for (const state of ['failure', 'cancelled', 'skipped', '']) check(`${state || 'absent'} shard proof fails`, () => {
    const broken = clone(proofs);broken[2].outcome = state;assert.throws(() => validateGate(control, broken, 'success', 'success'), /did not succeed/);
  });
  for (const build of ['success', 'failure', 'cancelled', 'skipped']) for (const shards of ['success', 'failure', 'cancelled', 'skipped']) check(`dependency results ${build}/${shards}`, () => {
    if (build === 'success' && shards === 'success') assert.doesNotThrow(() => validateGate(control, proofs, build, shards));
    else assert.throws(() => validateGate(control, proofs, build, shards), /must succeed/);
  });
  for (const field of ['sourceSha', 'manifestSha256', 'archiveSha256']) check(`a different ${field} cannot pass the gate`, () => {
    const broken = clone(proofs);broken[1][field] = '0'.repeat(field === 'sourceSha' ? 40 : 64);assert.throws(() => validateGate(control, broken, 'success', 'success'), /same candidate/);
  });
  for (const ids of [[], ['b', 'b'], ['outside']]) check(`missing/duplicate/extra executed identities ${ids}`, () => {
    const broken = clone(proofs);broken[1].ids = ids;assert.throws(() => validateGate(control, broken, 'success', 'success'), /identity/);
  });
  check('a broken four-way plan is rejected before any browser runs', () => {
    const broken = clone(plan);broken.shards[3].ids = ['a'];assert.throws(() => validatePlan(broken), /duplicate identity/);
  });
  const report = {errors: [], suites: [{specs: [{id: 'real-test', file: 'real.spec.ts', title: 'actual test', tests: [{projectId: '', status: 'expected', results: [{status: 'passed'}]}]}]}]};
  check('a completed report supplies actual test identities', () => assert.deepEqual(testIds(report, true), ['real-test|']));
  check('list-only output cannot masquerade as executed acceptance', () => {
    const listed = clone(report);listed.suites[0].specs[0].tests[0].results = [];assert.throws(() => testIds(listed, true), /unexecuted test/);
  });
  check('an unexpected failing test is rejected despite a success-shaped wrapper', () => {
    const failed = clone(report);failed.suites[0].specs[0].tests[0].status = 'unexpected';assert.throws(() => testIds(failed, true), /did not complete successfully/);
  });
  check('existing explicit runtime skips remain reported rather than reclassified', () => {
    const skipped = clone(report);skipped.suites[0].specs[0].tests[0] = {projectId: '', status: 'skipped', results: [{status: 'skipped'}]};assert.deepEqual(testIds(skipped, true), ['real-test|']);
  });
  check('the actual proof CLI records an executed shard and rejects a subsequently changed fixture', () => {
    const cliIds = ['run-one|', 'run-two|', 'run-three|', 'run-four|'];
    const cliPlan = {ids: cliIds, shards: cliIds.map((id, index) => ({shard: index + 1, ids: [id]}))};
    const cliProducer = fixture('cli-producer');const cliOutput = path.join(temporary, 'cli-candidate');
    createCandidate(cliProducer, cliOutput, sourceSha, cliPlan);
    const cliRecipient = recipient('cli-recipient');restoreCandidate(cliRecipient, cliOutput, sourceSha);
    const actualReport = clone(report);actualReport.suites[0].specs[0].id = 'run-one';
    const reportFile = path.join(temporary, 'executed-report.json');fs.writeFileSync(reportFile, JSON.stringify(actualReport));
    const proofFile = path.join(temporary, 'proof', 'shard-1.json');
    const cli = fileURLToPath(new URL('./ci-e2e-artifact.mjs', import.meta.url));
    const args = [cli, 'proof', '--input', cliOutput, '--report', reportFile, '--shard', '1', '--outcome', 'success', '--out', proofFile];
    const run = () => spawnSync(process.execPath, args, {cwd: cliRecipient, encoding: 'utf8'});
    assert.equal(run().status, 0);assert.deepEqual(JSON.parse(fs.readFileSync(proofFile)).ids, ['run-one|']);
    fs.appendFileSync(path.join(cliRecipient, generated), ' changed');
    const failed = run();assert.equal(failed.status, 1);assert.match(failed.stderr, /changed candidate input/);
    assert.equal(JSON.parse(fs.readFileSync(proofFile)).outcome, 'failure');
  });
  check('the actual CLI fails closed through a symlink and a path containing spaces', () => {
    const aliasDirectory = path.join(temporary, 'entry with spaces');fs.mkdirSync(aliasDirectory);
    const alias = path.join(aliasDirectory, 'tool.mjs');fs.symlinkSync(fileURLToPath(new URL('./ci-e2e-artifact.mjs', import.meta.url)), alias);
    const result = spawnSync(process.execPath, [alias, 'gate', '--input', temporary, '--build', 'skipped', '--shards', 'success'], {encoding: 'utf8'});
    assert.equal(result.status, 1);assert.match(result.stderr, /Build and every shard must succeed/);
  });
  console.log(`CI artifact/gate checks passed: ${checks}; real tar round-trip, input mutations and synthetic shard/dependency controls. No hosted runner or browser was exercised.`);
} finally { fs.rmSync(temporary, {recursive: true, force: true}); }
