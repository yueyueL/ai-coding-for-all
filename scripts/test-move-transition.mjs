import assert from 'node:assert/strict';
import {openWorkspace, plan} from './lib/change-requests/index.mjs';

const root = new URL('..', import.meta.url).pathname;
const learningFields = ['scope', 'level', 'languageCodes', 'languageEvidence'];
function scenario(to, track) {
  const ws = openWorkspace(root);
  const row = [...ws.rows.values()].find((r) => r.shelf.pillar === 'resources' && r.item.kind === 'map-only' && learningFields.every((field) => r.item[field] !== undefined));
  assert.ok(row, 'a real multilingual learning resource is available');
  const before = structuredClone(row.item);
  const request = {
    version: 1, id: '2026-11-02-test-move-transition', title: 'Test learning resource classification transition',
    actor: {kind: 'human', name: 'test'}, rationale: 'Changing a placement must retain facts and remove only metadata that cannot describe the destination.',
    operations: [{op: 'move', id: row.id, to, track, reason: 'Classify a multilingual resource by its actual unit without losing its factual context.'}],
  };
  const result = plan(request, root, {workspace: ws});
  assert.equal(result.ok, true, result.errors.join('\n'));
  return {result, row: result.workspace.rows.get(row.id), before, ws, request};
}
const tools = scenario('tools/terminal-desktop-agents', 'agent-skills-and-plugins');
for (const field of learningFields) assert.equal(tools.row.item[field], undefined, `Resources → Tools removes ${field}`);
for (const field of ['summary', 'cost', 'costEvidence', 'facts', 'madeBy', 'about', 'skills', 'links']) {
  assert.deepEqual(tools.row.item[field], tools.before[field], `moving must preserve authored ${field}`);
}
assert.ok(tools.result.outcomes[0].changes.some((change) => change.field === 'languageEvidence'), 'the plan exposes removed evidence rather than silently dropping it');
const replay = plan(tools.request, root, {workspace: tools.ws});
assert.equal(replay.ok, true);
assert.equal(replay.outcomes[0].status, 'already', 'an identical move is idempotent');

const resources = scenario('resources/books', 'method-references');
for (const field of learningFields) assert.deepEqual(resources.row.item[field], resources.before[field], `Resources → Resources preserves ${field}`);

const exemptionWorkspace = openWorkspace(root);
const exceptions = exemptionWorkspace.json('data/track-exemptions.json');
// Any live ungrouped row with a written exemption, on whichever shelf has one:
// the last ungrouped learning resource (Python Tutor) got its track on
// 2026-11-11, and a retired tombstone cannot be moved.
const exemptRow = Object.keys(exceptions.items).map((id) => exemptionWorkspace.rows.get(id)).find((r) => r && r.item.kind === 'map-only' && r.item.status !== 'retired' && !r.item.track
  && (r.shelf.shelf.intents?.groups ?? []).some((group) => group.match?.track?.length));
assert.ok(exemptRow, 'no live ungrouped row with an exemption is left — every row has a track, so retire this control with the last exemption');
const exemptShelf = `${exemptRow.shelf.pillar}/${exemptRow.shelf.key}`;
const exemptTrack = exemptRow.shelf.shelf.intents.groups.flatMap((group) => group.match?.track ?? [])[0];
const unrelatedId = Object.keys(exceptions.items).find((id) => id !== exemptRow.id);
const unrelated = structuredClone(exceptions.items[unrelatedId]);
const exemptionPlan = plan({
  version: 1, id: '2026-11-02-test-track-exemption', title: 'Test track exemption resolution on a move', actor: {kind: 'human', name: 'test'}, rationale: 'A reviewed track assignment resolves only that record’s old placement exception.',
  operations: [{op: 'move', id: exemptRow.id, to: exemptShelf, track: exemptTrack, reason: 'The reviewed track supplies the grouping previously missing for this record.'}],
}, root, {workspace: exemptionWorkspace});
assert.equal(exemptionPlan.ok, true, exemptionPlan.errors.join('\n'));
assert.equal(exceptions.items[exemptRow.id], undefined, 'assigning a track removes its old exception');
assert.deepEqual(exceptions.items[unrelatedId], unrelated, 'other authored exemptions remain unchanged');
assert.ok(exemptionPlan.files.some((file) => file.rel === 'data/track-exemptions.json'), 'the receipt includes the exemption cleanup');
console.log('Move transition tests passed: learning metadata, factual preservation, same-pillar moves, exemption cleanup and replay.');
