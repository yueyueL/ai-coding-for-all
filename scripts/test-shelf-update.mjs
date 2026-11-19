import assert from 'node:assert/strict';
import fs from 'node:fs';
import {plan, openWorkspace} from './lib/change-requests/index.mjs';
import {skeleton} from './lib/maintenance-worklist.mjs';
import {groupKeyMentions, labelMentions} from './lib/change-requests/shelves.mjs';

const root = new URL('..', import.meta.url).pathname;
const shelf = 'tools/terminal-desktop-agents';
/** Whether anything outside the shelf names one of its questions by key. */
function mentionsOfQuestions(ws, ref) {
  const entry = ws.shelves.get(ref);
  const haystack = ['data/navigator-picks.json', 'design/explore/explore-words.yml', 'data/explore/sections/securityRows.json']
    .map((rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8')).join('\n')
    + ws.model.pages.map((page) => page.source).join('\n');
  return (entry.shelf.intents?.groups ?? []).some((group) => haystack.includes(`${entry.key}/${group.key}`) || haystack.includes(`shelf-group-${entry.key}-${group.key}`));
}
const proposal = skeleton(root, 'update', {shelf});
proposal.id = '2026-11-02-test-shelf-routing';
proposal.actor = {kind: 'human', name: 'test'};
proposal.rationale = 'Explain the reader task and keep its suggestions reviewable.';
proposal.operations[0].reason = 'Keep the same task with clearer wording for a terminal user.';
proposal.operations[0].set.intents.note = 'Questions group tools by the task and setup they require.';
assert.equal(plan(proposal, root).ok, true, 'a directed shelf review is permitted');
const unattended = structuredClone(proposal);
unattended.actor.kind = 'agent';
assert.equal(plan(unattended, root).ok, false, 'unattended agents cannot choose starts');
const stale = structuredClone(proposal);
stale.operations[0].expect.intents.restLabel = 'outdated value';
assert.equal(plan(stale, root).ok, false, 'stale shelf reviews cannot overwrite');
const foreign = structuredClone(proposal);
foreign.operations[0].set.intents.groups[0].starts = ['chatgpt'];
assert.equal(plan(foreign, root).ok, false, 'a start must belong to its shelf');
const ws = openWorkspace(root);
const first = plan(proposal, root, {workspace: ws});
assert.equal(first.outcomes[0].status, 'apply');
assert.equal(plan(proposal, root, {workspace: ws}).outcomes[0].status, 'already', 'replay is a no-op');
const blind = structuredClone(proposal);
delete blind.operations[0].expect;
assert.equal(plan(blind, root).ok, false, 'a shelf cannot be overwritten blindly');

// Dropping a question something still names by its key is refused, with the
// file and line: an audience page that asks it, an Explore word, a page anchor.
{
  const picks = JSON.parse(fs.readFileSync(new URL('../data/navigator-picks.json', import.meta.url), 'utf8'));
  const asked = Object.values(picks.audienceQuestions).flat()[0];
  const [askedShelf, askedKey] = asked.split('/');
  const drop = skeleton(root, 'update', {shelf: askedShelf});
  Object.assign(drop, {id: '2026-11-11-test-drop-question', actor: {kind: 'human', name: 'test'}, rationale: 'A question an audience page asks cannot vanish under it.'});
  drop.operations[0].reason = 'Test: drop a question that an audience page still asks.';
  drop.operations[0].set.intents.groups = drop.operations[0].set.intents.groups.filter((group) => group.key !== askedKey);
  const refusedDrop = plan(drop, root);
  assert.equal(refusedDrop.ok, false, 'a question an audience page asks cannot be dropped');
  assert.match(refusedDrop.errors.join('\n'), new RegExp(`data/navigator-picks\\.json:\\d+ \\(side files\\) still names the question '${asked}', which this update drops`));
  assert.equal(refusedDrop.files.length, 0);
}

// A shelf's questions can be taken away whole (null), under the same guards.
{
  const removal = structuredClone(proposal);
  removal.operations[0].set.intents = null;
  const removalWorkspace = openWorkspace(root);
  const asked = mentionsOfQuestions(removalWorkspace, shelf);
  const removed = plan(removal, root, {workspace: removalWorkspace});
  if (asked) {
    assert.equal(removed.ok, false, 'questions something still names cannot be removed');
  } else {
    assert.equal(removed.ok, true, removed.errors.join('\n'));
    assert.equal(removalWorkspace.shelves.get(shelf).shelf.intents, undefined);
    assert.equal(plan(removal, root, {workspace: removalWorkspace}).outcomes[0].status, 'already', 'removal replays as a no-op');
  }
  const staleRemoval = structuredClone(removal);
  staleRemoval.operations[0].expect.intents.restLabel = 'outdated value';
  assert.equal(plan(staleRemoval, root).ok, false, 'a stale removal cannot take the questions away');
  const unattendedRemoval = structuredClone(removal);
  unattendedRemoval.actor.kind = 'agent';
  assert.equal(plan(unattendedRemoval, root).ok, false, 'unattended agents cannot remove questions');
}

const reclassified = structuredClone(proposal);
for (const group of reclassified.operations[0].set.intents.groups) {
  if (group.starts) group.starts = group.starts.filter((id) => id !== 'claude-squad');
}
const desktop = reclassified.operations[0].set.intents.groups.find((group) => group.key === 'desktop');
desktop.starts = [...(desktop.starts ?? []), 'claude-squad'];
reclassified.operations.push({op: 'move', id: 'claude-squad', to: shelf, track: 'desktop-agent-environments', reason: 'Test a track change and its newly chosen task start on the same shelf.'});
const movedPlan = plan(reclassified, root);
assert.equal(movedPlan.ok, true, movedPlan.errors.join('\n'));
assert.ok(movedPlan.workspace.shelves.get(shelf).shelf.intents.groups.find((group) => group.key === 'desktop').starts.includes('claude-squad'), 'changing track within a shelf must preserve the newly assigned task start');

function malformed(name, mutate, expression) {
  const bad = structuredClone(proposal);
  mutate(bad.operations[0]);
  const result = plan(bad, root);
  assert.equal(result.ok, false, name);
  assert.equal(result.files.length, 0, `${name}: malformed content cannot be written`);
  assert.match(result.errors.join('\n'), expression, name);
}
for (const field of ['note', 'restNote', 'restLabel']) malformed(`${field} cannot be a React object child`, (op) => {op.set.intents[field] = {text: 'invalid'};}, /must be non-empty text/);
malformed('hint cannot be a React object child', (op) => {op.set.intents.groups[0].hint = {text: 'invalid'};}, /hint must be non-empty text/);
malformed('unknown display fields cannot be silently written', (op) => {op.set.intents.groups[0].hints = 'A typo.';}, /unknown field 'hints'/);
malformed('unknown intent fields cannot be silently written', (op) => {op.set.intents.other = 'A typo.';}, /unknown field 'other'/);
malformed('a whitespace question is empty', (op) => {op.set.intents.groups[0].question = '  ';}, /unique key, question and match/);
malformed('group keys cannot contain whitespace or fragment syntax', (op) => {op.set.intents.groups[0].key = 'terminal#wrong key';}, /unique key, question and match/);
malformed('start ids must be strings', (op) => {op.set.intents.groups[0].starts = [null];}, /starts must be an array/);
for (const selector of ['id', 'person', 'organization']) malformed(`a shelf cannot silently override a ${selector} selector`, (op) => {op[selector] = 'ambiguous-target';}, new RegExp(`unknown field '${selector}'`));
for (const href of ['javascript:alert(1)', '//example.org/elsewhere', '/\\example.org/elsewhere', {path: '/docs/start-here'}, '#', '/docs/a\nb']) {
  malformed(`invalid guide route ${JSON.stringify(href)}`, (op) => {op.set.intents.groups[0].href = href;}, /href must be a root-relative site path or #fragment/);
}
for (const href of ['/docs/learn/collections/free-training-in-your-country', '#shelf-group-terminal']) {
  const valid = structuredClone(proposal);
  valid.operations[0].set.intents.groups[0].href = href;
  const result = plan(valid, root);
  assert.equal(result.ok, true, `legitimate guide route ${href}: ${result.errors.join('\n')}`);
}
// ---- label and group: the shelf's place in the structure ---------------------
//
// Shelves are chosen from the live manifest by shape, so these keep meaning
// what they say after a shelf is relabelled or regrouped.
const live = openWorkspace(root);
const manifest = live.json('data/landscape-source/manifest.json');
const groupsOf = (pillar) => manifest.categories.find((category) => category.key === pillar).groups.map((group) => group.key);
const everyShelf = [...new Set(live.shelves.values())];
// Its own `label` line is the one the operation rewrites, not a copy.
const copies = (entry, ws) => labelMentions(ws, entry.shelf.label).filter((hit) => !(hit.file === entry.rel && /^"label": /.test(hit.text)));
const subject = everyShelf.find((entry) => groupsOf(entry.pillar).length > 1 && copies(entry, live).length > 0);
assert.ok(subject, 'no shelf whose label is printed elsewhere, in a pillar with two groups — update the selector');
const ref = `${subject.pillar}/${subject.key}`;
const {label: currentLabel, group: currentGroup} = subject.shelf;
const filled = (kind, value, reason) => {
  const request = skeleton(root, 'update', {shelf: ref, [kind]: true});
  assert.equal(plan(request, root).ok, false, `an unfilled ${kind} skeleton is refused`);
  assert.deepEqual(request.operations[0].expect, {[kind]: kind === 'label' ? currentLabel : currentGroup}, `the ${kind} skeleton names the current value`);
  Object.assign(request, {id: `2026-11-11-test-shelf-${kind}`, actor: {kind: 'human', name: 'test'}, rationale: 'A shelf says what it holds, in the group a reader looks in.'});
  request.operations[0].set[kind] = value;
  request.operations[0].reason = reason;
  return request;
};
const relabel = filled('label', 'A shelf label under test', 'The old label did not name what the shelf holds.');
const relabelled = plan(relabel, root);
assert.equal(relabelled.ok, true, relabelled.errors.join('\n'));
assert.deepEqual(relabelled.files.map((file) => file.rel), [subject.rel], 'a relabel writes the shelf file and nothing else');
assert.deepEqual(relabelled.flags, ['shelf-structure']);
const afterRelabel = JSON.parse(relabelled.files[0].after);
assert.deepEqual([afterRelabel.key, afterRelabel.label, afterRelabel.group], [subject.key, 'A shelf label under test', currentGroup], 'the key and group stay');
assert.deepEqual(afterRelabel.items, subject.shelf.items, 'no row is touched');
// Every other place that prints the old label is listed, by file and line,
// and none of them refuses the change.
const printed = copies(subject, live);
assert.ok(printed.length > 0);
for (const hit of printed) {
  assert.ok(relabelled.warnings.some((warning) => warning.includes(`${hit.file}:${hit.line} (${hit.plane}) still prints "${currentLabel}"`)), `the plan lists ${hit.file}:${hit.line}`);
}
assert.ok(!printed.some((hit) => /^(?:audits|maintenance\/(?:requests|reviews|examples))\//.test(hit.file) || hit.file === 'data/landscape.json'), 'dated history and generated files are not listed');
const replayed = openWorkspace(root);
assert.equal(plan(relabel, root, {workspace: replayed}).outcomes[0].status, 'apply');
assert.equal(plan(relabel, root, {workspace: replayed}).outcomes[0].status, 'already', 'a relabel replays as a no-op');

const regroupTo = groupsOf(subject.pillar).find((key) => key !== currentGroup);
const regroup = filled('group', regroupTo, 'The shelf belongs with the shelves of the other group.');
const regrouped = plan(regroup, root);
assert.equal(regrouped.ok, true, regrouped.errors.join('\n'));
assert.deepEqual(regrouped.files.map((file) => file.rel), [subject.rel], 'a regroup writes the shelf file; groups and order stay the manifest\'s');
const afterRegroup = JSON.parse(regrouped.files[0].after);
assert.deepEqual([afterRegroup.key, afterRegroup.label, afterRegroup.group], [subject.key, currentLabel, regroupTo]);
// A table with a line for the group the shelf leaves and none for the one it
// joins would answer by its fallback: the plan says so, per file.
const tables = (key) => new Set(groupKeyMentions(live, subject.pillar, key).map((hit) => hit.file));
for (const file of tables(currentGroup)) {
  if (tables(regroupTo).has(file)) continue;
  assert.ok(regrouped.warnings.some((warning) => warning.includes(`${file} names the group '${currentGroup}' and never '${regroupTo}'`)), `the plan names ${file}, which has no line for the new group`);
}
const regroupedTwice = openWorkspace(root);
assert.equal(plan(regroup, root, {workspace: regroupedTwice}).outcomes[0].status, 'apply');
assert.equal(plan(regroup, root, {workspace: regroupedTwice}).outcomes[0].status, 'already', 'a regroup replays as a no-op');

const otherShelf = everyShelf.find((entry) => entry !== subject);
const foreignGroup = manifest.categories.find((category) => category.key !== subject.pillar).groups[0].key;
for (const [name, base, mutate, error] of [
  ['an unattended relabel', relabel, (p) => {p.actor.kind = 'agent';}, /unattended agent may not change .*labels or groups/],
  ['an unattended regroup', regroup, (p) => {p.actor.kind = 'agent';}, /unattended agent may not change .*labels or groups/],
  ['a stale label', relabel, (p) => {p.operations[0].expect.label = 'A label it no longer has';}, /label: expected "A label it no longer has"/],
  ['a stale group', regroup, (p) => {p.operations[0].expect.group = 'a-group-it-is-not-in';}, /group: expected "a-group-it-is-not-in"/],
  ['a blind relabel', relabel, (p) => {delete p.operations[0].expect;}, /needs only the current label in expect/],
  ['a blind regroup', regroup, (p) => {delete p.operations[0].expect;}, /needs only the current group in expect/],
  ['a relabel without a reason', relabel, (p) => {p.operations[0].reason = 'Shorter.';}, /label or group change needs a reason/],
  ['an unknown group', regroup, (p) => {p.operations[0].set.group = 'no-such-group';}, /group 'no-such-group' is not a group of the/],
  ['another pillar\'s group', regroup, (p) => {p.operations[0].set.group = foreignGroup;}, new RegExp(`group '${foreignGroup}' is not a group of the ${subject.pillar} pillar`)],
  ['a group that is not text', regroup, (p) => {p.operations[0].set.group = ['x'];}, /is not a group of the/],
  ['another shelf\'s label', relabel, (p) => {p.operations[0].set.label = otherShelf.shelf.label.toUpperCase();}, /is already the label of/],
  ['an empty label', relabel, (p) => {p.operations[0].set.label = '';}, /label must be 1-60 characters/],
  ['a padded label', relabel, (p) => {p.operations[0].set.label = ' Padded ';}, /label must be 1-60 characters/],
  ['a two-line label', relabel, (p) => {p.operations[0].set.label = 'Two\nlines';}, /label must be 1-60 characters/],
  ['a label too long for a contents line', relabel, (p) => {p.operations[0].set.label = 'x'.repeat(61);}, /label must be 1-60 characters/],
  ['a label that is not text', relabel, (p) => {p.operations[0].set.label = {text: 'invalid'};}, /label must be 1-60 characters/],
  ['a label and a group in one operation', relabel, (p) => {p.operations[0].set.group = regroupTo;}, /separately/],
  ['a shelf key', relabel, (p) => {p.operations[0].set = {key: 'another-key'}; p.operations[0].expect = {key: subject.key};}, /may set only intents, overview, label or group/],
]) {
  const bad = structuredClone(base);
  mutate(bad);
  const rejected = plan(bad, root);
  assert.equal(rejected.ok, false, name);
  assert.equal(rejected.files.length, 0, `${name}: nothing would be written`);
  assert.match(rejected.errors.join('\n'), error, name);
}
console.log('Shelf structure tests passed: label and group skeletons, guarded human change, replay, listed copies of the old label, unknown and foreign groups, duplicate and malformed labels.');
console.log('Shelf routing tests passed: human review, stale/blind changes, membership, replay, renderable text, local links and unambiguous selectors.');
