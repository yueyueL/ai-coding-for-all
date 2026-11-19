import type {ReactNode} from 'react';
import {compareNamesForRender} from '../lib/landscapeFilter.ts';
import {subject} from './siteNav';

/**
 * Shape of one row in the build-time catalog index (plugins/materials-index.js).
 *
 * Shared rather than declared per page: /materials and the tag pages both render
 * this data, and the section ordering below has drifted from reality before —
 * validate-content.mjs now reconciles the group lists for the same reason. One
 * declaration means a new section cannot appear in one place and not the other.
 */
export interface MaterialEntry {
  title: string;
  description: string | null;
  permalink: string;
  section: string;
  group: string | null;
  level: string | null;
  cost: string | null;
  language: string | null;
  /** Verified BCP-47 tags for languages in which the material itself exists. */
  languages: string[];
  format: string | null;
  madeBy: string | null;
  /** True when the page describes something made elsewhere (it has `source:`). */
  external: boolean;
  /** Human verification date copied from front matter, in YYYY-MM-DD form. */
  lastChecked: string | null;
  /** Verification date for an exact learning-language claim. */
  languageChecked: string | null;
  /** Verification date for the structured eligibility/access claim. */
  accessChecked: string | null;
  position: number | null;
  access: AccessMeta | null;
  /**
   * Navigator entries only, Opportunities and Tools rows only: the landscape
   * shelf the row sits on and that shelf's manifest group. On an Opportunities
   * row they decide the "What do you need?" answer
   * (plugins/lib/navigator-need.js); on a Tools page they say whether it is a
   * tool for voice, screen-reader or switch input (isAssistiveInputRoute in
   * src/data/opportunityFilters.ts), whatever docs folder it sits in. Null on
   * an authored page no shelf holds.
   */
  shelf?: string | null;
  shelfGroup?: string | null;
  /**
   * Navigator entries only, and only on a Featured row (2026-10-27): the
   * landscape row's reason it is a reference point, who it is for ("Recommended
   * for"), and the day that judgement was last made. Every "start here" the
   * Navigators show comes from these (suggestedStarts,
   * plugins/lib/navigator-need.js). Absent on every other row.
   */
  landmark?: string | null;
  recommendedFor?: string | null;
  landmarkReviewed?: string | null;
  /**
   * Navigator entries only, and only on a row its shelf names as a place to
   * start in one of its groups (data/landscape-source intents `starts`): that
   * group (shelf/key), its question in the reader's words, and the row's
   * place in the map's order of starts. Absent on every other row.
   */
  start?: {group: string; question: string; rank: number} | null;
  /**
   * Navigator entries only: true when the row is mainly about coding with a
   * disability (its first topic), such as a course for screen-reader users,
   * so it is never the one start suggested to everyone
   * (isAssistiveInputRoute). Absent otherwise.
   */
  assistive?: boolean;
}

export interface AccessMeta {
  region: string;
  /** Exact country names when the provider publishes an enumerable list. */
  countries: string[];
  /** Provider-confirmed whole-route applicant-location bans; not citizenship/institution rules. */
  excludedCountries?: string[];
  status: string | null;
  account: string | null;
  deadline: string | null;
  /**
   * Who can apply, from plugins/lib/audience.js. [] means NOT RECORDED —
   * never "anyone"; `anyone` is its own value and stands alone.
   */
  audience?: string[];
}

export interface MaterialsIndex {
  entries: MaterialEntry[];
  /** Pages per tag, including landing pages, so counts match what a tag lists. */
  tagCounts: Record<string, number>;
}

export const SECTION_ORDER = [
  'start-here',
  'handbook',
  'tutorials',
  'skills',
  'tools',
  'learn',
  'opportunities',
  'help',
];

/**
 * The docs sections' names, where pages are grouped by section (a tag's
 * page list): the header's own words, read from the navigation
 * (src/data/siteNav.ts), so "Learn" and "Start here" (they read "Resources"
 * and "Start Here"). A section is a subject, or one of Start here's tabs.
 */
const startTab = (id: string): string => subject('start').tabs.find((item) => item.id === id)!.label;
export const SECTION_LABELS: Record<string, ReactNode> = {
  'start-here': subject('start').label,
  handbook: startTab('handbook'),
  tutorials: startTab('tutorials'),
  skills: startTab('skills'),
  tools: subject('tools').label,
  learn: subject('learn').label,
  opportunities: subject('opportunities').label,
  help: startTab('help'),
};

/** Sections whose pages the hub wrote itself, in the order they are taught. */
export const SECTION_RANK = new Map(
  SECTION_ORDER.map((section, index) => [section, index]),
);

/**
 * `compareNamesForRender`, never `localeCompare`. This tie-break runs inside the
 * render of DocTagDocListPage, which is server-rendered into 48 tag pages, and
 * `localeCompare` with no locale argument is not deterministic across engines —
 * it has produced React hydration error #418 on this site twice. Found on
 * 2026-09-10 by grepping for the PATTERN rather than the file, the same sweep
 * that turned up a third copy of the search fold nobody had fixed.
 *
 * The tie only fires between two sections that are both outside SECTION_ORDER,
 * so it is rare — which is exactly what makes it the kind of hydration bug that
 * ships and then appears on one reader's browser and no developer's.
 */
export function compareSections(a: string, b: string): number {
  const rankA = SECTION_RANK.get(a) ?? SECTION_ORDER.length;
  const rankB = SECTION_RANK.get(b) ?? SECTION_ORDER.length;
  return rankA === rankB ? compareNamesForRender(a, b) : rankA - rankB;
}
