// Deterministic audit transport/schema and real CLI controls. No registry calls.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {validateAuditResult} from './validate-dependency-risk.mjs';

let checks = 0;
const check = (label, work) => { work(); checks++; };
const copy = (value) => JSON.parse(JSON.stringify(value));
const empty = {auditReportVersion: 2, vulnerabilities: {}, metadata: {vulnerabilities: {info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0}}};
const known = copy(empty);
known.vulnerabilities.example = {name: 'example', severity: 'high', via: [{source: 1138808, severity: 'high'}]};
known.metadata.vulnerabilities.high = 1; known.metadata.vulnerabilities.total = 1;
const result = (report, status = 0) => ({status, signal: null, stdout: JSON.stringify(report), stderr: ''});
const rejected = (report, pattern = /npm audit/) => assert.throws(() => validateAuditResult(result(report)), pattern);

check('valid clean exit zero', () => assert.deepEqual(validateAuditResult(result(empty)), empty));
check('a real vulnerable report may exit one', () => assert.deepEqual(validateAuditResult(result(known, 1)), known));
check('audit-level configuration may leave a vulnerable report at exit zero', () => assert.deepEqual(validateAuditResult(result(known, 0)), known));
check('spawn failure cannot be a clean audit', () => assert.throws(() => validateAuditResult({...result(empty), error: new Error('ENOENT')}), /could not start/));
check('a signal cannot be a completed audit', () => assert.throws(() => validateAuditResult({...result(empty), status: null, signal: 'SIGTERM'}), /signal/));
for (const status of [null, 2, 127]) check(`exit ${status} is not an audit result`, () => assert.throws(() => validateAuditResult(result(known, status)), /did not complete/));
for (const stdout of ['', '{', 'undefined']) check('malformed JSON', () => assert.throws(() => validateAuditResult({...result(empty), stdout}), /valid JSON/));
for (const report of [null, [], {}, {error: {code: 'E503', summary: 'Registry audit endpoint unavailable'}}, {...empty, error: null}]) check('error or absent report cannot be clean', () => rejected(report));
for (const change of [
  (x) => delete x.auditReportVersion,
  (x) => { x.auditReportVersion = 1; },
  (x) => delete x.vulnerabilities,
  (x) => { x.vulnerabilities = []; },
  (x) => delete x.metadata,
  (x) => { x.metadata = []; },
  (x) => delete x.metadata.vulnerabilities,
  (x) => { x.metadata.vulnerabilities = []; },
  (x) => delete x.metadata.vulnerabilities.low,
  (x) => { x.metadata.vulnerabilities.total = '0'; },
  (x) => { x.metadata.vulnerabilities.total = -1; },
  (x) => { x.metadata.vulnerabilities.high = 0.5; },
  (x) => { x.metadata.vulnerabilities.total = 1; },
]) check('incomplete or inconsistent clean report', () => { const changed = copy(empty); change(changed); rejected(changed); });
for (const change of [
  (x) => { x.vulnerabilities.example = null; },
  (x) => delete x.vulnerabilities.example.name,
  (x) => { x.vulnerabilities.example.severity = 'unknown'; },
  (x) => delete x.vulnerabilities.example.via,
  (x) => { x.vulnerabilities.example.via = []; },
  (x) => { x.vulnerabilities.example.via = [null]; },
  (x) => { x.vulnerabilities.example.via = ['missing']; },
  (x) => { x.vulnerabilities.example.via = ['example']; },
  (x) => { x.vulnerabilities.example.via = [{source: '1138808', severity: 'high'}]; },
  (x) => { x.vulnerabilities.example.via = [{source: 0, severity: 'high'}]; },
  (x) => { x.vulnerabilities.example.via = [{source: 1138808}]; },
  (x) => { x.vulnerabilities.example.via = [{source: 1138808, severity: 'critical'}]; },
  (x) => { x.metadata.vulnerabilities.high = 0; x.metadata.vulnerabilities.low = 1; },
  (x) => { x.metadata.vulnerabilities.high = 0; x.metadata.vulnerabilities.total = 0; },
]) check('incomplete vulnerable report cannot bypass advisory policy', () => { const changed = copy(known); change(changed); rejected(changed); });
check('an error exit without vulnerable dependencies is not a clean report', () => assert.throws(() => validateAuditResult(result(empty, 1)), /failed without/));
check('normal transitive references and cycles remain supported', () => {
  const transitive = copy(known);
  transitive.vulnerabilities.dependent = {name: 'dependent', severity: 'high', via: ['example']};
  transitive.vulnerabilities.example.via.push('dependent');
  transitive.metadata.vulnerabilities.high = 2; transitive.metadata.vulnerabilities.total = 2;
  assert.deepEqual(validateAuditResult(result(transitive, 1)), transitive);
});

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'ai4se audit CLI with spaces '));
try {
  const cli = path.join(temporary, 'validate dependency risk.mjs');
  fs.copyFileSync(fileURLToPath(new URL('./validate-dependency-risk.mjs', import.meta.url)), cli);
  const bin = path.join(temporary, 'fake npm'); fs.mkdirSync(bin);
  const fixture = path.join(temporary, 'audit fixture.json');
  fs.writeFileSync(path.join(bin, 'npm'), `#!/usr/bin/env node\nconst fs = require('node:fs');\nconst assert = require('node:assert/strict');\nassert.deepEqual(process.argv.slice(2), ['audit', '--json']);\nconst fixture = JSON.parse(fs.readFileSync(process.env.AI4SE_AUDIT_TEST_FIXTURE, 'utf8'));\nprocess.stdout.write(JSON.stringify(fixture.report));\nif (fixture.signal) process.kill(process.pid, fixture.signal);\nelse process.exitCode = fixture.status;\n`, {mode: 0o755});
  const run = (report, status, signal) => {
    fs.writeFileSync(fixture, JSON.stringify({report, status, signal}));
    return spawnSync(process.execPath, [cli], {encoding: 'utf8', env: {...process.env, AI4SE_AUDIT_TEST_FIXTURE: fixture, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}`}});
  };
  check('the real CLI runs from decoded spaced paths and reports a valid clean audit', () => {
    const actual = run(empty, 0); assert.equal(actual.status, 0, actual.stderr); assert.match(actual.stdout, /0 vulnerable dependencies/); assert.match(actual.stdout, /No unexpected advisory/);
  });
  check('the real registry-error false-green is rejected', () => {
    const actual = run({error: {code: 'E503', summary: 'Registry audit endpoint unavailable'}}, 1); assert.equal(actual.status, 1); assert.match(actual.stderr, /error response/); assert.doesNotMatch(actual.stdout, /No unexpected|Only documented/);
  });
  check('a failed no-vulnerability exit is rejected by the real CLI', () => { const actual = run(empty, 1); assert.equal(actual.status, 1); assert.match(actual.stderr, /failed without/); });
  check('a valid accepted vulnerable report with npm exit one reaches unchanged policy', () => { const actual = run(known, 1); assert.equal(actual.status, 0, actual.stderr); assert.match(actual.stdout, /1 vulnerable dependencies/); });
  check('a new source remains a real policy failure', () => { const changed = copy(known); changed.vulnerabilities.example.via[0].source = 9999999; const actual = run(changed, 1); assert.equal(actual.status, 1); assert.match(actual.stderr, /unexpected advisory source\(s\): 9999999/); });
  check('critical dependency severity still fails even for an accepted source', () => { const changed = copy(known); changed.vulnerabilities.example.severity = 'critical'; changed.metadata.vulnerabilities.high = 0; changed.metadata.vulnerabilities.critical = 1; const actual = run(changed, 1); assert.equal(actual.status, 1); assert.match(actual.stderr, /critical severity/); });
  check('a signal fails through the real CLI', () => { const actual = run(empty, 0, 'SIGTERM'); assert.equal(actual.status, 1); assert.match(actual.stderr, /signal/); });
  check('npm absence fails through the real CLI', () => { const actual = spawnSync(process.execPath, [cli], {encoding: 'utf8', env: {...process.env, PATH: path.join(temporary, 'missing')}}); assert.equal(actual.status, 1); assert.match(actual.stderr, /could not start/); });
  check('importing the validator does not invoke npm', () => { const actual = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(cli).href)});`], {encoding: 'utf8', env: {...process.env, PATH: path.join(temporary, 'missing')}}); assert.equal(actual.status, 0, actual.stderr); assert.equal(actual.stdout, ''); assert.equal(actual.stderr, ''); });
} finally { fs.rmSync(temporary, {recursive: true, force: true}); }
console.log(`dependency audit — ${checks} deterministic transport, schema and CLI checks passed; no registry requests`);
