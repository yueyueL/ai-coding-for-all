/**
 * "What do you need?" — one purpose per shelf family, decided in
 * plugins/lib/navigator-need.js (CommonJS, like audience.js, so the
 * post-build projection test reads the same table). `support` is the answer
 * older links carry; it now means credits, money or student offers.
 */
export type Need =
  | 'build'
  | 'tools'
  | 'learn'
  | 'students'
  | 'credits'
  | 'money'
  | 'experience'
  | 'people';
export type NeedFilter = 'any' | Need | 'support';

/** Every value the `need` query parameter accepts, the alias included. */
export const NEED_FILTER_VALUES: readonly NeedFilter[] = [
  'any',
  ...(NEED_VALUES as Need[]),
  'support',
];

export interface FilterableAccess {
  region: string;
  countries: string[];
  /** Provider-confirmed whole-route applicant-location exclusions only. */
  excludedCountries?: readonly string[] | null;
  status?: string | null;
  /** Who can apply (plugins/lib/audience.js); [] or absent = not recorded. */
  audience?: readonly string[] | null;
}

/**
 * "Who are you?" — the Navigator's eligibility question (2026-09-24).
 *
 * 'any' does not narrow: every route stays, including the ones that do not
 * record who can apply. Any other answer keeps only routes whose recorded
 * audience admits that reader — the group itself, or `anyone`, because a route
 * with no status gate is open to a student too. A route that records NOTHING
 * is not shown against a specific answer: "not recorded" is not "open to
 * you", and presenting it as a match is the false recommendation the region
 * filter already refuses to make.
 */
export const AUDIENCE_FILTER_VALUES: readonly string[] = ['any', ...AUDIENCE_VALUES];

export function matchesAudience(access: FilterableAccess, audience: string): boolean {
  if (audience === 'any') return true;
  const recorded = access.audience ?? [];
  return recorded.includes(audience) || recorded.includes('anyone');
}

/** Whether a route records who can apply at all. */
export function audienceRecorded(access: FilterableAccess): boolean {
  return (access.audience ?? []).length > 0;
}

export interface FilterableEntry {
  section: string;
  /** The docs folder for an authored page, or the shelf's navigator group. */
  group: string | null;
  /** The landscape shelf the row sits on (Opportunities rows only). */
  shelf?: string | null;
  /** That shelf's manifest group, for a shelf the need table does not name. */
  shelfGroup?: string | null;
  permalink?: string;
}

/**
 * The need a route answers, from the shelf it sits on: training is not mixed
 * into a list of API keys simply because both happen to be free, and a secret
 * scanner is not an answer to "call a model or run code". Null when nothing
 * places it — it is then listed only under "every kind of access".
 */
export function needForEntry(entry: FilterableEntry): Need | null {
  return needFor(entry) as Need | null;
}

/** Whether a route answers the chosen need, `support` covering three. */
export function matchesNeed(entry: FilterableEntry, need: NeedFilter): boolean {
  return answersNeed(entry, need);
}

// A region string is often prose covering many countries without naming them
// ("47 countries via local partners", "13 Latin American countries"). A plain
// substring test hides every one of those the moment somebody types a country,
// and those are exactly the multi-country routes this hub exists to surface.
//
// Keeping broad routes is right; presenting them as an exact match is not.
// Exact `access_countries` lets a 47-country program enter the named group
// without bloating its reader-facing region summary.
const UNSPECIFIED_REGION =
  /countries|country (?:eligibility |restriction |exclusion |applicant |signup )?(?:list|rules?)|no (?:finite |complete |public |provider published )?(?:eligible |applicant |signup |participating )?country|residence eligibility|varies|participating|local partners|check the current call|several|others eligible|international route/i;

// The validators and both country-filtered experiences use the same existing
// aliases and normalisation. Re-export them here to preserve callers' imports.
import {foldRegion, canonicalCountry, canonicalCountryLabel, countryNamesEqual, regionExcludesQuery, openToAnyone, startFitsCountry} from '../../plugins/lib/access-countries.js';
export {foldRegion, canonicalCountry, canonicalCountryLabel, countryNamesEqual, regionExcludesQuery, openToAnyone, startFitsCountry};

export function regionNamesQuery(
  access: FilterableAccess,
  foldedQuery: string,
): boolean {
  if (regionExcludesQuery(access, foldedQuery)) return false;
  const canonicalQuery = canonicalCountry(foldedQuery);
  // Only the explicit provider-backed list can establish an exact match.
  // Free-form scope prose can contain exclusions ("unavailable in Japan"),
  // infrastructure locations, or provider headquarters; treating those words
  // as eligibility would turn a caution into a false recommendation.
  return access.countries.some(
    (country) => canonicalCountry(country) === canonicalQuery,
  );
}

/**
 * Whether a route may be suggested as a place to start (a current intake:
 * not "check" or "closing"), and whether it is made for one way of working
 * (voice, screen-reader or switch input, or coding with a disability), which
 * is never the start suggested to everyone. Both live in
 * plugins/lib/navigator-need.js since 2026-10-27, beside suggestedStarts,
 * the one function every opportunity "start here" uses; re-exported here for
 * the pages and tests that import them from this file.
 */
export {isRecommendationCandidate, isAssistiveInputRoute};

/**
 * How directly a row answers the need asked, before any friction is weighed.
 * Only "A free AI coding tool, plan or sandbox" has two kinds of answer: a
 * coding tool you use (a Tools row — an editor, terminal agent, chat
 * assistant or app builder) and a plan or sandbox on a developer programme.
 * The tool comes first, the way the option names it: ranked on friction
 * alone, documentation hosting for open-source projects (Read the Docs
 * Community) was the next pick after Cursorless. 0 for every other need.
 */
export function needRelevance(entry: {section: string}, need: NeedFilter = 'any'): number {
  if (need !== 'tools') return 0;
  return entry.section === 'tools' ? 0 : 1;
}

export function regionIsBroad(region: string): boolean {
  const text = foldRegion(region);
  return text.includes('global') || UNSPECIFIED_REGION.test(text);
}

// "No country limit" (openToAnyone) is in plugins/lib/access-countries.js
// since 2026-10-27, shared with /docs/opportunities and every "Who can apply"
// line, and re-exported above. "Global" counts there only as the region's
// scope: Liberapay passed on "listed on Liberapay's Global page".

export function matchesRegion(
  access: FilterableAccess,
  foldedQuery: string,
): boolean {
  if (foldedQuery === '') {
    return true;
  }
  return !regionExcludesQuery(access, foldedQuery) &&
    (regionNamesQuery(access, foldedQuery) || regionIsBroad(access.region));
}

/**
 * Keep provider-confirmed country matches separate from broad/global routes.
 * Both are useful; only the first group establishes that the provider names
 * the reader's country. An empty query intentionally leaves the whole list in
 * `broad` because there is no country claim to make.
 */
export function partitionRegionMatches<T extends {access: FilterableAccess | null}>(
  entries: T[],
  foldedQuery: string,
): {named: T[]; broad: T[]} {
  if (foldedQuery === '') {
    return {named: [], broad: entries};
  }
  const named: T[] = [];
  const broad: T[] = [];
  for (const entry of entries) {
    if (entry.access && regionExcludesQuery(entry.access, foldedQuery)) continue;
    if (entry.access && regionNamesQuery(entry.access, foldedQuery)) {
      named.push(entry);
    } else {
      broad.push(entry);
    }
  }
  return {named, broad};
}

const STATUS_RANK: Record<string, number> = {
  open: 0,
  cohort: 1,
  deadline: 2,
  check: 3,
  closing: 4,
};

const ACCOUNT_RANK: Record<string, number> = {
  none: 0,
  free: 1,
  application: 2,
};

const COST_RANK: Record<string, number> = {
  free: 0,
  'free-tier': 1,
  freemium: 2,
  student: 3,
  paid: 4,
};

const LEVEL_RANK: Record<string, number> = {
  newcomer: 0,
  intermediate: 1,
  advanced: 2,
};

function recommendationRank(
  value: string | null,
  ranks: Record<string, number>,
): number {
  return value === null ? 99 : (ranks[value] ?? 98);
}

function firstDifference(...differences: number[]): number {
  return differences.find((difference) => difference !== 0) ?? 0;
}

/**
 * Sort already-filtered matches by published fit and starting friction. This
 * does not claim program quality: the comparable evidence here is region,
 * how directly the row answers the need asked (needRelevance), intake,
 * application, cost, and learner level.
 */
export function rankOpportunityMatches(
  entries: MaterialEntry[],
  foldedRegion: string,
  need: NeedFilter = 'any',
): MaterialEntry[] {
  return [...entries].sort((a, b) => {
    const accessA = a.access;
    const accessB = b.access;
    if (accessA === null || accessB === null) {
      return accessA === null ? (accessB === null ? 0 : 1) : -1;
    }
    return (
      firstDifference(
        foldedRegion === ''
          ? 0
          : Number(!regionNamesQuery(accessA, foldedRegion)) -
              Number(!regionNamesQuery(accessB, foldedRegion)),
        needRelevance(a, need) - needRelevance(b, need),
        recommendationRank(accessA.status, STATUS_RANK) -
          recommendationRank(accessB.status, STATUS_RANK),
        recommendationRank(accessA.account, ACCOUNT_RANK) -
          recommendationRank(accessB.account, ACCOUNT_RANK),
        recommendationRank(a.cost, COST_RANK) -
          recommendationRank(b.cost, COST_RANK),
        recommendationRank(a.level, LEVEL_RANK) -
          recommendationRank(b.level, LEVEL_RANK),
      ) || compareNamesForRender(a.title, b.title)
    );
  });
}
import {compareNamesForRender} from '../lib/landscapeFilter.ts';
import type {MaterialEntry} from './materials';
// Who can apply: the closed list both validators check (CommonJS, like
// plugins/lib/row-state.js).
import {AUDIENCE_READER_LABELS, AUDIENCE_VALUES} from '../../plugins/lib/audience.js';
// What a route answers on "What do you need?" — the table both the page and
// scripts/test-navigator-projection.mjs read.
import {
  NEED_VALUES,
  answersNeed,
  needFor,
  isAssistiveInputRoute,
  isRecommendationCandidate,
  suggestedStarts as suggestedStartsFor,
} from '../../plugins/lib/navigator-need.js';

export {AUDIENCE_READER_LABELS, AUDIENCE_VALUES};

/** One suggested starting point: the row, and for a shelf's suggested starting point the
 * question of the group that names it. */
export interface SuggestedStart {
  entry: MaterialEntry;
  question: string | null;
}

/**
 * Where to start for an answer to "What do you need?" (suggestedStarts in
 * plugins/lib/navigator-need.js): the Featured rows for that need, else the
 * shelf's own suggested starting points, each with its group's question, else none.
 * `rows` are the routes the reader's other answers already keep; `region`,
 * the folded country the reader entered, keeps only starts that list it or
 * have no country limit (startFitsCountry).
 */
export function suggestedStarts(
  rows: readonly MaterialEntry[],
  need: NeedFilter,
  options: {today?: string | null; limit?: number; region?: string} = {},
): {tier: 'editors' | 'shelf' | null; starts: SuggestedStart[]} {
  return suggestedStartsFor(rows, need, options) as {tier: 'editors' | 'shelf' | null; starts: SuggestedStart[]};
}
