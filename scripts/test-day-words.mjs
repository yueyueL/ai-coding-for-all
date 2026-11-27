// What a dated row's day is, and the words every map and the Opportunity
// Navigator print for it (src/lib/dayWords.ts), fed by the build's reading
// of a cohort's own note (plugins/lib/dated-windows.js cohortDateMeans).
//
// WHY (final review, 2026-11-12). The Landscape said "Starts on set dates"
// of every cohort, so Code the Dream — whose note says it "closes for
// applications on 1 November 2026" — read as open eleven days after it
// closed, while the Navigator said "Closed 1 Nov 2026" and Closing soon
// "Applications closed". Each case below is a real note's sentence.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {cohortChipText, cohortDay, dayIsPast, dayKind, dayWordText} from '../src/lib/dayWords.ts';

const require = createRequire(import.meta.url);
const {cohortDateMeans} = require('../plugins/lib/dated-windows.js');

// The kinds and their words, ahead and passed.
assert.equal(dayKind('deadline'), 'closes');
assert.equal(dayKind('closing', 'starts'), 'closes', 'only a cohort reads its note');
assert.equal(dayKind('cohort', 'apply-by'), 'apply-by');
assert.equal(dayKind('cohort', null), 'cohort', 'a cohort date the note does not explain is never a start');
assert.deepEqual(
  ['closes', 'apply-by', 'starts', 'ends', 'cohort'].map((kind) => [dayWordText(kind, false), dayWordText(kind, true)]),
  [
    ['Closes', 'Closed'],
    ['Apply by', 'Closed'],
    ['Starts', 'Started'],
    ['Ends', 'Ended'],
    // CHANGED 2026-11-28 (first-visit review, ux-8): it said "Cohort date".
    ['Next date', 'Date passed'],
  ],
);

// Passed: the reader's clock once it is known; before it, only the build's
// finding against the catalogue's last update.
assert.equal(dayIsPast('2026-11-01', null), false, 'the server says nothing passed it was not told about');
assert.equal(dayIsPast('2026-11-01', null, true), true, 'the server says what the data alone knows');
assert.equal(dayIsPast('2026-11-01', '2026-11-01', true), false, 'on its day it is not behind the reader');
assert.equal(dayIsPast('2026-11-01', '2026-11-02'), true);

// Three cohorts as the final review measured them, each read from its note.
const CODE_THE_DREAM =
  'Classes run in rounds. The Spring 2027 class (formerly called Winter 2026) closes for applications on 1 November 2026.';
const CYBERPORT =
  'Application Timeline still lists the next open Hong Kong Programme intake as February 2027 with online application deadline 1 December 2026 (vetting January 2027).';
const SCHOOL_21 =
  'The homepage lists the nearest selection intensives, which start on 30 November in Samarkand and in Tashkent.';
const read = (note, lifecycleDate, passedAtBuild = false) => ({
  lifecycle: 'cohort',
  lifecycleDate,
  means: cohortDateMeans(note, lifecycleDate),
  passedAtBuild,
});

{
  // Built after 1 November: the server already says it closed.
  const day = cohortDay(read(CODE_THE_DREAM, '2026-11-01', true), null);
  assert.equal(day.kind, 'apply-by');
  assert.equal(cohortChipText(day, null), 'Closed 1 Nov 2026');
  assert.equal(cohortChipText(cohortDay(read(CODE_THE_DREAM, '2026-11-01', true), '2026-11-12'), '2026-11-12'), 'Closed 1 Nov 2026');
  // A reader on its last day still has it open, whatever the build found.
  assert.equal(cohortChipText(cohortDay(read(CODE_THE_DREAM, '2026-11-01', true), '2026-11-01'), '2026-11-01'), 'Apply by 1 Nov');
}
{
  const day = cohortDay(read(CYBERPORT, '2026-12-01'), null);
  assert.equal(cohortChipText(day, null), 'Apply by 1 Dec 2026', 'the server prints the year');
  assert.equal(cohortChipText(cohortDay(read(CYBERPORT, '2026-12-01'), '2026-11-12'), '2026-11-12'), 'Apply by 1 Dec');
  assert.equal(cohortChipText(cohortDay(read(CYBERPORT, '2026-12-01'), '2026-12-02'), '2026-12-02'), 'Closed 1 Dec 2026');
}
{
  const day = cohortDay(read(SCHOOL_21, '2026-11-30'), '2026-11-12');
  assert.equal(cohortChipText(day, '2026-11-12'), 'Starts 30 Nov');
  assert.equal(cohortChipText(cohortDay(read(SCHOOL_21, '2026-11-30'), '2027-01-05'), '2027-01-05'), 'Started 30 Nov 2026');
}
{
  // A note that names the day but not what it is: a cohort date, no more.
  const note = 'In person in Las Vegas, 30 November – 4 December 2026.';
  assert.equal(cohortChipText(cohortDay(read(note, '2026-11-30'), null), null), 'Next date 30 Nov 2026');
  assert.equal(cohortChipText(cohortDay(read(note, '2026-11-30', true), null), null), 'Date passed 30 Nov 2026');
}

// Nothing to say: not a cohort, or a cohort without a day (it keeps "Starts
// on set dates").
assert.equal(cohortDay({lifecycle: 'deadline', lifecycleDate: '2026-11-01'}, null), null);
assert.equal(cohortDay({lifecycle: 'cohort', lifecycleDate: null}, null), null);
assert.equal(cohortDay({lifecycle: 'cohort', lifecycleDate: 'Rolling intakes'}, null), null);

console.log('Day words tests passed: a cohort\'s day says what its note says it is, and "Closed" only once it has passed.');
