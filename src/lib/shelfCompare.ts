/**
 * Side-by-side comparison rows for entries on ONE shelf, built from the facts
 * the entries already carry.
 *
 * WHY THIS EXISTS. Overview pages used to hand-write a comparison table — the
 * fellowships page had eleven programmes with columns for weekly hours, whether
 * it pays, and when applications open. That table was the most useful thing on
 * the page and also the most dangerous: every cell was a copy of a fact the
 * catalogue already held, so it drifted the moment an entry was re-checked, and
 * it was removed for exactly that reason.
 *
 * The axis it compared on is not the problem. `commitment`, `benefit`,
 * `deadline` and `eligibility` are structured, dated fields on 68 of the 81
 * fellowship entries; the shelf simply renders them one card at a time, so a
 * reader choosing between four programmes cannot see them together. This builds
 * the same table from the same records, which means it cannot drift and it
 * cannot disagree with the card above it.
 *
 * WHAT IT IS NOT. Not a score, not a ranking, and not a recommendation — the
 * rows are recorded facts in the reader's own selection order, and a fact the
 * catalogue does not hold reads "Not recorded" rather than being left blank.
 * Absence has to be visible: a blank cell reads as "nothing to worry about",
 * and on an eligibility row that is the one reading that could waste somebody's
 * application.
 */

import {toolCompareRows} from './toolCompareRows.ts';
import {recordedDateText} from '../../plugins/lib/day-words.js';

/** Why a comparison stops at its limit, in one sentence for a shelf's tray
 * and a tool page's chooser (review round 1: one said "on a phone", the
 * other "on a laptop"). */
export const COMPARE_LIMIT_REASON = 'the most columns a table can set side by side and still be read';

export type ShelfCompareFact = {
  kind: string;
  value: string;
};

export type ShelfCompareItem = {
  id: string;
  name: string;
  cost?: string;
  costNote?: string;
  lastChecked?: string;
  facts?: ShelfCompareFact[];
  // Tools shelves (2026-11-11): the catalogue fields the tool rows compare.
  deployment?: string | null;
  inferenceLocation?: string | null;
  track?: string | null;
  level?: string | null;
  recommendedFor?: string | null;
  access?: {region?: string | null; account?: string | null} | null;
  /** A guided tool's own account and age (plugins/materials-index.js
   * toolGuideFacts): what its tool page's Compare tab prints. */
  accessAccount?: string | null;
  age?: string[] | null;
  links?: Record<string, string> | null;
  logo?: string | null;
  onSite?: {permalink: string; title?: string}[] | null;
};

export type ShelfCompareRow = {
  key: string;
  label: string;
  /** One cell per selected entry, in selection order. null means not recorded. */
  values: (string | null)[];
  /** Where a cell is a link (a tool's privacy terms), its address. */
  links?: (string | null)[];
};

/** A column's head: the name, the logo where the map has one, and our
 * guide's address when the entry has a page here ("Our guide"). */
export type ShelfCompareColumn = {id: string; name: string; logo: string | null; guide: string | null};

export function shelfCompareColumns(items: readonly ShelfCompareItem[]): ShelfCompareColumn[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    logo: item.logo ?? null,
    guide: item.onSite?.[0]?.permalink ?? null,
  }));
}

/**
 * Fact kinds in the order a reader needs them when choosing between
 * programmes: may I apply, what does it ask of me, what do I get, by when.
 * A kind no selected entry carries produces no row at all — an empty row is
 * five cells of "Not recorded" and teaches nothing.
 */
export const SHELF_COMPARE_FACT_ORDER = [
  'eligibility',
  'region',
  'commitment',
  'prerequisite',
  'benefit',
  'deadline',
  'application',
  'license',
  'software-openness',
  'model-openness',
] as const;

/** The cost cell, which merges the label with the note that qualifies it. */
function costCell(
  item: ShelfCompareItem,
  costLabels: Record<string, string>,
): string | null {
  if (!item.cost) return null;
  const label = costLabels[item.cost] ?? item.cost;
  return item.costNote ? `${label} — ${item.costNote}` : label;
}

/**
 * Build the comparison table.
 *
 * `factLabels` and `costLabels` are passed in rather than defined here so the
 * words match whichever surface is rendering — the section pages say "Who can
 * take it" where the map says "Eligibility", and that difference is deliberate.
 */
export function shelfCompareRows(
  items: readonly ShelfCompareItem[],
  factLabels: Record<string, string>,
  costLabels: Record<string, string>,
  {pillar}: {pillar?: string} = {},
): ShelfCompareRow[] {
  if (items.length === 0) return [];
  // A Tools shelf compares tools the way a tool page does: one row builder
  // for both (src/lib/toolCompareRows.ts), fed the same record (a guided
  // tool's account and age come from its guide, as on its page), so the
  // dialog no longer prints a program's "Who can take it" down a column of
  // editors, nor leaves out an age the tool page shows.
  if (pillar === 'tools') {
    return toolCompareRows(
      items.map((item) => ({
        id: item.id,
        name: item.name,
        cost: item.cost,
        costNote: item.costNote,
        account: item.access?.account ?? item.accessAccount ?? null,
        deployment: item.deployment,
        inference: item.inferenceLocation,
        track: item.track,
        level: item.level,
        goodFor: item.recommendedFor,
        region: item.access?.region ?? null,
        age: item.age ?? null,
        privacy: item.links?.privacy ?? null,
        checked: item.lastChecked ?? null,
        facts: item.facts ?? null,
      })),
      costLabels,
    );
  }

  const rows: ShelfCompareRow[] = [];

  const costValues = items.map((item) => costCell(item, costLabels));
  if (costValues.some((value) => value !== null)) {
    rows.push({key: 'cost', label: 'Cost', values: costValues});
  }

  // Declared order first, then any other kind the entries carry, so a fact
  // added to the schema later still appears instead of being silently dropped.
  const present = new Set<string>();
  for (const item of items) {
    for (const fact of item.facts ?? []) present.add(fact.kind);
  }
  const ordered = [
    ...SHELF_COMPARE_FACT_ORDER.filter((kind) => present.has(kind)),
    ...[...present]
      .filter((kind) => !SHELF_COMPARE_FACT_ORDER.includes(kind as never))
      .sort(),
  ];

  for (const kind of ordered) {
    rows.push({
      key: kind,
      label: factLabels[kind] ?? kind.replace(/-/g, ' '),
      values: items.map(
        (item) => (item.facts ?? []).find((fact) => fact.kind === kind)?.value ?? null,
      ),
    });
  }

  const checked = items.map((item) => item.lastChecked ?? null);
  if (checked.some((value) => value !== null)) {
    // In the site's date words ("22 Oct 2026"), as every card prints them.
    rows.push({key: 'checked', label: 'Checked', values: checked.map((value) => (value ? recordedDateText(value) : null))});
  }

  return rows;
}
