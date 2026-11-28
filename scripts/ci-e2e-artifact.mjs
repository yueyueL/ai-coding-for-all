import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// One producer's static site and public fixture JSON, shared by every shard.
// No dependency cache, generated JavaScript or environment file is an input.
export const SHARDS = 4;
// Every plugin whose generated JSON a browser spec reads. A spec that reads
// any other plugin's output lists on the producer, which built it, and fails
// every shard's discovery (2026-10-22: explore-details and tool-experiences;
// 2026-10-27: entity-pages, whose entity-makers.json landscape-card-words
// reads for the cards' "Made by").
// scripts/test-ci-e2e-artifact.mjs checks tests/e2e against this list.
// opportunity-pages since 2026-11-28: the Navigator's Anywhere-on-Earth browser test reads its catalogue.
export const GENERATED = ['materials-index', 'explore-pages', 'explore-details', 'time-pages', 'tool-experiences', 'entity-pages', 'opportunity-pages'];
const GENERATED_JSON = new RegExp(`^\\.docusaurus/(?:${GENERATED.join('|')})/default/[^/]+\\.json$`);
const MANIFEST = 'ci-e2e-manifest.json';
const CONTROL = 'ci-e2e-plan.json';
const ARCHIVE = 'site.tar.gz';
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, value) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`); };
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
const sameSet = (actual, expected, label) => {
  requireThat(new Set(actual).size === actual.length, `${label}: duplicate identity`);
  requireThat(actual.length === expected.length && actual.every((id) => expected.includes(id)), `${label}: missing or extra identity`);
};

export function allowedInput(name) {
  if (name.includes('\\') || name.split('/').some((part) => !part || part === '.' || part === '..') || /[\r\n\0]/.test(name)) return false;
  if (name.split('/').some((part) => /^(?:\.env(?:\.|$)|\.git$|\.cache$|node_modules$)/.test(part))) return false;
  return name.startsWith('build/') || GENERATED_JSON.test(name);
}

export function collectInputs(root) {
  const names = [];
  const walk = (relative) => {
    for (const entry of fs.readdirSync(path.join(root, relative), {withFileTypes: true})) {
      const name = `${relative}/${entry.name}`;
      requireThat(!entry.isSymbolicLink(), `Symbolic link is not a site input: ${name}`);
      if (entry.isDirectory()) walk(name);
      else { requireThat(entry.isFile() && allowedInput(name), `Unexpected site input: ${name}`); names.push(name); }
    }
  };
  walk('build');
  for (const plugin of GENERATED) {
    const directory = `.docusaurus/${plugin}/default`;
    const json = fs.readdirSync(path.join(root, directory)).filter((name) => name.endsWith('.json'));
    requireThat(json.length > 0, `No public generated JSON in ${directory}`);
    for (const name of json) {
      const relative = `${directory}/${name}`;
      requireThat(allowedInput(relative), `Unexpected generated input: ${relative}`);
      requireThat(fs.lstatSync(path.join(root, relative)).isFile(), `Not a regular JSON input: ${relative}`);
      names.push(relative);
    }
  }
  for (const required of ['build/build-info.json', 'build/search-index.json']) requireThat(names.includes(required), `Missing required production input: ${required}`);
  return names.sort();
}

function reportTests(report) {
  requireThat(Array.isArray(report.suites) && (report.errors ?? []).length === 0, 'Playwright collection/report errors');
  const entries = [];
  const visit = (suites) => {
    for (const suite of suites) {
      for (const spec of suite.specs ?? []) for (const test of spec.tests) entries.push({spec, test, id: `${spec.id}|${test.projectId ?? test.projectName ?? ''}`});
      visit(suite.suites ?? []);
    }
  };
  visit(report.suites);
  return entries;
}

export function testIds(report, executed = false) {
  const ids = [];
  for (const {spec, test, id} of reportTests(report)) {
    requireThat(spec.id && !ids.includes(id), 'Missing or duplicate Playwright test ID');
    if (executed) {
      requireThat(['expected', 'flaky', 'skipped'].includes(test.status), `Test did not complete successfully: ${spec.file}: ${spec.title}`);
      requireThat(test.results?.length > 0, `Listed but unexecuted test: ${spec.file}: ${spec.title}`);
    }
    ids.push(id);
  }
  requireThat(ids.length > 0, 'No Playwright tests discovered');
  return ids.sort();
}

export function validatePlan(plan) {
  requireThat(Array.isArray(plan?.ids) && plan.ids.length > 0, 'Missing complete test plan');
  requireThat(plan.shards?.length === SHARDS, 'Expected exactly four shard plans');
  const combined = [];
  for (let index = 0; index < SHARDS; index++) {
    const item = plan.shards[index];
    requireThat(item.shard === index + 1 && item.ids.length > 0, 'Missing, unordered or empty shard plan');
    combined.push(...item.ids);
  }
  sameSet(combined, plan.ids, 'Complete shard union');
}

function listPlan(root, shard = null) {
  const args = ['node_modules/@playwright/test/cli.js', 'test', '--list', '--reporter=json', '--workers=1'];
  if (shard !== null) args.push(`--shard=${shard}/${SHARDS}`);
  return testIds(JSON.parse(execFileSync(process.execPath, args, {cwd: root, env: {...process.env, CI: '1'}, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8'})));
}

function checkSource(root, sourceSha) {
  requireThat(/^[a-f0-9]{40}$/.test(sourceSha ?? ''), 'An exact workflow source SHA is required');
  requireThat(execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim() === sourceSha, 'Checkout differs from workflow source SHA');
  execFileSync('git', ['diff', '--quiet', 'HEAD', '--'], {cwd: root});
}

export function createCandidate(root, output, sourceSha, plan) {
  validatePlan(plan);
  requireThat(readJson(path.join(root, 'build/build-info.json')).sha === sourceSha, 'Built site differs from source SHA');
  fs.mkdirSync(output, {recursive: true});
  const files = collectInputs(root).map((name) => {
    const content = fs.readFileSync(path.join(root, name));
    return {path: name, bytes: content.length, sha256: sha(content)};
  });
  const manifest = {version: 1, sourceSha, lockSha256: sha(fs.readFileSync(path.join(root, 'package-lock.json'))), files, plan};
  // Tar reads an explicit file list. Hidden JSON is deliberately included;
  // adding include-hidden-files to a broad checkout upload is not equivalent.
  const manifestFile = path.join(output, MANIFEST);
  writeJson(manifestFile, manifest);
  const inputList = path.join(output, 'inputs.txt');
  fs.writeFileSync(inputList, `${files.map((file) => file.path).join('\n')}\n`);
  // Separate append avoids BSD/GNU differences in how -T interacts with -C.
  const unpacked = path.join(output, 'site.tar');
  execFileSync('tar', ['-cf', unpacked, '-C', root, '-T', inputList]);
  execFileSync('tar', ['-rf', unpacked, '-C', output, MANIFEST]);
  execFileSync('gzip', ['-6', '-f', unpacked]);
  fs.unlinkSync(inputList);
  const control = {version: 1, sourceSha, manifestSha256: sha(fs.readFileSync(manifestFile)), archiveSha256: sha(fs.readFileSync(path.join(output, ARCHIVE))), plan};
  writeJson(path.join(output, CONTROL), control);
  fs.unlinkSync(manifestFile); // The manifest is already inside the archive.
  return control;
}

function validateControl(control) {
  requireThat(control.version === 1 && /^[a-f0-9]{40}$/.test(control.sourceSha) &&
    /^[a-f0-9]{64}$/.test(control.manifestSha256) && /^[a-f0-9]{64}$/.test(control.archiveSha256), 'Invalid candidate control');
  validatePlan(control.plan);
}

export function verifyFiles(root, manifest) {
  requireThat(manifest.version === 1 && /^[a-f0-9]{40}$/.test(manifest.sourceSha), 'Invalid candidate manifest');
  validatePlan(manifest.plan);
  const names = manifest.files.map((file) => file.path);
  requireThat(names.every(allowedInput), 'Unexpected path in candidate manifest');
  sameSet(collectInputs(root), names, 'Candidate files');
  requireThat(sha(fs.readFileSync(path.join(root, 'package-lock.json'))) === manifest.lockSha256, 'Dependency lock differs from producer');
  for (const file of manifest.files) {
    const target = path.join(root, file.path);
    requireThat(fs.lstatSync(target).isFile(), `Not a regular input: ${file.path}`);
    const content = fs.readFileSync(target);
    requireThat(content.length === file.bytes && sha(content) === file.sha256, `Missing or changed candidate input: ${file.path}`);
  }
  requireThat(readJson(path.join(root, 'build/build-info.json')).sha === manifest.sourceSha, 'Restored build differs from source SHA');
}

export function restoreCandidate(root, input, expectedSha) {
  const control = readJson(path.join(input, CONTROL));
  validateControl(control);
  requireThat(control.sourceSha === expectedSha, 'Candidate source SHA differs from checkout');
  const archive = path.join(input, ARCHIVE);
  requireThat(sha(fs.readFileSync(archive)) === control.archiveSha256, 'Candidate archive checksum differs');
  const manifestBytes = execFileSync('tar', ['-xOzf', archive, MANIFEST], {maxBuffer: 8 * 1024 * 1024});
  requireThat(sha(manifestBytes) === control.manifestSha256, 'Candidate manifest checksum differs');
  const manifest = JSON.parse(manifestBytes);
  requireThat(manifest.sourceSha === expectedSha && JSON.stringify(manifest.plan) === JSON.stringify(control.plan), 'Candidate plan/source differs');
  validatePlan(control.plan);
  const names = execFileSync('tar', ['-tzf', archive], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024}).trim().split('\n');
  requireThat(manifest.files.every((file) => allowedInput(file.path)), 'Unexpected archive path');
  sameSet(names, [...manifest.files.map((file) => file.path), MANIFEST], 'Archive members');
  const listing = execFileSync('tar', ['-tvzf', archive], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024}).trim().split('\n');
  requireThat(listing.every((line) => line.startsWith('-')), 'Archive contains a link or non-file member');
  execFileSync('tar', ['-xzf', archive, '-C', root]);
  fs.unlinkSync(path.join(root, MANIFEST));
  verifyFiles(root, manifest);
  return {control, manifest};
}

export function validateGate(plan, proofs, buildResult, shardResult) {
  requireThat(buildResult === 'success' && shardResult === 'success', 'Build and every shard must succeed');
  validateControl(plan);
  requireThat(proofs.length === SHARDS, 'Missing or extra shard proof');
  const seen = new Set();
  const combined = [];
  let skipped = 0;
  let flaky = 0;
  for (const proof of proofs) {
    requireThat(Number.isInteger(proof.shard) && proof.shard >= 1 && proof.shard <= SHARDS && !seen.has(proof.shard), 'Missing or duplicate shard proof');
    seen.add(proof.shard);
    requireThat(proof.outcome === 'success', `Shard ${proof.shard} did not succeed`);
    requireThat(proof.sourceSha === plan.sourceSha && proof.manifestSha256 === plan.manifestSha256 && proof.archiveSha256 === plan.archiveSha256, 'Shards did not test the same candidate');
    sameSet(proof.ids, plan.plan.shards[proof.shard - 1].ids, `Shard ${proof.shard}`);
    for (const list of [proof.skippedIds, proof.flakyIds]) requireThat(Array.isArray(list) && new Set(list).size === list.length && list.every((id) => proof.ids.includes(id)), 'Invalid reported test outcomes');
    requireThat(!proof.skippedIds.some((id) => proof.flakyIds.includes(id)), 'Conflicting reported test outcomes');
    requireThat(proof.counts?.passed === proof.ids.length - proof.skippedIds.length - proof.flakyIds.length &&
      proof.counts.skipped === proof.skippedIds.length && proof.counts.flaky === proof.flakyIds.length, 'Reported outcome counts differ');
    skipped += proof.skippedIds.length;
    flaky += proof.flakyIds.length;
    combined.push(...proof.ids);
  }
  sameSet(combined, plan.plan.ids, 'Complete reported test union');
  return {tests: combined.length, shards: seen.size, passed: combined.length - skipped - flaky, skipped, flaky};
}

function argsFrom(argv) {
  const [command, ...words] = argv;
  const args = {};
  for (let index = 0; index < words.length; index += 2) {
    requireThat(words[index]?.startsWith('--') && words[index + 1], 'Expected --option value');
    args[words[index].slice(2)] = words[index + 1];
  }
  return {command, args};
}

export function main(argv = process.argv.slice(2)) {
  const {command, args} = argsFrom(argv);
  const root = process.cwd();
  if (command === 'pack') {
    checkSource(root, args.sha);
    const plan = {ids: listPlan(root), shards: Array.from({length: SHARDS}, (_, index) => ({shard: index + 1, ids: listPlan(root, index + 1)}))};
    const control = createCandidate(root, path.resolve(args.out), args.sha, plan);
    console.log(`Packaged one candidate for ${control.plan.ids.length} tests across four shards.`);
  } else if (command === 'verify') {
    checkSource(root, args.sha);
    const {control} = restoreCandidate(root, path.resolve(args.input), args.sha);
    const shard = Number(args.shard);
    requireThat(Number.isInteger(shard) && shard >= 1 && shard <= SHARDS, 'Invalid shard');
    sameSet(listPlan(root, shard), control.plan.shards[shard - 1].ids, 'Restored shard discovery');
    console.log(`Verified identical candidate and complete discovery for shard ${shard}.`);
  } else if (command === 'proof') {
    const control = readJson(path.join(path.resolve(args.input), CONTROL));
    validateControl(control);
    const proof = {shard: Number(args.shard), outcome: args.outcome, sourceSha: control.sourceSha, manifestSha256: control.manifestSha256, archiveSha256: control.archiveSha256, ids: [], skippedIds: [], flakyIds: [], counts: {passed: 0, skipped: 0, flaky: 0}};
    try {
      requireThat(args.outcome === 'success', `Browser step ${args.outcome || 'did not run'}`);
      const bytes = execFileSync('tar', ['-xOzf', path.join(path.resolve(args.input), ARCHIVE), MANIFEST], {maxBuffer: 8 * 1024 * 1024});
      requireThat(sha(bytes) === control.manifestSha256, 'Candidate manifest changed after testing');
      verifyFiles(root, JSON.parse(bytes));
      const report = readJson(path.resolve(args.report));
      proof.ids = testIds(report, true);
      proof.skippedIds = reportTests(report).filter(({test}) => test.status === 'skipped').map(({id}) => id).sort();
      proof.flakyIds = reportTests(report).filter(({test}) => test.status === 'flaky').map(({id}) => id).sort();
      proof.counts = {passed: proof.ids.length - proof.skippedIds.length - proof.flakyIds.length, skipped: proof.skippedIds.length, flaky: proof.flakyIds.length};
      sameSet(proof.ids, control.plan.shards[proof.shard - 1].ids, 'Reported shard identities');
    } catch (error) { proof.outcome = 'failure'; proof.error = error.message; }
    writeJson(path.resolve(args.out), proof);
    requireThat(proof.outcome === 'success', proof.error ?? 'Shard proof failed');
  } else if (command === 'gate') {
    requireThat(args.build === 'success' && args.shards === 'success', 'Build and every shard must succeed');
    const input = path.resolve(args.input);
    const control = readJson(path.join(input, CONTROL));
    const files = fs.readdirSync(input).filter((name) => /^shard-.*\.json$/.test(name));
    const result = validateGate(control, files.map((name) => readJson(path.join(input, name))), args.build, args.shards);
    console.log(`All ${result.shards} shards passed on the same build: ${result.tests} completed identities (${result.passed} passed, ${result.flaky} flaky, ${result.skipped} runtime skipped), exact union, no duplicates.`);
  } else throw new Error('Use pack, verify, proof or gate');
}

if (process.argv[1] && fs.existsSync(process.argv[1]) &&
    fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
