// The maintenance worklist's verify tasks for dated rows (2026-11-11,
// fixes/opportunities C2): any live row whose date has passed raises a task,
// whatever its lifecycle — a deadline or closing date as `deadline-passed`,
// a cohort or a row between rounds as `date-passed` — and a cohort whose own
// note reads like a closing date raises `cohort-is-deadline`. Until then only
// `deadline` and `closing` rows were asked about, and five cohort rows with a
// passed date stayed on /closing-soon as "Cohort date".
//
// And the focus tier (maintenance/focus.json, 2026-11-27): it names only
// shelves and vocabulary keys that exist; within priorities 2-4 a focus task
// comes first; priority 1 keeps its date order whatever the shelf; stale
// evidence on a focus shelf is priority 2; and no task comes or goes.
//
// Run over the real catalogue with a pinned day, as a property of every row.
import assert from 'node:assert/strict';
import {loadHubModel} from './doctor.mjs';
import {COHORT_READS_AS_DEADLINE, FOCUS_FILE, cohortReading, readFocus, shelfFields, worklist} from './lib/maintenance-worklist.mjs';

const root = process.cwd();
const today = '2026-11-12';
const {tasks} = worklist(root, {area: 'verify', today});
const byKey = new Map(tasks.map((task) => [`${task.kind}:${task.id}`, task]));
const model = loadHubModel(root);

let dated = 0;
let cohortHints = 0;
for (const row of model.rows.filter((entry) => entry.state === 'live')) {
  const lifecycle = row.kind === 'hub' ? row.page?.fm.access_status : row.item.lifecycle;
  const raw = row.kind === 'hub' ? row.page?.fm.access_deadline : row.item.lifecycleDate;
  const date = typeof raw === 'string' ? raw.slice(0, 10) : null;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
  if (!['deadline', 'closing'].includes(lifecycle) && date < today) {
    dated += 1;
    assert.ok(byKey.has(`date-passed:${row.id}`), `${row.id}: ${lifecycle} dated ${date} has passed, so the worklist asks about it`);
  }
  if (lifecycle === 'cohort' && date >= today) {
    const reading = cohortReading(row.item?.lifecycleNote, date);
    if (reading === 'ends') {
      cohortHints += 1;
      assert.ok(byKey.has(`cohort-date-is-end:${row.id}`), `${row.id}: a cohort date that is the cohort's last day is asked about`);
    } else if (reading === 'apply-by' || COHORT_READS_AS_DEADLINE.test(row.item?.lifecycleNote ?? '')) {
      cohortHints += 1;
      assert.ok(byKey.has(`cohort-is-deadline:${row.id}`), `${row.id}: a cohort note that reads like a closing date is a hint`);
    }
  }
}
for (const task of tasks.filter((entry) => entry.kind === 'date-passed')) {
  assert.ok(task.facts.date.slice(0, 10) < today, `${task.id}: a date-passed task is for a passed date`);
  assert.equal(task.priority, 1, `${task.id}: a passed date is first-priority`);
  assert.equal(task.suggested.op, 'lifecycle');
}
// The regex is the hint's rule; a start date's words are not a closing.
assert.ok(COHORT_READS_AS_DEADLINE.test('Applications are accepted until 30 November.'));
assert.ok(COHORT_READS_AS_DEADLINE.test('Registration closes on 4 December.'));
assert.ok(!COHORT_READS_AS_DEADLINE.test('The spring cohort starts 12 January and runs ten weeks.'));
assert.ok(COHORT_READS_AS_DEADLINE.test('Applications for the Summer 2027 bootcamp opened 5 October 2026 and run to 4 December 2026.'));
// The three rows review 2 found printed as "Starts" (2026-11-12) reach the
// content track, each with the reading the pages now print.
for (const [id, kind] of [
  ['afb-digital-accessibility-internships', 'cohort-is-deadline'],
  ['cyberport-ccmf-hong-kong-programme', 'cohort-is-deadline'],
  ['skooldio-ai-automation-transformation', 'cohort-date-is-end'],
]) {
  const row = model.rows.find((entry) => entry.id === id);
  if (!row || row.item?.lifecycle !== 'cohort') continue; // the content track has answered it
  assert.ok(byKey.has(`${kind}:${id}`), `${id}: raises ${kind}`);
}

// ---- the focus tier --------------------------------------------------------------
//
// On a day when every record's evidence is old and every listed date has
// passed, so the catalogue always has the tasks these checks need, however
// recently its rows were re-read (the focus tier itself gets focus rows
// re-read first).

const day = '2099-01-01';
const focus = readFocus(root);
const focusShelves = new Set(focus.shelves);
const NO_FOCUS = {shelves: [], learning: {pillar: null, topics: [], skills: []}};

const vocabulary = shelfFields(root, 'resources/courses-you-can-finish').vocabulary;
const shelfRefs = new Set(shelfFields(root).shelves.map((entry) => entry.shelf));
assert.ok(focus.shelves.length > 0, `${FOCUS_FILE} names shelves`);
for (const shelf of focus.shelves) assert.ok(shelfRefs.has(shelf), `${FOCUS_FILE}: ${shelf} is not a shelf (npm run hub -- fields lists them)`);
assert.equal(focus.learning.pillar, 'resources');
assert.ok(focus.learning.topics.length + focus.learning.skills.length > 0, `${FOCUS_FILE} names the Learning rows in focus`);
for (const topic of focus.learning.topics) assert.ok(vocabulary.topics.includes(topic), `${FOCUS_FILE}: ${topic} is not a topic`);
for (const skill of focus.learning.skills) assert.ok(vocabulary.skills.includes(skill), `${FOCUS_FILE}: ${skill} is not a skill`);

const plain = worklist(root, {today: day, focus: NO_FOCUS});
const focused = worklist(root, {today: day});
const before = new Map(plain.tasks.map((task) => [task.key, task]));
assert.ok(plain.tasks.every((task) => task.focus === false), 'no focus list, no focus');
assert.deepEqual(new Set(focused.tasks.map((task) => task.key)), new Set(before.keys()), 'focus changes order and priority, never which tasks there are');
const inFocus = focused.tasks.filter((task) => task.focus);
assert.ok(inFocus.some((task) => focusShelves.has(task.shelf)) && inFocus.some((task) => task.id && !focusShelves.has(task.shelf)), 'focus shelves and Learning rows both count');
const central = focused.tasks.filter((task) => task.kind === 'stale-evidence' && focusShelves.has(task.shelf));
assert.ok(central.length > 0 && central.every((task) => task.priority === 2 && task.focus), 'stale evidence on a focus shelf is priority 2');
assert.ok(central.some((task) => before.get(task.key).priority === 3), 'and some of it was priority 3 without the focus list');
for (const task of focused.tasks) {
  if (!(task.kind === 'stale-evidence' && focusShelves.has(task.shelf))) assert.equal(task.priority, before.get(task.key).priority, `${task.key}: focus moves only stale evidence on a focus shelf`);
}
for (const priority of [2, 3, 4]) {
  const order = focused.tasks.filter((task) => task.priority === priority).map((task) => task.focus);
  assert.ok(order.indexOf(false) === -1 || !order.slice(order.indexOf(false)).includes(true), `priority ${priority}: no focus task after an ordinary one`);
}
// Priority 1 keeps its date order, even with the last of its tasks' shelf in focus.
const first = plain.tasks.filter((task) => task.priority === 1);
assert.ok(first.length > 1, 'this day has several priority-1 tasks');
const urgentShelf = first.at(-1).shelf;
const urgent = worklist(root, {today: day, focus: {shelves: [urgentShelf], learning: NO_FOCUS.learning}});
const urgentFirst = urgent.tasks.filter((task) => task.priority === 1);
assert.ok(urgentFirst.some((task) => task.focus) && !urgentFirst[0].focus, `the last priority-1 task's shelf (${urgentShelf}) is in focus, and the first task is not on it`);
assert.deepEqual(urgentFirst.map((task) => task.key), first.map((task) => task.key), 'a deadline is a deadline whatever the shelf');
const second = urgent.tasks.filter((task) => task.priority === 2).map((task) => task.focus);
if (second.includes(true)) assert.ok(second[0], 'below priority 1 the focus shelf leads');

console.log(`maintenance worklist passed: ${dated} passed dates on non-deadline rows asked about, ${cohortHints} cohort notes that read like a deadline flagged (day ${today}); focus tier: ${inFocus.length} focus tasks first within priorities 2-4, ${central.length} stale-evidence tasks on focus shelves at priority 2, priority 1 in date order (day ${day}).`);
