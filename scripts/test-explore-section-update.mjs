import assert from 'node:assert/strict';
import {openWorkspace, plan} from './lib/change-requests/index.mjs';
import {skeleton} from './lib/maintenance-worklist.mjs';

const root = new URL('..', import.meta.url).pathname;
const request = skeleton(root, 'update', {exploreSection: 'securityRows'});
request.id = '2026-11-02-test-explore-bindings';
request.actor = {kind: 'human', name: 'test'};
request.rationale = 'A reviewed shelf-question change must repair its authored security-board bindings without rewriting verified term definitions.';
request.operations[0].reason = 'Bind the same controls to their current shelf questions, including the newly separated hosted services.';
const rename = new Map([
  ['ai-application-safety-guardrails/track:guardrail-frameworks', 'ai-application-safety-guardrails/framework'],
  ['ai-application-safety-guardrails/track:safety-classifier-models', 'ai-application-safety-guardrails/classifier'],
  ['ai-application-safety-guardrails/track:output-checkers', 'ai-application-safety-guardrails/output'],
  ['ai-application-safety-guardrails/track:privacy-and-pii-tools', 'ai-application-safety-guardrails/privacy'],
]);
for (const row of request.operations[0].set.rows) {
  if (row.alsoSee) row.alsoSee = row.alsoSee.map((line) => rename.get(line) ?? line);
  for (const column of ['check', 'evidence', 'practise', 'involved']) for (const binding of row[column]) binding.line = rename.get(binding.line) ?? binding.line;
}
const applications = request.operations[0].set.rows.find((row) => row.term?.key === 'ai-apps');
if (!applications.check.some((binding) => binding.line === 'ai-application-safety-guardrails/service')) applications.check.push({line: 'ai-application-safety-guardrails/service'});
// Keep this a real guarded edit after the catalogue's binding repair lands.
// Reversing controls within one cell changes no row/term ownership.
applications.check.reverse();
const ws = openWorkspace(root);
const good = plan(request, root, {workspace: ws});
assert.equal(good.ok, true, good.errors.join('\n'));
assert.ok(good.files.some((file) => file.rel === 'data/explore/sections/securityRows.json'), 'the reviewed binding file is in the write receipt');
assert.equal(good.files.length, 1, 'a binding repair changes no catalogue record or other file');
assert.deepEqual(ws.json('data/explore/sections/securityRows.json').rows[0].term, request.operations[0].expect.rows[0].term, 'verified term evidence is unchanged');
assert.equal(plan(request, root, {workspace: ws}).outcomes[0].status, 'already', 'replay is a no-op');
function refused(name, mutate, pattern) {
  const bad = structuredClone(request);
  mutate(bad.operations[0], bad);
  const result = plan(bad, root);
  assert.equal(result.ok, false, name);
  assert.equal(result.files.length, 0, `${name}: no write is permitted`);
  assert.match(result.errors.join('\n'), pattern, name);
}
refused('an unattended editor', (_, req) => {req.actor.kind = 'agent';}, /unattended/);
refused('a blind overwrite', (op) => {delete op.expect;}, /expect/);
refused('a stale overwrite', (op) => {op.expect.rows[0].headingAnchor = 'old-heading';}, /expected|expect/);
for (const selector of ['id', 'shelf', 'person', 'organization', 'path']) refused(`an ambiguous ${selector} selector`, (op) => {op[selector] = 'ambiguous';}, /unknown field/);
refused('a filesystem target', (op) => {op.exploreSection = '../../data/people';}, /registered section name/);
refused('an undeclared target', (op) => {op.exploreSection = 'notRegistered';}, /unknown Explore section/);
refused('an unsupported registered shape', (op) => {op.exploreSection = 'areaGuides';}, /support only securityRows/);
refused('a pattern or verification restamp', (op) => {op.set.rows[0].term.verifiedOn = '2026-11-02';}, /verification metadata are immutable/);
refused('a chapter reorder', (op) => {op.set.rows.reverse();}, /headings, terms/);
refused('a removed row', (op) => {op.set.rows.pop();}, /preserve the current rows/);
refused('an invalid line', (op) => {op.set.rows[0].check[0].line = 'missing-shelf/nope';}, /unknown shelf/);
refused('an obsolete fallback track', (op) => {op.set.rows[0].check[0].line = 'ai-application-safety-guardrails/track:guardrail-frameworks';}, /no fallback track/);
refused('an invalid track filter', (op) => {op.set.rows[0].check[0].tracks = ['not-a-track'];}, /unknown track/);
refused('an object alsoSee', (op) => {op.set.rows[0].alsoSee = {};}, /array of line ids/);
refused('an unknown binding field', (op) => {op.set.rows[0].check[0].ranking = 1;}, /unknown field/);
refused('an arbitrary top-level section field', (op) => {op.set.chapter = '/docs/something';op.expect.chapter = 'old';}, /only rows, across or leftOff/);
console.log('Explore binding update tests passed: guarded registered target, narrow immutable structure, live bindings, selector rejection and replay.');
