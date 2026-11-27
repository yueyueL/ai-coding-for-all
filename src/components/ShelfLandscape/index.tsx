import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import Translate from '@docusaurus/Translate';
import {COST_LABELS} from '@site/src/data/catalogLabels';
import rawLanguageLabels from '@site/src/data/languageLabels.json';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useIsomorphicLayoutEffect from '@docusaurus/useIsomorphicLayoutEffect';
import map from '@site/src/pages/landscape.module.css';
import EntryName from '@site/src/components/EntryName';
import {
  MapActions,
  MapCardHead,
  MapFactStrip,
  MapFilteringProvider,
  MapLinkLine,
  MapPlate,
  MapList,
  MapTileFace,
  MapWhyPick,
  countText,
  focusFirstUnfolded,
  mapCellClass,
  mapFactChips,
  mapFoldAt,
  mapLabelWords,
  mapStatusText,
  mapTileClass,
  mapTileLabel,
  unfoldFor,
} from '@site/src/components/MapTile';
import {GROUPS_OPEN_MAX} from '@site/plugins/lib/fold-rule';
import {
  compareNamesForRender,
  itemHaystack,
  mapListOrder,
  matchesQuery,
  SKILL_LABELS,
  TOPIC_LABELS,
} from '@site/src/lib/landscapeFilter';
import {
  groupByIntent,
  type ShelfIntents,
} from '@site/src/lib/shelfIntents';
import {
  ACCOUNT_TEXT,
  COMPARE_MAX,
  canOpenCompare,
  toggleCompareSelection,
} from '@site/src/lib/atlasNavigator';
import {COMPARE_LIMIT_REASON, shelfCompareColumns, shelfCompareRows} from '@site/src/lib/shelfCompare';
// The open card's presentation, shared with /landscape: a drawer at the right
// of a wide screen, a sheet at the foot of a phone, Previous / Next.
import {
  MapCardClose,
  MapCardNav,
  cardNeighbours,
  isPhoneCard,
  useMapDrawer,
  useMobileMapSheet,
} from '@site/src/components/MobileMapSheet';
import {useCardDismissal} from '@site/src/lib/useCardDismissal';
// {landscape: {oldId: liveId}} from data/retired-ids.json, derived by
// plugins/materials-index.js. Read only by useOpenTargetedEntry.
import retiredAliases from '@generated/materials-index/default/retired-aliases.json';
import {useModalDialog} from '@site/src/lib/useModalDialog';
import {useStickyFootPadding} from '@site/src/lib/useStickyFootPadding';
import {bareShelfAliases, parseRetiredShelfGroupHash} from '@site/src/lib/shelfAliases';
import {loadRowHomes, rowHomeRedirect} from '@site/src/lib/rowHomes';
import {MADE_BY_LABELS} from '@site/plugins/lib/made-by';
import {MadeBy} from '@site/src/components/MapTile/maker';
import {datePassed, readerToday} from '@site/src/lib/datePassed';
import {cohortDay, type DateMeans} from '@site/src/lib/dayWords';
import {CLOSES_ON_DATE, isoDay, recordedDateText} from '@site/plugins/lib/day-words';
// "Is it on /learning?" — the learning map lists exactly the live rows.
import {isLive} from '@site/plugins/lib/row-state';
import {TRACK_LABELS} from '@site/src/lib/trackLabels';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import styles from './styles.module.css';

/**
 * A scoped landscape for ONE shelf, mounted inside a docs page.
 *
 * WHY THIS EXISTS: /landscape is the canonical map of the whole field, and it
 * stays that way. A reader who arrived at /docs/learn/courses
 * has already told us which slice they want. Serving them the whole map so
 * they can filter it back down spends their connection on tools and compute
 * grants they did not ask for.
 *
 * So the section page hosts the same records, from the same generated source,
 * scoped to its own shelf. Its data module is emitted per shelf by
 * plugins/materials-index.js, so this page downloads its shelf and nothing
 * else.
 *
 * WHAT THIS IS NOT: a second catalog, a ranking, or a curated "best of". It is
 * the same shelf the map already holds, filtered to one section and rendered
 * as a list rather than a mosaic, because a docs page is read in prose order
 * and a logo grid is not.
 *
 * NO-JAVASCRIPT CONTRACT, same as /landscape: every entry, its evidence, its
 * dates and its links are in the server-rendered HTML inside a native
 * <details>. The filter bar is progressive enhancement and says so in a
 * <noscript>.
 */

interface Fact {
  kind: string;
  value: string;
  url: string;
  checked: string;
}

export interface ShelfItem {
  id: string;
  name: string;
  summary?: string;
  officialUrl?: string;
  primarySourceUrl?: string;
  costEvidenceUrl?: string;
  external: boolean;
  cost?: string;
  costNote?: string;
  lastChecked?: string;
  linksChecked?: string;
  links?: Record<string, string>;
  topics?: string[];
  skills?: string[];
  /** What kind of thing this is within its shelf; drives the default grouping. */
  track?: string;
  /** Who publishes it (the made_by vocabulary, plugins/lib/made-by.js): a hub
   * row's front matter, a map-only row's optional `madeBy`. */
  madeBy?: string;
  scope?: string;
  level?: string;
  facts?: Fact[];
  lifecycle?: string;
  lifecycleDate?: string;
  lifecycleNote?: string;
  lifecycleEvidence?: {url: string; checked: string};
  /** What a cohort's day is and whether it was behind the catalogue's last
   * update, read at build (plugins/materials-index.js), as on /landscape. */
  cohortMeans?: DateMeans;
  cohortPassed?: boolean;
  logo?: string;
  languageCodes?: string[];
  onSite?: {permalink: string; title: string}[];
  // The derived relationships plugins/materials-index.js stamps on the SAME
  // objects /landscape reads — see LandscapeItem there for what each means.
  by?: {id: string; name: string}[];
  byMore?: number;
  aboutRows?: {id: string; name: string; href: string}[];
  learn?: {name: string; href: string}[];
  evidence?: {name: string; href: string}[];
  aboutCount?: number;
  mentionedIn?: {permalink: string; title: string}[];
  replacedBy?: {name: string; href: string};
  /** The authored reason this row is a Featured row; its presence draws
   * the larger tile. Same field /landscape and /learning read. */
  landmark?: string | null;
  /** Who or what the pick is for. Travels with `landmark`. */
  recommendedFor?: string | null;
  /** The day an editor reviewed the pick (`landmarkReviewed`). */
  landmarkReviewed?: string | null;
  /** This shelf names the row as a place to start on one of its routes. */
  routeStart?: boolean | null;
  access?: {region?: string; account?: string | null} | null;
  /** A guided tool's own account and age, for the compare dialog. */
  accessAccount?: string | null;
  age?: string[] | null;
}

export interface ShelfData {
  key: string;
  label: string;
  categoryKey: string;
  categoryLabel: string;
  /** Reader intents authored on the shelf in data/landscape-source. */
  intents?: ShelfIntents | null;
  items: ShelfItem[];
}

// Same vocabulary as /landscape. One label per value, defined once there and
// mirrored here rather than re-invented: a reader who filters "Free" on the
// map and "Free" here must be filtering the same thing.
function humanise(value: string): string {
  return value.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

// Plain-text twins of the map's COST_LABELS, which are Translate elements and
// so cannot go inside an <option>. Same words, so the menu and the rows it
// filters read alike.
const COST_LABEL_TEXT: Record<string, string> = {
  free: 'Free',
  'free-tier': 'Free tier',
  freemium: 'Freemium',
  student: 'Student offer',
  paid: 'Paid',
  unknown: 'Cost unknown',
};

// Same vocabulary and wording as landscape.tsx. A bare "check" at the top of a
// card is an enum, not a status a reader can act on; a 'check' card with a
// chip says the chip's words instead ("Status unclear", mapStatusText).
const LIFECYCLE_LABELS: Record<string, string> = {
  cohort: 'Starts on set dates',
  deadline: 'Has a deadline',
  closing: 'Closing',
  retired: 'Retired',
  check: 'Check current status',
};

const LEVEL_LABELS: Record<string, string> = {
  newcomer: 'Newcomer',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const FACT_LABELS: Record<string, string> = {
  license: 'License',
  'software-openness': 'Software openness',
  'model-openness': 'Model openness',
  eligibility: 'Who can take it',
  // A twin of src/lib/pageTemplates.ts TEMPLATE_FACT_LABELS (the comparison
  // above a shelf says the same words), and the map's word: most of these say
  // how to start ("Install the extension, then…") or that you need no account
  // at all, so "How to apply" read "How to apply: No account needed". Move
  // both twins together.
  application: 'How to get it',
  commitment: 'What it asks of you',
  region: 'Where it applies',
  deadline: 'Deadline',
  benefit: 'What you get',
  prerequisite: 'Before you start',
};

const LANGUAGE_LABELS = rawLanguageLabels as Record<string, string>;

const LINK_LABELS: Record<string, string> = {
  documentation: 'Documentation',
  repository: 'Repository',
  pricing: 'Pricing',
  security: 'Security',
  privacy: 'Privacy',
  status: 'Status',
  changelog: 'Changelog',
  community: 'Community',
};

// Accent- and case-insensitive, so "Tubingen" finds "Tübingen" and a reader
// typing on a phone keyboard without diacritics is not silently told there is
// nothing there.
// Two URLs point at the same place if they differ only by trailing slash or
// fragment. The map dedupes generic against typed links this way, and
// validate-build compares the rendered set to the declared one, so this side
// has to agree.
function sameDestination(a: string, b: string): boolean {
  const normalise = (url: string) => url.replace(/#.*$/, '').replace(/\/+$/, '');
  return normalise(a) === normalise(b);
}

// The pillar's accent and monogram pair, as the map draws the same shelf:
// the measured tokens in landscape.module.css.
const PILLAR_VARS: Record<string, CSSProperties> = {
  tools: {
    ['--map-accent' as string]: 'var(--land-tools-accent)',
    ['--map-wash' as string]: 'var(--land-tools-wash)',
    ['--map-ink' as string]: 'var(--land-tools-ink)',
  },
  resources: {
    ['--map-accent' as string]: 'var(--land-resources-accent)',
    ['--map-wash' as string]: 'var(--land-resources-wash)',
    ['--map-ink' as string]: 'var(--land-resources-ink)',
  },
  opportunities: {
    ['--map-accent' as string]: 'var(--land-opps-accent)',
    ['--map-wash' as string]: 'var(--land-opps-wash)',
    ['--map-ink' as string]: 'var(--land-opps-ink)',
  },
};

const ROW_ALIASES = (retiredAliases as {landscape?: Record<string, string>}).landscape ?? {};
const REMOVED_ROWS = (retiredAliases as {removed?: Record<string, unknown>}).removed ?? {};
// Old shelf keys (data/retired-ids.json `shelves`), bare, for the
// #shelf-group-<key>-<group> anchors the chooser and the docs link to.
const SHELF_KEY_ALIASES = bareShelfAliases(
  (retiredAliases as {shelves?: Record<string, string>}).shelves,
);

// At most one cross-page forward per page load: the loop guard is in
// rowHomeRedirect (never to this same page), and this is the belt to it.
let rowHomeForwarded = false;

type RevealShelfFolds = (row: HTMLDetailsElement, afterCommit: () => void) => void;

/**
 * WHICH CARD IS OPEN, as "<list>|<row id>". A row can sit in two groups of
 * one shelf, so its id alone does not name one card; the list is the group's
 * `data-entry-list`. Module scope, so the hooks that take it do not
 * re-register per render.
 */
const entryKey = (list: string, id: string) => `${list}|${id}`;
const shelfDetailsFor = (key: string) => {
  const at = key.lastIndexOf('|');
  return `[data-entry-list="${CSS.escape(key.slice(0, at))}"] details[data-landscape-id="${CSS.escape(key.slice(at + 1))}"]`;
};
const ANY_ENTRY_SUMMARY = 'details[data-landscape-id] > summary';

/** Which step button opened the card that is opening now (see /landscape's
 * `steppedTo`): focus returns to it there, so Next can be pressed again. */
let steppedTo: 'previous' | 'next' | null = null;

function useOpenTargetedEntry(revealShelfFolds: RevealShelfFolds): void {
  // A deep link from the map names one row. The :target outline marks it
  // without JavaScript; this opens it when JavaScript is available, so a
  // reader who followed "12 more facts on the Coding agents page" sees the facts
  // rather than a closed row they must then find and click.
  //
  // On the first load AND whenever the fragment changes. It used to run once
  // on mount, which was enough while every link here left the page. Since
  // 2026-09-18 a card can link a row on its own shelf — "Replaced by", "Learn
  // it:", "About:" — and that is a same-page fragment: the address changed,
  // the row stayed shut, and the reader saw nothing happen. Two signals,
  // because they cover different arrivals: a <Link> to this page's own path
  // is a router push, which fires no hashchange but does move `location`; a
  // plain #fragment anchor or an edited address bar fires hashchange.
  const {hash: routedHash} = useLocation();
  const base = useBaseUrl('/');
  useEffect(() => {
    let disposed = false;
    // The row is not on this page at all — its shelf is now mounted by
    // another one, or it was retired and its successor lives elsewhere. Fetch
    // the deferred row-homes chunk (only now, never on an ordinary visit) and
    // send the reader to the page that holds it, replacing the dead address in
    // history. A reader without JavaScript stays here, as before.
    const forwardToRowHome = (hash: string) => {
      if (rowHomeForwarded) return;
      loadRowHomes()
        .then((homes) => {
          // The reader may have moved on while the chunk loaded.
          if (window.location.hash !== hash || document.getElementById(hash.slice(1))) return;
          const url = rowHomeRedirect({
            hash,
            pathname: window.location.pathname,
            base,
            homes,
            aliases: ROW_ALIASES,
            removed: REMOVED_ROWS,
          });
          if (!url || rowHomeForwarded) return;
          rowHomeForwarded = true;
          window.location.replace(url);
        })
        .catch(() => {
          // A failed fetch leaves the reader where they are, which is where
          // they were before this existed.
        });
    };
    const open = () => {
      // Two kinds of address land here: one row (from the map) and one route
      // group (from the chooser at the top of this page). Both are a closed
      // <details> that has to be opened before it has a position to scroll to,
      // so both take the same path.
      const hash = window.location.hash;
      if (!hash.startsWith('#shelf-entry-') && !hash.startsWith('#shelf-group-')) {
        return;
      }
      let target = document.getElementById(hash.slice(1));
      // An old bookmark to a row the catalogue retired, forwarded to what
      // replaced it (data/retired-ids.json) — only when the id is on no row of
      // this page, and never registered as an anchor. The address is healed in
      // place; replaceState fires no hashchange, so this does not re-enter.
      if (!target && hash.startsWith('#shelf-entry-')) {
        let old = '';
        try {
          old = decodeURIComponent(hash.slice('#shelf-entry-'.length));
        } catch {
          return;
        }
        const next = ROW_ALIASES[old];
        target = next ? document.getElementById(`shelf-entry-${next}`) : null;
        if (target) {
          window.history.replaceState(
            window.history.state,
            '',
            `${window.location.pathname}${window.location.search}#shelf-entry-${encodeURIComponent(next)}`,
          );
        } else {
          forwardToRowHome(hash);
          return;
        }
      }
      // An old route-group anchor on a shelf whose KEY was retired: the same
      // group on the shelf that replaced it, when that shelf still asks the
      // question; otherwise the filter bar, which is where "all of this shelf"
      // now starts. Only when the anchor matched nothing, so a live group is
      // never shadowed; healed in place, like the row forward above.
      if (!target && hash.startsWith('#shelf-group-')) {
        const moved = parseRetiredShelfGroupHash(hash, SHELF_KEY_ALIASES);
        if (!moved) return;
        const group = document.getElementById(`shelf-group-${moved.to}-${moved.group}`);
        const filter = document.getElementById('shelf-filter');
        const next = group ? `shelf-group-${moved.to}-${moved.group}` : filter ? 'shelf-filter' : null;
        if (!next) return;
        window.history.replaceState(
          window.history.state,
          '',
          `${window.location.pathname}${window.location.search}#${next}`,
        );
        if (!group) {
          filter?.scrollIntoView({block: 'start'});
          return;
        }
        target = group;
      }
      if (!(target instanceof HTMLDetailsElement)) return;
      const row = target;

      // Shelf/group folds are controlled by React. Commit their open state
      // first instead of racing native open writes against onToggle and the
      // initial interactive render. Only then can the row be measured.
      revealShelfFolds(row, () => {
        if (disposed || !row.isConnected) return;
        // Other native folds (for example an enclosing authored disclosure)
        // still need opening, without rewriting the controlled shelf folds.
        for (
          let node: HTMLElement | null = row.parentElement;
          node;
          node = node.parentElement
        ) {
          if (node instanceof HTMLDetailsElement && !node.hasAttribute('data-shelf-fold-key')) node.open = true;
        }
        // ...and the phone fold, which is a SIBLING of the list, not an
        // ancestor of the row.
        unfoldFor(row);
        if (!row.hasAttribute('data-shelf-fold-key')) row.open = true;
        row.querySelector<HTMLElement>('summary')?.focus({preventScroll: true});

        // Scroll TWICE, a frame apart, and verify. The rows above this one sit in
        // .tileWrap, which carries `content-visibility: auto` with a 48px
        // intrinsic size — a good guess for a 48px map tile and wrong for a
        // wrapped name row on a phone. So the first scroll aims at a page whose
        // height is still an estimate, and the row it lands on is not this one:
        // measured at 390px, 10 of 25 sampled deep links finished above the
        // viewport. Re-aiming once the real heights are in fixes it.
        // Aim at the row's <summary>: it always has a box, which a row styled
        // `display: contents` does not (src/lib/revealRow.ts, 2026-09-24).
        const anchor = row.querySelector<HTMLElement>('summary') ?? row;
        const settle = () => {
          anchor.scrollIntoView({block: 'center'});
          requestAnimationFrame(() => {
            const box = anchor.getBoundingClientRect();
            if (box.top < 0 || box.bottom > window.innerHeight) {
              anchor.scrollIntoView({block: 'center'});
            }
          });
        };
        settle();
        requestAnimationFrame(settle);
        holdInView(anchor);
      });
    };
    // Something above the row can still grow the page after the settle: a
    // Mermaid diagram draws only after hydration. Measured 2026-09-29 at
    // 1440px: a link to #shelf-group-ai-red-team-evaluation-scan on
    // /docs/tools/evals-observability settled in view, then a 708px diagram
    // above it drew and left the group 1,174px down a 900px viewport. So for
    // a few seconds, and only until the reader scrolls, touches, clicks or
    // types, re-aim whenever the page's size changes and the row has left
    // the viewport.
    let stopHold: (() => void) | null = null;
    const holdInView = (anchor: HTMLElement) => {
      stopHold?.();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => {
        const box = anchor.getBoundingClientRect();
        if (box.top < 0 || box.bottom > window.innerHeight) anchor.scrollIntoView({block: 'center'});
      });
      const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      let timer = 0;
      const stop = () => {
        observer.disconnect();
        window.clearTimeout(timer);
        for (const type of moves) window.removeEventListener(type, stop, true);
        if (stopHold === stop) stopHold = null;
      };
      timer = window.setTimeout(stop, 4000);
      for (const type of moves) window.addEventListener(type, stop, {capture: true, passive: true});
      // The site root, which grows with the page; <body> is held at the
      // viewport's height (html, body {height: 100%}) and never resizes.
      observer.observe(document.getElementById('__docusaurus') ?? document.body);
      stopHold = stop;
    };
    open();
    window.addEventListener('hashchange', open);
    return () => {
      disposed = true;
      window.removeEventListener('hashchange', open);
      stopHold?.();
    };
  }, [routedHash, base, revealShelfFolds]);
}

/** Links separated by " · ", each a direct child of the caller's <p> so the
 * site's `main p > a` underline reaches it. */
function joinedLinks(rows: readonly {href: string; name: string}[]): ReactNode {
  return rows.map((row, index) => (
    <Fragment key={row.href}>
      {index > 0 && ' · '}
      <Link to={row.href}>{row.name}</Link>
    </Fragment>
  ));
}

/** The rows the details drawer keeps clear of (useMapDrawer's `reserve`). */
const shelfBoard = () => document.querySelector<HTMLElement>('[data-shelf-landscape]');

export default function ShelfLandscape({
  data,
  intro,
  initialTopic,
}: {
  /** One shelf, or several that share a page — and therefore one filter bar. */
  data: ShelfData | ShelfData[];
  intro?: ReactNode;
  /**
   * Seed the topic filter, for a page that is one subject inside a larger
   * shelf. The four sub-sub-category course pages (AI & ML, coding
   * foundations, …) used to LINK OUT to the map for their inventory while
   * every sub-category page above them EMBEDS a scoped shelf; this lets them
   * do the same without a second component or a second data slice. The filter
   * stays visible and clearable, and the status line still reports "N of M
   * shown", so nothing pretends the subset is the whole shelf. It is applied
   * after mount — see the effect below for why the server renders the whole
   * shelf and a reader without JavaScript gets all of it.
   */
  initialTopic?: string;
}): ReactNode {
  // WHY AN ARRAY IS ALLOWED.
  //
  // A Tools page covers several shelves (Quality = code review + testing +
  // security), and each used to mount its own copy of this component. That
  // rendered the same seven controls three times down one page — three Search
  // boxes, three Cost menus — and a reader who typed in the first one watched
  // the two shelves below it not respond. One bar filters every shelf here.
  const shelves = Array.isArray(data) ? data : [data];
  const barKey = shelves[0].key;
  const [query, setQuery] = useState('');
  const [cost, setCost] = useState('');
  const queryInputRef = useRef<HTMLInputElement>(null);
  const costSelectRef = useRef<HTMLSelectElement>(null);
  const groupSelectRef = useRef<HTMLSelectElement>(null);
  const levelSelectRef = useRef<HTMLSelectElement>(null);
  const coverageSelectRef = useRef<HTMLSelectElement>(null);
  const languageSelectRef = useRef<HTMLSelectElement>(null);
  const topicSelectRef = useRef<HTMLSelectElement>(null);
  const skillSelectRef = useRef<HTMLSelectElement>(null);
  const moreFiltersRef = useRef<HTMLDetailsElement>(null);
  const earlyTopicRef = useRef('');
  const [level, setLevel] = useState('');
  const [coverage, setCoverage] = useState('');
  const [language, setLanguage] = useState('');
  // NAMES, ALWAYS (2026-09-24). The Icons view — a logo mosaic with the name
  // in a tooltip — was the default on 30 of 33 pages, and it could not tell
  // apart the shelf's look-alikes (UCLA x4, UMD x3 on class materials; 40
  // distinct marks among 55 courses in one group). The maps now share one
  // tile — plate, full name, one fact — and a docs page reads in prose order,
  // so there is no second view to choose. The data decides nothing here.
  //
  // Grouping still follows the content: a shelf of 565 needs splitting to be
  // usable, a shelf of 17 does not.
  const [topic, setTopic] = useState('');
  // The topic control lives inside "More filters". A page that seeds a topic
  // would otherwise show a filtered count and a Clear button with the cause
  // hidden behind a closed fold — so the fold opens when a topic is seeded.
  // Real state, not a derived `open` prop: React re-applies a derived prop on
  // every re-render and the reader can never close the panel (the fold-state
  // trap this file has already hit once).
  const [moreOpen, setMoreOpen] = useState(false);
  // The seed is applied AFTER mount, on purpose. Seeding useState's initial
  // value rendered the subset server-side, and the build gate then found 117
  // evidence links declared in the data but absent from the HTML: a folder's
  // own entries tagged with a neighbouring topic (cs50-sql-harvard, tagged
  // data-and-sql, in the coding-foundations folder) vanished from their own
  // index for any reader without JavaScript. So the server renders the whole
  // shelf — every card, every evidence link — and scripts narrow it on
  // hydration. Initial client state equals the SSR state, so there is no
  // hydration mismatch (React #418 has shipped from this site twice).
  useEffect(() => {
    // A real native selection made while scripts loaded takes precedence.
    // Untouched pages still apply their seed after rendering the whole shelf.
    const earlyTopic = earlyTopicRef.current;
    earlyTopicRef.current = '';
    if (!initialTopic || earlyTopic) return;
    setTopic(initialTopic);
    setMoreOpen(true);
  }, [initialTopic]);
  const [skill, setSkill] = useState('');
  // SIDE-BY-SIDE COMPARISON, the same interaction /landscape already has.
  //
  // The overview pages used to hand-write this: the fellowships page carried
  // eleven programmes with columns for weekly hours, pay and application
  // window. It was the most useful table on the site and it drifted every time
  // an entry was re-checked, so it was removed. The facts behind it are
  // structured and dated on the entries themselves, so the table can be built
  // rather than typed — and then it cannot disagree with the card above it.
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  // Compare is JavaScript-only, so it must not exist in the server HTML.
  // /landscape gets this free — its button renders behind React `open` state —
  // but this card body is inside a native <details>, which has no such state,
  // so the first build shipped 81 dead buttons to a reader without JavaScript.
  // The no-JavaScript contract at the top of this file says the filter bar is
  // progressive enhancement; a control that does nothing is worse than absent.
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  // ONE CARD OPEN AT A TIME, DRAWN AS /LANDSCAPE DRAWS IT (whole-site round,
  // 2026-11-11): a drawer at the right of a wide screen, a sheet at the foot
  // of a phone, with Previous / Next through the group. It was an accordion
  // in the flow: a bordered card inside a bordered row inside a bordered
  // group, any number open at once. Without JavaScript the native rows still
  // open in place with everything in them.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const closeEntry = useCallback(() => setOpenKey(null), []);
  // A row the reader (or a #shelf-entry- address) opened natively before the
  // scripts ran stays the open one when they take over.
  useEffect(() => {
    const row = document.querySelector<HTMLElement>('[data-entry-list] details[data-landscape-id][open]');
    const list = row?.closest<HTMLElement>('[data-entry-list]')?.dataset.entryList;
    if (row?.dataset.landscapeId && list) setOpenKey(entryKey(list, row.dataset.landscapeId));
  }, []);
  useMobileMapSheet({openId: openKey, close: closeEntry, detailsFor: shelfDetailsFor});
  useMapDrawer({openId: openKey, detailsFor: shelfDetailsFor, reserve: shelfBoard});
  useCardDismissal({
    openId: openKey,
    close: closeEntry,
    detailsFor: shelfDetailsFor,
    anyTileSummary: ANY_ENTRY_SUMMARY,
    handoverByPointerOnly: true,
  });
  // Focus in, Escape out, Tab trapped, focus restored — the same contract
  // /landscape's compare dialog has always had. Shipped without it once.
  const compareDialogRef = useRef<HTMLDivElement>(null);
  const closeCompare = useCallback(() => setCompareOpen(false), []);
  useModalDialog(compareOpen, compareDialogRef, closeCompare);
  // WCAG 2.4.11, Focus Not Obscured: the compare bar sticks to the foot of the
  // screen, and Tab scrolled each next row to the bottom edge, behind it
  // (accessibility review, 2026-11-28: 10 of 80 stops fully hidden at 1440,
  // 12 at 390). /landscape's tray had the fix already; this is its hook.
  const compareBarRef = useRef<HTMLDivElement | null>(null);
  useStickyFootPadding(compareIds.length > 0, compareBarRef);
  const compareFull = compareIds.length >= COMPARE_MAX;
  const onToggleCompare = (id: string) =>
    setCompareIds((ids) => toggleCompareSelection(ids, id));
  // A shelf whose entries carry a track opens grouped BY that track. The
  // reader should not have to find a dropdown to stop seeing an
  // undifferentiated list — that list is the complaint. Topic stays the
  // default everywhere else, and is useless on these shelves anyway: 73 of
  // the 75 fellowships share `career-and-community`.
  const tracked = shelves.some((shelf) =>
    shelf.items.some((item) => Boolean(item.track)),
  );
  // A shelf that declares reader intents opens on them. `track` answers "what
  // KIND of thing is this", which is a librarian's question; an intent answers
  // "what am I trying to do", which is the reader's. Kind stays one click away
  // on the same bar, because on Courses the two axes genuinely cross.
  const intents: ShelfIntents | null =
    (shelves.find((shelf) => shelf.intents)?.intents as ShelfIntents | undefined) ?? null;
  // Who publishes each entry, as a way to regroup the shelf: "the university
  // ones", "the ones a company teaches about its own product". Offered only
  // where at least one entry here records it; entries with none sit together
  // under "Publisher not recorded", last, never under a guessed publisher.
  const published = shelves.some((shelf) =>
    shelf.items.some((item) => Boolean(item.madeBy)),
  );
  const [groupBy, setGroupBy] = useState<
    'intent' | 'topic' | 'track' | 'level' | 'cost' | 'maker' | 'none'
  >(
    intents
      ? 'intent'
      : tracked
        ? 'track'
        : shelves.reduce((total, shelf) => total + shelf.items.length, 0) > 60
          ? 'topic'
          : 'none',
  );

  // Native controls are usable while this full server-rendered catalogue is
  // waiting for scripts. React preserves their DOM values during hydration,
  // but its first controlled rerender would replace them with initial state.
  // Adopt the reader's values before passive effects run; initial render/SSR
  // state remains equal so the complete no-script catalogue stays available.
  useIsomorphicLayoutEffect(() => {
    const nativeQuery = queryInputRef.current?.value;
    const nativeCost = costSelectRef.current?.value;
    const nativeGroup = groupSelectRef.current?.value;
    const nativeLevel = levelSelectRef.current?.value;
    const nativeCoverage = coverageSelectRef.current?.value;
    const nativeLanguage = languageSelectRef.current?.value;
    const nativeTopic = topicSelectRef.current?.value;
    const nativeSkill = skillSelectRef.current?.value;
    earlyTopicRef.current = nativeTopic ?? '';
    if (nativeQuery) setQuery(nativeQuery);
    if (nativeCost) setCost(nativeCost);
    if (nativeGroup) setGroupBy(nativeGroup as typeof groupBy);
    if (nativeLevel) setLevel(nativeLevel);
    if (nativeCoverage) setCoverage(nativeCoverage);
    if (nativeLanguage) setLanguage(nativeLanguage);
    if (nativeTopic) setTopic(nativeTopic);
    if (nativeSkill) setSkill(nativeSkill);
    if (moreFiltersRef.current?.open) setMoreOpen(true);
  }, []);

  const pillarVars = PILLAR_VARS[shelves[0].categoryKey] ?? PILLAR_VARS.tools;
  const pillarKey = shelves[0].categoryKey;

  const items = useMemo(
    () => shelves.flatMap((shelf) => shelf.items),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shelves.map((shelf) => shelf.key).join('|')],
  );
  // What a reader can open today, as the route list above says it ("Search
  // and filter all 256") and /learning counts it: a withdrawn row still shows,
  // marked, but is not one of them (V94: this said 258 beside that 256).
  const live = items.filter(isLive);
  const explained = live.filter((item) => !item.external).length;

  // A page can host several shelves (Quality = code review + testing + static
  // analysis), so the shelf an entry came from is a real search term here and
  // has to survive the flatten above.
  const shelfLabelById = useMemo(() => {
    const labels = new Map<string, string>();
    for (const shelf of shelves) {
      for (const item of shelf.items) labels.set(item.id, shelf.label ?? '');
    }
    return labels;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelves.map((shelf) => shelf.key).join('|')]);

  // Selection order, not shelf order: the reader picked these in a sequence
  // and the columns have to match it, or the cell under a name belongs to a
  // different programme.
  const compareItems = compareIds
    .map((id) => items.find((item) => item.id === id))
    .filter((item): item is ShelfItem => Boolean(item));
  const compareRows = shelfCompareRows(
    compareItems,
    FACT_LABELS,
    COST_LABEL_TEXT,
    {pillar: shelves[0].categoryKey},
  );
  const compareColumns = shelfCompareColumns(compareItems);

  // /landscape links map-only evidence here by fragment, so every entry's
  // anchor has to be registered or Docusaurus reports the map's links broken.
  const brokenLinks = useBrokenLinks();
  items.forEach((item) => brokenLinks.collectAnchor(`shelf-entry-${item.id}`));
  // The filter bar's own anchor, so the chooser above can send a reader
  // straight to it. A hand-rolled id is invisible to Docusaurus's broken-anchor
  // checker unless it is collected here — which is how the build caught this
  // the moment the link was added.
  brokenLinks.collectAnchor('shelf-filter');
  // Each shelf's own heading (#shelf-books), which overview pages link to.
  shelves.forEach((shelf) => brokenLinks.collectAnchor(`shelf-${shelf.key}`));
  // The chooser's targets. Registered from the SAME buckets the shelf renders,
  // so a route that has stopped matching anything fails as a broken link at
  // build time rather than scrolling a reader to the top of the page.
  shelves.forEach((shelf) => {
    const shelfIntents = shelf.intents as ShelfIntents | undefined;
    if (!shelfIntents) {
      // A shelf with no intents on a page that opens on them is grouped by
      // track, and each track group gets the same kind of id (see groupsFor
      // and the <details id> below). The /explore pages link these, so they
      // are collected too, and only when the page renders them.
      if (!intents) return;
      for (const track of new Set(shelf.items.map((item) => (item.track as string) || 'unclassified'))) {
        brokenLinks.collectAnchor(`shelf-group-${shelf.key}-${track}`);
      }
      return;
    }
    for (const bucket of groupByIntent(shelf.items, shelfIntents)) {
      brokenLinks.collectAnchor(`shelf-group-${shelf.key}-${bucket.key}`);
    }
  });



  // Options are built from what this shelf actually holds, so a control can
  // never offer a value that matches nothing.
  const costOptions = useMemo(
    () => [...new Set(items.map((item) => item.cost).filter(Boolean))].sort(),
    [items],
  );
  // The project verifies, with a provider page and a date, which languages a
  // route is taught in — and the section page rendered none of it. Searching
  // "Spanish" here matched only names and summaries, so it surfaced a PAID
  // Spanish-language programme and hid a free beginner course whose evidence
  // says it is available in Spanish.
  const languageOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const item of items) {
      for (const code of item.languageCodes ?? []) seen.add(code);
    }
    // `compareNamesForRender`, never `localeCompare`. This list is built once
    // during the server render and again during hydration; localeCompare is
    // not guaranteed to agree between the two engines, so a differing <option>
    // order is a hydration mismatch. React error #418 has shipped from this
    // codebase twice for exactly that reason, and the ban is written down at
    // src/lib/landscapeFilter.ts.
    return [...seen].sort((a, b) =>
      compareNamesForRender(LANGUAGE_LABELS[a] ?? a, LANGUAGE_LABELS[b] ?? b),
    );
  }, [items]);

  // MORE WAYS IN. Topic and skill were already in the data and already used
  // for grouping; they were just never offered as filters, so a reader who
  // wanted "the security ones" had to regroup the whole page to find them.
  const topicOptions = useMemo(() => {
    const seen = new Map<string, number>();
    for (const item of items) {
      for (const value of item.topics ?? []) {
        seen.set(value, (seen.get(value) ?? 0) + 1);
      }
    }
    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1] || compareNamesForRender(a[0], b[0]))
      .map(([value, count]) => ({value, count}));
  }, [items]);

  const skillOptions = useMemo(() => {
    const seen = new Map<string, number>();
    for (const item of items) {
      for (const value of item.skills ?? []) {
        seen.set(value, (seen.get(value) ?? 0) + 1);
      }
    }
    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1] || compareNamesForRender(a[0], b[0]))
      .map(([value, count]) => ({value, count}));
  }, [items]);

  const levelOptions = useMemo(() => {
    // Level is ordinal. Sorting it alphabetically put "Advanced" at the top of
    // the menu on a page whose short answer is written for someone who has
    // never coded.
    const rank = ['newcomer', 'intermediate', 'advanced'];
    return [...new Set(items.map((item) => item.level).filter(Boolean))].sort(
      (a, b) => rank.indexOf(a!) - rank.indexOf(b!),
    );
  }, [items]);

  const shown = useMemo(() => {
    return items.filter((item) => {
      if (cost && item.cost !== cost) return false;
      if (level && item.level !== level) return false;
      if (coverage === 'guide' && item.external) return false;
      if (coverage === 'directory' && !item.external) return false;
      if (language && !(item.languageCodes ?? []).includes(language)) return false;
      if (topic && !(item.topics ?? []).includes(topic)) return false;
      if (skill && !(item.skills ?? []).includes(skill)) return false;
      // The map's matcher, not a second one. This shipped with its own
      // whole-string `includes`, which meant a shelf answered "python
      // beginner" with nothing while /landscape answered it with fifteen —
      // the exact bug landscapeFilter.ts documents having fixed. The extra
      // strings are the language column, so "Spanish" still finds what the
      // evidence says is taught in Spanish.
      // Nothing typed: skip building the haystack at all.
      if (!query.trim()) return true;
      return matchesQuery(
        itemHaystack(item, shelfLabelById.get(item.id) ?? '', [
          ...(item.languageCodes ?? []),
          ...(item.languageCodes ?? []).map((code) => LANGUAGE_LABELS[code] ?? ''),
        ]),
        query,
      );
    });
  }, [items, shelfLabelById, query, cost, level, coverage, language, topic, skill]);

  const filtered = shown.length !== items.length;

  // A shelf of 565 is unreadable as one run of tiles however light it is. Split
  // it into named groups so a reader can find the part they came for. An entry
  // with several topics appears under each, because it genuinely belongs to
  // each and hiding it under one would make the others lie.
  //
  // Each shelf is grouped separately, because a group is a subdivision OF a
  // shelf: merging "Code review" and "Testing" into one topic bucket across
  // three shelves would make the page claim a structure the data does not have.
  // One grouping function, run twice: over what the filters kept (the board)
  // and over the whole shelf (the totals a heading states as "n of N" while
  // filtering — judge.md found group counts stuck at 255 under a 2-row search).
  const groupsFor = (shelf: ShelfData, shelfShown: ShelfItem[]) =>
        groupBy === 'none'
          ? [{key: '', label: '', hint: undefined, entries: shelfShown}]
          : groupBy === 'intent' && shelf.intents
            ? // Declared order, never size order. Size order is what put "Not
              // yet grouped" third of eight on the funding shelf, above three
              // real routes; declared order makes the page read as a decision,
              // and the remainder is last because it is the remainder.
              groupByIntent(
                shelfShown,
                shelf.intents as ShelfIntents,
              ).map((bucket) => ({
                key: bucket.key,
                label: bucket.question,
                hint: bucket.hint,
                entries: bucket.entries,
              }))
          : (() => {
              // THE AXIS IS PER SHELF, NOT PER PAGE.
              //
              // `groupBy` is one control over a page that can host several
              // shelves, and it opens on 'intent' as soon as ANY shelf here
              // declares intents. A shelf that declares none used to fall
              // through to a single unlabelled bucket, so on /docs/tools —
              // where two of sixteen shelves have intents — the other
              // fourteen rendered as undivided runs of tiles: 249 entries,
              // 37 of them under "Notebooks & development environments"
              // alone, while the page told the reader in as many words that
              // "the others open by kind". Every one of those shelves carries
              // a complete `track`, so the kind axis was there the whole time
              // and only this branch stood between it and the reader.
              const axis = groupBy === 'intent' ? 'track' : groupBy;
              const buckets = new Map<string, ShelfItem[]>();
              for (const item of shelfShown) {
                const keys =
                  axis === 'topic'
                    ? (item.topics ?? []).length
                      ? (item.topics as string[])
                      : ['uncategorised']
                    : axis === 'track'
                      ? [(item.track as string) || 'unclassified']
                      : axis === 'maker'
                        ? [item.madeBy || 'unrecorded']
                        : [
                            String(
                              item[axis as 'level' | 'cost'] ?? 'unknown',
                            ),
                          ];
                for (const key of keys) {
                  if (!buckets.has(key)) buckets.set(key, []);
                  buckets.get(key)!.push(item);
                }
              }
              return [...buckets.entries()]
                .map(([key, entries]) => ({
                  key,
                  label:
                    axis === 'topic'
                      ? TOPIC_LABELS[key] ?? humanise(key)
                      : axis === 'track'
                        ? TRACK_LABELS[key] ?? humanise(key)
                        : axis === 'maker'
                        ? key === 'unrecorded'
                          ? 'Publisher not recorded'
                          : (MADE_BY_LABELS as Record<string, string>)[key] ?? humanise(key)
                        : axis === 'level'
                        ? LEVEL_LABELS[key] ?? humanise(key)
                        // COST_LABEL_TEXT, not COST_LABELS: the latter holds
                        // <Translate> ELEMENTS, and String() of a React element
                        // is "[object Object]" — which is what every cost group
                        // heading on all 28 shelf pages said.
                        : COST_LABEL_TEXT[key] ?? humanise(key),
                  hint: undefined as string | undefined,
                  entries,
                }))
                .sort((a, b) => {
                  // The remainder is last, always. It is the bucket for
                  // entries no heading claims, so ranking it by size lets it
                  // outrank real groups — it rendered third of eight on the
                  // funding shelf, above three routes a reader could act on.
                  const isRest = (key: string) =>
                    key === 'unclassified' || key === 'uncategorised' || key === 'unrecorded';
                  const aRest = isRest(a.key);
                  const bRest = isRest(b.key);
                  if (aRest !== bRest) return aRest ? 1 : -1;
                  return b.entries.length - a.entries.length;
                });
            })();

  // Live rows, as every other number on the page counts them: the chooser's
  // "Start now… 94 →" opened a group headed 95, the 95th a retired course
  // drawn there, marked (promises judge P6).
  const groupTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const shelf of shelves) {
      for (const group of groupsFor(shelf, shelf.items)) {
        totals.set(`${shelf.key}::${group.key}`, group.entries.filter(isLive).length);
      }
    }
    return totals;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelves.map((shelf) => shelf.key).join('|'), groupBy]);

  const shelfViews = useMemo(() => {
    const shownIds = new Set(shown.map((item) => item.id));
    return shelves.map((shelf) => {
      const shelfShown = shelf.items.filter((item) => shownIds.has(item.id));
      const groups = groupsFor(shelf, shelfShown);

      // The order every map uses (mapOrder): Featured rows, then the
      // entries this route names as a place to start, then the rest by name —
      // names ordered engine-independently. On the intent axis "a start" is a
      // start of THIS route; on any other axis, of any route on the shelf.
      const startsFor = new Map(
        ((shelf.intents as ShelfIntents | null)?.groups ?? []).map((intent) => [
          intent.key,
          new Set(intent.starts ?? []),
        ]),
      );
      const orderedGroups = groups.map((group) => {
        const starts = groupBy === 'intent' ? startsFor.get(group.key) : undefined;
        return {
          ...group,
          entries: mapListOrder(
            group.entries,
            starts ? (item) => starts.has(item.id) : undefined,
          ),
        };
      });

      return {shelf, shelfShown, groups: orderedGroups};
    });
  }, [shelves, shown, groupBy, intents]);

  // An id must be unique in a document. An entry can land in several topic
  // groups — and, rarely, on two shelves of one page — so exactly one
  // rendering owns the anchor. Decided here, before rendering: mutating a set
  // mid-render is unreliable and silently produced no ids at all.
  const anchorOwner = useMemo(() => {
    const owner = new Map<string, string>();
    for (const view of shelfViews) {
      for (const group of view.groups) {
        for (const item of group.entries) {
          if (!owner.has(item.id)) owner.set(item.id, `${view.shelf.key}::${group.key}`);
        }
      }
    }
    return owner;
  }, [shelfViews]);

  const activeFilters = [cost, level, coverage, language, topic, skill].filter(
    Boolean,
  ).length + (query.trim() ? 1 : 0);

  const clearAll = () => {
    setQuery('');
    setCost('');
    setLevel('');
    setCoverage('');
    setLanguage('');
    setTopic('');
    setSkill('');
  };

  // COLLAPSED BY DEFAULT, and why.
  //
  // The reader's words were "can we have that collapsing thing, so you just
  // keep scrolling down". A 565-entry shelf rendered flat is 70 screens of
  // rows; the group headings that make it navigable were buried inside it. As
  // sections you can fold, the same page opens as a short contents list — 20
  // topic names with their counts — and you scroll to the part you came for
  // and open it.
  //
  // Two exceptions, because folding is only useful when there is too much to
  // read: a shelf split into three or fewer groups, or one short enough to
  // read whole (GROUPS_OPEN_MAX entries, plugins/lib/fold-rule.js), shows its
  // groups open; and once a filter is on, the reader has already narrowed and
  // wants to see what survived, not to click every group open. A 33-entry
  // shelf in five groups of four no longer asks for five clicks.
  const openByDefault = (groupCount: number, entryCount: number) =>
    filtered || groupCount <= 3 || entryCount <= GROUPS_OPEN_MAX;

  // FOLD STATE IS REAL STATE, and it took two wrong turns to get here.
  //
  // First it was a derived `open` prop. React writes that attribute only when
  // the prop CHANGES, so on a page where the value was the constant `true`, a
  // reader who folded a shelf could then search and never see the matches —
  // nothing re-opened it.
  //
  // Then it was a `key` containing `filtered`, which fixed that by throwing the
  // whole subtree away and rebuilding it. Correct, and it cost 0.7-0.8s on the
  // first keystroke on a mid-range phone, because every group remounts.
  //
  // So: the default is computed, a reader's toggle is remembered as an
  // override, and the overrides are dropped whenever filtering starts or stops
  // — which is exactly when the defaults should win again. No remount, and a
  // folded shelf still opens to show what a search found.
  const [foldOverrides, setFoldOverrides] = useState<Record<string, boolean>>({});
  const lastFiltered = useRef(filtered);
  useEffect(() => {
    if (lastFiltered.current !== filtered) {
      lastFiltered.current = filtered;
      setFoldOverrides({});
    }
  }, [filtered]);
  const foldOpen = (id: string, fallback: boolean) =>
    foldOverrides[id] ?? fallback;
  const rememberFold = (id: string) => (event: {currentTarget: HTMLDetailsElement}) => {
    const next = event.currentTarget.open;
    setFoldOverrides((current) =>
      current[id] === next ? current : {...current, [id]: next},
    );
  };
  const pendingReveal = useRef<(() => void) | null>(null);
  const revealShelfFolds = useCallback<RevealShelfFolds>((row, afterCommit) => {
    const opened: Record<string, boolean> = {};
    // Include the target itself for #shelf-group- arrivals.
    for (let node: HTMLElement | null = row; node; node = node.parentElement) {
      const key = node.getAttribute('data-shelf-fold-key');
      if (key) opened[key] = true;
    }
    pendingReveal.current = afterCommit;
    setFoldOverrides((current) => ({...current, ...opened}));
  }, []);
  useEffect(() => {
    const afterCommit = pendingReveal.current;
    pendingReveal.current = null;
    afterCommit?.();
  }, [foldOverrides]);
  useOpenTargetedEntry(revealShelfFolds);

  return (
    // Each tile's summary line reads this (MapFilteringProvider), not a prop.
    <MapFilteringProvider filtering={filtered}>
    <div
      className={styles.shelf}
      style={pillarVars}
      data-shelf-landscape=""
      data-filtering={filtered ? '' : undefined}>
      {intro}
      {/* "256 listed, 26 with our guide." It read "258 entries · 26 with an
          explained guide on this site · 232 directory entries · no ranking":
          "directory entries" meant the ones without a guide, and the picks
          promise is the map key's to make. The retired rows still drawn here,
          marked, are named, so the Landscape's heading for this shelf (which
          counts them) and this line add up: "256 listed … 2 retired, shown
          marked" under a link that said 258 (promises judge P6). */}
      <p className={styles.breakdown}>
        {live.length.toLocaleString('en-US')} listed
        {explained > 0 ? `, ${explained.toLocaleString('en-US')} with our guide` : ''}
        {items.length > live.length
          ? `; ${(items.length - live.length).toLocaleString('en-US')} retired, shown marked`
          : ''}
        .
      </p>

      <noscript data-search-control="">
        <p className={styles.hint}>
          Filters need JavaScript. Everything below is still listed, with its
          sources and dates.
        </p>
      </noscript>

      {/* A page-level id, not a per-shelf one. Every page in this repo mounts
          exactly ONE ShelfLandscape (checked), while three of them render
          several ShelfRoutes above it — /docs/learn/media has three. A link
          built from a shelf key would point at #shelf-video-podcasts-q on a
          bar whose input is #shelf-books-q, which is the anchor-that-does-not-
          exist bug all over again. One id per page cannot miss. */}
      <div className={styles.filters} id="shelf-filter" data-shelf-filter-bar>
        <div className={styles.primaryRow}>
          <span className={`${styles.field} ${styles.searchField}`}>
            <label htmlFor={`shelf-${barKey}-q`}>Search</label>
            <input
              ref={queryInputRef}
              id={`shelf-${barKey}-q`}
              type="search"
              value={query}
              placeholder="Try a name or a topic"
              onChange={(event) => setQuery(event.target.value)}
            />
          </span>
          <span className={styles.field}>
            <label htmlFor={`shelf-${barKey}-cost`}>Cost</label>
            <select
              ref={costSelectRef}
              id={`shelf-${barKey}-cost`}
              value={cost}
              onChange={(event) => setCost(event.target.value)}>
              <option value="">Any</option>
              {costOptions.map((value) => (
                <option key={value} value={value}>
                  {COST_LABEL_TEXT[value!] ?? value}
                </option>
              ))}
            </select>
          </span>
          <span className={styles.field}>
            <label htmlFor={`shelf-${barKey}-group`}>Group by</label>
            <select
              ref={groupSelectRef}
              id={`shelf-${barKey}-group`}
              value={groupBy}
              onChange={(event) =>
                setGroupBy(event.target.value as typeof groupBy)
              }>
              {intents && <option value="intent">What you want</option>}
              {tracked && <option value="track">Kind</option>}
              <option value="topic">Topic</option>
              <option value="level">Level</option>
              <option value="cost">Cost</option>
              {published && <option value="maker">Published by</option>}
              <option value="none">No grouping</option>
            </select>
          </span>
        </div>

        {/* Five more controls behind a disclosure rather than nine in a row.
            The four above answer most questions; these answer the specific
            ones, and hiding them keeps the page from opening with a
            dashboard. */}
        <details ref={moreFiltersRef} className={styles.moreFilters} open={moreOpen} onToggle={(event) => setMoreOpen(event.currentTarget.open)}>
          <summary>More filters</summary>
          <div className={styles.moreGrid}>
            {levelOptions.length > 1 && (
              <span className={styles.field}>
                <label htmlFor={`shelf-${barKey}-level`}>Level</label>
                <select
                  ref={levelSelectRef}
                  id={`shelf-${barKey}-level`}
                  value={level}
                  onChange={(event) => setLevel(event.target.value)}>
                  <option value="">Any</option>
                  {levelOptions.map((value) => (
                    <option key={value} value={value}>
                      {LEVEL_LABELS[value!] ?? value}
                    </option>
                  ))}
                </select>
              </span>
            )}
            {topicOptions.length > 1 && (
              <span className={styles.field}>
                <label htmlFor={`shelf-${barKey}-topic`}>Topic</label>
                <select
                  ref={topicSelectRef}
                  id={`shelf-${barKey}-topic`}
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}>
                  <option value="">Any</option>
                  {topicOptions.map(({value, count}) => (
                    <option key={value} value={value}>
                      {TOPIC_LABELS[value] ?? humanise(value)} ({count})
                    </option>
                  ))}
                </select>
              </span>
            )}
            {skillOptions.length > 1 && (
              <span className={styles.field}>
                <label htmlFor={`shelf-${barKey}-skill`}>Skill</label>
                <select
                  ref={skillSelectRef}
                  id={`shelf-${barKey}-skill`}
                  value={skill}
                  onChange={(event) => setSkill(event.target.value)}>
                  <option value="">Any skill</option>
                  {skillOptions.map(({value, count}) => (
                    <option key={value} value={value}>
                      {SKILL_LABELS[value] ?? humanise(value)} ({count})
                    </option>
                  ))}
                </select>
              </span>
            )}
            {languageOptions.length > 0 && (
              <span className={styles.field}>
                <label htmlFor={`shelf-${barKey}-language`}>Language</label>
                <select
                  ref={languageSelectRef}
                  id={`shelf-${barKey}-language`}
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}>
                  <option value="">Any</option>
                  {languageOptions.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_LABELS[code] ?? code}
                    </option>
                  ))}
                </select>
              </span>
            )}
            {/* Whether we wrote a guide to it: the map's filter, in its words. */}
            <span className={styles.field}>
              <label htmlFor={`shelf-${barKey}-coverage`}>Our guide</label>
              <select
                ref={coverageSelectRef}
                id={`shelf-${barKey}-coverage`}
                value={coverage}
                onChange={(event) => setCoverage(event.target.value)}>
                <option value="">Any</option>
                <option value="guide">Yes</option>
                <option value="directory">Not yet</option>
              </select>
            </span>
          </div>
        </details>

        {activeFilters > 0 && (
          <button type="button" className={styles.clear} onClick={clearAll}>
            Clear {activeFilters === 1 ? 'filter' : `all ${activeFilters} filters`}
          </button>
        )}
      </div>

      {/* The count belongs in ONE place at a time. Unfiltered it is already
          in the breakdown line above, so this says only what that line cannot:
          why the group numbers add up to more than the total. Filtered, the
          count has changed and becomes the thing worth announcing.

          ONLY TOPIC OVERLAPS. This sentence used to render on every axis, so
          it shipped pre-interaction on 45 built pages telling readers the
          groups add up to more than the total — while intent, track, level
          and cost are all exclusive and add up exactly. A reader who checked
          our arithmetic found it right and the sentence wrong, which is worse
          than saying nothing on a page whose whole argument is that its counts
          are computed. It also printed the raw state key ("intent"), a word
          the reader has never been shown; the control says "Topic". */}
      {(() => {
        const overlapping = groupBy === 'topic';
        // Live rows on both sides, as the breakdown above counts them: "36 of
        // 256 shown" under "256 listed", never "of 258". A withdrawn row that
        // matches still shows, marked Retired, and is not one of the 36.
        return (
          <p className={styles.status} role="status" aria-live="polite">
            {filtered &&
              `${shown.filter(isLive).length.toLocaleString('en-US')} of ${live.length.toLocaleString('en-US')} shown`}
            {filtered && overlapping && shown.length > 0 && ' — '}
            {overlapping && shown.length > 0 && <>some appear under more than one topic</>}
          </p>
        );
      })()}

      {/* FOLD THE SHELVES TOO, once there are enough of them.
          The Tools overview carries sixteen shelves (measured 2026-09-20) so
          that every entry in the catalogue is reachable from a section page.
          Sixteen shelves each
          opened to a dozen group boxes is 17,000px of contents list — the
          same wall the topic groups were folded to solve, one level up. Above
          four shelves the sections fold as well, so the page opens as a list
          of shelf names. */}
      {shelfViews.map(({shelf, shelfShown, groups}) => (
        <section
          key={shelf.key}
          className={styles.shelfSection}
          aria-labelledby={`shelf-${shelf.key}`}>
          <details
            className={styles.shelfFold}
            data-shelf-fold-key={`shelf:${shelf.key}`}
            open={foldOpen(`shelf:${shelf.key}`, shelves.length <= 4 || filtered)}
            onToggle={rememberFold(`shelf:${shelf.key}`)}>
            <summary className={styles.shelfHeadingRow}>
              <h3 id={`shelf-${shelf.key}`} className={styles.shelfHeading}>
                {shelf.label}
              </h3>
              {(shelves.length > 1 || filtered) && (
                <span className={styles.shelfCount}>
                  {/* Live rows, the count the chooser above and /learning
                      use; a withdrawn row still shows, marked, but is not
                      "an entry" in either number. */}
                  {countText(
                    shelfShown.filter(isLive).length,
                    shelf.items.filter(isLive).length,
                    true,
                  )}
                </span>
              )}
            </summary>

          {shelfShown.length === 0 ? (
            // Only when SOMETHING matched elsewhere. With a zero-result filter
            // on a 19-shelf page this printed nineteen times, over 11,000px,
            // before the one line that tells the reader what to do.
            shown.length > 0 ? (
              <p className={styles.hint}>Nothing here matches these filters.</p>
            ) : null
          ) : (
            groups.map((group) => {
              const list = (
                <EntryList
                  entries={group.entries}
                  filtered={filtered}
                  shelf={shelf}
                  groupKey={group.key}
                  anchorOwner={anchorOwner}
                  compareIds={compareIds}
                  compareFull={compareFull}
                  onToggleCompare={onToggleCompare}
                  interactive={interactive}
                  pillar={pillarKey}
                  openKey={openKey}
                  onOpenEntry={setOpenKey}
                />
              );
              return group.label ? (
                <details
                  key={`${groupBy}-${group.key}`}
                  className={styles.subGroup}
                  data-shelf-fold-key={`group:${shelf.key}:${groupBy}:${group.key}`}
                  // The chooser above the shelf links here. Only the intent
                  // axis gets an anchor: a reader who has regrouped the page
                  // by cost has left the routing behind, and minting
                  // `#shelf-group-…-free` would give /landscape a second,
                  // meaningless address for the same rows.
                  id={
                    groupBy === 'intent'
                      ? `shelf-group-${shelf.key}-${group.key}`
                      : undefined
                  }
                  open={foldOpen(
                    `group:${shelf.key}:${groupBy}:${group.key}`,
                    openByDefault(groups.length, shelfShown.length),
                  )}
                  onToggle={rememberFold(
                    `group:${shelf.key}:${groupBy}:${group.key}`,
                  )}>
                  <summary className={styles.subGroupHeading}>
                    {group.label}
                    <span className={styles.subGroupCount}>
                      {countText(
                        group.entries.filter(isLive).length,
                        groupTotals.get(`${shelf.key}::${group.key}`) ?? group.entries.filter(isLive).length,
                        filtered,
                      )}
                    </span>
                  </summary>
                  {group.hint ? (
                    <p className={styles.groupHint}>{group.hint}</p>
                  ) : null}
                  <div className={styles.groupBody} data-entry-list={`${shelf.key}::${group.key}`}>{list}</div>
                </details>
              ) : (
                <div key="all" className={styles.groupBody} data-entry-list={`${shelf.key}::${group.key}`}>
                  {list}
                </div>
              );
            })
          )}
          </details>
        </section>
      ))}

      {shown.length === 0 && (
        <p className={styles.hint}>
          Nothing matches. Clear a filter, or search everything on{' '}
          <Link to="/landscape">the Landscape</Link>.
        </p>
      )}

      {/* The compare tray. Two selections is the point at which a comparison
          exists at all, so the tray stays out of the way until then. */}
      {compareIds.length > 0 && (
        <div ref={compareBarRef} className={styles.compareBar} data-compare-bar="" data-card-keep="">
          {/* What to do next, in /landscape's words: it read "4 selected to
              compare (maximum 4)". */}
          <p className={styles.compareCount}>
            {`${compareIds.length} selected — ${
              !canOpenCompare(compareIds)
                ? 'choose one more to compare'
                : compareFull
                  ? `${COMPARE_LIMIT_REASON}; clear one to add another`
                  : `you can compare up to ${COMPARE_MAX}`
            }.`}
          </p>
          <button
            type="button"
            className={styles.compareOpen}
            disabled={!canOpenCompare(compareIds)}
            onClick={() => setCompareOpen(true)}>
            Compare side by side
          </button>
          <button
            type="button"
            className={styles.compareClear}
            onClick={() => {
              setCompareIds([]);
              setCompareOpen(false);
            }}>
            Clear selection
          </button>
        </div>
      )}

      {compareOpen && canOpenCompare(compareIds) && (
        <div
          ref={compareDialogRef}
          className={styles.compareDialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`compare-title-${barKey}`}>
          <div className={styles.compareDialogInner}>
            <h3 id={`compare-title-${barKey}`}>Side by side</h3>
            <p className={styles.hint}>
              Shown in the order you picked them. “Not recorded” means we
              haven’t found it at the source — not that the answer is “none”.
            </p>
            {/* Entries with a page on this site keep their evidence in that
                page's prose rather than as structured facts, so comparing two
                of them yields cost and a date and nothing else. A two-row
                table reads as a broken feature unless the page says why. */}
            {compareRows.length <= 2 && (
              <p className={styles.hint}>
                Not much to compare yet: the ones with our guide keep their
                details on their own page. Open each for eligibility, cost and
                dates.
              </p>
            )}
            <div className={styles.compareTableWrap}>
              <table className={styles.compareTable}>
                <caption className="sr-only">
                  Your selection from {shelves[0].label}, side by side
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    {compareColumns.map((column) => (
                      <th key={column.id} scope="col">
                        {/* The logo, the name and our guide (2026-11-11,
                            src/lib/shelfCompare.ts shelfCompareColumns). */}
                        <span className={styles.compareHead}>
                          {column.logo ? <MapPlate logo={column.logo} name={column.name} /> : null}
                          <span>{column.name}</span>
                        </span>
                        {column.guide ? (
                          <Link to={column.guide} className={styles.compareGuide}>
                            Our guide
                          </Link>
                        ) : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {compareRows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">{row.label}</th>
                      {row.values.map((value, index) => (
                        <td key={`${row.key}-${compareItems[index]?.id}`}>
                          {value && row.links?.[index] ? <a href={row.links[index]!}>{value}</a> : value ?? (
                            <span className={styles.notRecorded}>
                              Not recorded
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className={styles.compareClose}
              onClick={() => setCompareOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
    </MapFilteringProvider>
  );
}

/** One group's tiles: the shared grid, picks first, and the phone fold. */
function EntryList({
  entries,
  filtered,
  shelf,
  groupKey,
  anchorOwner,
  compareIds,
  compareFull,
  onToggleCompare,
  interactive,
  pillar,
  openKey,
  onOpenEntry,
}: {
  entries: ShelfItem[];
  filtered: boolean;
  shelf: ShelfData;
  groupKey: string;
  anchorOwner: Map<string, string>;
  compareIds: string[];
  compareFull: boolean;
  onToggleCompare: (id: string) => void;
  interactive: boolean;
  pillar: string;
  /** The open card, as entryKey(list, id), or null. */
  openKey: string | null;
  onOpenEntry: (key: string | null) => void;
}): ReactNode {
  const foldAt = mapFoldAt(entries, filtered);
  const list = `${shelf.key}::${groupKey}`;
  return (
    <MapList total={entries.length} hidden={entries.length - foldAt} onUnfold={focusFirstUnfolded}>
      {entries.map((item, index) => (
        <EntryCard
          key={item.id}
          item={item}
          extra={index >= foldAt}
          line={item.summary ?? null}
          ownsAnchor={anchorOwner.get(item.id) === `${shelf.key}::${groupKey}`}
          compareSelected={compareIds.includes(item.id)}
          compareFull={compareFull}
          onToggleCompare={onToggleCompare}
          interactive={interactive}
          pillar={pillar}
          shelfKey={shelf.key}
          cardKey={entryKey(list, item.id)}
          open={openKey === entryKey(list, item.id)}
          onOpenEntry={onOpenEntry}
        />
      ))}
    </MapList>
  );
}

/** One entry: its tile, and the evidence card the tile discloses. This page is
 * where a row's evidence LIVES — the map and /learning link here — so the card
 * carries every dated fact and source in the server HTML, after the anatomy
 * the three maps share. */
function EntryCard({
  item,
  extra,
  line,
  ownsAnchor,
  compareSelected,
  compareFull,
  onToggleCompare,
  interactive,
  pillar,
  shelfKey,
  cardKey,
  open,
  onOpenEntry,
}: {
  item: ShelfItem;
  /** Past the phone fold. */
  extra: boolean;
  /** The summary under the name, while a filter is on. */
  line: string | null;
  ownsAnchor: boolean;
  compareSelected: boolean;
  compareFull: boolean;
  onToggleCompare: (id: string) => void;
  interactive: boolean;
  /** The shelf's pillar. Opportunities word the skills line differently. */
  pillar: string;
  /** The shelf itself — free training words it differently again. */
  shelfKey: string;
  /** This card's entryKey, and whether it is the open one. */
  cardKey: string;
  open: boolean;
  onOpenEntry: (key: string | null) => void;
}): ReactNode {
  // The reader's date, after mount, as on /landscape: a date baked in at
  // build time would keep a closed window "open" for as long as the page is
  // served.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(readerToday()), []);
  const passed = datePassed(item, today);
  // A deadline or closing date still ahead: the card line says "Closes" and
  // the day, the words the tile's chip uses (mapStatusText).
  const closesOn = !passed && CLOSES_ON_DATE.has(item.lifecycle ?? '') && isoDay(item.lifecycleDate) !== null;
  // A cohort with a day says what the day is ("Apply by 1 Dec 2026", "Closed
  // 1 Nov 2026"), as /landscape and the Opportunity Navigator do.
  const cohort = cohortDay(
    {lifecycle: item.lifecycle, lifecycleDate: item.lifecycleDate, means: item.cohortMeans, passedAtBuild: item.cohortPassed},
    today,
  );
  const pick = Boolean(item.landmark);
  const status = mapStatusText({
    pillar,
    lifecycle: item.lifecycle,
    lifecycleNote: item.lifecycleNote,
    lifecycleDate: item.lifecycleDate,
    passed,
    today,
    cohort: {means: item.cohortMeans, passedAtBuild: item.cohortPassed},
  });
  const chips = mapFactChips({pillar, cost: item.cost, languageCodes: item.languageCodes, status});
  // A 'check' card says what its chip says; a tool with no chip keeps the
  // label (version churn on a healthy product is not "unclear").
  const lifecycleLabel =
    item.lifecycle === 'check' && status ? status : LIFECYCLE_LABELS[item.lifecycle ?? ''] ?? item.lifecycle;
  const contentLanguage = (item.languageCodes ?? []).find((code) => code !== 'en');
  const name = (
    <EntryName
      name={item.name}
      homepage={item.officialUrl ?? undefined}
      id={item.id}
      contentLanguage={contentLanguage}
    />
  );
  const costText = COST_LABEL_TEXT[item.cost ?? 'unknown'] ?? item.cost;
  // "Made by GitHub" (linked to /made-by/github) where the row is a product
  // company's and the organization registry lists its page, as the entry page one click on says;
  // otherwise "Made by a university" (MapTile/maker.tsx).
  const maker = item.madeBy ? <MadeBy onSite={item.onSite} madeBy={item.madeBy} /> : null;
  const track = item.track ? TRACK_LABELS[item.track] ?? humanise(item.track) : null;
  const languages = (item.languageCodes ?? []).map((code) => LANGUAGE_LABELS[code] ?? code);
  const aboutAll = item.aboutCount ? (
    <>
      {' · '}
      <Link to={`/learning?about=${encodeURIComponent(item.id)}`}>
        all {item.aboutCount} on the Learning map →
      </Link>
    </>
  ) : null;
  const openUrl = item.officialUrl ?? item.primarySourceUrl;
  // In the drawer and the phone sheet the sources wait behind their one
  // "Checked …" line; in the flow (no JavaScript, or no Popover API) they
  // stay open, so this page remains the complete home of the row's evidence.
  const foldSources =
    interactive && open && typeof HTMLElement.prototype.showPopover === 'function';
  // The latest day anything on this card was checked.
  const checkedOn =
    [item.lastChecked, item.linksChecked, item.lifecycleEvidence?.checked, ...(item.facts ?? []).map((fact) => fact.checked)]
      .map((day) => isoDay(day))
      .filter((day): day is string => Boolean(day))
      .sort()
      .at(-1) ?? null;
  // Who can use it, in the record's words, before the buttons, as
  // /landscape's card prints it. The dated facts under the "Checked" line
  // keep the same sentence as their Region row, with its source and day:
  // this page is where that evidence lives (validate-build.mjs follows every
  // declared fact here), so nothing is taken out of them.
  const whoWhere = pillar === 'opportunities' || pillar === 'tools' ? item.access?.region ?? null : null;
  const facts = item.facts ?? [];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [ends, setEnds] = useState({previous: false, next: false});
  const neighbours = () => {
    const details = cardRef.current?.parentElement;
    return details ? cardNeighbours(details, '[data-entry-list]', 'details[data-landscape-id]') : {previous: null, next: null};
  };
  const step = (direction: 'previous' | 'next') => {
    const target = neighbours()[direction];
    const list = target?.closest<HTMLElement>('[data-entry-list]')?.dataset.entryList;
    const id = target?.dataset.landscapeId;
    if (!target || !list || !id) return;
    // The next row may be behind the phone's "Show k more".
    unfoldFor(target);
    steppedTo = direction;
    onOpenEntry(entryKey(list, id));
    if (!isPhoneCard()) target.querySelector('summary')?.scrollIntoView({block: 'nearest'});
  };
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
          // `shelf-entry` is a STABLE global class, not styling: it is what
          // docusaurus.config.ts names in ignoreCssSelectors to keep these
          // generated cards out of the search index. Renaming it silently
          // puts 841,547 characters of directory dump back into the Learning
          // shard; scripts/validate-build.mjs ratchets against that.
          <li
            className={`${mapCellClass(pick, extra)} shelf-entry`}
            data-map-pick={pick ? '' : undefined}>
            {/* data-landscape-id is the provenance marker
                scripts/validate-build.mjs looks for on the page that carries
                the card. map.tileDetails carries the deep-link clearance and
                the :target outline. */}
            <details
              className={map.tileDetails}
              id={ownsAnchor ? `shelf-entry-${item.id}` : undefined}
              data-landscape-id={item.id}
              // Native until scripts run; then one card at a time, held by
              // the shelf. A row opened by the browser itself (a deep link,
              // find-in-page) reports here and becomes the open one.
              open={interactive ? open : undefined}
              onToggle={(event) => {
                if (!interactive || event.currentTarget.open === open) return;
                onOpenEntry(event.currentTarget.open ? cardKey : null);
              }}>
              <summary
                onClick={
                  interactive
                    ? (event) => {
                        event.preventDefault();
                        onOpenEntry(open ? null : cardKey);
                      }
                    : undefined
                }
                className={mapTileClass(pick)}
                aria-label={mapTileLabel(
                  item.name,
                  mapLabelWords({status, cost: item.cost, languageCodes: item.languageCodes}),
                  pick,
                )}>
                <MapTileFace
                  logo={item.logo}
                  glyph={glyphForShelf(shelfKey)}
                  name={item.name}
                  nameNode={name}
                  chips={chips}
                  why={item.landmark}
                  line={line}
                  pick={pick}
                />
              </summary>
              <div ref={cardRef} className={`${map.card} ${styles.card}`} data-standard-card tabIndex={-1}>
                {/* THE CARD, IN /LANDSCAPE'S ORDER (DESIGN.md §4): what it is,
                    what it costs, who can use it and at what level, the way
                    to it, why it is Featured, what connects to it on this
                    site, then one line saying when we checked, over the
                    sources and the per-fact dates. */}
                {open && <MapCardClose close={() => onOpenEntry(null)} title={item.name} />}
                <MapCardHead
                  name={name}
                  what={
                    <>
                      {track}
                      {track && maker ? ' · ' : null}
                      {maker}
                      {/* Who makes it, derived from the maker's own `works`
                          in data/people.json — the same line /landscape and
                          /learning print, from the same array. */}
                      {(item.by ?? []).length > 0 && (
                        <>
                          {item.track || maker ? ' · by ' : 'By '}
                          {(item.by ?? []).map((person, index) => (
                            <Fragment key={person.id}>
                              {index > 0 && ', '}
                              <Link to={`/people#person-${person.id}`}>{person.name}</Link>
                            </Fragment>
                          ))}
                          {item.byMore ? ` +${item.byMore} more` : null}
                        </>
                      )}
                    </>
                  }
                />
                {item.summary && <p className={styles.summary}>{item.summary}</p>}
                <MapFactStrip
                  // Free reading can still need paid model access. Keep
                  // that canonical qualification before the Open action. The
                  // cost word is the site's CostLabel (round 3, convention 5).
                  cost={{key: item.cost, words: costText ?? 'Cost unknown', note: item.costNote}}
                  facts={[
                    // The map's strip words (ACCOUNT_TEXT), which the row's
                    // account fact below is written in; not known, not said.
                    item.access?.account && item.access.account !== 'unknown'
                      ? ACCOUNT_TEXT[item.access.account]
                      : null,
                    languages.length > 0
                      ? languages.length > 3
                        ? `${languages.slice(0, 3).join(', ')} +${languages.length - 3}`
                        : languages.join(', ')
                      : null,
                    item.level ? LEVEL_LABELS[item.level] ?? item.level : null,
                  ]}
                />
                {whoWhere && (
                  <p className={styles.who} data-who-where="">
                    <strong>{pillar === 'tools' ? 'Who can use it:' : 'Who and where:'}</strong> {whoWhere}
                  </p>
                )}
                {item.lifecycle && item.lifecycle !== 'open' && (
                  <p className={styles.lifecycle}>
                    <strong>
                      {passed ? (
                        <Translate id="shelfLandscape.datePassed">Date passed</Translate>
                      ) : closesOn ? (
                        <Translate id="shelfLandscape.closes">Closes</Translate>
                      ) : cohort ? (
                        cohort.word
                      ) : (
                        lifecycleLabel
                      )}
                    </strong>
                    {/* The date in words ("20 Oct 2026"), with whatever the
                        record says after it; "Closes 20 Oct 2026" reads as one
                        phrase, so no dash between them. */}
                    {item.lifecycleDate && (
                      <>
                        {closesOn || cohort ? ' ' : ' — '}
                        {recordedDateText(item.lifecycleDate)}
                      </>
                    )}
                    {passed || cohort?.passed ? (
                      <>
                        {' — '}
                        <Translate id="shelfLandscape.passedNote">
                          check the official page for what’s open now.
                        </Translate>
                        {item.lifecycleNote && (
                          <>
                            {' '}
                            <Translate id="shelfLandscape.passedNoteLead">
                              Our earlier note:
                            </Translate>{' '}
                            {item.lifecycleNote}
                          </>
                        )}
                      </>
                    ) : (
                      item.lifecycleNote && <> — {item.lifecycleNote}</>
                    )}
                    {item.replacedBy && (
                      <>
                        {' · '}Replaced by{' '}
                        <Link to={item.replacedBy.href}>{item.replacedBy.name}</Link>
                      </>
                    )}
                  </p>
                )}
                <MapActions
                  open={openUrl ? {href: openUrl, label: `Open ${item.name}`} : null}
                  guide={item.onSite?.[0] ? {href: item.onSite[0].permalink, label: 'Our guide'} : null}
                />
                {item.landmark ? (
                  <MapWhyPick reason={item.landmark} recommendedFor={item.recommendedFor} reviewed={item.landmarkReviewed} />
                ) : null}
                {/* ONE CLUSTER for everything on this site that connects to
                    the row, each line only when it has something in it. Plain
                    links, no data-link-kind: the provenance gate counts those. */}
                {(item.aboutRows ?? []).length > 0 && (
                  <p className={styles.meta}>
                    About: {joinedLinks(item.aboutRows ?? [])}
                  </p>
                )}
                {(item.learn ?? []).length > 0 && (
                  <p className={styles.meta}>
                    Learn it: {joinedLinks(item.learn ?? [])}
                    {(item.evidence ?? []).length === 0 && aboutAll}
                  </p>
                )}
                {(item.evidence ?? []).length > 0 && (
                  <p className={styles.meta}>
                    Evidence: {joinedLinks(item.evidence ?? [])}
                    {aboutAll}
                  </p>
                )}
                {(item.mentionedIn ?? []).length > 0 && (
                  <p className={styles.meta}>
                    Mentioned in:{' '}
                    {joinedLinks(
                      (item.mentionedIn ?? []).map((page) => ({
                        href: page.permalink,
                        name: page.title,
                      })),
                    )}
                  </p>
                )}
                {/* Every entry has a tile on the map, directory rows
                    included; a Resources row that is still live is on the
                    learning map as well. */}
                <MapLinkLine
                  label="On other maps:"
                  links={[
                    {
                      href: `/landscape?q=${encodeURIComponent(item.name)}#landscape-entry-${item.id}`,
                      label: 'the Landscape',
                    },
                    ...(pillar === 'resources' && isLive(item)
                      ? [{href: `/learning#learn-${item.id}`, label: 'the Learning map'}]
                      : []),
                  ]}
                />
                {/* Inside the opened card, never in the closed row: a control in
                    the summary would fight the disclosure for the click.
                    /landscape puts its compare button in the same place. */}
                {interactive && (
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
                      ? `Remove ${item.name} from compare`
                      : `Add ${item.name} to compare`}
                  </button>
                </p>
                )}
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
                  {/* Everything below is the evidence this page is the home of:
                      what the thing asks for, its dated facts, where to check
                      each claim, and when we last checked the links. */}
                  {(item.topics ?? []).length > 0 && (
                    <p className={styles.meta}>
                      {/* The words the filter bar and /landscape use, not the
                          slugs: this printed "Topic: mcp-and-tools · ai-agents". */}
                      Topic:{' '}
                      {(item.topics ?? [])
                        .map((key) => TOPIC_LABELS[key] ?? humanise(key))
                        .join(' · ')}
                    </p>
                  )}
                  {/* Every skill has its own page under /docs/skills. An
                      opportunity asks for skills rather than teaching them, so it
                      says so — except on the free-training shelf, which is in the
                      opportunities pillar but teaches: "Skills it uses:" on a
                      free beginner course reads as a prerequisite. */}
                  {(item.skills ?? []).length > 0 && (
                    <p className={styles.meta}>
                      {pillar !== 'opportunities'
                        ? 'Skills:'
                        : shelfKey === 'sponsored-training' || shelfKey === 'bootcamps-apprenticeships'
                          ? 'Skills it teaches:'
                          : 'Skills it uses:'}{' '}
                      {(item.skills ?? []).map((key, index) => (
                        <Fragment key={key}>
                          {index > 0 && ', '}
                          <Link to={`/docs/skills/${key}`}>{SKILL_LABELS[key] ?? humanise(key)}</Link>
                        </Fragment>
                      ))}
                    </p>
                  )}
                  {languages.length > 3 && (
                    <p className={styles.meta}>
                      <Translate id="shelfLandscape.languagesLabel">Languages:</Translate>{' '}
                      {languages.join(', ')}
                    </p>
                  )}
                  {facts.length > 0 && (
                    <dl className={styles.facts}>
                      {facts.map((fact) => (
                        <div key={fact.kind}>
                          <dt>{FACT_LABELS[fact.kind] ?? fact.kind}</dt>
                          <dd>
                            {['software-openness', 'model-openness'].includes(fact.kind)
                              ? humanise(fact.value)
                              : fact.value}{' '}
                            <a href={fact.url}>source</a>{' '}
                            {/* "22 Oct 2026", as every other date on the card;
                                it printed "source 2026-10-22". */}
                            <time dateTime={fact.checked}>{recordedDateText(fact.checked)}</time>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <p className={styles.meta}>
                    <Translate id="shelfLandscape.costLabel">Cost:</Translate>{' '}
                    {item.costEvidenceUrl ? (
                      <a href={item.costEvidenceUrl} data-fact-kind="cost">
                        {COST_LABELS[item.cost ?? 'unknown'] ?? item.cost}
                      </a>
                    ) : (
                      COST_LABELS[item.cost ?? 'unknown'] ?? item.cost
                    )}
                    {item.lastChecked && (
                      <>
                        {' · '}
                        <Translate id="shelfLandscape.checkedLabel">checked</Translate>{' '}
                        <time dateTime={item.lastChecked}>{recordedDateText(item.lastChecked)}</time>
                      </>
                    )}
                  </p>
                  {item.lifecycleEvidence && (
                    <p className={styles.meta}>
                      <a href={item.lifecycleEvidence.url}>
                        <Translate id="shelfLandscape.lifecycleSource">status source</Translate>
                      </a>{' '}
                      <time dateTime={item.lifecycleEvidence.checked}>
                        {recordedDateText(item.lifecycleEvidence.checked)}
                      </time>
                    </p>
                  )}
                  <p className={styles.links}>
                    <span className={styles.linksLabel}>
                      <Translate id="shelfLandscape.sourcesLabel">Sources and links:</Translate>
                    </span>
                    {item.officialUrl &&
                      !Object.values(item.links ?? {}).some(
                        (url) => sameDestination(url, item.officialUrl!),
                      ) && (
                        <a href={item.officialUrl} data-link-kind="official">
                          Official site
                        </a>
                      )}
                    {/* Hub-backed rows carry their source as primarySourceUrl
                        rather than officialUrl. Rendering only officialUrl left
                        22 of 564 entries with no outbound source at all. */}
                    {!item.officialUrl &&
                      item.primarySourceUrl &&
                      !Object.values(item.links ?? {}).some(
                        (url) => sameDestination(url, item.primarySourceUrl!),
                      ) && (
                        <a href={item.primarySourceUrl} data-link-kind="primary">
                          Primary source
                        </a>
                      )}
                    {Object.entries(item.links ?? {}).map(([kind, url]) => (
                      <a key={kind} href={url} data-link-kind={kind}>
                        {LINK_LABELS[kind] ?? kind}
                      </a>
                    ))}
                  </p>
                  {item.linksChecked && (
                    <p className={styles.checked}>
                      <Translate id="shelfLandscape.linksChecked">Links checked</Translate>{' '}
                      <time dateTime={item.linksChecked}>{recordedDateText(item.linksChecked)}</time>
                    </p>
                  )}
                </details>
                {open && (
                  <MapCardNav
                    onPrevious={ends.previous ? () => step('previous') : null}
                    onNext={ends.next ? () => step('next') : null}
                  />
                )}
              </div>
            </details>
          </li>
  );
}
