// The shared fold rule (plugins/lib/fold-rule.js): a list folds only when the
// fold saves real space, judged separately for wide screens and phones.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {FOLD_WIDE, FOLD_PHONE, foldPlan, shownBeforeFold, foldAtLeast, splitForFold} =
  createRequire(import.meta.url)('../plugins/lib/fold-rule.js');

// The owner's example: an 11-entry shelf never hides its last name.
assert.deepEqual(foldPlan(11, 8), {wide: 11, phone: 11}, 'an 11-entry shelf shows whole');
assert.deepEqual(foldPlan(7, 6), {wide: 7, phone: 7}, 'a 7-entry shelf shows whole');
// A shelf that fits the wide preview shows whole there, whatever its overview.
assert.deepEqual(foldPlan(18, 4), {wide: 18, phone: 12}, 'fits wide; the phone folds six or more');
assert.deepEqual(foldPlan(13, 13), {wide: 13, phone: 13}, 'a phone does not fold one name away');
assert.deepEqual(foldPlan(17, 17), {wide: 17, phone: 17}, 'a phone does not fold five names away');
// A longer shelf folds only when the fold hides enough.
assert.deepEqual(foldPlan(24, 20), {wide: 24, phone: 12}, 'four hidden names are not worth a wide fold');
assert.deepEqual(foldPlan(28, 20), {wide: 20, phone: 12}, 'eight hidden names fold on a wide screen');
assert.deepEqual(foldPlan(320, 20), {wide: 20, phone: 12}, 'a long shelf folds on both');
assert.deepEqual(foldPlan(40, 9), {wide: 9, phone: 9}, 'a short reviewed overview is never padded');
assert.deepEqual(foldPlan(40, 0), {wide: 0, phone: 0}, 'no overview: the long shelf opens folded');
// Invariants over every size and preview length.
for (let total = 0; total <= 120; total += 1) {
  for (let preferred = 0; preferred <= 25; preferred += 1) {
    const {wide, phone} = foldPlan(total, preferred);
    assert.ok(phone <= wide && wide <= total, `${total}/${preferred}: the phone shows a prefix of the wide preview`);
    if (wide < total) assert.ok(total - wide >= FOLD_WIDE.minHidden && total > FOLD_WIDE.room, `${total}/${preferred}: a wide fold saves space`);
    if (phone < total) assert.ok(total - phone >= FOLD_PHONE.minHidden && total > FOLD_PHONE.room, `${total}/${preferred}: a phone fold saves space`);
    if (wide < total) assert.ok(phone < total, `${total}/${preferred}: a wide fold implies a phone fold`);
  }
}
assert.equal(shownBeforeFold(30, 50, FOLD_WIDE), 20, 'the preview never exceeds its room');
assert.equal(foldAtLeast(10, 6, 6), 10, 'the tile maps keep a short list whole');
assert.equal(foldAtLeast(12, 6, 6), 6, 'and fold a list six rows longer than its preview');
assert.deepEqual(splitForFold(['a', 'b', 'c', 'd', 'e'], 3), {shown: ['a', 'b', 'c', 'd', 'e'], more: []}, 'two hidden is no fold');
assert.deepEqual(splitForFold([...'abcdefghij'], 3).more.length, 7, 'seven hidden folds');

console.log('fold rule: previews fold only when they hide enough, wide and phone, for every size up to 120');
