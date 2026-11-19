// Exercise the actual planner and quote-confirmation path without changing
// the checkout or contacting external services. Included by test:change-requests.
import assert from 'node:assert/strict';
import path from 'node:path';
import {confirmQuotes, describe, localToday, openWorkspace, plan, withQuoteResults} from './lib/change-requests/index.mjs';
import {TOOL_KINDS} from './lib/change-requests/intake.mjs';
import {shelfFields, skeleton} from './lib/maintenance-worklist.mjs';

const root = path.join(import.meta.dirname, '..');
const today = localToday();
const ws = openWorkspace(root);
const alternative = [...ws.rows.values()].find((row) => row.shelf.pillar === 'tools' && row.item.kind === 'map-only' && row.item.lifecycle !== 'retired');
assert.ok(alternative);
const shelf = `${alternative.shelf.pillar}/${alternative.shelf.key}`;
const url = 'https://example-test-intake.invalid/docs';
const officialQuote = 'Install the package and follow the documented coding workflow.';
const reviewQuote = 'This research prototype is maintained by the Example Lab; see the installation guide and release notes.';
const assessment = {
  kind: 'research-prototype',
  useCase: 'Researchers reproduce coding-agent experiments with the documented local installation and example task.',
  support: 'Example Lab publishes installation instructions and release notes; no support commitment or future release cadence is promised.',
  comparedWith: [alternative.id],
  distinction: 'Exposes the experiment setup and evaluation inputs rather than a general coding-agent user interface.',
  inclusion: 'Useful for reproducing experiments; its research setup and support limits make it a specialist directory alternative.',
  evidence: [{url, checked: today, quote: reviewQuote}],
};
const add = {
  op: 'add', shelf,
  row: {kind: 'map-only', id: 'test-intake-prototype', name: 'Intake Test Prototype', homepage: url,
    summary: 'A documented research prototype for reproducing coding-agent experiments locally.', cost: 'free',
    costEvidence: {url, checked: today}, topics: ['ai-assisted-coding'], track: alternative.item.track},
  assessment,
  evidence: [{url, quote: officialQuote}],
};
const request = (operation = add, actor = 'human') => ({version: 1, id: 'test-tool-intake', title: 'Assess a research tool before inclusion', actor: {kind: actor, name: 'test'}, operations: [structuredClone(operation)]});
const planned = (operation = add, actor = 'human') => plan(request(operation, actor), root, {today});
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; };
const refuses = (operation, expression, actor = 'human') => {
  const result = planned(operation, actor);
  assert.equal(result.ok, false);
  assert.equal(result.files.length, 0, 'a missing review never proposes canonical writes');
  assert.match(result.errors.join('\n'), expression);
};

for (const actor of ['human', 'agent']) check(`${actor} cannot import a tool without an inclusion assessment`, () => {
  const op = structuredClone(add);
  delete op.assessment;
  refuses(op, /a new Tools row needs assessment/, actor);
});
check('short shelf names cannot bypass intake', () => {
  const op = {...add, shelf: alternative.shelf.key};
  delete op.assessment;
  refuses(op, /a new Tools row needs assessment/);
});
check('support claims need dated official quotations', () => refuses({...add, assessment: {...assessment, evidence: []}}, /assessment.evidence needs dated official quotations/));
check('an empty quote cannot stand in for evidence', () => refuses({...add, assessment: {...assessment, evidence: [{url, checked: today, quote: ''}]}}, /assessment.evidence\[0\].quote must contain/));
check('future evidence is refused', () => refuses({...add, assessment: {...assessment, evidence: [{url, checked: '2999-01-01', quote: reviewQuote}]}}, /is in the future/));
check('unattended support reviews follow the evidence freshness window', () => refuses({...add, assessment: {...assessment, evidence: [{url, checked: '2020-01-01', quote: reviewQuote}]}}, /more than 14 days old/, 'agent'));
check('comparison names real catalogue alternatives', () => refuses({...add, assessment: {...assessment, comparedWith: ['not-a-catalogue-id']}}, /must name another existing Tools row/));
check('unsupported project kinds do not evade classification', () => refuses({...add, assessment: {...assessment, kind: 'popular'}}, /assessment.kind must be one of/));
check('an incomplete support review is refused', () => refuses({...add, assessment: {...assessment, support: 'active'}}, /assessment.support must be/));
check('unexpected review fields are refused rather than silently ignored', () => refuses({...add, assessment: {...assessment, stars: 5000}}, /unknown assessment field 'stars'/));
check('replaying an unchanged historical add remains a no-op', () => {
  const result = planned({op: 'add', shelf, row: structuredClone(alternative.item)});
  assert.ok(result.ok, result.errors.join('\n'));
  assert.equal(result.outcomes[0].status, 'already');
  assert.equal(result.files.length, 0);
});
for (const kind of TOOL_KINDS) check(`a documented ${kind} remains eligible without star or size requirements`, () => {
  const result = planned({...add, assessment: {...assessment, kind}});
  assert.ok(result.ok, result.errors.join('\n'));
  assert.ok(result.flags.includes('tool-intake'));
  assert.ok(!Object.hasOwn(result.workspace.rows.get(add.row.id).item, 'assessment'), 'review metadata is not a public catalogue fact');
  assert.ok(!result.workspace.rows.get(add.row.id).item.landmark, 'inclusion does not create Featured');
});
check('an entry without a close alternative can explain the gap', () => {
  const result = planned({...add, assessment: {...assessment, comparedWith: [], distinction: 'No existing catalogue entry reproduces this particular experiment or exposes its evaluation inputs.'}});
  assert.ok(result.ok, result.errors.join('\n'));
});
check('the generated field reference and skeleton teach the required review', () => {
  assert.equal(shelfFields(root, shelf).intake.required, 'assessment on the add operation, not on the row');
  assert.ok(skeleton(root, 'add', {shelf}).operations[0].assessment.support);
  assert.equal(skeleton(root, 'add', {shelf: 'resources/courses-you-can-finish'}).operations[0].assessment, undefined);
});
check('describe exposes the substance of the review and its limitations', () => {
  const body = describe(planned());
  for (const text of [assessment.support, assessment.distinction, assessment.inclusion, alternative.id, reviewQuote]) assert.ok(body.includes(text), text);
  assert.match(body, /directory inclusion does not select prominence/);
});
const agentRequest = request(add, 'agent');
const fetches = [];
const results = await confirmQuotes(agentRequest, {lookup: null, fetchImpl: async (fetched) => {
  fetches.push(fetched);
  return {ok: true, status: 200, text: async () => `<p>${officialQuote}</p><p>${'Other official documentation. '.repeat(30)}</p>`};
}});
check('--fetch actually checks assessment quotations and rejects unsupported agent claims', () => {
  assert.deepEqual(fetches, [url], 'a shared official page is fetched once');
  assert.equal(results.length, 2, 'both ordinary and assessment evidence are checked');
  assert.equal(results.find((entry) => entry.quote === officialQuote).status, 'confirmed');
  assert.equal(results.find((entry) => entry.quote === reviewQuote).status, 'not-found');
  const checked = withQuoteResults(plan(agentRequest, root, {today}), results);
  assert.equal(checked.ok, false);
  assert.equal(checked.files.length, 0);
});
console.log(`Tool-intake tests passed (${passed}): practical review, niche/research eligibility, comparison, dated evidence, real quote checking, skeleton and reviewer visibility.`);
