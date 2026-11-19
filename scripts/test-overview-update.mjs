import assert from 'node:assert/strict';
import {plan, openWorkspace} from './lib/change-requests/index.mjs';
import {skeleton} from './lib/maintenance-worklist.mjs';
import {rewriteRowReferences} from './lib/change-requests/references.mjs';
import {retireExtras} from './lib/change-requests/ops.mjs';

const root = new URL('..', import.meta.url).pathname;
const shelf = 'tools/terminal-desktop-agents';
const proposal = skeleton(root, 'update', {shelf, overview: true});
proposal.id = '2026-11-03-test-overview';
proposal.actor = {kind: 'human', name: 'test'};
proposal.rationale = 'Category representation must be an independent, guarded editorial decision.';
proposal.operations[0].reason = 'Review a usable terminal workflow independently of specialist task starts.';
proposal.operations[0].set.overview = ['qwen-code', 'gemini-cli'];
const ws = openWorkspace(root);
const before = structuredClone(ws.shelves.get(shelf).shelf);
const result = plan(proposal, root, {workspace: ws});
assert.equal(result.ok, true, result.errors.join('\n'));
assert.deepEqual(ws.shelves.get(shelf).shelf.intents, before.intents, 'overview does not rewrite task recommendations');
assert.deepEqual(ws.shelves.get(shelf).shelf.items, before.items, 'overview does not rewrite facts or Featured');
assert.equal(plan(proposal, root, {workspace: ws}).outcomes[0].status, 'already');

for (const [name, mutate, error] of [
  ['unattended selection', (p) => {p.actor.kind = 'agent';}, /unattended/],
  ['blind update', (p) => {delete p.operations[0].expect;}, /expect/],
  ['stale selection', (p) => {p.operations[0].expect.overview = ['outdated-id'];}, /expect/],
  ['foreign row', (p) => {p.operations[0].set.overview = ['chatgpt'];}, /live row on this shelf/],
  ['withdrawn row', (p) => {p.operations[0].set.overview = ['swe-agent'];}, /live row on this shelf/],
  ['duplicate row', (p) => {p.operations[0].set.overview = ['qwen-code', 'qwen-code'];}, /unique/],
  ['oversized list', (p) => {p.operations[0].set.overview = Array(21).fill('qwen-code');}, /twenty/],
  ['malformed list', (p) => {p.operations[0].set.overview = 'qwen-code';}, /array/],
  ['malformed id', (p) => {p.operations[0].set.overview = ['qwen/code'];}, /row ids/],
  ['coupled selection', (p) => {p.operations[0].set.intents = before.intents;}, /separately/],
]) {
  const bad = structuredClone(proposal); mutate(bad);
  const rejected = plan(bad, root);
  assert.equal(rejected.ok, false, name);
  assert.equal(rejected.files.length, 0, name);
  assert.match(rejected.errors.join('\n'), error, name);
}

// Exercise the real relationship rewriter, including deduplication and
// cross-shelf removal, without depending on authored prose naming this row.
for (const [mode, target, expected] of [
  ['rename', 'gemini-cli', ['gemini-cli']],
  ['merge', 'gemini-cli', ['gemini-cli']],
  ['merge', 'chatgpt', ['gemini-cli']],
  ['remove', null, ['gemini-cli']],
]) {
  const context = openWorkspace(root);
  context.shelves.get(shelf).shelf.overview = ['qwen-code', 'gemini-cli'];
  rewriteRowReferences(context, 'qwen-code', {mode, newId: target, out: {changes: [], errors: [], warnings: []}});
  assert.deepEqual(context.shelves.get(shelf).shelf.overview, expected, `${mode}: keep valid shelf-local selection`);
}
const context = openWorkspace(root);
context.shelves.get(shelf).shelf.overview = ['qwen-code', 'gemini-cli'];
retireExtras(context.rows.get('qwen-code'), context, {changes: []});
assert.deepEqual(context.shelves.get(shelf).shelf.overview, ['gemini-cli'], 'retirement removes visibility without choosing a replacement');
for (const to of [shelf, 'tools/agent-application-frameworks']) {
  const context = openWorkspace(root);
  context.shelves.get(shelf).shelf.overview = ['qwen-code', 'gemini-cli'];
  const moved = plan({...proposal, operations: [{op: 'move', id: 'qwen-code', to, ...(to !== shelf ? {track: 'agent-frameworks'} : {}), reason: 'Test shelf-local overview maintenance during a placement change.'}]}, root, {workspace: context});
  assert.equal(moved.ok, true, moved.errors.join('\n'));
  assert.deepEqual(context.shelves.get(shelf).shelf.overview, to === shelf ? ['qwen-code', 'gemini-cli'] : ['gemini-cli']);
  if (to !== shelf) assert.ok(!context.shelves.get(to).shelf.overview?.includes('qwen-code'), 'a move grants no new prominence');
}
console.log('Overview maintenance: guarded human selection, replay, untouched facts/starts, and rename/merge/remove/retire/move controls passed.');
