// THE FOLD RULE: one rule for every list that shows a preview and keeps the
// rest behind "Show all N" / "Show N more" — the Landscape's shelves, the
// tile maps' phone folds, organization pages, Explore's area guides and the
// Opportunity Navigator's index.
//
// A fold costs the reader a decision and a click, so it has to pay for
// itself. A list folds only when both hold:
//
//   1. it is longer than the screen's preview room, and
//   2. the fold would hide at least `minHidden` entries.
//
// Otherwise every entry shows. An 11-entry shelf never hides its last name,
// and a 24-entry shelf with a 20-name preview does not fold four names away.
//
// Wide screens and phones are judged separately, because a phone's preview
// is shorter and its rows cost more height:
//
//   wide   room 20, folds only when 8 or more would be hidden (two rows of a
//          four-column grid)
//   phone  room 12, folds only when 6 or more would be hidden (three rows of
//          a two-column grid, or six stacked rows)
//
// The phone preview is always a prefix of the wide one, so a phone never
// shows an entry the wide screen hides. Callers decide WHAT comes first (a
// shelf's reviewed overview, Featured entries); this module decides only HOW
// MANY show. CommonJS and dependency-free, so components, build plugins and
// tests share the same numbers.

/** @typedef {{room: number, minHidden: number}} FoldScreen */

/** @type {FoldScreen} */
const FOLD_WIDE = Object.freeze({room: 20, minHidden: 8});
/** @type {FoldScreen} */
const FOLD_PHONE = Object.freeze({room: 12, minHidden: 6});

/** A category page whose shelf has this many entries or fewer shows its
 * groups open; a longer shelf opens as the list of its group names, each one
 * press from its entries. Two wide previews' worth. */
const GROUPS_OPEN_MAX = FOLD_WIDE.room * 2;

/** The widest window that counts as a phone wherever a fold is drawn (the
 * maps' existing breakpoint). */
const FOLD_PHONE_MAX_WIDTH = 700;

/**
 * How many leading entries show before the fold, given how many the caller
 * would like to preview. Returns `total` when the list should not fold.
 * @param {number} total
 * @param {number} preferred
 * @param {FoldScreen} screen
 * @returns {number}
 */
function shownBeforeFold(total, preferred, screen) {
  if (total <= screen.room) return total;
  const shown = Math.max(0, Math.min(preferred, screen.room, total));
  return total - shown >= screen.minHidden ? shown : total;
}

/**
 * Both screens at once. `preferred` is the length of the reviewed preview
 * (for a Landscape shelf, its available overview names). The phone count is
 * taken from the wide preview, so it is always a prefix of it.
 * @param {number} total
 * @param {number} preferred
 * @returns {{wide: number, phone: number}}
 */
function foldPlan(total, preferred) {
  const wide = shownBeforeFold(total, preferred, FOLD_WIDE);
  const phone = shownBeforeFold(total, wide, FOLD_PHONE);
  return {wide, phone};
}

/**
 * For a list whose preview length is fixed (lead entries plus a set number of
 * rows): keep the fold only when it hides at least `minHidden` entries.
 * Returns the number of leading entries shown (`total` for no fold).
 * @param {number} total
 * @param {number} foldAt
 * @param {number} minHidden
 * @returns {number}
 */
function foldAtLeast(total, foldAt, minHidden) {
  return total - foldAt >= minHidden ? foldAt : total;
}

/**
 * A list split for a "Show all N" tail under the same rule: the first
 * `foldAt` and the rest, or everything and nothing.
 * @template T
 * @param {readonly T[]} list
 * @param {number} foldAt
 * @param {number} [minHidden]
 * @returns {{shown: T[], more: T[]}}
 */
function splitForFold(list, foldAt, minHidden = FOLD_PHONE.minHidden) {
  const shown = foldAtLeast(list.length, foldAt, minHidden);
  return {shown: list.slice(0, shown), more: list.slice(shown)};
}

module.exports = {
  FOLD_WIDE,
  FOLD_PHONE,
  FOLD_PHONE_MAX_WIDTH,
  GROUPS_OPEN_MAX,
  shownBeforeFold,
  foldPlan,
  foldAtLeast,
  splitForFold,
};
