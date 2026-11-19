// The atlas layout (plugins/lib/plate-layout.js): where the Landscape's
// shelves sit in their group's plate, and how the field map divides, both
// decided from counts at build time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {
  PLATE_TRACKS,
  boxRows,
  buildAtlasLayout,
  compositions,
  featuredPhrases,
  featuredRows,
  featuredSpan,
  fieldRows,
  fieldWeight,
  plateBoxes,
  platePlacements,
  shelfLoad,
  stackings,
  SUB_ROWS,
  wrapShare,
} = require('../plugins/lib/plate-layout.js');
const {FOLD_WIDE} = require('../plugins/lib/fold-rule.js');

// Compositions: every ordered way to fill a row.
assert.deepEqual(compositions(4, 1), [[4]]);
assert.deepEqual(compositions(4, 2), [[1, 3], [2, 2], [3, 1]]);
assert.equal(compositions(5, 3).length, 6);
assert.ok(compositions(5, 3).every((parts) => parts.reduce((a, b) => a + b, 0) === 5 && parts.every((part) => part >= 1)));

// What a shelf shows is the fold rule's answer, never this module's.
assert.deepEqual(shelfLoad({key: 'a', total: 11, featured: 0}), {key: 'a', featured: 0, names: 11, folds: false, wrap: 0, phrases: []});
assert.deepEqual(shelfLoad({key: 'a', total: 60, featured: 2}), {key: 'a', featured: 2, names: FOLD_WIDE.room, folds: true, wrap: 0, phrases: []});
assert.deepEqual(
  shelfLoad({key: 'a', total: 60, featured: 2, preferred: 9}),
  {key: 'a', featured: 2, names: 9, folds: true, wrap: 0, phrases: []},
  'a short reviewed overview is never padded',
);

// Long names wrap: the share is read from the names and the pillar's usual
// fact, and a box of names that wrap is taller.
assert.equal(wrapShare([], 'tools'), 0);
assert.equal(wrapShare([{name: 'Pi'}, {name: 'A name long enough to need a second line'}], 'tools'), 0.5);
assert.ok(
  wrapShare([{name: 'Hugging Face GPU Grants'}], 'opportunities') > wrapShare([{name: 'Hugging Face GPU Grants'}], 'tools'),
  'an opportunity\'s date or state takes room on its line',
);
for (let cols = 1; cols < 6; cols += 1) {
  assert.ok(
    boxRows({key: 'a', featured: 0, names: 20, folds: false, wrap: 0.5}, cols) > boxRows({key: 'a', featured: 0, names: 20, folds: false, wrap: 0}, cols),
    `${cols} columns: names that wrap make a taller box`,
  );
}

// A Featured entry takes two columns only where pairs tile the box.
assert.deepEqual([1, 2, 3, 4, 5].map(featuredSpan), [1, 2, 1, 2, 1]);

// A wider box is never taller, and a Featured entry costs more than a name.
for (const shelf of [
  {key: 'a', featured: 0, names: 20, folds: true},
  {key: 'b', featured: 3, names: 13, folds: false},
  {key: 'c', featured: 1, names: 0, folds: false},
  {key: 'd', featured: 2, names: 20, folds: true, wrap: 0.4},
  {key: 'e', featured: 0, names: 7, folds: false, wrap: 1},
]) {
  for (let cols = 1; cols < 6; cols += 1) {
    assert.ok(boxRows(shelf, cols + 1) <= boxRows(shelf, cols), `${shelf.key}: ${cols + 1} columns is no taller than ${cols}`);
  }
}
assert.ok(
  boxRows({key: 'a', featured: 1, names: 4, folds: false}, 1) > boxRows({key: 'a', featured: 0, names: 5, folds: false}, 1),
  'a Featured entry is taller than a name',
);

// The editor's phrase is printed whole (2026-11-12), so its length sets a
// Featured row's height: more lines in one column than in two, and never
// less than the logo.
assert.deepEqual(featuredPhrases([{landmark: 'x', recommendedFor: 'abc'}, {}, {landmark: 'y'}]), [3, 0]);
assert.equal(featuredRows(0, 1), featuredRows(20, 2), 'no phrase, or one short line: the logo\'s height');
assert.ok(featuredRows(90, 1) > featuredRows(90, 2), 'a long phrase takes more lines in one column');
assert.ok(
  boxRows({key: 'a', featured: 2, names: 4, folds: false, wrap: 0, phrases: [30, 90]}, 2) >
    boxRows({key: 'a', featured: 2, names: 4, folds: false, wrap: 0, phrases: [30, 30]}, 2),
  'a box with a long phrase is taller',
);

// Stackings: consecutive runs of at most three, in at most `columns` runs.
assert.deepEqual(stackings(2, 2), [[1, 1], [2]]);
assert.deepEqual(stackings(4, 1), [], 'four shelves do not stack in one column');
assert.ok(stackings(5, 3).every((sizes) => sizes.length <= 3 && sizes.every((size) => size >= 1 && size <= 3) && sizes.reduce((a, b) => a + b, 0) === 5));

/** The boxes as a painted grid: which shelf owns each cell, so overlaps and
 * holes are plain to see. */
function paint(boxes, tracks) {
  const cells = new Map();
  for (const box of boxes) {
    assert.ok(Number.isInteger(box.col) && Number.isInteger(box.span) && Number.isInteger(box.row) && Number.isInteger(box.rows), `${box.key}: whole grid lines`);
    assert.ok(box.col >= 1 && box.col + box.span - 1 <= tracks, `${box.key}: inside the ${tracks} tracks`);
    for (let row = box.row; row < box.row + box.rows; row += 1) {
      for (let col = box.col; col < box.col + box.span; col += 1) {
        const at = `${row}:${col}`;
        assert.ok(!cells.has(at), `${box.key} overlaps ${cells.get(at)} at ${at}`);
        cells.set(at, box.key);
      }
    }
  }
  const lastRow = Math.max(0, ...boxes.map((box) => box.row + box.rows - 1));
  assert.equal(lastRow % SUB_ROWS, 0, 'the plate ends on a whole row of boxes');
  assert.equal(cells.size, lastRow * tracks, `no holes: ${cells.size} cells of ${lastRow * tracks}`);
  return lastRow / SUB_ROWS;
}

// Every shelf is placed once, in order; boxes tile the plate with no hole
// and no overlap.
const sample = [
  {key: 'chat', featured: 3, names: 13, folds: false},
  {key: 'bots', featured: 0, names: 7, folds: false},
  {key: 'extensions', featured: 2, names: 20, folds: true},
  {key: 'editors', featured: 2, names: 9, folds: false},
  {key: 'agents', featured: 3, names: 20, folds: true},
  {key: 'cloud', featured: 1, names: 19, folds: false},
  {key: 'builders', featured: 2, names: 20, folds: true},
];
for (const tracks of PLATE_TRACKS) {
  const boxes = plateBoxes(sample, tracks);
  assert.deepEqual(boxes.map((box) => box.key), sample.map((shelf) => shelf.key), `${tracks} tracks: manifest order is kept`);
  const rows = paint(boxes, tracks);
  assert.ok(rows < sample.length, `${tracks} tracks: shelves sit side by side, not one band each`);
  // Reading order: a later box never starts above and left of an earlier one.
  for (let index = 1; index < boxes.length; index += 1) {
    const before = boxes[index - 1];
    const box = boxes[index];
    const sameRow = Math.ceil(before.row / SUB_ROWS) === Math.ceil(box.row / SUB_ROWS);
    assert.ok(
      sameRow ? box.col > before.col || (box.col === before.col && box.row > before.row) : box.row > before.row,
      `${tracks} tracks: ${box.key} follows ${before.key} on screen`,
    );
  }
}
// One shelf alone takes the whole row; none is an empty plate.
assert.deepEqual(plateBoxes([sample[0]], 4), [{key: 'chat', col: 1, span: 4, row: 1, rows: SUB_ROWS}]);
assert.deepEqual(plateBoxes([], 4), []);
// Two equal shelves share a row equally.
assert.deepEqual(
  plateBoxes([{key: 'a', featured: 0, names: 20, folds: true}, {key: 'b', featured: 0, names: 20, folds: true}], 4).map((box) => [box.col, box.span]),
  [[1, 2], [3, 2]],
);
// A long shelf beside a short one gets the wider box.
const uneven = plateBoxes([{key: 'long', featured: 0, names: 20, folds: true}, {key: 'short', featured: 0, names: 5, folds: false}], 4);
assert.ok(uneven[0].span > uneven[1].span, 'the longer shelf is the wider box');
// Two short shelves stack beside a long one instead of each leaving half a
// box empty.
const stacked = plateBoxes(
  [{key: 'long', featured: 0, names: 20, folds: true}, {key: 'short-a', featured: 0, names: 7, folds: false}, {key: 'short-b', featured: 0, names: 8, folds: false}],
  2,
);
assert.deepEqual(stacked.map((box) => [box.col, box.row, box.rows]), [[1, 1, 6], [2, 1, 3], [2, 4, 3]], 'short shelves share a column');
// ...but a row is never stacks alone: at least one column of it is one box.
for (const tracks of PLATE_TRACKS) {
  const byRow = new Map();
  for (const box of plateBoxes(sample, tracks)) {
    const row = Math.ceil(box.row / SUB_ROWS);
    byRow.set(row, [...(byRow.get(row) ?? []), box]);
  }
  for (const [row, boxes] of byRow) {
    assert.ok(
      boxes.every((box) => box.rows === SUB_ROWS) || boxes.some((box) => box.rows === SUB_ROWS),
      `${tracks} tracks, row ${row}: stacks sit beside a whole box`,
    );
  }
}
// platePlacements is plateBoxes for every width, keyed by shelf.
const placements = platePlacements(sample);
assert.deepEqual(Object.keys(placements), sample.map((shelf) => shelf.key));
assert.ok(Object.values(placements).every((list) => list.length === PLATE_TRACKS.length && list.every((place) => place.length === 4)));
// Deterministic: the same counts give the same layout.
assert.deepEqual(platePlacements(sample), placements);

// The field map: sizes follow the square root, order is kept, every area is a cell.
assert.ok(fieldWeight(900) - fieldWeight(0) === 30, 'a cell grows with the square root of its count');
assert.ok(fieldWeight(0) > 0, 'an area with little in it still has room for its name');
const areas = [{key: 'a', count: 198}, {key: 'b', count: 151}, {key: 'c', count: 181}, {key: 'd', count: 249}, {key: 'e', count: 58}, {key: 'f', count: 77}];
const narrow = fieldRows(areas, 0.34);
assert.deepEqual(narrow.flatMap((row) => row.cells.map((cell) => cell.key)), areas.map((area) => area.key));
assert.ok(narrow.length >= 2, 'six areas in a third of the band stack in rows');
assert.equal(fieldRows([{key: 'only', count: 10}], 0.3).length, 1);

// The real catalogue: every drawn shelf has a span at every width, and each
// group's rows are full at every width.
const landscape = JSON.parse(fs.readFileSync(new URL('../data/landscape.json', import.meta.url), 'utf8'));
const atlas = buildAtlasLayout(landscape);
assert.deepEqual(atlas.tracks, [...PLATE_TRACKS]);
let shelves = 0;
for (const category of landscape.categories) {
  const pillar = atlas.field.find((entry) => entry.key === category.key);
  assert.ok(pillar, `${category.key} is on the field map`);
  const drawnAreas = category.groups.filter((group) => category.subcategories.some((sub) => sub.group === group.key && sub.items.length > 0));
  assert.deepEqual(
    pillar.rows.flatMap((row) => row.cells.map((cell) => cell.key)),
    drawnAreas.map((group) => group.key),
    `${category.key}: every area is a cell, in manifest order`,
  );
  for (const group of drawnAreas) {
    const plate = atlas.plates[`${category.key}/${group.key}`];
    const drawn = category.subcategories.filter((sub) => sub.group === group.key && sub.items.length > 0);
    assert.deepEqual(Object.keys(plate), drawn.map((sub) => sub.key), `${category.key}/${group.key}: every shelf has a box`);
    shelves += drawn.length;
    PLATE_TRACKS.forEach((tracks, index) => {
      paint(drawn.map((sub) => {
        const [col, span, row, rows] = plate[sub.key][index];
        return {key: sub.key, col, span, row, rows};
      }), tracks);
    });
  }
}
const total = atlas.field.reduce((sum, pillar) => sum + pillar.weight, 0);
for (const pillar of atlas.field) {
  assert.ok(pillar.weight / total > 0.2 && pillar.weight / total < 0.5, `${pillar.key} takes a readable share of the band`);
}

console.log(`plate layout: ${shelves} shelves in ${Object.keys(atlas.plates).length} plates, tiled without holes at ${PLATE_TRACKS.join('/')} tracks; field map of ${atlas.field.reduce((sum, pillar) => sum + pillar.rows.reduce((count, row) => count + row.cells.length, 0), 0)} areas`);
