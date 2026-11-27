import type {Dispatch, ReactNode, SetStateAction} from 'react';
import {
  Fragment,
  createContext,
  memo,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from '@docusaurus/Link';
import {useHistory, useLocation} from '@docusaurus/router';
import Translate, {translate} from '@docusaurus/Translate';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import PageHeader from '@site/src/components/PageHeader';
import landscapeTransport from '@generated/materials-index/default/landscape-transport.json';
import {decodeCatalogueTransport} from '@site/plugins/lib/catalogue-transport';
// Restore the audit projection once, identically for SSR and hydration.
const rawLandscape = decodeCatalogueTransport(landscapeTransport, 'landscape');
import {COST_LABELS} from '@site/src/data/catalogLabels';
import {useModalDialog} from '@site/src/lib/useModalDialog';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import rawSectionPages from '@generated/materials-index/default/shelf-section-pages.json';
// {landscape: {oldId: liveId}} from data/retired-ids.json, derived by
// plugins/materials-index.js. Read only by the deep-link handler.
import retiredAliases from '@generated/materials-index/default/retired-aliases.json';
import {
  historyModeForChange,
  listenForHistoryNavigation,
} from '@site/src/data/navigatorUrlState';
import {useCardDismissal} from '@site/src/lib/useCardDismissal';
import {
  MapCardClose,
  MapCardNav,
  cardNeighbours,
  isPhoneCard,
  useMapDrawer,
  useMobileMapSheet,
} from '@site/src/components/MobileMapSheet';
import {useTypingSettled} from '@site/src/lib/useTypingSettled';
import {decodeLandscapeSearchIndex, type LandscapeSearchIndex} from '@site/src/lib/landscapeSearchTokens';
import {inLandscapeSection, readLandscapeSection, selectLandscapeSection} from '@site/src/lib/landscapeSections';
import {forwardPillarShelfHash} from '@site/src/lib/shelfAliases';
// "Is it on /learning?" — the learning map lists exactly the live rows.
import {isLive} from '@site/plugins/lib/row-state';

/** Module scope, so the dismissal hook's effect does not re-register per render. */
const landscapeDetailsFor = (id: string) =>
  `details[data-landscape-id="${CSS.escape(id)}"]`;
import {
  FREE_TO_START,
  FREE_TO_START_COSTS,
  SKILL_LABELS,
  TOPIC_LABELS,
  compareNamesForRender,
  costMatches,
  exactNameMatches,
  isMark,
  isWidelyUsed,
  madeByMatches,
  mapListOrder,
  mapOverviewOrder,
  makerFromParam,
  nameMatches,
  shelfMatches,
  splitTiers,
  previewAvailable,
  directoryLast,
} from '../lib/landscapeFilter';
import {FOLD_PHONE_MAX_WIDTH, FOLD_WIDE, foldPlan} from '@site/plugins/lib/fold-rule';
// Who publishes a row — one vocabulary for the card sentence, the filter and
// both validators (plugins/lib/made-by.js).
import {
  MADE_BY_LABELS,
  MADE_BY_VALUES,
} from '@site/plugins/lib/made-by';
// Where a topic's ordered route lives. Shared with /learning since
// 2026-09-18 — see the note in the module.
import {readSearchParams, typedBeforeHydration} from '@site/src/lib/searchParams';
import {TOPIC_ROUTES, routeForQuery} from '@site/src/lib/topicRoutes';
// Where a topic's area guide lives, shared with the guides view.
import {areaGuidePath} from '@site/plugins/lib/explore-paths';
import {
  ACCOUNT_TEXT,
  ATLAS_MODE_LABELS,
  ATLAS_MODES,
  AUDIENCE_MISSING,
  COMPARE_MAX,
  COMPARE_MIN,
  DENSITY_ROWS_MAX,
  DEPLOYMENT_TEXT,
  ENTRY_ROUTES,
  INFERENCE_TEXT,
  LEGACY_VIEW_PARAMS,
  SCOPE_TEXT,
  STARTING_POINT_SCENES,
  atlasModeFromSearch,
  featuredFromSearch,
  audienceLine,
  buildStandardCard,
  canOpenCompare,
  compareFieldRows,
  deviceLine,
  exactCountriesText,
  languageLabelPhrase,
  landscapeSearchFor,
  mapDensityFor,
  parseCompareParam,
  serializeCompareParam,
  toggleCompareSelection,
  type AtlasMode,
  type LandscapeQueryState,
  type MapDensity,
} from '../lib/atlasNavigator';
import type {ShelfIntents} from '@site/src/lib/shelfIntents';
import languageEndonyms from '@site/src/data/languageEndonyms.json';
// The card anatomy, the plate, the list with its phone fold and the label
// words are the maps' shared family (src/components/MapTile). The tile FACE is
// this page's own since 2026-09-26 (see LandscapeTileFace below): the map is a
// logo mosaic with short names again, and /learning, /people and the shelf
// pages keep the family's named rows unchanged.
import {
  MapActions,
  MapCardHead,
  MapFactStrip,
  MapLinkLine,
  MapPlate,
  MapWhyPick,
  MAP_COST_TEXT,
  countText,
  languageNames,
  mapCellClass,
  mapLabelWords,
  mapLanguageChip,
  mapStatusText,
  mapTileLabel,
  unfoldFor,
  type MapChip,
} from '@site/src/components/MapTile';
import {audienceWords} from '@site/src/components/OpportunityViews/model';
import {cohortDay, type CohortDay, type DateMeans} from '@site/src/lib/dayWords';
// No "Show: Names · Icons only" switch here since 2026-10-31: the Map's two
// tiers (marks and names) replace it. /learning and /people keep theirs.
import {MadeBy} from '@site/src/components/MapTile/maker';
import CostLabel from '@site/src/components/CostLabel';
import PillarMark from '@site/src/components/PillarMark';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import FilterDrawer from '@site/src/components/FilterDrawer';
import LandscapeFieldMap, {type FieldLayout} from '@site/src/components/LandscapeFieldMap';
// Where the shelves sit: decided from counts at build time
// (plugins/lib/plate-layout.js), written by plugins/materials-index.js.
import rawAtlas from '@generated/materials-index/default/landscape-atlas.json';
import {PLATE_TRACKS, SUB_ROWS, featuredPhrases, featuredSpan, platePlacements, shelfLoad, wrapShare} from '@site/plugins/lib/plate-layout';

const LANGUAGE_LABELS = rawLanguageLabels as Record<string, string>;
const ENDONYMS = languageEndonyms as Record<string, string>;
// Which shelves have a section page carrying their full evidence, scanned from
// the docs at build time by plugins/materials-index.js.
const SECTION_PAGE = rawSectionPages as Record<string, string>;


// Account words: atlasNavigator's ACCOUNT_TEXT, which the compare table
// prints too.
const ACCESS_ACCOUNT_LABELS = ACCOUNT_TEXT;

// Lifecycle vocabulary shared with entry front matter (access_status). 'open'
// renders nothing — it is the unmarked normal case; everything else is a
// visible TEXT badge, never colour or border style alone.
const LIFECYCLE_LABELS: Record<string, ReactNode> = {
  closing: <Translate id="landscape.life.closing">Closing</Translate>,
  retired: <Translate id="landscape.life.retired">Retired</Translate>,
  cohort: <Translate id="landscape.life.cohort">Starts on set dates</Translate>,
  deadline: <Translate id="landscape.life.deadline">Has a deadline</Translate>,
  check: <Translate id="landscape.life.check">Check current status</Translate>,
};

const COST_TEXT: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

// The Availability select and its chip. 'check' says what the tile's chip
// says (mapStatusText): the record asks for its status to be checked at the
// source, so it is unclear here — not "no date announced", which is untrue of
// an archived repository or an unpublished rate limit.
const LIFECYCLE_FILTER_LABELS: Record<string, string> = {
  open: 'Open any time',
  cohort: 'Starts on set dates',
  deadline: 'Has a deadline',
  closing: 'Closing',
  check: 'Status unclear',
  retired: 'Retired',
};
const LIFECYCLE_ORDER = [
  'open',
  'cohort',
  'deadline',
  'closing',
  'check',
  'retired',
] as const;

// Evidence links from data/landscape.json (`links`), same closed vocabulary
// validate-landscape.mjs enforces (LINK_KINDS). These are the pages a reader
// can check a cost or capability claim on without trusting this site — the
// pricing page behind a "Free" badge, the docs behind an "open-source-ai"
// claim. Fixed order, so the row reads the same on every card; labels are the
// short forms because the card is dense, not the vendor's page titles.
const LINK_ORDER = [
  'documentation',
  'community',
  'pricing',
  'repository',
  'changelog',
  'status',
  'security',
  'privacy',
] as const;

const LINK_LABELS: Record<string, ReactNode> = {
  official: <Translate id="landscape.link.official">Official site</Translate>,
  primary: <Translate id="landscape.link.primary">Primary source</Translate>,
  documentation: (
    <Translate id="landscape.link.documentation">Documentation</Translate>
  ),
  pricing: <Translate id="landscape.link.pricing">Pricing</Translate>,
  repository: <Translate id="landscape.link.repository">Repository</Translate>,
  community: (
    <Translate id="landscape.link.community">Community/forum</Translate>
  ),
  changelog: <Translate id="landscape.link.changelog">Changelog</Translate>,
  status: <Translate id="landscape.link.status">Status</Translate>,
  security: <Translate id="landscape.link.security">Security</Translate>,
  privacy: <Translate id="landscape.link.privacy">Privacy</Translate>,
};

// Topics (data/landscape.json `topics`, vocabulary enforced by
// validate-landscape.mjs). Applied across all three pillars since
// 2026-07-31, so one subject query returns what to read, what to run it
// with, and how to get access. The Resources shelves are organized by PROVIDER —
// universities, vendor academies, independent authors — which answers "who
// made this" and cannot answer "I want to learn prompt engineering, where do
// I start". This axis is that second question, and it deliberately cuts
// across every shelf: prompt-engineering material lives in university
// courseware, a vendor academy, a guide and a video channel at once.
// TOPIC_LABELS moved to ./landscapeFilter so the text-filter test can build
// the exact haystack the page builds. Import above.

// Difficulty. 'newcomer' is the site's own word for "you can start here with
// nothing". Three levels since 2026-10-22: a catalog or an ongoing blog, once
// 'varies', now carries the level where a learner starts with it (LEVEL_ORDER
// in src/lib/learningFilter.ts says why); an old ?level=varies link is not a
// key here, so it opens every level. The card's long form ("Newcomer — no
// experience needed") is atlasNavigator's LEVEL_TEXT; selects and chips print
// these.
const LEVEL_SHORT: Record<string, string> = {
  newcomer: 'Newcomer',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const LEVEL_ORDER = ['newcomer', 'intermediate', 'advanced'];

// The level on a List row, where it stands alone at the right of a name: a
// bare "Newcomer" beside ChatGPT read as "a new product" there
// (audit/landscape.md problem 7). The select and the chip keep LEVEL_SHORT,
// under their own "Level" label.
const LEVEL_ROW: Record<string, string> = {
  newcomer: 'For newcomers',
  intermediate: 'Intermediate level',
  advanced: 'Advanced level',
};

// Competences from docs/skills/. This is the demand-side axis: every other
// facet describes what a thing IS, this one describes what it makes you able
// to do. Each value is a real page, so the filter can hand the reader the
// lesson as well as the list. The labels are SKILL_LABELS in ./landscapeFilter
// (imported above), shared with /learning: the select, the chip and the card
// print the same words, and the topic select prints TOPIC_LABELS unabridged
// for the same reason — one vocabulary across the three maps.

// Plain-text twins of COST_LABELS for the <option> list, where a Translate
// element cannot sit. Same order as the shelf filter bars, after the one
// grouped option, "Free or free plan" (landscapeFilter's FREE_TO_START: free,
// free tier and freemium, the three recorded values a beginner means by
// "free"; 2026-10-31).
const COST_SELECT: Array<[string, string]> = [
  [FREE_TO_START, 'Free or free plan'],
  ['free', 'Free'],
  ['free-tier', 'Free tier'],
  ['freemium', 'Freemium'],
  ['student', 'Student offer'],
  ['paid', 'Paid'],
  ['unknown', 'Cost unknown'],
];

// Can you finish it? The single fact a time-poor reader most needed and the
// map did not state. The Format select prints the card's words
// (atlasNavigator's SCOPE_TEXT: "A course you can finish", "A catalog to
// browse" — not "a library": in a room of programmers that is a package you
// import); a Directory row's chip and the active chip print these.
const SCOPE_LABELS = SCOPE_TEXT;

const SCOPE_SHORT: Record<string, string> = {
  course: 'Course',
  single: 'One item',
  catalog: 'Catalog',
};

const SCOPE_ORDER = ['course', 'single', 'catalog'];

// Where the software itself runs — not where the model runs. Same closed
// vocabulary as data/landscape.json `deployment` / validate-landscape.mjs, in
// the words the card's "Where it runs:" line prints (atlasNavigator).
const DEPLOYMENT_LABELS = DEPLOYMENT_TEXT;

const DEPLOYMENT_ORDER = ['hosted', 'local', 'self-hosted', 'hybrid'] as const;

// Where the model runs ("inference" in the data; "where the AI runs" to a
// reader). Distinct from deployment: local software can still send prompts to
// a company's servers. `n/a` is stored but is not a filterable answer — it
// means the question does not apply. The card's sentences are
// atlasNavigator's INFERENCE_TEXT; the select and the chip say these.
const INFERENCE_LABELS = INFERENCE_TEXT;

const INFERENCE_SELECT: Record<string, string> = {
  'on-device': 'On your device',
  'vendor-cloud': 'On the company’s servers',
  'your-choice': 'You choose',
};

const INFERENCE_ORDER = ['on-device', 'your-choice', 'vendor-cloud'] as const;

const FACT_LABELS: Record<string, ReactNode> = {
  eligibility: <Translate id="landscape.fact.eligibility">Eligibility</Translate>,
  // "How to get it", not "Access": the card's Access line is right above,
  // and most of these say how to start ("Install the extension, then…").
  application: <Translate id="landscape.fact.application">How to get it</Translate>,
  commitment: <Translate id="landscape.fact.commitment">Commitment</Translate>,
  region: <Translate id="landscape.fact.region">Region</Translate>,
  deadline: <Translate id="landscape.fact.deadline">Deadline</Translate>,
  benefit: <Translate id="landscape.fact.benefit">Benefit</Translate>,
  prerequisite: (
    <Translate id="landscape.fact.prerequisite">Prerequisite</Translate>
  ),
  license: <Translate id="landscape.fact.license">License</Translate>,
  'software-openness': (
    <Translate id="landscape.fact.softwareOpenness">Software openness</Translate>
  ),
  'model-openness': (
    <Translate id="landscape.fact.modelOpenness">Model openness</Translate>
  ),
};
import EntryName from '@site/src/components/EntryName';
import {datePassed, readerToday as todayFromClock} from '@site/src/lib/datePassed';
import {CLOSES_ON_DATE, isoDay, recordedDateText} from '@site/plugins/lib/day-words';
import styles from './landscape.module.css';

// Only offer the route to /people for topics that HAVE people. Offered for
// every topic, it dead-ends on coding-with-a-disability — the one topic where
// landing on an empty page costs the reader most. Derived at build time by
// scripts/generate-people-topics.mjs rather than by
// importing data/people.json here, which would ship the whole directory to
// every reader of this page to decide whether to render one link.
import peopleTopics from '@site/src/data/peopleTopics.json';
import peopleCountsByTopic from '@site/src/data/peopleCountsByTopic.json';
// The third edge of the same triangle. /landscape already offered "people
// publishing about this" once a topic was chosen; the learning map had no
// route in from here at all, so the map that answers "what exists" could not
// hand a narrowed reader to the one that answers "what can I learn from".
// Same derived counts, same vocabulary, no hand-kept table.
import topicLearningCounts from '@site/src/data/topicLearningCounts.json';

const TOPICS_WITH_PEOPLE = new Set<string>(peopleTopics);

/**
 * /landscape — the whole external catalog as one CNCF-style map.
 *
 * Data: the `landscape` payload merged at build time by
 * plugins/materials-index.js from data/landscape.json (map taxonomy +
 * map-only items) and docs front matter (hub-backed items). This page only
 * renders; it never joins.
 *
 * Coverage on tiles: every tile is drawn alike. A row with a guide on this
 * site says so in its card ("Our guide", a button beside Open) and in the
 * "Our guide" filter; every row, guide or not, is checked at its source.
 * (Until 2026-09 a dashed border marked rows without a guide.) Expanding a
 * native details tile shows its typed source links and dated evidence. The
 * pillar palette (see landscape.module.css for the measured ratios) encodes
 * pillar identity only, and every colored surface carries its text label, so
 * the map reads in grayscale.
 *
 * Landscape-only tiles are not pages: their cards expose official links
 * directly, so they add zero pages to the page-ceiling gates.
 */

interface LandscapeItem {
  /**
   * Derived from the shelf's `intents.groups[].starts` by
   * plugins/materials-index.js — this site names the entry as a place to
   * start on one of its routes. Not a measurement, not a rating; see
   * `renderOrderTier` in src/lib/landscapeFilter.ts.
   */
  routeStart?: boolean;
  /**
   * Authored on the record in data/landscape-source, gated by
   * scripts/validate-landscape.mjs. One sentence saying why this entry is a
   * Featured entry within its category; its PRESENCE is what draws
   * the tile as a 2x2 landmark. Deliberately NOT `routeStart`: routing is a
   * fact about a shelf's intents block, and the two were the same signal until
   * 2026-09-08, so editing a route resized tiles.
   */
  landmark?: string | null;
  /** Who or what the recommendation above is for. Required beside `landmark`. */
  recommendedFor?: string | null;
  /** The day an editor reviewed that recommendation (the record's
   * `landmarkReviewed`), printed under it on the card. */
  landmarkReviewed?: string | null;
  id: string;
  name: string;
  summary: string | null;
  officialUrl?: string | null;
  primarySourceUrl?: string | null;
  costEvidenceUrl?: string | null;
  external: boolean;
  cost?: string | null;
  costNote?: string | null;
  madeBy?: string | null;
  lastChecked?: string | null;
  linksChecked?: string | null;
  lifecycle?: string | null;
  lifecycleDate?: string | null;
  lifecycleNote?: string | null;
  lifecycleEvidence?: {url: string; checked: string} | null;
  /** What a cohort's day is, read from its note at build (cohortDateMeans),
   * and whether it was behind the catalogue's last update
   * (plugins/materials-index.js); absent on every other row. */
  cohortMeans?: DateMeans;
  cohortPassed?: boolean;
  logo?: string | null;
  // Map-only tiles only (the plugin emits null for hub items). Every key is
  // optional: a record carries the links its evidence actually justified.
  links?: {
    documentation?: string;
    pricing?: string;
    repository?: string;
    community?: string;
    security?: string;
    privacy?: string;
    status?: string;
    changelog?: string;
  } | null;
  topics?: string[] | null;
  skills?: string[] | null;
  level?: string | null;
  scope?: string | null;
  languageCodes?: string[] | null;
  languageChecked?: string | null;
  languageEvidenceUrl?: string | null;
  access?: {
    region: string;
    countries: string[];
    excludedCountries?: string[];
    status?: string | null;
    account?: string | null;
    deadline?: string | null;
    /** Who may apply, when the record says (plugins/lib/audience.js). */
    audience?: string[] | null;
  } | null;
  accessChecked?: string | null;
  accessEvidenceUrl?: string | null;
  // Required, not optional. The generator emits both on every row
  // (plugins/materials-index.js:420 and :482), so a missing one is a data
  // defect — and `?? []` would have rendered the card silently without its
  // evidence instead of failing loudly, which is the one thing this project
  // does not do.
  facts: {
    kind: string;
    value: string;
    url: string;
    checked: string;
  }[];
  /** Search-only residuals: normalized once at build, never reparsed as prose. */
  factTokens?: string[];
  /** Set by plugins/materials-index.js for exactly the entries whose full
   * facts live on their canonical shelf page. This is the deferral flag;
   * `facts` stays empty here and search uses its separate residual tokens. */
  factsCount?: number;
  /** Their one shared check date, or null when the facts disagree — the only
   * thing a deferred card renders about them besides the count. */
  factsChecked?: string | null;
  onSite: {permalink: string; title: string}[];
  // DERIVED RELATIONSHIPS, stamped by plugins/materials-index.js from one
  // authored edge each (a person's `works`, a resource's `about`, a retired
  // row's `replacedBy`). Every one is optional and capped at build time, and
  // none is authored on this row, so none can go stale against the other side.
  /** People whose `works` names this row: at most four, `byMore` the rest. */
  by?: {id: string; name: string}[] | null;
  byMore?: number | null;
  /** Resources only: the tools this one is specifically about. */
  aboutRows?: {id: string; name: string; href: string}[] | null;
  /** Tools only: the first three live resources about this tool, split into
   * teaching material and studies, and the total when that is more than they
   * show — which is what /learning?about=<id> lists. */
  learn?: {name: string; href: string}[] | null;
  evidence?: {name: string; href: string}[] | null;
  aboutCount?: number | null;
  /** Map-only rows only: guides on this site whose authored links name the
   * row, fewest-rows-linked first, at most three. */
  mentionedIn?: {permalink: string; title: string}[] | null;
  /** A lifecycle-retired row's successor, resolved to a destination. */
  replacedBy?: {name: string; href: string} | null;
  deployment?: string | null;
  inferenceLocation?: string | null;
  /** Words a reader types that the row does not otherwise carry — its
   * languages' names in English and in the language itself, and the names of
   * the people who make it. Set once at module load (below), the same on the
   * server and in the browser, and read by itemHaystack. */
  searchExtra?: string | null;
  /** A measured, sourced adoption signal — present only when the entry clears
   * the published floor in validate-landscape.mjs. Absence means "not
   * measured", never "not good". */
  adoption?: {
    signal: string;
    value: number;
    evidence: {url: string; checked: string};
  } | null;
}

interface LandscapeSub {
  key: string;
  label: string;
  group: string;
  /** The shelf's reader routes — the same sub-groups its section page and
   * /learning draw (src/lib/shelfIntents.ts). */
  intents?: ShelfIntents | null;
  /** Independent category representatives; never derived from task starts. */
  overview?: string[];
  items: LandscapeItem[];
  /** How many entries the shelf holds in total, including the ones this page
   * does not render. Shown beside each shelf so the count is never hidden. */
  shelfTotal?: number;
}

interface LandscapeGroup {
  key: string;
  label: string;
  description: string;
}

interface LandscapeCategory {
  key: string;
  label: string;
  description: string;
  groups: LandscapeGroup[];
  subcategories: LandscapeSub[];
}

const PANEL_VARS: Record<
  string,
  {accent: string; tint: string; ink: string; wash: string; bar: string}
> = {
  tools: {
    accent: 'var(--land-tools-accent)',
    tint: 'var(--land-tools-tint)',
    ink: 'var(--land-tools-ink)',
    wash: 'var(--land-tools-wash)',
    bar: 'var(--land-tools-bar)',
  },
  resources: {
    accent: 'var(--land-resources-accent)',
    tint: 'var(--land-resources-tint)',
    ink: 'var(--land-resources-ink)',
    wash: 'var(--land-resources-wash)',
    bar: 'var(--land-resources-bar)',
  },
  opportunities: {
    accent: 'var(--land-opps-accent)',
    tint: 'var(--land-opps-tint)',
    ink: 'var(--land-opps-ink)',
    wash: 'var(--land-opps-wash)',
    bar: 'var(--land-opps-bar)',
  },
};

function humanize(value: string): string {
  const spaced = value.replace(/-/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

// The made_by vocabulary as the end of a sentence. The card used to print
// `Made by a {humanize(value)}`, which read "Made by a Individual" on the
// twelve pages written by one person and "Made by a Open project" on sixteen
// more. Spelled out rather than guessed from the first letter: "a university"
// starts with a vowel and takes "a". An unknown value falls back to the old
// shape, lower-cased, so a new category still renders a sentence.
// The phrases live in plugins/lib/made-by.js since 2026-09-24, with the rest
// of the vocabulary; a map-only row can carry the facet too now, and its card
// prints the same sentence a hub row's does. Since round 3 the card names the
// organization instead where the registry has one (MapTile/maker.tsx).

/** Links separated by " · " as direct children of the caller's <p>, so the
 * site's `main p > a` underline reaches every one of them. */
function joinedLinks(rows: readonly {href: string; name: string}[]): ReactNode {
  return rows.map((row, index) => (
    <Fragment key={row.href}>
      {index > 0 && ' · '}
      <Link to={row.href}>{row.name}</Link>
    </Fragment>
  ));
}

// Every id the map draws, so the deep-link handler can tell "an id we have
// never had, or have retired" from "an id a filter is hiding right now".
const ROW_IDS = new Set(
  (rawLandscape as {categories: {subcategories: {items: {id: string}[]}[]}[]}).categories.flatMap(
    (category) => category.subcategories.flatMap((sub) => sub.items.map((item) => item.id)),
  ),
);
const ROW_ALIASES = (retiredAliases as {landscape?: Record<string, string>}).landscape ?? {};
const REMOVED_ROWS = (retiredAliases as {landscape?: Record<string, string>; removed?: Record<string, {name: string; reason: string}>}).removed ?? {};
// '<pillar>/<old shelf key>' -> '<pillar>/<live key>' (data/retired-ids.json
// `shelves`), for the #<pillar>-<shelf> panel anchors. Read only after an
// anchor matched nothing, so a live shelf is never shadowed.
const SHELF_ALIASES = (retiredAliases as {shelves?: Record<string, string>}).shelves ?? {};
const PILLAR_KEYS = (rawLandscape as {categories: {key: string}[]}).categories.map(
  (category) => category.key,
);

// The question a suggested starting point answers, per shelf and row: the shelf's own
// route ("Add an assistant to the IDE you already use") whose authored
// `starts` name the row. Read from the shelf intents this page already loads,
// so the card can say why a row is a start without a byte more of payload.
// Every routeStart row is in exactly one group's starts on its own shelf
// (measured 2026-10-27: 480 of 480).
const START_QUESTION = new Map<string, string>();
for (const category of (rawLandscape as {categories: LandscapeCategory[]}).categories) {
  for (const sub of category.subcategories) {
    for (const group of sub.intents?.groups ?? []) {
      for (const id of group.starts ?? []) {
        const key = `${sub.key}/${id}`;
        if (group.question && !START_QUESTION.has(key)) START_QUESTION.set(key, group.question);
      }
    }
  }
}

// Which pillar each shelf belongs to. The card words one line differently for
// opportunities — a hackathon does not have a "learning fit", it asks for
// skills — and a tile only knows its shelf.
const PILLAR_FOR_SHELF: Record<string, string> = Object.fromEntries(
  (rawLandscape as {categories: {key: string; subcategories: {key: string}[]}[]}).categories.flatMap(
    (category) => category.subcategories.map((sub) => [sub.key, category.key]),
  ),
);

// Each shelf's most common form (course, one item, catalog): on the Map a
// resource says its form only when that is not what its shelf is made of
// (quietFact). A form every neighbour shares is the shelf's, and its heading
// already says it; on "Courses you can finish" it was 323 times "course".
// The same for who may apply to an opportunity: on "Student offers" every
// name saying "for students" says what the shelf's name already does.
const SHELF_USUAL_SCOPE = new Map<string, string>();
const SHELF_USUAL_AUDIENCE = new Map<string, string>();
const mostCommon = (values: (string | null | undefined)[]): string | undefined => {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};
for (const category of (rawLandscape as {categories: LandscapeCategory[]}).categories) {
  for (const sub of category.subcategories) {
    const scope = mostCommon(sub.items.map((item) => item.scope));
    if (scope) SHELF_USUAL_SCOPE.set(sub.key, scope);
    const audience = mostCommon(sub.items.map((item) => item.access?.audience?.[0]));
    if (audience) SHELF_USUAL_AUDIENCE.set(sub.key, audience);
  }
}

// Search by language and by maker, as /learning already does. "korean",
// "한국어", "español" and "Hung-yi Lee" found nothing here while each is a
// fact the card prints (judge.md, finding 3: 李宏毅 returned 0 on this map).
// Language names come from the same two files the cards read; nothing is
// inferred. A static pass at module load, so the server and the browser build
// the same haystack.
for (const category of (rawLandscape as {categories: {subcategories: {items: LandscapeItem[]}[]}[]})
  .categories) {
  for (const sub of category.subcategories) {
    for (const item of sub.items) {
      const words: string[] = [];
      for (const code of item.languageCodes ?? []) {
        const base = code.split('-')[0].toLowerCase();
        if (base === 'en') continue;
        words.push(LANGUAGE_LABELS[code] ?? LANGUAGE_LABELS[base] ?? '', ENDONYMS[code] ?? ENDONYMS[base] ?? '');
      }
      for (const person of item.by ?? []) words.push(person.name);
      if (words.length > 0) item.searchExtra = words.filter(Boolean).join(' ');
    }
  }
}

function normalizedDestination(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    if (parsed.pathname !== '/') {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }
    return parsed.href;
  } catch {
    // The schema rejects malformed destinations before this component runs.
    // Returning the literal keeps server rendering total if that gate is
    // bypassed during local development.
    return url;
  }
}

// Name AND summary. A reader looking for Coursera courses types "coursera",
// which appears in the summary of each one but in no tile name; searching the
// name alone returned the single catalog tile and hid the courses themselves.

function topicMatches(topics: string[] | null | undefined, filter: string): boolean {
  return filter === 'all' || (topics ?? []).includes(filter);
}

// Strict, including against entries that declare no level at all.
//
// The first version let a level-less entry through on the grounds that it
// makes no claim to contradict. The option then read "Newcomer (128)" while
// the page showed 289 tiles — 161 of them tools whose level nobody has
// established. A count that disagrees with the result is the same
// shape-validates-but-is-untrue failure this repo keeps naming, so the rule
// is now: choosing a level asks for material pitched at that level, and we
// only show what actually says so.
//
// 'varies' (retired 2026-10-22) was likewise matched strictly rather than
// shown under every choice. It was the latter first, and "AI agents for a
// newcomer" returned 20 rows of which 14 were catalogs and marketplaces — the
// pile the filter exists to prevent. A catalog now carries the level where a
// learner starts with it, and only when it has a real beginner on-ramp is that
// newcomer; the Size filter still answers "not a catalog".
function levelMatches(level: string | null | undefined, filter: string): boolean {
  return filter === 'all' || level === filter;
}

function scopeMatches(scope: string | null | undefined, filter: string): boolean {
  return filter === 'all' || scope === filter;
}

function skillMatches(skills: string[] | null | undefined, filter: string): boolean {
  return filter === 'all' || (skills ?? []).includes(filter);
}

// A measured adoption record is only honest if the reader can see the number
// and reach the page it came from. The card therefore prints both, or prints
// nothing at all — there is no adoption claim without its evidence.
const ADOPTION_SIGNAL_LABELS: Record<string, string> = {
  'github-stars': 'GitHub stars',
  'package-downloads-monthly': 'downloads a month',
  'published-users': 'users, published by the provider',
  'published-users-weekly': 'users a week, published by the provider',
  'published-users-monthly': 'users a month, published by the provider',
  // "a named developer survey" was meant as a standard we hold — we only
  // accept a survey we can name — but it reads to a reader as a survey we
  // are declining to name. The evidence link beside the number names it.
  'survey-share-percent': '% of respondents in the linked survey',
};

function deploymentMatches(
  deployment: string | null | undefined,
  filter: string,
): boolean {
  return filter === 'all' || deployment === filter;
}

function inferenceMatches(
  inferenceLocation: string | null | undefined,
  filter: string,
): boolean {
  return filter === 'all' || inferenceLocation === filter;
}

// Set once the page has mounted. A card floats (and is measured) only when it
// is open AND scripting has run; `open` is only ever true after mount — the
// server renders every card closed — so reading this in render is safe, and it
// spares every tile its own "am I scripted yet" state. That state used to
// re-render all 3,244 tiles once after hydration, for a class only an open
// card uses.
let pageMounted = false;

/** The list an open card steps through with Previous / Next: its shelf's box,
 * "Names that match", or one area of Featured entries. */
const ENTRY_LIST = '[data-map-shelf], [data-entry-list]';

/** Which step button opened the card that is opening now, so focus can
 * return to it there (set by the card stepped FROM, read by the one stepped
 * TO). Module scope: at most one card is open. */
let steppedTo: 'previous' | 'next' | null = null;

/**
 * HOW MUCH A TILE SAYS — `map`, `labels` or `rows` (mapDensityFor in
 * src/lib/atlasNavigator.ts) — reaches the tiles through a store, not a prop,
 * for the reason src/components/MapTile gives for its filtering store: as a
 * prop it would change every memoized tile's props on the first keystroke
 * and re-render 3,713 cards; as a plain context value React would walk the
 * whole catalogue looking for readers. The store never changes identity, and
 * only the few parts that print extra words subscribe to it.
 *
 * It is published from a passive effect, so the board's own commit (the rows
 * a filter keeps, the tile geometry that `data-density` switches in CSS)
 * paints first and the words follow. The server and hydration always read
 * `map`, which is what a reader without JavaScript gets.
 */
type DensityStore = {
  get: () => MapDensity;
  set: (value: MapDensity) => void;
  subscribe: (listener: () => void) => () => void;
};

function createDensityStore(): DensityStore {
  let value: MapDensity = 'map';
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (next === value) return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const DensityContext = createContext<DensityStore | null>(null);
const serverDensity = (): MapDensity => 'map';
const noDensitySubscription = () => () => {};

function DensityProvider({density, children}: {density: MapDensity; children: ReactNode}): ReactNode {
  const [store] = useState(createDensityStore);
  useEffect(() => {
    store.set(density);
  }, [store, density]);
  return <DensityContext.Provider value={store}>{children}</DensityContext.Provider>;
}

function useTileDensity(): MapDensity {
  const store = useContext(DensityContext);
  return useSyncExternalStore(
    store ? store.subscribe : noDensitySubscription,
    store ? store.get : serverDensity,
    serverDensity,
  );
}

/** The words a Directory row prints after its cost, which TileFacts draws as
 * the site's CostLabel: the facts that tell two entries of one shelf apart.
 * Plain text, in the words the card and the filters use. */
function directoryChips(item: LandscapeItem, status: string | null): MapChip[] {
  const chips: MapChip[] = [];
  if (status) chips.push({key: 'status', text: status, status: true});
  const language = mapLanguageChip(item.languageCodes);
  if (language) chips.push(language);
  if (item.level) chips.push({key: 'level', text: LEVEL_ROW[item.level] ?? item.level});
  if (item.scope) chips.push({key: 'scope', text: SCOPE_SHORT[item.scope] ?? item.scope});
  return chips;
}

/** A Directory row's facts, right of its name. `rows` only: a status, then
 * "Featured", "Widely used", the cost as CostLabel, the language, level and
 * format, and, for a row lifted into "Names that match", where it lives on
 * the map. CHANGED 2026-10-31 (terms round): "Editors’ pick" says
 * "Featured", and a row with a sourced usage number says "Widely used" here,
 * in words beside its other facts, since a number no longer draws it large;
 * its card prints the number and links its source. */
function TileFacts({
  chips,
  cost,
  pick,
  widelyUsed,
  where,
}: {
  chips: readonly MapChip[];
  cost: string | null | undefined;
  pick: boolean;
  widelyUsed: boolean;
  where?: string | null;
}): ReactNode {
  const density = useTileDensity();
  if (density !== 'rows') return null;
  const chip = (item: MapChip) => (
    <span
      key={item.key}
      className={item.status ? `${styles.fact} ${styles.factStatus}` : styles.fact}
      data-fact-col={item.status ? undefined : item.key}
      lang={item.lang}>
      {item.text}
    </span>
  );
  // The status, the two signals and where a result lives lead, as one
  // group; on a wide List the cost, language, level and form then stand in
  // columns of their own, so each kind lines up down the list (.facts).
  const lead = [
    ...chips.filter((item) => item.status).map(chip),
    pick ? (
      <span key="pick" className={`${styles.fact} ${styles.factPick}`}>
        <Translate id="landscape.row.featured">Featured</Translate>
      </span>
    ) : null,
    widelyUsed ? (
      <span key="used" className={`${styles.fact} ${styles.factUsed}`}>
        <Translate id="landscape.row.widelyUsed">Widely used</Translate>
      </span>
    ) : null,
    where ? (
      <span key="where" className={`${styles.fact} ${styles.factWhere}`}>
        {where}
      </span>
    ) : null,
  ].filter(Boolean);
  return (
    <span className={styles.facts}>
      {lead.length > 0 ? <span className={styles.factLead}>{lead}</span> : null}
      <CostLabel cost={cost ?? 'unknown'} className={styles.fact} />
      {chips.filter((item) => !item.status).map(chip)}
    </span>
  );
}

/**
 * THE NO-DESCRIPTION-WALL RULE. A tile's summary line exists only while the
 * map is narrowed (`labels`, `rows`), on every row, picks included: since
 * 2026-10-31 no face prints a pick's reason, so its summary is what says what
 * it is. Browse mode (`map`) prints a logo and a name and nothing else.
 * scripts/validate-governance.mjs pins the early return below.
 */
function TileLine({text}: {text: string | null}): ReactNode {
  const density = useTileDensity();
  if (density === 'map') return null;
  if (!text) return null;
  return <span className={styles.line}>{text}</span>;
}

/** Who a Featured entry is for, in the editor's words (the record's
 * `recommendedFor`), on one muted line under its name. Only on the Map: a
 * narrowed map and the List print the summary line and the word "Featured"
 * instead, and the full reason is in the details either way. */
function TileFor({text}: {text: string | null}): ReactNode {
  const density = useTileDensity();
  if (density !== 'map' || !text) return null;
  return <span className={styles.tileFor}>{text}</span>;
}

/**
 * Everything inside a map tile's <summary>, in DOM order — which is also the
 * order it is drawn in at every density: the plate, the name, who a Featured
 * entry is for, a List row's facts, the summary line.
 *
 * THE TWO TIERS (landscapeFilter's isMark): a MARK — a Featured row, chosen
 * by our editors with a reason (since the terms round of 2026-10-31, nothing
 * else: a usage number no longer draws a row large) — leads its shelf's own
 * grid: a 40px ringed logo, its name at body size in semibold and, under it,
 * who it is for on one muted line. A NAME row is its full name at body size
 * after a small logo (or its shelf's icon), then one quiet fact (quietFact).
 * No name is cut: the accessible name, the face and the details all say the
 * same name.
 *
 * CHANGED 2026-11-11 (whole-site round, audit/landscape.md problem 5): marks
 * were upright tiles in a band of their own above the names — 59 bands, 37
 * of them holding one or two tiles beside a thousand pixels of nothing, and
 * the highlighted name set smaller (12px) than an ordinary one (14.4px).
 *
 * `start`: a Featured row in "Featured, by area", with who it is for (the
 * record's `recommendedFor`) and its cost as CostLabel, in the record's words.
 */
/** Break chances after the dots, slashes and underscores of a long one-word
 * product name ("CodeCompanion.nvim", "Transformers.js"), so a narrow column
 * wraps it where a person would rather than mid-word. Only on the face, and
 * only for plain Latin names (EntryName marks other scripts by run): the
 * accessible name and the card print the name untouched. */
function faceName(name: string, nameNode: ReactNode): ReactNode {
  if (!/^[\x20-\x7e]+$/.test(name) || !name.split(' ').some((word) => word.length > 12 && /[./_]./.test(word))) {
    return nameNode;
  }
  // Marked, then split: a lookbehind would make Safari before 16.4 refuse
  // this whole route chunk (plugins/lib/day-words.js keeps the same rule).
  const parts = name.replace(/([./_])(?=[^\s./_])/g, '$1\u0000').split('\u0000');
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}

/**
 * ONE QUIET FACT after a name on the Map, chosen by pillar (whole-site round,
 * 2026-11-11): what a reader asks first of that kind of thing, in the words
 * the card and the filters use, so a name says more than itself without a
 * press. Drawn by CSS from `data-fact` on the name (.name[data-fact]::after),
 * so it costs no element. The tile's accessible name carries the same facts
 * (quietLabelWords): a summary's aria-label replaces what CSS draws.
 *
 *   every pillar   a row that has ended, been retired or gone quiet says so
 *                  first; a dated window says its day, with the year, so the
 *                  words are the same before and after the reader's clock is
 *                  known and nothing moves when the page hydrates
 *   tool           its cost word when it is not plainly free
 *   resource       its form when that differs from its shelf's usual one,
 *                  and its language when it is not English
 *   opportunity    "can I, and by when": the date or state above; otherwise
 *                  who may apply, when the record says and it is not who
 *                  the whole shelf is for (plugins/lib/audience.js; nothing
 *                  recorded prints nothing, never "anyone"); otherwise
 *                  "rolling" when it is open any time
 *
 * A Featured entry prints who it is for under its name instead, and keeps
 * only the status words here.
 *
 * The words are the shared labels lower-cased, keyed on the record's values
 * (lifecycle, cost, scope, audience), so a renamed label carries over. Spaces
 * inside a fact are no-break spaces: the fact follows the name on its line
 * when it fits and starts the next line whole when it does not.
 */
const STATUS_FACT: Record<string, () => string> = {
  closing: () => translate({id: 'landscape.fact.closing', message: 'closing'}),
  retired: () => translate({id: 'landscape.fact.retired', message: 'retired'}),
  cohort: () => translate({id: 'landscape.fact.cohort', message: 'set dates'}),
  deadline: () => translate({id: 'landscape.fact.deadline', message: 'has a deadline'}),
  check: () => translate({id: 'landscape.fact.check', message: 'status unclear'}),
};

const lower = (words: string | undefined): string | null => (words ? words.toLowerCase() : null);

/** One part of a quiet fact: the words drawn after the name, and, where the
 * tile's accessible name does not already say them, the words it adds. */
interface QuietPart {
  kind: 'status' | 'cost' | 'who' | 'rolling' | 'form' | 'language';
  text: string;
  /** For the accessible name: the whole audience, not "+1". */
  spoken?: string;
}

function audienceFact(audience: readonly string[] | null | undefined, shelfKey: string | undefined): QuietPart | null {
  if (!audience || audience.length === 0) return null;
  if (shelfKey && SHELF_USUAL_AUDIENCE.get(shelfKey) === audience[0]) return null;
  if (audience[0] === 'anyone') {
    return {kind: 'who', text: translate({id: 'landscape.fact.anyone', message: 'open to anyone'})};
  }
  const forWho = (who: string) => translate({id: 'landscape.fact.for', message: 'for {who}'}, {who});
  const first = audienceWords([audience[0]]);
  return audience.length > 1
    ? {kind: 'who', text: `${forWho(first)} +${audience.length - 1}`, spoken: forWho(audienceWords(audience))}
    : {kind: 'who', text: forWho(first)};
}

/** A row's languages other than English, one per language: "pt-BR" and
 * "pt-PT" are Portuguese once, as the accessible name counts them
 * (languageLabelPhrase). */
function otherLanguages(codes: readonly string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const code of codes ?? []) {
    const base = code.split('-')[0].toLowerCase();
    if (base === 'en' || seen.has(base)) continue;
    seen.add(base);
    out.push(code);
  }
  return out;
}

function quietParts(
  item: LandscapeItem,
  pillar: string,
  shelfKey: string | undefined,
  {status, passed, closesOn, cohort}: {status: string | null; passed: boolean; closesOn: boolean; cohort: CohortDay | null},
  mark: boolean,
): QuietPart[] {
  if (status) {
    if (passed) return [{kind: 'status', text: translate({id: 'landscape.fact.ended', message: 'ended'})}];
    // "Closes 20 Oct" / "Closes 20 Oct 2026": the day, always with its year.
    if (closesOn) {
      const day = isoDay(item.lifecycleDate);
      const text = day
        ? translate({id: 'landscape.fact.closes', message: 'closes {day}'}, {day: recordedDateText(day)})
        : STATUS_FACT.deadline();
      return [{kind: 'status', text}];
    }
    // A cohort's day in the chip's word, lower-cased as every fact is:
    // "apply by 1 Dec 2026", "closed 1 Nov 2026", "starts 30 Nov 2026".
    if (cohort) {
      return [{kind: 'status', text: `${cohort.word.charAt(0).toLowerCase()}${cohort.word.slice(1)} ${recordedDateText(cohort.date)}`}];
    }
    return [{kind: 'status', text: STATUS_FACT[item.lifecycle ?? '']?.() ?? status.toLowerCase()}];
  }
  if (mark) return [];
  if (pillar === 'tools') {
    return !item.cost || item.cost === 'free'
      ? []
      : [{kind: 'cost', text: lower(MAP_COST_TEXT[item.cost]) ?? item.cost}];
  }
  if (pillar === 'opportunities') {
    const who = audienceFact(item.access?.audience, shelfKey);
    if (who) return [who];
    return item.lifecycle === 'open'
      ? [{kind: 'rolling', text: translate({id: 'landscape.fact.rolling', message: 'rolling'})}]
      : [];
  }
  const parts: QuietPart[] = [];
  if (item.scope && shelfKey && SHELF_USUAL_SCOPE.get(shelfKey) !== item.scope) {
    parts.push({kind: 'form', text: lower(SCOPE_SHORT[item.scope]) ?? item.scope});
  }
  const others = otherLanguages(item.languageCodes);
  if (others.length > 0) {
    const first = languageNames(others[0]).english;
    parts.push({kind: 'language', text: others.length > 1 ? `${first} +${others.length - 1}` : first});
  }
  return parts;
}

/** A fact up to this long is drawn whole (it fits a tile's line). */
const QUIET_FACT_WHOLE = 24;

/** The fact as drawn: its parts, with no-break spaces so a short one never
 * splits. A longer one cannot fit a tile's line whole, and as one unbroken
 * run it broke inside a word ("for women and gender mino / rities +1",
 * review 2026-11-19): it wraps between its words instead, a "+1" staying
 * with the word before it and a dot never opening a line. */
function quietFact(parts: readonly QuietPart[]): string | null {
  if (parts.length === 0) return null;
  const text = parts.map((part) => part.text).join(' · ');
  return [...text].length <= QUIET_FACT_WHOLE ? text.replace(/ /g, '\u00a0') : text.replace(/ (\+\d+|·)/g, '\u00a0$1');
}

/** What the fact says that the tile's accessible name does not already: who
 * may apply, "rolling" and a resource's form. The status, the cost and the
 * languages are in the name already (mapLabelWords, languageLabelPhrase). The
 * fact is drawn by CSS inside a summary whose aria-label replaces its
 * content, so without these a screen reader would never hear them. */
function quietLabelWords(parts: readonly QuietPart[]): string[] {
  return parts
    .filter((part) => part.kind === 'who' || part.kind === 'rolling' || part.kind === 'form')
    .map((part) => part.spoken ?? part.text);
}

function LandscapeTileFace({
  item,
  nameNode,
  mark,
  chips,
  glyph,
  fact,
  variant = 'map',
  where = null,
}: {
  item: LandscapeItem;
  nameNode: ReactNode;
  mark: boolean;
  chips: readonly MapChip[];
  /** Its shelf's icon, drawn when it has no logo (src/lib/entryGlyph.ts). */
  glyph: string | null;
  /** The one quiet fact after its name on the Map (quietFact). */
  fact: string | null;
  variant?: 'map' | 'start';
  where?: string | null;
}): ReactNode {
  if (variant === 'start') {
    return (
      <>
        <MapPlate logo={item.logo} name={item.name} glyph={glyph} size={32} />
        <span className={styles.name} data-map-name="" data-fact={fact ?? undefined}>
          {nameNode}
        </span>
        {item.recommendedFor ? <span className={styles.startFor}>{item.recommendedFor}</span> : null}
        <CostLabel cost={item.cost ?? 'unknown'} className={styles.startCost} />
      </>
    );
  }
  return (
    <>
      <MapPlate logo={item.logo} name={item.name} glyph={glyph} size={mark ? 40 : 20} />
      <span
        className={styles.name}
        data-map-name=""
        // Browse mode prints a logo, a name and one quiet fact after it, by
        // CSS (.name[data-fact]::after), so the name, its accessible name
        // and the List's chips stay as they are.
        data-fact={fact ?? undefined}>
        {faceName(item.name, nameNode)}
      </span>
      {mark ? <TileFor text={item.recommendedFor ?? null} /> : null}
      <TileFacts
        chips={chips}
        cost={item.cost}
        pick={Boolean(item.landmark)}
        widelyUsed={isWidelyUsed(item)}
        where={where}
      />
      <TileLine text={item.summary ?? null} />
    </>
  );
}

/** The id of the full recommendation in a pick's card. The summary's
 * aria-describedby reads it after the concise name, including when the native
 * card is closed. It is not duplicated or clipped on the tile face. */
function landscapeWhyId(id: string): string {
  // `why-<map>-<id>` on all three maps, outside the namespaces an entry's
  // own address uses (#landscape-entry-, #learn-, #person-).
  return `why-landscape-${id}`;
}

/** The wide preview's room: twenty ordinary names (plugins/lib/fold-rule.js, which
 * also decides when a shelf is short enough to show whole). Featured entries
 * remain separate; the native fold retains the full shelf. */
const FOLD_SHOWN = FOLD_WIDE.room;

/** A typed search that leaves this many or fewer is answered as results. */
const RESULTS_MAX = 60;

/** Situation doors Start here shows on a phone before "4 more situations". */
const PHONE_DOORS = 4;

/** Focus the first name the fold revealed, without scrolling: a keyboard
 * reader continues from there. On a phone that is the first preview name past
 * the phone's share, unless a fragment already revealed it; otherwise use the
 * first name in the fold. */
function focusFirstRevealed(scope: HTMLElement): void {
  const phone = window.matchMedia(`(max-width: ${FOLD_PHONE_MAX_WIDTH}px)`).matches;
  const tail = scope.querySelector<HTMLElement>(':scope > details > ul > li');
  const first = phone && !scope.querySelector(':target')
    ? scope.querySelector<HTMLElement>(':scope > ul > li[data-phone-rest]') ?? tail
    : tail;
  first?.querySelector<HTMLElement>('summary')?.focus({preventScroll: true});
}

/** One tile plus its server-rendered quick card. Native details/summary keeps
 * every fact and destination operable without JavaScript; click and keyboard
 * activation with one-at-a-time state are progressive enhancement only.
 *
 * The face is this page's map tile (LandscapeTileFace: a logo and a one-line
 * name, a pick larger with its reason, words added as a search narrows the
 * map); the card anatomy is the maps' shared family (src/components/MapTile). */
const Tile = memo(function Tile({
  item,
  open,
  setOpenId,
  shelfKey,
  shelfLabel,
  pillar,
  similar,
  compareSelected,
  compareFull,
  onToggleCompare,
  passed = false,
  today = null,
  variant = 'map',
  where = null,
}: {
  item: LandscapeItem;
  open: boolean;
  setOpenId: Dispatch<SetStateAction<string | null>>;
  shelfKey?: string;
  shelfLabel?: string;
  pillar: string;
  /** Up to three neighbours in the same list — only for the open card. */
  similar: readonly LandscapeItem[] | null;
  compareSelected: boolean;
  compareFull: boolean;
  onToggleCompare: (id: string) => void;
  /** The row's dated window is over on the reader's clock. */
  passed?: boolean;
  /** The reader's day, for a row with a date only (ShelfEntries), so that its
   * arrival after mount re-renders the ~90 dated tiles and no other. */
  today?: string | null;
  /** `start`: a suggested starting point in Start here (LandscapeTileFace). */
  variant?: 'map' | 'start';
  /** Where the row lives ("Tools › Chat assistants"), for a row lifted into
   * "Names that match" above the map. */
  where?: string | null;
}): ReactNode {
  const evidenceAnchor = `landscape-entry-${item.id}`;
  useBrokenLinks().collectAnchor(evidenceAnchor);
  const facts = item.facts;
  const onSite = item.onSite;
  // The derived relationship lines. "By" is folded into "Made by" when the
  // page already says one individual made it — two lines naming the same fact
  // is the duplication this card has spent a year removing.
  const people = item.by ?? [];
  const byMerged = item.madeBy === 'individual' && people.length > 0;
  const startQuestion = item.routeStart && shelfKey ? START_QUESTION.get(`${shelfKey}/${item.id}`) : undefined;
  const glyph = glyphForShelf(shelfKey);
  const peopleLinks =
    people.length > 0 ? (
      <>
        {people.map((person, index) => (
          <Fragment key={person.id}>
            {index > 0 && ', '}
            <Link to={`/people#person-${person.id}`}>{person.name}</Link>
          </Fragment>
        ))}
        {item.byMore ? ` +${item.byMore} more` : null}
      </>
    ) : null;
  // "Who it suits" printed skills as words. Each one has its own page under
  // /docs/skills, so they are links now — the one place on the card where a
  // reader can go from "this uses debugging with AI" to learning it.
  const fitText = audienceLine({...item, skills: null});
  const hasFit = fitText !== AUDIENCE_MISSING;
  const skillLinks = (item.skills ?? []).map((key, index) => (
    <Fragment key={key}>
      {index > 0 && ', '}
      <Link to={`/docs/skills/${key}`}>{SKILL_LABELS[key] ?? key}</Link>
    </Fragment>
  ));
  // "Skills it uses:" is for an opportunity that ASKS for skills — a
  // hackathon, a fellowship, a grant. The free-training shelf sits in the
  // same pillar but is courses and bootcamps that TEACH them, so it keeps the
  // learning wording. ShelfLandscape draws the same line.
  const opportunity = shelfKey
    ? PILLAR_FOR_SHELF[shelfKey] === 'opportunities' &&
      shelfKey !== 'sponsored-training' &&
      shelfKey !== 'bootcamps-apprenticeships'
    : false;
  // "all N" goes on whichever of the two lines renders last, and counts both:
  // /learning?about=<id> lists teaching material and studies together.
  const aboutAll = item.aboutCount ? (
    <>
      {' · '}
      <Link to={`/learning?about=${encodeURIComponent(item.id)}`}>
        <Translate id="landscape.card.aboutAll" values={{count: item.aboutCount}}>
          {'all {count} on the Learning map →'}
        </Translate>
      </Link>
    </>
  ) : null;
  // Every card states its cost, including Free. Treating a MISSING cost as
  // "free" made absence carry meaning: a reader could not tell free from
  // unknown from a data error. (The TILE shows Free only on Tools, where cost
  // is the fact that varies; its accessible name always says it.)
  const costLabel = item.cost
    ? COST_LABELS[item.cost] ?? item.cost
    : COST_LABELS.unknown;
  // A deadline or closing date still ahead says "Closes" and the day, in the
  // tile chip's words (mapStatusText); every other lifecycle keeps its label.
  const closesOn =
    !passed && CLOSES_ON_DATE.has(item.lifecycle ?? '') && isoDay(item.lifecycleDate) !== null;
  // A cohort with a day: what the day is and whether it is behind the reader
  // (src/lib/dayWords.ts), the Opportunity Navigator's reading.
  const cohort = cohortDay(
    {lifecycle: item.lifecycle, lifecycleDate: item.lifecycleDate, means: item.cohortMeans, passedAtBuild: item.cohortPassed},
    today,
  );
  // The tile's status chip. On a TOOL, a 'check' status mostly flagged
  // version churn on healthy products (llama.cpp, vLLM, pgvector); the note
  // behind it stays on the card. A note that says the project itself is
  // archived, dormant or unmaintained keeps its chip. Resources and
  // opportunities keep it always: their status needs checking at the source
  // (a closed call with no next date, a frozen archive). The rule lives in
  // mapStatusText, shared with the other maps.
  const status = mapStatusText({
    pillar,
    lifecycle: item.lifecycle,
    lifecycleNote: item.lifecycleNote,
    lifecycleDate: item.lifecycleDate,
    passed,
    today,
    cohort: {means: item.cohortMeans, passedAtBuild: item.cohortPassed},
  });
  const lifecycleLabel = passed ? (
    <Translate id="landscape.life.passed">Date passed</Translate>
  ) : closesOn ? (
    <Translate id="landscape.life.closes">Closes</Translate>
  ) : cohort ? (
    // "Apply by 1 Dec 2026", "Closed 1 Nov 2026": the chip's word.
    cohort.word
  ) : item.lifecycle === 'check' && status ? (
    // The chip's words ("Status unclear"), so a tile and its card say one
    // thing; a tool with no chip keeps "Check current status".
    status
  ) : item.lifecycle && item.lifecycle !== 'open' ? (
    LIFECYCLE_LABELS[item.lifecycle]
  ) : null;
  // No fact chip on a map tile: browsing asks "what is there", and the cost,
  // the language and the status are what a Directory row (and the card, and
  // the accessible name) says. They are built here, printed only in `rows`.
  const chips = directoryChips(item, status);
  // Only what the record actually carries, in LINK_ORDER. An empty list
  // renders nothing at all — an "Evidence" row with no links behind it would
  // be the same shape-without-substance the data had before this shipped.
  const typedLinks: [string, string][] = LINK_ORDER.filter(
    (kind) => item.links?.[kind],
  ).map((kind) => [kind, item.links![kind]!] as [string, string]);
  const typedDestinations = new Set(
    typedLinks.map(([, url]) => normalizedDestination(url)),
  );
  const linkCandidates: [string, string][] = [
    ...(item.officialUrl ? [['official', item.officialUrl] as [string, string]] : []),
    ...(item.primarySourceUrl
      ? [['primary', item.primarySourceUrl] as [string, string]]
      : []),
    ...typedLinks,
  ];
  const seenDestinations = new Set<string>();
  const evidenceLinks = linkCandidates.filter(([kind, url]) => {
    const destination = normalizedDestination(url);
    // A declared typed label is more useful than "Official site" or
    // "Primary source" when both point to the same destination. This also
    // prevents duplicate anchors without inferring meaning from the URL.
    if (
      (kind === 'official' || kind === 'primary') &&
      typedDestinations.has(destination)
    ) {
      return false;
    }
    if (seenDestinations.has(destination)) {
      return false;
    }
    seenDestinations.add(destination);
    return true;
  });
  // The `region` and `application` facts are SYNTHESISED by
  // plugins/materials-index.js from access_region and access_account — the
  // same two front-matter fields the "Access:" line prints. One source of
  // truth, rendered once: when the Access line is showing, the facts list
  // drops its duplicate. Scoped to an exact string match on purpose, so a
  // hand-written region fact that says something else survives. The plugin
  // writes the account fact in this card's own words (ACCOUNT_TEXT, from
  // plugins/lib/account-words.js), so the match needs no copy of them.
  const accountFactValue = item.access?.account
    ? ACCESS_ACCOUNT_LABELS[item.access.account]
    : undefined;
  const factsWillRender =
    facts.length > 0 && !(item.external && shelfKey && SECTION_PAGE[shelfKey]);
  // THE SLICE, one level out. Deferred entries' dated facts live on their
  // section page, and the rest of the card — topics, device, cost row, check
  // dates, typed source list — is rendered here only while it is OPEN.
  // MEASURED 2026-09-08: the closed card bodies were 4,968 of 6,681 KiB of
  // HTML (74%), and every one of those entries already renders a complete card
  // on another server-rendered page, so this removes bytes, not evidence.
  // `factsCount` is set by plugins/materials-index.js for exactly the entries
  // whose facts it moved out of this module, so it IS the deferral flag.
  // Since 2026-10-17 the same flag also trims the card's HEAD while it is
  // closed; what stays, and why, is written at `head` below.
  const deferCard = (item.factsCount ?? 0) > 0;
  const full = !deferCard || open;
  const deferredFactsCount = item.factsCount ?? facts.length;
  const sectionHref =
    shelfKey && SECTION_PAGE[shelfKey] ? `${SECTION_PAGE[shelfKey]}#shelf-entry-${item.id}` : undefined;
  const deferredEvidenceHref = deferCard ? sectionHref : undefined;
  // "Open <name>" opens the row's own page: a map-only row's homepage, a hub
  // row's `source:` (its canonical URL, CONTRIBUTING.md), as the entry page,
  // the shelf pages, Start here and /learning all do. It used to take the
  // first link left after the list above folded duplicates together, and a
  // source with a typed twin (pricing, repository, status) was folded into
  // it, so 18 of 277 hub rows opened their first DOCUMENTATION link instead
  // (2026-10-17): Gemini CLI an installation page rather than its repository,
  // Firebase an export guide rather than its pricing page, NASA Space Apps a
  // FAQ rather than its home page. scripts/validate-build.mjs holds the two
  // buttons to the same address.
  const primaryLink =
    item.officialUrl ?? item.primarySourceUrl ?? evidenceLinks[0]?.[1] ?? undefined;
  const regionDuplicated =
    factsWillRender &&
    facts.some(
      (fact) => fact.kind === 'region' && fact.value === item.access?.region,
    );
  const accountDuplicated =
    factsWillRender &&
    facts.some(
      (fact) => fact.kind === 'application' && fact.value === accountFactValue,
    );

  const factCheckDates = [...new Set(facts.map((fact) => fact.checked))];
  const sharedFactChecked =
    item.factsChecked ??
    (factCheckDates.length === 1 ? factCheckDates[0] : null);
  const exactAccessCountries = item.access?.countries ?? [];
  const exactAccessLabel =
    exactAccessCountries.length === 0 ? null : exactCountriesText(exactAccessCountries);

  const landmark = Boolean(item.landmark);
  // Drawn logo-forward on the map (landscapeFilter's isMark: Featured only).
  // Start here draws every one the same way, as a row with who it is for.
  const mark = variant === 'map' && isMark(item);
  const standard = buildStandardCard(item);
  const contentLanguage = (item.languageCodes ?? []).find((code) => code !== 'en');
  const nameNode = (
    <EntryName
      name={item.name}
      homepage={item.officialUrl ?? undefined}
      id={item.id}
      contentLanguage={contentLanguage}
    />
  );
  // Badges live inside the summary, so the computed accessible name would run
  // words together ("Amazon Q DeveloperClosingPaid"). An explicit label keeps
  // the chips visible and gives assistive tech a sentence in the same words,
  // plus what a sighted reader gets from size. CHANGED 2026-10-31 (terms
  // round): size means Featured and nothing else, so the name says
  // "featured" exactly for a Featured row (mapTileLabel), and "widely used"
  // for a row with a sourced usage number, which a Directory row and the
  // card say in words and no size says.
  // The languages as "also in …" beside English (languageLabelPhrase): the
  // shared words listed only the non-English ones, which sounded as if the
  // entry were only in those.
  // CHANGED 2026-11-12 (review round 2): the quiet fact after the name is
  // drawn by CSS inside the summary, so this label is all a screen reader
  // hears; it now says who may apply, "rolling" and a resource's form too.
  const quiet = quietParts(item, pillar, shelfKey, {status, passed, closesOn, cohort}, mark || variant === 'start');
  const accessibleName = mapTileLabel(
    item.name,
    [
      ...mapLabelWords({status, cost: item.cost, languageCodes: null}),
      languageLabelPhrase(item.languageCodes, (code) => languageNames(code).english),
      ...quietLabelWords(quiet),
      isWidelyUsed(item) ? 'widely used' : null,
    ],
    landmark,
  );
  const languageWords = (item.languageCodes ?? []).map((code) => LANGUAGE_LABELS[code] ?? code);
  // "Made by GitHub" (linked to /made-by/github) where the row is a product
  // company's and the organization registry lists its page, as the entry page one click on says;
  // otherwise "Made by a university", the made_by phrase (MapTile/maker.tsx).
  const maker = item.madeBy ? <MadeBy onSite={onSite} madeBy={item.madeBy} /> : null;
  // What it is: its shelf, who publishes it, and who makes it.
  const what = (
    <>
      {shelfLabel}
      {byMerged ? (
        <>
          {' · '}
          <Translate id="landscape.card.madeByPeople" values={{people: peopleLinks}}>
            {'Made by {people}'}
          </Translate>
        </>
      ) : (
        <>
          {maker ? <>{' · '}{maker}</> : ''}
          {peopleLinks ? (
            <>
              {' · '}
              <Translate id="landscape.card.by" values={{people: peopleLinks}}>
                {'By {people}'}
              </Translate>
            </>
          ) : null}
        </>
      )}
    </>
  );
  // THE CLOSED CARD of a deferred row carries what a reader opens it for, and
  // nothing the reader already has. Without JavaScript the browser opens a
  // card from the server HTML, so a closed deferred card IS the whole card
  // such a reader gets here: what the row is (its purpose), what it asks of
  // them (the fact strip: cost, account, language, level), the thing itself
  // (Open) and its evidence (Evidence, to the section page that renders this
  // row's card in full). no-javascript.spec.ts asserts the purpose, Open and
  // Evidence, with the name on the tile. The shelf · maker line and the Guide
  // button repeat that section page's card, so they render only when the card
  // opens, from the item this page already holds: no fetch, and a reader with
  // JavaScript gets the same open card as before.
  // ONE THING STAYS: A PICK'S BLOCK. The face carries only the name and logo;
  // the full recommendation and "Recommended for" belong in the card, and a
  // recommendation without its scope is what validate-landscape.mjs refuses.
  // Without it, all 74 deferred picks opened without JavaScript said why but
  // not who they are for. no-javascript.spec.ts asks every pick for both.
  // CHANGED 2026-10-31: the closed card no longer repeats a pick's name, or a
  // "U. …" tile's: no face cuts a name any more (the Map prints every name
  // in full), so the name line would only say it twice.
  // An opportunity's eligibility sentence, shown under its cost line once the
  // card is whole (see the head below); the Access line further down then
  // leaves it out, so it is said once. A tool's recorded region too (round 4,
  // r4p-landscape-tool-sheet-hides-limits: the owner's rule that limits are
  // immediately discoverable), labelled in the tool header's words.
  const whoWhere =
    full && (pillar === 'opportunities' || pillar === 'tools') && item.access?.region
      ? item.access.region
      : null;
  const accessParts = item.access
    ? [
        regionDuplicated || whoWhere ? null : item.access.region,
        item.access.account && !accountDuplicated
          ? ACCESS_ACCOUNT_LABELS[item.access.account] ?? item.access.account
          : null,
        exactAccessLabel,
      ].filter((part): part is string => Boolean(part))
    : [];
  // As before for every other card; with the sentence moved up, the line
  // stays only for what is left (the account, the countries, the source).
  // A tool whose region fact below already carries that source keeps its
  // fold as it was (round 4): no line left saying only "source".
  const showAccessLine = whoWhere
    ? accessParts.length > 0 ||
      (Boolean(item.accessEvidenceUrl) && !(pillar === 'tools' && regionDuplicated))
    : !(regionDuplicated && accountDuplicated && !exactAccessLabel);
  // THE CARD, IN ONE ORDER (whole-site round, 2026-11-11; DESIGN.md §4): what
  // it is, what it costs, who can use it and at what level, the way to it
  // (Open, Our guide, Evidence), why it is Featured, what on this site
  // connects to it, and last one line saying when we checked, which unfolds
  // the sources and the per-fact dates. The same order on category pages
  // (src/components/ShelfLandscape).
  const head = (
    <>
      {full && <MapCardHead name={nameNode} what={what} />}
      {item.summary && <p className={styles.cardSummary}>{standard.purpose}</p>}
      <MapFactStrip
        // The open card (the popover, the phone sheet) prints the cost word as
        // the site's CostLabel (round 3, convention 5). A closed card keeps
        // the plain line: the server renders every card closed, and the map's
        // element budget prices each one (landscape-filters.spec.ts).
        cost={
          open
            ? {key: item.cost, words: COST_TEXT[item.cost ?? 'unknown'] ?? 'Cost unknown', note: item.costNote}
            : undefined
        }
        facts={[
          // Qualify the cost before Open, including the compact no-script
          // card. Reuse the existing strip, so closed tiles gain no elements.
          open
            ? null
            : (COST_TEXT[item.cost ?? 'unknown'] ?? 'Cost unknown') +
              (item.costNote ? ` — ${item.costNote}` : ''),
          item.access?.account && item.access.account !== 'unknown'
            ? ACCESS_ACCOUNT_LABELS[item.access.account]
            : null,
          languageWords.length > 0
            ? languageWords.length > 3
              ? `${languageWords.slice(0, 3).join(', ')} +${languageWords.length - 3}`
              : languageWords.join(', ')
            : null,
          item.level ? LEVEL_SHORT[item.level] ?? item.level : null,
        ]}
      />
      {/* WHO AND WHERE, right after the cost line (round 2, SITE-REVIEW
          item 5): an opportunity's eligibility sentence, in the record's
          words and labelled as Closing soon and the Navigator label it, before
          the buttons and the long text. It was the last line of the card,
          under "More details and sources" and below the card's own scroll.
          Only on an open card (or a full one): a closed deferred card is the
          compact no-script card the HTML budget is priced on, and its
          Evidence link opens the section page, which prints the same line.
          A tool with a recorded region prints it here as well, as "Who can
          use it:" (round 4), where it sat in the fold. */}
      {whoWhere && (
        <p className={styles.cardWho} data-who-where="">
          <strong>
            {pillar === 'tools' ? (
              <Translate id="landscape.card.whoCanUse">Who can use it:</Translate>
            ) : (
              <Translate id="landscape.card.whoWhere">Who and where:</Translate>
            )}
          </strong>{' '}
          {whoWhere}
        </p>
      )}
      {full && pillar === 'opportunities' && !whoWhere && (
        // Unknown is not "anyone": an opportunity with no recorded
        // eligibility says so, rather than saying nothing.
        <p className={styles.cardWho} data-who-where="unrecorded">
          <strong>
            <Translate id="landscape.card.whoWhere">Who and where:</Translate>
          </strong>{' '}
          <Translate id="landscape.card.whoUnrecorded">not recorded here. Check the official page.</Translate>
        </p>
      )}
      {/* What state it is in (closing, a deadline, retired, unclear), before
          the buttons: it sat in the fold under them. */}
      {full && lifecycleLabel && (
            <p className={styles.cardLifecycle}>
              <strong>{lifecycleLabel}</strong>
              {item.lifecycleDate && (
                <>
                  {/* "Closes 20 Oct 2026" and "Date passed 20 Oct 2026" read
                      as one phrase; any other label is followed by the
                      recorded date, which may be a start or an end — so a
                      dash, as the shelf card has it, never "Starts on set
                      dates 29 Nov". */}
                  {closesOn || passed || cohort ? ' ' : ' — '}
                  <time dateTime={isoDay(item.lifecycleDate) ?? undefined}>
                    {recordedDateText(item.lifecycleDate)}
                  </time>
                </>
              )}
              {passed || cohort?.passed ? (
                // The note was written before the date and speaks in its
                // present tense; say what the date means now, and keep the
                // note as what it was.
                <>
                  {' — '}
                  {item.lifecycle === 'closing' ? (
                    // A service being shut down has no "next one".
                    <Translate id="landscape.card.closingPassed">
                      the service may have shut down — check the official page.
                    </Translate>
                  ) : (
                    <Translate id="landscape.card.passed">
                      check the official page for the next round.
                    </Translate>
                  )}
                  {item.lifecycleNote && (
                    <>
                      {' '}
                      <Translate id="landscape.card.passedNote">Our earlier note:</Translate>{' '}
                      {item.lifecycleNote}
                    </>
                  )}
                </>
              ) : (
                item.lifecycleNote && <> — {item.lifecycleNote}</>
              )}
              {item.lifecycleEvidence && (
                <>
                  {' · '}
                  <a
                    href={item.lifecycleEvidence.url}>
                    <Translate id="landscape.card.lifecycleSource">source</Translate>
                  </a>{' '}
                  <time dateTime={item.lifecycleEvidence.checked}>
                    {recordedDateText(item.lifecycleEvidence.checked)}
                  </time>
                </>
              )}
              {item.replacedBy && (
                // In the lifecycle line, not beside it: "retired" and "what
                // took its place" are one fact.
                <>
                  {' · '}
                  <Translate id="landscape.card.replacedBy">Replaced by</Translate>{' '}
                  <Link to={item.replacedBy.href}>{item.replacedBy.name}</Link>
                </>
              )}
            </p>
      )}
      <MapActions
        open={primaryLink ? {href: primaryLink, label: `Open ${item.name}`} : null}
        guide={full && onSite[0] ? {href: onSite[0].permalink, label: 'Our guide'} : null}
        // The deferred card's route to its evidence, and every other card's
        // route to the shelf page that carries the same row in full.
        evidence={sectionHref ? {href: sectionHref, label: 'Evidence'} : null}
      />
      {item.landmark && (
        <div id={landscapeWhyId(item.id)}>
          <MapWhyPick
            label={<Translate id="landscape.card.landmark">Why we feature it:</Translate>}
            reason={item.landmark}
            recommendedFor={item.recommendedFor}
            reviewed={item.landmarkReviewed}
          />
        </div>
      )}
    </>
  );

  const cardRef = useRef<HTMLDivElement | null>(null);
  const summaryRef = useRef<HTMLElement | null>(null);
  // `scripted` is what makes the no-JS claim honest: the drawer and the sheet
  // only exist once JavaScript has run, so a reader without it keeps an
  // in-flow card.
  const scripted = open && pageMounted;
  // In the drawer and the phone sheet the sources wait behind their one line;
  // an in-flow card (no JavaScript, or a browser without the Popover API)
  // keeps them open.
  const foldSources = scripted && typeof HTMLElement.prototype.showPopover === 'function';
  // The latest day anything on this card was checked.
  const checkedOn =
    [
      item.lastChecked,
      item.accessChecked,
      item.languageChecked,
      item.linksChecked,
      item.factsChecked,
      item.lifecycleEvidence?.checked,
      ...facts.map((fact) => fact.checked),
    ]
      .map((day) => isoDay(day))
      .filter((day): day is string => Boolean(day))
      .sort()
      .at(-1) ?? null;
  // Previous / Next within the list this card sits in: its shelf on the Map
  // and in the List, "Names that match", or an area of Featured entries.
  // Read from the page when the card opens, so no tile carries its
  // neighbours as props.
  const [ends, setEnds] = useState({previous: false, next: false});
  const neighbours = () => {
    const details = cardRef.current?.parentElement;
    return details ? cardNeighbours(details, ENTRY_LIST, 'details[data-landscape-id]') : {previous: null, next: null};
  };
  const step = (direction: 'previous' | 'next') => {
    const target = neighbours()[direction];
    const id = target?.dataset.landscapeId;
    if (!target || !id) return;
    // The next name may be behind its shelf's "Show all N".
    unfoldFor(target);
    steppedTo = direction;
    setOpenId(id);
    if (!isPhoneCard()) target.querySelector('summary')?.scrollIntoView({block: 'nearest'});
  };
  // When the card opens: which steps exist, and where focus goes. Chromium
  // SIGTRAPs on mouse-down text selection while the native summary still
  // holds focus, so focus moves into the card: to the step button that
  // brought the reader here, so Next can be pressed again, or to the card.
  // (The phone sheet owns its own focus.)
  useEffect(() => {
    if (!open) return;
    const found = neighbours();
    setEnds({previous: found.previous !== null, next: found.next !== null});
    const stepped = steppedTo;
    steppedTo = null;
    if (isPhoneCard()) return;
    const card = cardRef.current;
    const frame = window.requestAnimationFrame(() => {
      const button = stepped ? card?.querySelector<HTMLButtonElement>(`[data-map-card-step="${stepped}"]`) : null;
      if (button) button.focus({preventScroll: true});
      else cardRef.current?.focus({preventScroll: true});
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);
  return (
    <details
      id={evidenceAnchor}
      data-landscape-id={item.id}
      // The machine-readable half of the deferral, a bare marker:
      // validate-build.mjs checks this entry's provenance on its section page
      // instead of here, and that the tile's Evidence link goes there. The
      // address is that link's. Until 2026-11-12 the marker repeated it as its
      // value, about 66 characters more on each of 3,754 tiles.
      data-evidence-deferred={deferredEvidenceHref ? '' : undefined}
      className={styles.tileDetails}
      open={open}
      onBlur={(event) => {
        if (event.currentTarget.querySelector('[data-map-sheet]')) return;
        const next = event.relatedTarget as Node | null;
        // Moving focus to another tile is a handover, not a dismissal. The
        // card takes focus when it opens, so without this the blur closes
        // everything and the click that caused it opens nothing.
        const toAnotherTile =
          next instanceof Element &&
          next.closest('details[data-landscape-id] > summary') !== null;
        if (next && !event.currentTarget.contains(next) && !toAnotherTile) {
          setOpenId(null);
        }
      }}>
      <summary
        ref={summaryRef as React.RefObject<HTMLElement>}
        className={
          variant === 'start'
            ? `${styles.tile} ${styles.tileStart}`
            : mark
              ? `${styles.tile} ${styles.tileMark} ${styles.tilePick}`
              : styles.tile
        }
        aria-label={accessibleName}
        aria-describedby={landmark ? landscapeWhyId(item.id) : undefined}
        onClick={(event) => {
          // With JS, keep one card open at a time. Without JS this handler is
          // absent and the browser's native details toggle remains complete.
          event.preventDefault();
          setOpenId(open ? null : item.id);
        }}>
        <LandscapeTileFace
          item={item}
          nameNode={nameNode}
          mark={mark}
          chips={chips}
          glyph={glyph}
          fact={quietFact(quiet)}
          variant={variant}
          where={where}
        />
      </summary>
      <div
        ref={cardRef}
        className={styles.card}
        data-standard-card
        tabIndex={-1}>
        {open && <MapCardClose close={() => setOpenId(null)} title={item.name} />}
        {head}
        {full && (
          <>
            {isWidelyUsed(item) && item.adoption && ADOPTION_SIGNAL_LABELS[item.adoption.signal] && (
              // "Widely used" with its number and the page it comes from
              // (terms round, 2026-10-31): the owner's rule that the words
              // describe verified adoption evidence and nothing else. A
              // Directory row says the same word beside its facts; the face
              // never draws it larger (isMark).
              <p className={styles.cardChecked} data-widely-used="">
                <Translate id="landscape.card.widelyUsed">Widely used:</Translate>{' '}
                <a href={item.adoption.evidence.url}>
                  {/* Number first, then its unit. */}
                  {item.adoption.signal === 'survey-share-percent'
                    ? `${item.adoption.value.toLocaleString('en')}${ADOPTION_SIGNAL_LABELS[item.adoption.signal]}`
                    : `${item.adoption.value.toLocaleString('en')} ${ADOPTION_SIGNAL_LABELS[item.adoption.signal]}`}
                </a>{' '}
                {/* The day in words, as every other date on the card
                    ("checked 27 Aug 2026"); it printed "(as of 2026-08-20)". */}
                <Translate
                  id="landscape.card.adoptionChecked"
                  values={{
                    checked: (
                      <time dateTime={item.adoption.evidence.checked}>
                        {recordedDateText(item.adoption.evidence.checked)}
                      </time>
                    ),
                  }}>
                  {'(as of {checked})'}
                </Translate>
              </p>
            )}
            {item.routeStart && (
              // Disclosure, not a badge: it says who made the choice and, since
              // round 3, for which question — the shelf route whose authored
              // starts name this row. Starts order a list; they are not drawn.
              // CHANGED 2026-10-31 (terms round): "Suggested starting point",
              // the owner's words for a recommendation made for a particular
              // need, and said whether or not the row also has a usage number.
              // The `!item.adoption` guard came from the old shortlist, which
              // mixed starts with measured rows; the two are separate signals.
              <p className={styles.cardChecked} data-card-start="">
                {startQuestion ? (
                  <Translate id="landscape.card.routeStartFor" values={{question: startQuestion}}>
                    {'Suggested starting point for “{question}”'}
                  </Translate>
                ) : (
                  <Translate id="landscape.card.routeStart">
                    {'A suggested starting point in this group.'}
                  </Translate>
                )}
              </p>
            )}
            {/* ONE CLUSTER for everything on this site that connects to the row,
                each line only when it has something in it. Plain links, no
                data-link-kind — the provenance gate in validate-build.mjs counts
                those, and none of these is a source for a claim on this card. */}
            {(item.aboutRows ?? []).length > 0 && (
              <p className={styles.cardMentions}>
                <Translate id="landscape.card.about">About:</Translate>{' '}
                {joinedLinks(item.aboutRows ?? [])}
              </p>
            )}
            {(item.learn ?? []).length > 0 && (
              <p className={styles.cardMentions}>
                <Translate id="landscape.card.learnIt">Learn it:</Translate>{' '}
                {joinedLinks(item.learn ?? [])}
                {(item.evidence ?? []).length === 0 && aboutAll}
              </p>
            )}
            {(item.evidence ?? []).length > 0 && (
              <p className={styles.cardMentions}>
                <Translate id="landscape.card.evidence">Evidence:</Translate>{' '}
                {joinedLinks(item.evidence ?? [])}
                {aboutAll}
              </p>
            )}
            {(item.mentionedIn ?? []).length > 0 && (
              <p className={styles.cardMentions}>
                <Translate id="landscape.card.mentionedIn">Mentioned in:</Translate>{' '}
                {joinedLinks(
                  (item.mentionedIn ?? []).map((page) => ({href: page.permalink, name: page.title})),
                )}
              </p>
            )}
            {/* The same row on the other maps: a live Resources row is on the
                learning map, at its own address. */}
            {pillar === 'resources' && isLive(item) && (
              <MapLinkLine
                label="On other maps:"
                links={[{href: `/learning#learn-${item.id}`, label: 'the Learning map'}]}
              />
            )}
            {/* The next rows of the list this card sits in (its question's
                sub-group, or its shelf), in the list's own order. No likeness
                is measured, so it says what they are, as the Learning map's
                card does ("Also in this route:"); it said "Similar:" until
                the refinement of 2026-10-27. */}
            {similar && similar.length > 0 && (
              <MapLinkLine
                label="Also in this group:"
                links={similar.map((other) => ({
                  href: `#landscape-entry-${other.id}`,
                  label: other.name,
                  external: true,
                }))}
              />
            )}
            {open && (
              <p className={styles.compareAction}>
                <button
                  type="button"
                  className={styles.compareToggle}
                  aria-pressed={compareSelected}
                  disabled={!compareSelected && compareFull}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onToggleCompare(item.id);
                  }}>
                  {compareSelected
                    ? translate(
                        {
                          id: 'landscape.compare.removeNamed',
                          message: 'Remove {name} from compare',
                        },
                        {name: item.name},
                      )
                    : translate(
                        {
                          id: 'landscape.compare.addNamed',
                          message: 'Add {name} to compare',
                        },
                        {name: item.name},
                      )}
                </button>
              </p>
            )}
          </>
        )}
        {full && (
          // ONE LINE FOR WHEN WE CHECKED, which unfolds where each claim can be
          // checked and the day each was (it was four date stamps down the
          // card: "Reviewed", "Cost … checked", "Facts checked", "Links
          // checked"). Open in the server HTML and wherever the card stays in
          // the flow, so a reader without JavaScript gets every source; closed
          // in the drawer and the phone sheet until asked for.
          <details data-map-card-more="" open={!foldSources}>
          <summary>
            {checkedOn ? (
              <Translate
                id="landscape.card.checkedSources"
                values={{date: <time dateTime={checkedOn}>{recordedDateText(checkedOn)}</time>}}>
                {'Checked {date} · sources and details'}
              </Translate>
            ) : (
              <Translate id="landscape.card.sources">Sources and details</Translate>
            )}
          </summary>
          {evidenceLinks.length > 0 && (
            <p className={styles.cardLinks}>
              <Translate id="landscape.card.sourcesAndLinks">
                Sources and links:
              </Translate>{' '}
              {evidenceLinks.map(([kind, url], index) => (
                // Fragment, not <span>: keeps the <a> a direct child of the <p>.
                <Fragment key={kind}>
                  {index > 0 && ' · '}
                  <a
                    href={url}
                    data-link-kind={kind}>
                    {LINK_LABELS[kind]}
                  </a>
                </Fragment>
              ))}
            </p>
          )}
          {item.cost && (
            <p className={styles.cardChecked}>
              <Translate id="landscape.card.costLabel">Cost:</Translate>{' '}
              {item.costEvidenceUrl ? (
                <a
                  href={item.costEvidenceUrl}
                  data-fact-kind="cost">
                  {costLabel}
                </a>
              ) : (
                costLabel
              )}
              {item.lastChecked && (
                <>
                  {' · '}
                  <Translate id="landscape.card.checkedLabel">checked</Translate>{' '}
                  <time dateTime={item.lastChecked}>{recordedDateText(item.lastChecked)}</time>
                </>
              )}
            </p>
          )}
          {item.access && showAccessLine && (
            <p className={styles.cardChecked}>
              {/* Joined, not prefixed. Prefixing each fragment with " · " left
                  47 tiles reading "Access: · Exact eligibility: Turkey" once the
                  first two fragments were deduplicated away. The countries
                  read "Countries: Turkey" (exactCountriesText). With the
                  eligibility sentence moved up to "Who and where" (round 2),
                  a line left with only its source says whose source it is. */}
              <strong>
                {accessParts.length > 0 ? 'Access:' : pillar === 'tools' ? 'Who can use it:' : 'Who and where:'}
              </strong>{' '}
              {accessParts.join(' · ')}
              {item.accessEvidenceUrl && (
                <>
                  {accessParts.length > 0 ? ' · ' : ''}
                  <a href={item.accessEvidenceUrl} data-fact-kind="access">
                    source
                  </a>
                </>
              )}
              {item.accessChecked && (
                <>
                  {' '}
                  <time dateTime={item.accessChecked}>{recordedDateText(item.accessChecked)}</time>
                </>
              )}
            </p>
          )}
          {(item.languageCodes ?? []).length > 0 && (
            <p className={styles.cardChecked}>
              <strong>Languages:</strong>{' '}
              {languageWords.join(', ')}
              {item.languageEvidenceUrl && (
                <>
                  {' · '}
                  <a
                    href={item.languageEvidenceUrl}
                    data-fact-kind="learning-language">
                    source
                  </a>
                </>
              )}
              {item.languageChecked && (
                <>
                  {' '}
                  <time dateTime={item.languageChecked}>{recordedDateText(item.languageChecked)}</time>
                </>
              )}
            </p>
          )}
          {/* THE SLICE. Map-only entries whose shelf has a section page link
              to it for their dated facts; hub-backed entries keep them here,
              because scripts/validate-build.mjs requires each declared claim
              source to be anchored on this page. */}
          {deferredFactsCount > 0 && item.external && shelfKey && SECTION_PAGE[shelfKey] && (
            <p className={styles.cardChecked}>
              <Link to={`${SECTION_PAGE[shelfKey]}#shelf-entry-${item.id}`}>
                {/* The section page by its shelf's name: "2 more facts on the
                    Coding agents page", not "the section page". */}
                {deferredFactsCount === 1 ? (
                  <Translate id="landscape.card.factElsewhere" values={{shelf: shelfLabel}}>
                    {'1 more fact on the {shelf} page'}
                  </Translate>
                ) : (
                  <Translate
                    id="landscape.card.factsElsewhere"
                    values={{count: deferredFactsCount, shelf: shelfLabel}}>
                    {'{count} more facts on the {shelf} page'}
                  </Translate>
                )}
              </Link>
              {sharedFactChecked && (
                <>
                  {' · '}
                  <Translate id="landscape.card.factsCheckedLabel2">checked</Translate>{' '}
                  <time dateTime={sharedFactChecked}>{recordedDateText(sharedFactChecked)}</time>
                </>
              )}
            </p>
          )}
          {factsWillRender && (
            <>
              <dl className={styles.cardFacts}>
                {facts.map((fact) => (
                  <Fragment key={fact.kind}>
                    <dt>{FACT_LABELS[fact.kind] ?? humanize(fact.kind)}</dt>
                    <dd>
                      {['software-openness', 'model-openness'].includes(fact.kind)
                        ? humanize(fact.value)
                        : fact.value}{' '}
                      <a
                        href={fact.url}
                        data-fact-kind={fact.kind}>
                        <Translate id="landscape.card.factSource">source</Translate>
                      </a>
                      {!sharedFactChecked && (
                        <>
                          {' '}
                          <time dateTime={fact.checked}>{recordedDateText(fact.checked)}</time>
                        </>
                      )}
                    </dd>
                  </Fragment>
                ))}
              </dl>
              {sharedFactChecked && (
                <p className={styles.cardChecked}>
                  <Translate id="landscape.card.factsCheckedLabel">
                    Facts checked
                  </Translate>{' '}
                  <time dateTime={sharedFactChecked}>{recordedDateText(sharedFactChecked)}</time>
                </p>
              )}
            </>
          )}
          {opportunity ? (
            <>
              {hasFit && (
                <p className={styles.cardTopics}>
                  <Translate id="landscape.card.audience">Who it suits:</Translate>{' '}
                  {fitText}
                </p>
              )}
              {skillLinks.length > 0 && (
                // A hackathon or a fellowship does not teach these; it asks for
                // them. Same links, the verb the reader needs.
                <p className={styles.cardTopics}>
                  <Translate id="landscape.card.skillsUsed">Skills it uses:</Translate>{' '}
                  {skillLinks}
                </p>
              )}
            </>
          ) : (
            (hasFit || skillLinks.length > 0) && (
              <p className={styles.cardTopics}>
                <Translate id="landscape.card.audience">Who it suits:</Translate>{' '}
                {hasFit && fitText}
                {hasFit && skillLinks.length > 0 && ' · '}
                {skillLinks}
              </p>
            )
          )}
          {/* Where it runs, and where the AI runs. Account, region,
              countries and language each have their own line above. */}
          {deviceLine(item) && (
            <p className={styles.cardChecked}>
              <Translate id="landscape.card.device">Where it runs:</Translate>{' '}
              {deviceLine(item)}
            </p>
          )}
          {(item.topics ?? []).length > 0 && (
            // Static text, not links: the filter is client-side state, and a
            // chip that looked like a link but did nothing without JavaScript
            // would be worse than a label.
            <p className={styles.cardTopics}>
              <Translate id="landscape.card.teaches">Topic:</Translate>{' '}
              {(item.topics ?? [])
                .map((key) => TOPIC_LABELS[key] ?? key)
                .join(' · ')}
            </p>
          )}
          {item.linksChecked && (
            <p className={styles.cardChecked}>
              <Translate id="landscape.card.linksCheckedLabel">
                Links checked
              </Translate>{' '}
              <time dateTime={item.linksChecked}>{recordedDateText(item.linksChecked)}</time>
            </p>
          )}
          {/* The address of this card, to copy or send. Rendered only while
              open: 3,244 copies in the server HTML would cost about 300 KB for
              one link per reader. */}
          {open && (
            <p className={styles.cardChecked}>
              <a href={`#${evidenceAnchor}`}>
                <Translate id="landscape.card.selfLink">Link to this card</Translate>
              </a>
            </p>
          )}
          </details>
        )}
        {open && (
          <MapCardNav
            onPrevious={ends.previous ? () => step('previous') : null}
            onNext={ends.next ? () => step('next') : null}
          />
        )}
      </div>
    </details>
  );
});

/**
 * WHAT A PREVIEW MAY SHOW BEFORE THE READER'S CLOCK IS KNOWN. A dated window
 * (a deadline, a closing service) counts as open on the server, on the first
 * paint and without JavaScript, and the reader's clock withdraws the ones
 * that have passed after mount.
 *
 * CHANGED 2026-11-11 (whole-site round, audit/landscape.md problem 3). Until
 * then a dated window was withheld until the clock was known, so every
 * dated Featured entry and overview name joined its preview AFTER hydration:
 * the Opportunities pillar grew by 131px on a phone and 238px on a desktop
 * under a reader who was already in it, and a tap could land on the row that
 * slid under the finger. The server still invents no date: each such name
 * now prints its day with the year ("closes 30 Nov 2026", quietFact), so a
 * reader without JavaScript can judge it, and a page built today moves
 * nothing when it hydrates. A cohort, a closed call and an unclear status
 * stay out of previews as before (previewAvailable).
 */
const NO_CLOCK_DAY = '1970-01-02';

function inPreview(item: LandscapeItem, today: string | null, pillar: string): boolean {
  return previewAvailable(item, today ?? NO_CLOCK_DAY, pillar);
}

/** One shelf's entries in one row-major grid: its Featured entries lead,
 * then its names. The overview selects ordinary representatives
 * independently of task starts. Uncertain availability stays in the complete
 * fold. Keyboard order is screen order.
 * Props stay stable while raw input or search loading/failure
 * changes; an applied query or filter gives the board new item arrays. */
const ShelfEntries = memo(function ShelfEntries({
  items,
  overview,
  openId,
  setOpenId,
  shelfKey,
  shelfLabel,
  pillar,
  filtering,
  compareIds,
  onToggleCompare,
  today = null,
}: {
  items: readonly LandscapeItem[];
  overview: readonly string[];
  openId: string | null;
  setOpenId: Dispatch<SetStateAction<string | null>>;
  shelfKey: string;
  shelfLabel: string;
  pillar: string;
  filtering: boolean;
  compareIds: readonly string[];
  onToggleCompare: (id: string) => void;
  /** The reader's date (YYYY-MM-DD), set after mount; null on the server. */
  today?: string | null;
}): ReactNode {
  const compareFull = compareIds.length >= COMPARE_MAX;
  // Where the fold's control was on the screen when the reader pressed it.
  const foldPressedAt = useRef<number | null>(null);
  const tiers = splitTiers(items);
  const deferredMarks = filtering ? [] : tiers.marks.filter((item) => !inPreview(item, today, pillar));
  const marks = filtering ? tiers.marks : tiers.marks.filter((item) => inPreview(item, today, pillar));
  const names = [...deferredMarks, ...tiers.names];
  // Nothing folds once the page is narrowed to labelled rows (`filtering`):
  // the reader has narrowed, and wants to see what survived.
  //
  // Otherwise the shelf's reviewed overview leads (available names only, in
  // authored order) and the rest follow in directory order. How many show is
  // plugins/lib/fold-rule.js: a shelf that fits, or whose fold would hide only a
  // few names, shows whole; the phone shows a prefix of the wide preview.
  const selected = new Set(overview);
  const lead = filtering
    ? []
    : tiers.names.filter((item) => selected.has(item.id) && inPreview(item, today, pillar));
  const leadIds = new Set(lead.map((item) => item.id));
  // After the lead, the directory in name order, with withdrawn, closed and
  // quiet rows last: a short shelf now shows whole, and Void (archived)
  // should not sit between two live editors.
  const rest = names.filter((item) => !leadIds.has(item.id));
  const ordered = filtering
    ? names
    : [
        ...lead,
        ...rest.filter((item) => !directoryLast(item, pillar)),
        ...rest.filter((item) => directoryLast(item, pillar)),
      ];
  const plan = filtering
    ? {wide: ordered.length, phone: ordered.length}
    : foldPlan(ordered.length, Math.min(lead.length, FOLD_SHOWN));
  const preview = ordered.slice(0, plan.wide);
  const remaining = ordered.slice(plan.wide);
  const folds = plan.phone < ordered.length;
  // `lead`: a Featured entry at the head of the grid (data-map-lead), as
  // distinct from one held back among the names because its round is not
  // open (still data-map-pick: it is Featured wherever it sits).
  const cell = (item: LandscapeItem, phoneRest = false, lead = false) => (
    <li
      key={item.id}
      className={`${mapCellClass(false, false)} ${styles.tileWrap}`}
      data-map-pick={item.landmark ? '' : undefined}
      data-map-lead={lead ? '' : undefined}
      data-phone-rest={phoneRest ? '' : undefined}>
      <Tile
        item={item}
        open={openId === item.id}
        setOpenId={setOpenId}
        shelfKey={shelfKey}
        shelfLabel={shelfLabel}
        pillar={pillar}
        similar={openId === item.id ? items.filter((other) => other.id !== item.id).slice(0, 3) : null}
        compareSelected={compareIds.includes(item.id)}
        compareFull={compareFull}
        onToggleCompare={onToggleCompare}
        passed={datePassed(item, today)}
        today={item.lifecycleDate ? today : null}
      />
    </li>
  );
  return (
    <>
      {(marks.length > 0 || names.length > 0) && !folds && (
        <div className={styles.names} data-map-fold-scope="">
          <ul className={styles.nameGrid} role="list">
            {marks.map((item) => cell(item, false, true))}
            {ordered.map((item) => cell(item))}
          </ul>
        </div>
      )}
      {/* Names outside the preview live INSIDE the native <details>,
          so find-in-page reaches them (Chromium opens a
          closed <details> on a match, as it does for a #fragment), a reader
          without JavaScript opens it natively, and the Tab order is the screen
          order: the Featured entries, the flat preview, "Show all N", the
          rest. The preview is limited to available names; deferred
          Featured entries never leak into it. On a phone, preview names past
          the phone's share (data-phone-rest) hide by CSS while the fold is
          closed; when the wide screen shows the whole shelf, the fold is a
          phone-only control (data-phone-only) with nothing inside it.
          data-map-fold-scope and data-map-fold are the hooks unfoldFor()
          opens for a deep link. */}
      {names.length > 0 && folds && (
        <div className={`${styles.names} ${styles.folding}`} data-map-fold-scope="">
          <ul className={styles.nameGrid} role="list" data-map-preview="">
            {marks.map((item) => cell(item, false, true))}
            {preview.map((item, index) => cell(item, index >= plan.phone))}
          </ul>
          <details
            className={styles.nameFold}
            data-map-fold=""
            data-phone-only={remaining.length === 0 ? '' : undefined}
            onToggle={(event) => {
              const fold = event.currentTarget;
              // An open fold lays its plate out as full-width shelves, so
              // the whole shelf has room (landscape.module.css, .plate:has);
              // the shelves beside it move. Keep the control the reader
              // pressed where it was on the screen.
              const pressed = foldPressedAt.current;
              foldPressedAt.current = null;
              if (pressed !== null) {
                const moved = fold.getBoundingClientRect().top - pressed;
                if (Math.abs(moved) > 1) window.scrollBy({top: moved, behavior: 'instant'});
              }
              // Only when the READER opened it: a #fragment arrival opens it
              // from script and focuses its own card.
              if (!fold.open || !fold.contains(document.activeElement)) return;
              const scope = fold.parentElement;
              if (scope) focusFirstRevealed(scope);
            }}>
            <summary
              className={styles.nameFoldSummary}
              onClick={(event) => {
                foldPressedAt.current = event.currentTarget.parentElement?.getBoundingClientRect().top ?? null;
              }}>
              <span className={styles.nameFoldClosed}>{`Show all ${items.length.toLocaleString('en-US')}`}</span>
              <span className={styles.nameFoldOpen}>Show fewer</span>
            </summary>
            {remaining.length > 0 ? (
              <ul className={styles.nameGrid} role="list">
                {remaining.map((item) => cell(item))}
              </ul>
            ) : null}
          </details>
        </div>
      )}
    </>
  );
});

/**
 * A pillar: one flat chapter of the map. The native <details> is the
 * server's no-JavaScript fallback the build gate asks for
 * (scripts/validate-build.mjs: three closed pillar disclosures whose contents
 * modern browsers paint anyway, with a summary for the browsers that cannot);
 * once the page has hydrated it is open and its summary is hidden, so a
 * reader sees a heading, never a fold. The chapter is not a box: a heading
 * over a pillar-coloured rule, then its areas.
 */
function Panel({
  id,
  label,
  count,
  accentKey,
  open,
  lead = false,
  children,
}: {
  id: string;
  label: string;
  count: ReactNode;
  accentKey: string;
  open: boolean;
  /** Directly under the field map, which already names this pillar: its band
   * and its description step aside (the h2 stays for heading navigation), and
   * its first area's line keeps to one line, so the first entries are on the
   * first screen from 360px to 1440px wide. */
  lead?: boolean;
  children: ReactNode;
}): ReactNode {
  const vars = PANEL_VARS[accentKey];
  const style = {
    '--panel-accent': vars.accent,
    '--panel-ink': vars.ink,
    // The shared tile family reads its accent from these.
    '--map-accent': vars.accent,
    '--map-wash': vars.wash,
    '--map-ink': vars.ink,
  } as React.CSSProperties;
  return (
    <section
      id={id}
      className={lead ? `${styles.panel} ${styles.panelLead}` : styles.panel}
      style={style}
      aria-label={label}
      data-pillar={accentKey}>
      <details className={styles.panelDetails} data-landscape-panel={id} open={open}>
        <summary className={styles.panelSummary}>
          <span>{label}</span>
          <span className={styles.panelCount}>{count}</span>
          <span className={styles.summaryMarker} aria-hidden="true" />
        </summary>
        {/* @theme/Heading names its anchor from `children` only when they are
            a plain string, so the count sits beside the heading, not in it. */}
        <div className={`${styles.panelHeader} ${styles.panelHeaderDesktop}`}>
          <span className={styles.pillarIcon} aria-hidden="true">
            <PillarMark pillar={accentKey} />
          </span>
          <Heading as="h2" id={`${id}-label`} className={styles.panelHeaderTitle}>
            {label}
          </Heading>
          <span className={styles.panelCount}>{count}</span>
        </div>
        <div className={styles.panelBody}>{children}</div>
      </details>
    </section>
  );
}

/* ------------------------------------------------------------ contents */

type ContentsShelf = {key: string; anchor: string; label: string; count: number};
type ContentsArea = {
  key: string;
  anchor: string;
  label: string;
  count: number;
  logos: {id: string; name: string; logo: string}[];
  shelves: ContentsShelf[];
};
type ContentsPillar = {key: string; label: string; count: number; areas: ContentsArea[]};

/** How many Featured logos an area's cell on the field map may hold; the
 * cell shows as many as fit on one line. */
const FIELD_LOGOS = 8;

/** The whole map's contents, once, from the data: pillars, areas, shelves and
 * their sizes, and for each area the logos of its Featured rows, so the eye
 * has an anchor in each. Never filtered: it is the map's shape. The field
 * map draws the areas; the phone's Contents sheet lists the shelves. */
const CONTENTS: ContentsPillar[] = (rawLandscape as {categories: LandscapeCategory[]}).categories.map(
  (category) => ({
    key: category.key,
    label: category.label,
    count: category.subcategories.reduce((sum, sub) => sum + sub.items.length, 0),
    areas: category.groups.map((group) => {
      const shelves = category.subcategories.filter((sub) => sub.group === group.key);
      // The area's landmarks: its Featured rows with a logo, in map order.
      // CHANGED 2026-10-31 (terms round): no longer topped up with rows that
      // only have a usage number, which the map no longer draws large.
      const logos = shelves
        .flatMap((sub) => mapListOrder(sub.items).filter((item) => item.logo && isMark(item)))
        .slice(0, FIELD_LOGOS)
        .map((item) => ({id: item.id, name: item.name, logo: item.logo as string}));
      return {
        key: group.key,
        anchor: `${category.key}-${group.key}`,
        label: group.label,
        count: shelves.reduce((sum, sub) => sum + sub.items.length, 0),
        logos,
        shelves: shelves.map((sub) => ({
          key: sub.key,
          anchor: `${category.key}-${sub.key}`,
          label: sub.label,
          count: sub.items.length,
        })),
      };
    }),
  }),
);

/** Where a shelf lives, for "Shelves with that name" and the named rows. */
const SHELF_REFS: {key: string; anchor: string; label: string; pillar: string; pillarLabel: string; count: number}[] =
  CONTENTS.flatMap((pillar) =>
    pillar.areas.flatMap((area) =>
      area.shelves.map((shelf) => ({...shelf, pillar: pillar.key, pillarLabel: pillar.label})),
    ),
  );

/** The build-time layout: the field map's proportions and each shelf's box
 * in its group's plate at 2, 3, 4 and 5 name-columns. */
const ATLAS = rawAtlas as {
  tracks: number[];
  field: FieldLayout;
  plates: Record<string, Record<string, number[][]>>;
};

/** A shelf box's place in its plate, as the custom properties the stylesheet
 * reads at each width (`--c3`: first column at three tracks, `--w3`: columns
 * wide, `--r3`: first grid row, `--h3`: grid rows tall, `--f3`: the columns a
 * Featured entry takes inside it).
 *
 * Rows are written only for a plate that stacks shelves at that width. A
 * plate of boxes side by side needs no row: given its columns in order, the
 * grid starts a new row whenever a box's column comes before the last one's.
 * Spanning six grid rows made the browser size every box several times over
 * (measured 2026-11-12: 330ms of main-thread work before hydration at 1440px
 * with every plate spanning). */
function plateStacks(plate: Record<string, number[][]>): boolean[] {
  return PLATE_TRACKS.map((_, index) => Object.values(plate).some((places) => (places[index]?.[3] ?? SUB_ROWS) !== SUB_ROWS));
}

function plateStyle(places: readonly number[][] | undefined, stacks: readonly boolean[]): React.CSSProperties | undefined {
  if (!places) return undefined;
  const style: Record<string, number | string> = {};
  PLATE_TRACKS.forEach((tracks: number, index: number) => {
    const place = places[index];
    if (!place) return;
    style[`--c${tracks}`] = place[0];
    style[`--w${tracks}`] = place[1];
    if (stacks[index]) {
      style[`--r${tracks}`] = place[2];
      style[`--h${tracks}`] = place[3];
    }
    // How many of the box's columns a Featured entry takes there.
    style[`--f${tracks}`] = featuredSpan(place[1]);
    // A box alone in its column ends with its names, not level with its
    // neighbours: stretched, an estimate that ran short left a framed
    // blank under "Show all" (review 2026-11-12). A stacked box keeps the
    // stretch, or a gap would open inside its column.
    style[`--a${tracks}`] = place[3] === SUB_ROWS ? 'start' : 'stretch';
  });
  return style as React.CSSProperties;
}

/**
 * THE CONTENTS SHEET's list (the phone's index bar opens it): every pillar,
 * area and shelf by name with its count, each a 44px row. On a wide screen
 * the rail beside the map does this job, and the field map above it shows
 * the areas (src/components/LandscapeFieldMap).
 */
function Contents({onJump}: {onJump?: () => void}): ReactNode {
  return (
    <div className={`${styles.contentsGrid} ${styles.contentsCompact}`}>
      {CONTENTS.map((pillar) => (
        <div key={pillar.key} data-pillar={pillar.key}>
          <h3 className={styles.contentsColumnTitle}>
            <a href={`#${pillar.key}`} onClick={onJump}>
              {pillar.label}
            </a>
          </h3>
          <ul className={styles.contentsAreas} role="list">
            {pillar.areas.map((area) => (
              <li key={area.key} className={styles.contentsArea}>
                <div className={styles.contentsAreaHead}>
                  <a href={`#${area.anchor}`} onClick={onJump}>
                    {area.label}
                  </a>
                  <span className={styles.count}>{area.count.toLocaleString('en-US')}</span>
                </div>
                <ul className={styles.contentsShelves} role="list">
                  {area.shelves.map((shelf) => (
                    <li key={shelf.key}>
                      <a href={`#${shelf.anchor}`} onClick={onJump}>
                        {shelf.label}
                      </a>{' '}
                      <span className={styles.count}>{shelf.count.toLocaleString('en-US')}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- index */

type BoardArea = {key: string; label: string; shelves: {key: string; label: string}[]};
type BoardPillar = {key: string; label: string; groups: BoardArea[]};

/**
 * THE INDEX that stays while the map scrolls (DESIGN.md, Landscape 2): on a
 * wide screen a rail beside the chapters, pillar › area, the area in view
 * marked (aria-current="location") and opened to its shelves; under 1100px a
 * slim sticky bar — "☰ Tools › How you work" and Search — that opens the
 * whole contents as a sheet. Both follow what the filters left (`board`).
 * The rail is plain links, sticky by CSS.
 *
 * CHANGED 2026-11-11 (whole-site round, audit/landscape.md problems 3 and 8).
 * The bar is in the server HTML now: it used to be inserted at hydration,
 * which pushed the board down 61px under a reader's finger. CSS draws it only
 * where scripts run (it needs them), so a reader without JavaScript never
 * sees two dead buttons. And its Search no longer scrolls to the top of a
 * 35,000px page to focus the field there: the field opens in the bar, where
 * the reader is, and the results come up under it.
 */
function AtlasIndex({
  board,
  showRail,
  showBar,
  query,
  onQuery,
  layoutKey,
}: {
  board: readonly BoardPillar[];
  showRail: boolean;
  /** Not while a short list of results is shown: there is nothing to index. */
  showBar: boolean;
  query: string;
  onQuery: (value: string) => void;
  /** Changes whenever the results under the bar are laid out again. */
  layoutKey: string;
}): ReactNode {
  const [active, setActive] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const sheetRef = useRef<HTMLDialogElement | null>(null);
  const barSearchRef = useRef<HTMLInputElement | null>(null);
  // THE BAR COMES IN ONCE THE MAP'S TOP HAS SCROLLED AWAY. At the top of the
  // page the field map is the contents and the search field is on screen, so
  // a second "Contents | Search" row there only pushed the first entries
  // down 77px. It is fixed under the navbar, out of the page's flow, so it
  // never moves anything, and it is shown while the top edge of the board
  // (the sentinel below) is above the navbar's foot.
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver !== 'function') return undefined;
    const navHeight = document.querySelector('.navbar')?.getBoundingClientRect().height ?? 60;
    const observer = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < navHeight + 1),
      {rootMargin: `-${Math.round(navHeight)}px 0px 0px 0px`},
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);
  const boardKey = board.map((pillar) => pillar.groups.map((group) => group.key).join()).join('|');
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-area]')];
    if (sections.length === 0 || typeof IntersectionObserver !== 'function') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.getAttribute('data-area') ?? '');
        }
      },
      // The band a reader is reading: under the sticky bars, above the
      // middle of the screen.
      {rootMargin: '-25% 0px -65% 0px'},
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [boardKey]);
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheetOpen || !sheet || sheet.open) return;
    if (typeof sheet.showModal === 'function') sheet.showModal();
  }, [sheetOpen]);
  useEffect(() => {
    if (searching) barSearchRef.current?.focus({preventScroll: true});
  }, [searching]);
  // Results come up under the bar: once they are laid out (the map narrows,
  // then its rows change shape when the typing pauses), bring the top of the
  // board to the bar, so a reader who searched from deep in the map is not
  // left looking at whatever the shorter page clamped the scroll to.
  const searchedOnce = useRef(false);
  useEffect(() => {
    if (!searching) {
      searchedOnce.current = false;
      return undefined;
    }
    // Not for opening the field: only once something was typed into it.
    if (!searchedOnce.current) {
      searchedOnce.current = true;
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      const boardTop = document.getElementById('atlas-mode-panel');
      if (!boardTop) return;
      const top = boardTop.getBoundingClientRect().top - stickyBottom() - 8;
      if (Math.abs(top) > 4) window.scrollBy({top, behavior: 'instant'});
    });
    return () => window.cancelAnimationFrame(frame);
  }, [searching, layoutKey]);
  let activeLabel = '';
  for (const pillar of board) {
    for (const group of pillar.groups) {
      if (`${pillar.key}-${group.key}` === active) activeLabel = `${pillar.label} › ${group.label}`;
    }
  }
  const closeSheet = () => sheetRef.current?.close();
  return (
    <>
      <div ref={sentinelRef} className={styles.indexSentinel} aria-hidden="true" />
      {showBar || searching ? (
        <div
          className={styles.indexBar}
          data-landscape-index-bar=""
          data-shown={past || searching ? '' : undefined}
          data-searching={searching ? '' : undefined}>
          {searching ? (
            <>
              <label className={styles.srOnly} htmlFor="landscape-q-bar">
                <Translate id="landscape.filter.label">Search names and summaries</Translate>
              </label>
              <input
                ref={barSearchRef}
                id="landscape-q-bar"
                className={styles.indexField}
                type="search"
                value={query}
                autoComplete="off"
                enterKeyHint="search"
                placeholder={translate({id: 'landscape.indexBar.placeholder', message: 'Find in these entries'})}
                onChange={(event) => onQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setSearching(false);
                  } else if (event.key === 'Enter') {
                    event.currentTarget.blur();
                  }
                }}
              />
              <button type="button" className={styles.indexSearch} onClick={() => setSearching(false)}>
                <Translate id="landscape.indexBar.done">Done</Translate>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={styles.indexButton}
                aria-haspopup="dialog"
                aria-label={
                  activeLabel
                    ? translate({id: 'landscape.indexBar.contentsAt', message: 'Contents: {area}'}, {area: activeLabel})
                    : translate({id: 'landscape.indexBar.contents', message: 'Contents'})
                }
                onClick={() => setSheetOpen(true)}>
                <span className={styles.indexIcon} aria-hidden="true">
                  ☰
                </span>
                <span className={styles.indexLabel}>
                  {activeLabel || translate({id: 'landscape.indexBar.contents', message: 'Contents'})}
                </span>
              </button>
              <button
                type="button"
                className={styles.indexSearch}
                aria-label={translate({id: 'landscape.indexBar.searchLabel', message: 'Search this map'})}
                onClick={() => setSearching(true)}>
                <Translate id="landscape.indexBar.search">Search</Translate>
              </button>
            </>
          )}
        </div>
      ) : null}
      {showRail ? (
        <nav className={styles.rail} aria-label="Map index">
          {board.map((pillar) => (
            <div key={pillar.key} className={styles.railPillar} data-pillar={pillar.key}>
              <a className={styles.railPillarName} href={`#${pillar.key}`}>
                <span className={styles.pillarIcon} aria-hidden="true">
                  <PillarMark pillar={pillar.key} />
                </span>
                {pillar.label}
              </a>
              <ul role="list">
                {pillar.groups.map((group) => {
                  const anchor = `${pillar.key}-${group.key}`;
                  const current = active === anchor;
                  return (
                    <li key={group.key}>
                      <a
                        className={styles.railArea}
                        href={`#${anchor}`}
                        aria-current={current ? 'location' : undefined}>
                        {group.label}
                      </a>
                      {/* Every area's shelves are in the rail's HTML (all
                          sixty, one link each); the stylesheet draws the
                          ones of the area in view, and all of them where
                          scripts do not run and nothing can mark an area. */}
                      <ul className={styles.railShelves} role="list">
                        {group.shelves.map((shelf) => (
                          <li key={shelf.key}>
                            <a href={`#${pillar.key}-${shelf.key}`}>{shelf.label}</a>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      ) : null}
      <dialog
        ref={sheetRef}
        className={styles.sheet}
        aria-labelledby="landscape-sheet-title"
        onClose={() => setSheetOpen(false)}
        onClick={(event) => {
          // A press on the backdrop (the dialog box itself, outside its
          // content) closes it, as a sheet does.
          if (event.target === sheetRef.current) closeSheet();
        }}>
        {sheetOpen ? (
          <div className={styles.sheetBody}>
            <div className={styles.sheetHead}>
              <h2 id="landscape-sheet-title" className={styles.sheetTitle}>
                Contents
              </h2>
              <button type="button" className={styles.sheetClose} onClick={closeSheet}>
                Close <span aria-hidden="true">×</span>
              </button>
            </div>
            <Contents onJump={closeSheet} />
          </div>
        ) : null}
      </dialog>
    </>
  );
}

/** The bottom edge of what covers the top of the screen: the navbar, and
 * the filter bar (1100px and up) once it is stuck under it, or the index bar
 * (below 1100px), which is fixed there once the map's top has scrolled away.
 * A bar still in the flow lower down covers nothing. */
function stickyBottom(): number {
  const nav = document.querySelector('.navbar');
  const navBottom = nav?.getBoundingClientRect().bottom ?? 0;
  let bottom = Math.max(0, navBottom);
  for (const bar of document.querySelectorAll<HTMLElement>('[data-landscape-filter-bar], [data-landscape-index-bar]')) {
    const style = window.getComputedStyle(bar);
    if (style.visibility === 'hidden' || (style.position !== 'sticky' && style.position !== 'fixed')) continue;
    const rect = bar.getBoundingClientRect();
    if (rect.height > 0 && rect.top <= navBottom + 1) bottom = Math.max(bottom, rect.bottom);
  }
  // The index bar is about to come in when an anchor lands under the navbar:
  // leave its room even while it is still hidden.
  const index = document.querySelector<HTMLElement>('[data-landscape-index-bar]');
  if (index && window.getComputedStyle(index).position === 'fixed') {
    bottom = Math.max(bottom, navBottom + index.getBoundingClientRect().height);
  }
  return bottom;
}

/** Where the details drawer starts: under what covers the top of the
 * screen and, near the top of the page, under the filter bar still in the
 * flow, so the drawer never hides the search and its count. */
function drawerTop(): number {
  let bottom = stickyBottom();
  const bar = document.querySelector<HTMLElement>('[data-landscape-filter-bar]');
  const rect = bar?.getBoundingClientRect();
  if (rect && rect.height > 0 && rect.bottom > bottom && rect.top < window.innerHeight / 2) bottom = rect.bottom;
  return bottom;
}

/** What the drawer keeps clear of: the board, or the Featured, by area list. */
const landscapeBoard = () => document.querySelector<HTMLElement>('[data-map-board="landscape"], [data-atlas-featured]');

export default function LandscapePage(): ReactNode {
  // WHAT THIS PAGE SHOWS: everything. Every live entry has a tile here.
  //
  // For part of 2026-08-16 it did not. The map was cut to the entries this
  // site has written a guide for, on a page-weight argument, and the reader
  // this site is built for rejected it: the map is the single front door, and
  // being sent elsewhere to find a tool is worse than a long page. The cut is
  // reverted and guarded — scripts/validate-build.mjs now fails if any live
  // entry loses its tile, and tests/e2e/landscape-filters.spec.ts holds a
  // floor near the full catalogue rather than the 200 it was lowered to while
  // the trim was in place.
  //
  // What DID move to the section pages is evidence bodies, not entries: a
  // tile is icon-sized, an evidence card is not. Whether a guide exists here
  // is a fact about our coverage ("Our guide" on the card), never a ranking.
  // The shelf headings are hand-rolled <h4>s rather than @theme/Heading (see
  // the comment where they render), and Heading is what normally registers an
  // id with the broken-anchor checker. Register them here instead, or every
  // `#tools-…` link on the site fails the build as a broken anchor.
  const brokenLinks = useBrokenLinks();
  for (const category of (rawLandscape as {categories: LandscapeCategory[]})
    .categories) {
    // The pillar panel itself (#resources), which the section overviews link.
    brokenLinks.collectAnchor(category.key);
    // Each area (#tools-work-surfaces): the contents and the index link it.
    for (const group of category.groups) {
      brokenLinks.collectAnchor(`${category.key}-${group.key}`);
    }
    for (const sub of category.subcategories) {
      brokenLinks.collectAnchor(`${category.key}-${sub.key}`);
    }
  }

  const landscape = useMemo(() => {
    const raw = rawLandscape as {categories: LandscapeCategory[]};
    return {
      categories: raw.categories.map((category) => ({
        ...category,
        subcategories: category.subcategories.map((sub) => ({
          ...sub,
          shelfTotal: sub.items.length,
          // The map holds every entry. It is a map of the whole field, and a
          // reader looking for one tool should find it here rather than be
          // told to go somewhere else. Tiles are icon-sized, so 2,296 of them
          // cost far less than 2,296 evidence bodies did — that weight moved
          // to the section pages, and the entries did not.
          items: sub.items,
        })),
      })),
    };
  }, []);


  // Search needs residual token weights only after a nonempty query. Compare
  // uses the same visible metadata as each card; full dated evidence remains
  // in its existing server-rendered canonical home, including without scripts.
  const [searchTokensReady, setSearchTokensReady] = useState(false);
  const [searchTokensWanted, setSearchTokensWanted] = useState(false);
  const [searchTokensLoading, setSearchTokensLoading] = useState(false);
  const [searchTokensFailed, setSearchTokensFailed] = useState(false);
  const [searchTokensAttempt, setSearchTokensAttempt] = useState(0);
  const wantSearchTokens = useCallback(() => setSearchTokensWanted(true), []);
  const retrySearchTokens = useCallback(() => setSearchTokensAttempt((attempt) => attempt + 1), []);
  useEffect(() => {
    if (!searchTokensWanted || searchTokensReady) return undefined;
    let cancelled = false;
    setSearchTokensLoading(true);
    import(
      /* webpackChunkName: "landscape-search-tokens" */ '@generated/materials-index/default/landscape-search-tokens.json'
    ).then((loaded) => {
      if (cancelled) return;
      const index = ((loaded as {default?: unknown}).default ?? loaded) as LandscapeSearchIndex;
      const byId = decodeLandscapeSearchIndex(index);
      for (const category of (rawLandscape as {categories: LandscapeCategory[]}).categories) {
        for (const shelf of category.subcategories) {
          for (const item of shelf.items) {
            const tokens = byId[item.id];
            if (tokens) item.factTokens = tokens;
          }
        }
      }
      setSearchTokensReady(true);
      setSearchTokensFailed(false);
      setSearchTokensLoading(false);
    }).catch(() => {
      if (!cancelled) {
        // Keep basic matches usable, but name their incomplete coverage and
        // let the reader retry without losing the current query or filters.
        setSearchTokensFailed(true);
        setSearchTokensLoading(false);
      }
    });
    return () => {cancelled = true;};
  }, [searchTokensWanted, searchTokensReady, searchTokensAttempt]);

  const [query, setQuery] = useState('');
  const [pillar, setPillar] = useState('all');
  const [group, setGroup] = useState('all');
  const [cost, setCost] = useState('all');
  const [coverage, setCoverage] = useState('all');
  const [topic, setTopic] = useState('all');
  const [level, setLevel] = useState('all');
  const [scope, setScope] = useState('all');
  const [skill, setSkill] = useState('all');
  const [lifecycle, setLifecycle] = useState('all');
  const [deployment, setDeployment] = useState('all');
  const [inference, setInference] = useState('all');
  // Who publishes it (?maker=; `by` is the /learning axis, so the two maps
  // share this name). A made_by value, or 'all'.
  const [maker, setMaker] = useState('all');
  const [adoption, setAdoption] = useState('all');
  // FEATURED: the editors' highlights only (?featured=1). A toggle beside
  // Widely used since 2026-11-11; it was a third mode, "Start here"
  // (?atlas=start, which still resolves to it). On the Map it draws the
  // Featured entries by area with who each is for; with a typed search or in
  // the List it narrows like any other filter.
  const [featured, setFeatured] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // "More filters", a popover under the bar on a wide screen (the phone
  // drawer lists every select instead). Closes on Escape, which gives focus
  // back to its button, and on a press outside it.
  const [moreOpen, setMoreOpen] = useState(false);
  const moreFiltersRef = useRef<HTMLDetailsElement | null>(null);
  useEffect(() => {
    // Registered once and asking the disclosure itself whether it is open:
    // the browser opens a <details> before React hears of it (the toggle
    // event is a task of its own), and a press in that gap must still close
    // it. Not on a phone, where it is the drawer's list and has no button.
    const openPopover = () => {
      const details = moreFiltersRef.current;
      return details?.open && !window.matchMedia('(max-width: 767px)').matches ? details : null;
    };
    const close = (details: HTMLDetailsElement) => {
      details.open = false;
      setMoreOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      const details = openPopover();
      if (event.key !== 'Escape' || !details) return;
      event.stopPropagation();
      close(details);
      details.querySelector<HTMLElement>(':scope > summary')?.focus();
    };
    const onPress = (event: PointerEvent) => {
      const details = openPopover();
      if (details && !details.contains(event.target as Node)) close(details);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPress);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPress);
    };
  }, []);
  // "/" goes to this map's own field, as it does on GitHub: from anywhere on
  // the page that is not already a field. Under 1100px the field the reader
  // can reach without leaving their place is the index bar's.
  useEffect(() => {
    const onSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const field = document.getElementById('landscape-q') as HTMLInputElement | null;
      if (!field || field.getClientRects().length === 0) return;
      event.preventDefault();
      field.focus();
      field.select();
    };
    window.addEventListener('keydown', onSlash);
    return () => window.removeEventListener('keydown', onSlash);
  }, []);
  // The rail sticks under the filter bar, whatever height the bar is (200%
  // text, a translated label): its top follows the measured bar, not a
  // number that assumed one row of 16px text.
  //
  // Once per page, and written only when the height changes: a custom
  // property on <main> restyles every one of the 4,041 entries under it.
  // (Re-run on every render, with a forced layout to measure and a removal
  // in between, it cost about 300ms of hydration, measured 2026-11-11.) The
  // observer's first callback is the initial measure, with the size it
  // already has, so nothing forces a layout.
  const mainRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const main = mainRef.current;
    const bar = main?.querySelector<HTMLElement>('[data-landscape-filter-bar]');
    if (!main || !bar || typeof ResizeObserver !== 'function') return undefined;
    let written = '';
    const field = bar.querySelector<HTMLElement>('#landscape-q');
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0];
      const height = box ? box.blockSize : bar.getBoundingClientRect().height;
      // A bar that wraps to a second row (200% text on a laptop: 210px of a
      // 900px screen under a 195px navbar) stops sticking, as it does under
      // 1100px (review round 2). Layout is clean inside the observer, so the
      // field's height costs no forced layout.
      const wrapped = field !== null && field.offsetHeight > 0 && height > field.offsetHeight * 1.9;
      bar.toggleAttribute('data-wrapped', wrapped);
      const value = wrapped ? '0px' : `${Math.ceil(height)}px`;
      if (value === written) return;
      written = value;
      main.style.setProperty('--land-bar-height', value);
    });
    observer.observe(bar);
    return () => {
      observer.disconnect();
      bar.removeAttribute('data-wrapped');
      main.style.removeProperty('--land-bar-height');
    };
  }, []);
  const focusNewcomerChip = useRef(false);
  useEffect(() => {
    if (!focusNewcomerChip.current || level !== 'newcomer') return;
    focusNewcomerChip.current = false;
    // The refinement link disappears once applied. Keep keyboard readers at
    // the selected filter, where they can undo it, rather than losing focus.
    document.querySelector<HTMLButtonElement>('[data-landscape-filter-chip="level"]')
      ?.focus({preventScroll: true});
  }, [level]);
  // The reader's date, from their own clock after mount — the Opportunity
  // Navigator's pattern. A build-time date would rot on a page served for
  // weeks; null on the server keeps the first paint identical.
  const [readerToday, setReaderToday] = useState<string | null>(null);
  useEffect(() => {
    setReaderToday(todayFromClock());
  }, []);
  // Two views: the Map (the ecosystem map) and the List (a row per entry to
  // compare). ?view=card and ?view=grid&tile= are read as the view they
  // named and written as atlas=; ?atlas=start is the Map with Featured on.
  const [atlasMode, setAtlasMode] = useState<AtlasMode>('map');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  // Featured, by area, on a phone: the other four situation doors, once asked for.
  const [moreDoors, setMoreDoors] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const compareOpenButtonRef = useRef<HTMLButtonElement | null>(null);
  // Unknown during SSR: the markup starts collapsed, CSS paints the complete
  // pillar without waiting for hydration, and the pillars open once this is
  // known. Read by the pillar panels and the deep-link effects; the filter
  // drawer keeps its own copy inside src/components/FilterDrawer.
  const [isNarrow, setIsNarrow] = useState<boolean | null>(null);
  const [urlInitialized, setUrlInitialized] = useState(false);
  const handledEvidenceTarget = useRef<string | null>(null);
  // Bumped on hashchange so the deep-link effect below re-runs for a fragment
  // that changes WITHOUT a page load. Its own dependencies are all filter
  // state, none of which move when only the hash does, so following a second
  // #landscape-entry- link from within the page did nothing at all — while
  // /learning and /people both listen for hashchange and open the new card.
  const [hashTick, setHashTick] = useState(0);
  const removedTarget = useMemo(() => {
    if (!urlInitialized) return null;
    if (!window.location.hash.startsWith('#landscape-entry-')) return null;
    try {
      const id = decodeURIComponent(window.location.hash.replace(/^#landscape-entry-/, ''));
      return !ROW_IDS.has(id) && REMOVED_ROWS[id] ? {id, ...REMOVED_ROWS[id]} : null;
    } catch {return null;}
  }, [hashTick, urlInitialized]);
  const hashScrollPositions = useRef(new Map<string, {x: number; y: number}>());
  useEffect(() => {
    let activeHash = window.location.hash;
    let restoreFrame: number | null = null;
    const cancelRestore = () => {
      if (restoreFrame !== null) window.cancelAnimationFrame(restoreFrame);
      restoreFrame = null;
    };
    const recordScroll = () => {
      // The URL changes before the native hash scroll and router layout.
      // Do not save that movement under the entry the reader just left.
      if (window.location.hash === activeHash && restoreFrame === null) {
        hashScrollPositions.current.set(window.location.href, {x: window.scrollX, y: window.scrollY});
      }
    };
    recordScroll();
    const onHash = () => {
      cancelRestore();
      handledEvidenceTarget.current = null;
      anchorHold.current?.();
      const hash = window.location.hash;
      // Explicit quick-jumps already carry a pending request. For native
      // links, repair only a folded path. Back/Forward emits hashchange too:
      // re-scrolling an already-open section would replace the reader's own
      // restored position with its heading.
      // Since 2026-10-31 the map has no nested folds left for an anchor to
      // sit in (the chapters are flat); a shelf's "Show all" fold is opened
      // by the entry effect (unfoldFor), and by CSS (:target) before it.
      const folded = false;
      const explicit = pendingAnchor.current === hash;
      if (!explicit) pendingAnchor.current = folded ? hash : null;
      const saved = hashScrollPositions.current.get(window.location.href);
      activeHash = hash;
      if (!explicit && !folded && saved) {
        // Docusaurus scrolls hashes again in its route layout effect, even
        // on POP, overriding native history restoration. Restore this page's
        // last position after that layout, without moving explicit jumps or
        // hiding the folded target the reader asked us to reveal.
        restoreFrame = window.requestAnimationFrame(() => {
          restoreFrame = window.requestAnimationFrame(() => {
            restoreFrame = null;
            window.scrollTo({left: saved.x, top: saved.y, behavior: 'instant'});
          });
        });
      }
      setHashTick((tick) => tick + 1);
    };
    const gestures = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    window.addEventListener('hashchange', onHash);
    window.addEventListener('scroll', recordScroll, {passive: true});
    for (const gesture of gestures) window.addEventListener(gesture, cancelRestore, {passive: true});
    return () => {
      cancelRestore();
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('scroll', recordScroll);
      for (const gesture of gestures) window.removeEventListener(gesture, cancelRestore);
    };
  }, []);
  // The URL reader below, kept where the router effect after it can call it.
  const readUrlStateRef = useRef<(() => void) | null>(null);
  // The #anchor this page was arrived at with (on load, or by a link to it),
  // until the page has gone to it with its filters applied. See the effect
  // after the old-shelf-anchor one.
  const pendingAnchor = useRef<string | null>(null);
  const pendingBrowseFocus = useRef<string | null>(null);
  // Ends the short hold that keeps that anchor in place while tiles above it
  // finish growing (null when none is running).
  const anchorHold = useRef<(() => void) | null>(null);
  // The last search string this page wrote, so the effect below can tell a
  // keystroke from a chosen filter. See historyModeForChange.
  const lastWrittenSearch = useRef<string | null>(null);
  // When the reader last typed in the search box — the density switch below
  // waits for a pause in it.
  const typedAt = useRef(0);
  const closeCard = useCallback(() => setOpenId(null), []);
  // The index bar's search field (under 1100px) writes the same query.
  const onBarQuery = useCallback((value: string) => {
    setSearchTokensWanted(true);
    typedAt.current = Date.now();
    setQuery(value);
  }, []);

  // URL state, mirroring /opportunity-navigator: first paint is the complete
  // no-JS view, then mount and same-document Back/Forward both hydrate every
  // owned control from the URL. Writes omit defaults; see historyModeForChange
  // for which of them push and which replace.
  useEffect(() => {
    // `arriving` is true only for the read on mount: Back and Forward call
    // this as a popstate listener, with the event as their argument.
    const readUrlState = (arriving: unknown = false) => {
      const params = readSearchParams(window.location.search);
      // Text typed before the page hydrated is a search the reader asked for
      // (typedBeforeHydration in src/lib/searchParams.ts says why); the write
      // below puts it in the address.
      const typed = arriving === true && !params.get('q') ? typedBeforeHydration('landscape-q') : '';
      // A read is not a write, and forgetting that costs the Forward button.
      // readUrlState runs on popstate, sets the controls from the URL, and the
      // write effect below then fires on those very state changes. Without this
      // line it compares the URL it has just arrived at against the one it left,
      // sees a filter differ, and PUSHES — landing a new entry on top of the
      // one Forward was pointing at. Measured: Back restored ?q=agent correctly
      // and Forward then had nowhere to go. Claiming the arrived-at URL as
      // already-written makes the follow-up write a no-op replace.
      // The legacy view addresses (?view=card, ?view=grid, ?tile=) are read as
      // the mode they named — card was the Directory, grid and its size the
      // map — and the write below replaces them with atlas=. Claiming the
      // CANONICAL address as already written makes that rewrite a replace,
      // never a push: arriving by an old bookmark must not add a history step.
      const arrivedMode = atlasModeFromSearch(window.location.search);
      const canonical = new URLSearchParams(params);
      const section = readLandscapeSection(landscape.categories, params.get('pillar'), params.get('group'), window.location.hash);
      setPillar(section.pillar);
      setGroup(section.group);
      for (const key of ['pillar', 'group'] as const) {
        if (section[key] === 'all') canonical.delete(key);
        else canonical.set(key, section[key]);
      }
      for (const key of LEGACY_VIEW_PARAMS) canonical.delete(key);
      if (arrivedMode === 'map') canonical.delete('atlas');
      else canonical.set('atlas', arrivedMode);
      // ?atlas=start, the old third mode, is the Map with Featured on; the
      // canonical address says so, and the rewrite is a replace.
      const arrivedFeatured = featuredFromSearch(window.location.search);
      if (arrivedFeatured) canonical.set('featured', '1');
      else canonical.delete('featured');
      setFeatured(arrivedFeatured);
      lastWrittenSearch.current = canonical.toString();
      const legacyState = params.get('state');
      const selectedCoverage =
        params.get('coverage') ??
        (legacyState === 'reviewed' ? 'site-page' : legacyState);
      setQuery(typed.trim() ? typed : params.get('q') ?? '');
      const selectedCost = params.get('cost');
      setCost(
        selectedCost && (selectedCost === FREE_TO_START || Object.hasOwn(COST_LABELS, selectedCost))
          ? selectedCost
          : 'all',
      );
      setCoverage(
        selectedCoverage === 'map-only'
          ? 'landscape-only'
          : selectedCoverage &&
              ['site-page', 'landscape-only'].includes(selectedCoverage)
            ? selectedCoverage
            : 'all',
      );
      const selectedTopic = params.get('topic');
      setTopic(
        selectedTopic && Object.hasOwn(TOPIC_LABELS, selectedTopic)
          ? selectedTopic
          : 'all',
      );
      const selectedLevel = params.get('level');
      setLevel(
        selectedLevel && Object.hasOwn(LEVEL_SHORT, selectedLevel)
          ? selectedLevel
          : 'all',
      );
      const selectedSkill = params.get('skill');
      setSkill(
        selectedSkill && Object.hasOwn(SKILL_LABELS, selectedSkill)
          ? selectedSkill
          : 'all',
      );
      const selectedScope = params.get('scope');
      setScope(
        selectedScope && Object.hasOwn(SCOPE_LABELS, selectedScope)
          ? selectedScope
          : 'all',
      );
      const selectedLifecycle = params.get('lifecycle');
      setLifecycle(
        selectedLifecycle &&
          Object.hasOwn(LIFECYCLE_FILTER_LABELS, selectedLifecycle)
          ? selectedLifecycle
          : 'all',
      );
      const selectedDeployment = params.get('deployment');
      setDeployment(
        selectedDeployment && Object.hasOwn(DEPLOYMENT_LABELS, selectedDeployment)
          ? selectedDeployment
          : 'all',
      );
      const selectedInference = params.get('inference');
      setInference(
        selectedInference && Object.hasOwn(INFERENCE_LABELS, selectedInference)
          ? selectedInference
          : 'all',
      );
      setMaker(makerFromParam(params.get('maker'), MADE_BY_VALUES));
      // Canonicalise the old measured-only URL to the practical discovery
      // shortcut. Existing shared links keep working without preserving an
      // empty state on shelves whose entries do not publish adoption counts.
      const selectedAdoption = params.get('adoption');
      setAdoption(
        selectedAdoption === 'widely-used' || selectedAdoption === 'shortlist'
          ? 'shortlist'
          : 'all',
      );
      setAtlasMode(arrivedMode);
      if ((params.get('q') ?? '').trim().length > 0) setSearchTokensWanted(true);
      setCompareIds(parseCompareParam(params.get('compare')));
    };
    readUrlStateRef.current = readUrlState;
    readUrlState(true);
    // Arrived with an anchor: go to it again once the URL's filters have
    // applied (the effect after the old-shelf-anchor one below).
    pendingAnchor.current = window.location.hash || null;
    pageMounted = true;
    setUrlInitialized(true);
    return listenForHistoryNavigation(window, readUrlState);
  }, []);

  // A <Link> to THIS page is a router push: it fires neither popstate (which
  // the reader above listens for) nor hashchange (which bumps hashTick), so a
  // "Replaced by" / "Learn it:" / "About:" link whose destination is
  // /landscape?q=<name>#landscape-entry-<id> — rowHref's answer for a row on a
  // shelf no section page mounts — changed the address and nothing else: the
  // query box, the filter and the open card all stayed as they were.
  // ShelfLandscape hit the same thing on 2026-09-18 and listens to the router
  // location for it; this page does the same. `key` is in the list because a
  // Link to the address the router last recorded is a REPLACE with a new key
  // and the same search and hash, and it still has to be honoured. The page's
  // own filter writes go straight to window.history, which the router never
  // sees, so they cannot loop back through here. The first run is the mount,
  // which the effect above has already read.
  const routed = useLocation();
  const routedHistory = useHistory();
  const routedOnce = useRef(false);
  useEffect(() => {
    if (!routedOnce.current) {
      routedOnce.current = true;
      return;
    }
    readUrlStateRef.current?.();
    setHashTick((tick) => tick + 1);
    // A link to this page is an arrival too; Back and Forward (POP) are not.
    if (routedHistory.action !== 'POP') pendingAnchor.current = window.location.hash || null;
  }, [routed.key, routed.search, routed.hash]);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 767px)');
    setIsNarrow(narrow.matches);
    const onChange = () => setIsNarrow(narrow.matches);
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, []);

  const queryState = useMemo<LandscapeQueryState>(() => ({
    q: query,
    pillar,
    group,
    cost,
    coverage,
    topic,
    level,
    scope,
    skill,
    lifecycle,
    deployment,
    inference,
    maker,
    adoption,
    featured: featured ? '1' : '',
    atlas: atlasMode,
    compare: serializeCompareParam(compareIds),
  }), [query, pillar, group, cost, coverage, topic, level, scope, skill, lifecycle, deployment, inference, maker, adoption, featured, atlasMode, compareIds]);

  useEffect(() => {
    if (!urlInitialized) {
      return;
    }
    // Browse is the default and is never written. A narrowed Browse draws its
    // few results as Directory rows without changing mode, so a typed query
    // never writes atlas= either: only the reader's own tab choice does.
    const search = landscapeSearchFor(window.location.search, queryState);
    // Until 2026-09-18 this was always replaceState, and the effect of that was
    // not subtle: history never grew, so a reader who searched, filtered and
    // opened a card pressed Back and LEFT THE SITE. /learning and /people both
    // push for a chosen filter and replace for typing, and Back walks back
    // through the filter states on those maps. This one now does the same.
    const historyMode = historyModeForChange(lastWrittenSearch.current, search);
    lastWrittenSearch.current = search;
    window.history[`${historyMode}State`](
      historyMode === 'replace' ? window.history.state : null,
      '',
      window.location.pathname + (search ? `?${search}` : '') + window.location.hash,
    );
  }, [queryState, urlInitialized]);

  // Escape, a press outside, or focus leaving the card. One implementation for
  // all three maps — see src/lib/useCardDismissal.ts, which records why each
  // clause is there.
  useMobileMapSheet({openId, close: closeCard, detailsFor: landscapeDetailsFor});
  useMapDrawer({openId, detailsFor: landscapeDetailsFor, reserve: landscapeBoard, top: drawerTop});
  useCardDismissal({
    openId,
    close: closeCard,
    detailsFor: landscapeDetailsFor,
    anyTileSummary: 'details[data-landscape-id] > summary',
    // Tab to the next tile closes the card; a press on one hands over.
    handoverByPointerOnly: true,
  });

  // The full-name label a hovered or focused map tile draws (Names), and the
  // name tag an icon shows (Icons only), are MapNameTag's, rendered with the
  // map below: one delegated listener nudges the first inside the screen,
  // places the second in the lane under its row, and lets Escape dismiss
  // either (WCAG 1.4.13). The nudge was an effect of its own here until
  // 2026-10-16.

  // WCAG 2.4.11, Focus Not Obscured: the compare tray sticks to the foot of
  // the screen, and Tab walked onto tiles entirely behind it (judged: 24 of 60
  // focus stops at 390, 5 at 1440). While it is shown, the page's scroll
  // padding is its height, so the browser scrolls a focused tile clear of it.
  const compareTrayRef = useRef<HTMLDivElement | null>(null);
  const trayShown = compareIds.length > 0;
  useEffect(() => {
    const tray = compareTrayRef.current;
    if (!trayShown || !tray) return undefined;
    const root = document.documentElement;
    const apply = () => {
      root.style.scrollPaddingBottom = `${Math.ceil(tray.getBoundingClientRect().height)}px`;
    };
    apply();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null;
    observer?.observe(tray);
    return () => {
      observer?.disconnect();
      root.style.scrollPaddingBottom = '';
    };
  }, [trayShown]);

  // One implementation, shared with the shelf pages' compare dialog: focus in,
  // Escape out, Tab trapped, page behind locked, focus restored on close.
  const compareDialogRef = useRef<HTMLDivElement>(null);
  const closeCompare = useCallback(() => setCompareOpen(false), []);
  useModalDialog(compareOpen, compareDialogRef, closeCompare);

  // Options come from the data, with their counts. An option that matched
  // nothing would be a promise the map cannot keep.
  const topicOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          for (const key of item.topics ?? []) {
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
      }
    }
    return [...counts.entries()]
      .filter(([key]) => Object.hasOwn(TOPIC_LABELS, key))
      .sort((a, b) => compareNamesForRender(TOPIC_LABELS[a[0]], TOPIC_LABELS[b[0]]));
  }, [landscape]);


  // Cost, counted the same way as every other select on this bar. It was the
  // one menu with no numbers beside its options.
  const costOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.cost) {
            counts.set(item.cost, (counts.get(item.cost) ?? 0) + 1);
          }
        }
      }
    }
    counts.set(
      FREE_TO_START,
      FREE_TO_START_COSTS.reduce((sum, key) => sum + (counts.get(key) ?? 0), 0),
    );
    return COST_SELECT.filter(([key]) => counts.get(key)).map(
      ([key, label]) => [key, label, counts.get(key) as number] as const,
    );
  }, [landscape]);

  const levelOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.level) {
            counts.set(item.level, (counts.get(item.level) ?? 0) + 1);
          }
        }
      }
    }
    return LEVEL_ORDER.filter((key) => counts.has(key)).map(
      (key) => [key, counts.get(key) as number] as const,
    );
  }, [landscape]);

  const scopeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.scope) {
            counts.set(item.scope, (counts.get(item.scope) ?? 0) + 1);
          }
        }
      }
    }
    return SCOPE_ORDER.filter((key) => counts.has(key)).map(
      (key) => [key, counts.get(key) as number] as const,
    );
  }, [landscape]);

  const skillOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          for (const key of item.skills ?? []) {
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
      }
    }
    return [...counts.entries()]
      .filter(([key]) => Object.hasOwn(SKILL_LABELS, key))
      .sort((a, b) => compareNamesForRender(SKILL_LABELS[a[0]], SKILL_LABELS[b[0]]));
  }, [landscape]);

  const lifecycleOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.lifecycle) {
            counts.set(item.lifecycle, (counts.get(item.lifecycle) ?? 0) + 1);
          }
        }
      }
    }
    return LIFECYCLE_ORDER.filter((key) => counts.has(key)).map(
      (key) => [key, counts.get(key) as number] as const,
    );
  }, [landscape]);

  const deploymentOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.deployment) {
            counts.set(item.deployment, (counts.get(item.deployment) ?? 0) + 1);
          }
        }
      }
    }
    return DEPLOYMENT_ORDER.filter((key) => counts.has(key)).map(
      (key) => [key, counts.get(key) as number] as const,
    );
  }, [landscape]);

  const inferenceOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.inferenceLocation && item.inferenceLocation !== 'n/a') {
            counts.set(
              item.inferenceLocation,
              (counts.get(item.inferenceLocation) ?? 0) + 1,
            );
          }
        }
      }
    }
    return INFERENCE_ORDER.filter((key) => counts.has(key)).map(
      (key) => [key, counts.get(key) as number] as const,
    );
  }, [landscape]);

  // Publisher options, counted from what the map holds and offered in the
  // vocabulary's own order. Only recorded values: most map-only rows do not
  // carry the facet yet, and "not recorded" is not a publisher.
  const makerOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const category of landscape.categories) {
      for (const sub of category.subcategories) {
        for (const item of sub.items) {
          if (item.madeBy) counts.set(item.madeBy, (counts.get(item.madeBy) ?? 0) + 1);
        }
      }
    }
    return MADE_BY_VALUES.filter((key) => counts.has(key)).map(
      (key) => [key, counts.get(key) as number] as const,
    );
  }, [landscape]);

  const deferredQuery = useDeferredValue(query);
  // The chip and the search box read `query` immediately. The deferred
  // value exists so typing does not rebuild thousands of tiles on every
  // keystroke. A shorter or empty query must apply now: otherwise the
  // status line keeps the previous count after the text chip is cleared,
  // until some other filter happens to re-render.
  const appliedQuery =
    query.trim().length < deferredQuery.trim().length ? query : deferredQuery;
  const isFiltering = appliedQuery !== query;
  const allItems = useMemo(
    () =>
      landscape.categories.flatMap((category) =>
        category.subcategories.flatMap((sub) => sub.items),
      ),
    [landscape],
  );
  const {mapTotal, sitePageCount} = useMemo(
    () => ({
      mapTotal: allItems.length,
      sitePageCount: allItems.filter((item) => !item.external).length,
    }),
    [allItems],
  );

  const {
    visibleCategories,
    filterActive,
    nearMode,
    strictCount,
    newcomerCount,
    shown,
  } = useMemo(() => {
    const needle = appliedQuery.trim().toLowerCase();
    const active =
      needle !== '' ||
      pillar !== 'all' ||
      cost !== 'all' ||
      coverage !== 'all' ||
      topic !== 'all' ||
      level !== 'all' ||
      scope !== 'all' ||
      skill !== 'all' ||
      lifecycle !== 'all' ||
      deployment !== 'all' ||
      inference !== 'all' ||
      maker !== 'all' ||
      adoption !== 'all' ||
      featured;

    const nonTextMatches = (item: LandscapeItem) =>
      topicMatches(item.topics, topic) &&
      levelMatches(item.level, level) &&
      scopeMatches(item.scope, scope) &&
      skillMatches(item.skills, skill) &&
      (lifecycle === 'all' || item.lifecycle === lifecycle) &&
      deploymentMatches(item.deployment, deployment) &&
      inferenceMatches(item.inferenceLocation, inference) &&
      madeByMatches(item.madeBy, maker) &&
      costMatches(item.cost, cost) &&
      // OWNER DECISION 2026-10-30 (DESIGN.md, Landscape 8): "Widely used"
      // narrows the map to the rows with a published, sourced usage number.
      // It used to put them first and hide nothing; on the Map they already
      // lead every shelf as marks, so a reorder would barely move anything.
      (adoption === 'all' || Boolean(item.adoption)) &&
      (!featured || Boolean(item.landmark)) &&
      (coverage === 'all' ||
        (coverage === 'site-page' && !item.external) ||
        (coverage === 'landscape-only' && item.external));

    const eligibleTextRecords = landscape.categories.flatMap((category) =>
      category.subcategories.flatMap((sub) =>
        sub.items
          .filter(nonTextMatches)
          .map((item) => ({key: item.id, item, shelfLabel: sub.label, pillar: category.key, group: sub.group})),
      ),
    );
    const selectedSection = {pillar, group};
    const querySelection = selectLandscapeSection(eligibleTextRecords, needle, selectedSection);
    // Re-run the SAME text matcher within the existing newcomer level. A
    // count of newcomer rows in the current fallback set would be wrong:
    // bounded synonym recovery can choose a different set after a filter.
    // Related-fill results are suggestions, so never promise their count as
    // an exact refinement. No level or recommendation is inferred here.
    const newcomerSelection = level === 'all' && topic !== 'all'
      ? selectLandscapeSection(
          eligibleTextRecords.filter(({item}) => item.level === 'newcomer'),
          needle,
          selectedSection,
        )
      : null;

    // Shelf labels ride along so text search sees the same context as readers:
    // “prompt engineering course” can match an entry on “Courses you can
    // finish” even when its own summary never says “course”.
    const nextCategories = landscape.categories.map((category) => {
      const subcategories = category.subcategories.map((sub) => ({
        ...sub,
        visible: sub.items.filter(
          (item) =>
            nonTextMatches(item) &&
            inLandscapeSection(selectedSection, category.key, sub.group) &&
            querySelection.keys.has(item.id),
        ),
      }));
      return {
        ...category,
        subcategories,
        visibleCount: subcategories.reduce(
          (sum, sub) => sum + sub.visible.length,
          0,
        ),
      };
    });

    const visible = nextCategories.filter(
      (category) => !active || category.visibleCount > 0,
    );

    return {
      visibleCategories: visible,
      filterActive: active,
      nearMode: querySelection.relatedUsed,
      strictCount: querySelection.strictCount,
      newcomerCount: newcomerSelection && !newcomerSelection.relatedUsed
        ? newcomerSelection.keys.size
        : 0,
      shown: visible.reduce((sum, category) => sum + category.visibleCount, 0),
    };
  }, [
    allItems,
    pillar,
    group,
    cost,
    coverage,
    appliedQuery,
    searchTokensReady,
    landscape,
    level,
    lifecycle,
    deployment,
    inference,
    maker,
    adoption,
    featured,
    scope,
    skill,
    topic,
  ]);

  // What each pillar, area and shelf holds UNFILTERED, so a heading says
  // "12 of 651" while a filter is on instead of a stale total (judge.md
  // finding 4). Counted once from the data.
  const totals = useMemo(() => {
    const out = new Map<string, number>();
    for (const category of landscape.categories) {
      let categoryTotal = 0;
      for (const sub of category.subcategories) {
        categoryTotal += sub.items.length;
        out.set(`${category.key}/${sub.group}`, (out.get(`${category.key}/${sub.group}`) ?? 0) + sub.items.length);
        out.set(`shelf/${sub.key}`, sub.items.length);
      }
      out.set(category.key, categoryTotal);
    }
    return out;
  }, [landscape]);

  // A TYPED QUESTION WITH A SHORT ANSWER (DESIGN.md, Landscape 5): a search of
  // two characters or more that leaves RESULTS_MAX or fewer is answered as
  // results — "Names that match" first, then one row per entry by shelf, each
  // with what it is and its cost — not as a map with four headings over each
  // hit. Broader questions keep the narrowed map.
  const typedQuery = [...appliedQuery.trim()].length >= 2;
  // One character typed and nothing else chosen: a keystroke, not yet a
  // search (mapDensityFor's rule). The map narrows, but the page keeps its
  // shape — the contents stays, the long shelves stay folded — so the first
  // letter does not pull everything under the reader's eyes.
  const keystrokeOnly =
    filterActive &&
    !typedQuery &&
    query.trim() !== '' &&
    !featured &&
    [pillar, group, cost, coverage, topic, level, scope, skill, lifecycle, deployment, inference, maker, adoption].every(
      (value) => value === 'all',
    );
  const asResults = atlasMode === 'map' && typedQuery && shown > 0 && shown <= RESULTS_MAX;
  // The rows whose NAME holds what was typed, best first (landscapeFilter's
  // nameMatches): lifted above the shelves, and drawn once, there.
  // A broader answer stays a narrowed map, and still opens with the entry
  // whose name is exactly what was typed (exactNameMatches).
  const broadAnswer = atlasMode === 'map' && typedQuery && shown > RESULTS_MAX;
  const named = useMemo(() => {
    if (!asResults && !broadAnswer) return [];
    const rows = new Map<string, {item: LandscapeItem; shelfKey: string; shelfLabel: string; pillar: string; pillarLabel: string}>();
    for (const category of visibleCategories) {
      for (const sub of category.subcategories) {
        for (const item of sub.visible) {
          rows.set(item.id, {item, shelfKey: sub.key, shelfLabel: sub.label, pillar: category.key, pillarLabel: category.label});
        }
      }
    }
    const items = [...rows.values()].map((row) => row.item);
    return (asResults ? nameMatches(items, appliedQuery) : exactNameMatches(items, appliedQuery)).map((item) => rows.get(item.id)!);
  }, [asResults, broadAnswer, visibleCategories, appliedQuery]);
  const namedIds = useMemo(() => new Set(named.map((row) => row.item.id)), [named]);
  // "Shelves with that name" (landscapeFilter's shelfMatches): a category a
  // reader names ("gpu", "editor", "notebook") is one click away.
  const namedShelves = useMemo(
    () => (typedQuery ? shelfMatches(SHELF_REFS, appliedQuery) : []),
    [typedQuery, appliedQuery],
  );

  // The board: pillar → area → shelf, each shelf one list in its independent
  // category overview order (the Map splits it into marks and
  // names). Built in a memo from the filtered set, so opening a card (openId)
  // re-renders tiles and never re-sorts 3,874 rows. While filtering, an empty
  // shelf, area or pillar is not drawn — no heading stands over nothing.
  // The complete shelf stays one list. Its shared order also selects the
  // compact preview, without merging category-page task recommendations.
  // The field map heads the Map while nothing narrows it; it names the first
  // pillar, so that pillar's own band steps aside (Panel `lead`).
  const fieldShown = atlasMode === 'map' && (!filterActive || keystrokeOnly);
  const board = useMemo(() => {
    const order = (items: LandscapeItem[], overview: readonly string[]) => {
      const base = mapOverviewOrder(items, overview);
      if (lifecycle === 'deadline') {
        // A reader who asked for entries with a deadline is asking a question
        // about time: soonest first, a window already over on the reader's
        // clock after every live one. A date is a fact, not a verdict.
        return base
          .map((item, index) => ({item, index}))
          .sort((a, b) => {
            const pa = datePassed(a.item, readerToday);
            const pb = datePassed(b.item, readerToday);
            if (pa !== pb) return pa ? 1 : -1;
            const da = a.item.lifecycleDate ?? '';
            const db = b.item.lifecycleDate ?? '';
            if (da && db && da !== db) return da < db ? -1 : 1;
            if (da && !db) return -1;
            if (!da && db) return 1;
            return a.index - b.index;
          })
          .map(({item}) => item);
      }
      return base;
    };
    return visibleCategories
      .map((category) => {
        const groups = category.groups
          .map((group) => {
            const shelves = category.subcategories
              .filter(
                (sub) =>
                  sub.group === group.key &&
                  (sub.visible.length > 0 || (!filterActive && (sub.shelfTotal ?? 0) > 0)),
              )
              .map((sub) => {
                const overview = sub.overview ?? [];
                const items = order(sub.visible.filter((item) => !namedIds.has(item.id)), overview);
                return {key: sub.key, label: sub.label, shown: items.length, total: sub.items.length, items, overview};
              })
              // A shelf whose every match was lifted into "Names that match".
              .filter((shelf) => !filterActive || shelf.items.length > 0);
            // Where each shelf's box sits in the plate. Unfiltered, the
            // build-time layout; while a filter leaves the map a map, the
            // same function over what each shelf still holds.
            const places = filterActive
              ? platePlacements(
                  shelves.map((shelf) => {
                    const picked = new Set(shelf.overview);
                    return shelfLoad({
                      key: shelf.key,
                      total: shelf.items.length,
                      featured: shelf.items.filter((item) => item.landmark).length,
                      preferred: shelf.items.filter((item) => !item.landmark && picked.has(item.id)).length,
                      wrap: wrapShare(shelf.items, category.key),
                      phrases: featuredPhrases(shelf.items),
                    });
                  }),
                )
              : ATLAS.plates[`${category.key}/${group.key}`] ?? {};
            const stacks = plateStacks(places);
            return {
              key: group.key,
              label: group.label,
              description: group.description,
              shown: shelves.reduce((sum, shelf) => sum + shelf.shown, 0),
              total: totals.get(`${category.key}/${group.key}`) ?? 0,
              shelves: shelves.map((shelf) => ({...shelf, place: plateStyle(places[shelf.key], stacks)})),
            };
          })
          .filter((group) => group.shelves.length > 0);
        return {
          key: category.key,
          label: category.label,
          description: category.description,
          shown: groups.reduce((sum, group) => sum + group.shown, 0),
          total: totals.get(category.key) ?? category.visibleCount,
          groups,
        };
      })
      .filter((category) => category.groups.length > 0);
  }, [visibleCategories, filterActive, lifecycle, readerToday, totals, namedIds]);

  // The index (rail, bar, sheet) follows what the board draws.
  const indexBoard = useMemo(
    () =>
      board.map((category) => ({
        key: category.key,
        label: category.label,
        groups: category.groups.map((group) => ({
          key: group.key,
          label: group.label,
          shelves: group.shelves.map((shelf) => ({key: shelf.key, label: shelf.label})),
        })),
      })),
    [board],
  );

  // FEATURED, BY AREA: what the Map draws while the Featured toggle is on and
  // nothing is typed. Every Featured row the other filters keep, by pillar
  // and area, in each shelf's own order, each with who it is for (the
  // record's `recommendedFor`) and its cost. A typed search with Featured on
  // is answered as results, like any other search.
  const featuredView = atlasMode === 'map' && featured && query.trim() === '';
  // ...with the situation doors above it while Featured is the only thing
  // chosen (this is the old "Start here").
  const featuredOnly =
    featuredView &&
    [pillar, group, cost, coverage, topic, level, scope, skill, lifecycle, deployment, inference, maker, adoption].every(
      (value) => value === 'all',
    );
  const startPicks = useMemo(
    () =>
      !featuredView
        ? []
        : visibleCategories
            .map((category) => ({
              key: category.key,
              label: category.label,
              areas: category.groups
                .map((group) => ({
                  key: group.key,
                  label: group.label,
                  picks: category.subcategories
                    .filter((sub) => sub.group === group.key)
                    .flatMap((sub) =>
                      // Available ones only, as every preview on this map:
                      // a cohort, an unclear status or a passed window is
                      // Featured in its shelf and in the List, and is not
                      // suggested here (inPreview).
                      mapListOrder(sub.visible.filter((item) => inPreview(item, readerToday, category.key))).map((item) => ({
                        item,
                        shelfKey: sub.key,
                        shelfLabel: sub.label,
                      })),
                    ),
                }))
                .filter((area) => area.picks.length > 0),
            }))
            .filter((category) => category.areas.length > 0),
    [featuredView, visibleCategories, readerToday],
  );
  const startPickCount = startPicks.reduce(
    (sum, category) => sum + category.areas.reduce((count, area) => count + area.picks.length, 0),
    0,
  );
  // What the status line counts: what is drawn. "Featured, by area" leaves
  // out the Featured entries with set dates or a status to check (its "N
  // more … in the List" names them), so there it is the picks it draws; the
  // status said "145 of 4,041 shown" over 139 drawn (review round 2).
  const drawnCount = featuredView && startPickCount > 0 ? startPickCount : shown;

  // How much each tile says (mapDensityFor): the map, labelled tiles, or
  // Directory rows. A change the reader's TYPING caused waits until the typing
  // pauses, so the tiles do not change shape under their keystrokes — the map
  // still narrows as they type; only the labels and the switch to rows wait.
  // Anything else (a select, a chip, a tab, an arrival by URL) applies at once.
  // A typed question with RESULTS_MAX or fewer answers is rows (above).
  const targetDensity: MapDensity = asResults
    ? 'rows'
    : mapDensityFor({
        mode: atlasMode,
        query: appliedQuery,
        filterActive,
        shown,
        otherFilters:
          featured ||
          [pillar, group, cost, coverage, topic, level, scope, skill, lifecycle, deployment, inference, maker, adoption].some(
            (value) => value !== 'all',
          ),
      });
  // The waiting is src/lib/useTypingSettled.ts, shared since 2026-10-16 with
  // /learning's and /people's Icons-to-Names rule.
  const settledDensity = useTypingSettled<MapDensity>(targetDensity, typedAt, query, 'map');
  // Until the reader has typed in this field, nothing needs holding back: an
  // arrival by address (?q=korean), a select, a chip or a tab takes its
  // shape in the same render as its results. Waiting for the hook's effect
  // drew one frame of the folded map over results that were already
  // narrowed, with the count saying "114 of 4,041".
  const density = typedAt.current === 0 ? targetDensity : settledDensity;

  // Every tile carries a stable #landscape-entry-<id> fragment, so a guide,
  // an index page, or a shared URL can name one exact record. The id alone is
  // a useful native target with JavaScript disabled. Once hydration has made
  // the relevant desktop/mobile panel visible, enhance the same link by
  // opening its evidence body and moving keyboard focus to the summary. Do
  // this once per mounted target so later filter changes do not keep
  // reopening a card the reader deliberately closed.
  useEffect(() => () => document.documentElement.removeAttribute('data-landscape-arriving'), []);
  useEffect(() => {
    // A deep link may carry the exact entry name in `q`. Wait for that
    // deferred filter to finish before scrolling and opening: otherwise the
    // unfiltered map opens first and the filtered map then reflows the tile.
    // And wait for `isNarrow` and the tiles' density to settle: opening the
    // desktop drawer reserves inline-end room on the board, which repacks the
    // columns above the target.
    if (!urlInitialized || isFiltering || isNarrow === null || density !== targetDensity) return;
    const clearArrival = () => document.documentElement.removeAttribute('data-landscape-arriving');
    const prefix = '#landscape-entry-';
    if (!window.location.hash.startsWith(prefix)) {
      clearArrival();
      return;
    }
    let id: string;
    try {
      id = decodeURIComponent(window.location.hash.slice(prefix.length));
    } catch {
      clearArrival();
      return;
    }
    // An old bookmark: an id the catalogue retired, forwarded to what replaced
    // it (data/retired-ids.json). Only when the id is no row at all, so a live
    // row is never shadowed. The address is healed in place — replaceState
    // fires no hashchange — and the bookmark's ?q=, which named the OLD entry,
    // is dropped if it now hides the new one: the reader asked for the entry,
    // and a query that filters it away answers nothing.
    if (!ROW_IDS.has(id) && ROW_ALIASES[id]) {
      id = ROW_ALIASES[id];
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}${prefix}${encodeURIComponent(id)}`,
      );
      if (!document.getElementById(`landscape-entry-${id}`) && query.trim()) {
        setQuery('');
        return;
      }
    }
    if (handledEvidenceTarget.current === id) {
      clearArrival();
      return;
    }
    if (!ROW_IDS.has(id) && REMOVED_ROWS[id]) {
      clearArrival();
      const notice = document.getElementById(`landscape-entry-${id}`);
      notice?.scrollIntoView({block: 'center'});
      notice?.focus({preventScroll: true});
      handledEvidenceTarget.current = id;
      return;
    }
    const target = document.getElementById(`landscape-entry-${id}`);
    if (!target) {
      clearArrival();
      return;
    }
    // The map nests entries inside collapsible pillars, shelves and subgroups,
    // and an entry inside a closed one has no box at all. Open every ancestor
    // <details> and the phone/shelf fold before measuring.
    for (
      let group = target.parentElement?.closest('details');
      group;
      group = group.parentElement?.closest('details')
    ) {
      if (group === target) continue;
      group.open = true;
    }
    unfoldFor(target);
    if (target.getClientRects().length === 0) {
      clearArrival();
      return;
    }
    // On desktop, open the card first so useMapDrawer reserves its inline-end
    // room before we scroll and reveal the board; scrolling first jumped by
    // ~8,300px (CLS 1.66) when the columns above the target repacked. On a
    // phone, useMobileMapSheet locks body scroll at the current scrollY when
    // openId commits, so we must clear arrival and scroll before setOpenId.
    if (!isPhoneCard() && openId !== id) {
      setOpenId(id);
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      handledEvidenceTarget.current = id;
      clearArrival();
      target.scrollIntoView({block: 'center'});
      if (isPhoneCard()) {
        target.querySelector<HTMLElement>('summary')?.focus({
          preventScroll: true,
        });
        setOpenId(id);
      } else {
        target.querySelector<HTMLElement>('[data-standard-card]')?.focus({
          preventScroll: true,
        });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [density, filterActive, hashTick, isFiltering, isNarrow, openId, shown, targetDensity, urlInitialized]);

  // An old shelf anchor. #<pillar>-<key> is how the docs (17 links, 2026-09-24)
  // and shared URLs name one shelf on this map, and the key is a public
  // address: a renamed shelf used to leave its old anchor pointing at nothing,
  // with no target and no forward. Only when the anchor matches no element —
  // the pillar and group sections share this id pattern — and only through a
  // registered successor. The address is healed in place (replaceState fires
  // no hashchange), the pillar panel is opened the way a reader would open it,
  // and the shelf is scrolled to.
  useEffect(() => {
    if (!urlInitialized) return;
    const hash = window.location.hash;
    if (hash.length < 2 || document.getElementById(hash.slice(1))) return;
    const next = forwardPillarShelfHash(hash, SHELF_ALIASES, PILLAR_KEYS);
    if (!next) return;
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}${next}`,
    );
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(next.slice(1));
      if (!target) return;
      for (
        let fold = target.parentElement?.closest('details');
        fold;
        fold = fold.parentElement?.closest('details')
      ) {
        fold.open = true;
      }
      target.scrollIntoView({block: 'start'});
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hashTick, urlInitialized]);

  // A plain anchor on an address that also filters: the area guides link an
  // area's opportunities as /landscape?topic=rag-and-data#opportunities. The
  // browser goes to the anchor on arrival, while the page is still the
  // complete first paint with its panels shut; then the panels open and the
  // URL's filters shrink the page, and the anchor ends up far from the screen
  // (measured 2026-09-29: the "Opportunities 39 of 1,077" heading 490-1,159px
  // above the viewport, or the footer on the screen instead). So once the
  // filters have applied, the panels are laid out and the tiles are drawn, go
  // to it again — once per arrival (pendingAnchor: on load, or by a link to
  // this page), never on Back or Forward, where the position the browser
  // restores is the reader's own. #landscape-entry- anchors have their own
  // effect above, and an old shelf anchor its forward.
  useEffect(() => {
    if (!urlInitialized || isFiltering || isNarrow === null || density !== targetDensity) return;
    const hash = pendingAnchor.current;
    if (!hash) return;
    let target: HTMLElement | null = null;
    try {
      target = hash.startsWith('#landscape-entry-') ? null : document.getElementById(decodeURIComponent(hash.slice(1)));
    } catch {
      target = null;
    }
    if (!target) {
      pendingAnchor.current = null;
      return;
    }
    const anchor = target;
    const place = (): number => {
      anchor.scrollIntoView({block: 'start'});
      // The anchor's scroll margin clears the navbar and a one-row bar; a
      // topic adds rows to the sticky filter bar (its chip, the area's
      // lines), so measure what is stuck at the top and stop just below it,
      // where the heading can be read.
      const below = stickyBottom() + 8;
      const top = anchor.getBoundingClientRect().top;
      if (top < below) window.scrollBy(0, top - below);
      return anchor.getBoundingClientRect().top;
    };
    const frame = window.requestAnimationFrame(() => {
      pendingAnchor.current = null;
      let placed = place();
      if (pendingBrowseFocus.current === anchor.id) {
        pendingBrowseFocus.current = null;
        const summary = anchor.closest<HTMLElement>('summary') ?? anchor.querySelector<HTMLElement>('summary');
        summary?.focus({preventScroll: true});
      }
      // The page above the anchor can still change size after the filter: on
      // a phone the tiles switch density about two seconds in (the page above
      // shrank by some 30,000px, measured), and tiles grow as their logos and
      // facts arrive (203px). The browser's own scroll anchoring holds a tile
      // above it, not the anchor. So while the page changes size, hold the
      // anchor where it was put, until the reader scrolls, taps, clicks or
      // types, or for five seconds. (The page's <main> is observed: <body> is
      // the viewport's height here, whatever the page holds.)
      anchorHold.current?.();
      const observer = new ResizeObserver(() => {
        // Another address was followed: the hold is over, even before its
        // hashchange arrives. The browser has already gone to the new
        // target, and the plates it drew there change <main>'s size; holding
        // this anchor then would pull the reader back to the old one.
        if (window.location.hash !== hash) {
          release();
          return;
        }
        if (Math.abs(anchor.getBoundingClientRect().top - placed) > 8) placed = place();
      });
      const gestures = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      const release = (): void => {
        observer.disconnect();
        window.clearTimeout(timer);
        for (const gesture of gestures) window.removeEventListener(gesture, release);
        anchorHold.current = null;
      };
      const timer = window.setTimeout(release, 5000);
      for (const gesture of gestures) window.addEventListener(gesture, release, {passive: true});
      observer.observe(anchor.closest('main') ?? anchor.parentElement ?? anchor);
      anchorHold.current = release;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [density, hashTick, isFiltering, isNarrow, shown, targetDensity, urlInitialized]);
  // A hold still running when the page goes away ends with it.
  useEffect(() => () => anchorHold.current?.(), []);

  // One row per active filter, built from the same state the filtering reads
  // so a chip can never claim a constraint that is not applied. Order matches
  // the control order in the bar above, so removing a chip and re-setting the
  // control are visibly the same axis.
  const activeFilters: {
    key: string;
    axis: string;
    value: ReactNode;
    clear: () => void;
  }[] = [];
  if (query.trim()) {
    activeFilters.push({
      key: 'query',
      axis: translate({id: 'landscape.chip.axis.query', message: 'Search'}),
      value: `“${query.trim()}”`,
      clear: () => setQuery(''),
    });
  }
  if (pillar !== 'all') {
    activeFilters.push({
      key: 'pillar',
      axis: 'Show',
      value: [
        landscape.categories.find((category) => category.key === pillar)?.label ?? pillar,
        group === 'all' ? null : landscape.categories.find((category) => category.key === pillar)?.groups.find((entry) => entry.key === group)?.label ?? group,
      ].filter(Boolean).join(' / '),
      clear: () => {
        setPillar('all');
        setGroup('all');
        document.getElementById('landscape-q')?.focus({preventScroll: true});
      },
    });
  }
  if (coverage !== 'all') {
    activeFilters.push({
      key: 'coverage',
      // "Our guide: Yes / Not yet" — the words the select and the compare
      // table use (atlasNavigator contentStatusLabel).
      axis: translate({id: 'landscape.chip.axis.coverage', message: 'Our guide'}),
      value:
        coverage === 'site-page'
          ? translate({id: 'landscape.chip.guide', message: 'Yes'})
          : translate({
              id: 'landscape.chip.directory',
              message: 'Not yet',
            }),
      clear: () => setCoverage('all'),
    });
  }
  if (cost !== 'all') {
    activeFilters.push({
      key: 'cost',
      axis: translate({id: 'landscape.chip.axis.cost', message: 'Cost'}),
      value: cost === FREE_TO_START ? 'Free or free plan' : COST_LABELS[cost] ?? cost,
      clear: () => setCost('all'),
    });
  }
  if (lifecycle !== 'all') {
    activeFilters.push({
      key: 'lifecycle',
      axis: translate({
        id: 'landscape.chip.axis.lifecycle',
        message: 'Availability',
      }),
      value: LIFECYCLE_FILTER_LABELS[lifecycle] ?? lifecycle,
      clear: () => setLifecycle('all'),
    });
  }
  if (skill !== 'all') {
    activeFilters.push({
      key: 'skill',
      axis: translate({id: 'landscape.chip.axis.skill', message: 'Skill'}),
      value: SKILL_LABELS[skill] ?? skill,
      clear: () => setSkill('all'),
    });
  }
  if (topic !== 'all') {
    activeFilters.push({
      key: 'topic',
      axis: translate({id: 'landscape.chip.axis.topic', message: 'Topic'}),
      value: TOPIC_LABELS[topic] ?? topic,
      clear: () => setTopic('all'),
    });
  }
  if (level !== 'all') {
    activeFilters.push({
      key: 'level',
      axis: translate({id: 'landscape.chip.axis.level', message: 'Level'}),
      value: LEVEL_SHORT[level] ?? level,
      clear: () => setLevel('all'),
    });
  }
  if (scope !== 'all') {
    activeFilters.push({
      key: 'scope',
      axis: translate({id: 'landscape.chip.axis.scope', message: 'Format'}),
      value: SCOPE_SHORT[scope] ?? scope,
      clear: () => setScope('all'),
    });
  }
  // Not while Featured is the only thing chosen: its pressed toggle says so,
  // and a chip row above the situation doors said it a second time.
  if (featured && !featuredOnly) {
    activeFilters.push({
      key: 'featured',
      axis: translate({id: 'landscape.chip.axis.show', message: 'Show'}),
      value: 'Featured',
      clear: () => setFeatured(false),
    });
  }
  if (adoption !== 'all') {
    activeFilters.push({
      key: 'adoption',
      axis: translate({
        id: 'landscape.chip.axis.show',
        message: 'Show',
      }),
      value: translate({
        id: 'landscape.chip.value.widelyUsedOnly',
        message: 'Widely used',
      }),
      clear: () => setAdoption('all'),
    });
  }
  if (deployment !== 'all') {
    activeFilters.push({
      key: 'deployment',
      axis: translate({
        id: 'landscape.chip.axis.deployment',
        message: 'Where it runs',
      }),
      value: DEPLOYMENT_LABELS[deployment] ?? deployment,
      clear: () => setDeployment('all'),
    });
  }
  if (maker !== 'all') {
    activeFilters.push({
      key: 'maker',
      axis: translate({
        id: 'landscape.chip.axis.maker',
        message: 'Published by',
      }),
      value: (MADE_BY_LABELS as Record<string, string>)[maker] ?? maker,
      clear: () => setMaker('all'),
    });
  }
  if (inference !== 'all') {
    activeFilters.push({
      key: 'inference',
      axis: translate({
        id: 'landscape.chip.axis.inference',
        message: 'Where the AI runs',
      }),
      value: INFERENCE_SELECT[inference] ?? inference,
      clear: () => setInference('all'),
    });
  }
  // Counted from the same data the filters read, so a route can never promise
  // a number the map will not produce. A route that would return nothing is
  // not rendered at all — an entry path to an empty page is worse than no
  // entry path.
  const entryRoutes = useMemo(
    () =>
      ENTRY_ROUTES.map((route) => ({
        ...route,
        count: allItems.filter(
          (item) =>
            topicMatches(item.topics, route.filters.topic ?? 'all') &&
            levelMatches(item.level, route.filters.level ?? 'all'),
        ).length,
      })).filter((route) => route.count > 0),
    [allItems],
  );
  // Start here already offers the same pick-a-tool filter as a situation
  // door. Repeating it under "Or jump to a ready-made list" with the same
  // first-person label made one question point at two controls.
  const uniqueEntryRoutes = useMemo(() => {
    const sceneSignatures = new Set(
      STARTING_POINT_SCENES.filter((scene) => scene.filters).map((scene) =>
        JSON.stringify({
          topic: scene.filters?.topic,
          level: scene.filters?.level,
        }),
      ),
    );
    return entryRoutes.filter(
      (route) =>
        !sceneSignatures.has(
          JSON.stringify({
            topic: route.filters.topic,
            level: route.filters.level,
          }),
        ),
    );
  }, [entryRoutes]);

  // The href form of an entry route. The page already reads ?topic=&level=
  // on mount, so a plain link to /landscape with those params IS the route —
  // which is what makes the cards safe to server-render: clicked before
  // hydration, the link navigates and the mount effect applies the filters;
  // clicked after, onClick intercepts and it is instant. Only with JavaScript
  // fully off does it degrade to the unfiltered map, which the noscript note
  // already discloses about every filter on this page.
  const entryRouteHref = (filters: {
    topic?: string;
    level?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters.topic) params.set('topic', filters.topic);
    if (filters.level) params.set('level', filters.level);
    return `/landscape?${params.toString()}`;
  };

  const applyEntryRoute = (filters: {
    topic?: string;
    level?: string;
  }) => {
    // Replace rather than merge: these are entry points, and a reader clicking
    // one after another should get that question, not the intersection of
    // every question they have tried.
    setQuery('');
    setPillar('all');
    setGroup('all');
    setCost('all');
    setCoverage('all');
    setScope('all');
    setSkill('all');
    setLifecycle('all');
    setDeployment('all');
    setInference('all');
    setMaker('all');
    setAdoption('all');
    setFeatured(false);
    setTopic(filters.topic ?? 'all');
    setLevel(filters.level ?? 'all');
  };

  // useCallback, because Tile is memo() and this was its only unstable prop.
  // Re-created every render, it invalidated the memo on all 2,735 tiles
  // whenever ANY page state changed — opening one card, dragging the tile
  // size, crossing the 767px breakpoint. The setter form needs no dependency,
  // so the identity is stable for the life of the page.
  const onToggleCompare = useCallback((id: string) => {
    setCompareIds((current) => toggleCompareSelection(current, id));
  }, []);

  const onAtlasMode = (next: AtlasMode) => {
    setAtlasMode(next);
  };

  // Said by the status line and drawn in the chip row (see both): how many
  // match the words typed, and how many close relatives fill in after them.
  const nearModeText =
    strictCount === 0
      ? translate({
          id: 'landscape.filter.nearNone',
          message: 'No exact matches; these are the closest related',
        })
      : translate(
          {
            id: strictCount === 1 ? 'landscape.filter.nearOne' : 'landscape.filter.nearMode',
            message:
              strictCount === 1
                ? '1 exact match, plus {related} related'
                : '{strict} exact matches, plus {related} related',
          },
          {
            strict: strictCount.toLocaleString('en-US'),
            related: (shown - strictCount).toLocaleString('en-US'),
          },
        );

  const compareItems = compareIds
    .map((id) => allItems.find((item) => item.id === id))
    .filter((item): item is LandscapeItem => Boolean(item));
  // Languages by name in the compare table, as the cards print them.
  const compareCards = compareItems.map((item) =>
    buildStandardCard(item, (code) => languageNames(code).english),
  );
  const compareRows = compareFieldRows(compareCards);

  const clearAllFilters = () => {
    setQuery('');
    setPillar('all');
    setGroup('all');
    setCost('all');
    setCoverage('all');
    setTopic('all');
    setLevel('all');
    setScope('all');
    setSkill('all');
    setLifecycle('all');
    setDeployment('all');
    setInference('all');
    setMaker('all');
    setAdoption('all');
    setFeatured(false);
  };
  const browseAfterRemoval = () => {
    clearAllFilters();
    setAtlasMode('directory');
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    setHashTick((tick) => tick + 1);
    window.requestAnimationFrame(() => {
      const board = document.getElementById('atlas-mode-panel');
      board?.scrollIntoView({block: 'start'});
      board?.focus({preventScroll: true});
    });
  };

  // Every pillar is open once the page has hydrated, at every width, and
  // its summary is hidden then: the chapters are flat (Panel). The server
  // HTML keeps them closed (validate-build.mjs asserts it) and CSS paints
  // their contents anyway wherever ::details-content can be styled.
  const panelOpen = isNarrow !== null;
  // "Shelves with that name": leave the search for that whole shelf on the
  // map. A request, so the arrival effect places it once the map is whole.
  const goToShelf = (anchor: string) => {
    clearAllFilters();
    pendingAnchor.current = `#${anchor}`;
    window.location.hash = anchor;
    setHashTick((tick) => tick + 1);
  };
  const advancedFilterCount = [
    topic,
    skill,
    level,
    scope,
    coverage,
    lifecycle,
    deployment,
    inference,
    maker,
  ].filter((value) => value !== 'all').length;

  return (
    <Layout
      title={translate({id: 'landscape.meta.title', message: 'Landscape'})}
      description={translate({
        id: 'landscape.meta.description',
        message:
          'Every AI coding tool, learning resource and opportunity we\u2019ve checked, on one map. Start from your situation, or browse by what each one helps you do.',
      })}>
      {/* How much each tile says, as a store: only the parts that print extra
          words read it, so a density change does not re-render every tile. */}
      <DensityProvider density={density}>
      <main ref={mainRef} className={styles.main} data-atlas-mode={atlasMode} onClickCapture={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
        if (!link?.hash) return;
        // Native fragment clicks are explicit arrivals too, including a
        // second click on the current address, which fires no hashchange.
        pendingAnchor.current = link.hash;
        if (window.location.hash === link.hash) {
          handledEvidenceTarget.current = null;
          setHashTick((tick) => tick + 1);
        }
      }}>
        {/* THE TOP OF THE PAGE, rethought 2026-09-26 for the reader who comes
            back: the title, one line saying what this is, and the view switch
            (Map | List since 2026-11-11) on one row. What a newcomer reads once — what the words mean, the
            counts behind the map, the other two maps, what a larger tile means
            and how each list is ordered — is one "About this map" disclosure
            away at every width (it was five paragraphs above the map on a wide
            screen), and Start here is still the first tab. */}
        {/* The site's own header (src/components/PageHeader), round 2
            (SITE-REVIEW items 2, 16 and 18): the title at the site's page
            size, the lead in body ink, the sibling maps and "About this map"
            on its facts line, and the three modes beside the title as one
            segmented control. In the map's measure and gutter as before, so
            it starts where the board does. On a phone the lead and the
            sibling maps are in the disclosure, and "About" sits at the end of
            the modes' row (landscape.module.css, .mapHeader). */}
        <div className={`container ${styles.pageHeaderInner}`}>
          <PageHeader
            className={styles.mapHeader}
            title={<Translate id="landscape.title">The AI coding landscape</Translate>}
            lead={
              <>
              {/* The count sits in the sentence that explains it, with
                  thousands separators as the homepage prints the same
                  number; the live status line answers what the filters
                  left. Short enough that "About this map" and the two
                  sibling maps share its line at 1280 and up. */}
              <Translate
                id="landscape.lead.counted"
                values={{mapTotal: mapTotal.toLocaleString('en-US')}}>
                {'{mapTotal} tools, learning resources and opportunities, each checked at its official source.'}
              </Translate>
              </>
            }
            meta={
              <div className={styles.leadRow}>
                {/* The two sibling maps stay one click from the title, not
                    only inside "About this map": a reader looking for a
                    person, or only for learning material, should not have
                    to open a disclosure to learn this map is the wrong one
                    (people.spec.ts pins the People half). On a phone they
                    are in the disclosure, where the lead is too. Before
                    the disclosure in the document, so the first /people
                    link on the page is a drawn one, and drawn before it
                    too, so the tab order is the screen order. */}
                <p className={styles.otherMaps}>
                  <Link to="/people">
                    <Translate id="landscape.people.short">People to follow</Translate>
                  </Link>
                  {' · '}
                  <Link to="/learning">
                    <Translate id="landscape.learning.short">Learning map</Translate>
                  </Link>
                </p>
                <details className={styles.about}>
                  <summary aria-label={translate({id: 'landscape.about', message: 'About this map'})}>
                    <span className={styles.aboutFull} aria-hidden="true">
                      <Translate id="landscape.about">About this map</Translate>
                    </span>
                    <span className={styles.aboutCompact} aria-hidden="true">
                      <Translate id="landscape.about.short">About</Translate>
                    </span>
                  </summary>
                  <div className={styles.aboutBody}>
                    <p>
                      {/* The glossary, at the point of confusion: the entry
                          names and summaries are full of words a newcomer
                          has not met, and the filter labels use some too. */}
                      <Link to="/docs/start-here/glossary">
                        <Translate id="landscape.lead.glossary">
                          New to the words on this page?
                        </Translate>
                      </Link>{' '}
                      <Translate id="landscape.about.views">
                        {'The Map shows everything grouped by what it helps you do, with the field’s areas first. The List shows the same things, each with a line on what it is. Featured narrows either to the entries our editors highlight, each with who it suits.'}
                      </Translate>
                    </p>
                    <p>
                      {/* Not "N directory entries": Directory is also the
                          tab that lists all of them. Every row is checked at
                          its source; a guide is a page we wrote on top. */}
                      {/* With the total: on a phone the lead that says it is
                          hidden, and this is the first count a reader meets. */}
                      <Translate
                        id="landscape.breakdown"
                        values={{
                          mapTotal: mapTotal.toLocaleString('en-US'),
                          sitePage: sitePageCount.toLocaleString('en-US'),
                        }}>
                        {'We’ve written guides for {sitePage} of the {mapTotal} — look for “Our guide” on a card.'}
                      </Translate>
                    </p>
                    {/* This map answers "what exists that I can use"; People
                        answers "whose work should I read", and Learning holds
                        the same learning rows under filters this page does
                        not offer. */}
                    <p>
                      <Translate id="landscape.people">
                        Looking for people rather than things?
                      </Translate>{' '}
                      <Link to="/people">
                        <Translate id="landscape.people.link">People to follow</Translate>
                      </Link>
                      {' · '}
                      <Translate id="landscape.learning">Only want things to learn from?</Translate>{' '}
                      <Link to="/learning">
                        <Translate id="landscape.learning.link">The Learning map</Translate>
                      </Link>
                    </p>
                    {/* The Featured promise (K1, K2) and the order, once. The
                        legend under the contents says the same in one line.
                        CHANGED 2026-10-31 (terms round): a large logo is
                        Featured and nothing else; Widely used is a sourced
                        number said in words, never by size. */}
                    <p>
                      <Translate id="landscape.filter.pickOrder.map">
                        {'Logos ringed in blue are Featured: entries our editors highlight, each with the reason and who it suits. They lead their shelf. A short shelf then shows every entry; a long one shows a compact selection of representative options, and Show all opens the complete shelf. Detailed task guidance is on category pages. Uncertain availability, cohort schedules and passed windows stay behind Show all. “Widely used” marks an entry whose provider publishes a usage number we checked; its card shows the number and the source. It never makes a logo larger. Nobody can pay for placement; the order is an editorial guide, not a popularity ranking.'}
                      </Translate>{' '}
                      <Link to="/docs/start-here/how-we-verify#larger-tiles-our-picks">
                        <Translate id="landscape.filter.howWeChoose">How we choose</Translate>
                      </Link>
                    </p>
                    <p>
                      <Translate id="landscape.about.cards">
                        {'Open any tile for its cost, language, access and sources. If a provider doesn’t say what something costs, we write “Cost unknown” — we never guess.'}
                      </Translate>
                    </p>
                  </div>
                </details>
              </div>
            }
            actions={
              <>
              {/* The two views are page navigation, not filters, so they sit
                  beside the title and scroll away with it rather than taking a
                  row of the sticky bar. (Featured, which was a third tab here,
                  is a filter and sits in the bar.) */}
              <div
              className={styles.atlasTabs}
              role="tablist"
              aria-label={translate({
                id: 'landscape.view.label',
                message: 'Landscape view',
              })}>
              {ATLAS_MODES.map((next) => (
                <button
                  key={next}
                  type="button"
                  role="tab"
                  id={`atlas-mode-${next}`}
                  aria-selected={atlasMode === next}
                  aria-controls="atlas-mode-panel"
                  tabIndex={atlasMode === next ? 0 : -1}
                  onClick={() => onAtlasMode(next)}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
                      return;
                    }
                    event.preventDefault();
                    const index = ATLAS_MODES.indexOf(next);
                    const step = event.key === 'ArrowRight' ? 1 : -1;
                    const target =
                      ATLAS_MODES[
                        (index + step + ATLAS_MODES.length) % ATLAS_MODES.length
                      ];
                    onAtlasMode(target);
                    document.getElementById(`atlas-mode-${target}`)?.focus();
                  }}>
                  {ATLAS_MODE_LABELS[next]}
                </button>
              ))}
              </div>
              </>
            }
          />
          <script
            dangerouslySetInnerHTML={{
              __html:
                "try{if(location.hash.indexOf('#landscape-entry-')===0){var d=document.documentElement;d.setAttribute('data-landscape-arriving','');addEventListener('error',function(e){var t=e.target;if(t===window||t&&t.tagName==='SCRIPT')d.removeAttribute('data-landscape-arriving')},true)}}catch(e){}",
            }}
          />
          {removedTarget && (
            <section id={`landscape-entry-${removedTarget.id}`} tabIndex={-1} aria-label="Removed directory entry" className={styles.entryNote} data-removed-entry="">
              <p><strong>{removedTarget.name}</strong> is no longer listed in this directory.</p>
              <p>{removedTarget.reason}</p>
              <button type="button" className={styles.textButton} onClick={browseAfterRemoval}>Browse the complete directory</button>
            </section>
          )}
        </div>

        <div className={styles.filterBar} data-landscape-filter-bar>
          <div className={`container ${styles.pageMeasure}`}>
            <div className={styles.filterPrimaryRow}>
              {/* One implementation of the phone drawer for every map, in
                  src/components/FilterDrawer. Search and the Adoption toggle
                  stay visible at every width; the selects fold behind a
                  counted Filters button below 768px. The component owns no
                  filter state: the URL, deep links and Back/Forward are
                  still this page's. */}
              <FilterDrawer
                id="landscape-filter-drawer"
                title={translate({
                  id: 'landscape.filter.drawerTitle',
                  message: 'Filters',
                })}
                activeCount={advancedFilterCount + Number(cost !== 'all')}
                showLabel={
                  filterActive
                    ? `Show ${drawnCount.toLocaleString('en-US')} of ${mapTotal.toLocaleString('en-US')}`
                    : `Show all ${mapTotal.toLocaleString('en-US')}`
                }
                labels={{
                  toggle: translate({
                    id: 'landscape.filter.drawer',
                    message: 'Filters',
                  }),
                  close: translate({
                    id: 'landscape.filter.drawerClose',
                    message: 'Close filters',
                  }),
                  dismiss: translate({
                    id: 'landscape.filter.drawerDismiss',
                    message: 'Close filters',
                  }),
                }}
                always={
                  <>
                    {/* A real label: screen readers announced this box as
                        "Filter", and the clipped placeholder was the only thing
                        saying what it searches. */}
                    <label className={styles.srOnly} htmlFor="landscape-q">
                      <Translate id="landscape.filter.label">Search names and summaries</Translate>
                    </label>
                    <input
                      className={styles.searchInput}
                      id="landscape-q"
                      type="search"
                      value={query}
                      autoComplete="off"
                      onChange={(event) => {
                        wantSearchTokens();
                        typedAt.current = Date.now();
                        setQuery(event.target.value);
                      }}
                      // Says what it searches: the navbar's field, 200px up,
                      // also said "Search" and searches the whole site
                      // (audit/landscape.md problem 12). The field has a row
                      // of its own on a phone, so the words fit at 320px.
                      placeholder={translate(
                        {
                          id: 'landscape.filter.findIn',
                          message: 'Find in these {mapTotal} entries',
                        },
                        {mapTotal: mapTotal.toLocaleString('en-US')},
                      )}
                    />
                    {/* FEATURED: the editors' highlights, each with its reason
                        and who it suits. A toggle here since 2026-11-11 (it
                        was the "Start here" tab, a third view whose job two
                        other pages also do); it composes with search, every
                        filter and the List. */}
                    <button
                      id="landscape-featured"
                      type="button"
                      className={styles.shortlistToggle}
                      aria-label={translate({
                        id: 'landscape.toggle.featuredLabel',
                        message: 'Featured: show only the entries our editors highlight',
                      })}
                      aria-pressed={featured}
                      onClick={() => setFeatured((current) => !current)}>
                      <Translate id="landscape.filter.featuredToggle">Featured</Translate>
                    </button>
                    {/* The one control readers asked for by name, and the one they
                        could not find twice: first under "More filters", then inside
                        the phone drawer. It sits OUTSIDE the drawer so it is visible
                        at every width, beside the control that opens the rest. */}
                    <button
                      id="landscape-adoption"
                      type="button"
                      className={styles.shortlistToggle}
                      // The visible label is short because this bar is sticky and
                      // a second line of it costs a fifth of a laptop screen — a
                      // longer label regrew it to 144px and the placement test caught
                      // it. It says what pressing it shows ("Adoption" was a noun
                      // on a button); the accessible name starts with the same
                      // words, and the note under the bar explains the order.
                      aria-label={translate({
                        id: 'landscape.toggle.widelyUsedLabel',
                        message: 'Widely used: show only the ones with a published usage number',
                      })}
                      aria-pressed={adoption !== 'all'}
                      onClick={() =>
                        setAdoption(adoption === 'all' ? 'shortlist' : 'all')
                      }>
                      <Translate id="landscape.filter.widelyUsedToggle">
                        Widely used
                      </Translate>
                    </button>
                  </>
                }
                status={
                  <>
                    {/* No S/M/L size control since 2026-09-23. It only rescaled
                        logos (no ordinary tile gained a name at any size), on
                        phones it overlapped the 44px rows at S and padded them
                        with dead space at L, and it cost a row of this sticky
                        bar. Browser zoom does the same job. ?tile= in an old
                        link is read and ignored. */}
                    <p className={styles.statusLine} role="status">
                      {/* While a typed query is still being applied, say so:
                          the count otherwise read "3244 of 3244" under a
                          filled search box. It covers the deferred-render lag
                          only; on a ?q= arrival the full count still shows
                          for the second or two before the URL is read. */}
                      {/* "All 3,713 shown" until something narrows the map —
                          never "3713 of 3713" — then "277 of 3,713 shown",
                          with thousands separators like every other count. */}
                      {isFiltering || (searchTokensLoading && query.trim() && strictCount < 10) ? (
                        <Translate
                          id="landscape.filter.searching"
                          values={{query: query.trim()}}>
                          {'Searching for “{query}”…'}
                        </Translate>
                      ) : filterActive ? (
                        // Always out of the whole map (2026-11-11): the
                        // denominator used to shrink to the rows that carry
                        // the chosen field ("610 of 2,155"), a number no
                        // reader could place. The last word steps aside
                        // between 768 and 1099px, where the row is tight
                        // (.statusWord); a screen reader still hears it.
                        <>
                          <Translate
                            id="landscape.filter.shownOf"
                            values={{
                              shown: drawnCount.toLocaleString('en-US'),
                              total: mapTotal.toLocaleString('en-US'),
                            }}>
                            {'{shown} of {total}'}
                          </Translate>
                          <span className={styles.statusWord}> shown</span>
                        </>
                      ) : (
                        <>
                          <Translate
                            id="landscape.filter.shownAll"
                            values={{total: mapTotal.toLocaleString('en-US')}}>
                            {'All {total}'}
                          </Translate>
                          <span className={styles.statusWord}> shown</span>
                        </>
                      )}
                      {/* Read with the count; DRAWN in the chip row below.
                          The count sits in a fixed slot at 1100px and up so
                          the search box keeps its width while a reader
                          types (it went 432 -> 441 -> 458 -> 577px for
                          "supabase", judged 2026-09-27), and this sentence
                          would not fit the slot. */}
                      {nearMode && shown > 0 && (
                        <span className={styles.srOnly}>
                          {' — '}
                          {nearModeText}
                        </span>
                      )}
                    </p>
                  </>
                }>
              <span
                className={`${styles.filterField} ${styles.primaryFilterField}`}>
                <label className={styles.srOnly} htmlFor="landscape-cost">
                  <Translate id="landscape.filter.cost">Cost</Translate>
                </label>
                <select
                  id="landscape-cost"
                  value={cost}
                  onChange={(event) => setCost(event.target.value)}>
                  <option value="all">
                    {translate({id: 'landscape.filter.anyCost', message: 'All costs'})}
                  </option>
                  {/* "Free or free plan" is the three recorded values a
                      beginner means by "free"; the group shows that they are
                      its parts (they read as four near-synonyms in one flat
                      list), and the rest are costs of their own. */}
                  {costOptions
                    .filter(([key]) => key === FREE_TO_START)
                    .map(([key, label, count]) => (
                      <option key={key} value={key}>
                        {`${label} (${count.toLocaleString('en-US')})`}
                      </option>
                    ))}
                  <optgroup label="Free or free plan, by kind">
                    {costOptions
                      .filter(([key]) => FREE_TO_START_COSTS.includes(key))
                      .map(([key, label, count]) => (
                        <option key={key} value={key}>
                          {`${label} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Other costs">
                    {costOptions
                      .filter(([key]) => key !== FREE_TO_START && !FREE_TO_START_COSTS.includes(key))
                      .map(([key, label, count]) => (
                        <option key={key} value={key}>
                          {`${label} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                  </optgroup>
                </select>
              </span>
              {/* MORE FILTERS IS A POPOVER (whole-site round, 2026-11-11;
                  audit/landscape.md problem 4). Its nine selects used to
                  open INSIDE the sticky bar, which then covered 488px of a
                  900px screen, stayed open after a choice and ignored
                  Escape. It hangs under the bar now, over the map, and
                  closes on Escape or a press outside it; the button's badge
                  says how many of its filters are on. On a phone it is not
                  a disclosure at all: the drawer lists every select. */}
              <details
                ref={moreFiltersRef}
                className={styles.advancedFilters}
                data-landscape-more-filters=""
                open={moreOpen || isNarrow === true}
                onToggle={(event) => {
                  if (isNarrow !== true) setMoreOpen(event.currentTarget.open);
                }}>
                <summary>
                  <Translate id="landscape.filter.more">More filters</Translate>
                  {advancedFilterCount > 0 && (
                    <span className={styles.advancedCount}>
                      {advancedFilterCount}
                    </span>
                  )}
                </summary>
                <div className={styles.advancedPanel}>
                  {/* Learning topic, the first of the less-used axes since
                      2026-10-31 (the Map's toolbar is search, cost, Widely
                      used and this disclosure). Counted from the rendered
                      data, so an option can never promise results it does
                      not have. */}
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-topic">
                      <Translate id="landscape.filter.topic">Topic</Translate>
                    </label>
                    <select
                      id="landscape-topic"
                      value={topic}
                      onChange={(event) => setTopic(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyTopic',
                          message: 'All topics',
                        })}
                      </option>
                      {topicOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${TOPIC_LABELS[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-skill">
                      <Translate id="landscape.filter.skill">Skill</Translate>
                    </label>
                    <select
                      id="landscape-skill"
                      value={skill}
                      onChange={(event) => setSkill(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anySkill',
                          message: 'Any skill',
                        })}
                      </option>
                      {skillOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${SKILL_LABELS[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  {/* Level is strict: a row appears under its own level only
                      (a catalog under the level where a learner starts). */}
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-level">
                      <Translate id="landscape.filter.level">Level</Translate>
                    </label>
                    <select
                      id="landscape-level"
                      value={level}
                      onChange={(event) => setLevel(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyLevel',
                          message: 'Any level',
                        })}
                      </option>
                      {levelOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${LEVEL_SHORT[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-scope">
                      <Translate id="landscape.filter.scope">Format</Translate>
                    </label>
                    <select
                      id="landscape-scope"
                      value={scope}
                      onChange={(event) => setScope(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyScope',
                          message: 'Any format',
                        })}
                      </option>
                      {/* The card's words, so a reader picks what they read:
                          "A course you can finish", not "Course" or "Size". */}
                      {scopeOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${SCOPE_LABELS[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    {/* Whether we have written a guide to it. Every row is
                        checked at its source either way, which "Verified
                        directory entry" used to imply only of the rest. */}
                    <label htmlFor="landscape-coverage">
                      <Translate id="landscape.filter.coverage">
                        Our guide
                      </Translate>
                    </label>
                    <select
                      id="landscape-coverage"
                      value={coverage}
                      onChange={(event) => setCoverage(event.target.value)}>
                      <option value="all">
                        {translate({id: 'landscape.filter.all', message: 'Any'})}
                      </option>
                      <option value="site-page">
                        {translate({
                          id: 'landscape.filter.sitePage',
                          message: 'Yes',
                        })}
                      </option>
                      <option value="landscape-only">
                        {translate({
                          id: 'landscape.filter.landscapeOnly',
                          message: 'Not yet',
                        })}
                      </option>
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-lifecycle">
                      <Translate id="landscape.filter.lifecycle">
                        Availability
                      </Translate>
                    </label>
                    <select
                      id="landscape-lifecycle"
                      value={lifecycle}
                      onChange={(event) => setLifecycle(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyLifecycle',
                          message: 'Any status',
                        })}
                      </option>
                      {lifecycleOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${LIFECYCLE_FILTER_LABELS[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-deployment">
                      <Translate id="landscape.filter.deployment">
                        Where it runs
                      </Translate>
                    </label>
                    <select
                      id="landscape-deployment"
                      value={deployment}
                      onChange={(event) => setDeployment(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyDeployment',
                          message: 'Anywhere',
                        })}
                      </option>
                      {deploymentOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${DEPLOYMENT_LABELS[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-inference">
                      <Translate id="landscape.filter.inference">
                        Where the AI runs
                      </Translate>
                    </label>
                    <select
                      id="landscape-inference"
                      value={inference}
                      onChange={(event) => setInference(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyInference',
                          message: 'Anywhere',
                        })}
                      </option>
                      {inferenceOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${INFERENCE_SELECT[key]} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className={styles.filterField}>
                    <label htmlFor="landscape-maker">
                      <Translate id="landscape.filter.maker">Published by</Translate>
                    </label>
                    <select
                      id="landscape-maker"
                      value={maker}
                      onChange={(event) => setMaker(event.target.value)}>
                      <option value="all">
                        {translate({
                          id: 'landscape.filter.anyMaker',
                          message: 'Any publisher',
                        })}
                      </option>
                      {makerOptions.map(([key, count]) => (
                        <option key={key} value={key}>
                          {`${(MADE_BY_LABELS as Record<string, string>)[key] ?? key} (${count.toLocaleString('en-US')})`}
                        </option>
                      ))}
                    </select>
                  </span>
                </div>
              </details>
              </FilterDrawer>
            </div>
          </div>
        </div>

        {/* UNDER THE BAR, NOT IN IT (whole-site round, 2026-11-11): the
            chips, the routes out of a narrowed map and the notes scroll away
            with the page, so the sticky bar is one row whatever is chosen.
            One active filter used to make it 111px. */}
        <div className={styles.filterBelow} data-landscape-filter-below="">
          <div className={`container ${styles.pageMeasure}`}>
            <div className={styles.filterBelowRows}>
              {searchTokensFailed && query.trim() !== '' && (
                <p className={styles.searchRecovery} role="status" data-landscape-search-recovery>
                  <span><Translate id="landscape.filter.searchDataFailed">
                    Some search data did not load. These results may miss relevant entries.
                  </Translate></span>
                  <button type="button" className={styles.searchRetry} disabled={searchTokensLoading} onClick={(event) => {
                    // A keyboard reader continues in the same query field
                    // when this temporary recovery action disappears.
                    if (event.detail === 0) document.getElementById('landscape-q')?.focus({preventScroll: true});
                    retrySearchTokens();
                  }}>
                    {searchTokensLoading ? <Translate id="landscape.filter.retryingSearch">Retrying search…</Translate> :
                      <Translate id="landscape.filter.retrySearch">Retry search</Translate>}
                  </button>
                </p>
              )}
              {/* Chips expose every active constraint even while the less-used
                  controls are collapsed under More filters. Each chip is its
                  own undo, so a shared URL never hides what narrowed the map. */}
              {activeFilters.length > 0 && (
                <div className={styles.chipRow}>
                  {activeFilters.map((active) => (
                    <button
                      key={active.key}
                      type="button"
                      data-landscape-filter-chip={active.key}
                      className={styles.chip}
                      onClick={active.clear}>
                      <span className={styles.chipAxis}>{active.axis}</span>
                      <span>{active.value}</span>
                      <span className={styles.chipX} aria-hidden="true">
                        ×
                      </span>
                      <span className={styles.srOnly}>
                        <Translate id="landscape.filter.chipRemove">
                          — remove this filter
                        </Translate>
                      </span>
                    </button>
                  ))}
                  {/* With nothing left, the answer under the bar has its
                      own "Clear filters" beside the message; one is enough. */}
                  {shown > 0 ? (
                    <button
                      type="button"
                      className={styles.chipClear}
                      onClick={clearAllFilters}>
                      <Translate id="landscape.filter.clearAll">
                        Clear all filters
                      </Translate>
                    </button>
                  ) : null}
                  {/* The status line's live region reads this sentence; it
                      is drawn here, where it costs no row of its own. */}
                  {nearMode && shown > 0 && (
                    <span className={styles.nearNote} aria-hidden="true">
                      {nearModeText}
                    </span>
                  )}
                  {/* The same result set in the other mode (grafted from the
                      mosaic alternative, Option A). Offered, never forced: a
                      medium search stays a labelled map, and moving the
                      selected tab under a reader is surprising. Not while a
                      narrowed map already draws its few results as rows, where
                      Directory would show the same rows. */}
                  {atlasMode === 'map' && filterActive && shown > 0 && density !== 'rows' && (
                    <button
                      type="button"
                      className={`${styles.textButton} ${styles.modeSwitch}`}
                      data-landscape-mode-switch="directory"
                      onClick={() => onAtlasMode('directory')}>
                      <Translate
                        id="landscape.filter.seeAsList"
                        values={{shown: shown.toLocaleString('en-US')}}>
                        {'See these {shown} as a list'}
                      </Translate>
                    </button>
                  )}
                  {atlasMode === 'directory' && filterActive && shown > 0 && (
                    <button
                      type="button"
                      className={`${styles.textButton} ${styles.modeSwitch}`}
                      data-landscape-mode-switch="map"
                      onClick={() => onAtlasMode('map')}>
                      <Translate
                        id="landscape.filter.seeOnMap"
                        values={{shown: shown.toLocaleString('en-US')}}>
                        {'See these {shown} on the map'}
                      </Translate>
                    </button>
                  )}
              {/* The reverse of the topic chip on /people. This map answers
                      "what exists for this topic"; the other answers "who publishes
                      about it". The link appears only once a topic is chosen, so it
                      is a route out of a narrowed view rather than another
                      permanent control competing for the filter bar. */}
                  {topic !== 'all' && TOPICS_WITH_PEOPLE.has(topic) && (
                    <Link className={styles.peopleForTopic} to={`/people?topic=${topic}`}>
                      <Translate id="landscape.filter.peopleForTopic">
                        People publishing about this
                      </Translate>
                      {(peopleCountsByTopic as Record<string, number>)[topic] ? (
                        <span className={styles.peopleForTopicCount}>
                          {(peopleCountsByTopic as Record<string, number>)[topic]}
                        </span>
                      ) : null}
                      {' \u2192'}
                    </Link>
                  )}
                  {topic !== 'all' &&
                    (topicLearningCounts as Record<string, number>)[topic] > 0 && (
                      <Link className={styles.peopleForTopic} to={`/learning?topic=${topic}`}>
                        <Translate id="landscape.filter.learningForTopic">
                          Things to learn from on this
                        </Translate>
                        <span className={styles.peopleForTopicCount}>
                          {(topicLearningCounts as Record<string, number>)[topic]}
                        </span>
                        {' \u2192'}
                      </Link>
                    )}
                  {/* A narrowed topic's practical next step stays visible.
                      Deeper area and skill context is optional disclosure. */}
                  {topic !== 'all' && TOPIC_ROUTES[topic] && (
                    <Link className={styles.practicalGuide} to={TOPIC_ROUTES[topic].to}>
                      {TOPIC_ROUTES[topic].label}
                    </Link>
                  )}
                  {topic === 'all' && routeForQuery(query) && (
                    <Link className={styles.practicalGuide} to={routeForQuery(query)!.to}>
                      {routeForQuery(query)!.label}
                    </Link>
                  )}
                  {(skill !== 'all' || (topic !== 'all' && Object.hasOwn(TOPIC_LABELS, topic))) && (
                    <details className={styles.contextGuides} data-landscape-guides>
                      <summary aria-label={`Guides${topic !== 'all' ? ` for ${TOPIC_LABELS[topic]}` : ''}`}>Guides</summary>
                      <div>
                        {skill !== 'all' && (
                          <p className={styles.routeHint}>
                            <Link to={`/docs/skills/${skill}`}>
                              {`Learn this skill: ${SKILL_LABELS[skill]}`}
                            </Link>
                          </p>
                        )}
                        {topic !== 'all' && Object.hasOwn(TOPIC_LABELS, topic) && (
                          <p className={styles.routeHint} data-area-guide-link>
                            <Link to={areaGuidePath(topic)}>
                              {`See the whole area: ${TOPIC_LABELS[topic]}`}
                              <span aria-hidden="true">{' →'}</span>
                            </Link>
                          </p>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              )}
              {topic !== 'all' && level === 'all' && !isFiltering && !nearMode &&
                shown > DENSITY_ROWS_MAX && newcomerCount > 0 && newcomerCount < shown && (
                <p className={styles.newcomerHint} data-landscape-newcomer>
                  <span>No coding experience yet?</span>{' '}
                  <Link
                    aria-label={`Show ${newcomerCount.toLocaleString('en-US')} options marked “Newcomer”`}
                    to={`/landscape?${landscapeSearchFor(routed.search, {
                      ...queryState,
                      level: 'newcomer',
                    })}`}
                    onClick={(event) => {
                      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      focusNewcomerChip.current = true;
                      setLevel('newcomer');
                    }}>
                    {`Show ${newcomerCount.toLocaleString('en-US')} options`}
                  </Link>
                </p>
              )}
            </div>
            {/* DIRECTORY IS JAVASCRIPT-ONLY, and says so here. A static page
                cannot read ?atlas=directory on the server, and a second
                server-rendered copy of 3,700 rows with their purposes (a
                /landscape/directory route) would double the heaviest page on
                the site for readers who have the same entries here: every
                tile's card carries its purpose, facts and links and opens
                natively. So without JavaScript the address shows this map. */}
            <noscript>
              <p className={styles.noscriptNote} data-landscape-noscript>
                <Translate id="landscape.noscript.directory">
                  Filters, Featured and the List need JavaScript, so a List
                  link shows this map instead. Every name is still here, and
                  any entry opens to show what it is and where to check it.
                </Translate>
              </p>
            </noscript>
          </div>
        </div>

        {/* FEATURED, BY AREA (whole-site round, 2026-11-11): the Map while the
            Featured toggle is on. Every Featured row the other filters keep,
            by pillar and area, each with who it is for (the record's
            `recommendedFor`) and its cost, every word from the records. A
            beginner looking for a free tool reads "Beginners in VS Code who
            want suggestions and chat without paying · Freemium", and one
            press opens the details with our guide and where to learn it.
            While Featured is the only thing chosen, the eight situation doors
            stand above it and the ready-made lists below: this was the
            "Start here" view, a third tab until now, and ?atlas=start still
            opens it. Rendered only with JavaScript (the toggle is read from
            the address after mount); without it the address shows the map,
            as the List's does. */}
        {featuredView && startPickCount > 0 && (
          <section
            className={styles.startHere}
            id="atlas-mode-panel"
            tabIndex={-1}
            aria-labelledby="landscape-start-picks"
            data-atlas-featured="">
            <div className={`container ${styles.pageMeasure}`}>
              {featuredOnly ? (
                <>
                  <Heading as="h2" id="entry-heading" className={styles.entryHeading}>
                    {translate({
                      id: 'landscape.entry.heading',
                      message: 'Find my starting point',
                    })}
                  </Heading>
                  <ul className={styles.sceneList} role="list">
                    {STARTING_POINT_SCENES.filter((_, index) => !isNarrow || moreDoors || index < PHONE_DOORS).map((scene, index) => (
                      <li key={scene.id} data-door-index={index}>
                        <Link
                          className={styles.sceneDoor}
                          to={scene.href}
                          onClick={
                            scene.filters
                              ? (event) => {
                                  // Same-page query changes do not remount this
                                  // component, and replaceState emits no popstate,
                                  // so the href alone cannot apply the filter.
                                  event.preventDefault();
                                  const filters = scene.filters!;
                                  if (
                                    filters.adoption &&
                                    !filters.topic &&
                                    !filters.level
                                  ) {
                                    applyEntryRoute({});
                                    setAdoption(filters.adoption);
                                    return;
                                  }
                                  applyEntryRoute(filters);
                                }
                              : undefined
                          }>
                          <span className={styles.entryLabel}>{scene.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {isNarrow && !moreDoors && STARTING_POINT_SCENES.length > PHONE_DOORS ? (
                    <p className={styles.moreDoors}>
                      <button
                        type="button"
                        className={styles.textButton}
                        aria-expanded={false}
                        onClick={() => {
                          setMoreDoors(true);
                          // Continue at the first door it revealed.
                          window.requestAnimationFrame(() =>
                            document
                              .querySelector<HTMLElement>(`[data-atlas-featured] [data-door-index="${PHONE_DOORS}"] a`)
                              ?.focus(),
                          );
                        }}>
                        {`${STARTING_POINT_SCENES.length - PHONE_DOORS} more situations`}
                      </button>
                    </p>
                  ) : null}
                </>
              ) : null}
              <div className={styles.startPicksHead}>
                {/* "Featured", the owner's word for an editorial highlight
                    (it said "Suggested starting points, by area" over a
                    sentence that said "139 Featured entries": two of the
                    three trust signals used as synonyms). */}
                <Heading as="h2" id="landscape-start-picks" className={styles.startPicksTitle}>
                  <Translate id="landscape.featured.title">Featured, by area</Translate>
                </Heading>
                <p className={styles.startPicksLead}>
                  {translate(
                    {
                      // That nobody can pay to be featured is said in About
                      // and the footer, once each (round 2: not here too).
                      id: 'landscape.featured.intro',
                      message: '{count} {entries} our editors highlight, each with who it suits, in their words.',
                    },
                    {count: startPickCount.toLocaleString('en-US'), entries: startPickCount === 1 ? 'entry' : 'entries'},
                  )}{' '}
                  <Link className={styles.nowrap} to="/docs/start-here/how-we-verify#larger-tiles-our-picks">
                    <Translate id="landscape.filter.howWeChoose">How we choose</Translate>
                  </Link>
                </p>
                {/* The Featured entries that open on set dates, have a
                    passed window or need their status checked are not
                    suggested here; the List has all of them. */}
                {shown > startPickCount ? (
                  <p className={styles.startPicksMore}>
                    <button
                      type="button"
                      className={styles.textButton}
                      data-landscape-mode-switch="directory"
                      onClick={() => onAtlasMode('directory')}>
                      <Translate
                        id="landscape.featured.moreInList"
                        values={{count: (shown - startPickCount).toLocaleString('en-US')}}>
                        {'{count} more with set dates or a status to check are in the List'}
                      </Translate>
                    </button>
                  </p>
                ) : null}
              </div>
              {startPicks.map((pillarPicks) => (
                <section
                  key={pillarPicks.key}
                  className={styles.startPillar}
                  // The pillar's wash and ink, as its panel sets them, for the
                  // shelf icon a row without a logo draws (MapTile .plateGlyph).
                  style={
                    {
                      '--map-wash': PANEL_VARS[pillarPicks.key]?.wash,
                      '--map-ink': PANEL_VARS[pillarPicks.key]?.ink,
                    } as React.CSSProperties
                  }
                  data-pillar={pillarPicks.key}
                  aria-labelledby={`landscape-start-${pillarPicks.key}`}>
                  <h3 id={`landscape-start-${pillarPicks.key}`} className={styles.startPillarTitle}>
                    <span className={styles.pillarIcon} aria-hidden="true">
                      <PillarMark pillar={pillarPicks.key} />
                    </span>
                    {pillarPicks.label}
                  </h3>
                  {pillarPicks.areas.map((area) => (
                    <div key={area.key} className={styles.startArea}>
                      <h4 className={styles.startAreaTitle}>{area.label}</h4>
                      <ul className={styles.startList} role="list" data-entry-list="">
                        {area.picks.map((pick) => (
                          <li
                            key={pick.item.id}
                            className={`${mapCellClass(false, false)} ${styles.tileWrap}`}
                            data-map-pick="">
                            <Tile
                              item={pick.item}
                              open={openId === pick.item.id}
                              setOpenId={setOpenId}
                              shelfKey={pick.shelfKey}
                              shelfLabel={pick.shelfLabel}
                              pillar={pillarPicks.key}
                              similar={
                                openId === pick.item.id
                                  ? area.picks.map((other) => other.item).filter((other) => other.id !== pick.item.id).slice(0, 3)
                                  : null
                              }
                              compareSelected={compareIds.includes(pick.item.id)}
                              compareFull={compareIds.length >= COMPARE_MAX}
                              onToggleCompare={onToggleCompare}
                              passed={datePassed(pick.item, readerToday)}
                              today={pick.item.lifecycleDate ? readerToday : null}
                              variant="start"
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              ))}
              <p className={styles.entryNote}>
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => setFeatured(false)}>
                  <Translate
                    id="landscape.entry.browseAll"
                    values={{mapTotal: mapTotal.toLocaleString('en-US')}}>
                    {'Browse all {mapTotal} on the map'}
                  </Translate>
                </button>
                {' · '}
                <Link to="/docs/tutorials">
                  <Translate id="landscape.entry.tutorials">Tutorials</Translate>
                </Link>
                {' · '}
                {/* The collection's own name. Not "Coding with a disability":
                    the ready-made list below is called that. */}
                <Link to="/docs/learn/collections/accessible-ai-coding">
                  <Translate id="landscape.entry.accessible">
                    Accessible AI coding
                  </Translate>
                </Link>
              </p>
              {featuredOnly && uniqueEntryRoutes.length > 0 && (
                <>
                  <Heading as="h3" className={styles.subjectHeading}>
                    {translate({
                      id: 'landscape.entry.filters',
                      message: 'Or jump to a ready-made list',
                    })}
                  </Heading>
                  <ul className={styles.entryList} role="list">
                    {uniqueEntryRoutes.map((route) => (
                      <li key={route.key}>
                        <Link
                          className={styles.entryCard}
                          to={entryRouteHref(route.filters)}
                          onClick={(event) => {
                            event.preventDefault();
                            applyEntryRoute(route.filters);
                          }}>
                          <span className={styles.entryLabel}>{route.label}</span>
                          <span className={styles.entryDetail}>
                            {route.detail}
                          </span>
                          <span className={styles.entryCount}>
                            <Translate
                              id="landscape.entry.count"
                              values={{count: route.count.toLocaleString('en-US')}}>
                              {'{count} on the map'}
                            </Translate>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        )}

        {/* THE FIELD MAP (whole-site round, 2026-11-11): the three pillars
            side by side, each divided into its areas as cells sized by what
            they hold, so the shape of the field is legible before a single
            entry and any area is one press from arrival. It replaces the
            text contents (sixty shelf names, which the rail and the phone's
            Contents sheet list): the first entries now start on the first
            screen. Only while nothing narrows the map: a search or filter
            answers with its own count and the index stays. */}
        {fieldShown && (
          <section className={styles.contents} id="landscape-contents" aria-labelledby="landscape-contents-title">
            <div className={`container ${styles.pageMeasure}`}>
              {/* The field map is sixteen links; a keyboard reader who came
                  for the entries passes them in one step. */}
              <a className={styles.skipContents} href="#atlas-mode-panel">
                <Translate id="landscape.field.skip">Skip the field map</Translate>
              </a>
              <LandscapeFieldMap pillars={CONTENTS} layout={ATLAS.field} />
              {/* The map's legend: what the one mark on it means. (Who can
                  be featured, and that nobody pays for it, is said once in
                  About this map and in the site's footer.) */}
              <p className={styles.legend}>
                <span className={styles.legendMark} aria-hidden="true" />
                <Translate id="landscape.field.legend">
                  Ringed logos are Featured: chosen by our editors, each with a reason.
                </Translate>{' '}
                <Link to="/docs/start-here/how-we-verify#larger-tiles-our-picks">
                  <Translate id="landscape.filter.howWeChoose">How we choose</Translate>
                </Link>
              </p>
            </div>
          </section>
        )}

        {!(featuredView && startPickCount > 0) && (
        <>
        {/*
          A keyboard reader entering the catalogue faces one tab stop per
          entry — nearly four thousand of them. The filter box and the mode
          tabs are the only escapes, and you cannot know you need one until
          you are already inside. This link is the way out, and it names the
          number so the choice is informed rather than a guess.

          The target carries tabIndex={-1} on purpose: a fragment jump moves
          the viewport, but only a focusable target moves the screen reader's
          cursor with it.
        */}
        {/* Not over an empty map: "Skip the 0 entries below" read as a
            broken page. "Listings" is the reader's word for a mix of tools,
            courses and programs ("entries" is the catalog's), and one is
            one: it read "Skip the 1 entries below". */}
        {shown > 0 && (
          <a className={styles.skipCatalogue} href="#atlas-catalogue-end">
            {shown === 1 ? (
              <Translate id="landscape.skipCatalogueOne">Skip the 1 listing below</Translate>
            ) : (
              <Translate
                id="landscape.skipCatalogue"
                values={{count: shown.toLocaleString('en-US')}}>
                {'Skip the {count} listings below'}
              </Translate>
            )}
          </a>
        )}
        <div
          className={`container ${styles.pageMeasure} ${styles.atlas}`}
          data-results={asResults ? '' : undefined}
          data-empty={shown === 0 ? '' : undefined}>
          <AtlasIndex
            board={indexBoard}
            showRail={!asResults && shown > 0}
            showBar={!asResults && shown > 0}
            query={query}
            onQuery={onBarQuery}
            layoutKey={`${shown}:${density}:${isFiltering}`}
          />
        <div
          className={styles.map}
          // The landscape's own fold rules in the shared tile family
          // (MapTile/styles.module.css): a long shelf folds at every width.
          data-map-board="landscape"
          // map | labels | rows (mapDensityFor). CSS switches the tile
          // geometry from this; the extra words come through DensityProvider.
          data-density={density}
          data-card-open={openId !== null ? "" : undefined}
          id="atlas-mode-panel"
          tabIndex={-1}
          aria-busy={isFiltering}>
          {adoption === 'shortlist' && (
            <p className={styles.sortNote} id="landscape-sort-note">
              <Translate id="landscape.filter.widelyUsedNote">
                {'Widely used shows only the entries whose provider publishes a usage number we checked, such as GitHub stars or monthly downloads; each card shows the number and where it comes from. It doesn’t mean better, or right for you.'}
              </Translate>
            </p>
          )}
          {namedShelves.length > 0 && (
            <p className={styles.shelfLine} data-landscape-shelf-line>
              <span className={styles.shelfLineLabel}>
                {namedShelves.length === 1 ? 'Shelf with that name:' : 'Shelves with that name:'}
              </span>{' '}
              {namedShelves.map((shelf, index) => (
                <Fragment key={shelf.anchor}>
                  {index > 0 && ' · '}
                  <a
                    href={`#${shelf.anchor}`}
                    onClick={(event) => {
                      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      goToShelf(shelf.anchor);
                    }}>
                    {shelf.label}
                  </a>{' '}
                  <span className={styles.count}>
                    {`${shelf.count.toLocaleString('en-US')} in ${shelf.pillarLabel}`}
                  </span>
                </Fragment>
              ))}
            </p>
          )}
          {named.length > 0 && (
            <section className={styles.named} aria-labelledby="landscape-named-title">
              <h2 id="landscape-named-title" className={styles.namedTitle}>
                Names that match
              </h2>
              <ul className={styles.namedList} role="list" data-entry-list="">
                {named.map((row) => (
                  <li
                    key={row.item.id}
                    className={`${mapCellClass(false, false)} ${styles.tileWrap}`}
                    data-map-pick={row.item.landmark ? '' : undefined}>
                    <Tile
                      item={row.item}
                      open={openId === row.item.id}
                      setOpenId={setOpenId}
                      shelfKey={row.shelfKey}
                      shelfLabel={row.shelfLabel}
                      pillar={row.pillar}
                      similar={null}
                      compareSelected={compareIds.includes(row.item.id)}
                      compareFull={compareIds.length >= COMPARE_MAX}
                      onToggleCompare={onToggleCompare}
                      passed={datePassed(row.item, readerToday)}
                      today={row.item.lifecycleDate ? readerToday : null}
                      where={`${row.pillarLabel} › ${row.shelfLabel}`}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {/* Zero matches used to leave this area blank: the status line said
              "0 of N shown" and the tiles simply vanished. The answer belongs
              where the reader was looking. Never true on the server render,
              which carries every entry. */}
          {shown === 0 && (
            <div className={styles.empty} data-landscape-empty>
              <p className={styles.emptyLine}>
                {query.trim() === '' ? (
                  <Translate id="landscape.empty.filters">
                    Nothing matches these filters. Try clearing one.
                  </Translate>
                ) : (
                  <Translate id="landscape.empty" values={{query: query.trim()}}>
                    {'No matches for “{query}”. Try another word or clear a filter.'}
                  </Translate>
                )}
              </p>
              <p className={styles.emptyActions}>
                <button type="button" className={styles.emptyClear} onClick={clearAllFilters}>
                  <Translate id="landscape.empty.clear">Clear filters</Translate>
                </button>
                {query.trim() !== '' ? (
                  <>
                    <Link to={`/search?q=${encodeURIComponent(query.trim())}`}>
                      <Translate id="landscape.empty.searchSite" values={{query: query.trim()}}>
                        {'Search the whole site for “{query}”'}
                      </Translate>
                    </Link>
                    <Link to={`/people?q=${encodeURIComponent(query.trim())}`}>
                      <Translate id="landscape.empty.searchPeople">Search People to follow</Translate>
                    </Link>
                  </>
                ) : null}
              </p>
              {query.trim() !== '' ? (
                <p className={styles.emptyNote}>
                  <Translate id="landscape.empty.typoNote">
                    The site search catches small typos; this field matches the words as typed.
                  </Translate>{' '}
                  {/* A query in another language found nothing and was sent
                      to the site search, which sent it back here (review
                      2026-11-19): say why, and where that reader should go. */}
                  <Translate id="landscape.empty.englishNote">Entries are described in English.</Translate>{' '}
                  <Link to="/language-navigator">
                    <Translate id="landscape.empty.languageLink">Find learning in your language</Translate>
                  </Link>
                </p>
              ) : null}
            </div>
          )}
          {board.map((category, categoryIndex) => (
            <Panel
              key={category.key}
              id={category.key}
              label={category.label}
              count={countText(category.shown, category.total, filterActive)}
              accentKey={category.key}
              open={panelOpen}
              lead={fieldShown && categoryIndex === 0}>
              <p className={styles.categoryDescription}>
                {category.description}
                {/* The question this pillar is opened with — "what can I apply
                    to, and by when?" — has two pages of its own. */}
                {category.key === 'opportunities' ? (
                  <>
                    {/* Said once, beside the list it is about: who can
                        apply is the provider's call, never this map's. */}
                    {' '}
                    <Translate id="landscape.opps.eligibility">
                      Always check who can apply on the program’s own page.
                    </Translate>{' '}
                    <Link className={styles.categoryLink} to="/closing-soon">
                      <Translate id="landscape.opps.closingSoon">See what closes soon</Translate>
                    </Link>
                    {' · '}
                    <Link className={styles.categoryLink} to="/opportunity-navigator">
                      <Translate id="landscape.opps.navigator">Find what you can apply to</Translate>
                    </Link>
                  </>
                ) : null}
              </p>
              {category.groups.map((group) => {
                const groupId = `${category.key}-${group.key}`;
                return (
                  // AN AREA IS A PLATE (whole-site round, 2026-11-11): a
                  // heading with its size and one line, then its shelves as
                  // boxes packed side by side, so a screen shows several
                  // shelves and how large each is beside the others. Every
                  // shelf used to be a full-width band, two to a screen.
                  // Where a box sits comes from the build-time layout
                  // (plateStyle); how many names it shows is still the fold
                  // rule's. The area's address (#<pillar>-<group>) is the
                  // area itself, not its heading, so it lands in every
                  // density (the List's rows hide the heading behind each
                  // shelf's crumb line).
                  <div className={styles.area} key={group.key} id={groupId} data-area={groupId}>
                    <div className={styles.areaHead}>
                      <h3 className={styles.areaTitle}>{group.label}</h3>
                      <span className={styles.count}>
                        {countText(group.shown, group.total, filterActive)}
                      </span>
                    </div>
                    <p className={styles.areaLine}>{group.description}</p>
                    <div className={styles.plate} data-map-plate="">
                    {group.shelves.map((shelf) => (
                      <div className={styles.shelf} key={shelf.key} style={shelf.place} data-map-shelf={shelf.key}>
                        {/* Hand-rolled instead of @theme/Heading, for one
                            reason: the shelf name has to stay a link to its
                            own page (one affordance, where a reader already
                            looks), and Heading names its anchor from
                            `children` only when children is a plain string.
                            The id is registered with collectAnchor above. */}
                        <h4
                          id={`${category.key}-${shelf.key}`}
                          className={`anchor ${styles.blockHeading}`}>
                          {/* Rows only: the pillar and the area this shelf
                              sits in, so a list of a few results reads
                              "Tools › How you work › Chat assistants" on one
                              line instead of under three headings. */}
                          {density === 'rows' ? (
                            <span className={styles.crumb}>
                              <span>{category.label}</span>
                              <span>{group.label}</span>
                            </span>
                          ) : null}
                          {SECTION_PAGE[shelf.key] ? (
                            <Link to={SECTION_PAGE[shelf.key]}>{shelf.label}</Link>
                          ) : (
                            <span>{shelf.label}</span>
                          )}
                          <span className={styles.blockCount}>
                            {countText(shelf.shown, shelf.total, filterActive)}
                          </span>
                          {/* Hidden and out of the Tab order, as the
                              swizzled @theme/Heading does for every other
                              heading; the "#" appears for a pointer on hover. */}
                          <a
                            href={`#${category.key}-${shelf.key}`}
                            className="hash-link"
                            aria-hidden="true"
                            tabIndex={-1}
                            title={translate({
                              id: 'landscape.shelf.sectionLink',
                              message: 'Link to this section',
                            })}>
                            &#8203;
                          </a>
                        </h4>
                        <ShelfEntries
                          items={shelf.items}
                          overview={shelf.overview}
                          openId={openId}
                          setOpenId={setOpenId}
                          shelfKey={shelf.key}
                          shelfLabel={shelf.label}
                          pillar={category.key}
                          // A long shelf folds while the page is a map —
                          // unfiltered, or a broad filter that still leaves
                          // more than 300 — and unfolds once a search or
                          // filter narrows it to rows that say what they are.
                          filtering={density !== 'map'}
                          compareIds={compareIds}
                          onToggleCompare={onToggleCompare}
                          today={readerToday}
                        />
                      </div>
                    ))}
                    </div>
                  </div>
                );
              })}
            </Panel>
          ))}
        </div>
        </div>
        <div id="atlas-catalogue-end" tabIndex={-1} className={styles.catalogueEnd}>
          {shown > 0 ? <Translate id="landscape.catalogueEnd">End of the list.</Translate> : null}
        </div>
        </>
        )}
        {compareIds.length > 0 && (
          <div
            ref={compareTrayRef}
            className={styles.compareTray}
            data-compare-tray
            // A press here acts on the selection, not outside the open card
            // (src/lib/useCardDismissal, data-card-keep).
            data-card-keep=""
            role="region"
            aria-label={translate({
              id: 'landscape.compare.region',
              message: 'Selected to compare',
            })}>
            {/* What to do next, not a disclaimer: a comparison the reader
                picked is in the order they picked it (the dialog says so). */}
            <p className={styles.compareTrayStatus}>
              {compareIds.length < COMPARE_MIN ? (
                <Translate
                  id="landscape.compare.statusOne"
                  values={{count: compareIds.length}}>
                  {'{count} selected — choose one more to compare.'}
                </Translate>
              ) : compareIds.length >= COMPARE_MAX ? (
                <Translate
                  id="landscape.compare.statusFull"
                  values={{count: compareIds.length}}>
                  {'{count} selected — the most you can compare at once.'}
                </Translate>
              ) : (
                <Translate
                  id="landscape.compare.status"
                  values={{count: compareIds.length, max: COMPARE_MAX}}>
                  {'{count} selected — you can compare up to {max}.'}
                </Translate>
              )}
            </p>
            <ul className={styles.compareTrayList} role="list">
              {compareItems.map((item) => (
                <li key={item.id}>
                  <span>
            <EntryName
          name={item.name}
          homepage={item.officialUrl ?? undefined}
          id={item.id}
          contentLanguage={(item.languageCodes ?? []).find((code) => code !== 'en')}
        />
          </span>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(item.id)}>
                    {translate(
                      {
                        id: 'landscape.compare.removeShort',
                        message: 'Remove {name}',
                      },
                      {name: item.name},
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className={styles.compareTrayActions}>
              <button
                ref={compareOpenButtonRef}
                type="button"
                className="button button--primary"
                disabled={!canOpenCompare(compareIds)}
                onClick={() => setCompareOpen(true)}>
                <Translate id="landscape.compare.open">Compare</Translate>
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => {
                  setCompareIds([]);
                  setCompareOpen(false);
                }}>
                <Translate id="landscape.compare.clear">Clear selection</Translate>
              </button>
            </div>
          </div>
        )}
        {compareOpen && canOpenCompare(compareIds) && (
          <div
            id="compare-dialog"
            ref={compareDialogRef}
            className={styles.compareDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="compare-dialog-title">
            <div className={styles.compareDialogInner}>
              {/* "Side by side", the shelf pages' words for the same table
                  ("Compare entries" named it in the catalog's word). */}
              <h2 id="compare-dialog-title">
                <Translate id="landscape.compare.title">Side by side</Translate>
              </h2>
              <p>
                <Translate id="landscape.compare.notRanking">
                  Shown in the order you picked them.
                </Translate>
              </p>
              {/* The rows scroll in this box, between the title and Close:
                  a keyboard reaches it with Tab and scrolls it with the
                  arrow keys (a box that scrolls and holds no control is
                  out of a keyboard's reach in Safari). */}
              <div className={styles.compareTableWrap} tabIndex={0} role="region" aria-labelledby="compare-dialog-title" data-compare-rows="">
                <table className={styles.compareTable}>
                  <caption className={styles.srOnly}>
                    <Translate id="landscape.compare.caption">
                      Your selection, side by side
                    </Translate>
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">
                        <Translate id="landscape.compare.field">Field</Translate>
                      </th>
                      {/* Each entry's name links to our guide for it, where
                          there is one: the table's other row said "Our guide:
                          Yes" with nowhere to go (newcomer judge S7). */}
                      {compareCards.map((card) => {
                        const guide = compareItems.find((item) => item.id === card.id)?.onSite?.[0];
                        return (
                          <th key={card.id} scope="col">
                            {guide ? <Link to={guide.permalink}>{card.name}</Link> : card.name}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {compareRows.map((row) => (
                      <tr key={row.key}>
                        <th scope="row">{row.label}</th>
                        {row.values.map((value, index) => (
                          <td key={`${row.key}-${compareCards[index]?.id}`}>
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="button button--secondary"
                data-dialog-focus
                onClick={() => setCompareOpen(false)}>
                <Translate id="landscape.compare.close">Close comparison</Translate>
              </button>
            </div>
          </div>
        )}
      </main>
      </DensityProvider>
    </Layout>
  );
}
