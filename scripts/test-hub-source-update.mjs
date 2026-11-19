import assert from 'node:assert/strict';
import {localToday, openWorkspace, plan} from './lib/change-requests/index.mjs';

const root = new URL('..', import.meta.url).pathname;
const ws = openWorkspace(root);
const row = [...ws.rows.values()].find((entry) => entry.item.kind === 'hub' && /^https:\/\//.test(ws.pageOf(entry)?.fm.source ?? ''));
assert.ok(row, 'a hub record with an official source is available');
const page = ws.pageOf(row);
const oldSource = page.fm.source;
const replacement = new URL('/maintenance-source-regression', oldSource).href;
const request = {
  version: 1, id: '2026-11-02-test-hub-source-update', title: 'Correct a moved official source',
  actor: {kind: 'human', name: 'test'}, rationale: 'A provider can move its source without moving this site’s guide; keep the correction guarded and evidenced.',
  operations: [{op: 'update', id: row.id, set: {source: replacement}, expect: {source: oldSource}, evidence: {url: replacement, checked: localToday(), quote: 'The current official application information.'}}],
};
const first = plan(request, root, {workspace: ws});
assert.equal(first.ok, true, first.errors.join('\n'));
assert.equal(first.workspace.pageOf(first.workspace.rows.get(row.id)).fm.source, replacement);
assert.ok(first.files.some((file) => file.rel === page.rel), 'the page is included in the write receipt');
assert.equal(first.workspace.pageOf(first.workspace.rows.get(row.id)).fm.last_checked, page.fm.last_checked, 'changing one source does not certify every page claim');
assert.equal(plan(request, root, {workspace: ws}).outcomes[0].status, 'already', 'replaying the correction changes nothing');

for (const [name, mutate, error] of [
  ['a blind source overwrite', (op) => {delete op.expect;}, /expect/],
  ['a stale source overwrite', (op) => {op.expect.source = 'https://example.org/old';}, /expected|expect/],
  ['a source without evidence', (op) => {delete op.evidence;}, /needs evidence/],
  ['a script URL', (op) => {op.set.source = 'javascript:alert(1)';}, /source/],
  ['an object URL', (op) => {op.set.source = {href: replacement};}, /source/],
]) {
  const bad = structuredClone(request);
  mutate(bad.operations[0]);
  const result = plan(bad, root);
  assert.equal(result.ok, false, name);
  assert.equal(result.files.length, 0, `${name}: cannot write malformed/stale content`);
  assert.match(result.errors.join('\n'), error, name);
}
const unattended = structuredClone(request);
unattended.actor.kind = 'agent';
delete unattended.operations[0].evidence.quote;
assert.equal(plan(unattended, root).ok, false, 'an unattended source update still needs an official quote');
console.log('Hub source update tests passed: guarded source replacement, replay, page receipt, evidence and URL validation.');
