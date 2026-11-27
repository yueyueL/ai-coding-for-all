/**
 * /explore's stage (2026-11-11): one frame, two panes that never change
 * size — the words on the left, the eighteen areas on the right — and one
 * selection that both answer.
 *
 *   - At rest the words are a cloud (six type steps, the largest toward the
 *     middle) under a filter that is also the key to their shapes; the
 *     areas are a compact map beside them. Pointing at a word keeps its
 *     neighbours bright, says what it is in a two-line peek, and lights its
 *     areas; pointing at an area quiets the words it does not hold.
 *   - Choosing a word (or an area, which is the word `topic:<area>`) moves
 *     it to the middle of the words pane, with its connections in labelled
 *     lanes around it, and turns the right pane into its card: where it
 *     sits (the map drawn small), what it is, its guide, its facts. Its
 *     longer sections follow under the stage, in "More about …".
 *   - The address is the state: ?node=<id> names the selection (#<area> is
 *     still accepted and becomes it), Back and Forward walk it, Escape
 *     steps back one, and every word is a real link without scripting.
 *
 * The page's head (title, one line, Find a word) is drawn here too, so the
 * find box can open a word in place. Find a word is a combobox: a grouped
 * list under the box, the cloud left where it is.
 */
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import useIsBrowser from '@docusaurus/useIsBrowser';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {MapPlate, MAP_COST_TEXT} from '@site/src/components/MapTile';
import {CostTag, areaLabel, plural, type ExploreLinks} from '@site/src/components/Explore';
import {AreaIcon} from '@site/src/components/Explore/icons';
import PageHeader from '@site/src/components/PageHeader';
import Icon from '@site/src/components/Icon';
import {BeginKey, Dossier, MapThumb, StageMap, fieldCss, fieldStyles, nearOf, type FieldArea, type FieldBegin, type FieldConnection, type FieldGeometry, type FieldZone} from '@site/src/components/ExploreField';
import {discoverySearchText, indexDiscoveries, searchDiscoveries} from '@site/src/lib/discoverySearch';
import languageLabels from '@site/src/data/languageLabels.json';
import {recordedDateText} from '@site/plugins/lib/day-words';
// A node's panel (typed connections, maker, official link, full-page
// destination) is a small chunk loaded when the node opens
// (plugins/explore-details.js); the route ships only this index.
import detailLoaders from '@generated/explore-details/default/explore-detail-loaders.js';
import {exploreDetailBucket} from '@site/plugins/lib/explore-detail-buckets';
// Where a word sits on the field map: where a record or an editor places it,
// shipped by the build in the index, or, for a word the build did not place,
// the "Part of" area its own panel names (the same module the build uses).
import {placedAreas, placedWays, wordPlaces} from '@site/plugins/explore-views/_words';
import {LANE_CAPTIONS, RELATION_CAPTIONS} from '@site/plugins/lib/explore-relations';
import {lensOrder} from './lens';
import styles from './styles.module.css';

export interface DiscoveryNode {
  id: string;
  label: string;
  /** The item's own name, when the cloud word renames it (a course the cloud calls "Kaggle"). */
  title?: string;
  kind: string;
  /** Empty where the projection had only a placeholder for it. */
  description: string;
  wordWeight?: number;
  format?: string;
  level?: string;
  languageCodes?: string[];
  href?: string;
  cost?: string | null;
  logo?: string | null;
  aliases?: string[];
  /** The reviewed organizations that make it, for the find box. */
  makers?: string[];
  /** One of the cloud's own words. */
  inCloud?: boolean;
  /** A cloud word's neighbours in the cloud: the words the word file relates
   * to it, either way round (plugins/lib/explore-discovery-input.js). */
  near?: string[];
  /** Only when it needs saying: closing, check, deadline or retired. */
  lifecycle?: 'open' | 'closing' | 'check' | 'cohort' | 'deadline' | 'retired';
  wordKind: 'tool' | 'idea' | 'goal' | 'organization';
  /** Where the word sits on the field map, by way (plugins/explore-views/
   * _words.js): only the ways that hold an area. */
  areas?: Partial<Places>;
}

/** Where a word sits, by way: "part of", "in the guide to", "also in",
 * "related to"; an area in one only. */
export interface Places {
  part: string[];
  guide: string[];
  also: string[];
  related: string[];
}

export interface DiscoveryGroup {
  type: string;
  title: string;
  items: string[];
  total?: number;
  fill?: boolean;
  notes?: Record<string, string>;
}

export interface DiscoveryDetail {
  what: string;
  /** `site`: not a reviewed maker, only the kind of maker and where it publishes. */
  maker?: {id?: string; name: string; type?: string | null; site?: boolean};
  official?: string;
  /** How the official link reads: a host, or host/account on a code host (github.com/meta-llama). */
  officialLabel?: string;
  costNote?: string;
  /** An opportunity's own "who can apply": the maps' few words for its
   * groups and countries (eligibilityWords). */
  who?: string;
  /** The record's own words on who may apply, in full (its access region,
   * else its eligibility fact). */
  whoRecord?: string;
  /** A Featured row (a row with a landmark and a recommendedFor line): its
   * reason, quoted from the record (convention 9), the day it was last
   * judged, and a tool's own region in the record's words. */
  pick?: {recommendedFor: string; reviewed?: string; where?: string};
  /** A word's first activity: a word (`id`), or an area's heading activity,
   * a section of a page, with its own link and title (`href`, `title`). */
  first?: {id?: string; href?: string; title?: string; time?: string | null; device?: string | null; from?: string};
  groups: DiscoveryGroup[];
  page: {href: string; label: string; external?: boolean};
  ring: string[];
}

export interface DiscoveryData {
  version: number;
  featured: string[];
  nodes: Record<string, DiscoveryNode>;
  starters: Record<'tool' | 'idea' | 'goal', string[]>;
  more: string[];
  organizations: string[];
  buckets: number;
}

/** The eighteen areas, for the stage's right pane (from the outline view). */
export interface StageField {
  zones: FieldZone[];
  areas: Record<string, FieldArea>;
  connections: FieldConnection[];
  geometry: FieldGeometry;
  begin: FieldBegin | null;
  links: ExploreLinks;
  areaCount: number;
}

const KIND_LABELS: Record<string, string> = {
  topic: 'Area of the field', category: 'A closer look', pillar: 'Across the site',
  concept: 'Concept', tool: 'Tool', resource: 'Learning resource', opportunity: 'Opportunity',
  tutorial: 'Hands-on tutorial', guide: 'Our guide', person: 'Person', organization: 'Organization',
};
/** What a word is shown as (its colour, its shape and its legend entry). */
const KIND_NAMES: Record<string, {one: string; many: string}> = {
  tool: {one: 'Tool', many: 'Tools'}, idea: {one: 'Idea', many: 'Ideas'}, goal: {one: 'Thing to do', many: 'Things to do'},
  organization: {one: 'Organization', many: 'Organizations'}, person: {one: 'Person', many: 'People'}, list: {one: 'List', many: 'Lists'},
};
/** The legend is the filter: All, then each kind with its own mark. */
const FILTERS = [
  {key: 'all', label: 'All'},
  {key: 'tool', label: 'Tools'},
  {key: 'idea', label: 'Ideas'},
  {key: 'goal', label: 'Things to do'},
  {key: 'organization', label: 'Organizations'},
] as const;
type Filter = typeof FILTERS[number]['key'];

/** A chosen word's connections, grouped by what they are (2026-11-11). */
const LANES = [
  {key: 'tool', label: 'Tools', kinds: ['tool']},
  {key: 'idea', label: 'Ideas', kinds: ['concept', 'topic']},
  {key: 'organization', label: 'Organizations', kinds: ['organization']},
  {key: 'learning', label: 'Learning', kinds: ['resource']},
  {key: 'opportunity', label: 'Opportunities', kinds: ['opportunity']},
  {key: 'site', label: 'On this site', kinds: ['guide', 'tutorial', 'category', 'pillar']},
  {key: 'person', label: 'People', kinds: ['person']},
] as const;
/** How each kind of connection relates to the chosen word, in a few words:
 * the build's own table, which refuses a group type without one. */
const RELATION: Record<string, string> = RELATION_CAPTIONS;
const LANE_RELATION: Record<string, string> = LANE_CAPTIONS;
/** The opening words a phone shows before "More words": the first in the
 * word file's order, which the lens keeps together in its middle rows. */
const PHONE_WORDS = 16;
/** Words a lane shows before its "+N". */
const LANE_SHOWN = 5;
/** Rows each kind shows in Find a word's list. */
const FIND_ROWS = 5;
/** Groups whose items are things to read or apply for, shown with their facts. */
const MATERIAL_GROUPS = new Set(['courses', 'docs', 'research', 'learn', 'learn-more', 'start', 'ways-in', 'related-offers', 'try-it']);
const LEVEL_WORDS: Record<string, string> = {newcomer: 'Newcomer', intermediate: 'Intermediate', advanced: 'Advanced', varies: 'Mixed levels'};
const LIFECYCLE_WORDS: Record<string, string> = {closing: 'Closing soon', check: 'Check dates', deadline: 'Has a deadline', retired: 'Retired'};
// Older builds carried these as a grouping's description; a list never shows one.
const PLACEHOLDER = /^(Products and resources grouped under .+ in the Hub|Explore .+ by purpose, then open an entry or follow a related idea|Read .+ on the Hub|Explore .+ (for this purpose|across related shelves))\.$/;

const unique = (ids: Array<string | undefined>) => [...new Set(ids.filter((id): id is string => Boolean(id)))];
const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
};
/** An item's name in the panel's lists and trail: its own, where the cloud word renames it. */
const nameOf = (node: DiscoveryNode) => node.title ?? node.label;
const squash = (text: string) => text.replace(/\s+/g, ' ').trim();
const levelWord = (level: string) => (Object.hasOwn(LEVEL_WORDS, level) ? LEVEL_WORDS[level]! : `${level[0]!.toUpperCase()}${level.slice(1)}`);
const laneOf = (kind: string) => LANES.find((lane) => (lane.kinds as readonly string[]).includes(kind))?.key ?? 'site';
const focusLost = () => !document.activeElement || document.activeElement === document.body;
const editable = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
const phone = () => window.matchMedia('(max-width: 759.98px)').matches;
/** "A", "A and B", "A, B and C", as the areas are named on the map. */
const areaNames = (keys: string[]) => (keys.length < 2 ? keys.map(areaLabel).join('') : `${keys.slice(0, -1).map(areaLabel).join(', ')} and ${areaLabel(keys[keys.length - 1]!)}`);
/** Where a word sits, in one line, or null for a word placed nowhere. */
const placeLine = (id: string, places: Places): string | null => {
  const ways = placedWays(places);
  if (!ways.length) return null;
  if (id === `topic:${places.part[0]}`) return `the ${areaLabel(places.part[0]!)} area`;
  return ways.map((way) => `${way.words} ${areaNames(way.keys)}`).join('; ');
};
/** The area a `topic:` id names, or null. */
const areaOf = (id: string | null | undefined): string | null => (id && id.startsWith('topic:') ? id.slice(6) : null);
/** How much shorter a phone's summary is once its sentence folds to two
 * lines (the stylesheet's `data-summary-folded`): 0 where the sentence is
 * two lines or fewer, already folded, or not shown. */
const foldOf = (head: HTMLElement): number => {
  const line = head.querySelector<HTMLElement>('[data-summary-line], [data-dossier-meaning]');
  if (!line) return 0;
  const two = 2 * (parseFloat(getComputedStyle(line).lineHeight) || 0);
  return two > 0 ? Math.max(0, line.getBoundingClientRect().height - two) : 0;
};
/**
 * Brings the stage's top under the navbar when a pick needs it: always on a
 * phone (the answer starts there), and beside the words only when the
 * stage's top is off screen (it never moves, so it usually is not).
 */
const bringUnderNavbar = (target: HTMLElement | null) => {
  if (!target) return;
  const navbar = document.querySelector('.navbar')?.getBoundingClientRect().bottom ?? 0;
  const top = target.getBoundingClientRect().top;
  if (!phone() && top >= navbar && top <= window.innerHeight * 0.5) return;
  window.scrollTo({top: Math.max(0, window.scrollY + top - navbar - (phone() ? 0 : 16)), behavior: 'instant'});
};
/**
 * Where a page that names a word opens: one place, whatever brought the
 * reader. Beside the words (760px and up) the page's top with its whole head
 * when the stage starts in the screen's top 40%; else, and on a phone, the
 * stage's top just under the navbar.
 */
const arriveAt = (target: HTMLElement | null) => {
  if (!target) return;
  const navbar = document.querySelector('.navbar')?.getBoundingClientRect().height ?? 0;
  const top = target.getBoundingClientRect().top + window.scrollY;
  const whole = !phone() && top - navbar <= window.innerHeight * 0.4;
  window.scrollTo({top: whole ? 0 : Math.max(0, top - navbar), behavior: 'instant'});
};

function Arrow({back = false}: {back?: boolean}): ReactNode {
  return back ? <span className={styles.backArrow}><Icon name="arrow-right" size={16} /></span> : <Icon name="arrow-right" size={16} />;
}

/** The next word from `from` in an arrow's direction, by where the words
 * sit on screen: along the row for Left and Right (wrapping to the next or
 * previous one), the nearest in the row below or above for Down and Up. */
function wordInDirection(words: HTMLElement[], from: HTMLElement, key: string): HTMLElement | null {
  const at = words.indexOf(from);
  if (key === 'Home') return words[0] ?? null;
  if (key === 'End') return words[words.length - 1] ?? null;
  if (key === 'ArrowRight') return words[at + 1] ?? null;
  if (key === 'ArrowLeft') return at > 0 ? words[at - 1]! : null;
  const box = from.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const down = key === 'ArrowDown';
  let nearest: HTMLElement | null = null;
  let score = Infinity;
  for (const word of words) {
    if (word === from) continue;
    const other = word.getBoundingClientRect();
    const beyond = down ? other.top >= box.bottom - 2 : other.bottom <= box.top + 2;
    if (!beyond) continue;
    const dy = down ? other.top - box.bottom : box.top - other.bottom;
    const dx = Math.abs(other.left + other.width / 2 - cx);
    const value = dy * 3 + dx;
    if (value < score) {
      score = value;
      nearest = word;
    }
  }
  return nearest;
}

/**
 * The cloud's six type steps for a set of opening words (review 2026-11-12:
 * the word file's three prominences drew four sizes, and most words bold).
 * The word file stays the only source of emphasis: an anchor (5) takes the
 * top step and a prominent word (4) the next; the rest, in the order of
 * their prominence and then of the word file (its order of importance), are
 * dealt evenly over the four steps below.
 */
function typeSteps(nodes: DiscoveryNode[]): Map<string, number> {
  const steps = new Map<string, number>();
  const rest: DiscoveryNode[] = [];
  for (const node of nodes) {
    const weight = node.wordWeight ?? 2;
    if (weight >= 5) steps.set(node.id, 6);
    else if (weight === 4) steps.set(node.id, 5);
    else rest.push(node);
  }
  const ranked = rest.map((node, at) => ({node, at})).sort((a, b) => (b.node.wordWeight ?? 2) - (a.node.wordWeight ?? 2) || a.at - b.at);
  const per = Math.max(1, Math.ceil(ranked.length / 4));
  ranked.forEach(({node}, at) => steps.set(node.id, 4 - Math.min(3, Math.floor(at / per))));
  return steps;
}

/** The marks a view draws that the filter row does not name (a person's
 * ring, a list's bars), named once under what draws them. */
const FILTER_KINDS = new Set(['tool', 'idea', 'goal', 'organization']);
function MarkKey({kinds}: {kinds: string[]}): ReactNode {
  const extra = [...new Set(kinds)].filter((kind) => !FILTER_KINDS.has(kind) && KIND_NAMES[kind]);
  if (!extra.length) return null;
  return <p className={styles.markKey} data-discovery-key="">{extra.map((kind) => <span key={kind} className={styles.markKeyItem}><span className={styles.tabMark} data-word-kind={kind} aria-hidden="true" />{KIND_NAMES[kind]!.many}</span>)}</p>;
}

type BucketState = 'loading' | 'loaded' | 'failed';
interface Lane {key: string; label: string; items: Array<{id: string; rel: string}>; caption: string}

export default function ExploreDiscovery({data, field, title, lead}: {data: DiscoveryData; field: StageField; title: string; lead: string}): ReactNode {
  useBrokenLinks().collectAnchor('discovery');
  useBrokenLinks().collectAnchor('discovery-detail');
  useBrokenLinks().collectAnchor('discovery-words-heading');
  useBrokenLinks().collectAnchor('field-guides');
  const history = useHistory();
  const baseUrl = useBaseUrl('/');
  const withBase = (href: string) => (href.startsWith('/') ? `${baseUrl}${href.slice(1)}` : href);
  const location = useLocation<{discoveryTrail?: string[]; discoveryCanGoBack?: boolean}>();
  // Ready from the first render when the page is opened in the browser (a
  // homepage word): only a server-rendered page's hydration starts without
  // its address's word.
  const isBrowser = useIsBrowser();
  const [ready, setReady] = useState(isBrowser);
  const [filter, setFilter] = useState<Filter>('all');
  const [expandedContexts, setExpandedContexts] = useState<Record<string, boolean>>({});
  const [details, setDetails] = useState<Record<string, DiscoveryDetail>>({});
  const [buckets, setBuckets] = useState<Record<number, BucketState>>({});
  const [attempt, setAttempt] = useState(0);
  // The right pane while something is chosen: its card, or the map with the
  // choice lit (the card's thumbnail opens it; a new choice closes it).
  const [paneMap, setPaneMap] = useState(false);
  const centreRef = useRef<HTMLAnchorElement>(null);
  const cloudHeading = useRef<HTMLHeadingElement>(null);
  const cloudWords = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const statusLine = useRef<HTMLParagraphElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const findInput = useRef<HTMLInputElement>(null);
  const moved = useRef(false);
  const lastPanel = useRef<string | null>(null);
  const requestedBuckets = useRef(new Set<number>());
  useEffect(() => setReady(true), []);
  const requested = ready ? new URLSearchParams(location.search).get('node') : null;
  const requestedNode = requested && Object.hasOwn(data.nodes, requested) ? data.nodes[requested] : undefined;
  const topics = field.geometry.order;
  const stageRef = useRef<HTMLElement>(null);
  const arrived = useRef(false);
  const arrival = useRef(false);

  const load = useCallback((id: string) => {
    const bucket = exploreDetailBucket(id);
    if (requestedBuckets.current.has(bucket)) return;
    requestedBuckets.current.add(bucket);
    setBuckets((previous) => ({...previous, [bucket]: 'loading'}));
    detailLoaders[bucket]!().then((module: {default: Record<string, DiscoveryDetail>}) => {
      setDetails((previous) => ({...previous, ...module.default}));
      setBuckets((previous) => ({...previous, [bucket]: 'loaded'}));
    }, () => {
      requestedBuckets.current.delete(bucket);
      setBuckets((previous) => ({...previous, [bucket]: 'failed'}));
    });
  }, []);
  useEffect(() => {
    if (requestedNode) load(requestedNode.id);
  }, [requestedNode?.id, attempt, load]);
  const detail = requestedNode ? details[requestedNode.id] : undefined;
  // The word's lanes and card open once its details have arrived; until
  // then it alone sits in the middle and the card says it is opening. An
  // area's card is the map's own dossier, there from the start.
  const active = requestedNode && detail ? requestedNode : undefined;
  const selected = requestedNode;
  const chosenArea = areaOf(selected?.id);
  const pendingState = requestedNode && !detail ? buckets[exploreDetailBucket(requestedNode.id)] ?? 'loading' : null;
  const onMap = useMemo(() => (active && detail ? wordPlaces(active.id, active, detail) : null), [active, detail]);
  const litAreas = chosenArea ? [] : onMap ? placedAreas(onMap) : [];
  const [fullCard, setFullCard] = useState<string | null>(null);
  // The word under the pointer or the keyboard focus.
  const [peek, setPeek] = useState<{id: string; rel?: string} | null>(null);
  const expansionKey = selected?.id ?? `opening:${filter}`;
  const expanded = Boolean(expandedContexts[expansionKey]);
  const trail = (location.state?.discoveryTrail ?? (requestedNode ? [requestedNode.id] : [])).filter((id) => Object.hasOwn(data.nodes, id));
  const canGoBack = Boolean(ready && location.state?.discoveryCanGoBack);

  const visit = (id: string | null, event?: MouseEvent<HTMLAnchorElement>, trailOverride?: string[]) => {
    if (!ready || (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0))) return;
    event?.preventDefault();
    if (id === requested) {
      if (id) {
        moved.current = true;
        setPaneMap(false);
        centreRef.current?.focus({preventScroll: true});
      }
      return;
    }
    if (id) load(id);
    const params = new URLSearchParams(location.search);
    if (id) params.set('node', id);
    else params.delete('node');
    if (!id) setExpandedContexts({});
    moved.current = true;
    // toString, not size: URLSearchParams.size is missing before Chrome 113
    // and iOS 17, where every word would quietly open nothing.
    const search = params.toString();
    const go = () => {
      setPaneMap(false);
      history.push({
        pathname: location.pathname,
        search: search ? `?${search}` : '',
        hash: '',
        state: {discoveryTrail: id ? trailOverride ?? [...trail, id].slice(-8) : [], discoveryCanGoBack: true},
      });
    };
    // The chosen word travels to the middle of the words pane (a View
    // Transition); under reduced motion, on a phone or in a browser
    // without them, the stage simply redraws.
    const word = event?.currentTarget instanceof HTMLElement && event.currentTarget.matches('[data-discovery-node]') ? event.currentTarget : null;
    type Transition = {ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void>};
    const doc = document as Document & {startViewTransition?: (update: () => Promise<void>) => Transition};
    if (word && id && typeof doc.startViewTransition === 'function' && !phone() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // One element may carry the name at a time: the word in the middle
      // now steps aside for the one pressed.
      const centre = document.querySelector<HTMLElement>('[data-discovery-center]');
      if (centre && centre !== word) centre.style.setProperty('view-transition-name', 'none');
      word.style.setProperty('view-transition-name', 'discovery-chosen');
      // The new picture is taken once the word stands in the middle (React
      // renders the push on its own schedule; animation frames do not run
      // while the browser holds the old picture, so this polls by timer).
      const transition = doc.startViewTransition(() => new Promise<void>((resolve) => {
        word.style.removeProperty('view-transition-name');
        go();
        let tries = 0;
        const settled = () => {
          const centre = document.querySelector<HTMLElement>('[data-discovery-center]');
          if ((centre && centre.dataset.discoveryNode === id) || ++tries > 20) resolve();
          else window.setTimeout(settled, 10);
        };
        window.setTimeout(settled, 0);
      }));
      // A transition the browser skips (a hidden tab, another one running)
      // still updates the page; its promises say so and need no handling.
      for (const step of [transition.ready, transition.finished, transition.updateCallbackDone]) step.catch(() => undefined);
    } else go();
  };
  const back = () => {
    if (!requested) return;
    moved.current = true;
    // A search under way is put away with the selection it was searching from.
    setQuery('');
    setFindOpen(false);
    if (canGoBack) history.goBack();
    else visit(null);
  };

  // Arrival. An address that names a word lands in one place; an address
  // that names an area (#<area>, the map's own links and the guides')
  // becomes that area's word, chosen.
  useEffect(() => {
    if (!ready || arrived.current) return;
    arrived.current = true;
    const hash = decodeURIComponent(location.hash.slice(1));
    if (!requested && topics.includes(hash) && data.nodes[`topic:${hash}`]) {
      arrival.current = true;
      moved.current = true;
      history.replace({pathname: location.pathname, search: `?node=${encodeURIComponent(`topic:${hash}`)}`, hash: '', state: {discoveryTrail: [`topic:${hash}`], discoveryCanGoBack: false}});
      return;
    }
    if (!requested || (location.hash && location.hash !== '#discovery')) return;
    arrival.current = true;
    const target = stageRef.current;
    arriveAt(target);
    requestAnimationFrame(() => arriveAt(target));
    if (location.hash === '#discovery') moved.current = true;
  }, [ready]);
  // A jump to an area the router does not see (the address bar, a plain
  // in-page link such as a door's area or a dossier without scripting).
  useEffect(() => {
    const onHash = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (topics.includes(hash) && data.nodes[`topic:${hash}`]) visit(`topic:${hash}`);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  });
  // A link from elsewhere on the page that opens a word here arrives with
  // #discovery: it lands as a link from another page does.
  useEffect(() => {
    if (!ready || arrival.current || location.hash !== '#discovery' || !new URLSearchParams(location.search).get('node')) return;
    arrival.current = true;
    moved.current = true;
    arriveAt(stageRef.current);
  }, [location.key]);

  // Focus follows a pick made here: the word in the middle (its card's
  // sentence describes it), or, back at the start, the words' heading. A
  // choice that arrives any other way (Back, Forward, a link) takes focus
  // only when focus went with what it replaced, and leaves the page where
  // it is. The card scrolls back to its top for each new choice.
  useEffect(() => {
    const target = stageRef.current;
    if (cardRef.current) cardRef.current.scrollTop = 0;
    const settled = !requestedNode || active || chosenArea;
    if (moved.current && settled) {
      (requestedNode ? centreRef.current : cloudHeading.current)?.focus({preventScroll: true});
      const place = arrival.current ? arriveAt : bringUnderNavbar;
      place(target);
      // A move made with history renders inside popstate, and the browser
      // then restores that entry's old scroll position: say it again.
      requestAnimationFrame(() => place(target));
      moved.current = false;
    } else if (settled && focusLost() && (requestedNode || lastPanel.current)) {
      (requestedNode ? centreRef.current : cloudHeading.current)?.focus({preventScroll: true});
    }
    if (settled) arrival.current = false;
    if (settled) lastPanel.current = requestedNode?.id ?? null;
  }, [active?.id, requestedNode?.id, chosenArea]);
  useLayoutEffect(() => {
    if (!pendingState || chosenArea) return;
    if (pendingState === 'failed') arrival.current = false;
    if (pendingState === 'failed' && focusLost()) retryButton.current?.focus({preventScroll: true});
  }, [pendingState, requestedNode?.id]);

  // Escape steps back one selection; '/' goes to Find a word.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === '/' && !editable(event.target)) {
        event.preventDefault();
        findInput.current?.focus();
      } else if (event.key === 'Escape' && requested && !editable(event.target) && !(event.target instanceof Element && event.target.closest('[role="dialog"]'))) {
        event.preventDefault();
        back();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // The cloud's own words keep the kind the word file gives them. Elsewhere a
  // person and a list are shown as what they are, not as ideas.
  const cloudIds = useMemo(() => new Set([...data.featured, ...data.starters.tool, ...data.starters.idea, ...data.starters.goal, ...data.more]), [data]);
  const shownKind = (node: DiscoveryNode): string => (node.wordKind !== 'idea' || node.inCloud || cloudIds.has(node.id) ? node.wordKind
    : node.kind === 'person' ? 'person' : node.kind === 'category' || node.kind === 'pillar' ? 'list' : 'idea');
  const index = useMemo(() => indexDiscoveries(Object.values(data.nodes)), [data]);
  // A cloud word sits in the lane, and Find a word's group, of what the
  // cloud shows it as (the word file calls GitHub and Google Colab tools):
  // its mark and its group agree.
  const laneFor = (node: DiscoveryNode): string => {
    const shownAs = cloudIds.has(node.id) ? node.wordKind : null;
    return shownAs === 'tool' || shownAs === 'organization' ? shownAs : laneOf(node.kind);
  };

  // The words of a filter: its opening words, set as a lens (the first in
  // the word file's order in the middle), then, on request, the next layer.
  const opening = useMemo(() => {
    const ids = filter === 'all' ? data.featured : filter === 'organization' ? data.organizations : data.starters[filter];
    return ids.filter((id) => data.nodes[id]);
  }, [data, filter]);
  const extraWords = useMemo(() => {
    if (filter === 'organization') return [];
    const shown = new Set(opening);
    const more = data.more.filter((id) => filter === 'all' || data.nodes[id]?.wordKind === filter);
    return unique([...(filter === 'all' ? [...data.starters.tool, ...data.starters.idea, ...data.starters.goal] : []), ...more]).filter((id) => !shown.has(id) && data.nodes[id]);
  }, [data, filter, opening]);
  const cloud = useMemo(() => lensOrder(opening).map((id) => data.nodes[id]!), [opening, data]);
  const steps = useMemo(() => typeSteps(opening.map((id) => data.nodes[id]!)), [opening, data]);
  const extra = expanded ? extraWords.map((id) => data.nodes[id]!) : [];

  // The chosen word's connections, in lanes by what they are, each item
  // with how it relates; "Do this first" leads, then the card's own groups
  // in its order, then what it borrows (its maker's other work, fills).
  // An area's heading activity is no word of the cloud's: it stands in the
  // "On this site" lane as a plain link to its section.
  const firstActivity = useMemo((): DiscoveryNode | null => (detail?.first && !detail.first.id && detail.first.href
    ? {id: `first:${detail.first.href}`, label: detail.first.title ?? detail.first.href, kind: 'tutorial', description: '', href: detail.first.href, wordKind: 'goal'}
    : null), [detail]);
  const nodeAt = (id: string): DiscoveryNode | undefined => (id === firstActivity?.id ? firstActivity : data.nodes[id]);
  const lanes = useMemo((): Lane[] => {
    if (!detail || !active) return [];
    const seen = new Set<string>([active.id]);
    const byLane = new Map<string, Array<{id: string; rel: string}>>();
    const add = (id: string, rel: string) => {
      const node = nodeAt(id);
      if (!node || seen.has(id)) return;
      seen.add(id);
      const lane = laneFor(node);
      byLane.set(lane, [...(byLane.get(lane) ?? []), {id, rel}]);
    };
    if (detail.first?.id) add(detail.first.id, 'first');
    else if (firstActivity) add(firstActivity.id, 'first');
    const own = detail.groups.filter((group) => group.type !== 'from-maker' && !group.fill);
    const borrowed = detail.groups.filter((group) => group.type === 'from-maker' || group.fill);
    for (const group of [...own, ...borrowed]) for (const id of group.items) add(id, group.type);
    return LANES.flatMap((lane) => {
      const items = byLane.get(lane.key) ?? [];
      if (!items.length) return [];
      // Two relations named; more are counted, never dropped unsaid.
      const relations = unique(items.map((item) => LANE_RELATION[item.rel] ?? RELATION[item.rel]));
      const caption = [...relations.slice(0, 2), ...(relations.length > 2 ? [`+${relations.length - 2}`] : [])].join(' · ');
      return [{key: lane.key, label: lane.label, items, caption}];
    });
  }, [detail, active, data, cloudIds, firstActivity]);

  // Pointing at a word keeps its neighbours bright: the words the word file
  // relates to it and the words placed in an area it sits in.
  const peeked = peek && Object.hasOwn(data.nodes, peek.id) ? data.nodes[peek.id] : undefined;
  const neighbours = useMemo(() => {
    if (!peeked) return null;
    const own = new Set(peeked.areas ? placedAreas(peeked.areas) : []);
    const set = new Set<string>([peeked.id, ...(peeked.near ?? [])]);
    for (const id of cloudIds) {
      const node = data.nodes[id];
      if (node?.areas && placedAreas(node.areas).some((key) => own.has(key))) set.add(id);
      if (node?.near?.includes(peeked.id)) set.add(id);
    }
    return set;
  }, [peeked, cloudIds, data]);
  const peekAt = (node: DiscoveryNode, rel?: string) => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (ready) load(node.id);
      if (event.pointerType !== 'touch') setPeek({id: node.id, rel});
    },
    onFocus: () => {
      if (ready) load(node.id);
      setPeek({id: node.id, rel});
    },
  });
  // One tab stop in the words: the word last reached, else the one in the
  // middle (the chosen word, or the cloud's first in the word file's order).
  const [rover, setRover] = useState<string | null>(null);
  const roverId = selected ? (rover && (rover === selected.id || lanes.some((lane) => lane.items.some((item) => item.id === rover))) ? rover : selected.id)
    : rover && (opening.includes(rover) || (expanded && extraWords.includes(rover))) ? rover : opening[0] ?? null;
  // A reveal ("More words", a lane's "+N") from the keyboard carries focus
  // to the first word it brings into view, so reading goes on from there.
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    const id = focusNext.current;
    if (!id || !cloudWords.current) return;
    focusNext.current = null;
    const next = [...cloudWords.current.querySelectorAll<HTMLElement>('a[data-discovery-node]')].find((element) => element.dataset.discoveryNode === id && element.offsetParent !== null);
    if (!next) return;
    setRover(id);
    next.focus({preventScroll: true});
    next.scrollIntoView({block: 'nearest', behavior: 'instant'});
  });
  const onWordsKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const from = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-discovery-node]') : null;
    if (!from || !cloudWords.current) return;
    const words = [...cloudWords.current.querySelectorAll<HTMLElement>('a[data-discovery-node]')].filter((word) => word.offsetParent !== null);
    const next = wordInDirection(words, from, event.key);
    event.preventDefault();
    if (!next) return;
    setRover(next.dataset.discoveryNode ?? null);
    next.focus({preventScroll: true});
    next.scrollIntoView({block: 'nearest', behavior: 'instant'});
  };

  // The words pane keeps its size, so what does not fit waits below a
  // scroll: a cue at its foot says how much (review 2026-11-12: lanes and
  // "More words" were cut with nothing to say so). It counts lanes when a
  // word is open, words at rest; a press moves focus to the first of them.
  const [below, setBelow] = useState(0);
  const belowItems = () => {
    const pane = cloudWords.current;
    if (!pane || pane.scrollHeight <= pane.clientHeight + 4) return [];
    const edge = pane.getBoundingClientRect().bottom - 2;
    return [...pane.querySelectorAll<HTMLElement>(selected ? '[data-lane]' : 'a[data-discovery-node]')]
      .filter((element) => element.offsetParent !== null && element.getBoundingClientRect().bottom > edge);
  };
  useEffect(() => {
    const pane = cloudWords.current;
    if (!pane) return;
    const measure = () => setBelow(belowItems().length);
    measure();
    pane.addEventListener('scroll', measure, {passive: true});
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(pane);
    if (pane.firstElementChild) observer?.observe(pane.firstElementChild);
    return () => {
      pane.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [selected?.id, active?.id, expanded, filter, expandedContexts]);
  const showBelow = () => {
    const pane = cloudWords.current;
    const next = belowItems()[0];
    if (!pane || !next) return;
    const word = next.matches('a[data-discovery-node]') ? next : next.querySelector<HTMLElement>('a[data-discovery-node]');
    pane.scrollTo({top: pane.scrollTop + next.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12, behavior: 'instant'});
    if (word) {
      setRover(word.dataset.discoveryNode ?? null);
      word.focus({preventScroll: true});
    }
  };

  // Two words on show with one label also say their kind.
  const shown = selected ? [selected, ...lanes.flatMap((lane) => lane.items.map((item) => nodeAt(item.id)!))] : [...cloud, ...extra];
  const tags = new Map<string, string>();
  const byLabel = new Map<string, DiscoveryNode[]>();
  for (const node of shown) byLabel.set(node.label, [...(byLabel.get(node.label) ?? []), node]);
  const kindTag = (node: DiscoveryNode) => KIND_NAMES[shownKind(node)]?.one ?? shownKind(node);
  const whatTag = (node: DiscoveryNode) => KIND_LABELS[node.kind] ?? node.kind;
  for (const twins of byLabel.values()) {
    if (twins.length < 2) continue;
    for (const node of twins) {
      if (node.id === selected?.id) continue;
      const sameKind = twins.filter((other) => kindTag(other) === kindTag(node));
      if (sameKind.length === 1) tags.set(node.id, kindTag(node));
      else if (sameKind.filter((other) => whatTag(other) === whatTag(node)).length === 1) tags.set(node.id, whatTag(node));
    }
  }
  const selectHref = (node: DiscoveryNode) => ready
    ? `/explore?node=${encodeURIComponent(node.id)}`
    : node.href ?? `/explore?node=${encodeURIComponent(node.id)}`;
  const prefetch = (node: DiscoveryNode) => ({onPointerEnter: () => ready && load(node.id), onFocus: () => ready && load(node.id)});
  const relatedLink = (node: DiscoveryNode, className?: string) => <Link to={selectHref(node)} onClick={(event) => visit(node.id, event)} className={className} data-discovery-related={node.id} {...prefetch(node)}>{nameOf(node)}<Arrow /></Link>;
  const status = (node: DiscoveryNode): ReactNode => node.lifecycle && Object.hasOwn(LIFECYCLE_WORDS, node.lifecycle) ? <span className={styles.itemStatus} data-lifecycle={node.lifecycle}>{LIFECYCLE_WORDS[node.lifecycle]}</span> : null;

  const renderWord = (node: DiscoveryNode, options: {ring?: 0 | 1; rel?: string; extra?: boolean; tail?: boolean} = {}) => {
    const tag = tags.get(node.id);
    const {ring, rel} = options;
    // The type step (1–6): the opening words spread over all six by their
    // emphasis; a lane's words and "More words" take the small steps.
    const step = ring === 0 ? 6 : ring === 1 ? 2 : options.extra ? 1 : steps.get(node.id) ?? 3;
    const areas = node.areas && placedAreas(node.areas).length ? placedAreas(node.areas).join(' ') : undefined;
    const centre = ring === 0;
    // An area's heading activity opens its own section, not a word here.
    const activity = node.id === firstActivity?.id;
    return <Link
      key={node.id}
      ref={centre ? centreRef : undefined}
      to={activity ? node.href! : selectHref(node)}
      onClick={activity ? undefined : (event) => visit(node.id, event)}
      className={styles.word}
      data-discovery-node={node.id}
      {...(centre ? {'data-discovery-center': ''} : {})}
      data-ring={ring}
      data-kind={node.kind}
      data-word-kind={shownKind(node)}
      data-weight={ring === undefined && !options.extra ? node.wordWeight ?? 2 : undefined}
      data-step={step}
      data-tail={options.tail ? '' : undefined}
      data-near={neighbours?.has(node.id) ? '' : undefined}
      data-areas={areas}
      tabIndex={ready ? (node.id === roverId ? 0 : -1) : undefined}
      title={centre ? undefined : `${node.label} · ${KIND_LABELS[node.kind] ?? node.kind}`}
      aria-current={centre ? 'true' : undefined}
      aria-describedby={centre && chosenArea ? `${chosenArea}-meaning` : centre && active ? 'discovery-card-what' : undefined}
      onFocusCapture={() => setRover(node.id)}
      {...(activity ? {} : peekAt(node, rel))}><span>{ring === 1 ? nameOf(node) : node.label}</span>{tag ? <span className={styles.wordTag}> · {tag}</span> : null}</Link>;
  };

  // ---- The card's longer sections ("More about …", under the stage) --------
  const materials = (group: DiscoveryGroup): ReactNode => {
    const list = (values: string[]) => <ul className={styles.materials}>{values.map((id) => data.nodes[id]).filter((node): node is DiscoveryNode => Boolean(node)).map((node) => {
      const note = group.notes?.[node.id];
      const line = node.description && !PLACEHOLDER.test(node.description.trim()) && !(note && squash(note).startsWith(squash(node.description))) ? node.description : null;
      return <li key={node.id}>
        {relatedLink(node)}
        <div className={styles.materialFacts}>{node.format === 'course' ? <span>Course</span> : null}{node.level ? <span>{levelWord(node.level)}</span> : null}{node.cost ? <CostTag cost={node.cost} /> : null}{status(node)}{node.languageCodes?.length ? <span>Language: {node.languageCodes.map((code) => (languageLabels as Record<string, string>)[code] ?? code).join(', ')}</span> : null}</div>
        {line ? <p>{line}</p> : null}
        {/* A tool's own route says how to start; an offer, who can apply. */}
        {note ? <p><strong>{node.id.startsWith('access:') ? 'How to start:' : 'Who can apply:'}</strong> {note}</p> : null}
      </li>;
    })}</ul>;
    return <>{list(group.items.slice(0, 2))}{group.items.length > 2 ? <details className={styles.materialMore}><summary>Show {group.items.length - 2} more</summary>{list(group.items.slice(2))}</details> : null}</>;
  };
  const chips = (ids: string[]): ReactNode => <ul className={styles.cardWords}>{ids.map((id) => data.nodes[id]).filter((node): node is DiscoveryNode => Boolean(node) && node.id !== active?.id).map((node) => <li key={node.id}>{relatedLink(node)}{status(node)}</li>)}</ul>;
  const ownItems = detail && active ? new Set(detail.groups.filter((group) => !group.fill).flatMap((group) => group.items).filter((id) => id !== active.id && data.nodes[id])).size : 0;
  const fillNote = (group: DiscoveryGroup): string | null => {
    if (!group.fill || !active) return null;
    if (group.type === 'courses' || group.type === 'ideas') {
      const subject = /^(?:Learning for|Courses for|Ideas behind) (.+)$/.exec(group.title)?.[1];
      return subject ? `${active.label} has no ${group.type} of its own here; these are shared by several ${subject}.` : `Shared by several tools like ${active.label}.`;
    }
    if (group.type === 'from-maker') return `More from ${detail?.maker?.name ?? group.title.replace(/^From /, '')}.`;
    if ((group.type === 'same-group' || group.type === 'same-area') && ownItems < 3) return `${active.label} has few connections of its own, so these come from its ${group.type === 'same-area' ? 'area' : 'group'}.`;
    return null;
  };
  const rest = (group: DiscoveryGroup, shownCount: number): ReactNode => {
    if (!active || !detail || !group.total || group.total <= shownCount) return null;
    if (active.kind === 'organization' && !detail.page.external) return <p className={styles.groupTotal}><Link to={detail.page.href}>All {group.total} on {active.label}'s organization page <Arrow /></Link></p>;
    const makerNode = group.type === 'from-maker' && detail.maker?.id ? data.nodes[detail.maker.id] : undefined;
    const listPage = !detail.page.external && (group.type === 'in-group' || (group.type === 'same-list' && detail.page.href.includes('#')));
    return <p className={styles.groupTotal}>The first {shownCount} of {group.total}.{makerNode
      ? <> <Link to={selectHref(makerNode)} onClick={(event) => visit(makerNode.id, event)} data-discovery-rest={makerNode.id} {...prefetch(makerNode)}>More from {nameOf(makerNode)} <Arrow /></Link></>
      : listPage ? <> <Link to={detail.page.href} data-discovery-rest="">See all {group.total} <Arrow /></Link></> : null}</p>;
  };
  const section = (group: DiscoveryGroup): ReactNode => {
    if (group.type === 'made-by') return null;
    const items = group.items.filter((id) => data.nodes[id] && id !== active?.id);
    if (!items.length) return null;
    const note = fillNote(group);
    const later = group.type !== 'ways-in';
    return <section key={`${group.type}-${group.title}`} id={`discovery-more-${group.type}`} className={styles.cardSection} data-discovery-section={group.type} data-later={later ? '' : undefined}>
      <h3>{group.title}</h3>
      {note ? <p className={styles.sectionNote}>{note}</p> : null}
      {group.type === 'ways-in' ? <p className={styles.sectionNote}>{active?.kind === 'tool' ? `Each gives access to ${active.label} or part of it, with its own eligibility.` : 'Each has its own eligibility and benefits.'} Check what it includes before you apply.</p> : null}
      {MATERIAL_GROUPS.has(group.type) ? materials({...group, items}) : chips(items)}
      {rest(group, items.length)}
    </section>;
  };
  const maker = detail?.maker;
  const full = Boolean(active && fullCard === active.id);
  const sections = detail && active ? detail.groups.filter((group) => group.type !== 'made-by' && group.items.some((id) => data.nodes[id] && id !== active.id)) : [];
  const later = sections.filter((group) => group.type !== 'ways-in');
  const waysIn = sections.find((group) => group.type === 'ways-in');
  const waysInCount = waysIn ? waysIn.total ?? waysIn.items.filter((id) => data.nodes[id] && id !== active?.id).length : 0;
  // "On the map": each area chooses that area here.
  const areaLinks = (keys: string[]) => keys.map((key, at) => <span key={key} className={styles.mapArea}>
    <Link to={`/explore?node=${encodeURIComponent(`topic:${key}`)}`} onClick={(event) => visit(`topic:${key}`, event)} className={styles.factLink} data-discovery-area={key}><AreaIcon topic={key} size={16} />{areaLabel(key)}</Link>
    {at < keys.length - 1 ? <span aria-hidden="true">,</span> : null}
  </span>);
  const firstNode = detail?.first?.id && data.nodes[detail.first.id] ? data.nodes[detail.first.id] : undefined;

  // ---- Find a word -------------------------------------------------------------
  const [query, setQuery] = useState('');
  const [findOpen, setFindOpen] = useState(false);
  const [option, setOption] = useState(-1);
  const normalized = discoverySearchText(query);
  const matches = useMemo(() => (normalized ? searchDiscoveries(index, normalized) : []), [index, normalized]);
  const findGroups = useMemo(() => {
    const groups = new Map<string, DiscoveryNode[]>();
    for (const node of matches) {
      const lane = laneFor(node);
      const list = groups.get(lane) ?? [];
      if (list.length < FIND_ROWS) list.push(node);
      groups.set(lane, list);
    }
    // Groups in the order their first match ranks.
    return [...groups.entries()].map(([key, nodes]) => ({key, label: LANES.find((lane) => lane.key === key)?.label ?? key, nodes}));
  }, [matches]);
  const landscapeSearch = `/landscape?q=${encodeURIComponent(query.trim())}`;
  const findOptions = [...findGroups.flatMap((group) => group.nodes.map((node) => ({id: node.id, node}))), ...(normalized ? [{id: 'landscape', node: null}] : [])];
  useEffect(() => setOption(-1), [normalized]);
  const pickOption = (at: number) => {
    const chosen = findOptions[at];
    if (!chosen) return;
    setFindOpen(false);
    setQuery('');
    if (chosen.node) visit(chosen.node.id);
    // The router's paths carry the site's base (review 2026-11-12: a bare
    // /landscape opened the 404).
    else history.push(withBase(landscapeSearch));
  };
  const factOf = (node: DiscoveryNode): string => {
    if (node.lifecycle && Object.hasOwn(LIFECYCLE_WORDS, node.lifecycle)) return LIFECYCLE_WORDS[node.lifecycle]!;
    if (node.cost && Object.hasOwn(MAP_COST_TEXT, node.cost) && (node.kind === 'tool' || node.kind === 'opportunity')) return MAP_COST_TEXT[node.cost]!;
    if (node.kind === 'resource') return [node.format === 'course' ? 'Course' : null, node.level ? levelWord(node.level) : null].filter(Boolean).join(' · ') || KIND_LABELS.resource!;
    // A shelf and the one group inside it can share a name: say which.
    if (node.kind === 'category') return node.id.startsWith('shelf:') ? 'Shelf' : node.id.startsWith('route:') ? 'Part of a shelf' : 'Group of shelves';
    return KIND_LABELS[node.kind] ?? node.kind;
  };
  const find = (
    <div className={styles.find} data-needs-script="" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFindOpen(false);
    }}>
      <div className={styles.search}>
        <Icon name="search" size={18} className={styles.searchIcon} />
        <input
          ref={findInput}
          type="search"
          role="combobox"
          aria-label="Find a word"
          aria-autocomplete="list"
          aria-expanded={findOpen && Boolean(normalized)}
          aria-controls="discovery-results"
          aria-activedescendant={findOpen && option >= 0 ? `discovery-option-${option}` : undefined}
          aria-keyshortcuts="/"
          placeholder="Find a word"
          value={query}
          disabled={!ready}
          onFocus={() => setFindOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setFindOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              if (!findOptions.length) return;
              event.preventDefault();
              setFindOpen(true);
              setOption((at) => (event.key === 'ArrowDown' ? (at + 1) % findOptions.length : at <= 0 ? findOptions.length - 1 : at - 1));
            } else if (event.key === 'Enter' && normalized) {
              event.preventDefault();
              pickOption(option >= 0 ? option : 0);
            } else if (event.key === 'Escape') {
              event.preventDefault();
              if (findOpen && query) setFindOpen(false);
              else setQuery('');
            }
          }} />
        {query ? <button type="button" className={styles.clearSearch} aria-label="Clear discovery search" onClick={() => {
          setQuery('');
          findInput.current?.focus();
        }}><Icon name="close" size={16} /></button> : <kbd className={styles.searchKey} aria-hidden="true">/</kbd>}
      </div>
      {findOpen && normalized ? <div className={styles.results}><div id="discovery-results" role="listbox" aria-label={`Words that match ${query}`}>
        {findGroups.map((group) => <div key={group.key} role="group" aria-labelledby={`discovery-results-${group.key}`} className={styles.resultGroup}>
          <div id={`discovery-results-${group.key}`} role="presentation" className={styles.resultHead}>{group.label}</div>
          {group.nodes.map((node) => {
            const at = findOptions.findIndex((entry) => entry.id === node.id);
            return <div key={node.id} id={`discovery-option-${at}`} role="option" aria-selected={at === option} className={styles.result} data-discovery-result={node.id} onMouseDown={(event) => event.preventDefault()} onClick={() => pickOption(at)} onPointerMove={() => {
              // A move, not an enter: a list that opens under a resting
              // pointer must not take the arrow keys' place from it.
              if (option !== at) setOption(at);
              load(node.id);
            }}>
              {/* The site's logo plate (light in both themes, falling back to
                  the kind's mark when the file is missing). */}
              {node.logo ? <span className={styles.resultLogo}><MapPlate name={node.label} logo={node.logo} size={20} /></span> : <span className={styles.resultMark} data-word-kind={shownKind(node)} aria-hidden="true" />}
              <span className={styles.resultName}>{nameOf(node)}</span>
              <span className={styles.resultFact}>{factOf(node)}</span>
            </div>;
          })}
        </div>)}
        {!matches.length ? <p className={styles.resultNone}>No word matches “{query}”.</p> : null}
        <div id={`discovery-option-${findOptions.length - 1}`} role="option" aria-selected={option === findOptions.length - 1} className={`${styles.result} ${styles.resultAll}`} onMouseDown={(event) => event.preventDefault()} onClick={() => pickOption(findOptions.length - 1)} onPointerMove={() => option !== findOptions.length - 1 && setOption(findOptions.length - 1)}>
          {/* No count: the words found here (people, organizations, pages) are
              not the Landscape's rows, and its own search finds others. */}
          {/* A real link too, so a middle click or a copied address works;
              the row itself is the option the arrow keys reach. */}
          <Link to={landscapeSearch} tabIndex={-1} className={styles.resultName} data-discovery-landscape="" onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) event.stopPropagation();
            else event.preventDefault();
          }}>Search the Landscape for “{query.trim()}”</Link>
          <Arrow />
        </div>
      </div><MarkKey kinds={findGroups.flatMap((group) => group.nodes.filter((node) => !node.logo).map(shownKind))} /></div> : null}
      <span className={styles.screenReaderStatus} role="status">{findOpen && normalized ? `${matches.length} ${plural(matches.length, 'match', 'matches')}.` : ''}</span>
    </div>
  );

  // ---- The words pane ------------------------------------------------------------
  // The open word itself is described by its card beside the words: the
  // peek says nothing more about it (review 2026-11-12: it printed the same
  // sentence twice).
  const peekNode = peeked && peeked.id !== selected?.id ? peeked : undefined;
  const peekRel = peek?.rel ? RELATION[peek.rel] ?? null : null;
  const peekLine = peekNode && peekNode.description && !PLACEHOLDER.test(peekNode.description.trim()) ? peekNode.description : null;
  const peekPlaces = peekNode ? placeLine(peekNode.id, wordPlaces(peekNode.id, peekNode)) : null;

  const top = selected ? <div className={styles.paneTop}>
    <nav aria-label="Your discovery trail" className={styles.trail}>
      <button type="button" onClick={() => visit(null)} disabled={!ready} className={styles.trailHome}>All words</button>
      {trail.map((id, at) => <span key={`${id}-${at}`} className={styles.trailStep}><span aria-hidden="true">/</span><button type="button" aria-current={at === trail.length - 1 ? 'location' : undefined} onClick={() => visit(id, undefined, trail.slice(0, at + 1))}>{nameOf(data.nodes[id]!)}</button></span>)}
    </nav>
    <button type="button" className={styles.back} aria-label="Go back one discovery" aria-keyshortcuts="Escape" disabled={!ready} onClick={back}><Arrow back /> Back</button>
  </div> : <div className={styles.paneTop} data-needs-script="">
    <div className={styles.filters} role="tablist" aria-label="Kinds of word" data-discovery-legend="">
      {FILTERS.map((tab, at) => <button key={tab.key} id={`discovery-tab-${tab.key}`} type="button" role="tab" aria-selected={filter === tab.key} aria-controls="discovery-words" tabIndex={filter === tab.key ? 0 : -1} disabled={!ready} data-word-kind={tab.key === 'all' ? undefined : tab.key} onClick={() => setFilter(tab.key)} onKeyDown={(event) => {
        const next = event.key === 'ArrowRight' ? (at + 1) % FILTERS.length : event.key === 'ArrowLeft' ? (at + FILTERS.length - 1) % FILTERS.length : event.key === 'Home' ? 0 : event.key === 'End' ? FILTERS.length - 1 : null;
        if (next === null) return;
        event.preventDefault();
        setFilter(FILTERS[next]!.key);
        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
      }}>{tab.key === 'all' ? null : <span className={styles.tabMark} data-word-kind={tab.key} aria-hidden="true" />}{tab.label}</button>)}
    </div>
  </div>;
  // "More words": beside the filter, or under the words on a phone.
  const moreWords = !selected && (extraWords.length > 0 || opening.length > PHONE_WORDS) ? <div className={styles.moreSlot} data-phone-only={extraWords.length ? undefined : ''} data-needs-script=""><button type="button" className={styles.more} aria-expanded={expanded} aria-controls="discovery-words" disabled={!ready} onClick={(event) => {
    if (!expanded && event.detail === 0) focusNext.current = (phone() ? cloud.find((node) => opening.indexOf(node.id) >= PHONE_WORDS)?.id : null) ?? extraWords[0] ?? null;
    setExpandedContexts((previous) => ({...previous, [expansionKey]: !expanded}));
  }}>{expanded ? 'Fewer words' : 'More words'}<span aria-hidden="true">{expanded ? '−' : '+'}</span></button></div> : null;

  const words = <div id="discovery-words" ref={cloudWords} className={styles.cloud} key={selected ? `open-${selected.id}` : `rest-${filter}`} role={selected ? 'region' : 'tabpanel'} aria-labelledby={selected ? 'discovery-words-heading' : `discovery-tab-${filter}`} data-peeking={neighbours && !selected ? '' : undefined} data-open={selected ? '' : undefined} data-expanded={expanded ? '' : undefined} onKeyDown={onWordsKey} onPointerLeave={() => setPeek(null)} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPeek(null);
  }}>
    <div className={styles.cloudInner}>
      {selected ? <>
        <div className={styles.centre} data-discovery-ring="0">{renderWord(selected, {ring: 0})}</div>
        {active ? <div className={styles.lanes} data-discovery-ring="1" role="group" aria-label={`Connected to ${selected.label}`}>
          {lanes.map((lane) => {
            const key = `${selected.id}:${lane.key}`;
            const open = Boolean(expandedContexts[key]);
            const items = open ? lane.items : lane.items.slice(0, LANE_SHOWN);
            return <div key={lane.key} className={styles.lane} data-lane={lane.key} role="group" aria-labelledby={`discovery-lane-${lane.key}`}>
              <p className={styles.laneHead} id={`discovery-lane-${lane.key}`}><span className={styles.laneName}>{lane.label}</span><span className={styles.laneCaption}>{lane.caption}</span></p>
              <div className={styles.laneWords}>
                {items.map((item) => renderWord(nodeAt(item.id)!, {ring: 1, rel: item.rel}))}
                {lane.items.length > LANE_SHOWN ? <button type="button" className={styles.laneMore} aria-expanded={open} onClick={(event) => {
                  if (!open && event.detail === 0) focusNext.current = lane.items[LANE_SHOWN]?.id ?? null;
                  setExpandedContexts((previous) => ({...previous, [key]: !open}));
                }}>{open ? 'Fewer' : `+${lane.items.length - LANE_SHOWN}`}<span className={styles.screenReaderStatus}>{open ? ` ${lane.label.toLowerCase()}` : ` more ${lane.label.toLowerCase()}`}</span></button> : null}
              </div>
            </div>;
          })}
          {!lanes.length ? <p className={styles.laneNone}>{selected.label} has no connections of its own here yet.</p> : null}
          <MarkKey kinds={lanes.flatMap((lane) => lane.items.map((item) => shownKind(nodeAt(item.id)!)))} />
        </div> : null}
      </> : <>
        <div className={styles.words}>{cloud.map((node) => renderWord(node, {tail: opening.indexOf(node.id) >= PHONE_WORDS}))}</div>
        {extra.length ? <div className={styles.extraWords} role="group" aria-labelledby="discovery-more-words"><p id="discovery-more-words" className={styles.extraHead}>{extra.length} more words</p>{extra.map((node) => renderWord(node, {extra: true}))}</div> : null}
      </>}
    </div>
  </div>;
  const belowCue = below > 0 ? <button type="button" className={styles.below} onClick={showBelow} data-discovery-below={below}>
    {selected ? `${below} more ${plural(below, 'group', 'groups')} below` : `${below} more ${plural(below, 'word', 'words')} below`}
    <Icon name="arrow-down" size={16} />
  </button> : null;

  // Two lines, each cut at its end, never a third: the word, its kind and
  // where it sits; then its sentence.
  const peekBar = <p className={styles.peek} aria-hidden="true" data-discovery-peek={peekNode?.id ?? ''}>
    {peekNode ? <>
      <span className={styles.peekLine}>
        <span className={styles.peekName} data-word-kind={shownKind(peekNode)}>{nameOf(peekNode)}</span>
        <span className={styles.peekKind}>{peekRel ? `${peekRel} · ` : ''}{KIND_NAMES[shownKind(peekNode)]?.one ?? KIND_LABELS[peekNode.kind] ?? peekNode.kind}</span>
        <span className={styles.peekAreas}>{peekPlaces ? `· ${peekPlaces[0]!.toUpperCase()}${peekPlaces.slice(1)}` : '· Across the field'}</span>
      </span>
      {peekLine ? <span className={`${styles.peekLine} ${styles.peekText}`}>{peekLine}</span> : null}
    </> : <><span className={`${styles.peekLine} ${styles.peekHint}`} data-needs-script="">{selected
      ? `Connections of ${selected.label}, by kind. Choose one to move it to the middle; Escape steps back.`
      : 'Larger words are good places to start, not rankings. Point at a word to see what it is and where it sits.'}</span>
      {/* Pointing needs scripting; a page without it says what a word does. */}
      {selected ? null : <span className={`${styles.peekLine} ${styles.peekHint}`} data-noscript-only="">Larger words are good places to start, not rankings. Each word opens its own page.</span>}</>}
  </p>;

  // ---- The card (right pane) ------------------------------------------------------
  const pageLink = detail ? (detail.page.external
    ? <a href={detail.page.href} target="_blank" rel="noopener noreferrer" className={styles.primaryLink} data-discovery-page="">{detail.page.label}<span className={styles.screenReaderStatus}> (opens in a new tab)</span><Icon name="external" size={16} /></a>
    : <Link to={detail.page.href} className={styles.primaryLink} data-discovery-page="">{detail.page.label} <Arrow /></Link>) : null;
  // The card's head is drawn from the index the moment a word is chosen
  // (its name, its sentence, room for its guide), so the details arriving
  // never push what is on screen; the rest follows with them.
  const card = selected && !chosenArea ? <div key={selected.id} className={styles.detail}>
    <div className={styles.summaryHead} data-summary-head="">
      <span className={styles.eyebrow}>{KIND_LABELS[selected.kind] ?? selected.kind}</span>
      <div className={styles.detailTitle}>
        {selected.logo ? <MapPlate name={selected.label} logo={selected.logo} /> : <span className={styles.titleMark} data-word-kind={shownKind(selected)} aria-hidden="true" />}
        <h2 tabIndex={-1}>{selected.label}</h2>
        <button type="button" className={styles.summaryBack} aria-label="Go back one discovery" onClick={back}><Arrow back /></button>
      </div>
      <p className={styles.summaryLine} data-summary-line="">{detail?.what || selected.description}</p>
      {pageLink ?? <span className={styles.pagePending} aria-hidden="true" />}
    </div>
    {active && detail ? <div className={styles.summaryBody}>
      <section className={styles.cardSection} data-discovery-section="what">
        <h3>What it is</h3>
        <p className={styles.description} id="discovery-card-what">{detail.what || active.description}</p>
        <dl className={styles.facts}>
          {maker ? <><dt>{maker.site && !maker.type ? 'Published at' : 'Made by'}</dt><dd>{maker.id && data.nodes[maker.id] ? relatedLink(data.nodes[maker.id]!, styles.factLink) : <span>{maker.type ? `${maker.type[0]!.toUpperCase()}${maker.type.slice(1)} (${maker.name})` : maker.name}</span>}</dd></> : null}
          {active.kind === 'tool' || active.cost ? <><dt>Cost</dt><dd><CostTag cost={active.cost} /></dd></> : null}
          {/* Who may apply to an opportunity: the maps' few words, then the
              record's own words in full, never cut mid-clause. */}
          {detail.who || detail.whoRecord ? <><dt>{detail.who ? 'Who can apply' : 'Who and where'}</dt><dd className={styles.who} data-discovery-who="">
            {detail.who ? <span data-discovery-who-few="">{/^Who can apply is not recorded/.test(detail.who) ? 'Not recorded' : detail.who}</span> : null}
            {detail.whoRecord ? <span className={styles.whoRecord} data-discovery-who-record="">{detail.whoRecord}</span> : null}
          </dd></> : null}
          {detail.official ? <><dt>Official site</dt><dd><a href={detail.official} target="_blank" rel="noopener noreferrer" className={styles.factLink}>{detail.officialLabel ?? hostOf(detail.official)}<Icon name="external" size={16} /><span className={styles.screenReaderStatus}> (opens the official site in a new tab)</span></a></dd></> : null}
          {onMap && placedAreas(onMap).length > 0 ? <><dt>On the map</dt><dd className={styles.onMap} data-discovery-on-map="">
            {placedWays(onMap).map((way) => <span key={way.way} className={styles.mapWay}>
              <span className={styles.mapWayWord}>{`${way.words[0]!.toUpperCase()}${way.words.slice(1)}`}</span> {areaLinks(way.keys)}
            </span>)}
          </dd></> : null}
          {waysInCount > 0 ? <><dt>Ways in</dt><dd><a href="#discovery-more-ways-in" className={styles.factLink} data-discovery-ways-in="">{waysInCount}, each with its own eligibility<Icon name="arrow-down" size={16} /></a></dd></> : null}
        </dl>
        {detail.costNote ? <p className={styles.costNote}><strong>Access note:</strong> {detail.costNote}</p> : null}
        {/* A Featured entry says so, with its reason in its record's words
            (convention 9): who it suits, never "best". */}
        {detail.pick ? <div className={styles.pick} data-discovery-pick="">
          <p className={styles.pickKicker}>Featured <Link to="/docs/start-here/how-we-verify#larger-tiles-our-picks" className={styles.pickMethod}>How we choose</Link></p>
          <p className={styles.pickReason}><strong>Recommended for:</strong> {detail.pick.recommendedFor}</p>
          {detail.pick.reviewed ? <p className={styles.pickLine} data-discovery-pick-reviewed="">Reviewed <time dateTime={detail.pick.reviewed}>{recordedDateText(detail.pick.reviewed)}</time></p> : null}
          {detail.pick.where ? <p className={styles.pickLine} data-discovery-pick-where=""><strong>Who and where:</strong> {detail.pick.where}</p> : null}
        </div> : null}
      </section>
      {firstNode && detail.first ? <section className={styles.cardSection} data-discovery-section="first"><h3>Do this first</h3>{detail.first.from ? <p className={styles.sectionNote}>{active.label} has no first activity of its own; this one works with any of the {detail.first.from}.</p> : null}{relatedLink(firstNode, styles.cardLink)}<dl className={styles.activityFacts}>{detail.first.time ? <><dt>Time</dt><dd>{detail.first.time}</dd></> : null}{detail.first.device ? <><dt>Device</dt><dd>{detail.first.device}</dd></> : null}</dl></section> : null}
    </div> : null}
  </div> : null;
  // An area's link (#<area>, which works without scripting) chooses the area
  // in one step: one history entry, so Back and Escape need one press
  // (review 2026-11-12: the hash and the choice were two).
  const chooseArea = (event: MouseEvent<HTMLDivElement>) => {
    if (!ready || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    const hash = link ? decodeURIComponent(link.getAttribute('href')!.slice(1)) : '';
    if (!topics.includes(hash) || !data.nodes[`topic:${hash}`]) return;
    event.preventDefault();
    visit(`topic:${hash}`);
  };
  // A summary that would hold more than a third of the screen (large text
  // on a phone) stays where it is instead of following the reader (review
  // 2026-11-12: at 200% it covered about 40% of a phone).
  const [flatSummary, setFlatSummary] = useState(false);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || !selected) return;
    const measure = () => {
      const head = [...stage.querySelectorAll<HTMLElement>('[data-summary-head], [data-dossier-head]')].find((element) => element.offsetParent !== null);
      // Measured as it follows the reader: its sentence folded to two lines.
      setFlatSummary(Boolean(head && head.getBoundingClientRect().height - foldOf(head) > window.innerHeight / 3));
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(stage);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [selected?.id, active?.id]);
  // On a phone the summary shows its sentence whole where it rests: it is the
  // answer to the word just tapped (review 2026-11-19: an area's sentence
  // showed one line of four, cut mid-word, and nowhere else on the screen).
  // Once the summary has left its place to follow the reader the sentence
  // folds to two lines, and the room the rest took stays under the summary
  // (`--summary-spare`), so nothing the reader is looking at moves.
  const summaryTop = useRef<HTMLSpanElement>(null);
  const [folded, setFolded] = useState<number | null>(null);
  useEffect(() => {
    const mark = summaryTop.current;
    const stage = stageRef.current;
    if (!mark || !stage || !selected || typeof IntersectionObserver !== 'function') return undefined;
    setFolded(null);
    const navbar = document.querySelector('.navbar')?.getBoundingClientRect().bottom ?? 0;
    // The mark sits where the summary rests. A short way past the navbar's
    // foot (a view opens with the summary exactly on it) the summary follows.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const past = mark.getClientRects().length > 0 && !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0);
      const head = [...stage.querySelectorAll<HTMLElement>('[data-summary-head], [data-dossier-head]')].find((element) => element.offsetParent !== null);
      setFolded((value) => (past ? value ?? (head ? foldOf(head) : 0) : null));
    }, {rootMargin: `-${Math.max(0, Math.round(navbar) - 12)}px 0px 0px 0px`});
    observer.observe(mark);
    return () => observer.disconnect();
  }, [selected?.id]);
  const zoneOf = Object.fromEntries(field.zones.flatMap((zone) => zone.areas.map((topic) => [topic, zone])));
  const paneView = selected && !paneMap ? 'card' : 'map';

  return (
    <>
      <PageHeader size="landing" className={styles.head} title={title} lead={lead} actions={find} />
      <section ref={stageRef} id="discovery" className={styles.discovery} aria-label="Words and areas" data-open={selected ? '' : undefined}>
      <div className={styles.stage} data-explore="" data-ready={ready} data-open={selected ? 'true' : undefined} data-summary-flat={selected && flatSummary ? '' : undefined} data-summary-folded={selected && folded !== null ? '' : undefined} style={selected && folded ? {'--summary-spare': `${folded}px`} as CSSProperties : undefined}>
        <div className={styles.wordsPane} data-pending={pendingState === 'loading' && !chosenArea ? '' : undefined}>
          <h2 ref={cloudHeading} id="discovery-words-heading" className={styles.screenReaderStatus} tabIndex={-1}>{selected ? `Around ${selected.label}` : 'Start with a word you know'}</h2>
          {top}
          {requested && !requestedNode ? <p role="status" className={styles.recovery}>That word has moved or is unavailable. Choose a word to start again.</p> : null}
          <span className={styles.screenReaderStatus} role="status">{ready && !pendingState ? selected ? (active ? `${lanes.reduce((sum, lane) => sum + lane.items.length, 0)} connections, in ${lanes.length} ${plural(lanes.length, 'group', 'groups')}.` : '') : `${cloud.length + extra.length} words shown.` : ''}</span>
          {words}
          {moreWords}
          <div className={styles.paneFoot}>{peekBar}{belowCue}</div>
        </div>
        <div className={`${styles.fieldPane} ${fieldStyles.field}`} data-field="" data-sel={chosenArea ?? undefined} data-js={ready ? '' : undefined} data-view={ready ? paneView : undefined} onClick={chooseArea}>
          <div className={styles.mapView}>
            <div className={styles.paneHead}>
              <h2 id="field-guides" className={styles.paneTitle}>The {field.areaCount} areas</h2>
              {selected && paneMap ? <button type="button" className={styles.paneBack} onClick={() => setPaneMap(false)}><Arrow back /> {selected.label}</button> : null}
              <BeginKey begin={field.begin} />
            </div>
            <StageMap zones={field.zones} geometry={field.geometry} begin={field.begin} lit={litAreas} chosen={chosenArea} />
          </div>
          <div ref={cardRef} id="discovery-detail" className={styles.cardView} data-discovery-panel={chosenArea ? selected?.id : active?.id ?? ''}>
            <p ref={statusLine} role="status" className={pendingState && !chosenArea ? styles.statusLine : styles.screenReaderStatus}>{selected && !chosenArea && pendingState === 'failed'
              ? <>Could not load {selected.label}. <button ref={retryButton} type="button" className={styles.retry} onClick={() => {moved.current = true; setAttempt((value) => value + 1);}}>Try again</button></>
              : selected && !chosenArea && pendingState ? `Opening ${selected.label}…` : null}</p>
            {selected && (active || chosenArea) ? <button type="button" className={styles.thumbButton} onClick={() => setPaneMap(true)} aria-label={`Show ${chosenArea ? areaLabel(chosenArea) : selected.label} among the ${field.areaCount} areas`}>
              <MapThumb geometry={field.geometry} lit={litAreas} />
              <span className={styles.thumbLabel} aria-hidden="true">{chosenArea ? 'Where it sits' : litAreas.length ? `On the map: ${areaNames(litAreas)}` : 'Across the field'}</span>
            </button> : null}
            <span ref={summaryTop} className={styles.summaryTop} aria-hidden="true" />
            {card}
            <div className={styles.dossiers}>
              {topics.map((topic) => <Dossier key={topic} topic={topic} zone={zoneOf[topic]!} area={field.areas[topic]!} near={nearOf(topic, field.connections)} links={field.links} ready={ready} chosen={topic === chosenArea} back={topic === chosenArea ? <button type="button" className={styles.summaryBack} aria-label="Go back one discovery" onClick={back}><Arrow back /></button> : null} />)}
            </div>
          </div>
          <style dangerouslySetInnerHTML={{__html: fieldCss(topics, field.connections)}} />
        </div>
      </div>
      {/* Without scripting the filter cannot switch kinds, "More words"
          cannot open and Find a word cannot search: they are not shown, and
          the organizations are plain links to their own pages instead. */}
      <noscript>
        {/* The phone's "More words" cannot open either: every opening word shows. */}
        <style>{'[data-needs-script]{display:none !important}[data-noscript-only]{display:block !important}#discovery-words [data-tail]{display:inline-flex !important}'}</style>
        <div className={styles.scriptNote}>
          <p>Every word opens its own page, and every area its summary, without JavaScript.</p>
          <p className={styles.markKey}>{FILTERS.filter((tab) => tab.key !== 'all').map((tab) => <span key={tab.key} className={styles.markKeyItem}><span className={styles.tabMark} data-word-kind={tab.key} aria-hidden="true" />{tab.label}</span>)}</p>
          <p data-discovery-organizations="">Organizations: {data.organizations.filter((id) => data.nodes[id]?.href).map((id, at) => <span key={id}>{at > 0 ? <span aria-hidden="true"> · </span> : null}<a href={withBase(data.nodes[id]!.href!)} className={styles.scriptLink}>{data.nodes[id]!.label}</a></span>)}</p>
        </div>
      </noscript>
      {/* The card's longer sections, under the stage: two balanced columns
          on a wide screen; on a phone its ways in show and the rest wait
          behind one button, which names them. */}
      {active && detail && sections.length && !chosenArea ? <section id="discovery-more" className={styles.moreAbout} data-discovery-more={active.id} data-full={full ? '' : undefined} aria-labelledby="discovery-more-heading">
        <h2 id="discovery-more-heading" className={styles.moreHeading}>More about {active.label}</h2>
        <div className={styles.moreSections}>
          {waysIn ? section(waysIn) : null}
          {later.length ? <button type="button" className={styles.cardMore} aria-expanded={full} aria-controls={later.map((group) => `discovery-more-${group.type}`).join(' ')} onClick={() => setFullCard(full ? null : active.id)} data-discovery-card-more="">
            <span className={styles.cardMoreName}>{full ? 'Show fewer' : `Show ${later.length} more`}<span aria-hidden="true">{full ? ' −' : ' +'}</span></span>
            {full ? null : <span className={styles.cardMoreList}>{later.map((group) => group.title).join(' · ')}</span>}
          </button> : null}
          {later.map(section)}
        </div>
      </section> : null}
      {active && detail && sections.length && chosenArea ? <section id="discovery-more" className={styles.moreAbout} data-discovery-more={active.id} data-full="" aria-labelledby="discovery-more-heading">
        <h2 id="discovery-more-heading" className={styles.moreHeading}>More about {areaLabel(chosenArea)}</h2>
        <div className={styles.moreSections}>{waysIn ? section(waysIn) : null}{later.map(section)}</div>
      </section> : null}
      </section>
    </>
  );
}
