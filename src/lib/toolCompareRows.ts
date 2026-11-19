/**
 * One set of comparison rows for tools (2026-11-11, whole-site round, tools
 * §4.6), used by the tool page's Compare tab and by the shelf compare dialog
 * on Tools shelves (src/lib/shelfCompare.ts).
 *
 * The two used to disagree. The tool page compared cost, account, where it
 * runs, level and age; the shelf dialog used the opportunity schema ("Who can
 * take it", "What you get") and printed "Not recorded" down every column of
 * the tools that have guides, because a guided row keeps its facts in its
 * catalogue fields, not in `facts[]`. A visitor comparing five coding agents
 * found no row for where the code goes or what the tool may change.
 *
 * The order is the order a person choosing a tool asks in: what it costs,
 * what it needs, where it runs and where the AI runs, what it can see and
 * change (by its kind: src/data/toolKinds.ts), what it is good for, where and
 * from what age you may use it, its level; then the row's own recorded facts
 * in tool words (license, source code, how to get it); then its privacy terms
 * (a link, not a claim) and the day it was checked, in the site's date words.
 *
 * Every cell is a recorded value or null. The renderer says "Not recorded"
 * for null: a blank cell on an age or region row reads as "no limit".
 */
import {ACCOUNT_TEXT, DEPLOYMENT_TEXT, INFERENCE_TEXT} from './atlasNavigator.ts';
import {kindForTrack} from '../data/toolKinds.ts';
import {recordedDateText} from '../../plugins/lib/day-words.js';

export type ToolCompareFact = {kind: string; value: string};

export interface ToolCompareItem {
  id: string;
  name: string;
  cost?: string | null;
  costNote?: string | null;
  /** access_account: none | free | application. */
  account?: string | null;
  deployment?: string | null;
  /** inferenceLocation. */
  inference?: string | null;
  track?: string | null;
  level?: string | null;
  /** recommendedFor. */
  goodFor?: string | null;
  /** access.region, in the provider's words. */
  region?: string | null;
  /** The age the guide's own record states (plugins/lib/tool-limits.js). */
  age?: string[] | null;
  privacy?: string | null;
  /** YYYY-MM-DD. */
  checked?: string | null;
  facts?: ToolCompareFact[] | null;
}

export interface ToolCompareRow {
  key: string;
  label: string;
  /** One cell per tool, in the order given. null: not recorded. */
  values: (string | null)[];
  /** Where a cell is a link (the privacy terms), its address. */
  links?: (string | null)[];
}

const LEVEL_WORDS: Record<string, string> = {newcomer: 'Newcomer', intermediate: 'Intermediate', advanced: 'Advanced'};

/** A catalogue row's own facts, in words for a tool (an opportunity's
 * "Who can take it" is a program's question). */
export const TOOL_FACT_LABELS: Record<string, string> = {
  license: 'License',
  'software-openness': 'Source code',
  'model-openness': 'Model weights',
  application: 'How to get it',
  eligibility: 'Who can use it',
  region: 'Where you can use it',
  prerequisite: 'What you need first',
  benefit: 'What it includes',
  commitment: 'What it asks of you',
  deadline: 'Deadline',
};
const TOOL_FACT_ORDER = ['license', 'software-openness', 'model-openness', 'application', 'prerequisite', 'eligibility', 'benefit', 'commitment', 'deadline'];

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** "Freemium — free models only": the label, qualified by its note. */
function costCell(item: ToolCompareItem, costLabels: Record<string, string>): string | null {
  if (!item.cost) return null;
  const label = costLabels[item.cost] ?? item.cost;
  return item.costNote ? `${label} — ${item.costNote}` : label;
}

/** The rows, in the reader's order. A row no tool has a value for is left
 * out: five cells of "Not recorded" teach nothing. */
export function toolCompareRows(items: readonly ToolCompareItem[], costLabels: Record<string, string>): ToolCompareRow[] {
  if (!items.length) return [];
  const kinds = items.map((item) => kindForTrack(item.track));
  const rows: ToolCompareRow[] = [
    {key: 'cost', label: 'Cost', values: items.map((item) => costCell(item, costLabels))},
    {key: 'account', label: 'Account', values: items.map((item) => (item.account ? ACCOUNT_TEXT[item.account] ?? item.account : null))},
    {key: 'deployment', label: 'Where it runs', values: items.map((item) => (item.deployment ? DEPLOYMENT_TEXT[item.deployment] ?? item.deployment : null))},
    {key: 'inference', label: 'Where the AI runs', values: items.map((item) => (item.inference && item.inference !== 'n/a' ? INFERENCE_TEXT[item.inference] ?? item.inference : null))},
    {key: 'see', label: 'What it can see', values: kinds.map((kind) => (kind ? `${kind.see} (as ${kind.as})` : null))},
    {key: 'change', label: 'What it can change', values: kinds.map((kind) => (kind ? `${kind.change} (as ${kind.as})` : null))},
    {key: 'goodFor', label: 'A good fit for', values: items.map((item) => item.goodFor ?? null)},
    {key: 'region', label: 'Where you can use it', values: items.map((item) => item.region ?? null)},
    {key: 'age', label: 'Age in its terms', values: items.map((item) => (item.age?.length ? item.age.join(' ') : null))},
    {key: 'level', label: 'Level', values: items.map((item) => (item.level ? LEVEL_WORDS[item.level] ?? item.level : null))},
  ];

  // The row's own facts, after the catalogue fields. "How to get it" is left
  // out where it only repeats the Account row (plugins/materials-index.js
  // writes a guided row's account as that fact, in the same words).
  const present = new Set(items.flatMap((item) => (item.facts ?? []).map((fact) => fact.kind)));
  const ordered = [...TOOL_FACT_ORDER.filter((kind) => present.has(kind)), ...[...present].filter((kind) => !TOOL_FACT_ORDER.includes(kind)).sort()];
  for (const kind of ordered) {
    if (kind === 'region' && rows.find((row) => row.key === 'region')!.values.some(Boolean)) continue;
    const values = items.map((item, index) => {
      const value = (item.facts ?? []).find((fact) => fact.kind === kind)?.value ?? null;
      if (kind === 'application' && value && value === rows[1]!.values[index]) return null;
      return value;
    });
    rows.push({key: `fact-${kind}`, label: TOOL_FACT_LABELS[kind] ?? kind.replace(/-/g, ' '), values});
  }

  rows.push({
    key: 'privacy',
    label: 'Privacy terms',
    values: items.map((item) => (item.privacy ? host(item.privacy) : null)),
    links: items.map((item) => item.privacy ?? null),
  });
  rows.push({key: 'checked', label: 'Checked', values: items.map((item) => (item.checked ? recordedDateText(item.checked) : null))});
  return rows.filter((row) => row.values.some((value) => value !== null));
}
