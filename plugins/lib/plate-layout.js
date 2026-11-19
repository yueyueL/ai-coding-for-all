// THE ATLAS LAYOUT: where the Landscape's shelves sit, decided from counts at
// build time (whole-site round, 2026-11-11; audit/landscape.md, "Atlas
// plates").
//
// The Landscape used to give every shelf a full-width band, so a 900px
// screen showed two shelves and nothing showed how large one area is against
// another. A map shows neighbours: each area is now a PLATE whose shelves are
// boxes packed side by side, and the page opens with a FIELD MAP of the
// areas as cells sized by what they hold.
//
// Two layouts come out of here, both pure functions of entry counts:
//
//   plate boxes  a group's shelves, in their manifest order, cut into rows
//                of boxes. A row is `tracks` name-columns wide (2 to 5 by
//                screen width); each box takes a whole number of them, and
//                two or three short shelves may share one column, stacked,
//                beside a long one. The cut and the widths are chosen so the
//                columns of a row need nearly the same height: the grid
//                stretches them to end level, and what is minimised is the
//                empty room inside them.
//   field map    each pillar's areas as rows of cells whose widths follow
//                the square root of their entry counts (over a floor each
//                cell needs for its words), so 1,133 courses do not squeeze
//                58 fine-tuning tools out of sight; every cell prints its
//                real count.
//
// HOW MANY names a shelf shows is not decided here: that is fold-rule.js, and
// this module reads its answer. No measurement happens in the browser, so
// nothing moves when the page hydrates. CommonJS and dependency-free:
// plugins/materials-index.js writes the default layout into
// landscape-atlas.json, src/pages/landscape.tsx calls the same function when
// a filter changes what the shelves hold, and scripts/test-plate-layout.mjs
// runs it.

const {FOLD_WIDE, foldPlan} = require('./fold-rule');

/** The widths a plate is laid out for, in name-columns per row. The page's
 * stylesheet picks one by screen width (landscape.module.css, `.plate`); a
 * phone stacks the boxes and needs no layout. */
const PLATE_TRACKS = Object.freeze([2, 3, 4, 5]);

// Heights in units of one name row (2rem). They only have to rank layouts,
// not predict pixels: a name that wraps costs a little more than this says.
const HEAD_ROWS = 1.5; // the shelf's name and count
const FOLD_ROWS = 1.3; // "Show all N"
// A Featured entry: a 40px logo beside its name and the editor's phrase in
// full (2026-11-12: the phrase was cut to one or two lines, and read as
// broken). Its height follows the phrase's length and the room it has: about
// PHRASE_CHARS[span] characters a line beside the logo, in a box one or two
// name-columns wide; never shorter than the logo.
const FEATURED_MIN_ROWS = 1.6;
const FEATURED_LINE_ROWS = 0.6;
const FEATURED_PAD_ROWS = 0.35;
const PHRASE_CHARS = Object.freeze({1: 26, 2: 62});
// What starting another row of boxes costs, beyond its height: the gap, and
// a neighbour lost. Without it the shortest plate is often every long shelf
// alone on a full-width row, which is the page of bands this replaces.
const ROW_ROWS = 3;
// A name that wraps: its second line, in name rows. A name-column is about
// 15rem, which holds about WRAP_CHARS characters of a 14.4px name and the
// quiet fact after it; the fact's usual length differs by pillar (a tool's
// "freemium" only when not free, an opportunity's "for students", "rolling"
// or "closes 30 Nov 2026" nearly always). Long names are what leave a
// stretched box empty under a shorter neighbour when every name counts as one line
// (measured 2026-11-11: 9% of the plates' box area at 1440px).
const WRAP_ROWS = 0.6;
const WRAP_CHARS = 28;
const FACT_CHARS = Object.freeze({tools: 4, resources: 2, opportunities: 12});

/**
 * @typedef {object} ShelfLoad
 * @property {string} key
 * @property {number} featured  Featured entries drawn at the head of the grid
 * @property {number} names     ordinary names shown before the fold
 * @property {boolean} folds    a "Show all N" control follows
 * @property {number} wrap      the share of its names expected to take two lines
 * @property {number[]} phrases the length of each Featured entry's phrase, in order
 */

/**
 * The share of a shelf's names that wrap to a second line in a name-column
 * (an estimate from their length; see WRAP_CHARS).
 * @param {readonly {name?: string}[]} items
 * @param {string} pillar
 * @returns {number}
 */
function wrapShare(items, pillar) {
  if (items.length === 0) return 0;
  const room = WRAP_CHARS - (FACT_CHARS[pillar] ?? 0);
  return Math.round((items.filter((item) => (item.name ?? '').length > room).length / items.length) * 100) / 100;
}

/**
 * How tall `names` names are, in name rows, set `cols` to a row: a row is
 * as tall as its tallest name, so a row of several is likelier to hold one
 * that wraps.
 * @param {number} names
 * @param {number} cols
 * @param {number} wrap
 * @returns {number}
 */
function namesHeight(names, cols, wrap) {
  const line = (/** @type {number} */ count) => 1 + WRAP_ROWS * (1 - (1 - wrap) ** count);
  const full = Math.floor(names / cols);
  const last = names % cols;
  return full * line(cols) + (last > 0 ? line(last) : 0);
}

/**
 * What a shelf shows on a wide screen, from its counts and the fold rule.
 * @param {{key: string, total: number, featured: number, preferred?: number, wrap?: number, phrases?: readonly number[]}} shelf
 *   `preferred`: how many names its reviewed overview asks to lead with;
 *   `wrap`: wrapShare of its entries; `phrases`: featuredPhrases of them.
 * @returns {ShelfLoad}
 */
function shelfLoad({key, total, featured, preferred = FOLD_WIDE.room, wrap = 0, phrases = []}) {
  const names = Math.max(0, total - featured);
  const plan = foldPlan(names, Math.min(preferred, FOLD_WIDE.room));
  return {key, featured, names: plan.wide, folds: plan.wide < names, wrap, phrases: [...phrases]};
}

/**
 * The length of each Featured entry's phrase ("Recommended for"), in the
 * order the shelf draws them.
 * @param {readonly {landmark?: string | null, recommendedFor?: string | null}[]} items
 * @returns {number[]}
 */
function featuredPhrases(items) {
  return items.filter((item) => item.landmark).map((item) => (item.recommendedFor ?? '').length);
}

/**
 * How tall one Featured entry is, in name rows, `span` name-columns wide.
 * @param {number} length  its phrase's length in characters (0: none)
 * @param {number} span
 * @returns {number}
 */
function featuredRows(length, span) {
  const lines = length > 0 ? Math.ceil(length / (PHRASE_CHARS[span] ?? PHRASE_CHARS[1])) : 0;
  return Math.max(FEATURED_MIN_ROWS, FEATURED_PAD_ROWS + FEATURED_LINE_ROWS * (1 + lines));
}

/**
 * How many name-columns a Featured entry takes in a box `cols` wide: two
 * where they tile the box (2 or 4 columns), one otherwise. Two in a box of
 * three would leave the third column empty beside every Featured entry.
 * @param {number} cols
 * @returns {number}
 */
function featuredSpan(cols) {
  return cols % 2 === 0 ? 2 : 1;
}

/**
 * How tall a shelf's box is when it is `cols` name-columns wide. A Featured
 * entry's row is taller than a name's; names continue beside the last one.
 * @param {ShelfLoad} shelf
 * @param {number} cols
 * @returns {number}
 */
function boxRows(shelf, cols) {
  const span = featuredSpan(cols);
  const perRow = cols / span;
  // A row of Featured entries is as tall as its longest phrase needs.
  let marks = 0;
  for (let first = 0; first < shelf.featured; first += perRow) {
    let tallest = FEATURED_MIN_ROWS;
    for (let at = first; at < Math.min(shelf.featured, first + perRow); at += 1) {
      tallest = Math.max(tallest, featuredRows(shelf.phrases?.[at] ?? 0, span));
    }
    marks += tallest;
  }
  const lastCount = shelf.featured > 0 ? ((shelf.featured - 1) % perRow) + 1 : 0;
  const beside = cols - lastCount * span;
  const nameRows = namesHeight(Math.max(0, shelf.names - (shelf.featured > 0 ? beside : 0)), cols, shelf.wrap ?? 0);
  return HEAD_ROWS + marks + nameRows + (shelf.folds ? FOLD_ROWS : 0);
}

/** Every way to write `total` as an ordered sum of `parts` positive integers.
 * @param {number} total
 * @param {number} parts
 * @returns {number[][]} */
function compositions(total, parts) {
  if (parts === 1) return [[total]];
  const out = [];
  for (let first = 1; first <= total - parts + 1; first += 1) {
    for (const rest of compositions(total - first, parts - 1)) out.push([first, ...rest]);
  }
  return out;
}

/** How many shelves one column of a row may stack. */
const STACK_MAX = 3;
/** The grid rows one row of boxes is drawn on, so a column of one, two or
 * three stacked shelves each divides it evenly. */
const SUB_ROWS = 6;
// The gap between two stacked boxes, and a small charge for stacking at all
// (a plain row wins a tie).
const STACK_GAP_ROWS = 0.4;
const STACK_ROWS = 0.3;

/** Every way to cut `count` consecutive items into at most `columns` runs of
 * at most STACK_MAX: the sizes of the runs, in order.
 * @param {number} count
 * @param {number} columns
 * @returns {number[][]} */
function stackings(count, columns) {
  if (count === 0) return [[]];
  if (columns === 0) return [];
  const out = [];
  for (let size = 1; size <= Math.min(STACK_MAX, count); size += 1) {
    for (const rest of stackings(count - size, columns - 1)) out.push([size, ...rest]);
  }
  return out;
}

/**
 * @typedef {object} PlateBox
 * @property {string} key
 * @property {number} col   first track, from 1
 * @property {number} span  tracks wide (its inner name-columns)
 * @property {number} row   first grid row, from 1
 * @property {number} rows  grid rows tall (SUB_ROWS for a box alone in its column)
 */

/**
 * Place a group's shelves on a plate `tracks` columns wide. Order is kept:
 * the boxes read left to right, a column's stack top to bottom, then the next
 * row, in manifest order (which is the keyboard's order too).
 *
 * The cost of a row is its height (every column in it is stretched to the
 * tallest), a share of the room left empty under its shorter columns, and a
 * fixed charge for the row itself; the cut with the least total cost wins.
 * Exhaustive over consecutive cuts, which is cheap: a group has at most a
 * dozen shelves.
 *
 * @param {readonly ShelfLoad[]} shelves
 * @param {number} tracks
 * @returns {PlateBox[]}
 */
function plateBoxes(shelves, tracks) {
  const count = shelves.length;
  /** @type {({cost: number, rows: {sizes: number[], spans: number[]}[], from: number} | null)[]} */
  const best = [{cost: 0, rows: [], from: 0}];
  for (let end = 1; end <= count; end += 1) {
    let winner = null;
    for (let start = Math.max(0, end - tracks * STACK_MAX); start < end; start += 1) {
      const previous = best[start];
      if (!previous) continue;
      for (const sizes of stackings(end - start, tracks)) {
        // Short shelves stack BESIDE a long one: a row of nothing but stacks
        // is columns several screens tall, where reading and the Tab key
        // run down one and jump back up to the next.
        if (sizes.some((size) => size > 1) && !sizes.some((size) => size === 1)) continue;
        for (const spans of compositions(tracks, sizes.length)) {
          let at = start;
          let stacked = 0;
          const heights = sizes.map((size, index) => {
            let height = (size - 1) * STACK_GAP_ROWS;
            for (let offset = 0; offset < size; offset += 1) height += boxRows(shelves[at + offset], spans[index]);
            at += size;
            if (size > 1) stacked += size;
            return height;
          });
          const tallest = Math.max(...heights);
          const empty = heights.reduce((sum, height, index) => sum + (tallest - height) * spans[index], 0);
          const cost = previous.cost + ROW_ROWS + tallest + empty / tracks + stacked * STACK_ROWS;
          if (winner === null || cost < winner.cost - 1e-9) {
            winner = {cost, rows: [...previous.rows, {sizes, spans}], from: start};
          }
        }
      }
    }
    best.push(winner);
  }
  /** @type {PlateBox[]} */
  const boxes = [];
  let index = 0;
  best[count].rows.forEach((row, rowIndex) => {
    let col = 1;
    row.sizes.forEach((size, column) => {
      const rows = SUB_ROWS / size;
      for (let offset = 0; offset < size; offset += 1) {
        boxes.push({
          key: shelves[index].key,
          col,
          span: row.spans[column],
          row: rowIndex * SUB_ROWS + offset * rows + 1,
          rows,
        });
        index += 1;
      }
      col += row.spans[column];
    });
  });
  return boxes;
}

/**
 * A plate's placements for every width at once: {shelfKey: [[col, span, row,
 * rows] at 2 tracks, at 3, at 4, at 5]}, the shape the page writes into each
 * box's style.
 * @param {readonly ShelfLoad[]} shelves
 * @returns {Record<string, number[][]>}
 */
function platePlacements(shelves) {
  /** @type {Record<string, number[][]>} */
  const out = Object.fromEntries(shelves.map((shelf) => [shelf.key, []]));
  for (const tracks of PLATE_TRACKS) {
    for (const box of plateBoxes(shelves, tracks)) out[box.key].push([box.col, box.span, box.row, box.rows]);
  }
  return out;
}

// What every cell of the field map gets before its count is considered:
// room for a name, a count and a few logos. On top of it a cell grows with
// the square root of its count.
const FIELD_FLOOR = 7;

/** The size a count is drawn at on the field map: a floor every cell needs
 * for its words, plus the square root of the count. */
function fieldWeight(count) {
  return FIELD_FLOOR + Math.sqrt(Math.max(0, count));
}

// The field map band a pillar's cells are fitted to, in CSS pixels: the page
// measure at 1440 and the band's height. Only the proportions matter.
const FIELD_BAND = Object.freeze({width: 1392, height: 150});
/** The shape a cell reads best at: a name and a count over a row of logos. */
const FIELD_CELL_ASPECT = 2.4;

/**
 * One pillar's areas as rows of cells. Rows keep the areas' order; the split
 * into one, two or three rows is the one whose cells come closest to
 * FIELD_CELL_ASPECT when the pillar is `share` of the band wide.
 * @param {readonly {key: string, count: number}[]} areas
 * @param {number} share  the pillar's part of the band's width, 0 to 1
 * @returns {{weight: number, cells: {key: string, weight: number}[]}[]}
 */
function fieldRows(areas, share) {
  const cells = areas.map((area) => ({key: area.key, weight: fieldWeight(area.count)}));
  const total = cells.reduce((sum, cell) => sum + cell.weight, 0) || 1;
  const width = FIELD_BAND.width * share;
  let winner = null;
  for (let rows = 1; rows <= Math.min(3, cells.length); rows += 1) {
    for (const sizes of compositions(cells.length, rows)) {
      const cut = [];
      let at = 0;
      for (const size of sizes) {
        cut.push(cells.slice(at, at + size));
        at += size;
      }
      let score = 0;
      for (const row of cut) {
        const rowWeight = row.reduce((sum, cell) => sum + cell.weight, 0);
        const height = (FIELD_BAND.height * rowWeight) / total;
        for (const cell of row) {
          const cellWidth = (width * cell.weight) / rowWeight;
          score += Math.abs(Math.log(cellWidth / height / FIELD_CELL_ASPECT));
        }
      }
      if (winner === null || score < winner.score - 1e-9) winner = {score, cut};
    }
  }
  return winner.cut.map((row) => ({
    weight: round(row.reduce((sum, cell) => sum + cell.weight, 0)),
    cells: row.map((cell) => ({key: cell.key, weight: round(cell.weight)})),
  }));
}

function round(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Everything the Landscape lays out from counts, for the unfiltered
 * catalogue: the field map's proportions and every plate's spans.
 *
 * @param {{categories: {key: string, groups: {key: string}[], subcategories:
 *   {key: string, group: string, overview?: string[], items: {id: string, name?: string,
 *   landmark?: string | null, recommendedFor?: string | null}[]}[]}[]}} landscape
 */
function buildAtlasLayout(landscape) {
  const pillars = landscape.categories.map((category) => {
    const areas = category.groups
      .map((group) => {
        const shelves = category.subcategories.filter((sub) => sub.group === group.key && sub.items.length > 0);
        return {
          key: group.key,
          count: shelves.reduce((sum, sub) => sum + sub.items.length, 0),
          shelves,
        };
      })
      .filter((area) => area.shelves.length > 0);
    return {
      key: category.key,
      areas,
      weight: areas.reduce((sum, area) => sum + fieldWeight(area.count), 0),
    };
  });
  const totalWeight = pillars.reduce((sum, pillar) => sum + pillar.weight, 0) || 1;
  /** @type {Record<string, Record<string, number[][]>>} */
  const plates = {};
  for (const pillar of pillars) {
    for (const area of pillar.areas) {
      plates[`${pillar.key}/${area.key}`] = platePlacements(
        area.shelves.map((sub) => {
          const featured = sub.items.filter((item) => item.landmark).length;
          const picked = new Set(sub.overview ?? []);
          return shelfLoad({
            key: sub.key,
            total: sub.items.length,
            featured,
            preferred: sub.items.filter((item) => !item.landmark && picked.has(item.id)).length,
            wrap: wrapShare(sub.items, pillar.key),
            phrases: featuredPhrases(sub.items),
          });
        }),
      );
    }
  }
  return {
    tracks: [...PLATE_TRACKS],
    field: pillars.map((pillar) => ({
      key: pillar.key,
      weight: round(pillar.weight),
      rows: fieldRows(pillar.areas, pillar.weight / totalWeight),
    })),
    plates,
  };
}

module.exports = {
  PLATE_TRACKS,
  SUB_ROWS,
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
  wrapShare,
};
