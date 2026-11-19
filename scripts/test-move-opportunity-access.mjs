import assert from 'node:assert/strict';
import {openWorkspace, plan} from './lib/change-requests/index.mjs';

const root = new URL('..', import.meta.url).pathname;
function scenario(mutate = () => {}) {
  const ws = openWorkspace(root);
  const row = [...ws.rows.values()].find((entry) => entry.shelf.pillar === 'opportunities' && entry.item.kind === 'map-only' && entry.item.access);
  assert.ok(row);
  // Controlled access fixture on a real row isolates each loss/provenance gate.
  row.item.access = {region: 'Applicants affiliated with a university in the named region.', countries: ['Finland'], excludedCountries: ['Norway'], account: 'none', audience: ['researchers'], url: 'https://example.org/official-eligibility', checked: '2026-10-10'};
  const original = structuredClone(row.item.access);
  row.item.facts = [{kind: 'prerequisite', value: `${original.region} Finland; Norway. No account is required. Eligible researchers must follow the provider conditions.`, url: original.url, checked: original.checked}];
  mutate(row);
  const request = {version: 1, id: '2026-11-02-test-access-move', title: 'Preserve opportunity access when moving to Tools', actor: {kind: 'human', name: 'test'}, rationale: 'A placement correction must preserve already sourced eligibility context rather than silently delete it.', operations: [{op: 'move', id: row.id, to: 'tools/language-and-regional-models', track: 'european-language-models', reason: 'This record describes a model rather than an access award; preserve its eligibility facts.'}]};
  return {result: plan(request, root, {workspace: ws}), row, original, request, ws};
}
const valid = scenario();
assert.equal(valid.result.ok, true, valid.result.errors.join('\n'));
assert.equal(valid.row.item.access, undefined, 'incompatible access block is removed only after preservation');
assert.equal(valid.row.item.facts[0].url, valid.original.url, 'original official provenance is retained');
assert.equal(valid.row.item.facts[0].checked, valid.original.checked, 'moving is not a new verification date');
assert.ok(valid.result.outcomes[0].changes.some((change) => change.field === 'access (preserved in dated facts)'), 'the plan exposes the removed block');
assert.equal(plan(valid.request, root, {workspace: valid.ws}).outcomes[0].status, 'already');
for (const [name, mutate, expected] of [
  ['missing region', (row) => {row.item.facts[0].value = row.item.facts[0].value.replace(row.item.access.region, 'Different eligibility context.');}, /region:/],
  ['missing account condition', (row) => {row.item.facts[0].value = row.item.facts[0].value.replace('No account is required.', '');}, /account:/],
  ['lost country restriction', (row) => {row.item.facts[0].value = row.item.facts[0].value.replace('Norway.', '');}, /excludedCountries:/],
  ['missing audience', (row) => {row.item.facts[0].value = row.item.facts[0].value.replace('researchers', 'visitors');}, /audience:/],
  ['different source', (row) => {row.item.facts[0].url = 'https://example.org/unrelated';}, /original access URL/],
  ['older verification', (row) => {row.item.facts[0].checked = '2026-10-09';}, /original access URL/],
]) {
  const bad = scenario(mutate);
  assert.equal(bad.result.ok, false, name);
  assert.equal(bad.result.files.length, 0, `${name}: no write is permitted`);
  assert.match(bad.result.errors.join('\n'), expected, name);
  assert.deepEqual(bad.row.item.access, bad.original, `${name}: refusal preserves the access block`);
  assert.equal(bad.row.shelf.pillar, 'opportunities', `${name}: refusal preserves placement`);
}
// Resources rows may not carry `access` either: the same guard, and the same
// removal once the facts hold every value (a chat community that moves beside
// the forums, a course with a subsidised route).
{
  const ws = openWorkspace(root);
  const row = [...ws.rows.values()].find((entry) => entry.shelf.pillar === 'opportunities' && entry.item.kind === 'map-only' && entry.item.access);
  row.item.access = {region: 'An email list with no country restriction.', account: 'free', url: 'https://example.org/list', checked: '2026-10-10'};
  const request = {version: 1, id: '2026-11-11-test-access-move-resources', title: 'Preserve opportunity access when moving to Resources', actor: {kind: 'human', name: 'test'}, operations: [{op: 'move', id: row.id, to: 'resources/blogs-newsletters', track: 'news-digests', reason: 'This record is something to read rather than a programme to join; keep its sourced access facts.'}]};
  const lost = plan(request, root, {workspace: ws});
  assert.equal(lost.ok, false, 'a move to Resources may not drop access silently');
  assert.match(lost.errors.join('\n'), /moving out of Opportunities would lose access context/);
  assert.ok(row.item.access, 'the refusal keeps the block');
  row.item.facts = [{kind: 'eligibility', value: 'An email list with no country restriction. A free account is all it asks for.', url: 'https://example.org/list', checked: '2026-10-10'}];
  const kept = plan(request, root, {workspace: ws});
  assert.equal(kept.ok, true, kept.errors.join('\n'));
  assert.equal(row.item.access, undefined, 'the block goes once dated facts hold it');
  assert.equal(ws.rows.get(row.id).shelf.pillar, 'resources');
}
// A row arriving on Resources says what unit it is; a hub row keeps that on
// the row, so the move carries it. Nowhere else does a move set scope.
{
  const ws = openWorkspace(root);
  const hub = [...ws.rows.values()].find((entry) => entry.shelf.pillar === 'opportunities' && entry.item.kind === 'hub' && !entry.item.access);
  const move = (extra, id = hub.id, to = 'resources/blogs-newsletters', track = 'news-digests') => plan({version: 1, id: '2026-11-11-test-move-scope', title: 'A row arriving on Resources says its unit', actor: {kind: 'human', name: 'test'}, operations: [{op: 'move', id, to, track, reason: 'Test: this record is something to read rather than a programme to join.', ...extra}]}, root, {workspace: openWorkspace(root)});
  const arrived = move({scope: 'catalog'});
  assert.equal(arrived.ok, true, arrived.errors.join('\n'));
  assert.equal(arrived.workspace.rows.get(hub.id).item.scope, 'catalog');
  assert.match(move({scope: 'library'}).errors.join('\n'), /scope 'library' must be one of single, course, catalog/);
  assert.match(move({scope: 'catalog'}, hub.id, 'opportunities/funding-grants', 'oss-project-grants').errors.join('\n'), /scope belongs to a move that arrives on a Resources shelf/);
  const resident = [...ws.rows.values()].find((entry) => entry.shelf.key === 'books' && entry.item.kind === 'map-only');
  assert.match(move({scope: 'catalog'}, resident.id).errors.join('\n'), /scope belongs to a move that arrives on a Resources shelf/);
}
console.log('Opportunity move tests passed: dated factual preservation, visible cleanup, replay and loss/provenance refusal, to Tools and to Resources.');
