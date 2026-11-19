/**
 * The Opportunity Navigator's offers in the browser (discovery round,
 * 2026-10-30): their shape as plugins/opportunity-pages.js writes them, the
 * site's words for their states, and the reader's refinements (country, when,
 * applications, need) applied the way the Navigator always has.
 *
 * Every rule that decides membership or a start lives in the CommonJS libs
 * the build uses too (plugins/lib/opportunity-audiences.js,
 * navigator-need.js, access-countries.js), so the page and the build cannot
 * disagree; this file only reads them.
 */
import {translate} from '@docusaurus/Translate';
import {matchesNeed, rankOpportunityMatches, type NeedFilter} from '@site/src/data/opportunityFilters';
import {countryFit, defersToProviderList, foldRegion, resolveCountry} from '@site/plugins/lib/access-countries';
import type {MaterialEntry} from '@site/src/data/materials';
import {compareNamesForRender} from '@site/src/lib/landscapeFilter';

export interface Fact {
  text: string;
  url?: string;
  checked?: string;
}

export interface ToolGuide {
  label: string;
  href: string;
  /** How many tutorials, courses and guides the tool guide links. */
  learning: number;
}

export interface OfferAccess {
  region: string;
  countries: string[];
  excludedCountries?: string[];
  audience: string[];
  status: string | null;
  account: string | null;
  deadline: string | null;
}

/** One free or low-cost route (plugins/lib/opportunity-offers.js). The
 * landing's catalogue carries the closed row's fields only. */
export interface Offer {
  id: string;
  title: string;
  permalink: string;
  section: string;
  group?: string | null;
  shelf?: string | null;
  shelfGroup?: string | null;
  level?: string | null;
  cost: string;
  lang?: string;
  access: OfferAccess;
  checked: string | null;
  logo?: string;
  official: string | null;
  kind: string;
  need: string | null;
  question?: {key: string; text: string} | null;
  get: Fact;
  who?: Fact;
  how?: Fact;
  whereText?: Fact;
  whenText?: Fact;
  limits?: Fact;
  flags: string[];
  /** Where it applies, as one short fact (plugins/lib/opportunity-offers.js whereToken). */
  where: WhereToken;
  /** A payment card, when the record says (cardFact). */
  card?: 'required' | 'not-required';
  /** What a cohort's date is, when its note says (dated-windows cohortDateMeans). */
  dateMeans?: DateMeans;
  /** Its day is before the catalogue's last update: passed whatever the
   * reader's clock says, so the server-rendered row need not say "Closes". */
  datePassed?: true;
  /** A student offer the record calls free, or a discount (studentKind). */
  studentKind?: 'free' | 'discount';
  /** `who` is the page's access sentence (how to get it), not eligibility. */
  whoFrom?: 'access';
  pick?: {reason: string; reviewed?: string};
  start?: {group: string; question: string; rank: number};
  assistive?: boolean;
  tools?: ToolGuide[];
  maker?: {slug: string; label: string};
}

// What a dated row's day is (dayKind), and its words: src/lib/dayWords.ts,
// shared with the Landscape's tiles and the shelf cards since 2026-11-12.
export {dayKind, type DateMeans, type DayKind} from '@site/src/lib/dayWords';
import type {DateMeans} from '@site/src/lib/dayWords';

export type WhereToken =
  | {kind: 'one'; country: string}
  | {kind: 'some'; count: number; countries: string[]}
  | {kind: 'worldwide'; limits: boolean}
  | {kind: 'named'; countries: string[]}
  | {kind: 'no-list'}
  | {kind: 'terms'};

export interface Kind {
  key: string;
  label: string;
}

export interface ShelfGroups {
  [shelf: string]: {groups: {key: string; question: string; starts: string[]}[]};
}

/** What a start is, and why it is here. */
export interface Start {
  offer: Offer;
  reason: {kind: 'pick' | 'question'; text: string; reviewed?: string};
}

/* ------------------------------------------------------------------ words */

/** The Landscape's availability words (the page before used the same). */
export function statusWords(status: string | null): string | null {
  switch (status) {
    case 'open':
      return translate({id: 'oppNav.status.open', message: 'Open any time'});
    case 'cohort':
      return translate({id: 'oppNav.status.cohortShort', message: 'Starts on set dates'});
    case 'deadline':
      return translate({id: 'oppNav.status.deadlineShort', message: 'Has a deadline'});
    case 'check':
      return translate({id: 'oppNav.status.check', message: 'Status unclear — check its page'});
    case 'closing':
      return translate({id: 'oppNav.status.closing', message: 'Closing — check it’s still open'});
    default:
      return null;
  }
}

/** The Landscape's account words. */
export function accountWords(account: string | null): string | null {
  switch (account) {
    case 'none':
      return translate({id: 'oppNav.account.none', message: 'No account needed'});
    case 'free':
      return translate({id: 'oppNav.account.free', message: 'Free account'});
    case 'application':
      return translate({id: 'oppNav.account.application', message: 'Sign-up or application needed'});
    case 'unknown':
      return translate({id: 'oppNav.account.unknown', message: 'Not stated if you need an account'});
    default:
      return null;
  }
}

/** "students, young people" — who a row's record says may apply. */
export function audienceWords(audience: readonly string[]): string {
  const words: Record<string, () => string> = {
    anyone: () => translate({id: 'oppNav.result.audience.anyone', message: 'anyone, no status needed'}),
    students: () => translate({id: 'oppNav.result.audience.students', message: 'students'}),
    'young-people': () => translate({id: 'oppNav.result.audience.youngPeople', message: 'young people'}),
    'recent-graduates': () => translate({id: 'oppNav.result.audience.recentGraduates', message: 'recent graduates'}),
    educators: () => translate({id: 'oppNav.result.audience.educators', message: 'educators'}),
    researchers: () => translate({id: 'oppNav.result.audience.researchers', message: 'researchers'}),
    startups: () => translate({id: 'oppNav.result.audience.startups', message: 'startups'}),
    organisations: () => translate({id: 'oppNav.result.audience.organisations', message: 'organizations'}),
    nonprofits: () => translate({id: 'oppNav.result.audience.nonprofits', message: 'nonprofits'}),
    'oss-maintainers': () => translate({id: 'oppNav.result.audience.ossMaintainers', message: 'open-source maintainers'}),
    'women-and-gender-minorities': () =>
      translate({id: 'oppNav.result.audience.womenAndGenderMinorities', message: 'women and gender minorities'}),
    'public-servants': () => translate({id: 'oppNav.result.audience.publicServants', message: 'public servants'}),
  };
  return audience.map((value) => words[value]?.() ?? value).join(', ');
}

/** The kinds in the site's words (labels come with the data; translated here). */
export function kindLabel(kind: Kind): string {
  return translate({id: `oppNav.kind.${kind.key}`, message: kind.label});
}

/* --------------------------------------------------------------- refining */

export type StatusFilter = 'any' | 'start-now' | 'apply-now' | 'cohort';
export const STATUS_VALUES: readonly StatusFilter[] = ['any', 'start-now', 'apply-now', 'cohort'];

export interface Refine {
  /** The reader's words for a country, as typed. */
  region: string;
  status: StatusFilter;
  /** ?account=no-application */
  noApplication: boolean;
  /** Narrow an audience page to one need (old ?audience=…&need=… links). */
  need: NeedFilter;
  /** Keep rows whose record excludes the reader's country (marked). */
  showExcluded: boolean;
}

export const NO_REFINE: Refine = {region: '', status: 'any', noApplication: false, need: 'any', showExcluded: false};

/** The first YYYY-MM-DD of a recorded deadline. */
export function deadlineDay(access: OfferAccess): string | null {
  const match = /^\s*(\d{4}-\d{2}-\d{2})/.exec(typeof access.deadline === 'string' ? access.deadline : '');
  return match ? match[1]! : null;
}

/**
 * "When can you start?", the Navigator's rule since 2026-09-23: "apply now"
 * promises a published deadline still ahead, so an undated row is listed
 * under the other answers; a fixed deadline the reader's clock says is over
 * is no longer a window. `today` is null until mount (the build reads no
 * clock), which skips only the date comparison.
 */
export function matchesStatus(access: OfferAccess, filter: StatusFilter, today: string | null): boolean {
  if (filter === 'any') return true;
  if (filter === 'start-now') return access.status === 'open';
  const applicationShaped = access.status === 'cohort' || access.status === 'deadline' || access.status === 'closing';
  const when = deadlineDay(access);
  if (filter === 'apply-now') {
    return applicationShaped && when !== null && (today === null || when >= today);
  }
  if (access.status === 'cohort') return true;
  return access.status === 'deadline' && !(today !== null && when !== null && when < today);
}

/** The reader's country as one of the canonical names, or '' when the field
 * is empty or holds something that is not a country ("Colom", "Zzzland"):
 * unknown text filters nothing, and the page says so. */
export function chosenCountry(refine: Pick<Refine, 'region'>): string {
  return resolveCountry(refine.region) ?? '';
}

/** One row against the chosen country: names it, states no country limit,
 * or names other places only (plugins/lib/access-countries.js countryFit). */
export function fitFor(offer: Offer, country: string): 'names' | 'unstated' | 'other' {
  return countryFit(offer.access, country) as 'names' | 'unstated' | 'other';
}

/**
 * Why a row in the middle state ("states no limit we can read for your
 * country") is there, so the mark on a kept start says something true
 * (review 2, 2026-11-12: GSoC's record says "non-embargoed countries" and
 * Gemini's "230+ countries … coverage differs", yet both read "No country
 * limit stated" for Iran):
 *   'embargo'       — its region names embargoes or sanctions;
 *   'provider-list' — it defers to the provider's list of supported countries;
 *   'limits'        — it states some limit that does not name the country
 *                     (excluded countries, a market count, "See terms");
 *   'none'          — it states none.
 */
export function unstatedReason(offer: Offer): 'embargo' | 'provider-list' | 'limits' | 'none' {
  const region = offer.access.region ?? '';
  if (/\bembargo|\bsanction/i.test(region)) return 'embargo';
  if (defersToProviderList(offer.access)) return 'provider-list';
  if ((offer.access.excludedCountries ?? []).length > 0 || offer.where.kind === 'terms' || offer.where.kind === 'named' || (offer.where.kind === 'worldwide' && offer.where.limits)) {
    return 'limits';
  }
  return 'none';
}

/** The rows the reader's refinements keep. A country hides only the rows
 * that name other places only (or name it as excluded); the rows that state
 * no country limit stay listed, after the ones that name it. They come back,
 * marked, when the reader asks. */
export function refineRows(rows: readonly Offer[], refine: Refine, today: string | null): Offer[] {
  const country = chosenCountry(refine);
  return rows.filter((offer) => {
    if (!matchesNeed(offer as unknown as MaterialEntry, refine.need)) return false;
    if (!matchesStatus(offer.access, refine.status, today)) return false;
    if (refine.noApplication && !(offer.access.account === 'none' || offer.access.account === 'free')) return false;
    if (country === '' || refine.showExcluded) return true;
    return fitFor(offer, country) !== 'other';
  });
}

/** How many rows the country hides, for the switch that shows them. */
export function excludedCount(rows: readonly Offer[], region: string): number {
  const country = resolveCountry(region) ?? '';
  return country === '' ? 0 : rows.filter((offer) => fitFor(offer, country) === 'other').length;
}

export function namesCountry(offer: Offer, region: string): boolean {
  const country = resolveCountry(region) ?? '';
  return country !== '' && fitFor(offer, country) === 'names';
}

export function excludesCountry(offer: Offer, region: string): boolean {
  const country = resolveCountry(region) ?? '';
  return country !== '' && fitFor(offer, country) === 'other';
}

/**
 * The order rows are read in: the Featured rows, then the shelves' own
 * suggested starting points in the shelves' order, then the Navigator's stated order
 * (rankOpportunityMatches: the reader's country named first, then how
 * directly a row answers the need, intake, application, cost, level, name).
 * None of it is popularity. With "apply before a deadline", one list in date
 * order, soonest first, then by name.
 */
export function orderRows(rows: readonly Offer[], region: string, need: NeedFilter, status: StatusFilter): Offer[] {
  if (status === 'apply-now') {
    return [...rows].sort((a, b) => {
      const da = deadlineDay(a.access) ?? '9999-12-31';
      const db = deadlineDay(b.access) ?? '9999-12-31';
      return da < db ? -1 : da > db ? 1 : compareNamesForRender(a.title, b.title);
    });
  }
  const country = resolveCountry(region) ?? '';
  const ranked = rankOpportunityMatches(rows as unknown as MaterialEntry[], foldRegion(country), need) as unknown as Offer[];
  const tier = (offer: Offer) => (offer.pick ? 0 : offer.start ? 1 : 2);
  // A country chosen: rows that name it, then rows that state no limit, then
  // (only when the reader asked to see them) rows for other places.
  const fitRank = (offer: Offer) => ({names: 0, unstated: 1, other: 2})[fitFor(offer, country)];
  return ranked
    .map((offer, index) => ({offer, index}))
    .sort((a, b) => {
      if (country !== '') {
        const named = fitRank(a.offer) - fitRank(b.offer);
        if (named !== 0) return named;
      }
      return (
        tier(a.offer) - tier(b.offer) ||
        (tier(a.offer) === 1 ? (a.offer.start?.rank ?? 0) - (b.offer.start?.rank ?? 0) : 0) ||
        a.index - b.index
      );
    })
    .map(({offer}) => offer);
}

/** "education.github.com" from an official URL, for the link's words. */
export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** Where "How we choose" opens (convention 6). */
export const HOW_WE_CHOOSE = '/docs/start-here/how-we-verify#navigator-starts';
