/**
 * The data behind two category-page blocks, kept pure so a node test can run it
 * against the real shelves (scripts/test-page-templates.mjs):
 *
 *   <StartHere>      — the page's one recommendation, with the recorded facts
 *                      of the entry it names (src/components/StartHere);
 *   <OptionsCompare> — "how the options differ": a few named entries side by
 *                      side on the facts the catalogue records
 *                      (src/components/OptionsCompare).
 *
 * WHY GENERATED. Both blocks restate facts an entry already carries, and a
 * restated fact drifts: the Tools overview's hand-typed "Code review &
 * testing: mostly free" sat beside data recording 8 freemium, 1 paid and 1 free
 * of 10. So an editor names ENTRIES (by id) and the facts come from the record
 * — cost, level, language, the dated facts — checked and dated where the record
 * is. A wrong id fails the build rather than printing an empty card.
 */

// The cards' account words, which each row's dated account fact is written
// in too (CommonJS, as learningFilter.ts reads made-by.js).
import {ACCOUNT_WORDS} from '../../plugins/lib/account-words.js';

export type TemplateFact = {kind: string; value: string; checked?: string};

export type TemplateRow = {
  id: string;
  name: string;
  cost?: string;
  costNote?: string;
  level?: string;
  languageCodes?: readonly string[];
  lastChecked?: string;
  officialUrl?: string;
  primarySourceUrl?: string;
  onSite?: readonly {permalink: string; title: string}[];
  facts?: readonly TemplateFact[];
  /** Where the software runs (tools): hosted | local | self-hosted | hybrid. */
  deployment?: string;
  /** Where the model runs (tools): on-device | vendor-cloud | your-choice. */
  inferenceLocation?: string;
  /** The structured access block (opportunities), projected from the record. */
  access?: {account?: string; status?: string; region?: string; deadline?: string} | null;
};

export type TemplateShelf = {key: string; label?: string; items: readonly TemplateRow[]};

// Plain-text twins of the shelf page's labels (ShelfLandscape keeps its own
// copies unexported). Same words, so a comparison reads like the card it sits
// above. The section pages say "Who can take it" where the map says
// "Eligibility", and that difference is deliberate.
export const TEMPLATE_COST_LABELS: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

export const TEMPLATE_LEVEL_LABELS: Record<string, string> = {
  newcomer: 'Newcomer',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const TEMPLATE_FACT_LABELS: Record<string, string> = {
  eligibility: 'Who can take it',
  region: 'Where it applies',
  commitment: 'What it asks of you',
  prerequisite: 'Before you start',
  benefit: 'What you get',
  deadline: 'Deadline',
  // The map's and the shelf card's word ("How to apply: No account needed"
  // was how it read until 2026-10-17).
  application: 'How to get it',
  license: 'License',
  'software-openness': 'Software openness',
  'model-openness': 'Model openness',
};

/** The order a reader needs facts in when choosing between a few named
 * options: may I, what do I get, what does it ask, by when — then the rest.
 * Not the shelf compare dialog's order (src/lib/shelfCompare.ts), which shows
 * every kind; this block shows four at most, so the decisive ones go first. */
export const TEMPLATE_FACT_ORDER = [
  'eligibility',
  'benefit',
  'commitment',
  'deadline',
  'region',
  'prerequisite',
  'application',
  'license',
  'software-openness',
  'model-openness',
] as const;

/** Every row of the shelves a page passes in, by id. */
function rowsById(shelves: readonly TemplateShelf[]): Map<string, {row: TemplateRow; shelf: TemplateShelf}> {
  const byId = new Map<string, {row: TemplateRow; shelf: TemplateShelf}>();
  for (const shelf of shelves) {
    for (const row of shelf.items) {
      if (!byId.has(row.id)) byId.set(row.id, {row, shelf});
    }
  }
  return byId;
}

/**
 * The row an editor named, or a build failure that says how to fix it.
 * Thrown during the server render, so `npm run build` stops on the page.
 */
export function requireRow(
  component: string,
  shelves: readonly TemplateShelf[],
  id: string,
): {row: TemplateRow; shelf: TemplateShelf} {
  const found = rowsById(shelves).get(id);
  if (!found) {
    const keys = shelves.map((shelf) => shelf.key).join(', ') || '(none)';
    throw new Error(
      `${component}: no entry "${id}" on the shelf passed as data (${keys}). ` +
        'Use the id from data/landscape-source (npm run landscape:find -- <name>), ' +
        'and pass the shelf module that holds it.',
    );
  }
  return found;
}

/** "Free — Free to read; the code samples need an Azure subscription." */
export function costText(row: TemplateRow): string | null {
  if (!row.cost) return null;
  const label = TEMPLATE_COST_LABELS[row.cost] ?? row.cost;
  return row.costNote ? `${label} — ${row.costNote}` : label;
}

/** Languages other than English, as names. English is the page's language
 * and the default of 9 in 10 rows, so saying it adds nothing. */
export function otherLanguages(
  row: TemplateRow,
  languageLabels: Record<string, string>,
): string[] {
  return (row.languageCodes ?? [])
    .filter((code) => code !== 'en')
    .map((code) => languageLabels[code] ?? code);
}

export type StartFact = {key: string; label: string; value: string};

/**
 * The fact line under a Start here recommendation: cost (with what it means in
 * practice), level, any language other than English, and when it was checked.
 * Only what the record holds; nothing is printed as "not recorded" here,
 * because the line is a summary and the card below carries the full record.
 */
export function startFacts(
  row: TemplateRow,
  languageLabels: Record<string, string>,
): StartFact[] {
  const facts: StartFact[] = [];
  const cost = costText(row);
  if (cost) facts.push({key: 'cost', label: 'Cost', value: cost});
  if (row.level && TEMPLATE_LEVEL_LABELS[row.level]) {
    facts.push({key: 'level', label: 'Level', value: TEMPLATE_LEVEL_LABELS[row.level]!});
  }
  const languages = otherLanguages(row, languageLabels);
  if (languages.length > 0) {
    facts.push({key: 'language', label: 'Language', value: languages.join(', ')});
  }
  if (row.lastChecked) {
    facts.push({key: 'checked', label: 'Checked', value: row.lastChecked});
  }
  return facts;
}

export type CompareColumn = {key: string; label: string};
export type CompareTable = {
  columns: CompareColumn[];
  rows: {row: TemplateRow; cells: (string | null)[]}[];
};

// The Opportunity Navigator's and the map's words for the structured access
// and deployment fields, so the same value reads the same everywhere. The
// account words are the cards' own object; 'unknown' stays a missing cell, as
// the cards' strips leave it out.
const ACCOUNT_TEXT: Record<string, string> = ACCOUNT_WORDS;
// The map's Availability words, as its filter and its tiles' chips say them.
const INTAKE_TEXT: Record<string, string> = {
  open: 'Open any time',
  cohort: 'Starts on set dates',
  deadline: 'Has a deadline',
  check: 'Status unclear',
  closing: 'Closing',
};
const RUNS_TEXT: Record<string, string> = {
  hosted: 'Hosted',
  local: 'Local software',
  'self-hosted': 'Self-hosted',
  hybrid: 'Hosted or local',
};
const MODEL_TEXT: Record<string, string> = {
  'on-device': 'On your device',
  'vendor-cloud': 'Vendor cloud',
  'your-choice': 'You choose',
};

function factValue(row: TemplateRow, kind: string): string | null {
  return (row.facts ?? []).find((fact) => fact.kind === kind)?.value ?? null;
}

/** The dated fact first; the access block's copy only when there is none. */
function factOrAccess(row: TemplateRow, kind: string): string | null {
  const fact = factValue(row, kind);
  if (fact !== null) return fact;
  if (kind === 'deadline') return row.access?.deadline ?? null;
  if (kind === 'region') return row.access?.region ?? null;
  return null;
}

type Candidate = {key: string; label: string; value: (row: TemplateRow) => string | null};

/** Every column the block can draw, in the order a reader decides. */
const CANDIDATES: readonly Candidate[] = [
  {
    key: 'account',
    label: 'Account',
    value: (row) =>
      row.access?.account && row.access.account !== 'unknown' ? ACCOUNT_TEXT[row.access.account] ?? null : null,
  },
  {key: 'intake', label: 'Availability', value: (row) => INTAKE_TEXT[row.access?.status ?? ''] ?? null},
  {key: 'runs', label: 'Runs as', value: (row) => RUNS_TEXT[row.deployment ?? ''] ?? null},
  {key: 'model', label: 'Model runs', value: (row) => MODEL_TEXT[row.inferenceLocation ?? ''] ?? null},
  {
    key: 'level',
    label: 'Level',
    value: (row) => (row.level ? TEMPLATE_LEVEL_LABELS[row.level] ?? row.level : null),
  },
  ...TEMPLATE_FACT_ORDER.map((kind) => ({
    key: kind,
    label: TEMPLATE_FACT_LABELS[kind] ?? kind,
    value: (row: TemplateRow) => factOrAccess(row, kind),
  })),
];

const FACT_KINDS = new Set<string>(TEMPLATE_FACT_ORDER);

/**
 * "How the options differ": one row per named entry, one column per fact.
 *
 * Entry-major on purpose. The shelf's own compare dialog puts entries in
 * columns because a reader builds it on a wide screen; this block is read on
 * a phone as often as not, and a table whose rows are the options stacks into
 * one labelled block per option (custom.css) — which is the shape a reader
 * choosing between three programmes wants.
 *
 * Columns: Cost always (it is the question this site exists for) and Checked
 * last. Between them, the columns the editor asks for by key, or else every
 * column at least two of the named entries record — account and intake for
 * opportunities, where it runs and where the model runs for tools, level, then
 * at most four dated facts (who can take it, what you get, what it asks, the
 * deadline…) — five at most, so the table stays a table on a laptop. A missing
 * value is `null` and renders "Not recorded": a blank cell on an eligibility
 * column reads as "no restriction", which is the one reading that could cost
 * somebody an application.
 */
export function compareTable(
  rows: readonly TemplateRow[],
  keys?: readonly string[],
): CompareTable {
  let chosen: Candidate[];
  if (keys && keys.length > 0) {
    chosen = keys.map((key) => {
      const known = CANDIDATES.find((candidate) => candidate.key === key);
      if (!known) {
        throw new Error(
          `OptionsCompare: unknown column "${key}". Use one of: ${CANDIDATES.map((c) => c.key).join(', ')}.`,
        );
      }
      return known;
    });
  } else {
    const needed = Math.min(2, rows.length);
    const carried = CANDIDATES.filter(
      (candidate) => rows.filter((row) => candidate.value(row) !== null).length >= needed,
    );
    const structured = carried.filter((candidate) => !FACT_KINDS.has(candidate.key));
    const facts = carried.filter((candidate) => FACT_KINDS.has(candidate.key)).slice(0, 4);
    chosen = [...structured, ...facts].slice(0, 5);
  }

  const columns: Candidate[] = [{key: 'cost', label: 'Cost', value: costText}, ...chosen];
  if (rows.some((row) => row.lastChecked)) {
    columns.push({key: 'checked', label: 'Checked', value: (row) => row.lastChecked ?? null});
  }

  return {
    columns: columns.map(({key, label}) => ({key, label})),
    rows: rows.map((row) => ({row, cells: columns.map((column) => column.value(row))})),
  };
}
