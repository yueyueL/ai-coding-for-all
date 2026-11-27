/**
 * /people — People to follow: one list, three ways in (2026-11-11).
 *
 * SEPARATE FROM /landscape ON PURPOSE. That map answers "what exists that I can
 * use"; this one answers "whose work should I read, and where".
 *
 * THE SHAPE. A rail on the left asks the three questions a reader comes with —
 * what about (Subject), where they already are (Where) and which language they
 * read (Language) — and drives ONE bordered list of PersonRow rows. The list's
 * header row is the only thing that sticks: the current subject and its count,
 * search, Kind, and A–Z or Faces. "Start here", the subject the page opens on,
 * is each subject's few suggested starting points, so the first screen is
 * people with names, each with the editor's reason; everyone follows, A–Z.
 * A chosen subject shows its suggested starting points first, then everyone
 * in it A–Z under sticky letters. On a phone the rail is one sticky bar: a
 * Subject select, Filters (the shared drawer, with Where and Language) and
 * the count; a row opens as the shared bottom sheet.
 *
 * ONE NUMBER PER SUBJECT. A subject's count is everyone whose topics include
 * it, the same number in the rail, the list header, Start here's "All N" and
 * the Subject select. The directory no longer files anyone under one "main"
 * topic, which is how one topic used to print 588, 322 and "172 of 322".
 *
 * WHAT THIS PAGE MAY NOT DO. It may not rank people and it may not tell a
 * reader that someone is good. Rows state who someone is and what they
 * publish, and link the pages that show it; `scripts/validate-people.mjs`
 * enforces that in the data. Every row is the same size, and the one order is
 * A–Z. Starting points and Featured people are chosen by editors, each with
 * the reason printed where the role would be.
 *
 * SERVER RENDER IS COMPLETE. Filters seed from the URL in an effect AFTER
 * mount, never in initial state, so the server sends Start here and every
 * person A–Z, each with name, role, what they publish, every public link and
 * a link to their section of /people/evidence/ (plugins/people-evidence.js).
 * Without JavaScript the rail's subjects are anchors into those sections.
 *
 * WHAT IS DEFERRED. The page imports the directory WITHOUT evidence. A text
 * query fetches its exact source-word projection; an opened row fetches one
 * small stable-ID body bucket and renders its record, topics, tools and
 * Similar only while open, so `relatedPeople` runs for one person, not 1,122.
 */
import {useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import Layout from '@theme/Layout';
import FilterDrawer from '@site/src/components/FilterDrawer';
import Icon from '@site/src/components/Icon';
import PageHeader from '@site/src/components/PageHeader';
import PersonRow, {PlatformGlyph, type PersonTool, type PersonWork} from '@site/src/components/PersonRow';
import {useMobileMapSheet, isPhoneCard} from '@site/src/components/MobileMapSheet';
import {formatDay} from '@site/plugins/lib/window-dates';
// data/people.json minus every `evidence` array, emitted by
// plugins/people-evidence.js. The bodies arrive from the deferred chunks.
import rawPeople from '@generated/people-evidence/default/people-slim.json';
import evidenceLoaders from '@generated/people-evidence/default/people-evidence-loaders.js';
import {peopleEvidenceBucket} from '../../plugins/lib/people-evidence-buckets.js';
import {decodeLandscapeSearchIndex as decodeSearchWords, type LandscapeSearchIndex as SearchWordIndex} from '../lib/landscapeSearchTokens';
// {personId: [{id, name, href}]} — each person's `works`, resolved to catalogue
// rows by plugins/materials-index.js.
import rawWorks from '@generated/materials-index/default/people-works.json';
// {personId: [{id, name, href}]} — each person's `covers`, the tools their
// recorded work is about, resolved by plugins/lib/relationships.js.
import rawCovers from '@generated/materials-index/default/people-covers.json';
// {people: {oldId: liveId}} from data/retired-ids.json, for the hash handler.
import retiredAliases from '@generated/materials-index/default/retired-aliases.json';
// Derived at build time by scripts/generate-people-topics.mjs.
import topicLearningCounts from '@site/src/data/topicLearningCounts.json';
// {languageKey: count} of learning-map entries (plugins/materials-index.js),
// so the line to /learning?language=<key> promises the number that page shows.
import languageLearningCounts from '@generated/materials-index/default/learning-language-counts.json';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
import {TOPIC_LABELS, compareNamesForRender} from '@site/src/lib/landscapeFilter';
import {
  DEFAULT_AXIS,
  EMPTY_QUERY,
  NON_ENGLISH,
  OTHER_LETTER,
  PERSON_TYPE_LABELS,
  PERSON_TYPE_ORDER,
  PLATFORM_LABELS,
  PLATFORM_ORDER,
  PURPOSE_LABELS,
  REGION_LABELS,
  SMALLER,
  STARTER_LANES,
  SUBJECT_EVERYONE,
  SUBJECT_FEATURED,
  SUBJECT_NEVER_CODED,
  TOPIC_ZONES,
  directorySummary,
  isNeverCoded,
  languageGroupKey,
  letterGroups,
  peopleSearchFromState,
  peopleStateFromSearch,
  platformFacet,
  relatedPeople,
  searchSnippet,
  selectPeople,
  startSamples,
  type PeopleQuery,
  type Person,
} from '@site/src/lib/peopleFilter';
import {typedBeforeHydration} from '@site/src/lib/searchParams';
import styles from './people.module.css';

const LANGUAGE_LABELS = rawLanguageLabels as Record<string, string>;
const ENDONYMS = languageEndonyms as Record<string, string>;
const LEARNING_BY_LANGUAGE = languageLearningCounts as Record<string, number>;
const TOPIC_LEARNING = topicLearningCounts as Record<string, number>;
const ALL_PEOPLE = (rawPeople as {people: Person[]}).people;
const PEOPLE_BY_ID: ReadonlyMap<string, Person> = new Map(ALL_PEOPLE.map((person) => [person.id, person]));
// The newest per-person check date, derived by plugins/people-evidence.js.
const CHECKED = (rawPeople as {checked?: string}).checked ?? '';
type Work = PersonWork & {own?: boolean};
const WORKS = rawWorks as Record<string, Work[]>;
/** A work the row shows: anything but the person's own channel, which the
 * follow link already is — unless the site recommends it, and a
 * recommendation is never hidden (Julia Evans' blog is a learning pick). */
const shownWork = (row: Work): boolean => !row.own || Boolean(row.pick);
/** Everyone whose open row shows "On this site": the people "Made something
 * we list" keeps, so the filter and the row never disagree. */
const MADE = new Set(
  Object.entries(WORKS)
    .filter(([, rows]) => rows.some(shownWork))
    .map(([id]) => id),
);
const SHOWN_WORKS: Record<string, PersonWork[]> = Object.fromEntries(
  Object.entries(WORKS).map(([id, rows]) => [id, rows.filter(shownWork)] as const),
);
const COVERS = rawCovers as Record<string, PersonTool[]>;
/** Every tool somebody covers, by id: the name and guide a ?tool= view prints. */
const TOOLS: ReadonlyMap<string, PersonTool> = new Map(
  Object.values(COVERS).flat().map((tool) => [tool.id, tool]),
);
const PERSON_ALIASES = (retiredAliases as {people?: Record<string, string>}).people ?? {};
const NO_SOURCE_TEXT: Readonly<Record<string, string>> = Object.freeze({});
/** The 18 topics, in Explore's zone order. */
const TOPICS: readonly string[] = TOPIC_ZONES.flatMap((zone) => zone.topics);
/** How many languages the rail names before "All languages". */
const LANGUAGE_RAIL = 8;

/** "1,050", never "1050": every count this page prints. */
const n = (value: number): string => value.toLocaleString('en-US');
const peopleWord = (count: number): string => `${n(count)} ${count === 1 ? 'person' : 'people'}`;

/** A language by its own name ("日本語"), and the English one beside it. */
function languageName(code: string): {own: string; english: string} {
  const english = LANGUAGE_LABELS[code] ?? code;
  return {own: ENDONYMS[code] ?? english, english};
}

/** The static appendix plugins/people-evidence.js writes at postBuild: a plain
 * file, not a route, so a plain href and not a <Link>. */
function evidenceHref(base: string, id: string): string {
  return `${base}/people/evidence/#${id}`;
}

/* --------------------------------------------------------------- subjects */

/**
 * What the list is about, from the address. `start` holds the subjects that
 * are not one of the 18 topics: everyone, the Featured people, "Never coded".
 * A topic is `?topic=`, the parameter every other page already links with.
 */
type Subject =
  | {kind: 'start'}
  | {kind: 'everyone'}
  | {kind: 'never'}
  | {kind: 'picks'}
  | {kind: 'topic'; topic: string};

/** Filters other than the subject: any of these turns Start here into everyone. */
const FILTER_KEYS: Array<keyof PeopleQuery> = [
  'search', 'platform', 'language', 'personType', 'region', 'reach', 'made', 'tool', 'purpose',
];
const hasFilters = (query: PeopleQuery): boolean => FILTER_KEYS.some((key) => Boolean(query[key]));

function subjectOf(query: PeopleQuery): Subject {
  if (query.topic) return {kind: 'topic', topic: query.topic};
  if (query.start === SUBJECT_NEVER_CODED) return {kind: 'never'};
  if (query.start === SUBJECT_FEATURED) return {kind: 'picks'};
  if (query.start === SUBJECT_EVERYONE || hasFilters(query)) return {kind: 'everyone'};
  return {kind: 'start'};
}

const subjectKey = (subject: Subject): string =>
  subject.kind === 'topic' ? subject.topic : subject.kind;

function subjectLabel(subject: Subject): string {
  switch (subject.kind) {
    case 'start':
      return 'Start here';
    case 'everyone':
      return 'Everyone';
    case 'never':
      return 'Never coded';
    case 'picks':
      return 'Featured';
    default:
      return TOPIC_LABELS[subject.topic] ?? subject.topic;
  }
}

/** The query that opens a subject, keeping the reader's other filters. */
function querySubject(query: PeopleQuery, key: string): PeopleQuery {
  if (key === 'start') return {...EMPTY_QUERY};
  if (key === 'everyone') return {...query, topic: '', start: SUBJECT_EVERYONE};
  if (key === 'never') return {...query, topic: '', start: SUBJECT_NEVER_CODED};
  if (key === 'picks') return {...query, topic: '', start: SUBJECT_FEATURED};
  return {...query, topic: key, start: ''};
}

/** Where a subject's rail item points without JavaScript: its section of
 * Start here, or the list A–Z. */
const subjectAnchor = (key: string): string =>
  key === 'everyone' ? '#people-everyone' : key === 'start' ? '#people-list' : `#subject-${key}`;

/** Every language key someone here publishes in. */
const LANGUAGE_KEYS: ReadonlySet<string> = new Set(
  ALL_PEOPLE.flatMap((person) => (person.languages ?? ['en']).map(languageGroupKey)),
);
const REACH_VALUES: ReadonlySet<string> = new Set([SMALLER, '1m+', '100k+', '10k+', 'under-10k', 'unknown']);
/** What each enumerated parameter may hold. A value the page does not know (a
 * typo, a renamed topic) is dropped, so the page opens as if it were absent
 * rather than as an empty list with nothing to choose. */
const KNOWN_VALUES: Partial<Record<keyof PeopleQuery, (value: string) => boolean>> = {
  topic: (value) => Object.hasOwn(TOPIC_LABELS, value),
  platform: (value) => Object.hasOwn(PLATFORM_LABELS, value),
  personType: (value) => Object.hasOwn(PERSON_TYPE_LABELS, value),
  region: (value) => Object.hasOwn(REGION_LABELS, value),
  purpose: (value) => Object.hasOwn(PURPOSE_LABELS, value),
  tool: (value) => TOOLS.has(value),
  language: (value) => value === NON_ENGLISH || LANGUAGE_KEYS.has(languageGroupKey(value)),
  reach: (value) => REACH_VALUES.has(value),
  made: (value) => value === '1',
};

/**
 * A copied link, read as the subject it now is. A newcomer lane's key in
 * ?start= (the introductions' tabs until 2026-11-11) opens that lane's topic,
 * or for the maintainers' lane the Kind filter; a topic's own key in ?start=
 * opens the topic; anything else unknown is dropped, as is any value an
 * enumerated parameter cannot hold (KNOWN_VALUES).
 */
function normaliseArrival(arriving: PeopleQuery): PeopleQuery {
  const query = {...arriving};
  for (const [field, known] of Object.entries(KNOWN_VALUES) as Array<[keyof PeopleQuery, (value: string) => boolean]>) {
    if (query[field] && !known(query[field])) query[field] = '';
  }
  const start = query.start;
  if (!start || [SUBJECT_EVERYONE, SUBJECT_FEATURED, SUBJECT_NEVER_CODED].includes(start)) return query;
  const lane = STARTER_LANES.find((candidate) => candidate.key === start);
  if (lane) {
    const home = lane.homeQuery as Partial<PeopleQuery>;
    if (home.topic) return {...query, start: '', topic: query.topic || home.topic};
    return {...query, start: SUBJECT_EVERYONE, personType: query.personType || home.personType || ''};
  }
  if (TOPIC_LABELS[start]) return {...query, start: '', topic: query.topic || start};
  return {...query, start: ''};
}

/** The newcomer lane whose starting points lead a view: the topic's lane, the
 * "Never coded" lane, or the maintainers' lane while Kind is Maintainers. */
function laneFor(subject: Subject, query: PeopleQuery): string | null {
  if (subject.kind === 'never') return 'new-to-programming';
  for (const lane of STARTER_LANES) {
    const home = lane.homeQuery as Partial<PeopleQuery>;
    if (subject.kind === 'topic' && home.topic === subject.topic) return lane.key;
    if (subject.kind === 'everyone' && home.personType && home.personType === query.personType) return lane.key;
  }
  return null;
}

/** The pool a subject draws from, before its own narrowing. */
function inSubject(subject: Subject): (person: Person) => boolean {
  if (subject.kind === 'never') return isNeverCoded;
  if (subject.kind === 'picks') return (person) => Boolean(person.landmark);
  return () => true;
}

/** Everyone a query keeps, with its subject applied. `start` is the subject,
 * never selectPeople's lane filter. */
function selectFor(query: PeopleQuery, sourceText: Readonly<Record<string, string>>): Person[] {
  const subject = subjectOf(query);
  return selectPeople(ALL_PEOPLE, {...query, start: ''}, TOPIC_LABELS, MADE, sourceText).filter(inSubject(subject));
}

/** How many each value of one field keeps, with everything else in the query
 * (subject included) applied. Counted, never typed. */
function countBy(
  query: PeopleQuery,
  field: keyof PeopleQuery,
  valuesOf: (person: Person) => readonly string[],
  sourceText: Readonly<Record<string, string>>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const person of selectFor({...query, [field]: ''}, sourceText)) {
    for (const value of new Set(valuesOf(person))) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

const languageValues = (person: Person): string[] => {
  const keys = (person.languages ?? ['en']).map(languageGroupKey);
  return keys.some((key) => key !== 'en') ? [...keys, NON_ENGLISH] : keys;
};

/** "For working engineers: …" — a Featured person's reason, with its reader. */
const featuredReason = (person: Person): string | undefined =>
  person.recommendedFor ? `For ${person.recommendedFor}: ${person.landmark}` : person.landmark;

/* ------------------------------------------------------------- Start here */

type StartBlock = {
  /** The subject it opens: a topic key, `never`, `picks` or `kind-<type>`. */
  key: string;
  label: string;
  /** Who the block is for, where its name is not a topic. */
  note?: string;
  people: Person[];
  reasonOf: (person: Person) => string | undefined;
  total: number;
  /** The address of "All N": the subject, as the rail would open it. */
  query: PeopleQuery;
};

/** Start here's blocks, in the lanes' order: "Never coded" first (it is the
 * Programming foundations lane's starting points, named for their reader),
 * each topic lane, the maintainers, then the Featured people. */
function startBlocks(): StartBlock[] {
  const totalOf = (query: PeopleQuery): number => selectFor(query, NO_SOURCE_TEXT).length;
  const startsOf = (key: string) => ALL_PEOPLE.filter((person) => person.startFor?.includes(key));
  const why = (person: Person) => person.startWhy;
  const blocks: StartBlock[] = [];
  const never = querySubject(EMPTY_QUERY, 'never');
  blocks.push({
    key: 'never',
    label: 'Never coded',
    note: 'For someone who has never written code',
    people: startsOf('new-to-programming'),
    reasonOf: why,
    total: totalOf(never),
    query: never,
  });
  for (const lane of STARTER_LANES) {
    if (lane.key === 'new-to-programming') continue;
    const home = lane.homeQuery as Partial<PeopleQuery>;
    const query = home.topic
      ? querySubject(EMPTY_QUERY, home.topic)
      : {...EMPTY_QUERY, start: SUBJECT_EVERYONE, personType: home.personType ?? ''};
    blocks.push({
      key: home.topic ?? `kind-${home.personType}`,
      label: lane.label,
      people: startsOf(lane.key),
      reasonOf: why,
      total: totalOf(query),
      query,
    });
  }
  const picks = querySubject(EMPTY_QUERY, 'picks');
  blocks.push({
    key: 'picks',
    label: 'Featured',
    note: 'Each recommended for a particular reader',
    people: ALL_PEOPLE.filter((person) => person.landmark),
    reasonOf: featuredReason,
    total: totalOf(picks),
    query: picks,
  });
  return blocks.filter((block) => block.people.length > 0);
}
const START_BLOCKS = startBlocks();
const START_SAMPLES = startSamples(START_BLOCKS, CHECKED);
/** The topics no lane starts: Start here lists them as an index. */
const START_TOPICS = new Set(START_BLOCKS.map((block) => block.key));

const rowSelector = (key: string) => `details[data-row-key="${CSS.escape(key)}"]`;

/**
 * Runs while the server HTML is parsed, before the first paint. When the
 * address chooses a view, the server's Start here is about to be replaced by
 * it on hydration: the list and the numbers wait, hidden but in place, so
 * nothing on screen jumps (measured cumulative layout shift 0.41 on
 * ?platform=youtube&language=es before this). A #person- address waits the
 * same way until that row is open with its sources (0.134 before: the row
 * opened in place after the browser had jumped to it closed). The page
 * removes the mark once the chosen view has drawn. Only a running script sets the mark, so a
 * reader without JavaScript never waits; a script that fails to load or
 * throws lifts it at once (a missing picture does not), and people.module.css lifts it after 20 seconds
 * whatever happens. (A 3-second fallback showed Start here and then jumped
 * on a slow processor, where hydration takes longer: CLS 0.45 at 4x CPU.)
 */
const ARRIVAL_SCRIPT = `try{if(/[?&](?:${['start', 'purpose', 'type', 'reach', 'platform', 'topic', 'language', 'region', 'made', 'tool', 'q'].join('|')})=[^&]/.test(location.search)||location.hash.indexOf('#person-')===0){var d=document.documentElement;d.setAttribute('data-people-arriving','');addEventListener('error',function(e){var t=e.target;if(t===window||t&&t.tagName==='SCRIPT')d.removeAttribute('data-people-arriving')},true)}}catch(e){}`;

/** How long an arriving #person- row waits, once open, for its sources
 * before the list shows without them: long enough for a working connection
 * to bring one bucket, short enough that a stalled one does not hide the
 * page. */
const ARRIVAL_SOURCES_WAIT_MS = 1500;

/** A rail label that may wrap, wrapping between words: "post-training"
 * keeps its hyphen on one line. */
const unbroken = (label: string): string => label.replace(/-/g, '\u2011');

/** The keyboard's place at the top of the list: its title, or under 997px,
 * where the bar says the subject and the title is not drawn, its search. */
function focusList(): void {
  const title = document.getElementById('people-list-title');
  if (title && title.getClientRects().length > 0) title.focus({preventScroll: true});
  else document.getElementById('people-search')?.focus({preventScroll: true});
}

/* ------------------------------------------------------------------ page */

export default function PeoplePage(): React.ReactElement {
  // Every #person-<id>, registered ONCE over the whole directory: rows on the
  // Landscape, /learning and the shelf pages link "By <name>" here.
  const brokenLinks = useBrokenLinks();
  for (const person of ALL_PEOPLE) brokenLinks.collectAnchor(`person-${person.id}`);
  const [query, setQuery] = useState<PeopleQuery>(EMPTY_QUERY);
  const queryRef = useRef(query);
  queryRef.current = query;
  // One row open at a time, by its row key: a person shown twice (a starting
  // point, then under their letter) is two rows.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openId = openKey === null ? null : openKey.slice(openKey.lastIndexOf(':') + 1);
  const [view, setView] = useState<'az' | 'faces'>('az');
  const base = useBaseUrl('/').replace(/\/$/, '');

  // Opening a row needs only its stable ID bucket of sources.
  const activeEvidenceBucket = openId === null ? null : peopleEvidenceBucket(openId);
  const evidenceReady = Boolean(openId && PEOPLE_BY_ID.get(openId)?.evidence);
  const [evidenceLoad, setEvidenceLoad] = useState<{bucket: number; status: 'loading' | 'ready' | 'error'} | null>(null);
  const [evidenceAttempt, setEvidenceAttempt] = useState(0);
  const retryEvidence = useCallback((event?: React.MouseEvent<HTMLButtonElement>) => {
    // A keyboard retry unmounts the button it pressed: keep focus on the
    // record it is reloading ("On the record", which is focusable for this).
    if (event?.detail === 0) {
      event.currentTarget.closest<HTMLElement>('[data-person-record]')?.focus({preventScroll: true});
    }
    setEvidenceAttempt((attempt) => attempt + 1);
  }, []);
  useEffect(() => {
    if (activeEvidenceBucket === null || evidenceReady) return undefined;
    let cancelled = false;
    const bucket = activeEvidenceBucket;
    setEvidenceLoad({bucket, status: 'loading'});
    evidenceLoaders[bucket]()
      .then((loaded) => {
        if (cancelled) return;
        const byId = ((loaded as {default?: unknown}).default ?? loaded) as Record<
          string, NonNullable<Person['evidence']>
        >;
        for (const person of ALL_PEOPLE) {
          if (peopleEvidenceBucket(person.id) !== bucket) continue;
          if (!Array.isArray(byId[person.id])) throw new Error(`Missing sources for ${person.id}`);
        }
        // Records are build-time constants. Only the open row receives the
        // readiness flag that makes its memoized body redraw after this merge.
        for (const person of ALL_PEOPLE) {
          if (byId[person.id]) person.evidence = byId[person.id];
        }
        setEvidenceLoad({bucket, status: 'ready'});
      })
      .catch(() => {
        if (!cancelled) setEvidenceLoad({bucket, status: 'error'});
      });
    return () => {cancelled = true;};
  }, [activeEvidenceBucket, evidenceReady, evidenceAttempt]);
  const evidenceFailed = !evidenceReady && evidenceLoad?.bucket === activeEvidenceBucket && evidenceLoad.status === 'error';

  // Text search reads a separate, complete source-word projection, loaded on
  // the first query. Never cached card bodies: results must not depend on
  // which rows the reader happened to open.
  const [sourceSearchText, setSourceSearchText] = useState<Readonly<Record<string, string>> | null>(null);
  const [sourceSearchWanted, setSourceSearchWanted] = useState(false);
  const [sourceSearchState, setSourceSearchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [sourceSearchAttempt, setSourceSearchAttempt] = useState(0);
  const retrySourceSearch = useCallback((event?: React.MouseEvent<HTMLButtonElement>) => {
    if (event?.detail === 0) document.getElementById('people-search')?.focus({preventScroll: true});
    setSourceSearchAttempt((attempt) => attempt + 1);
  }, []);
  useEffect(() => {
    if (query.search.trim() !== '') setSourceSearchWanted(true);
  }, [query.search]);
  useEffect(() => {
    if (!sourceSearchWanted || sourceSearchText !== null) return undefined;
    let cancelled = false;
    setSourceSearchState('loading');
    import(
      /* webpackChunkName: "people-search-words" */ '@generated/people-evidence/default/people-search-words.json'
    )
      .then((loaded) => {
        if (cancelled) return;
        const index = ((loaded as {default?: unknown}).default ?? loaded) as SearchWordIndex;
        const decoded = decodeSearchWords(index);
        if (ALL_PEOPLE.some((person) => !Object.hasOwn(decoded, person.id))) {
          throw new Error('Incomplete People source search');
        }
        setSourceSearchText(Object.fromEntries(Object.entries(decoded).map(([id, words]) => [id, words.join(' ')])));
        setSourceSearchState('ready');
      })
      .catch(() => {
        if (!cancelled) setSourceSearchState('error');
      });
    return () => {cancelled = true;};
  }, [sourceSearchWanted, sourceSearchText, sourceSearchAttempt]);
  const sourceSearchFailed = sourceSearchState === 'error';
  const searching = query.search.trim() !== '';
  const evidenceSearchPending = searching && sourceSearchText === null && !sourceSearchFailed;
  const searchSourceText = sourceSearchText ?? NO_SOURCE_TEXT;

  const writeUrl = useCallback((next: PeopleQuery, mode: 'push' | 'replace') => {
    const search = peopleSearchFromState(next, DEFAULT_AXIS);
    window.history[`${mode}State`](window.history.state, '', `${window.location.pathname}${search}${mode === 'replace' ? window.location.hash : ''}`);
  }, []);

  // Seed from the URL only after mount: in initial state it would make the
  // server render a filtered page and hide most people from anyone without
  // JavaScript, and from crawlers.
  // True once the address has been read: the arrival mark (ARRIVAL_SCRIPT)
  // comes off when the view it chose has drawn.
  const [seeded, setSeeded] = useState(false);
  useEffect(() => {
    const applyLocation = (arriving: boolean) => {
      const parsed = peopleStateFromSearch(window.location.search);
      let next = normaliseArrival(parsed.query);
      // Text typed before the page hydrated is a search the reader asked for.
      const typed = arriving && !next.search ? typedBeforeHydration('people-search') : '';
      if (typed.trim()) next = {...next, search: typed};
      // Write back what was read: an old lane key or ?by= becomes the
      // address of the view it now is.
      if (arriving && peopleSearchFromState(next, DEFAULT_AXIS) !== window.location.search) {
        writeUrl(next, 'replace');
      }
      // Now, not at the next render: a #person- arrival in the same commit
      // reads the subject it arrives in.
      queryRef.current = next;
      setQuery(next);
      setSeeded(true);
    };
    applyLocation(true);
    const onPopState = () => applyLocation(false);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [writeUrl]);

  const update = useCallback((patch: Partial<PeopleQuery>, mode: 'push' | 'replace' = 'push') => {
    const next = {...queryRef.current, ...patch};
    setQuery(next);
    writeUrl(next, mode);
  }, [writeUrl]);
  const replaceQuery = useCallback((next: PeopleQuery) => {
    setQuery(next);
    writeUrl(next, 'push');
  }, [writeUrl]);

  /* The list follows a deferred copy, as on /landscape: the box shows each
     letter at once, the rows catch up a frame later. */
  const subject = subjectOf(query);
  const selectedNow = useMemo(() => selectFor(query, searchSourceText), [query, searchSourceText]);
  const visible = useDeferredValue(selectedNow);
  const deferredQuery = useDeferredValue(query);
  const shownSubject = subjectOf(deferredQuery);
  const summary = useMemo(() => directorySummary(ALL_PEOPLE), []);
  // A #person- arrival also waits for its row: open, with its sources
  // (or their failure). applyHash clears this when the id leads nowhere.
  const [arrivingRow, setArrivingRow] = useState(false);
  useEffect(() => {
    if (!window.location.hash.startsWith('#person-')) return undefined;
    setArrivingRow(true);
    const clear = () => setArrivingRow(false);
    window.addEventListener('hashchange', clear);
    return () => window.removeEventListener('hashchange', clear);
  }, []);
  const rowDrawn = openKey !== null && (evidenceReady || evidenceFailed);
  useEffect(() => {
    if (arrivingRow && rowDrawn) setArrivingRow(false);
  }, [arrivingRow, rowDrawn]);
  // ...but a stalled network does not hide the page. Once the row is open,
  // its sources get ARRIVAL_SOURCES_WAIT_MS; then the list shows with them
  // still loading, and they fill in when they come. Until 2026-11-12 only
  // people.module.css's 20-second fallback ended this wait, so a request
  // that never answered kept the whole list hidden that long
  // (people-source-cancellation.spec.ts). The timer starts when the row is
  // open, not at mount, so a slow processor still opens the row unseen.
  const rowOpen = openKey !== null;
  useEffect(() => {
    if (!arrivingRow || !rowOpen) return undefined;
    const timer = window.setTimeout(() => setArrivingRow(false), ARRIVAL_SOURCES_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [arrivingRow, rowOpen]);
  // A row revealed while the list waited hidden takes focus once it shows
  // (nothing hidden can hold focus).
  const focusAfterArrivalRef = useRef<string | null>(null);
  useEffect(() => {
    if (!seeded || visible !== selectedNow || arrivingRow) return;
    document.documentElement.removeAttribute('data-people-arriving');
    const id = focusAfterArrivalRef.current;
    focusAfterArrivalRef.current = null;
    if (id) document.querySelector<HTMLElement>(`#${CSS.escape(`person-${id}`)} > summary`)?.focus({preventScroll: true});
  }, [seeded, visible, selectedNow, arrivingRow]);
  useEffect(() => () => document.documentElement.removeAttribute('data-people-arriving'), []);

  // What a sticky letter and a jumped-to row clear: the list's header on a
  // wide screen, the bar on a narrow one, as tall as they really are (200%
  // text, a wrapped header), not as the stylesheet guesses.
  //
  // Written only when it differs from what <main> already has: a custom
  // property there restyles every row under it, and writing it on every
  // arrival cost about 250ms of hydration (measured 2026-11-12). The
  // stylesheet's values are the real heights at the default text size, so a
  // usual visit writes nothing. The observer calls back after layout, so
  // the reads below force none.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const main = mainRef.current;
    const head = main?.querySelector<HTMLElement>('[data-people-list-head]');
    const bar = main?.querySelector<HTMLElement>('[data-people-filter-bar]');
    if (!main || !head || !bar || typeof ResizeObserver === 'undefined') return undefined;
    const narrow = window.matchMedia('(max-width: 996px)');
    const measure = () => {
      // Under 997px the bar is what sticks; the header scrolls away.
      const name = narrow.matches ? '--people-bar' : '--people-head';
      const height = Math.round((narrow.matches ? bar : head).getBoundingClientRect().height);
      // A header that would hold more than a fifth of the window (200% text
      // wraps it to four rows) scrolls with the list instead of sticking.
      const unstuck = !narrow.matches && height > window.innerHeight / 5;
      const value = `${unstuck ? 0 : height}px`;
      if (getComputedStyle(main).getPropertyValue(name).trim() !== value) main.style.setProperty(name, value);
      head.toggleAttribute('data-unstuck', unstuck);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(head);
    observer.observe(bar);
    narrow.addEventListener('change', measure);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      narrow.removeEventListener('change', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const dq = deferredQuery;
  const rail = useMemo(() => {
    const everyone = selectFor({...dq, topic: '', start: SUBJECT_EVERYONE}, searchSourceText);
    return {
      topics: countBy({...dq, start: ''}, 'topic', (person) => person.topics, searchSourceText),
      everyone: everyone.length,
      never: everyone.filter(isNeverCoded).length,
      picks: everyone.filter((person) => person.landmark).length,
      platforms: countBy(dq, 'platform', (person) => Object.keys(person.links).map(platformFacet), searchSourceText),
      languages: countBy(dq, 'language', languageValues, searchSourceText),
      kinds: countBy(dq, 'personType', (person) => [person.personType], searchSourceText),
      regions: countBy(dq, 'region', (person) => (person.region ? [person.region] : []), searchSourceText),
      made: countBy(dq, 'made', (person) => (MADE.has(person.id) ? ['1'] : []), searchSourceText).get('1') ?? 0,
      smaller: countBy(dq, 'reach', (person) => [person.reach ?? 'unknown'], searchSourceText).get('under-10k') ?? 0,
    };
  }, [dq, searchSourceText]);

  // The eight languages most people here publish in, by the whole
  // directory's numbers so the rail does not reorder under a filter; the
  // rest, by their English names, under "All languages".
  const languageRail = useMemo(() => {
    const totals = new Map<string, number>();
    for (const person of ALL_PEOPLE) {
      for (const key of new Set((person.languages ?? ['en']).map(languageGroupKey))) totals.set(key, (totals.get(key) ?? 0) + 1);
    }
    const ordered = [...totals.entries()].sort((a, b) => b[1] - a[1] || compareNamesForRender(a[0], b[0])).map(([key]) => key);
    const rest = ordered.slice(LANGUAGE_RAIL).sort((a, b) => compareNamesForRender(languageName(a).english, languageName(b).english));
    return {top: ordered.slice(0, LANGUAGE_RAIL), rest};
  }, []);

  const activeFilters = useMemo(() => {
    const out: Array<{key: keyof PeopleQuery; label: string}> = [];
    if (query.search) out.push({key: 'search', label: `“${query.search}”`});
    if (query.purpose) out.push({key: 'purpose', label: PURPOSE_LABELS[query.purpose] ?? query.purpose});
    if (query.personType) out.push({key: 'personType', label: PERSON_TYPE_LABELS[query.personType] ?? query.personType});
    if (query.platform) out.push({key: 'platform', label: PLATFORM_LABELS[query.platform] ?? query.platform});
    if (query.language) {
      out.push({
        key: 'language',
        label: query.language === NON_ENGLISH ? 'Not only English' : languageName(languageGroupKey(query.language)).own,
      });
    }
    if (query.region) out.push({key: 'region', label: REGION_LABELS[query.region] ?? query.region});
    if (query.reach) {
      out.push({
        key: 'reach',
        label: query.reach === SMALLER ? 'Smaller or unmeasured audience' : query.reach === 'under-10k' ? 'Smaller audiences (under 10k)' : query.reach,
      });
    }
    if (query.made) out.push({key: 'made', label: 'Made something we list'});
    if (query.tool) out.push({key: 'tool', label: `Covers ${TOOLS.get(query.tool)?.name ?? query.tool}`});
    return out;
  }, [query]);
  const drawerCount = activeFilters.filter((item) => !['search', 'tool', 'purpose'].includes(item.key)).length;

  /* ------------------------------------------------------------ opening */

  // Pressing a row keeps it where it was under the pointer: closing another
  // row above it would otherwise pull it up the screen.
  const anchorRef = useRef<{key: string; top: number} | null>(null);
  const onToggle = useCallback((rowKey: string) => {
    const summaryNode = document.querySelector(`${rowSelector(rowKey)} > summary`);
    anchorRef.current = summaryNode ? {key: rowKey, top: summaryNode.getBoundingClientRect().top} : null;
    setOpenKey((current) => (current === rowKey ? null : rowKey));
  }, []);
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!anchor || isPhoneCard()) return;
    const summaryNode = document.querySelector(`${rowSelector(anchor.key)} > summary`);
    if (!summaryNode) return;
    const shift = summaryNode.getBoundingClientRect().top - anchor.top;
    if (Math.abs(shift) > 1) window.scrollBy(0, shift);
    // And as much of the opened body as the window holds, without moving
    // the row's own line under the sticky header.
    if (openKey === anchor.key) {
      const row = summaryNode.parentElement as HTMLElement;
      const rect = row.getBoundingClientRect();
      const clearance = parseFloat(getComputedStyle(row).scrollMarginTop) || 0;
      const overflow = rect.bottom - window.innerHeight + 16;
      if (overflow > 0) window.scrollBy(0, Math.max(0, Math.min(overflow, rect.top - clearance)));
    }
  }, [openKey]);

  const closeRow = useCallback(() => setOpenKey(null), []);
  // A phone opens the same row body as the maps' bottom sheet.
  useMobileMapSheet({openId: openKey, close: closeRow, detailsFor: rowSelector});
  // Escape folds the open row and gives focus back to it (the sheet handles
  // its own Escape on a phone).
  useEffect(() => {
    if (openKey === null) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isPhoneCard()) return;
      const summaryNode = document.querySelector<HTMLElement>(`${rowSelector(openKey)} > summary`);
      setOpenKey(null);
      summaryNode?.focus({preventScroll: true});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openKey]);

  /**
   * Open someone's row under their letter and bring it into view: a copied
   * #person-<id>, a Similar link, the evidence page's way back. When the
   * current subject or a filter leaves them out, the list becomes everyone.
   */
  const frameRef = useRef<number | undefined>(undefined);
  const revealRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = revealRef.current;
    if (id === null || openKey !== id) return;
    revealRef.current = null;
    const target = document.getElementById(`person-${id}`);
    target?.scrollIntoView({block: 'start'});
    if (document.documentElement.hasAttribute('data-people-arriving')) focusAfterArrivalRef.current = id;
    else target?.querySelector<HTMLElement>(':scope > summary')?.focus({preventScroll: true});
  }, [openKey]);
  const revealPerson = useCallback((id: string) => {
    if (!PEOPLE_BY_ID.has(id)) {
      setArrivingRow(false);
      return;
    }
    const current = queryRef.current;
    if (subjectOf(current).kind !== 'start' && !selectFor(current, NO_SOURCE_TEXT).some((person) => person.id === id)) {
      const everyone = {...EMPTY_QUERY, start: SUBJECT_EVERYONE};
      setQuery(everyone);
      writeUrl(everyone, 'replace');
    }
    const reveal = (tries: number) => {
      frameRef.current = window.requestAnimationFrame(() => {
        const target = document.getElementById(`person-${id}`);
        if (!target) {
          if (tries > 0) reveal(tries - 1);
          else setArrivingRow(false);
          return;
        }
        // Open first, scroll once it is open (the layout effect below):
        // scrolled to a closed row that opened a frame later, everything
        // under it moved on screen (CLS 0.135).
        if (target.hasAttribute('open')) {
          target.scrollIntoView({block: 'start'});
          target.querySelector<HTMLElement>(':scope > summary')?.focus({preventScroll: true});
          return;
        }
        revealRef.current = id;
        setOpenKey(id);
      });
    };
    // A list that has just become everyone is drawn a moment later (the
    // deferred list): look for up to about three seconds.
    reveal(180);
  }, [writeUrl]);
  useEffect(() => {
    const applyHash = () => {
      const prefix = '#person-';
      if (!window.location.hash.startsWith(prefix)) return;
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(prefix.length));
      } catch {
        setArrivingRow(false);
        return;
      }
      // A retired id forwarded to its successor (data/retired-ids.json); the
      // address is healed so the next copy of it is the live one.
      if (!PEOPLE_BY_ID.has(id) && PERSON_ALIASES[id]) {
        id = PERSON_ALIASES[id];
        window.history.replaceState(window.history.state, '', `${prefix}${id}`);
      }
      revealPerson(id);
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => {
      window.removeEventListener('hashchange', applyHash);
      if (frameRef.current !== undefined) window.cancelAnimationFrame(frameRef.current);
    };
  }, [revealPerson]);
  const onOpenPerson = useCallback((id: string, event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.history.pushState(window.history.state, '', `${window.location.pathname}${window.location.search}#person-${id}`);
    revealPerson(id);
  }, [revealPerson]);

  /** The top of the list, under the navbar, and the keyboard with it when
   * the press came from a key (a click's `detail` is 0 only from a key). */
  const toListTop = (fromKey: boolean) => {
    const list = document.getElementById('people-list');
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView({block: 'start'});
    if (fromKey) requestAnimationFrame(focusList);
  };

  // A row's "Tools covered": everyone who covers that tool, from the top.
  const followTool = useCallback((toolId: string) => {
    setOpenKey(null);
    replaceQuery({...EMPTY_QUERY, start: SUBJECT_EVERYONE, tool: toolId});
    requestAnimationFrame(() => document.getElementById('people-list')?.scrollIntoView({block: 'start'}));
  }, [replaceQuery]);

  /** A subject from the rail, the select or an "All N" link. */
  const chooseSubject = (next: PeopleQuery, fromKey: boolean) => {
    setOpenKey(null);
    replaceQuery(next);
    toListTop(fromKey);
  };
  const clearAll = () =>
    replaceQuery(querySubject(EMPTY_QUERY, subject.kind === 'everyone' ? 'start' : subjectKey(subject)));

  /* ------------------------------------------------------------- the list */

  const lane = laneFor(shownSubject, dq);
  const isStart = shownSubject.kind === 'start';
  const starts = useMemo(
    () => (lane && !isStart ? visible.filter((person) => person.startFor?.includes(lane)) : []),
    [lane, isStart, visible],
  );
  const letters = useMemo(() => letterGroups(visible), [visible]);
  const snippets = useMemo(() => {
    const out = new Map<string, ReturnType<typeof searchSnippet>>();
    if (!dq.search.trim()) return out;
    for (const person of visible) {
      out.set(person.id, searchSnippet(person, dq.search, TOPIC_LABELS, searchSourceText[person.id]));
    }
    return out;
  }, [dq.search, visible, searchSourceText]);
  const languageKey = query.language && query.language !== NON_ENGLISH ? languageGroupKey(query.language) : '';
  const tool = query.tool ? TOOLS.get(query.tool) : undefined;

  const rowProps = (person: Person, rowKey: string, extra: {anchorId?: string; reason?: string; eager?: boolean} = {}) => {
    const open = openKey === rowKey;
    return {
      person,
      base,
      endonyms: ENDONYMS,
      languageLabels: LANGUAGE_LABELS,
      rowKey,
      anchorId: extra.anchorId,
      reason: extra.reason,
      snippet: snippets.get(person.id) ?? null,
      open,
      onToggle,
      eager: extra.eager,
      evidenceHref: evidenceHref(base, person.id),
      ...(open
        ? {
            works: SHOWN_WORKS[person.id],
            covers: COVERS[person.id],
            similar: relatedPeople(person, ALL_PEOPLE),
            topicCounts: TOPIC_LEARNING,
            evidenceReady,
            evidenceFailed,
            retryEvidence,
            onFollowTool: followTool,
            onOpenPerson,
          }
        : {}),
    };
  };

  /** A subject in the rail: a link to its place on the page, which the
   * script turns into choosing it. */
  const railItem = (key: string, label: React.ReactNode, count: number | null) => {
    const current = subjectKey(subject) === key;
    return (
      <li key={key}>
        <a
          className={styles.railItem}
          href={subjectAnchor(key)}
          aria-current={current ? 'true' : undefined}
          data-subject={key}
          onClick={(event) => {
            event.preventDefault();
            chooseSubject(querySubject(queryRef.current, key), event.detail === 0);
          }}>
          <span className={styles.railLabel}>{typeof label === 'string' ? unbroken(label) : label}</span>
          {count === null ? null : <span className={styles.railCount}>{n(count)}</span>}
        </a>
      </li>
    );
  };
  /** A filter in the rail: a toggle, pressed while it narrows the list. */
  const filterItem = (field: 'platform' | 'language', value: string, label: React.ReactNode, count: number, glyph?: React.ReactNode) => {
    const pressed = query[field] === value;
    if (count === 0 && !pressed) return null;
    return (
      <li key={value}>
        <button
          type="button"
          className={styles.railItem}
          aria-pressed={pressed}
          data-filter={`${field}:${value}`}
          onClick={() => update({[field]: pressed ? '' : value} as Partial<PeopleQuery>)}>
          {glyph}
          <span className={styles.railLabel}>{label}</span>
          <span className={styles.railCount}>{n(count)}</span>
        </button>
      </li>
    );
  };
  const languageItem = (key: string, withEnglish: boolean) => {
    const {own, english} = languageName(key);
    return filterItem(
      'language',
      key,
      <>
        <span lang={key}>{own}</span>
        {withEnglish && own !== english ? <span className={styles.railQuiet}> {english}</span> : null}
      </>,
      rail.languages.get(key) ?? 0,
    );
  };

  // The chosen subject's option is its name alone: closed, the select sits
  // beside the bar's count, which is the same number.
  const chosenKey = subjectKey(subject);
  const option = (key: string, label: string, count: number) => ({key, label: key === chosenKey ? label : `${label} (${n(count)})`});
  // Start here is the page without filters (querySubject): while one is on,
  // its name says so. Choosing it under "Español" silently went from 45
  // people to all 1,147 (review 2026-11-19).
  const startLabel = hasFilters(query) ? 'Start here (clears filters)' : 'Start here';
  const subjectOptions: Array<{key: string; label: string}> = [
    {key: 'start', label: startLabel},
    option('everyone', 'Everyone', rail.everyone),
    option('never', 'Never coded', rail.never),
    option('picks', 'Featured', rail.picks),
    ...TOPICS.map((topic) => option(topic, TOPIC_LABELS[topic] ?? topic, rail.topics.get(topic) ?? 0)),
  ];
  const count = shownSubject.kind === 'start' ? ALL_PEOPLE.length : visible.length;

  return (
    <Layout
      title="People to follow"
      description="People who publish about building software with AI: who they are, where to follow them, and the pages that show their work.">
      <main className={styles.main} ref={mainRef}>
        <script dangerouslySetInnerHTML={{__html: ARRIVAL_SCRIPT}} />
        <PageHeader
          className={styles.pageHead}
          title="People to follow"
          lead="Teachers, builders and researchers who publish about building software with AI."
          meta={
            // Starts with the bare total and the noun: validate-build.mjs
            // reads the homepage's People count against it.
            <p className={styles.summary}>
              {n(summary.total)} people on {summary.platforms} platforms, in {summary.languages} languages
              {CHECKED ? (
                <>
                  {' '}· Checked <time dateTime={CHECKED}>{formatDay(CHECKED)}</time>
                </>
              ) : null}
              {' '}· <Link to="/docs/start-here/how-we-verify#how-people-are-chosen">How we choose</Link>
            </p>
          }
        />

        <div className={styles.layout}>
          {/* Past the rail's 40-odd stops, straight to the list. */}
          <a
            className={styles.skip}
            href="#people-list"
            data-skip-to-list=""
            onClick={(event) => {
              event.preventDefault();
              document.getElementById('people-list')?.scrollIntoView({block: 'start'});
              focusList();
            }}>
            Skip to the list ({n(count)})
          </a>
          {/* THE RAIL: Subject, Where, Language. On a phone it is the one
              sticky bar: the Subject select, Filters and the count. */}
          <aside className={styles.rail} data-people-filter-bar="" aria-label="Choose people">
            <div className={styles.railScroll}>
              <nav className={styles.railSubjects} aria-labelledby="people-subject-head" data-rail-subjects="">
                <h2 id="people-subject-head" className={styles.railHead}>Subject</h2>
                <ul className={styles.railList}>
                  {railItem('start', startLabel, null)}
                  {railItem('everyone', 'Everyone', rail.everyone)}
                  {railItem('never', 'Never coded', rail.never)}
                  {railItem('picks', 'Featured', rail.picks)}
                </ul>
                <ul className={`${styles.railList} ${styles.railTopics}`} aria-label="Topics">
                  {TOPICS.map((topic) => railItem(topic, TOPIC_LABELS[topic] ?? topic, rail.topics.get(topic) ?? 0))}
                </ul>
              </nav>

              <FilterDrawer
                id="people-filter-drawer"
                title="Filters"
                narrowQuery="(max-width: 996px)"
                activeCount={drawerCount}
                showLabel={`Show ${peopleWord(selectedNow.length)}`}
                always={
                  <div className={styles.subjectSelect}>
                    <label htmlFor="people-subject" className={styles.srOnly}>Subject</label>
                    <select
                      id="people-subject"
                      value={subjectKey(subject)}
                      onChange={(event) => chooseSubject(querySubject(queryRef.current, event.target.value), false)}>
                      {subjectOptions.map((option) => (
                        <option key={option.key} value={option.key}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                }
                status={<span className={styles.barCount} data-bar-count="" role="status" aria-live="polite" aria-atomic="true">{n(count)}<span className={styles.srOnly}> people</span></span>}>
                <section className={styles.railSection} aria-labelledby="people-where-head" data-rail-filters="">
                  <h2 id="people-where-head" className={styles.railHead}>Where</h2>
                  <ul className={styles.railList}>
                    {PLATFORM_ORDER.map((key) =>
                      filterItem('platform', key, PLATFORM_LABELS[key], rail.platforms.get(key) ?? 0, <PlatformGlyph kind={key} className={styles.railGlyph} />),
                    )}
                  </ul>
                </section>
                <section className={styles.railSection} aria-labelledby="people-language-head" data-rail-filters="">
                  <h2 id="people-language-head" className={styles.railHead}>Language</h2>
                  <ul className={styles.railList}>
                    {languageRail.top.map((key) => languageItem(key, false))}
                  </ul>
                  <details
                    className={styles.railMore}
                    open={languageRail.rest.includes(languageKey) || query.language === NON_ENGLISH || undefined}>
                    <summary>All languages</summary>
                    <ul className={styles.railList}>
                      {filterItem('language', NON_ENGLISH, 'Not only English', rail.languages.get(NON_ENGLISH) ?? 0)}
                      {languageRail.rest.map((key) => languageItem(key, true))}
                    </ul>
                  </details>
                </section>
                {/* Kind, for a phone, where the list's header has room for
                    search alone; the header's own select serves wider screens. */}
                <div className={`${styles.railSection} ${styles.drawerKind}`}>
                  <label htmlFor="people-type-drawer" className={styles.railHead}>Kind of person</label>
                  <select id="people-type-drawer" value={query.personType} onChange={(event) => update({personType: event.target.value})}>
                    <option value="">Any kind</option>
                    {PERSON_TYPE_ORDER.map((key) => (
                      <option key={key} value={key}>
                        {PERSON_TYPE_LABELS[key]} ({n(rail.kinds.get(key) ?? 0)})
                      </option>
                    ))}
                  </select>
                </div>
                <details
                  className={`${styles.railSection} ${styles.railMore}`}
                  open={Boolean(query.region || query.made || query.reach) || undefined}>
                  <summary>Region and more</summary>
                  <div className={styles.railFields}>
                    <label htmlFor="people-region">Region</label>
                    <select id="people-region" value={query.region} onChange={(event) => update({region: event.target.value})}>
                      <option value="">Any region</option>
                      {Object.keys(REGION_LABELS)
                        .filter((key) => (rail.regions.get(key) ?? 0) > 0 || key === query.region)
                        .map((key) => (
                          <option key={key} value={key}>
                            {REGION_LABELS[key]} ({n(rail.regions.get(key) ?? 0)})
                          </option>
                        ))}
                    </select>
                    <label className={styles.check} htmlFor="people-made">
                      <input
                        id="people-made"
                        type="checkbox"
                        checked={query.made === '1'}
                        onChange={(event) => update({made: event.target.checked ? '1' : ''})}
                      />
                      Made something we list ({n(rail.made)})
                    </label>
                    <label className={styles.check} htmlFor="people-smaller">
                      <input
                        id="people-smaller"
                        type="checkbox"
                        checked={query.reach === 'under-10k'}
                        onChange={(event) => update({reach: event.target.checked ? 'under-10k' : ''})}
                      />
                      Smaller audiences, under 10k ({n(rail.smaller)})
                    </label>
                  </div>
                </details>
                {drawerCount > 0 ? (
                  <button
                    type="button"
                    className={`${styles.linkButton} ${styles.railClear}`}
                    onClick={(event) => {
                      // The button unmounts: hand focus to the first control
                      // of the same drawer or rail, never to <body>.
                      const scope = event.currentTarget.closest<HTMLElement>('[role="dialog"], [data-people-filter-bar]');
                      update({platform: '', language: '', personType: '', region: '', made: '', reach: ''});
                      requestAnimationFrame(() => scope?.querySelector<HTMLElement>('#people-filter-drawer button, #people-filter-drawer select')?.focus());
                    }}>
                    Clear filters
                  </button>
                ) : null}
              </FilterDrawer>
              {/* Where and Language are toggles a script runs, and the server
                  list is everyone: without JavaScript they would be dozens
                  of buttons that do nothing, so they are not drawn. One
                  <noscript>, so the rail gets one grid item, not two. */}
              <noscript
                dangerouslySetInnerHTML={{
                  __html: `<style>[data-rail-filters]{display:none}</style><p class="${styles.noscriptNote}">Filters need JavaScript. Without it, each subject opens its place on this page, and everyone is listed A–Z.</p>`,
                }}
              />
            </div>
          </aside>

          {/* THE LIST: one bordered box. Its header row is the one sticky row. */}
          <section className={styles.list} id="people-list" aria-labelledby="people-list-title" data-person-view={isStart ? 'az' : view}>
            <div className={styles.listHead} data-people-list-head="">
              <div className={styles.listName}>
                {/* What the rows below are: the deferred view the list is
                    drawn from, so the name and the rows never disagree. */}
                <h2 id="people-list-title" className={styles.listTitle} tabIndex={-1}>
                  {subjectLabel(shownSubject)}
                </h2>
                <span className={styles.listCount} role="status" aria-live="polite" aria-atomic="true" data-people-count="">
                  {isStart ? `${n(ALL_PEOPLE.length)} people` : peopleWord(visible.length)}
                </span>
              </div>
              <div className={styles.listTools}>
                <div className={styles.search}>
                  <label htmlFor="people-search" className={styles.srOnly}>Search people</label>
                  <input
                    id="people-search"
                    type="search"
                    value={query.search}
                    placeholder="Search people"
                    onChange={(event) => update({search: event.target.value}, 'replace')}
                  />
                </div>
                <div className={styles.kind}>
                  <label htmlFor="people-type" className={styles.srOnly}>Kind of person</label>
                  <select id="people-type" value={query.personType} onChange={(event) => update({personType: event.target.value})}>
                    <option value="">Any kind</option>
                    {PERSON_TYPE_ORDER.map((key) => (
                      <option key={key} value={key}>
                        {PERSON_TYPE_LABELS[key]} ({n(rail.kinds.get(key) ?? 0)})
                      </option>
                    ))}
                  </select>
                </div>
                {/* Faces lays out a subject's A–Z list. Start here is rows of
                    starting points, so there it is shown, unpressed, and
                    says so rather than seeming to do nothing. */}
                <div
                  className={styles.segmented}
                  role="group"
                  aria-label="Show people as"
                  aria-describedby={isStart ? 'people-view-note' : undefined}
                  title={isStart ? 'Choose a subject to see its people as faces' : undefined}
                  data-inactive={isStart ? '' : undefined}>
                  {(['az', 'faces'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={(isStart ? 'az' : view) === key}
                      aria-disabled={isStart || undefined}
                      onClick={() => {
                        if (!isStart) setView(key);
                      }}>
                      {key === 'az' ? 'A–Z' : 'Faces'}
                    </button>
                  ))}
                  {isStart ? <span id="people-view-note" className={styles.srOnly}>Faces shows a subject’s A–Z list; choose a subject first.</span> : null}
                </div>
              </div>
            </div>

            {/* Where the reader is, each step one press from being undone. */}
            {activeFilters.length > 0 ? (
              <div className={styles.trail}>
                <span className={styles.trailLead}>Showing</span>
                {activeFilters.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={styles.trailChip}
                    onClick={() => update({[item.key]: ''} as Partial<PeopleQuery>)}>
                    {item.label}
                    <span className={styles.trailX} aria-hidden="true">×</span>
                    <span className={styles.srOnly}>, remove this filter</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    clearAll();
                    requestAnimationFrame(() => document.getElementById('people-search')?.focus());
                  }}>
                  Clear all
                </button>
                {searching && sourceSearchFailed ? (
                  <span className={styles.trailNote}>
                    Sources did not load; showing profile matches only.{' '}
                    <button type="button" className={styles.linkButton} onClick={retrySourceSearch}>Retry source search</button>
                  </span>
                ) : evidenceSearchPending ? (
                  <span className={styles.trailNote}>Looking in sources…</span>
                ) : null}
              </div>
            ) : null}

            {/* A tool (?tool=): what the list is, from whose records, and the
                tool's own guide. A language or a topic: the same on /learning. */}
            {tool ? (
              <p className={styles.context}>
                {n(selectedNow.length)} {selectedNow.length === 1 ? 'person whose' : 'people whose'} recorded work
                covers <strong>{tool.name}</strong>: tutorials, reviews and builds with it.{' '}
                <Link to={tool.href}>Open the {tool.name} guide</Link>
              </p>
            ) : null}
            {languageKey && (LEARNING_BY_LANGUAGE[languageKey] ?? 0) > 0 ? (
              <p className={styles.context}>
                <Link to={`/learning?language=${encodeURIComponent(languageKey)}`}>
                  Courses, videos and docs in <span lang={languageKey}>{languageName(languageKey).own}</span> on the
                  Learning map ({n(LEARNING_BY_LANGUAGE[languageKey])})
                </Link>
              </p>
            ) : null}
            {shownSubject.kind === 'topic' && TOPIC_LEARNING[shownSubject.topic] ? (
              <p className={styles.context}>
                <Link to={`/learning?topic=${shownSubject.topic}`}>
                  {n(TOPIC_LEARNING[shownSubject.topic])} things to learn from on {TOPIC_LABELS[shownSubject.topic]}, on the Learning map
                </Link>
              </p>
            ) : null}

            {selectedNow.length === 0 ? (
              <p className={styles.empty}>
                {evidenceSearchPending
                  ? 'Looking for matches in the sources…'
                  : searching && sourceSearchFailed
                    ? 'No profile matches yet. The sources did not load; retry the source search above or try another route.'
                    : <>Nobody matches that yet. Try another word, or clear a filter. We add people by hand, so a gap usually means we haven&apos;t gotten to that corner yet, not that nobody works there.</>}
                {!evidenceSearchPending && searching ? (
                  <>
                    {' '}You can also try “{query.search.trim()}” on{' '}
                    <Link to={`/landscape?q=${encodeURIComponent(query.search.trim())}`}>the Landscape</Link>,{' '}
                    <Link to={`/learning?q=${encodeURIComponent(query.search.trim())}`}>the Learning map</Link> or{' '}
                    <Link to={`/search?q=${encodeURIComponent(query.search.trim())}`}>the whole site</Link>, which catches small typos.
                  </>
                ) : null}
              </p>
            ) : (
              <div className={styles.listBody} aria-busy={visible !== selectedNow || undefined}>
                {/* START HERE: each subject's few suggested starting points. */}
                {isStart ? (
                  <div data-people-start="">
                    {START_BLOCKS.map((block, blockIndex) => {
                      const sample = START_SAMPLES.get(block.key) ?? [];
                      return (
                        <section key={block.key} className={styles.block} aria-labelledby={`subject-${block.key}`} data-start-block={block.key}>
                          <div className={styles.blockHead}>
                            <h3 id={`subject-${block.key}`} className={styles.blockTitle}>
                              {block.label}
                              {block.note ? <span className={styles.blockNote}>{block.note}</span> : null}
                            </h3>
                            <a
                              className={styles.allLink}
                              href={`${peopleSearchFromState(block.query, DEFAULT_AXIS)}#people-everyone`}
                              data-all-link=""
                              onClick={(event) => {
                                event.preventDefault();
                                chooseSubject(block.query, event.detail === 0);
                              }}>
                              All {n(block.total)}
                              <span className={styles.srOnly}>{block.key === 'picks' ? ' Featured people' : ` in ${block.label}`}</span>
                              <Icon name="arrow-right" size={16} />
                            </a>
                          </div>
                          <ul className={styles.rows}>
                            {sample.map((person) => (
                              <PersonRow
                                key={person.id}
                                {...rowProps(person, `start-${block.key}:${person.id}`, {reason: block.reasonOf(person), eager: blockIndex < 3})}
                              />
                            ))}
                          </ul>
                        </section>
                      );
                    })}
                    <section className={styles.block} aria-labelledby="people-more-subjects">
                      <div className={styles.blockHead}>
                        <h3 id="people-more-subjects" className={styles.blockTitle}>
                          More subjects
                          <span className={styles.blockNote}>No suggested starting points yet: everyone, A–Z</span>
                        </h3>
                      </div>
                      <ul className={styles.subjectIndex}>
                        {TOPICS.filter((topic) => !START_TOPICS.has(topic)).map((topic) => (
                          <li key={topic} id={`subject-${topic}`}>
                            <a
                              href={`${peopleSearchFromState(querySubject(EMPTY_QUERY, topic), DEFAULT_AXIS)}#people-everyone`}
                              onClick={(event) => {
                                event.preventDefault();
                                chooseSubject(querySubject(EMPTY_QUERY, topic), event.detail === 0);
                              }}>
                              {TOPIC_LABELS[topic] ?? topic}
                            </a>
                            <span className={styles.railCount}>{n(rail.topics.get(topic) ?? 0)}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                ) : null}

                {/* A chosen subject's starting points, with the editor's reason. */}
                {starts.length > 0 ? (
                  <section className={styles.block} aria-labelledby="people-starts" data-subject-starts="">
                    <div className={styles.blockHead}>
                      <h3 id="people-starts" className={styles.blockTitle}>
                        Suggested starting points
                        <span className={styles.blockNote}>Chosen by our editors, each for a reason</span>
                      </h3>
                    </div>
                    <ul className={styles.rows}>
                      {starts.map((person) => (
                        <PersonRow key={person.id} {...rowProps(person, `starts:${person.id}`, {reason: person.startWhy, eager: true})} />
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* EVERYONE, A–Z, under sticky letters. One row per person
                    carries #person-<id>. */}
                <section className={styles.everyone} id="people-everyone" aria-labelledby="people-everyone-head" tabIndex={-1}>
                  <div className={styles.blockHead}>
                    <h3 id="people-everyone-head" className={styles.blockTitle}>
                      {isStart || shownSubject.kind === 'everyone'
                        ? 'Everyone, A–Z'
                        : `${starts.length > 0 ? 'Everyone' : 'All'} in ${subjectLabel(shownSubject)}, A–Z`}
                    </h3>
                    <nav className={styles.letters} aria-label="Jump to a letter">
                      {letters.map((group) => (
                        <a key={group.letter} href={`#people-letter-${group.letter === OTHER_LETTER ? 'other' : group.letter}`}>
                          {group.letter}
                        </a>
                      ))}
                    </nav>
                  </div>
                  {letters.map((group, groupIndex) => {
                    const id = `people-letter-${group.letter === OTHER_LETTER ? 'other' : group.letter}`;
                    return (
                      <section key={group.letter} className={styles.letterGroup} aria-labelledby={id}>
                        {/* The pinned letter is a link back to the A–Z strip,
                            so one tap from deep in the list reaches every
                            letter (first-visit review 2026-11-27, ux-11). */}
                        <h4 id={id} className={styles.letter}>
                          <a
                            href="#people-everyone"
                            className={styles.letterLink}
                            aria-label={`${group.letter === OTHER_LETTER ? '#' : group.letter}: back to the A–Z letters`}>
                            <span>
                              {group.letter === OTHER_LETTER ? (
                                <>
                                  # <span className={styles.letterNote}>names without a Latin spelling</span>
                                </>
                              ) : (
                                group.letter
                              )}
                            </span>
                            <span className={styles.letterBack} aria-hidden="true">
                              A–Z ↑
                            </span>
                          </a>
                        </h4>
                        <ul className={styles.rows} data-faces-list="">
                          {group.people.map((person) => (
                            <PersonRow
                              key={person.id}
                              {...rowProps(person, person.id, {
                                anchorId: `person-${person.id}`,
                                reason: shownSubject.kind === 'picks' ? featuredReason(person) : undefined,
                                eager: !isStart && starts.length === 0 && groupIndex === 0,
                              })}
                            />
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </section>
              </div>
            )}
          </section>
        </div>

        <section className={styles.method} aria-labelledby="people-method">
          <h2 id="people-method" className={styles.methodTitle}>Who is listed here</h2>
          <p>
            A guide for finding people, not a leaderboard: nothing here is ranked, and everyone is listed
            A–Z. We list someone when their ongoing public work — code, posts, videos, courses, talks —
            helps people build software with AI, or teaches the programming and accessibility basics those
            builders rely on, and each entry records at least two pages that show it. Follower counts never
            decide who is here. Suggested starting points and Featured people are chosen by our editors,
            never paid for, and each says why.{' '}
            <Link to="/docs/start-here/how-we-verify#how-people-are-chosen">How we choose</Link>
          </p>
          <p>
            Looking for tools and opportunities? <Link to="/landscape">The Landscape</Link>. Courses,
            videos and docs? <Link to="/learning">The Learning map</Link>. Spotted a mistake, maybe on
            your own entry, or want your entry or picture removed?{' '}
            <Link to="/docs/help/report-a-problem#where-to-send-it">Tell us, in public or privately</Link>.
          </p>
        </section>
      </main>
    </Layout>
  );
}
