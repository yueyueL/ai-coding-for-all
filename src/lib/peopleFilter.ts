/**
 * Selection and ordering behind /people, the people landscape.
 *
 * Kept out of the page for the reason every filter here is: the server render
 * and the live browser filter must agree exactly, so the logic has to be
 * testable without a DOM. `scripts/test-people-filter.mjs` runs it directly.
 *
 * The sort and the search matcher are IMPORTED from landscapeFilter rather than
 * rewritten. `compareNamesForRender` is engine-independent on purpose —
 * `localeCompare` has produced React hydration error #418 on this site twice,
 * because Node and Chromium disagree on how to order names in Japanese and
 * Chinese, and a directory of people is exactly where non-Latin names live.
 */
import {TOPIC_LABELS, compareNamesForRender, matchesQuery} from './landscapeFilter.ts';
import {readSearchParams} from './searchParams.ts';

/** Where someone publishes. The second axis of the landscape, because "I mainly
 * use YouTube — who should I follow?" is a real question with a real answer. */
export type PlatformKey =
  | 'x'
  | 'youtube'
  | 'github'
  | 'blog'
  | 'newsletter'
  | 'podcast'
  | 'linkedin'
  | 'bilibili'
  | 'bluesky'
  | 'huggingface'
  | 'mastodon'
  | 'site'
  | 'talks'
  | 'twitch'
  | 'zhihu'
  | 'qiita'
  | 'discord';

export type PersonLinks = Partial<Record<PlatformKey, string>>;
export type PersonEvidence = {url: string; shows: string};

export type Person = {
  id: string;
  name: string;
  role: string;
  org?: string;
  /**
   * What this person publishes, where, and roughly how often.
   *
   * Named for what it must contain. An earlier attempt on this site to
   * summarise people ("what practitioners say") was removed the day it shipped
   * because it recorded opinions; a field called `publishes` cannot
   * grammatically hold "brilliant insights", and validate-people.mjs rejects
   * ranking language in it besides.
   */
  /** What this person publishes, where, and roughly how often. */
  publishes: string;
  /**
   * WHY a reader follows them. One of four.
   *
   * Split out of the old single `category`, which mixed three unrelated
   * questions: why you follow someone, what they talk about, and what kind of
   * person they are. A maintainer who teaches could only be filed under one,
   * so the other useful facts were lost.
   */
  purpose: string;
  /** At most one more purpose, only when genuinely strong. */
  alsoPurpose?: string;
  /** WHAT KIND of person. The second axis freed by the split. */
  personType: string;
  /** The one place to follow them. Drives the platform filter and the tile. */
  primaryPlatform: PlatformKey;
  topics: string[];
  languages?: string[];
  region?: string;
  /**
   * A coarse audience band, used only by the explicit reach filter.
   *
   * It is never displayed as a score, used for ordering, compared across
   * groups, or allowed to gate inclusion. It exists so a reader can deliberately
   * seek smaller and newer voices without making audience size a quality score.
   */
  reach?: '1m+' | '100k+' | '10k+' | 'under-10k' | 'unknown';
  links: PersonLinks;
  /**
   * Optional IN MEMORY, never in the data: scripts/validate-people.mjs still
   * requires two or more items per person. The page imports the directory
   * without these bodies (plugins/people-evidence.js splits them out — 270 of
   * the old module's 496 KiB gzip) and writes them back onto each record when
   * its ID bucket lands, so that record is complete after the request. Text
   * search uses a separate exact source-text projection; cached card bodies
   * must never change the completeness of a search.
   */
  evidence?: PersonEvidence[];
  checked: string;
  /**
   * Canonical landscape row ids this person authors, hosts or leads, as
   * authored in data/people.json and gated by scripts/validate-people.mjs.
   * The page never resolves these itself: plugins/materials-index.js turns
   * them into rows once (people-works.json), and derives the reverse — "By
   * <name>" on each row — from the same edge.
   */
  works?: string[];
  /**
   * Catalogue tool ids this person's recorded work is about — a tutorial, a
   * review, a walkthrough, a build with it (2026-10-22). Gated by
   * scripts/validate-people.mjs (each must be a live tool their own evidence
   * or publishes line names) and resolved to names by plugins/materials-
   * index.js (people-covers.json). Drives ?tool= and "Tools they cover".
   */
  covers?: string[];
  note?: string;
  /**
   * Optional reviewed avatar. A local path under `/people-avatars/`, never a
   * hotlink. Absent means the tile uses the coloured monogram. One person is
   * still one entry: add or change the image here, nowhere else.
   */
  avatar?: string;
  /** Closed set of sources we will actually fetch from. See personMark. */
  avatarSource?: AvatarSource;
  /** Official URL the local file was taken from (provenance / takedown). */
  avatarSourceUrl?: string;
  /** Date the local file was reviewed, independent of `checked`. */
  avatarChecked?: string;
  /**
   * Lanes where this person is a reasonable place for a NEWCOMER to begin.
   *
   * This is not a rating and not a shortlist of the important people. The test
   * is a property of their output, not its quality: do they publish something
   * someone new to that lane can open first — a free course, a build shown end
   * to end, a release note with its primary source attached? Plenty of people
   * with larger audiences fail that test, and some with very small ones pass
   * it, which is why the band holds a creator with under 10k readers next to
   * one with over a million.
   *
   * Capped hard by the validator so it cannot grow into a celebrity list, and
   * the reason is shown to the reader rather than kept in the data.
   */
  startFor?: string[];
  /** The factual reason, shown on the card. Merit language is rejected. */
  startWhy?: string;
  /** A RECOMMENDATION: why this person is a strong follow, and for what.
   *  Deliberately separate from startWhy, which is routing. */
  landmark?: string;
  recommendedFor?: string;
  /** The day an editor reviewed that recommendation (YYYY-MM-DD), printed
   *  under it as "Reviewed <date>" (convention 9). */
  landmarkReviewed?: string;
};

/** Sources a maintainer may record for a local avatar. X and YouTube are
 * deliberately absent: their terms and CDNs make hotlinking and redistribution
 * a poor fit for this site. */
export const AVATAR_SOURCES = ['github', 'huggingface', 'bluesky', 'site', 'local'] as const;
export type AvatarSource = (typeof AVATAR_SOURCES)[number];

/** The axes a reader can group the board by.
 *
 * ONE VOCABULARY (2026-10-22). The page speaks the words the rest of the site
 * does: a topic is one of the 18 Explore areas, named as /explore names it,
 * and the other facets are kind of person, platform, language and region.
 * Until then it also had "Why follow" (four purposes, the default grouping),
 * six "subjects" that folded the 18 topics differently from Explore's six
 * zones, and newcomer lanes named a third way; a purpose group split into
 * subjects, so "Programming, web & data" was a heading under all four
 * purposes at once. Topic is the default axis now and no view splits a group
 * into sub-headings that repeat. `purpose` stays in the data and in the query
 * (an old ?purpose= link still narrows the board, and Explore's counts read
 * it), but it is no longer a heading, a button or a select.
 *
 * Language replaced Platform as an offered axis on 2026-09-24. `platform`
 * stays a valid axis so a copied ?by=platform link still groups the board the
 * way it did — it is simply no longer one of the offered buttons. */
export type GroupAxis = 'topic' | 'personType' | 'language' | 'platform';

export const AXIS_LABELS: Record<GroupAxis, string> = {
  topic: 'Topic',
  personType: 'Kind of person',
  language: 'Language',
  platform: 'Platform',
};

/** The axes offered as buttons, in order. */
export const OFFERED_AXES: GroupAxis[] = ['topic', 'personType', 'language'];

/** The board's grouping when the URL names none. */
export const DEFAULT_AXIS: GroupAxis = 'topic';

/** WHY someone follows them. Ordered from "do not miss things" to "go deep". */
export const PURPOSE_ORDER: string[] = ['keep-up', 'learn', 'build', 'applied-research'];

export const PURPOSE_LABELS: Record<string, string> = {
  'keep-up': 'Keep up with new things',
  learn: 'Learn & understand',
  build: 'Build & experiment',
  'applied-research': 'Research you can use',
};

export const PURPOSE_BLURBS: Record<string, string> = {
  'keep-up': 'They spot new models, tools and releases quickly, and link the original source.',
  learn: 'They teach and explain, on video, in writing and in free courses.',
  build: 'They show the prototype, the workflow, the cost and what actually broke.',
  'applied-research': 'They do or follow research, and make it usable for working developers.',
};

/** WHAT KIND of person: what they do for a living. Six, deliberately.
 *
 * Until 2026-09-24 two of the six (educator, writer) described the kind of
 * OUTPUT and repeated the purposes — 284 of 362 educators were 'learn' — while
 * the other four described a job, so nothing told a maintainer where one
 * ended. The keys stayed; the meaning is now the job, decided by the first
 * rule that matches, in PERSON_TYPE_RULE_ORDER. `Why follow` already says what
 * a reader gets; this axis says who is saying it. */
export const PERSON_TYPE_ORDER: string[] = [
  'builder',
  'maintainer',
  'educator',
  'writer',
  'founder',
  'researcher',
];

export const PERSON_TYPE_LABELS: Record<string, string> = {
  builder: 'Working engineers',
  maintainer: 'Open-source maintainers',
  educator: 'Teachers & full-time creators',
  writer: 'Journalists & analysts',
  founder: 'Founders & company leads',
  researcher: 'Researchers & academics',
};

export const PERSON_TYPE_BLURBS: Record<string, string> = {
  builder: 'They build software for a living and publish on the side.',
  maintainer: 'They created or lead an open-source project others depend on, and publish about it.',
  educator: 'Teaching or making content is the job: course authors, channel owners, lecturers.',
  writer: 'Reporting or analysis is the job: newsletter businesses, analysts, technical writers.',
  founder: 'They founded or run the company whose work they publish about.',
  researcher: 'They hold a research post and publish research.',
};

/** The first rule that matches wins, in this order — the rule CONTRIBUTING.md
 * gives for placing a new person. A founder who maintains the company's open
 * project is a founder; a maintainer who also teaches is a maintainer; a
 * vendor's product or developer-relations staff are not founders. */
export const PERSON_TYPE_RULE_ORDER: string[] = [
  'founder',
  'maintainer',
  'researcher',
  'writer',
  'educator',
  'builder',
];

/**
 * Where someone publishes, as the Platform facet counts it.
 *
 * A blog, a newsletter and an "own site" were three platforms until
 * 2026-10-22, and they overlapped: 144 people link both a blog and a site, 45
 * a site and a newsletter, and a reader who reads people's writing had to
 * pick one of three words for it. They are one platform now, "Blog or
 * newsletter", under the key `blog`. The data keeps the three link kinds —
 * a person's homepage and their blog are two addresses — and the card names
 * each such link by its address instead (`linkLabel`). An old ?platform=site
 * or ?platform=newsletter link reads as ?platform=blog (`peopleStateFromSearch`).
 */
const WRITING_LINKS = new Set<string>(['blog', 'newsletter', 'site']);

/** The Platform facet a link kind belongs to: the three writing kinds are one. */
export function platformFacet(kind: string): string {
  return WRITING_LINKS.has(kind) ? 'blog' : kind;
}

/** The facets in the order the Platform select and the chips offer them. */
export const PLATFORM_ORDER: PlatformKey[] = [
  'x',
  'youtube',
  'github',
  'blog',
  'podcast',
  'bluesky',
  'huggingface',
  'bilibili',
  'mastodon',
  'zhihu',
  'qiita',
  'twitch',
  'linkedin',
  'talks',
  'discord',
];

/** Every link kind, in the order a card lists a person's links: the facet
 * order, with each writing kind beside the others. */
export const LINK_ORDER: PlatformKey[] = PLATFORM_ORDER.flatMap((key) =>
  key === 'blog' ? (['blog', 'newsletter', 'site'] as PlatformKey[]) : [key],
);

/** The Platform facet's names. One per facet: the writing kinds share one. */
export const PLATFORM_LABELS: Record<string, string> = {
  x: 'X',
  youtube: 'YouTube',
  github: 'GitHub',
  blog: 'Blog or newsletter',
  newsletter: 'Blog or newsletter',
  site: 'Blog or newsletter',
  podcast: 'Podcast',
  linkedin: 'LinkedIn',
  bilibili: 'Bilibili',
  bluesky: 'Bluesky',
  huggingface: 'Hugging Face',
  mastodon: 'Mastodon',
  talks: 'Talks',
  twitch: 'Twitch',
  zhihu: 'Zhihu',
  qiita: 'Qiita',
  discord: 'Discord',
};

/**
 * A platform as a tile's fact line (and its accessible name) words it. The
 * same as PLATFORM_LABELS except X: on its own under a name, a single grey
 * "X" read as a close mark or a typo (review 2026-10-25), so the line says
 * "X (Twitter)". The filter, the quick chips and the card's links keep "X".
 */
export function platformFactText(platform: string): string {
  if (platform === 'x') return 'X (Twitter)';
  return PLATFORM_LABELS[platform] ?? platform;
}

/**
 * What a card calls one of a person's links.
 *
 * A platform link is named by its platform ("YouTube"). A writing link — blog,
 * newsletter or site — is named by its address ("simonwillison.net"), because
 * a person can have two or three of them and "Blog or newsletter" three times
 * over would not say which is which.
 */
export function linkLabel(kind: string, url: string): string {
  if (!WRITING_LINKS.has(kind)) return PLATFORM_LABELS[kind] ?? kind;
  try {
    const host = new URL(url).host.replace(/^www\./, '');
    return host || PLATFORM_LABELS[kind];
  } catch {
    return PLATFORM_LABELS[kind] ?? kind;
  }
}

/** Short marks for the tile. Text rather than brand icons: they stay legible at
 * 11px, need no network request, and carry no licensing question. */
export const PLATFORM_MARKS: Record<string, string> = {
  x: 'X',
  youtube: 'YT',
  github: 'GH',
  blog: 'Blog',
  newsletter: 'News',
  podcast: 'Pod',
  linkedin: 'In',
  bilibili: 'Bili',
  bluesky: 'Bsky',
  huggingface: 'HF',
  mastodon: 'Mst',
  site: 'Web',
  talks: 'Talks',
  twitch: 'Twitch',
  zhihu: 'Zhihu',
  qiita: 'Qiita',
  discord: 'Discord',
};

export const REGION_LABELS: Record<string, string> = {
  africa: 'Africa',
  'east-asia': 'East Asia',
  europe: 'Europe',
  'latin-america': 'Latin America',
  'middle-east': 'Middle East',
  'north-america': 'North America',
  oceania: 'Oceania',
  'south-asia': 'South Asia',
  'southeast-asia': 'Southeast Asia',
  global: 'Global',
};

export type PeopleQuery = {
  purpose: string;
  personType: string;
  /** Coarse audience band, used only as a FILTER so smaller voices can be
   * found on purpose. It is never displayed as a score or used for ordering. */
  reach: string;
  platform: string;
  topic: string;
  language: string;
  region: string;
  /** A newcomer lane key (STARTER_LANES): keeps the people who start it. */
  start: string;
  /** '1' keeps people who made something the site lists; see selectPeople. */
  made: string;
  /** A catalogue tool id: keeps the people whose work covers it (`covers`).
   * Set by a card's "Tools they cover" links and by links from elsewhere,
   * never by a select: a tool is a thing people cover, not a facet of them. */
  tool: string;
  search: string;
};

export const EMPTY_QUERY: PeopleQuery = {
  purpose: '',
  personType: '',
  reach: '',
  platform: '',
  topic: '',
  language: '',
  region: '',
  start: '',
  made: '',
  tool: '',
  search: '',
};

const QUERY_PARAMS: Array<[keyof PeopleQuery, string]> = [
  ['start', 'start'],
  ['purpose', 'purpose'],
  ['personType', 'type'],
  ['reach', 'reach'],
  ['platform', 'platform'],
  ['topic', 'topic'],
  ['language', 'language'],
  ['region', 'region'],
  ['made', 'made'],
  ['tool', 'tool'],
  ['search', 'q'],
];

const AXES: GroupAxis[] = ['topic', 'personType', 'language', 'platform'];

/**
 * Old filter values, read as the view they now are (2026-10-22), so a copied
 * link keeps answering the question it asked:
 *
 * - ?platform=site and ?platform=newsletter are the merged "Blog or
 *   newsletter" platform, ?platform=blog;
 * - ?start=practical-building became the AI agents lane (its starts build
 *   agents end to end), and ?start=keep-up, whose lane went with the purposes,
 *   keeps the people who publish to keep readers up to date (?purpose=keep-up);
 * - ?by=purpose was the old default grouping, so it is the new default, Topic.
 *
 * The page writes the new values back the next time it writes the URL.
 */
const LEGACY_PLATFORMS: Record<string, string> = {site: 'blog', newsletter: 'blog'};
const LEGACY_STARTS: Record<string, Partial<PeopleQuery>> = {
  'practical-building': {start: 'ai-agents'},
  'keep-up': {start: '', purpose: 'keep-up'},
};

/** Parse a copied /people URL. Kept here (rather than in the component) so
 * direct links, browser history and the controls share one tested contract. */
export function peopleStateFromSearch(search: string): {query: PeopleQuery; axis: GroupAxis} {
  const params = readSearchParams(search);
  let query = {...EMPTY_QUERY};
  for (const [field, param] of QUERY_PARAMS) query[field] = params.get(param) ?? '';
  query.platform = LEGACY_PLATFORMS[query.platform] ?? query.platform;
  const legacyStart = LEGACY_STARTS[query.start];
  if (legacyStart) query = {...query, ...legacyStart, purpose: legacyStart.purpose ?? query.purpose};
  const wanted = params.get('by') as GroupAxis | null;
  const axis: GroupAxis = wanted && AXES.includes(wanted) ? wanted : DEFAULT_AXIS;
  return {query, axis};
}

/** Stable, compact query string for a view created with the page controls. */
export function peopleSearchFromState(query: PeopleQuery, axis: GroupAxis): string {
  const params = new URLSearchParams();
  for (const [field, param] of QUERY_PARAMS) {
    if (query[field]) params.set(param, query[field]);
  }
  if (axis !== DEFAULT_AXIS) params.set('by', axis);
  const value = params.toString();
  return value ? `?${value}` : '';
}

/** Everything about a person a text search should match. */
export function personHaystack(person: Person, topicLabels: Record<string, string>, sourceText?: string): string {
  return [
    person.name,
    person.role,
    person.org ?? '',
    person.publishes,
    PURPOSE_LABELS[person.purpose] ?? person.purpose,
    PERSON_TYPE_LABELS[person.personType] ?? person.personType,
    person.alsoPurpose ? (PURPOSE_LABELS[person.alsoPurpose] ?? person.alsoPurpose) : '',
    ...person.topics.map((key) => topicLabels[key] ?? key),
    // An explicit source projection is authoritative even when empty: opening
    // a card must not change profile-only results while search data is absent.
    // Canonical full-record callers retain their original default behavior.
    ...(sourceText === undefined ? (person.evidence ?? []).map((item) => item.shows) : [sourceText]),
    // The facet's name and the link's own kind, so "newsletter" and "blog"
    // both still find the writers after the three kinds became one platform.
    ...Object.keys(person.links).map((key) => `${PLATFORM_LABELS[key] ?? key} ${key}`),
    // Handles, so searching "simonw" finds Simon Willison.
    ...Object.values(person.links).map((url) => url.replace(/^https:\/\//, '')),
  ].join(' ');
}

/** A person matches a platform if they publish there at all, not only if it is
 * their primary. Someone asking "who is on YouTube" wants everyone with a
 * channel worth opening. */
function onPlatform(person: Person, platform: string): boolean {
  if (!platform) return true;
  const facet = platformFacet(platform);
  return (
    platformFacet(person.primaryPlatform) === facet ||
    Object.keys(person.links).some((kind) => platformFacet(kind) === facet)
  );
}

/**
 * `non-en` is a real answer to a real question.
 *
 * "I want Chinese, Japanese, non-English creators" is one of the journeys this
 * page exists for, and picking languages one at a time from a select does not
 * answer it. NON_ENGLISH matches anyone publishing in any language other than
 * English, which is the question actually being asked.
 */
export const NON_ENGLISH = 'non-en';

/**
 * The key a language code groups and filters under — the same rule
 * src/lib/learningFilter.ts `languageGroupKey` applies, repeated here (five
 * lines) rather than imported, because that module pulls the shelf-intent and
 * maker vocabularies this page never uses. A region subtag collapses (pt-BR is
 * Portuguese); a script subtag stays (zh-Hans and zh-Hant are two groups, as
 * on /learning), so /people?language=pt and /learning?language=pt mean the
 * same readers.
 */
export function languageGroupKey(code: string): string {
  const [base, ...rest] = code.split('-');
  const script = rest.find((part) => /^[A-Za-z]{4}$/.test(part));
  const key = base.toLowerCase();
  return script ? `${key}-${script[0].toUpperCase()}${script.slice(1).toLowerCase()}` : key;
}

function matchesLanguage(person: Person, language: string): boolean {
  if (!language) return true;
  const langs = person.languages ?? ['en'];
  if (language === NON_ENGLISH) return langs.some((code) => code !== 'en');
  const wanted = languageGroupKey(language);
  return langs.some((code) => languageGroupKey(code) === wanted);
}

/** Where a person sits on the Language axis: their first language other than
 * English, or English. Someone publishing in English AND Hindi is filed under
 * Hindi, because that is the reader the axis exists for; the language filter
 * still finds them under English too. */
export function personLanguageKey(person: Person): string {
  const other = (person.languages ?? ['en']).find((code) => languageGroupKey(code) !== 'en');
  return other ? languageGroupKey(other) : 'en';
}

/**
 * Order inside a group: name, and nothing else.
 *
 * Audience size is useful as an explicit filter, but would be a hidden
 * popularity ranking if it controlled the default order. Alphabetical order
 * is stable, predictable, and gives smaller or newer voices equal placement.
 *
 * `compareNamesForRender` rather than `localeCompare`: see the module note.
 */
export function comparePeopleForDisplay(a: Person, b: Person): number {
  return compareNamesForRender(a.name, b.name);
}

/** `smaller` was the band a reader asked for by saying "not only the famous
 * accounts": under roughly ten thousand, plus anyone we could not band.
 * Retired as a control on 2026-09-24 — the 240 unbanded included some of the
 * most widely followed people in the directory, so "smaller voices" did not
 * mean what it said. The page now offers `under-10k` alone; this value still
 * parses so a copied ?reach=smaller link keeps working. */
export const SMALLER = 'smaller';

function matchesReach(person: Person, reach: string): boolean {
  const band = person.reach ?? 'unknown';
  if (reach === SMALLER) return band === 'under-10k' || band === 'unknown';
  return band === reach;
}

/**
 * Why-follow filters on the MAIN purpose only (2026-09-24).
 *
 * It used to match `alsoPurpose` too, and 72.7% of people carry one, so
 * "Learn & understand" kept 65% of the directory and its count (644) never
 * matched the heading the reader then saw (414). The second purpose is still
 * on the card and still weighs in Similar; it just no longer widens a filter.
 */
function hasPurpose(person: Person, purpose: string): boolean {
  if (!purpose) return true;
  return person.purpose === purpose;
}

/**
 * `made` keeps people who made something the site lists. `madeIds`, when
 * given, is the page's own answer — people with at least one work that is not
 * simply their own channel (plugins/materials-index.js marks those `own`, and
 * the card hides them) — so the filter keeps exactly the people whose card
 * shows "On this site". Without it, any recorded work counts.
 */
function matchesMade(person: Person, made: string, madeIds?: ReadonlySet<string>): boolean {
  if (!made) return true;
  return madeIds ? madeIds.has(person.id) : (person.works?.length ?? 0) > 0;
}

export function selectPeople(
  people: Person[],
  query: PeopleQuery,
  topicLabels: Record<string, string>,
  madeIds?: ReadonlySet<string>,
  sourceTextById?: Readonly<Record<string, string>>,
): Person[] {
  return people
    .filter((person) => !query.start || Boolean(person.startFor?.includes(query.start)))
    .filter((person) => hasPurpose(person, query.purpose))
    .filter((person) => !query.personType || person.personType === query.personType)
    .filter((person) => !query.reach || matchesReach(person, query.reach))
    .filter((person) => onPlatform(person, query.platform))
    .filter((person) => !query.topic || person.topics.includes(query.topic))
    .filter((person) => matchesLanguage(person, query.language))
    .filter((person) => !query.region || person.region === query.region)
    .filter((person) => matchesMade(person, query.made, madeIds))
    .filter((person) => !query.tool || Boolean(person.covers?.includes(query.tool)))
    // personHaystack joins ~a dozen fields and both arrays of links; skipping
    // it entirely when nothing is being searched is worth more than making it
    // faster, because that is the state the page loads in.
    .filter(
      (person) =>
        !query.search ||
        matchesQuery(personHaystack(person, topicLabels, sourceTextById === undefined ? undefined : sourceTextById[person.id] ?? ''), query.search),
    )
    .sort(comparePeopleForDisplay);
}

/** How many people each value of a facet would return, given the rest of the
 * query. Counted, never typed — a hand-written count is the thing that goes
 * stale. */
export function facetCounts(
  people: Person[],
  query: PeopleQuery,
  facet: keyof PeopleQuery,
  topicLabels: Record<string, string>,
  madeIds?: ReadonlySet<string>,
  sourceTextById?: Readonly<Record<string, string>>,
): Map<string, number> {
  const pool = selectPeople(people, {...query, [facet]: ''}, topicLabels, madeIds, sourceTextById);
  const counts = new Map<string, number>();
  for (const person of pool) {
    let values: string[] = [];
    // The main purpose only, as the filter (hasPurpose) and the group
    // headings count it, so the number in the select is the heading's number.
    if (facet === 'purpose') values = [person.purpose];
    else if (facet === 'personType') values = [person.personType];
    else if (facet === 'platform') values = Object.keys(person.links).map(platformFacet);
    else if (facet === 'topic') values = person.topics;
    else if (facet === 'language') {
      const langs = (person.languages ?? ['en']).map(languageGroupKey);
      values = langs.some((code) => code !== 'en') ? [...langs, NON_ENGLISH] : langs;
    }
    else if (facet === 'region') values = person.region ? [person.region] : [];
    else if (facet === 'start') values = person.startFor ?? [];
    else if (facet === 'made') values = matchesMade(person, '1', madeIds) ? ['1'] : [];
    else if (facet === 'tool') values = person.covers ?? [];
    else if (facet === 'reach') {
      const band = person.reach ?? 'unknown';
      values = band === 'under-10k' || band === 'unknown' ? [band, SMALLER] : [band];
    }
    for (const value of new Set(values)) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/**
 * People whose public work overlaps this person's.
 *
 * A "you may also want to read", not a claim that two people are equivalent.
 * Three things decide it, all from metadata the directory already carries:
 *
 * SHARED TOPICS, WEIGHTED BY HOW RARE THEY ARE. Counting a broad topic and a
 * narrow specialism equally creates large ties, leaving the alphabetical
 * fallback to decide too many recommendations. Inverse-frequency weighting
 * gives a shared specialism more signal without adding hand-maintained data.
 *
 * SHARED PURPOSE. Someone who teaches is a better next follow for someone who
 * teaches than a maintainer with the same topics.
 *
 * SHARED PERSON TYPE. This is a smaller tie-break signal than purpose or
 * topics: two maintainers may work in similar ways even when their public
 * descriptions use different topic labels.
 *
 * SHARED LANGUAGE, but only for languages other than English. A reader who
 * found 宝玉 because they read Chinese is poorly served by three English
 * bloggers. English is skipped because it is the directory's common default,
 * so it provides little useful separation.
 *
 * Platform is deliberately the weakest term: following someone new on a
 * platform you already use is convenient, but it is not what makes two people
 * similar.
 */
function topicRarity(all: Person[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const person of all) {
    for (const topic of new Set(person.topics)) {
      counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }
  const rarity = new Map<string, number>();
  for (const [topic, count] of counts) {
    // Inverse frequency. The +1s keep a topic held by everyone from scoring 0
    // and a topic held by one person from dominating outright.
    rarity.set(topic, Math.log((all.length + 1) / (count + 1)));
  }
  return rarity;
}

// relatedPeople is called once per tile from PersonTile's render body, and
// /people renders every person in the directory, so on hydration it ran 998
// times. Two things inside it never varied between those calls.
//
// topicRarity(all) walks the whole directory to build one map, and it was
// rebuilt on every call: 998 x 998. And the answer for a given person against
// a given directory is fixed, so 998 scored-and-sorted passes produced 998
// results that could each have been produced once.
//
// Measured on the real 998-person directory: 739ms for a full render, about
// three seconds of the phone profile's script time, paid again on every
// re-render and once more at build time during static rendering.
//
// Keyed on the ARRAY IDENTITY, not its contents. That is what keeps
// test-people-filter's determinism check honest — it calls this twice with
// [...FIXTURE] and [...FIXTURE].reverse(), two different arrays, so the
// reversed one still recomputes from scratch rather than being handed the
// first answer. Person[] is module-constant JSON here and is never mutated;
// callers only read .length and .map over the result.
type Scored = {other: Person; score: number};

const topicRarityByDirectory = new WeakMap<Person[], Map<string, number>>();

function topicRarityFor(all: Person[]): Map<string, number> {
  const cached = topicRarityByDirectory.get(all);
  if (cached) return cached;
  const rarity = topicRarity(all);
  topicRarityByDirectory.set(all, rarity);
  return rarity;
}

const relatedByDirectory = new WeakMap<Person[], Map<string, Person[]>>();

export function relatedPeople(person: Person, all: Person[], limit = 3): Person[] {
  let byPerson = relatedByDirectory.get(all);
  if (!byPerson) {
    byPerson = new Map<string, Person[]>();
    relatedByDirectory.set(all, byPerson);
  }
  const cacheKey = `${person.id}\u0000${limit}`;
  const remembered = byPerson.get(cacheKey);
  if (remembered) return remembered;
  const rarity = topicRarityFor(all);
  const purposes = new Set([person.purpose, person.alsoPurpose].filter(Boolean));
  const topics = new Set(person.topics);
  const ownLanguages = new Set((person.languages ?? ['en']).filter((code) => code !== 'en'));

  // One pass, no intermediate array.
  //
  // This used to build a scored entry for all 997 other people, sort the whole
  // list, and then take three. Across the directory that is ~995,000 throwaway
  // objects and 998 full sorts to answer 998 questions of size three. Only the
  // best `limit` and the best same-language entry are ever read, and both are
  // "smallest under one comparator", so both fall out of a single scan.
  //
  // The comparator and the tie-breaking are unchanged, and so is the tie
  // ORDER: Array.prototype.sort is stable, so equal entries kept their
  // original position; the strict `isBetter` below refuses to displace an
  // equal entry, which preserves exactly that. Verified by snapshotting every
  // person's answer at limits 1, 2, 3 and 5 before and after — 3,992 results,
  // all identical.
  const isBetter = (a: Scored, b: Scored): boolean => {
    // Rounded before comparing so two scores that differ only by floating-point
    // noise are a genuine tie, and the tie-break stays deterministic across
    // engines. See the module note on localeCompare and hydration.
    const left = Math.round(a.score * 1000);
    const right = Math.round(b.score * 1000);
    if (left !== right) return left > right;
    return compareNamesForRender(a.other.name, b.other.name) < 0;
  };

  const picked: Scored[] = [];
  // One slot is RESERVED for someone publishing in the same non-English
  // language, when such a person exists at all.
  //
  // The score alone does not guarantee this: several shared common topics can
  // outweigh the language term. Raising the language weight until that never
  // happened would distort every other answer on the page. A reserved slot is
  // the smaller and more honest instrument — it changes one result only for
  // people who publish in another language, and only when there is somebody to
  // put there.
  let sameLanguage: Scored | undefined;

  for (const other of all) {
    if (other.id === person.id) continue;
    let score = 0;
    for (const topic of new Set(other.topics)) {
      if (topics.has(topic)) score += (rarity.get(topic) ?? 0) * 2;
    }
    if ([other.purpose, other.alsoPurpose].filter(Boolean).some((key) => purposes.has(key as string))) {
      score += 1.2;
    }
    // A modest type signal makes maintainer-to-maintainer and writer-to-writer
    // suggestions feel coherent without overcoming meaningful topic overlap.
    if (other.personType === person.personType) score += 0.8;
    const sharesLanguage =
      ownLanguages.size > 0 &&
      (other.languages ?? ['en']).some((code) => ownLanguages.has(code));
    if (sharesLanguage) score += 2.5;
    if (other.primaryPlatform === person.primaryPlatform) score += 0.4;
    if (score <= 0) continue;

    const entry: Scored = {other, score};
    let at = picked.length;
    while (at > 0 && isBetter(entry, picked[at - 1])) at -= 1;
    if (at < limit) {
      picked.splice(at, 0, entry);
      if (picked.length > limit) picked.length = limit;
    }
    if (sharesLanguage && (!sameLanguage || isBetter(entry, sameLanguage))) {
      sameLanguage = entry;
    }
  }

  if (
    sameLanguage &&
    picked.length === limit &&
    !picked.some((entry) => entry.other.id === sameLanguage.other.id)
  ) {
    picked[limit - 1] = sameLanguage;
  }

  const result = picked.map((entry) => entry.other);
  byPerson.set(cacheKey, result);
  return result;
}

/**
 * Initials for the tile mark.
 *
 * Latin names take the first letter of the first and last word. CJK names take
 * the leading character, which is the family name and carries the recognition.
 *
 * The default mark is still this monogram. A reviewed local avatar may replace
 * it for a person who has one — see `personMark` — but photographs are never
 * derived at render time from `links`. URL rot, likeness, and JS-off cost are
 * why: a maintainer records a source, commits a file, and the page only
 * consumes that. Most of the directory stays on initials.
 */
export function personInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  if (/[㐀-鿿぀-ヿ가-힯]/.test(trimmed[0])) return trimmed.slice(0, 1);
  // Brackets first: "Shawn Wang (swyx)" took its last "word" to be "(swyx)"
  // and rendered the monogram as "S(".
  const bare = trimmed.replace(/\s*[([].*$/, '').trim() || trimmed;
  if (/[㐀-鿿぀-ヿ가-힯]/.test(bare[0])) return bare.slice(0, 1);
  const words = bare.split(/\s+/).filter((word) => /[\p{Letter}]/u.test(word));
  if (words.length === 0) return trimmed.slice(0, 1).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

// `tileName` — which dropped a bracketed romanisation from a name over 18
// display characters so it fitted one ellipsised line — went on 2026-09-25:
// the tile family prints every name in full, wrapping to three lines, so
// "阮一峰 (Ruan Yifeng)" now reads as the directory writes it.

/** A stable hue per person, so the same tile is the same colour on every render
 * and in every engine. A plain string hash, never anything random, because the
 * server and the browser must agree. */
export function personHue(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) % 360;
  return hash;
}

/**
 * What the tile mark should show for one person record.
 *
 * Pure: image if `avatar` is set, otherwise the existing monogram. The page
 * never hotlinks, never infers GitHub/YouTube/X from `links`, and never
 * fetches at build time. A broken image is handled by `personMarkForRender`,
 * which is the same function the tile calls after `onError`.
 */
export type PersonMark =
  | {kind: 'image'; src: string; initials: string; hue: number}
  | {kind: 'monogram'; initials: string; hue: number};

export function personMark(
  person: Pick<Person, 'id' | 'name' | 'avatar'>,
): PersonMark {
  const initials = personInitials(person.name);
  const hue = personHue(person.id);
  if (typeof person.avatar === 'string' && person.avatar.length > 0) {
    return {kind: 'image', src: person.avatar, initials, hue};
  }
  return {kind: 'monogram', initials, hue};
}

/**
 * Runtime view of the mark. Pass the avatar path that failed to load and the
 * image becomes the monogram; anything else is `personMark(person)`.
 *
 * The tile calls this with its `onError` state. Tests call it with a failed
 * path. There is no second implementation.
 */
export function personMarkForRender(
  person: Pick<Person, 'id' | 'name' | 'avatar'>,
  failedSrc?: string | null,
): PersonMark {
  const mark = personMark(person);
  if (mark.kind === 'image' && failedSrc === mark.src) {
    return {kind: 'monogram', initials: mark.initials, hue: mark.hue};
  }
  return mark;
}

/** The landscape's own shape, for the line telling a reader what they are
 * looking at. Counted at render time from the data. */
export function directorySummary(people: Person[]): {
  total: number;
  purposes: number;
  platforms: number;
  languages: number;
  regions: number;
} {
  return {
    total: people.length,
    purposes: new Set(people.map((person) => person.purpose)).size,
    platforms: new Set(people.flatMap((person) => Object.keys(person.links).map(platformFacet))).size,
    languages: new Set(people.flatMap((person) => (person.languages ?? ['en']).map(languageGroupKey))).size,
    regions: new Set(people.map((person) => person.region).filter(Boolean)).size,
  };
}

/**
 * The newcomer lanes: one way in.
 *
 * Until 2026-09-24 /people had three "start here" systems: a collapsed band
 * that listed one lane at a time, six preset chips (four of them an existing
 * control under a new name, four returning 232-490 people), and the larger
 * tiles in the board. Now the lanes ARE the chips. A chip keeps the people who
 * start that lane (?start=<key>), the board draws them in their ordinary
 * groups, and one line above the board links to everyone who publishes about
 * the same thing (`homeQuery`). The larger tiles stay inside their groups;
 * there is no separate featured section.
 *
 * A lane is named with the filter it opens onto (2026-10-22). Its label IS
 * the name of its `homeQuery` value — the Explore area of its topic, or the
 * kind of person — so the chip, the card's "Start here for: …", the filter
 * trail and the line above the board say "Coding with AI", the word the Topic
 * select and /explore use, instead of three paraphrases of it ("work with
 * coding agents", "Working with coding agents"). Two lanes went with the
 * purposes they were built on: practical-building's starts build agents end to
 * end and are the AI agents lane now, and keep-up's starts sit in the lanes of
 * what they cover (an old ?start= link is read in peopleStateFromSearch). Who
 * may start a lane is checked in scripts/validate-people.mjs (START_LANES,
 * which must hold the same keys — the validator compares the two lists): a
 * start carries the lane's topic, or for open-source is a maintainer.
 *
 * The keys are older than the labels and stay, because a key is an address:
 * ?start=ai-coding-agents links, data/people.json's startFor values and
 * Explore's registry (startForTopics) all name them. Order is the board's:
 * the topics in Explore's zone order, then the kind of person.
 */
export const STARTER_LANES = [
  {
    key: 'ai-coding-agents',
    label: TOPIC_LABELS['ai-assisted-coding'],
    homeQuery: {topic: 'ai-assisted-coding'},
  },
  {
    key: 'ai-agents',
    label: TOPIC_LABELS['ai-agents'],
    homeQuery: {topic: 'ai-agents'},
  },
  {
    key: 'research-to-practice',
    label: TOPIC_LABELS['ai-evaluation'],
    homeQuery: {topic: 'ai-evaluation'},
  },
  {
    key: 'security',
    label: TOPIC_LABELS['ai-safety-security'],
    homeQuery: {topic: 'ai-safety-security'},
  },
  {
    key: 'learn-ai',
    label: TOPIC_LABELS['llm-foundations'],
    homeQuery: {topic: 'llm-foundations'},
  },
  {
    key: 'accessibility',
    label: TOPIC_LABELS['coding-with-a-disability'],
    homeQuery: {topic: 'coding-with-a-disability'},
  },
  {
    key: 'new-to-programming',
    label: TOPIC_LABELS['programming-foundations'],
    homeQuery: {topic: 'programming-foundations'},
  },
  {
    key: 'software-product',
    label: TOPIC_LABELS['software-engineering-practice'],
    homeQuery: {topic: 'software-engineering-practice'},
  },
  {
    key: 'open-source',
    label: PERSON_TYPE_LABELS.maintainer,
    homeQuery: {personType: 'maintainer'},
  },
] as const;

export type StarterLane = (typeof STARTER_LANES)[number]['key'];

export const STARTER_LANE_LABELS: Record<string, string> = Object.fromEntries(
  STARTER_LANES.map((lane) => [lane.key, lane.label]),
);

/** The lanes a person starts, as their labels, in lane order. */
export function laneLabelsFor(person: Pick<Person, 'startFor'>): string[] {
  const own = new Set(person.startFor ?? []);
  return STARTER_LANES.filter((lane) => own.has(lane.key)).map((lane) => lane.label);
}

export function startingPoints(people: Person[]): Array<{lane: StarterLane; label: string; people: Person[]}> {
  return STARTER_LANES.map(({key, label}) => ({
    lane: key,
    label,
    people: people
      .filter((person) => person.startFor?.includes(key))
      .sort((a, b) => compareNamesForRender(a.name, b.name)),
  })).filter((group) => group.people.length > 0);
}

/**
 * Explore's six zones: the 18 areas in the order and under the names /explore
 * prints them (data/explore/registry.json `zones`, which Explore's model
 * reads). /people lists its topics in this order, groups the Topic select and
 * the "Jump to a group" line under these names, and names the board's topic
 * groups with the areas' own labels — so a topic is one word on both pages.
 *
 * A copy, because this module runs in the browser and in Node's type
 * stripping, neither of which may import the registry; scripts/validate-
 * people.mjs compares the two and fails on any difference, as it does for
 * the lanes. This replaced the six "subjects" (SUBJECT_FAMILIES), which folded
 * the same 18 topics differently ("Programming, web & data", "How AI works &
 * is built") and were drawn as sub-headings under every purpose group.
 */
export const TOPIC_ZONES: ReadonlyArray<{key: string; label: string; topics: readonly string[]}> = [
  {key: 'build-with-ai', label: 'Build with AI', topics: ['ai-assisted-coding', 'ai-agents', 'mcp-and-tools', 'rag-and-data']},
  {key: 'trust', label: 'Trust', topics: ['ai-evaluation', 'ai-safety-security']},
  {key: 'models', label: 'Models', topics: ['llm-foundations', 'machine-learning', 'model-customization', 'prompt-engineering']},
  {key: 'access', label: 'Accessibility', topics: ['coding-with-a-disability', 'building-accessible-software']},
  {key: 'foundations', label: 'Foundations', topics: ['programming-foundations', 'web-development', 'data-and-sql', 'devops-deployment']},
  {key: 'around-everything', label: 'Around everything', topics: ['software-engineering-practice', 'career-and-community']},
];

/** Every topic, in zone order; any topic a zone does not list follows. */
export function topicOrder(topicLabels: Record<string, string>): string[] {
  const zoned = TOPIC_ZONES.flatMap((zone) => zone.topics);
  return [...zoned, ...Object.keys(topicLabels).filter((key) => !zoned.includes(key))];
}

/** Languages with fewer people than this share one "Other languages" group on
 * the Language axis, each under its own sub-heading — the same number the
 * Language select uses for its "Fewer than 8" option group. */
export const LANGUAGE_TAIL = 8;
export const OTHER_LANGUAGES = 'other-languages';

export type PeopleSubgroup = {key: string; label: string; people: Person[]};
export type PeopleGroup = {
  key: string;
  label: string;
  blurb?: string;
  people: Person[];
  /** Present only when the group is split; every person is in exactly one. */
  subgroups?: PeopleSubgroup[];
};

/**
 * Whether a person is drawn as a pick — the larger tile, two tracks wide.
 *
 * Two different claims earn it: a recommendation (`landmark`, "one of the
 * strongest people to follow for X") and a newcomer lane's starting point
 * (`startWhy`, "a lane starts here"). The card says which; the tile, the
 * order and the phone fold treat them alike. ONE predicate, read by all
 * three, because the cell and the tile once disagreed about it and 13 tiles
 * overflowed a cell that had not reserved the space.
 */
export function isPersonPick(person: Pick<Person, 'startWhy' | 'landmark'>): boolean {
  return Boolean(person.startWhy || person.landmark);
}

/** Picks and lane starts lead the list they are in; each half keeps the
 * order it arrived in (alphabetical), because Array.prototype.sort is stable.
 * Emphasis, not a ranking: the people after them are the landscape. */
export function picksFirst(people: Person[]): Person[] {
  return [...people].sort((a, b) => Number(isPersonPick(b)) - Number(isPersonPick(a)));
}

/** How long a tile's summary line may run before it is cut at a word. */
export const SUMMARY_LINE_MAX = 140;

/**
 * The summary line a tile shows under the name while a search or filter is
 * on: the person's `publishes` sentence, shortened to its first sentence and
 * to SUMMARY_LINE_MAX characters at a word boundary. The tile clamps it to
 * two lines anyway; cutting it here keeps a filtered board from carrying 400
 * characters per tile for a line that shows about 90, and never ends it
 * mid-word. The open card prints the whole sentence.
 */
export function publishesLine(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  // The first sentence: a stop followed by a space and a capital. Not "v1.2"
  // (no space) and not "e.g. Python" (an abbreviation inside a sentence).
  let first = clean;
  for (const match of clean.matchAll(/[.!?](?=\s+\p{Lu})/gu)) {
    const end = (match.index ?? 0) + 1;
    if (/\b(?:e\.g|i\.e|etc|vs|approx|Dr|Mr|Mrs|Ms|Prof|St|No)\.$/i.test(clean.slice(0, end))) continue;
    first = clean.slice(0, end);
    break;
  }
  if (first.length <= SUMMARY_LINE_MAX) return first;
  const cut = first.slice(0, SUMMARY_LINE_MAX + 1);
  const space = cut.lastIndexOf(' ');
  const head = (space > SUMMARY_LINE_MAX / 2 ? cut.slice(0, space) : cut.slice(0, SUMMARY_LINE_MAX))
    .replace(/[\s,;:–—-]+$/u, '');
  return `${head}…`;
}

/** The first language other than English a person publishes in, or
 * undefined — the language their name's non-Latin run is marked in. */
export function personOtherLanguage(person: Pick<Person, 'languages'>): string | undefined {
  return (person.languages ?? []).find((code) => languageGroupKey(code) !== 'en');
}

/**
 * Group the board by whichever axis the reader picked.
 *
 * Every person appears EXACTLY ONCE in any view, so heading ids stay unique and
 * the "Similar" anchors keep their targets. For topic — the one axis where a
 * person holds several values — the board groups by their FIRST topic while the
 * topic FILTER still finds all of them; grouping by every value would render
 * one person many times over. The Language axis files a person under their
 * first language other than English (personLanguageKey).
 *
 * No group is split into sub-headings that another group also has
 * (2026-10-22). The subject sub-groups that large groups carried put the same
 * six headings under every purpose and kind of person, so one heading appeared
 * up to six times on one page. The one split left is "Other languages", whose
 * sub-headings are each a language that has no group of its own; a long group
 * is shortened by the phone fold instead (MapList), not by repeating headings.
 */
export function groupsFor(
  people: Person[],
  axis: GroupAxis,
  topicLabels: Record<string, string>,
  languageLabels: Record<string, string> = {},
  /** Since 2026-10-26 /people introduces its picks and lane starts in their
   * own section above the directory, and the directory lists everyone at one
   * size in one alphabetical order: it passes `picksFirst: false`. */
  options: {picksFirst?: boolean} = {},
): PeopleGroup[] {
  const lead = options.picksFirst === false ? (rows: Person[]) => rows : picksFirst;
  const languageName = (code: string): string => languageLabels[code] ?? code;
  let groups: PeopleGroup[];
  if (axis === 'language') {
    const byLanguage = new Map<string, Person[]>();
    for (const person of people) {
      const key = personLanguageKey(person);
      byLanguage.set(key, [...(byLanguage.get(key) ?? []), person]);
    }
    const others = [...byLanguage.entries()].filter(([key]) => key !== 'en');
    // Largest first, so the languages that answer most readers lead; name
    // breaks ties, in the engine-independent order.
    others.sort((a, b) => b[1].length - a[1].length || compareNamesForRender(languageName(a[0]), languageName(b[0])));
    const common = others.filter(([, members]) => members.length >= LANGUAGE_TAIL);
    const tail = others.filter(([, members]) => members.length < LANGUAGE_TAIL);
    groups = common.map(([key, members]) => ({key, label: languageName(key), people: members}));
    if (tail.length > 0) {
      const tailPeople = tail.flatMap(([, members]) => members);
      groups.push({
        key: OTHER_LANGUAGES,
        label: 'Other languages',
        blurb: `Languages with fewer than ${LANGUAGE_TAIL} people here, each under its own name.`,
        people: tailPeople,
        subgroups: [...tail]
          .sort((a, b) => compareNamesForRender(languageName(a[0]), languageName(b[0])))
          .map(([key, members]) => ({key: `${OTHER_LANGUAGES}--${key}`, label: languageName(key), people: lead(members)})),
      });
    }
    const english = byLanguage.get('en') ?? [];
    if (english.length > 0) {
      // Last on this axis only: it is the directory's default and by far the
      // largest, and it would bury the groups this axis exists to show.
      groups.push({
        key: 'en',
        label: languageName('en'),
        blurb: 'They publish in English only. Anyone who also publishes in another language is under that one.',
        people: english,
      });
    }
  } else {
    const of = (person: Person): string => {
      if (axis === 'personType') return person.personType;
      // One group for the three writing kinds, as the Platform facet counts.
      if (axis === 'platform') return platformFacet(person.primaryPlatform);
      return person.topics[0] ?? '';
    };
    const order =
      axis === 'personType'
        ? PERSON_TYPE_ORDER
        : axis === 'platform'
          ? (PLATFORM_ORDER as string[])
          // Topics in Explore's zone order, so the board and its jump line
          // read as /explore does.
          : topicOrder(topicLabels);
    const label = (key: string): string => {
      if (axis === 'personType') return PERSON_TYPE_LABELS[key] ?? key;
      if (axis === 'platform') return PLATFORM_LABELS[key] ?? key;
      return topicLabels[key] ?? key;
    };
    const blurb = (key: string): string | undefined =>
      axis === 'personType' ? PERSON_TYPE_BLURBS[key] : undefined;
    groups = order
      .map((key) => ({key, label: label(key), blurb: blurb(key), people: people.filter((p) => of(p) === key)}))
      .filter((group) => group.people.length > 0);
  }

  return groups
    .filter((group) => group.people.length > 0)
    .map((group) => (group.subgroups ? group : {...group, people: lead(group.people)}));
}

/**
 * " · Earendil" — the organisation after someone's role, or nothing when the
 * role already names it. An org of several parts ("Anomaly / opencode",
 * "Cognition; Latent Space; AI Engineer") is left out when ANY part is in the
 * role: "… at Anomaly · Anomaly / opencode" said Anomaly twice (2026-10-26
 * design critique). One rule for the introductions, the hovercard and the card.
 */
export function orgSuffix(person: Pick<Person, 'role' | 'org'>): string {
  const org = person.org?.trim();
  if (!org) return '';
  const role = (person.role ?? '').toLowerCase();
  const parts = org.split(/\s*[/·;,|]\s*|\s+\(/).map((part) => part.replace(/\)$/, '').trim().toLowerCase()).filter(Boolean);
  if (role.includes(org.toLowerCase()) || parts.some((part) => part.length > 1 && role.includes(part))) return '';
  return ` · ${org}`;
}

const RESTATE_STOP = new Set(
  'the and for with from that this who about into their his her its are was has have of in on at to a an by or as is it be'.split(' '),
);

function contentWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 2 && !RESTATE_STOP.has(word))
      // A rough stem, so "builds"/"building" and "posts"/"post" meet.
      .map((word) => word.replace(/(?:ing|es|s)$/, '')),
  );
}

/**
 * Whether the editor's sentence already says what the role says: most (60%)
 * of the role's content words are in it. The two fields were often written
 * from one note, and a card that prints both reads "Builds opencode, an
 * open-source terminal coding agent" and then "Builds opencode, the
 * open-source terminal coding agent" (9 of the 55 introduced people). The
 * introductions then print the sentence alone; the role stays on the card in
 * the directory and in the hovercard. Presentation only: no data changes.
 */
export function sentenceRestatesRole(role: string | undefined, sentence: string | undefined): boolean {
  if (!role || !sentence) return false;
  const roleWords = contentWords(role);
  if (roleWords.size === 0) return false;
  const sentenceWords = contentWords(sentence);
  let shared = 0;
  for (const word of roleWords) if (sentenceWords.has(word)) shared += 1;
  return shared / roleWords.size >= 0.6;
}

/**
 * Whether two sentences about a person say mostly the same thing, read both
 * ways: most (60%) of either one's content words are in the other. The
 * one-way test above suits a short role against a sentence; it misses the
 * longer `publishes` sentence that restates the editors' line and adds a
 * clause, because the extra words dilute its share. Shawn Wang (swyx): 79% of
 * the editors' line is in his `publishes` ("Latent Space: two to three free
 * issues and podcast episodes a week…" over "Runs the Latent Space newsletter
 * and podcast, which ship two to three free issues and episodes a week…"),
 * but only 45% the other way (2026-10-27 critique, fix 4). The introductions
 * print the editors' line and not the repeat. Presentation only.
 */
export function sentencesRepeat(a: string | undefined, b: string | undefined): boolean {
  return sentenceRestatesRole(a, b) || sentenceRestatesRole(b, a);
}

// Hebrew, Arabic (with its supplements and presentation forms), Syriac,
// Thaana and N'Ko: the right-to-left scripts the directory's records quote.
const RTL_LETTER = '\\u0590-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF';
// A quotation that opens on a right-to-left letter — a video or post title in
// Arabic or Persian, often with an English term inside it ("ده الـ AI
// Workflow اللي بستخدمه…"). The whole quotation is one right-to-left run, so
// the English term sits where the title puts it.
const RTL_QUOTE = new RegExp(
  `(['"“「«])(?=\\s*[${RTL_LETTER}])([^'"“”「」«»\\n]*?)(['"”」»])`,
  'g',
);
// Outside such a quotation, one right-to-left run: from a right-to-left
// letter to the last one before the text turns back to a left-to-right
// letter, keeping the spaces, digits and punctuation between them.
const RTL_RUN = new RegExp(
  `[${RTL_LETTER}](?:[${RTL_LETTER}\\s\\d\\u0660-\\u0669\\u06F0-\\u06F9\\u060C\\u061B\\u061F.,:!?()\\-]*[${RTL_LETTER}])?`,
  'g',
);

function splitRtlRuns(text: string, out: Array<{text: string; rtl: boolean}>): void {
  let last = 0;
  for (const match of text.matchAll(RTL_RUN)) {
    const at = match.index ?? 0;
    if (at > last) out.push({text: text.slice(last, at), rtl: false});
    out.push({text: match[0], rtl: true});
    last = at + match[0].length;
  }
  if (last < text.length) out.push({text: text.slice(last), rtl: false});
}

/**
 * A sentence cut into its left-to-right and right-to-left runs, so each
 * right-to-left title or name can be isolated (`<bdi dir="rtl">`) inside the
 * English sentence around it. Without isolation the Unicode bidi algorithm
 * lets the date after an Arabic title join the Arabic run:
 * `"بنيت ٩ مشاريع مع كل نموذج صيني" (2026-07-10): nine projects…` drew as
 * `"(10-07-2026) "بنيت…`, the date reversed and on the wrong side of the
 * title (2026-10-27 craft round). Presentation only: the words are unchanged
 * and nothing is added; a sentence with no right-to-left letter is one run.
 */
export function bidiRuns(text: string): Array<{text: string; rtl: boolean}> {
  const out: Array<{text: string; rtl: boolean}> = [];
  let last = 0;
  for (const match of text.matchAll(RTL_QUOTE)) {
    const at = match.index ?? 0;
    const open = match[1] ?? '';
    const inner = match[2] ?? '';
    const close = match[3] ?? '';
    // Text before the quotation, opening mark included, may hold its own runs.
    splitRtlRuns(text.slice(last, at) + open, out);
    out.push({text: inner, rtl: true});
    out.push({text: close, rtl: false});
    last = at + match[0].length;
  }
  splitRtlRuns(text.slice(last), out);
  // Adjacent plain runs merge, so a sentence without right-to-left letters is
  // exactly one run.
  const merged: Array<{text: string; rtl: boolean}> = [];
  for (const run of out) {
    if (!run.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && !prev.rtl && !run.rtl) prev.text += run.text;
    else merged.push({...run});
  }
  return merged.length > 0 ? merged : [{text, rtl: false}];
}

/* ------------------------------------------------------------------------
 * "People to follow" (2026-11-11): one list, three ways in. What follows is
 * what the list needs beyond selection: the kind of person as one quiet
 * word, a letter for every name, the reader-labelled subject, the few
 * starting points the front of the list shows, and why a search matched.
 * ---------------------------------------------------------------------- */

/** The kind of person as a tag beside ONE name: singular, where the Kind
 * filter's own labels (PERSON_TYPE_LABELS) name the group. */
export const PERSON_TYPE_SINGULAR: Record<string, string> = {
  builder: 'Engineer',
  maintainer: 'Maintainer',
  educator: 'Teacher or creator',
  writer: 'Journalist or analyst',
  founder: 'Founder',
  researcher: 'Researcher',
};

/** The subjects that are not one of the 18 topics (`?start=<key>`; a lane's
 * key in the same parameter still opens that lane's topic). */
export const SUBJECT_EVERYONE = 'everyone';
export const SUBJECT_FEATURED = 'picks';
export const SUBJECT_NEVER_CODED = 'never-coded';

/** The lane whose starting points open the "Never coded" subject. */
const NEVER_CODED_LANE = 'new-to-programming';
const NEVER_CODED_TOPIC = 'programming-foundations';

/**
 * "Never coded": a subject named for its reader, not for a topic.
 *
 * Built from records the directory already holds, by a rule a maintainer can
 * read here: the people an editor marked as a first follow for someone new to
 * programming (`startFor: new-to-programming`), and the teachers and course
 * authors whose MAIN subject is programming foundations. Someone who covers
 * the basics beside agents or evaluation is under Programming foundations
 * instead; this list is for a reader who has not written a line.
 */
export function isNeverCoded(person: Pick<Person, 'startFor' | 'personType' | 'topics'>): boolean {
  return (
    Boolean(person.startFor?.includes(NEVER_CODED_LANE)) ||
    (person.personType === 'educator' && person.topics[0] === NEVER_CODED_TOPIC)
  );
}

/**
 * The words a name is filed under. A name written in another script with its
 * romanisation in brackets — "宝玉 (Bao Yu)", "Алексей Ковалев (Aleksei
 * Kovalev)" — is filed by the romanisation, so every person has a letter and
 * the A–Z strip is the whole directory; accents fold to their letter (Émile
 * under E). The name is printed as the directory writes it, own script first.
 */
export function personSortKey(name: string): string {
  const trimmed = name.trim();
  const latin = /^[\p{Script=Latin}\d]/u.test(trimmed);
  // The first Latin run inside the brackets: "이동욱 (향로, jojoldu)" files under J.
  const romanised = latin ? null : /[([][^)\]]*?(\p{Script=Latin}[^,)\]]*)/u.exec(trimmed)?.[1];
  return (romanised ?? trimmed)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/^[^\p{Letter}\d]+/u, '');
}

/** The letter a person is filed under: A–Z, or '#' for a name that starts
 * with a digit or with a script we hold no romanisation for. */
export const OTHER_LETTER = '#';
export function personLetter(name: string): string {
  const first = personSortKey(name)[0] ?? '';
  return first >= 'a' && first <= 'z' ? first.toUpperCase() : OTHER_LETTER;
}

/** A–Z order: by the filing key, in code-unit order (engine-independent, as
 * compareNamesForRender), the name itself breaking ties. '#' sorts last. */
export function comparePeopleAZ(a: Pick<Person, 'name'>, b: Pick<Person, 'name'>): number {
  const letterA = personLetter(a.name) === OTHER_LETTER ? 1 : 0;
  const letterB = personLetter(b.name) === OTHER_LETTER ? 1 : 0;
  if (letterA !== letterB) return letterA - letterB;
  const keyA = personSortKey(a.name);
  const keyB = personSortKey(b.name);
  if (keyA !== keyB) return keyA < keyB ? -1 : 1;
  return compareNamesForRender(a.name, b.name);
}

/** People under their letters, in A–Z order; a letter nobody has is absent. */
export function letterGroups<T extends Pick<Person, 'name'>>(people: readonly T[]): Array<{letter: string; people: T[]}> {
  const out: Array<{letter: string; people: T[]}> = [];
  for (const person of [...people].sort(comparePeopleAZ)) {
    const letter = personLetter(person.name);
    const last = out[out.length - 1];
    if (last && last.letter === letter) last.people.push(person);
    else out.push({letter, people: [person]});
  }
  return out;
}

/** How many starting points a subject shows on the front of the list. */
export const START_SAMPLE = 3;

/**
 * The front of the list ("Start here"): each subject's few suggested starting
 * points. A subject with more than START_SAMPLE shows a sample, and the
 * sample is not the alphabet's first three: it starts at a place fixed by
 * the directory's review date and the subject's key, so it changes when the
 * directory is next reviewed and is the same on the server and in every
 * browser. Someone who starts two subjects is shown under the first, where
 * another starting point can take the place. Each sample is in name order.
 */
export function startSamples<T extends Pick<Person, 'id' | 'name'>>(
  sections: ReadonlyArray<{key: string; people: readonly T[]}>,
  seed: string,
  size: number = START_SAMPLE,
): Map<string, T[]> {
  const out = new Map<string, T[]>();
  const used = new Set<string>();
  for (const section of sections) {
    const pool = [...section.people].sort(comparePeopleAZ);
    let hash = 0;
    for (const char of `${seed}:${section.key}`) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
    const rotated = pool.map((_, index) => pool[(index + hash) % pool.length]!);
    const fresh = rotated.filter((person) => !used.has(person.id));
    const picked = [...fresh, ...rotated.filter((person) => used.has(person.id))].slice(0, size);
    for (const person of picked) used.add(person.id);
    out.set(section.key, picked.sort(comparePeopleAZ));
  }
  return out;
}

/** A piece of a snippet. `mark` is a matched word; `partial` says the query
 * matched inside it ("rust" in "trust"), so the row marks the whole word more
 * quietly instead of highlighting a fragment as if it were the word. */
export type SnippetPart = {text: string; mark: boolean; partial?: boolean};
export type SearchSnippet = {
  /** Where the words were found, for the line's lead. */
  where: 'role' | 'publishes' | 'topics' | 'links' | 'sources';
  parts: SnippetPart[];
  /** The parts are source words, not a window of a sentence. */
  words?: boolean;
};

/** Fold one string for matching, keeping for each folded character the index
 * of the original character it came from (normalizeSearchText, per character). */
function foldWithMap(text: string): {folded: string; map: number[]} {
  let folded = '';
  const map: number[] = [];
  let index = 0;
  for (const char of text) {
    const piece = char.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase();
    for (let at = 0; at < piece.length; at += 1) map.push(index);
    folded += piece;
    index += char.length;
  }
  map.push(text.length);
  return {folded, map};
}

function foldQuery(query: string): string[] {
  return query
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

const SNIPPET_LEAD = 36;
const SNIPPET_LENGTH = 110;
const WORD_CHAR = /[\p{Letter}\p{Number}]/u;

/** The window of `text` around its first match: a few words before it, cut at
 * spaces, each hit marked. A hit inside a word marks that whole word,
 * flagged `partial`. */
function windowAround(text: string, tokens: string[], wordStart: boolean): SnippetPart[] | null {
  const {folded, map} = foldWithMap(text);
  const hits: Array<[number, number]> = [];
  for (const token of tokens) {
    for (let from = folded.indexOf(token); from !== -1; from = folded.indexOf(token, from + token.length)) {
      const inside = from > 0 && WORD_CHAR.test(folded[from - 1]!);
      if (wordStart && inside) continue;
      let begin = map[from]!;
      let finish = map[from + token.length - 1]! + 1;
      if (inside) {
        while (begin > 0 && WORD_CHAR.test(text[begin - 1]!)) begin -= 1;
        while (finish < text.length && WORD_CHAR.test(text[finish]!)) finish += 1;
      }
      hits.push([begin, finish]);
    }
  }
  if (hits.length === 0) return null;
  hits.sort((a, b) => a[0] - b[0]);
  let start = Math.max(0, hits[0]![0] - SNIPPET_LEAD);
  if (start > 0) start = text.indexOf(' ', start) + 1 || start;
  if (start > hits[0]![0]) start = hits[0]![0];
  let end = Math.min(text.length, start + SNIPPET_LENGTH);
  if (end < text.length) end = Math.max(text.lastIndexOf(' ', end), hits[0]![1]);
  const parts: SnippetPart[] = [];
  let at = start;
  if (start > 0) parts.push({text: '…', mark: false});
  for (const [from, to] of hits) {
    if (from < at || to > end) continue;
    if (from > at) parts.push({text: text.slice(at, from), mark: false});
    parts.push({text: text.slice(from, to), mark: true, ...(wordStart ? {} : {partial: true})});
    at = to;
  }
  if (at < end) parts.push({text: text.slice(at, end), mark: false});
  if (end < text.length) parts.push({text: '…', mark: false});
  return parts;
}

/**
 * Why a search kept this person, when their name does not say: the words
 * around the first match in their role, what they publish, their topics or
 * their links, with each matched word marked. A match at the start of a word
 * comes first, in any field; a match only inside a word ("rust" in "trust")
 * is shown too, as the search counts it, but marked as the whole word it sits
 * in. When only the sources matched: the window of a source sentence where
 * the person's sources have loaded (`sourceSentences`), otherwise the source
 * words themselves (the search projection holds a source's words, not its
 * sentences). Null when the name already holds every word of the query, and
 * when nothing printed here matches.
 */
export function searchSnippet(
  person: Pick<Person, 'name' | 'role' | 'org' | 'publishes' | 'topics' | 'links'>,
  query: string,
  topicLabels: Record<string, string>,
  sourceText?: string,
  sourceSentences?: string,
): SearchSnippet | null {
  const tokens = foldQuery(query);
  if (tokens.length === 0) return null;
  const name = foldWithMap(person.name).folded;
  if (tokens.every((token) => name.includes(token))) return null;
  const wanted = tokens.filter((token) => !name.includes(token));
  const fields: Array<[SearchSnippet['where'], string]> = [
    ['role', [person.role, person.org].filter(Boolean).join(' · ')],
    ['publishes', person.publishes],
    ['topics', person.topics.map((key) => topicLabels[key] ?? key).join(' · ')],
    ['links', Object.values(person.links).map((url) => String(url).replace(/^https?:\/\/(www\.)?/, '')).join(' · ')],
  ];
  if (sourceSentences) fields.push(['sources', sourceSentences]);
  for (const wordStart of [true, false]) for (const [where, text] of fields) {
    const parts = windowAround(text, wanted, wordStart);
    if (parts) return {where, parts};
  }
  if (sourceText) {
    // The projection keeps a word's punctuation ("(rust),"): the word alone.
    const words = [...new Set(sourceText.split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')))].filter(Boolean);
    const startsWord = (word: string, token: string): boolean => {
      for (let from = word.indexOf(token); from !== -1; from = word.indexOf(token, from + 1)) {
        if (from === 0 || !WORD_CHAR.test(word[from - 1]!)) return true;
      }
      return false;
    };
    const starts = words.filter((word) => wanted.some((token) => startsWord(word, token)));
    const insides = words.filter((word) => !starts.includes(word) && wanted.some((token) => word.includes(token)));
    const shown = [...starts, ...insides].slice(0, 4);
    if (shown.length > 0) {
      const parts: SnippetPart[] = [];
      for (const word of shown) {
        if (parts.length > 0) parts.push({text: ', ', mark: false});
        parts.push({text: word, mark: true, ...(starts.includes(word) ? {} : {partial: true})});
      }
      return {where: 'sources', parts, words: true};
    }
  }
  return null;
}
