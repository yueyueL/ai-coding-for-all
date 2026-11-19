// The maintenance worklist's verify tasks for dated rows (2026-11-11,
// fixes/opportunities C2): any live row whose date has passed raises a task,
// whatever its lifecycle — a deadline or closing date as `deadline-passed`,
// a cohort or a row between rounds as `date-passed` — and a cohort whose own
// note reads like a closing date raises `cohort-is-deadline`. Until then only
// `deadline` and `closing` rows were asked about, and five cohort rows with a
// passed date stayed on /closing-soon as "Cohort date".
//
// Run over the real catalogue with a pinned day, as a property of every row.
import assert from 'node:assert/strict';
import {loadHubModel} from './doctor.mjs';
import {COHORT_READS_AS_DEADLINE, cohortReading, worklist} from './lib/maintenance-worklist.mjs';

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

console.log(`maintenance worklist passed: ${dated} passed dates on non-deadline rows asked about, ${cohortHints} cohort notes that read like a deadline flagged (day ${today}).`);
