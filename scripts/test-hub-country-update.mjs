import assert from 'node:assert/strict';
import {localToday, openWorkspace, plan} from './lib/change-requests/index.mjs';

const root = new URL('..', import.meta.url).pathname;
const original = openWorkspace(root);
const row = [...original.rows.values()].find((entry) => entry.item.kind === 'hub' && Array.isArray(original.pageOf(entry)?.fm.access_countries));
assert.ok(row, 'an existing country-scoped guide is available');
const page = original.pageOf(row);
const requestFor = (field, wanted, entry = row, entryPage = page) => ({
  version: 1, id: '2026-11-02-test-hub-country-update', title: 'Correct structured country eligibility',
  actor: {kind: 'human', name: 'test'}, rationale: 'A sourced country correction must use the guarded content path without certifying the rest of the guide.',
  operations: [{op: 'update', id: entry.id,
    ...(wanted === undefined ? {unset: [field]} : {set: {[field]: wanted}}),
    expect: {[field]: entryPage.fm[field] ?? null},
    evidence: {url: 'https://example.org/current-country-policy', checked: localToday(), quote: 'Online learning is available internationally.'},
  }],
});

for (const field of ['access_countries', 'access_excluded_countries']) {
  const existing = [...original.rows.values()].find((entry) => entry.item.kind === 'hub' && Array.isArray(original.pageOf(entry)?.fm[field]));
  assert.ok(existing, `an existing ${field} guide is available`);
  const existingPage = original.pageOf(existing);
  const request = requestFor(field, ['Kenya', 'Nigeria'], existing, existingPage);
  const result = plan(request, root);
  assert.equal(result.ok, true, result.errors.join('\n'));
  const changed = result.workspace.pageOf(result.workspace.rows.get(existing.id));
  assert.deepEqual(changed.fm[field], ['Kenya', 'Nigeria']);
  assert.equal(changed.fm.access_region_source, request.operations[0].evidence.url);
  assert.equal(changed.fm.last_checked, existingPage.fm.last_checked, 'one eligibility correction does not restamp the whole guide');
  const written = result.files.find((file) => file.rel === existingPage.rel)?.after;
  assert.match(written, new RegExp(`${field}: \\[Kenya, Nigeria\\]`), 'country arrays stay inline for the content schema');
  assert.ok(result.outcomes[0].flags.includes('eligibility'));

  for (const [name, mutate, error] of [
    ['blind overwrite', (op) => {delete op.expect;}, /expect/],
    ['missing evidence', (op) => {delete op.evidence;}, /needs evidence/],
  ]) {
    const bad = structuredClone(request);
    mutate(bad.operations[0]);
    const refused = plan(bad, root);
    assert.equal(refused.ok, false, `${field}: ${name}`);
    assert.equal(refused.files.length, 0);
    assert.match(refused.errors.join('\n'), error);
  }
}

const unset = plan(requestFor('access_countries', undefined), root);
assert.equal(unset.ok, true, unset.errors.join('\n'));
assert.equal(unset.workspace.pageOf(unset.workspace.rows.get(row.id)).fm.access_countries, undefined);
assert.doesNotMatch(unset.files.find((file) => file.rel === page.rel).after, /^access_countries:/m, 'unrestricted access omits the field instead of writing a forbidden empty array');
console.log('Hub country update tests passed: inline country/exclusion arrays, sourced unset, eligibility flags, guards and unchanged whole-page verification date.');
