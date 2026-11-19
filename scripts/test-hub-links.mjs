import assert from 'node:assert/strict';
import {openWorkspace, plan, localToday} from './lib/change-requests/index.mjs';
const root = new URL('..', import.meta.url).pathname;
const sourceWorkspace = openWorkspace(root);
const row = [...sourceWorkspace.rows.values()].find((candidate) => candidate.item.kind === 'hub' && candidate.item.links?.documentation);
assert.ok(row, 'a hub with a typed documentation link exists');
const next = 'https://example.org/official-product-documentation';
const request = {
  version: 1, id: '2026-11-02-test-hub-link-update', title: 'Test updating a hub’s typed documentation link', actor: {kind: 'human', name: 'test'}, rationale: 'An official product documentation link can change independently of its hub page’s cost and access facts.',
  operations: [{op: 'update', id: row.id, set: {'links.documentation': next}, expect: {'links.documentation': row.item.links.documentation}, evidence: {url: next, checked: localToday(), quote: 'Official product documentation and getting started guide.'}}],
};
const originalPage = sourceWorkspace.pageText(sourceWorkspace.pageOf(row));
const changed = plan(request, root, {workspace: sourceWorkspace});
assert.equal(changed.ok, true, changed.errors.join('\n'));
assert.equal(changed.workspace.rows.get(row.id).item.links.documentation, next);
assert.equal(changed.workspace.rows.get(row.id).item.linksChecked, localToday());
assert.equal(changed.workspace.pageText(changed.workspace.pageOf(row)), originalPage, 'typed links do not rewrite front matter or restamp the whole page');
assert.ok(changed.files.some((file) => file.rel === row.shelf.rel), 'the canonical shelf record carries the link');
assert.ok(!changed.files.some((file) => file.rel === sourceWorkspace.pageOf(row).rel));
assert.equal(plan(request, root, {workspace: sourceWorkspace}).outcomes[0].status, 'already', 'replay changes nothing');
function refuses(mutator, expected, options = {}) {
  const bad = structuredClone(request); mutator(bad.operations[0], bad);
  const result = plan(bad, root, options);
  assert.equal(result.ok, false);
  assert.match(result.errors.join('\n'), expected);
  assert.equal(result.files.length, 0, 'invalid link updates expose no writable files');
}
refuses((op) => {delete op.expect;}, /expect/);
refuses((op) => {op.expect['links.documentation'] = 'https://example.org/stale';}, /expected/);
refuses((op) => {delete op.evidence;}, /needs evidence/);
refuses((op) => {op.evidence.checked = '1900-01-01';}, /newer check exists/);
refuses((op) => {op.set['links.documentation'] = 'javascript:alert(1)';}, /https/);
refuses((op) => {op.set = {'links.unregistered': next};}, /not a field|front-matter keys/);
refuses((op, r) => {r.actor.kind = 'agent'; delete op.evidence.quote;}, /quote is required/);
const emptyWorkspace = openWorkspace(root);
const existing = emptyWorkspace.rows.get(row.id);
const kinds = Object.keys(existing.item.links);
const removal = structuredClone(request);
removal.operations[0].set = {};
removal.operations[0].unset = kinds.map((kind) => `links.${kind}`);
removal.operations[0].expect = Object.fromEntries(kinds.map((kind) => [`links.${kind}`, existing.item.links[kind]]));
const removed = plan(removal, root, {workspace: emptyWorkspace});
assert.equal(removed.ok, true, removed.errors.join('\n'));
assert.equal(removed.workspace.rows.get(row.id).item.links, undefined);
assert.equal(removed.workspace.rows.get(row.id).item.linksChecked, undefined, 'removing the final typed link leaves no orphan timestamp');
console.log('Hub typed-link tests passed: canonical placement, guarded evidence, URL/kind validation, page preservation, removal and replay.');
